"""Import, validate and score single-class cup detections. Boxes use original image pixels."""
from functools import cache
import json
import math
from hashlib import sha256
from statistics import fmean
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageOps

GROUPS = ('normal', 'light-occlusion', 'heavy-occlusion', 'low-light', 'cluttered')
SIZES = (320, 480, 640, 960)
SCORE = IOU = 0.50


class InputError(ValueError):
    """User-facing validation failures without source filenames or free-text fields."""


def fixture_image(group):
    im = Image.new('RGB', (512, 384), '#a3a8af')
    d = ImageDraw.Draw(im)
    d.rectangle((0, 174, 511, 383), fill='#926e50')
    d.ellipse((138, 270, 408, 333), fill='#685440')
    d.ellipse((277, 122, 391, 258), outline='ivory', width=22)
    d.rounded_rectangle((148, 98, 327, 307), radius=28, fill='ivory')
    d.ellipse((148, 71, 327, 127), fill='#d5d5ca', outline='white', width=7)
    d.ellipse((161, 91, 314, 118), fill='#493228')
    if group in GROUPS[1:3]:
        d.rectangle((24, 58, 185 if group == GROUPS[1] else 291, 352), fill='#23364e')
    if group == 'low-light':
        im = im.point(lambda n: int(n * .24))
        d = ImageDraw.Draw(im)
    if group == 'cluttered':
        for x in (20, 76, 416, 472):
            d.rectangle((x, 88, x+36, 332), fill='steelblue')
            d.ellipse((x, 57, x+36, 93), fill='gold')
    d.text((8, 8), 'SYNTHETIC / TEST ONLY', fill='white')
    return im


def thumbnail(im):
    return np.asarray(im.resize((32, 24), Image.Resampling.BOX), dtype=np.int16)


@cache
def fixture_previews():
    return [thumbnail(fixture_image(group)) for group in GROUPS]


def is_fixture(im):
    # Compare decoded pixels so renaming, re-encoding or adding boxes cannot
    # trivially turn the bundled examples into new observations.
    pixels = thumbnail(im)
    return any(np.abs(pixels - ref).mean() <= 8 for ref in fixture_previews())


def private_output(path):
    root = Path(__file__).resolve().parent
    local = root / 'local'
    dest = path.resolve()
    if (not dest.is_relative_to(local) or dest == local
            or 'public' in (part.casefold() for part in dest.relative_to(local).parts)
            or dest.relative_to(local).parts[0].casefold() == 'standalone'):
        raise InputError('输出只允许写入实验目录下的 local/，不得写入预览或公开目录')
    return dest


def fixture(root: Path):
    """Deterministic geometric inputs, solely for exercising model I/O."""
    root.mkdir(parents=True, exist_ok=False)
    (root / 'FIXTURE').write_text('Synthetic pipeline test only', encoding='utf8')
    for group in GROUPS:
        path = root / group / 'test.png'
        path.parent.mkdir()
        im = fixture_image(group)
        im.save(path)
        path.with_suffix('.json').write_text('{"boxes":[[148,71,392,308]],"kind":"fixture"}', encoding='utf8')


def open_image(path):
    with Image.open(path) as im:
        pixels = ImageOps.exif_transpose(im).convert('RGB')
        pixels.info.clear()
        return pixels


def dataset(root: Path, synthetic: bool):
    if (root / 'FIXTURE').exists() != synthetic:
        raise InputError('数据类型不匹配，请勿混用测试样本与实拍照片')
    records = []
    seen = set()
    for group in GROUPS:
        paths = sorted(p for p in (root/group).glob('*') if p.suffix.lower() in {'.jpg','.jpeg','.png'})
        if not paths:
            raise InputError(f'{group} 缺少图片')
        if len(paths) < 10 and not synthetic:
            print(f'{group} 只有 {len(paths)} 张，建议至少 10 张')
        if len({p.stem for p in paths}) != len(paths):
            raise InputError(f'{group} 文件名重复，无法唯一对应标注')
        for i, path in enumerate(paths):
            label = json.loads(path.with_suffix('.json').read_text(encoding='utf8'))
            if not isinstance(label,dict):
                raise InputError(f'{group} 第 {i+1} 张标注格式无效')
            if label.get('kind', 'photos') != ('fixture' if synthetic else 'photos'):
                raise InputError('禁止混用测试与实拍标注')
            boxes = label['boxes']
            im = open_image(path)
            w, h = im.size
            if not synthetic:
                if is_fixture(im):
                    raise InputError(f'{group} 第 {i+1} 张与流程测试图相似，请核对实拍原图')
                key = (im.size, sha256(im.tobytes()).digest())
                if key in seen:
                    raise InputError(f'{group} 第 {i+1} 张与已导入图像像素重复')
                seen.add(key)
            if not isinstance(boxes, list):
                raise InputError(f'{group} 第 {i+1} 张缺少框列表')
            for box in boxes:
                if not (isinstance(box,list) and len(box)==4
                        and all(type(v) in (int,float) and math.isfinite(v) for v in box)
                        and 0<=box[0]<box[2]<=w and 0<=box[1]<box[3]<=h):
                    raise InputError(f'{group} 第 {i+1} 张的标注框无效')
            records.append((path, group, boxes, sha256(path.read_bytes()).hexdigest()))
    return records


def iou(a, b):
    def area(r):
        return (r[2]-r[0]) * (r[3]-r[1])
    inter = math.prod(max(0, min(a[i+2],b[i+2])-max(a[i],b[i])) for i in (0,1))
    return inter / (area(a)+area(b)-inter)


def match(truth, predictions):
    remaining = set(range(len(truth)))
    detections = []
    for score, box in sorted(predictions, key=lambda p:-p[0]):
        if score < SCORE:
            continue
        overlap, idx = max(((iou(box,truth[i]), i) for i in remaining), default=(0,None))
        center = None
        if overlap >= IOU:
            remaining.remove(idx)
            gt = truth[idx]
            center = math.hypot(*[(box[i]+box[i+2]-gt[i]-gt[i+2])/2 for i in (0,1)])
        detections.append(dict(score=score,box=box,iou=overlap,gt=idx if center is not None else None,centerPx=center))
    return detections, sorted(remaining)


def draw(im, truth, detections):
    d = ImageDraw.Draw(im)
    for box in truth:
        d.rectangle(box, outline='#4fe9ad',width=4)
    for item in detections:
        color = '#58ccff' if item['gt'] is not None else '#ff5733'
        box = item['box']
        d.rectangle(box, outline=color, width=2)
        d.text(tuple(box[:2]), f"cup {item['score']:.2f}", fill=color, stroke_width=1,stroke_fill='black')
    return im


def metrics(rows):
    detections = [d for row in rows for d in row['detections']]
    matched = [d for d in detections if d['gt'] is not None]
    times = [t for row in rows for t in row['timesMs']]
    tp = len(matched)
    fn = sum(len(row['misses']) for row in rows)
    def avg(field, items):
        return fmean(d[field] for d in items) if items else None
    return dict(images=len(rows), tp=tp, fn=fn, fp=len(detections)-tp,
                recall=tp/(tp+fn) if tp+fn else None,
                confidence=avg('score',detections), tpConfidence=avg('score',matched),
                fpConfidence=avg('score',[d for d in detections if d['gt'] is None]),
                centerPx=avg('centerPx',matched), meanIoU=avg('iou',matched),
                samples=len(times), meanMs=fmean(times), p50Ms=float(np.percentile(times,50)),
                p95Ms=float(np.percentile(times,95)), memoryMiB=max(row['memoryMiB'] for row in rows))


def chart(report):
    sizes = report['sizes']
    max_ms = max(r['p95Ms'] for r in sizes) * 1.1
    title = 'SYNTHETIC TEST ONLY' if report['kind']=='fixture' else 'Cup photos / pending review'
    svg = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 450">',
           '<rect width="900" height="450" fill="#0d151e"/>',
           '<g fill="#eaf2f8" font-family="sans-serif" font-size="17">',
           f'<text x="30" y="40" font-size="23">{title} · {report["device"]}</text>',
           '<text x="30" y="82">Input</text><text x="145" y="82">Mean / P95 latency (ms)</text>',
           '<text x="552" y="82">Recall</text><text x="736" y="82">Center error</text>']
    for i, r in enumerate(sizes):
        y = 125 + i*78
        svg += [f'<text x="30" y="{y}">{r["size"]} px</text>',
                f'<rect x="145" y="{y-13}" width="{350*r["meanMs"]/max_ms}" height="14" fill="#72d6ff"/>',
                f'<circle cx="{145+350*r["p95Ms"]/max_ms}" cy="{y-6}" r="5" fill="white"/>',
                f'<text x="145" y="{y+23}">{r["meanMs"]:.2f} / {r["p95Ms"]:.2f}</text>']
        recall = r['recall']
        if recall is not None:
            svg.append(f'<rect x="552" y="{y-13}" width="{140*recall}" height="14" fill="#6be9bd"/>')
        for x, text in [(552,'N/A' if recall is None else f'{recall:.1%}'),
                        (736,'N/A' if r['centerPx'] is None else f'{r["centerPx"]:.2f} px')]:
            svg.append(f'<text x="{x}" y="{y+23}">{text}</text>')
    return '\n'.join(svg+['</g></svg>'])

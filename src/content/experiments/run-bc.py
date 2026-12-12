"""One pass produces both B (640) and C. Nothing is published automatically."""
import argparse
import csv
from datetime import datetime, timezone
from hashlib import sha256
import json
from pathlib import Path
import platform
import time

import psutil
import torch
import torchvision
from torchvision.models.detection import (
    fasterrcnn_mobilenet_v3_large_320_fpn,
    FasterRCNN_MobileNet_V3_Large_320_FPN_Weights as Weights,
)
from torchvision.transforms.functional import to_tensor
from PIL import Image

from detection import GROUPS, SIZES, SCORE, IOU, dataset, open_image, fixture, match, draw, metrics, chart, private_output, InputError

WEIGHTS = Weights.COCO_V1
SHA = '907ea3f91ff92242bc1baea8049276a3e76bca48ce7560bd268cc029f37977b5'
CUP = WEIGHTS.meta['categories'].index('cup')


def prepare(im, side, device):
    w, h = im.size
    ratio = side/max(w,h)
    nw, nh = max(1,round(w*ratio)), max(1,round(h*ratio))
    left, top = (side-nw)//2, (side-nh)//2
    padded = Image.new('RGB', (side,side), (114,114,114))
    padded.paste(im.resize((nw,nh),Image.Resampling.BILINEAR), (left,top))

    def decode(result):
        labels = result['labels'].tolist()
        boxes = result['boxes'].tolist()
        scores = result['scores'].tolist()
        for label, score, box in zip(labels,scores,boxes):
            if label != CUP or score < SCORE:
                continue
            x1,y1,x2,y2 = box
            def x(v):
                return min(w,max(0,(v-left)*w/nw))
            def y(v):
                return min(h,max(0,(v-top)*h/nh))
            yield score, [x(x1),y(y1),x(x2),y(y2)]
    return to_tensor(padded).to(device), decode


@torch.inference_mode()
def run(args):
    out = private_output(args.out)
    out.mkdir(parents=True, exist_ok=False)
    if args.fixture:
        args.photos = out / 'synthetic'
        fixture(args.photos)
    records = dataset(args.photos, args.fixture)
    device = args.device
    if device == 'mps' and not torch.backends.mps.is_available():
        raise RuntimeError('MPS 不可用，请选择 cpu')
    if device == 'cuda' and not torch.cuda.is_available():
        raise RuntimeError('CUDA 不可用，请选择 cpu')
    torch.manual_seed(65)
    torch.set_num_threads(args.threads)
    checkpoint = Path(torch.hub.get_dir()) / 'checkpoints' / WEIGHTS.url.split('/')[-1]
    if not checkpoint.exists():
        WEIGHTS.get_state_dict(check_hash=True)
    if sha256(checkpoint.read_bytes()).hexdigest() != SHA:
        raise InputError('权重校验失败')
    model = fasterrcnn_mobilenet_v3_large_320_fpn(weights=WEIGHTS).eval().float().to(device)
    process = psutil.Process()
    sync = {'cpu':lambda:None,'mps':torch.mps.synchronize,'cuda':torch.cuda.synchronize}[device]
    memory = {'cpu':lambda:process.memory_info().rss, 'mps':torch.mps.current_allocated_memory,
              'cuda':torch.cuda.memory_allocated}[device]
    memory_type = 'max sampled RSS' if device == 'cpu' else 'max sampled tensor allocation'
    report = dict(version=1,kind='fixture' if args.fixture else 'photos',review='待作者复核',
                  recordedAt=datetime.now(timezone.utc).isoformat(),device=device,
                  system=platform.system(),architecture=platform.machine(),python=platform.python_version(),
                  torch=torch.__version__,vision=torchvision.__version__,threads=args.threads,
                  model=f'{type(WEIGHTS).__name__}.COCO_V1',sha256=SHA,score=SCORE,iou=IOU,
                  precision='FP32',batch=1,warmup=args.warmup,repeats=args.repeats,memoryType=memory_type)
    rows = []
    for side in SIZES:
        # Override the model's default resize. Input is already square, padded and divisible by 32.
        model.transform.min_size = (side,)
        model.transform.max_size = side
        first, _ = prepare(open_image(records[0][0]),side,device)
        assert model.transform([first])[0].tensors.shape[-2:] == (side,side)
        for _ in range(args.warmup):
            model([first])
        sync()
        for i, (path, group, truth, digest) in enumerate(records):
            if sha256(path.read_bytes()).hexdigest() != digest:
                raise InputError('照片在运行中发生变化，请重新开始')
            im = open_image(path)
            image, decode = prepare(im, side, device)
            times = []
            mem = []
            for trial in range(args.repeats):
                sync()
                start = time.perf_counter_ns()
                result = model([image])[0]
                sync()
                times.append((time.perf_counter_ns()-start)/1e6)
                mem.append(memory()/1048576)
                if trial == 0:
                    detections, misses = match(truth,decode(result))
                del result
            row = dict(kind=report['kind'],group=group,index=i,sha256=digest,size=side,truth=truth,detections=detections,
                       misses=misses,timesMs=times,memoryMiB=max(mem))
            rows.append(row)
            item = f'{side}/{group}/{i:04d}.png'
            annotated = draw(im,truth,detections)
            for folder in ['boxes'] + (['failures'] if misses or any(d['gt'] is None for d in detections) else []):
                dest = out / folder / item
                dest.parent.mkdir(exist_ok=True,parents=True)
                annotated.info.clear()
                annotated.save(dest)
        print(report['kind'],side,len(records),'images',flush=True)
    report['sizes'] = [dict(size=s,**metrics([r for r in rows if r['size']==s])) for s in SIZES]
    report['groups'] = [dict(group=g,**metrics([r for r in rows if r['size']==640 and r['group']==g])) for g in GROUPS]
    for name, data in [('summary',report),('raw',rows)]:
        (out/f'{name}.json').write_text(json.dumps(data,ensure_ascii=False,allow_nan=False,indent=2)+'\n',encoding='utf8')
    with (out/'timing.csv').open('w',encoding='utf8',newline='') as stream:
        writer = csv.writer(stream,lineterminator='\n')
        writer.writerow(['kind','index','group','side','repeat','ms'])
        for row in rows:
            for i, ms in enumerate(row['timesMs']):
                writer.writerow([report['kind'],row['index'],row['group'],row['size'],i,ms])
    (out/'performance.svg').write_text(chart(report),encoding='utf8')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument('--photos',type=Path)
    source.add_argument('--fixture',action='store_true')
    parser.add_argument('--out',type=Path,default=Path(__file__).resolve().parent/'local'/datetime.now().strftime('run-%Y%m%d-%H%M%S-%f'))
    parser.add_argument('--device',choices=['cpu','cuda','mps'],default='cpu')
    parser.add_argument('--threads',type=int,default=4)
    parser.add_argument('--warmup',type=int,default=3)
    parser.add_argument('--repeats',type=int,default=5)
    args = parser.parse_args()
    if min(args.threads,args.warmup)<1 or args.repeats<2:
        parser.error('线程和预热次数至少为 1，重复至少 2 次')
    try:
        run(args)
    except InputError as exc:
        parser.error(str(exc))
    except (OSError, ValueError, KeyError, TypeError):
        # File errors can contain names, absolute paths or annotation contents.
        parser.error('请检查图像、同名 JSON、模型缓存和输出目录，输出目录不能已存在')
    if args.out == parser.get_default('out'):
        print('local/'+args.out.name)
    print('已生成本地报告 summary.json，待作者复核')

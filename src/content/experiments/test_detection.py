import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from PIL import Image, PngImagePlugin
from detection import (GROUPS, dataset, fixture, fixture_image, is_fixture,
                       private_output, open_image, draw, iou, match, metrics)


class DetectionTests(unittest.TestCase):
    def test_one_to_one(self):
        a, b = [0,0,10,10], [30,30,40,40]
        self.assertEqual(iou(a,b), 0)
        self.assertEqual(iou(a,a), 1)
        pred, missed = match([a,b], [(.5,a), (.9,[0,0,5,10]), (.49,b)])
        self.assertEqual(missed, [1])
        self.assertEqual([d['gt'] for d in pred],[0,None])
        stats = metrics([dict(detections=pred,misses=missed,timesMs=[10,30],memoryMiB=100)])
        self.assertEqual((stats['fp'],stats['fn'],stats['tp']),(1,1,1))
        self.assertEqual(stats['recall'], .5)
        self.assertEqual(stats['fpConfidence'], .5)
        self.assertEqual(stats['centerPx'],2.5)
        self.assertEqual(stats['p95Ms'],29)

    def test_no_matches(self):
        stats = metrics([dict(detections=[],misses=[0],timesMs=[2],memoryMiB=100)])
        self.assertEqual(stats['recall'],0)
        for k in ['confidence','centerPx','meanIoU']:
            self.assertIsNone(stats[k])

    def test_renamed_fixture_and_exported_examples(self):
        with TemporaryDirectory() as folder:
            root = Path(folder)
            path = root/'normal'/'01.jpg'
            path.parent.mkdir()
            path.with_suffix('.json').write_text('{"boxes":[]}')
            for group in GROUPS:
                fixture_image(group).save(path, quality=80)
                with self.assertRaisesRegex(ValueError, '流程测试图'):
                    dataset(root, False)
        for path in (Path(__file__).parent/'runs'/'fixture-cpu').glob('*.png'):
            self.assertTrue(is_fixture(open_image(path)))

    def test_local_output_only(self):
        root = Path(__file__).resolve().parent
        local = root/'local'
        self.assertEqual(private_output(local/'test'), local/'test')
        for path in [root/'runs', local/'standalone/public/output', root.parents[2]/'public/experiments',
                     local/'../other', local/'preview/public/photos']:
            with self.assertRaises(ValueError):
                private_output(path)

    def test_private_metadata_and_duplicate_pixels(self):
        with TemporaryDirectory() as folder:
            root = Path(folder)
            group = root/'normal'
            group.mkdir()
            for i in range(2):
                info = PngImagePlugin.PngInfo()
                info.add_text('Comment',f'PRIVATE_MARKER_{i}')
                im = Image.new('RGB', (24,24), 'black')
                exif = Image.Exif()
                exif[315] = 'PRIVATE_MARKER'
                im.save(group/f'{i}.png', pnginfo=info, exif=exif)
                (group/f'{i}.json').write_text('{"boxes":[]}')
            with self.assertRaisesRegex(ValueError, '像素重复'):
                dataset(root, False)
            im = open_image(group/'0.png')
            self.assertFalse(im.info)
            draw(im, [], []).save(root/'export.png')
            self.assertNotIn(b'PRIVATE_MARKER', (root/'export.png').read_bytes())

    def test_input_boundary(self):
        with TemporaryDirectory() as folder:
            root = Path(folder)/'test'
            fixture(root)
            self.assertEqual(len(dataset(root,True)),5)
            with self.assertRaises(ValueError):
                dataset(root, False)
            label = root/'normal/test.json'
            label.write_text(json.dumps(dict(kind='fixture',boxes=[[0,0,513,12]])))
            with self.assertRaises(ValueError):
                dataset(root, True)
            label.unlink()
            with self.assertRaises(FileNotFoundError):
                dataset(root, True)


if __name__ == '__main__':
    unittest.main()

import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from detection import dataset, fixture, iou, match, metrics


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

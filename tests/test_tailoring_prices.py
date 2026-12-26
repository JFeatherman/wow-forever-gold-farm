import json
from pathlib import Path
import unittest
from scripts.update_prices import TAILORING_ITEMS,PUBLISHED_ITEMS,SUBSET_VERSION,parse_csv,reusable_snapshot
from test_preparation_prices import fixture,row
class TailoringPrices(unittest.TestCase):
    def test_bounded_subset(self):
        self.assertGreaterEqual(SUBSET_VERSION,10)
        self.assertLess(len(TAILORING_ITEMS),40)
        self.assertTrue(set(TAILORING_ITEMS)<=set(PUBLISHED_ITEMS))
        self.assertIn(14505,TAILORING_ITEMS)
        self.assertNotIn(254124,TAILORING_ITEMS)
        for item in TAILORING_ITEMS:
            self.assertNotIn(item,{i['itemId'] for i in parse_csv(fixture()+row(item,'0'))})
            self.assertNotIn(item,{i['itemId'] for i in parse_csv(fixture()+row(item,'NaN'))})
            with self.assertRaises(ValueError):parse_csv(fixture()+row(item)+row(item))
    def test_real_snapshot_and_old_subset(self):
        data=json.loads(Path('prices.json').read_text())
        self.assertTrue(reusable_snapshot(data))
        self.assertTrue({2589,2592,4306,4338,14047,14227,8343,6260,2604} <= {i['itemId'] for i in data['items']})
        data['subsetVersion']=4
        self.assertFalse(reusable_snapshot(data))

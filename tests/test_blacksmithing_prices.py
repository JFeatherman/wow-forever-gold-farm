import json
from pathlib import Path
import unittest
from scripts.update_prices import BLACKSMITHING_ITEMS,PUBLISHED_ITEMS,SUBSET_VERSION,parse_csv
from test_preparation_prices import fixture,row

class BlacksmithingPrices(unittest.TestCase):
    def test_subset_and_optional_prices(self):
        self.assertGreaterEqual(SUBSET_VERSION,4)
        self.assertTrue(set(BLACKSMITHING_ITEMS)<=set(PUBLISHED_ITEMS))
        for item in BLACKSMITHING_ITEMS:
            zero={i['itemId']:i for i in parse_csv(fixture()+row(item,'0'))}
            self.assertEqual(zero[item]['marketValue'],0)
            self.assertNotIn(item,{i['itemId'] for i in parse_csv(fixture()+row(item,'NaN'))})
            with self.assertRaises(ValueError):
                parse_csv(fixture()+row(item)+row(item))
    def test_snapshot_contains_required_blacksmithing_materials(self):
        data=json.loads(Path('prices.json').read_text())
        ids={i['itemId'] for i in data['items']}
        self.assertTrue({2835,2836,2838,2841,2842,3860,3859,7912,7989,12697,12713}<=ids)

import unittest
from scripts.update_prices import COOKING_ITEMS, PUBLISHED_ITEMS, SUBSET_VERSION, parse_csv
from test_preparation_prices import fixture, row
class CookingPrices(unittest.TestCase):
    def test_optional_bounded_subset(self):
        self.assertEqual(set(COOKING_ITEMS), {13754,13927,3685,3665})
        self.assertTrue(set(COOKING_ITEMS) <= set(PUBLISHED_ITEMS))
        self.assertGreaterEqual(SUBSET_VERSION,8)
        for item in COOKING_ITEMS:
            self.assertNotIn(item,{i['itemId'] for i in parse_csv(fixture())})
            self.assertEqual({i['itemId']:i for i in parse_csv(fixture()+row(item,'0'))}[item]['marketValue'],0)
            self.assertNotIn(item,{i['itemId'] for i in parse_csv(fixture()+row(item,'NaN'))})
            with self.assertRaises(ValueError):parse_csv(fixture()+row(item)+row(item))

"""Scope migration: real bounded data, immutable regional archive, no mixed history."""
import hashlib
import json
from pathlib import Path
import re
import tempfile
import unittest
from scripts.update_prices import SOURCE, ITEMS, PUBLISHED_ITEMS, reusable_snapshot, update
from scripts.update_history import observation
from test_preparation_prices import fixture, Response

class AllianceMigrationTest(unittest.TestCase):
    def test_exact_source_and_reject_other_scopes_even_with_current_subset(self):
        data=json.loads(Path('prices.json').read_text())
        self.assertEqual(SOURCE,'https://public-data.tradeskillmaster.com/forever/eu/realm/normal-alliance/items.csv')
        self.assertEqual(len(ITEMS),7)
        self.assertTrue(reusable_snapshot(data))
        for source in [SOURCE.replace('realm/normal-alliance','region'),SOURCE.replace('normal-alliance','normal-horde')]:
            wrong={**data,'source':source}
            self.assertFalse(reusable_snapshot(wrong))
            with self.assertRaises(ValueError):observation(wrong,'test')
            with tempfile.TemporaryDirectory() as d:
                path=Path(d)/'prices.json';path.write_text(json.dumps(wrong));before=path.read_bytes()
                def response(request,timeout):
                    self.assertIsNone(request.get_header('If-modified-since'))
                    return Response('',304)
                with self.assertRaises(ValueError):update(path,opener=response)
                self.assertEqual(path.read_bytes(),before)
    def test_archive_and_actual_active_date(self):
        raw=Path('docs/data/market-history-eu-region-archive.json').read_bytes()
        self.assertEqual(hashlib.sha256(raw).hexdigest(),'cba5ca999bf913b5dd3b760bb133a786b08f75a6e5dc4eb2460dcfbf0174bf32')
        archive=json.loads(raw);self.assertEqual(len(archive['observations']),16)
        h=json.loads(Path('market-history.json').read_text());self.assertEqual(h['source'],SOURCE)
        self.assertGreaterEqual(len(h['observations']),1)
        self.assertLessEqual(len(h['observations']),90)
        regional_dates={r['date'] for r in archive['observations']}
        for row in h['observations']:
            self.assertGreaterEqual(row['date'],'2026-12-12')
            self.assertNotIn(row['date'],regional_dates)
        # Active data legitimately grows; static embedded fallbacks stay pinned to
        # the real migration capture instead of pretending they refresh in HTML.
        prices=json.loads(Path('prices.json').read_text())
        latest=h['observations'][-1]
        known = {str(i['itemId']):i['minBuyout'] for i in prices['items'] if i['itemId'] in ITEMS and i['minBuyout'] is not None}
        if known:
            self.assertEqual(latest['values'], known)
    def test_embedded_real_data_and_metadata(self):
        snap=json.loads(Path('tests/fixtures/alliance-buyout-prices.json').read_text());by={i['itemId']:i for i in snap['items']}
        bank=Path('bank-alt.html').read_text();capture=json.loads(re.search(r'id="captured-prices" type="application/json">(.*?)</script>',bank)[1])
        for key in ['priceField','source','sourceLastModified','fetchedAt']:self.assertEqual(capture[key],snap[key])
        self.assertEqual(len(capture['items']),25)
        for i in capture['items']:self.assertEqual(i,by[i['itemId']])
        bs=Path('blacksmithing.html').read_text();data,_=json.JSONDecoder().raw_decode(bs.split('const DATA=',1)[1])
        for key,item in data['items'].items():self.assertEqual(item['price'],by[int(key)]['minBuyout']/10000 if int(key) in by else None)
        self.assertIn(snap['fetchedAt'],bs);self.assertIn(snap['items'][0]['updatedAt'],bs)
        workflow=Path('.github/workflows/pages.yml').read_text();self.assertIn('17 */3 * * *',workflow);self.assertNotIn('cp -R docs',workflow)

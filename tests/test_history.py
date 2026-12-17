import copy
from datetime import datetime, timezone
import json
from pathlib import Path
import tempfile
import unittest
from scripts.update_history import observation, merge, update, IDS, SOURCE

NOW=datetime(2026,12,11,12,tzinfo=timezone.utc)
def snap(stamp='2026-12-10T01:00:00Z',value=1):
    return {'priceField':'minBuyout','source':SOURCE,'items':[{'itemId':k,'minBuyout':value,'updatedAt':stamp} for k in IDS]}
def empty():return {'schemaVersion':2,'priceField':'minBuyout','source':SOURCE,'observations':[]}
class HistoryTest(unittest.TestCase):
    def test_real_source_time_utc_and_provenance(self):
        r=observation(snap('2026-12-10T23:30:00-02:00'),'git:abc:prices.json',NOW)
        # Date is from the source timezone normalized to UTC, never commit/fetch date.
        self.assertEqual(r['date'],'2026-12-11');self.assertEqual(r['provenance'],'git:abc:prices.json')
        self.assertEqual(set(r['values']),set(map(str,IDS)))
    def test_unknown_buyouts_and_legacy_series(self):
        data = snap()
        data['items'][0]['minBuyout'] = None
        self.assertNotIn(str(IDS[0]), observation(data, 'test', NOW)['values'])
        self.assertIsNone(observation(snap(value=None), 'test', NOW))
        del data['priceField']
        with self.assertRaises(ValueError):
            observation(data, 'legacy', NOW)
        with self.assertRaises(ValueError):
            merge(json.loads(Path('docs/data/market-history-alliance-marketValue-archive.json').read_text()), [])

    def test_bad_values_and_duplicate_ids(self):
        for value in [0,-1,float('nan'),float('inf'),True,'0']:
            with self.assertRaises((ValueError,TypeError)):observation(snap(value=value),'snapshot:prices.json',NOW)
        data=snap();data['items'].append(data['items'][0])
        with self.assertRaises(ValueError):observation(data,'p',NOW)
    def test_invalid_missing_future_inconsistent_timestamps(self):
        for stamp in ['bad','2026-12-10','2026-12-12T00:00:00Z','2010-01-01T00:00:00Z']:
            with self.assertRaises(ValueError):observation(snap(stamp),'p',NOW)
        data=snap();data['items'][0]['updatedAt']='2026-12-09T01:00:00Z'
        with self.assertRaises(ValueError):observation(data,'p',NOW)
    def test_dedup_observations_and_dates_latest_real_time(self):
        a=observation(snap(),'git:a',NOW);b=observation(snap('2026-12-10T02:00:00Z',2),'git:b',NOW)
        h=merge(empty(),[a,a,b]);self.assertEqual(len(h['observations']),1);self.assertEqual(h['observations'][0],b)
        self.assertEqual(merge(h,[b]),h)
    def test_conflict_and_stored_duplicates_rejected(self):
        a=observation(snap(),'p',NOW);b=observation(snap(value=2),'q',NOW)
        with self.assertRaises(ValueError):merge(empty(),[a,b])
        h=empty();h['observations']=[a,a]
        with self.assertRaises(ValueError):merge(h,[])
    def test_cap_90_actual_days_no_fill(self):
        from datetime import timedelta
        rows=[observation(snap((NOW-timedelta(days=i+1)).isoformat()),'p',NOW) for i in range(100)]
        h=merge(empty(),rows);self.assertEqual(len(h['observations']),90)
        self.assertEqual(len(merge(empty(),rows[:2])['observations']),2)
    def test_update_preserves_last_good_on_failure_and_no_change_304(self):
        with tempfile.TemporaryDirectory() as d:
            out=Path(d)/'history.json';prices=Path(d)/'prices.json';prices.write_text(json.dumps(snap()))
            self.assertTrue(update(out,prices));before=out.read_bytes()
            self.assertFalse(update(out,prices));self.assertEqual(out.read_bytes(),before)
            prices.write_text(json.dumps(snap(value=-1)))
            with self.assertRaises(ValueError):update(out,prices)
            self.assertEqual(out.read_bytes(),before)
    def test_committed_seed_is_real_bounded_and_provenanced(self):
        h=json.loads(Path('market-history.json').read_text());self.assertEqual(merge(h,[]),h)
        self.assertGreaterEqual(len(h['observations']),1)
        self.assertLessEqual(len(h['observations']),90)
        self.assertTrue(all(r['date'] >= '2026-12-12' for r in h['observations']))
        self.assertTrue(all(r['provenance']=='snapshot:prices.json' for r in h['observations']))
        self.assertTrue(all(set(r['values'])<=set(map(str,IDS)) for r in h['observations']))
    def test_seed_provenance_matches_actual_git_contents(self):
        import subprocess
        h=json.loads(Path('market-history.json').read_text())
        if subprocess.check_output(['git','rev-parse','--is-shallow-repository'],text=True).strip()=='true':
            self.skipTest('Git seed provenance verified locally; daily checkout intentionally shallow')
        for row in h['observations']:
            if row['provenance'].startswith('git:'):
                _,rev,path=row['provenance'].split(':')
                original=json.loads(subprocess.check_output(['git','show',rev+':'+path],text=True))
                self.assertEqual(observation(original,row['provenance'])['values'],row['values'])
                self.assertEqual(observation(original,row['provenance'])['updatedAt'],row['updatedAt'])
    def test_price_304_then_history_dedup_without_fetch(self):
        from scripts.update_prices import update as prices_update
        from test_preparation_prices import fixture, Response
        with tempfile.TemporaryDirectory() as d:
            prices=Path(d)/'prices.json';out=Path(d)/'history.json'
            prices_update(prices,opener=lambda request,timeout:Response(fixture()))
            update(out,prices);before=out.read_bytes();calls=[]
            def unchanged(request,timeout):
                calls.append(request);self.assertIsNotNone(request.get_header('If-modified-since'));return Response('',304)
            self.assertFalse(prices_update(prices,opener=unchanged))
            self.assertFalse(update(out,prices));self.assertEqual(out.read_bytes(),before);self.assertEqual(len(calls),1)
    def test_real_subset_extension_same_timestamp_is_one_observation(self):
        a=observation(snap(),'git:a',NOW);b=copy.deepcopy(a)
        del a['values']['14342'];b['provenance']='git:b'
        h=merge(empty(),[a,b]);self.assertEqual(h['observations'],[b])
        self.assertEqual(merge(h,[a]),h)

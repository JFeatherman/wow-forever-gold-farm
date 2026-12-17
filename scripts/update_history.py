#!/usr/bin/env python3
"""Retain real, UTC source-dated Forever EU observations; never interpolate."""
import argparse
from datetime import datetime, timezone, timedelta
import json
import math
import os
from pathlib import Path
import subprocess
import tempfile
import sys
try:
    from .update_prices import SOURCE, PRICE_FIELD, iso_date
except ImportError:
    from update_prices import SOURCE, PRICE_FIELD, iso_date
IDS = (12359, 12363, 12360, 8150, 15409, 14256, 14342)
CAP = 90

def observation(snapshot, provenance, now=None):
    now = now or datetime.now(timezone.utc)
    if snapshot.get('source') != SOURCE or snapshot.get('priceField') != PRICE_FIELD:
        raise ValueError('Wrong source/scope')
    seen, times, values = set(), set(), {}
    for item in snapshot['items']:
        key = item['itemId']
        if key not in IDS:
            continue
        value = item[PRICE_FIELD]
        if key in seen or (value is not None and (type(value) not in (int, float) or not math.isfinite(value) or value <= 0)):
            raise ValueError('Duplicate or invalid price')
        stamp = iso_date(item['updatedAt']).astimezone(timezone.utc)
        if stamp > now + timedelta(minutes=5) or stamp.year < 2020:
            raise ValueError('Invalid source date')
        times.add(stamp); seen.add(key)
        if value is not None:
            values[str(key)] = value
    if len(times) != 1:
        raise ValueError('Missing or inconsistent source date')
    stamp = times.pop().isoformat().replace('+00:00', 'Z')
    if not isinstance(provenance, str) or not provenance:
        raise ValueError('Missing provenance')
    if not values:
        return None  # No listings today. Leave a gap in history.
    return {'date': stamp[:10], 'updatedAt': stamp, 'values': values, 'provenance': provenance}

def merge(history, incoming):
    if history.get('source') != SOURCE or history.get('schemaVersion') != 2 or history.get('priceField') != PRICE_FIELD:
        raise ValueError('Invalid history scope/schema')
    by_date, stamps = {}, {}
    stored_dates=[r['date'] for r in history['observations']]
    stored_stamps=[r['updatedAt'] for r in history['observations']]
    if len(set(stored_dates)) != len(stored_dates) or len(set(stored_stamps)) != len(stored_stamps):
        raise ValueError('Duplicate stored observations')
    for row in [*history['observations'], *incoming]:
        checked = observation({'source': SOURCE, 'priceField': PRICE_FIELD, 'items': [{'itemId': int(k), PRICE_FIELD: v, 'updatedAt': row['updatedAt']} for k,v in row['values'].items()]}, row['provenance'])
        if checked is None or row['values'] != checked['values'] or row['date'] != checked['date'] or set(row['values']) - set(map(str, IDS)):
            raise ValueError('Invalid day or items')
        stamp = checked['updatedAt']
        if stamp in stamps:
            previous=stamps[stamp]
            shared=set(previous['values']) & set(checked['values'])
            if any(previous['values'][k] != checked['values'][k] for k in shared):
                raise ValueError('Conflicting source observation')
            if set(checked['values']) <= set(previous['values']):
                continue
            if not set(previous['values']) <= set(checked['values']):
                raise ValueError('Incomparable source subsets')
            # A real revision may expand the retained subset at the SAME source time.
            # Retain that complete revision and its provenance, still only one date.
        stamps[stamp] = checked
        day = checked['date']
        if day not in by_date or stamp >= by_date[day]['updatedAt']:
            by_date[day] = checked
    return {'schemaVersion': 2, 'priceField': PRICE_FIELD, 'source': SOURCE, 'observations': sorted(by_date.values(), key=lambda r:r['date'])[-CAP:]}

def update(output, prices, seed=False):
    history = json.loads(output.read_text()) if output.exists() else {'schemaVersion':2,'priceField':PRICE_FIELD,'source':SOURCE,'observations':[]}
    incoming=[]
    if seed:
        revisions=subprocess.check_output(['git','log','--reverse','--format=%H','--','prices.json'],text=True).splitlines()
        for rev in revisions:
            snapshot=json.loads(subprocess.check_output(['git','show',rev+':prices.json'],text=True))
            if snapshot.get('source') != SOURCE or snapshot.get('priceField') != PRICE_FIELD:
                continue  # Other scopes and legacy price fields never seed this realm.
            row=observation(snapshot,'git:'+rev+':prices.json')
            if row is None:
                continue
            previous=next((r for r in incoming if r['updatedAt']==row['updatedAt']),None)
            if previous:
                shared=set(previous['values']) & set(row['values'])
                if any(previous['values'][k] != row['values'][k] for k in shared):
                    print('Seed skipped conflicting timestamp: '+rev+' '+row['updatedAt'],file=sys.stderr)
                elif set(previous['values']) < set(row['values']):
                    incoming[incoming.index(previous)]=row
                continue
            incoming.append(row)
    current = observation(json.loads(prices.read_text()), 'snapshot:prices.json')
    if current is not None:
        incoming.append(current)
    result=merge(history,incoming)
    encoded=json.dumps(result,indent=2,allow_nan=False)+'\n'
    if output.exists() and output.read_text()==encoded:
        return False
    output.parent.mkdir(parents=True,exist_ok=True)
    tmp=None
    try:
        with tempfile.NamedTemporaryFile(mode='w',dir=output.parent,delete=False) as f:
            tmp=f.name;f.write(encoded);f.flush();os.fsync(f.fileno())
        os.replace(tmp,output)
    finally:
        if tmp and os.path.exists(tmp):os.unlink(tmp)
    return True

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--seed-git',action='store_true')
    parser.add_argument('--output',type=Path,default=Path('market-history.json'))
    parser.add_argument('--prices',type=Path,default=Path('prices.json'))
    args=parser.parse_args()
    try:update(args.output,args.prices,args.seed_git)
    except Exception as error:parser.exit(1,f'History preserved; update failed: {error}\n')

#!/usr/bin/env python3
"""Publish a validated, bounded TSM Forever EU snapshot (prices in copper)."""
import argparse
import csv
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
import io
import json
import math
from pathlib import Path
import tempfile
import os
import urllib.request
import urllib.error

SOURCE = 'https://public-data.tradeskillmaster.com/forever/eu/realm/normal-alliance/items.csv'
ITEMS = {12360: 'Arcanite Bar', 15409: 'Refined Deeprock Salt', 12359: 'Thorium Bar', 12363: 'Arcane Crystal', 8150: 'Deeprock Salt', 14342: 'Mooncloth', 14256: 'Felcloth'}
# Optional preparation materials: absence or unusable buyout stays unknown in the UI.
PREPARATION_ITEMS = {
    2934: 'Ruined Leather Scraps', 2318: 'Light Leather', 783: 'Light Hide',
    2319: 'Medium Leather', 4232: 'Medium Hide', 4235: 'Heavy Hide',
    4289: 'Salt', 2320: 'Coarse Thread', 2321: 'Fine Thread', 4340: 'Gray Dye',
    4234: 'Heavy Leather', 7071: 'Iron Buckle', 4304: 'Thick Leather',
    4291: 'Silken Thread', 8170: 'Rugged Leather', 2325: 'Black Dye',
    14341: 'Rune Thread', 14047: 'Runecloth', 765: 'Silverleaf', 2447: 'Peacebloom',
    3371: 'Empty Vial', 785: 'Mageroyal', 2449: 'Earthroot', 2450: 'Briarthorn',
    3820: 'Stranglekelp', 6359: 'Firefin Snapper', 3356: 'Kingsblood',
    3372: 'Leaded Vial', 3357: 'Liferoot', 8839: 'Blindweed',
    3358: "Khadgar's Whisker", 8925: 'Crystal Vial', 13422: 'Stonescale Eel',
    8838: 'Sungrass', 3575: 'Iron Bar', 9262: 'Black Vitriol',
    8831: 'Purple Lotus', 4625: 'Firebloom'
}
# Optional bank-alt materials, route to Enchanting 140 and setup references.
BANK_ITEMS = {
    11083: 'Soul Dust', 11137: 'Vision Dust', 11176: 'Dream Dust',
    16204: 'Illusion Dust', 11082: 'Greater Astral Essence',
    11135: 'Greater Mystic Essence', 11175: 'Greater Nether Essence',
    16203: 'Greater Eternal Essence', 11084: 'Large Glimmering Shard',
    11138: 'Small Glowing Shard', 11139: 'Large Glowing Shard',
    11177: 'Small Radiant Shard', 11178: 'Large Radiant Shard',
    14343: 'Small Brilliant Shard', 14344: 'Large Brilliant Shard',
    10940: 'Strange Dust', 10938: 'Lesser Magic Essence',
    10939: 'Greater Magic Essence', 247786: 'Mote of Magic',
    6217: 'Copper Rod', 6338: 'Silver Rod', 1210: 'Shadowgem',
    279985: 'Salvager', 11174: 'Lesser Nether Essence', 273103: 'Salvager blueprint'
}
# Blacksmithing uses the same bounded three-hour snapshot; missing optional prices stay unknown.
BLACKSMITHING_ITEMS = {
    3466: 'Strong Flux', 12683: 'Plans: Thorium Belt', 12684: 'Plans: Thorium Bracers',
    2835: 'Rough Stone', 2836: 'Coarse Stone', 12693: 'Plans: Thorium Boots',
    12694: 'Plans: Thorium Helm', 3478: 'Coarse Grinding Stone', 2838: 'Heavy Stone',
    12697: 'Plans: Radiant Boots', 2842: 'Silver Bar', 2841: 'Bronze Bar',
    3486: 'Heavy Grinding Stone', 12704: 'Plans: Thorium Leggings', 7966: 'Solid Grinding Stone',
    7971: 'Black Pearl', 7075: 'Core of Earth', 7077: 'Heart of Fire',
    12713: 'Plans: Radiant Leggings', 1705: 'Lesser Moonstone', 2605: 'Green Dye',
    11184: 'Blue Power Crystal', 11186: 'Red Power Crystal', 11185: 'Green Power Crystal',
    7989: 'Plans: Mithril Spurs', 1206: 'Moss Agate', 11188: 'Yellow Power Crystal',
    7993: 'Plans: Dazzling Mithril Rapier', 1529: 'Jade', 12365: 'Dense Stone',
    3859: 'Steel Bar', 8028: 'Plans: Runed Mithril Hammer', 3860: 'Mithril Bar',
    7909: 'Aquamarine', 7910: 'Star Ruby', 7912: 'Solid Stone', 3864: 'Citrine',
    4338: 'Mageweave Cloth'
}
# Tailoring route inputs; BOP vendor patterns are not AH commodities.
TAILORING_ITEMS = {
    2589: 'Linen Cloth', 2592: 'Wool Cloth', 4306: 'Silk Cloth',
    4338: 'Mageweave Cloth', 14047: 'Runecloth', 2996: 'Bolt of Linen Cloth',
    2997: 'Bolt of Woolen Cloth', 4305: 'Bolt of Silk Cloth', 4339: 'Bolt of Mageweave',
    14048: 'Bolt of Runecloth', 2320: 'Coarse Thread', 2321: 'Fine Thread',
    6260: 'Blue Dye', 2604: 'Red Dye', 4291: 'Silken Thread',
    8343: 'Heavy Silken Thread', 14341: 'Rune Thread', 4234: 'Heavy Leather',
    8170: 'Rugged Leather', 14227: 'Ironweb Spider Silk', 11176: 'Dream Dust',
    7910: 'Star Ruby', 14504: 'Pattern: Runecloth Shoulders',
    14505: 'Pattern: Wizardweave Turban',
}
MARKET_ITEMS = {251291: "Heavy Thorium Bar", 248819: "Fel Crystal", 251290: "Legionite Bar", 7082: "Essence of Air", 7078: "Essence of Fire", 7076: "Essence of Earth", 7080: "Essence of Water", 12808: "Essence of Undeath", 12803: "Living Essence", 3577: "Gold Bar", 6037: "Truesilver Bar"}
COOKING_ITEMS = {13754: "Raw Glossy Mightfish", 13927: "Cooked Glossy Mightfish", 3685: "Raptor Egg", 3665: "Curiously Tasty Omelet"}
PUBLISHED_ITEMS = {**MARKET_ITEMS, **ITEMS, **PREPARATION_ITEMS, **BANK_ITEMS, **BLACKSMITHING_ITEMS, **TAILORING_ITEMS, **COOKING_ITEMS}
SUBSET_VERSION = 10
PRICE_FIELD = 'minBuyout'

HEADERS = ['itemId', 'name', 'marketValue', 'minBuyout', 'recent', 'historical', 'updatedAt']


def iso_date(value):
    if not isinstance(value, str):
        raise ValueError('Timestamp must be a string')
    date = datetime.fromisoformat(value.replace('Z', '+00:00'))
    if date.tzinfo is None:
        raise ValueError('Timestamp must include timezone')
    return date


def last_modified(value):
    if not isinstance(value, str) or not value or parsedate_to_datetime(value).tzinfo is None:
        raise ValueError('Missing or invalid Last-Modified')
    return value


def parse_csv(text):
    reader = csv.DictReader(io.StringIO(text))
    if reader.fieldnames != HEADERS:
        raise ValueError('Unexpected CSV headers')
    found = {}
    seen = set()
    timestamps = set()
    for row in reader:
        if None in row or any(value is None for value in row.values()):
            raise ValueError('Malformed CSV row')
        iso_date(row['updatedAt'])
        timestamps.add(row['updatedAt'])
        item_id = int(row['itemId'])
        if item_id not in PUBLISHED_ITEMS:
            continue
        if item_id in seen:
            raise ValueError('Duplicate published item')
        seen.add(item_id)
        try:
            price = float(row[PRICE_FIELD])
            if not math.isfinite(price) or price <= 0:
                raise ValueError('Invalid minBuyout')
        except ValueError:
            if item_id not in ITEMS:
                continue
            price = None
        found[item_id] = {'itemId': item_id, 'name': PUBLISHED_ITEMS[item_id], PRICE_FIELD: price, 'updatedAt': row['updatedAt']}
    if not set(ITEMS).issubset(found) or len(timestamps) != 1:
        raise ValueError('Missing items or inconsistent source timestamps')
    return [found[key] for key in PUBLISHED_ITEMS if key in found]


def reusable_snapshot(previous):
    """Only conditionally reuse a validated snapshot requested with this exact subset."""
    try:
        if (previous['priceField'] != PRICE_FIELD or previous['source'] != SOURCE or previous['subsetVersion'] != SUBSET_VERSION
                or previous['requestedItemIds'] != sorted(PUBLISHED_ITEMS)):
            return False
        iso_date(previous['fetchedAt'])
        last_modified(previous['sourceLastModified'])
        seen, times = set(), set()
        for item in previous['items']:
            key, price = item['itemId'], item[PRICE_FIELD]
            if (key not in PUBLISHED_ITEMS or key in seen or not (
                    (price is None and key in ITEMS) or
                    (type(price) in (int, float) and math.isfinite(price) and price > 0))):
                return False
            iso_date(item['updatedAt'])
            times.add(item['updatedAt'])
            seen.add(key)
        return set(ITEMS).issubset(seen) and len(times) == 1
    except (KeyError, TypeError, ValueError, OverflowError):
        return False


def update(output, input_path=None, modified=None, opener=urllib.request.urlopen):
    if input_path:
        modified = last_modified(modified)
        raw = Path(input_path).read_bytes()
    else:
        headers = {}
        if output.exists():
            try:
                previous = json.loads(output.read_text())
                if reusable_snapshot(previous):
                    headers['If-Modified-Since'] = previous['sourceLastModified']
            except (ValueError, TypeError):
                pass
        request = urllib.request.Request(SOURCE, headers=headers)
        try:
            with opener(request, timeout=60) as response:
                if response.status == 304:
                    if not headers:
                        raise ValueError('304 without reusable snapshot')
                    return False
                if response.status != 200:
                    raise ValueError('Unexpected HTTP status')
                modified = last_modified(response.headers.get('Last-Modified'))
                content_type = response.headers.get_content_type()
                if content_type not in ('text/csv', 'application/csv', 'text/plain', 'application/octet-stream'):
                    raise ValueError('Unexpected Content-Type')
                raw = response.read()
        except urllib.error.HTTPError as error:
            if error.code == 304 and headers:
                error.close()
                return False
            raise
    items = parse_csv(raw.decode('utf-8-sig'))
    snapshot = {'priceField': PRICE_FIELD, 'source': SOURCE, 'subsetVersion': SUBSET_VERSION,
                'requestedItemIds': sorted(PUBLISHED_ITEMS), 'sourceLastModified': modified,
                'fetchedAt': datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z'), 'items': items}
    encoded = (json.dumps(snapshot, ensure_ascii=False, indent=2, allow_nan=False) + '\n').encode()
    output.parent.mkdir(parents=True, exist_ok=True)
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(dir=output.parent, delete=False) as stream:
            temporary = stream.name
            stream.write(encoded)
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(temporary, output)
    finally:
        if temporary and os.path.exists(temporary):
            os.unlink(temporary)
    return True


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', type=Path, help='Seed from an already downloaded official CSV')
    parser.add_argument('--last-modified', help='Actual HTTP Last-Modified of seed CSV')
    parser.add_argument('--output', type=Path, default=Path(__file__).resolve().parents[1] / 'prices.json')
    args = parser.parse_args()
    if bool(args.input) != bool(args.last_modified):
        parser.error('--input and --last-modified must be used together')
    try:
        update(args.output, args.input, args.last_modified)
    except Exception as error:
        parser.exit(1, f'Price update failed: {error}\n')


if __name__ == '__main__':
    main()

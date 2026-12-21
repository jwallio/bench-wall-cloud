"""Reproduce the Phase 1 comparisons on one frozen scorecard."""
import argparse
from collections import Counter
import gzip
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FIXTURE = ROOT / 'tests/fixtures/phase1.json'
MODELS = ['NOAA GFS', 'ECMWF AIFS Single', 'Climatology', 'Persistence']


def read(path):
    raw = path.read_bytes()
    return json.loads(gzip.decompress(raw) if path.suffix == '.bin' else raw)


def cell(meta, metric, days, lead):
    var = 'precipitation_surface' if metric == 'ETS' else 'temperature_2m'
    v = meta['vm'].index([var, metric])
    return (v*len(meta['windows']) + meta['windows'].index(days))*len(meta['leads']) + meta['leads'].index(lead)


def digest(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def compare(before, after, parquet):
    fixture = read(FIXTURE)
    meta = read(after/'meta.json')
    old_meta = read(before/'meta.json')
    sha = digest(parquet)
    if sha != fixture['statistics_sha256'] or meta['statistics_sha256'] != sha:
        raise ValueError('Statistics SHA-256 does not match the frozen input')
    if (meta['period_end'] != fixture['end'] or any(meta[k] != old_meta[k] for k in
            ['vm', 'windows', 'leads', 'stations', 'models', 'period_end'])):
        raise ValueError('Snapshots use different stations, dates or cell layouts')
    if digest(before/'st/NC.json') != fixture['old_nc_sha256']:
        raise ValueError('Original NC snapshot differs from the pinned regression fixture')
    print('SHA-256', sha)
    old, new = (read(path/'states.json') for path in (before, after))
    nc, us = (read(after/'support'/f'{k}.bin') for k in ['NC', 'US'])
    if any(z['digest'] != sha or z['order'] != meta['order'] for z in [nc, us]):
        raise ValueError('Stale support files')
    names = meta['order']
    k = cell(meta, 'RMSE', 90, 1)
    bc = cell(meta, 'RMSE_bc', 90, 1)
    t, p = cell(meta, 'MAE', 7, 6), cell(meta, 'ETS', 7, 5)
    national, local = Counter(), Counter()
    for path in (before/'st').glob('*.json'):
        for rows in read(path)['s'].values():
            for name, row in rows.items():
                parts = row.split(',')
                for ix in (k, bc):
                    national[name, ix] += int(bool(parts[ix]))
                if path.stem == 'NC':
                    for ix in (t, p, k):
                        local[name, ix] += int(bool(parts[ix]))
    print('NC: value (stations), before -> after; available after count filter; excluded')
    for label, ix in [('Day 6 MAE C', t), ('Day 5 ETS', p)]:
        for name in MODELS:
            j = names.index(name)
            print(label, name, f"{old['NC'][name][ix]:.3f} ({local[name, ix]}) ->",
                  f"{new['NC'][name][ix]:.3f} ({nc['n'][j][ix]})",
                  nc['available'][j][ix], nc['excluded'][j][ix])
    g, c = 'NOAA GFS', 'Climatology'
    old_skill = 1 - (old['NC'][g][k]/old['NC'][c][k])**2
    j = names.index(g)
    skill = int(nc['skill'][j].split(',')[k])/meta['skill_scale']
    print(f"NC GFS Day 1 RMSE skill: {old_skill:.4%} ({local[g,k]}/{local[c,k]}) ->",
          f"{skill:.4%} ({nc['skill_n'][j][k]})")
    for ix, label in [(k, 'raw'), (bc, 'offset-corrected')]:
        print('US 90-day Day 1 temperature RMSE (C),', label)
        for is_new, values in [(False, old), (True, new)]:
            rows = []
            for j, name in enumerate(names):
                info = meta['registry'][name]
                if not info['enabled'] or info['reference'] or name == 'ECCC HRDPS':
                    continue  # old nationwide UI omitted HRDPS and all WeatherNext 3
                if is_new and not us['eligible'][j][ix]:
                    continue
                value = values['US'][name][ix]
                if value is not None:
                    n = us['n'][j][ix] if is_new else national[name, ix]
                    rows.append((round(value*1_000_000), name, n))
            print('after' if is_new else 'before', ' | '.join(
                f'{name} {x/1e6:.4f} ({n})' for x, name, n in sorted(rows)))
    for root in (before, after):
        files = [f for f in root.rglob('*') if f.is_file()]
        print(root, len(files), 'files', sum(f.stat().st_size for f in files), 'bytes')
    print('US excluded station-model-cells:', sum(map(sum, us['excluded'])))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--before', type=Path, default=ROOT/'.cache/before')
    parser.add_argument('--after', type=Path, default=ROOT/'.cache/verified')
    parser.add_argument('--parquet', type=Path, default=ROOT/'.cache/inputs/statistics.parquet')
    compare(**vars(parser.parse_args()))

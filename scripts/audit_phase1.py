"""Frozen Phase 1 audit. Run after compare_before_after.py on the same directories."""
from collections import Counter
from compare_before_after import ROOT, read, cell, FIXTURE

REGIONS = {
    'Northeast': 'CT ME MA NH RI VT NJ NY PA',
    'Midwest': 'IN IL MI OH WI IA KS MN MO NE ND SD',
    'South': 'DE FL GA MD NC SC VA DC WV AL KY MS TN AR LA OK TX',
    'West excluding AK/HI': 'AZ CO ID NM MT UT NV WY CA OR WA',
    'Alaska': 'AK', 'Hawaii': 'HI', 'Puerto Rico': 'PR',
}


def horizon(series):
    if series[0] is None:
        return '—'
    for i, x in enumerate(series):
        if x is None:
            return f'{i-1}*'
        if x <= 0:
            return str(i-1) if i else 'none'
    return f'{len(series)-1}+'


def report():
    data = ROOT/'.cache/verified'
    meta = read(data/'meta.json')
    assert meta['statistics_sha256'] == read(FIXTURE)['statistics_sha256']
    us = read(data/'support/US.bin')
    names = meta['order']
    old = read(ROOT/'.cache/before/states.json')
    states = read(data/'states.json')
    n, kept, total = Counter(), Counter(), Counter()
    cells = [cell(meta, 'RMSE', 90, d) for d in (1, 5, 9)]
    for path in sorted((data/'st').glob('*.json')):
        info = read(data/'support'/f'{path.stem}.bin')
        for sid, row in read(path)['s'].items():
            n[path.stem] += 1
            complete = [True]*len(cells)
            for j, name in enumerate(names):
                slots = row.get(name, '').split(',')
                total[name] += sum(map(bool, slots))
                if name in row:
                    counts = info['stations'][sid][str(j)][0].split(',')
                for ix, k in enumerate(cells):
                    if us['eligible'][j][k]:
                        complete[ix] &= bool(name in row and slots[k] and counts[k]
                                             and int(counts[k]) >= us['minimum'][j][k])
            for k, ok in zip(cells, complete):
                kept[path.stem, k] += ok
    for k in cells:
        assert sum(kept[s,k] for s in n) == us['n'][names.index('NOAA GFS')][k]
    print('# Phase 1 audit · December 20, 2026\n')
    print('## National station losses\n')
    print('90-day temperature RMSE. Counts are excluded from the common ranking set, relative to the full inventory. A missing territory has no input records.\n')
    print('| Region | Inventory | Dropped D1 | Dropped D5 | Dropped D9 |\n|---|---:|---:|---:|---:|')
    for region, codes in [*REGIONS.items(), ('Total', ' '.join(n))]:
        ids = codes.split()
        print('|', region, '|', sum(n[s] for s in ids), '|',
              ' | '.join(str(sum(n[s]-kept[s,k] for s in ids)) for k in cells), '|')
    print('\n## Sample count exclusions\n')
    print('Each denominator counts finite station × product × variable × metric × window × lead values before the national median-count filter. Baselines have already passed basic coverage. Hidden products are included. Review flags mark rates at least 25% above the pooled model-only rate. This descriptive screen excludes the two separately scored references from the comparison rate.\n')
    print('| Product | Excluded | Finite | Rate | Flag |\n|---|---:|---:|---:|---|')
    lost = {m: sum(us['excluded'][i]) for i, m in enumerate(names)}
    a, b = sum(lost.values()), sum(total.values())
    assert a == 289499
    models = sum(total[name] for name in names if not meta['registry'][name]['reference'])
    for name, count in [*sorted(lost.items(), key=lambda x: -x[1]/total[x[0]]), ('Total', a)]:
        denom = b if name == 'Total' else total[name]
        flag = 'Review' if name != 'Total' and count*models*4 >= 5*a*denom else ''
        print(f'| {name} | {count:,} | {denom:,} | {100*count/denom:.2f}% | {flag} |')
    print(f'\nModel-only total: {a:,} of {models:,} ({100*a/models:.2f}%).')
    print('\n## Climatology across leads\n')
    print('Station scores and counts are invariant. The following counts describe regional series with changing membership. They include changes in availability.\n')
    for region in ('US','NC'):
        vals = states[region]['Climatology']
        changed = sum(len(set(vals[i:i+10]))>1 for i in range(0,len(vals),10))
        print(f'- {region} has {changed} of {len(vals)//10} regional series varying across leads.')
    print('\n## Skill horizons\n')
    print('Last consecutive lead day beating climatology from Day 0, original → Phase 1. A star means the next lead is unavailable, + means still positive at the Day 9 limit, and none means no initial advantage. Phase 1 uses matched model–climatology pairs. Endpoint counts are for the revised lead shown (Day 0 for none).\n')
    for metric in ('RMSE','MAE'):
        print(f'### Temperature {metric}\n')
        for region in ('US','NC'):
            z = read(data/'support'/f'{region}.bin')
            print(f'| {region} | 7 days (n) | 14 days (n) | 90 days (n) |\n|---|---|---|---|')
            for j, name in enumerate(names):
                if not meta['registry'][name]['enabled'] or name in ('Climatology','ECCC HRDPS'):
                    continue
                parts = z['skill'][j].split(',')
                results = []
                for w in (7,14,90):
                    k = cell(meta, metric, w, 0)
                    v = old[region][name][k:k+10]
                    c = old[region]['Climatology'][k:k+10]
                    prev = [None if x is None or not y else round(y*10**6)-round(x*10**6)
                            for x,y in zip(v,c)]
                    current = [int(x) if x else None for x in parts[k:k+10]]
                    h = horizon(current)
                    end = int(h[0]) if h[0].isdigit() else 0
                    results.append(f"{horizon(prev)} → {h} ({z['skill_n'][j][k+end]:,})")
                print('|', name, '|', ' | '.join(results), '|')
            print()


if __name__ == '__main__':
    report()

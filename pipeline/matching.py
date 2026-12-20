"""Equal-station summaries. Each flat cell is metric × window × lead."""
import gzip
import json
import warnings
from pathlib import Path

import numpy as np

ELIGIBLE_PERCENT = 90
MEDIAN_PERCENT = 50
SKILL_SCALE = 10_000
NO_EVENTS, UNDEFINED, LOW_COVERAGE = 1, 2, 3
REFS = ('Climatology', 'Persistence')
SCALE = {'temperature_2m': 100, 'precipitation_surface': 1000}


def registry(models):
    """Keep source IDs intact. Unlaunched products cannot change default cohorts."""
    return {name: {'source': name, 'enabled': not name.startswith('Google WeatherNext 3'),
                   'reference': name in REFS}
            for name in [*models, *REFS]}


def minimum_counts(counts):
    """Ceil the percentage of the median. Missing rows have count -1."""
    with warnings.catch_warnings():
        warnings.filterwarnings('ignore', 'All-NaN slice encountered')
        twice = np.nanmedian(np.where(counts >= 0, counts, np.nan), axis=0) * 2
    return np.maximum(1, (np.nan_to_num(twice).astype(np.int64)*MEDIAN_PERCENT + 199)//200)


def matched_sets(finite, counts, enabled):
    """Return independent pair eligibility and common leaderboard membership."""
    floor = minimum_counts(counts)
    valid = finite & (counts >= floor)
    eligible = (valid.sum(0)*100 >= ELIGIBLE_PERCENT*len(valid)) & enabled[:, None]
    common = np.all(valid | ~eligible, axis=1, keepdims=True)
    ranked = valid & (~eligible | common)
    return floor, valid, eligible, ranked


def skills(q, valid, ref, powers):
    """q is station × model × cell in integer ticks. Zero denominators are undefined."""
    mask = valid & valid[:, ref:ref+1] & (powers > 0)
    x = q.astype(np.int64)
    terms = np.where(powers == 2, x*x, x)
    a = np.sum(terms, axis=0, where=mask)
    b = np.sum(np.broadcast_to(terms[:, ref:ref+1], mask.shape), axis=0, where=mask)
    result = np.divide(b-a, b, out=np.full(a.shape, np.nan), where=b > 0)
    return result, mask.sum(0)


def pairs(q, valid, counts, targets, higher):
    """National comparisons on paired stations, not states. Store each pair once."""
    loss = np.where(higher, -q, np.where(targets >= 0, np.abs(q-targets), q))
    for i in range(q.shape[1]):
        for j in range(i+1, q.shape[1]):
            both = valid[:, i] & valid[:, j]
            n = both.sum(0)
            if not n.any():
                continue
            diff = np.where(both, loss[:, i]-loss[:, j], 0).astype(np.int64)
            total = diff.sum(0)
            # |mean| > 2 standard errors, rearranged in integer tick units.
            # Python ints prevent overflow on extreme frequency-bias ratios.
            ss = (diff*diff).sum(0)
            consistent = np.array([k >= 5 and (k+3)*s*s > 4*k*v
                                   for k, s, v in zip(n.tolist(), total.tolist(), ss.tolist())])
            yield f'{i}/{j}', [n, np.sum(q[:, i], where=both, axis=0, dtype=np.int64),
                               np.sum(q[:, j], where=both, axis=0, dtype=np.int64),
                               (diff < 0).sum(0), (diff > 0).sum(0), np.sign(total)*consistent,
                               np.sum(counts[:, i], where=both, axis=0, dtype=np.int64),
                               np.sum(counts[:, j], where=both, axis=0, dtype=np.int64)]


def encode(row, present):
    return ','.join(str(int(v)) if ok else '' for v, ok in zip(row, present))


def write(path: Path, data, compressed=False):
    raw = json.dumps(data, allow_nan=False, separators=(',', ':')).encode()
    path.parent.mkdir(exist_ok=True, parents=True)
    tmp = path.with_suffix('.part')
    tmp.write_bytes(gzip.compress(raw, compresslevel=3, mtime=0) if compressed else raw)
    tmp.replace(path)


def terrain(stations):
    """Keys and boundaries mirror groupsFor in site/app.js."""
    if len(stations) < 9:
        return
    heights = np.array([np.nan if s['elev'] is None else s['elev'] for s in stations])
    if stations[0]['state'] == 'NC':
        groups = {'mtn': heights >= 450, 'pied': (heights >= 90) & (heights < 450), 'coast': heights < 90}
    else:
        e = np.sort(heights[np.isfinite(heights)])
        if len(e) < 9:
            return
        lo, hi = e[len(e)//3], e[2*len(e)//3]
        groups = {'low': heights < lo, 'mid': (heights >= lo) & (heights < hi), 'high': heights >= hi}
    for name, mask in groups.items():
        if mask.sum() >= 3:
            yield name, mask


def summarize(q, counts, finite, names, enabled, powers, scale, national=False, vm=None, per=None):
    floor, valid, eligible, chosen = matched_sets(finite, counts, enabled)
    n = chosen.sum(0)
    samples = np.sum(counts, where=chosen, axis=0, dtype=np.int64)
    totals = np.sum(q, where=chosen, axis=0, dtype=np.int64)
    avg = np.divide(totals, n*scale, out=np.full(n.shape, np.nan), where=n > 0)
    scores = {name: [None if not np.isfinite(x) else round(float(x), 6) for x in row]
              for name, row in zip(names, avg)}
    stats = dict(n=n.tolist(), samples=samples.tolist(), minimum=floor.tolist(),
                 available=valid.sum(0).tolist(), eligible=eligible.astype(int).tolist(),
                 excluded=(finite & ~valid).sum(0).tolist())
    if 'Climatology' in names:
        skill, sn = skills(q, valid, names.index('Climatology'), powers)
        stats.update(skill=[encode(np.rint(row*SKILL_SCALE), np.isfinite(row)) for row in skill],
                     skill_n=sn.tolist())
    if national:
        targets = np.repeat([SCALE[v] if m == 'FrequencyBias' else 0 if m == 'Bias' else -1
                             for v, m in vm], per)
        higher = np.repeat([m in ('ETS', 'HSS', 'FSS') for v, m in vm], per)
        stats['pairs'] = {key: [row.tolist() for row in rows]
                          for key, rows in pairs(q, valid, counts, targets, higher)}
    return scores, stats

def publish(out, meta, names, values, counts, flags):
    stations = meta['stations']
    vm = meta['vm']
    per = len(meta['windows'])*len(meta['leads'])
    scale = [SCALE[v] for v, _ in vm]
    ticks = np.repeat(scale, per)
    powers = np.repeat([2 if m.startswith('RMSE') else 1 if m.startswith(('MAE', 'CRPS')) else 0
                        for _, m in vm], per)
    finite = np.isfinite(values)
    q = np.rint(np.where(finite, values, 0).astype(np.float64) * ticks).astype(np.int64)
    enabled = np.array([meta['registry'][m]['enabled'] for m in names])
    meta.update(order=names, scale=scale, skill_scale=SKILL_SCALE, eligible_percent=ELIGIBLE_PERCENT,
                median_percent=MEDIAN_PERCENT, status_codes={NO_EVENTS: 'undefined (no events)',
                UNDEFINED: 'undefined', LOW_COVERAGE: 'insufficient coverage'})
    by_state = {}
    for i, st in enumerate(stations):
        by_state.setdefault(st['state'], []).append(i)
    states = {}
    meta['ranked'] = {}
    for region, idx in [('US', slice(None)), *sorted(by_state.items())]:
        a, c, f = q[idx], counts[idx], finite[idx]
        states[region], stats = summarize(a, c, f, names, enabled, powers, ticks,
                                          region == 'US', vm, per)
        # The nationwide map also needs the eligibility bits for every state.
        meta['ranked'][region] = [''.join(map(str, row)) for row in stats['eligible']]
        if region != 'US':
            local = [stations[i] for i in idx]
            groups = {}
            for g, mask in terrain(local):
                gs, support = summarize(a[mask], c[mask], f[mask], names, enabled, powers, ticks)
                groups[g] = dict(scores=gs, **support)
            stats['groups'] = groups
            station_file = {k: meta[k] for k in ('vm', 'windows', 'leads', 'scale')}
            station_file['digest'] = meta['statistics_sha256']
            station_file['s'] = {}
            detail = {}
            for i, st in enumerate(local):
                sid = st['id']
                rows = station_file['s'][sid] = {}
                data = detail[sid] = {}
                if 'Climatology' in names:
                    skill, _ = skills(a[i:i+1], f[i:i+1], names.index('Climatology'), powers)
                for j, name in enumerate(names):
                    present = c[i, j] >= 0
                    if not present.any():
                        continue
                    rows[name] = encode(a[i, j], f[i, j])
                    codes = flags[idx[i], j]
                    data[j] = [encode(c[i, j], present),
                               {int(k): int(codes[k]) for k in np.flatnonzero(codes)},
                               encode(np.rint(skill[j]*SKILL_SCALE), np.isfinite(skill[j]))
                               if 'Climatology' in names else '']
            write(out / 'st' / f'{region}.json', station_file)
            stats['stations'] = detail
        stats.update(schema=meta['schema'], digest=meta['statistics_sha256'], order=names)
        write(out / 'support' / f'{region}.bin', stats, compressed=True)
        if region == 'US':
            print('National low-count exclusions (station/model/cells):', sum(map(sum, stats['excluded'])))
    write(out / 'states.json', states)
    write(out / 'meta.json', meta)

"""Equal-station summaries. Each flat cell is metric × window × lead."""
import gzip
import math
import json
import warnings
from pathlib import Path

import numpy as np

ELIGIBLE_PERCENT = 90
MEDIAN_PERCENT = 50
SKILL_SCALE = 10_000
NO_EVENTS, UNDEFINED, LOW_COVERAGE, NO_PRIOR = 1, 2, 3, 4
REFS = ('Climatology', 'Persistence')
SCALE = {'temperature_2m': 100, 'precipitation_surface': 1000}


def registry(models):
    """Fail closed on new upstream IDs until their scientific class is known."""
    classes = {
        'NOAA GFS': ('raw', 'Global NWP', 'GFS'),
        'NOAA HRRR': ('raw', 'Regional NWP', 'HRRR'),
        'NOAA RRFS, virtual': ('raw', 'Regional NWP', 'RRFS'),
        'ECCC HRDPS': ('raw', 'Regional NWP', 'HRDPS'),
        'ECMWF AIFS Single': ('raw', 'AI/ML', 'AIFS Single'),
        'NOAA GEFS': ('ensemble', 'Ensemble', 'GEFS'),
        'ECMWF IFS ENS': ('ensemble', 'Ensemble', 'IFS ENS'),
        'ECMWF AIFS ENS': ('ensemble', 'Ensemble', 'AIFS ENS'),
        'NOAA RRFS ENS, virtual': ('ensemble', 'Ensemble', 'RRFS ENS'),
        'NOAA REFS, virtual': ('ensemble', 'Ensemble mean', 'REFS'),
        'Google WeatherNext 2, virtual': ('ensemble', 'Ensemble', 'WeatherNext 2'),
    }
    for duration, label in [('48 hour', '48h'), ('15 day', '15d')]:
        stem = f'Google WeatherNext 3, {duration}, '
        classes[stem+'0.1 degree, virtual'] = ('ensemble', 'Ensemble mean', f'WN3 {label} 0.1°')
        classes[stem+'0.05 degree, station-trained, virtual'] = (
            'station', 'Station-trained mean', f'WN3 {label} 0.05°')
    for name in REFS:
        classes[name] = ('reference', 'Reference', name)
    result = {}
    for name in [*models, *REFS]:
        tier, kind, label = classes.get(name, ('unknown', 'Unclassified', name))
        result[name] = dict(source=name, enabled=tier != 'unknown', tier=tier,
                            label=label, category=kind, reference=name in REFS)
    return result


def minimum_counts(counts):
    """Ceil the percentage of the median. Missing rows have count -1."""
    with warnings.catch_warnings():
        warnings.filterwarnings('ignore', 'All-NaN slice encountered')
        twice = np.nanmedian(np.where(counts >= 0, counts, np.nan), axis=0) * 2
    return np.maximum(1, (np.nan_to_num(twice).astype(np.int64)*MEDIAN_PERCENT + 199)//200)


def matched_sets(finite, counts, enabled, tiers=None):
    """Return independent pair eligibility and common leaderboard membership."""
    floor = minimum_counts(counts)
    valid = finite & (counts >= floor)
    eligible = (valid.sum(0)*100 >= ELIGIBLE_PERCENT*len(valid)) & enabled[:, None]
    ranked = valid.copy()
    # Never let a reference or a different forecast class change a ranking.
    groups = np.zeros(len(enabled), int) if tiers is None else np.asarray(tiers)
    for tier in np.unique(groups):
        group = groups == tier
        if tier == 'reference':
            eligible[group] = False
            continue
        common = np.all(valid[:, group] | ~eligible[group], axis=1, keepdims=True)
        ranked[:, group] &= (~eligible[group] | common)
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


def t975(df):
    """Two-sided 5% cutoff, integer millionths. Integrate t via x=sqrt(df)*tan(theta).

    The density in theta is proportional to cos(theta)**(df-1). The integral
    follows the standard two-step reduction. This avoids a SciPy dependency.
    """
    def integral(theta):
        s, c = math.sin(theta), math.cos(theta)
        a, b = theta, s
        for n in range(2, df):
            a, b = b, (s*c**(n-1)+(n-1)*a)/n
        return a if df == 1 else b

    lo, hi = 0., math.pi/2
    target = .95*integral(hi)
    for _ in range(56):
        mid = (lo+hi)/2
        if integral(mid) < target:
            lo = mid
        else:
            hi = mid
    return round(math.sqrt(df)*math.tan(hi)*1_000_000)


# Index by number of clusters. Include DC and PR for future inventories.
CRITICAL = [None]*5 + [t975(g-1) for g in range(5, 53)]


def paired_direction(diff, both, groups):
    """Integer CR1 test with station-weighted geographic means."""
    total = diff.sum(0).tolist()
    n = both.sum(0).tolist()
    sums = [diff[idx].sum(0).tolist() for idx in groups]
    sizes = [both[idx].sum(0).tolist() for idx in groups]
    result = []
    for t, k, by_group, weights in zip(total, n, zip(*sums), zip(*sizes)):
        g = sum(w > 0 for w in weights)
        # Python integers avoid overflow for squared, scaled sums.
        ss = sum((k*a-w*t)**2 for a, w in zip(by_group, weights))
        result.append(g >= 5 and (g-1)*k*k*t*t*10**12 > CRITICAL[g]**2*g*ss)
    return np.sign(total)*result


def pairs(q, valid, counts, targets, higher, groups, rms=None):
    """Equal-station estimates and a separate test clustered by state."""
    loss = np.where(higher, -q, np.where(targets >= 0, np.abs(q-targets), q))
    if rms is not None:
        loss[:, :, rms] = q[:, :, rms]**2
    terms = np.where(rms, loss, q) if rms is not None else q
    for i in range(q.shape[1]):
        for j in range(i+1, q.shape[1]):
            both = valid[:, i] & valid[:, j]
            n = both.sum(0)
            if not n.any():
                continue
            diff = np.where(both, loss[:, i]-loss[:, j], 0).astype(np.int64)
            direction = paired_direction(diff, both, groups)
            yield f'{i}/{j}', [n, np.sum(terms[:, i], where=both, axis=0, dtype=np.int64),
                               np.sum(terms[:, j], where=both, axis=0, dtype=np.int64),
                               (diff < 0).sum(0), (diff > 0).sum(0), direction,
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


def summarize(q, counts, finite, names, enabled, powers, scale, national=False, vm=None, per=None, tiers=None, geography=None, groups=None):
    floor, valid, eligible, chosen = matched_sets(finite, counts, enabled, tiers)
    n = chosen.sum(0)
    samples = np.sum(counts, where=chosen, axis=0, dtype=np.int64)
    totals = np.sum(q, where=chosen, axis=0, dtype=np.int64)
    avg = np.divide(totals, n*scale, out=np.full(n.shape, np.nan), where=n > 0)
    rms = powers == 2
    squares = np.sum(q[:, :, rms]**2, where=chosen[:, :, rms], axis=0, dtype=np.int64)
    avg[:, rms] = np.sqrt(np.divide(squares, n[:, rms], where=n[:, rms] > 0,
                                     out=np.full(squares.shape, np.nan))) / scale[rms]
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
        stats['outside'] = {code: chosen[mask].sum(0).tolist() for code, mask in geography.items()}
        targets = np.repeat([SCALE[v] if m == 'FrequencyBias' else 0 if m == 'Bias' else -1
                             for v, m in vm], per)
        higher = np.repeat([m in ('ETS', 'HSS', 'FSS') for v, m in vm], per)
        stats['pairs'] = {key: [row.tolist() for row in rows]
                          for key, rows in pairs(q, valid, counts, targets, higher, groups, rms)}
    return scores, stats

def lead_files(out, meta, q, counts, finite):
    """One on-demand file per metric/window for arbitrary visible model intersections."""
    width = len(meta['leads'])
    for start in range(0, q.shape[2], width):
        sl = slice(start, start+width)
        rows = {}
        for j, name in enumerate(meta['order']):
            ok = finite[:, j, sl]
            if not ok.any():
                continue
            rows[name] = [np.where(ok, q[:, j, sl], 0).ravel().tolist(),
                          np.where(ok, counts[:, j, sl], -1).ravel().tolist()]
        write(out / 'lead' / f'{start}.bin',
              dict(version=meta['lead_version'], digest=meta['statistics_sha256'], start=start, order=list(rows),
                   stations=[s['id'] for s in meta['stations']], rows=rows), compressed=True)


def publish(out, meta, names, values, counts, flags):
    stations = meta['stations']
    vm = meta['vm']
    per = len(meta['windows'])*len(meta['leads'])
    scale = [1000 if v == 'temperature_2m' and (m.startswith('RMSE') or m == 'Bias')
             else SCALE[v] for v, m in vm]
    ticks = np.repeat(scale, per)
    powers = np.repeat([2 if m.startswith('RMSE') else 1 if m.startswith(('MAE', 'CRPS')) else 0
                        for _, m in vm], per)
    finite = np.isfinite(values)
    q = np.rint(np.where(finite, values, 0).astype(np.float64) * ticks).astype(np.int64)
    enabled = np.array([meta['registry'][m]['enabled'] for m in names])
    tiers = [meta['registry'][name]['tier'] for name in names]
    meta.update(schema=5, rmse_aggregation='equal_station_mse', t975_micro=CRITICAL, order=names, scale=scale, skill_scale=SKILL_SCALE, eligible_percent=ELIGIBLE_PERCENT,
                median_percent=MEDIAN_PERCENT, status_codes={NO_EVENTS: 'undefined (no events)',
                UNDEFINED: 'undefined', LOW_COVERAGE: 'insufficient coverage',
                NO_PRIOR: 'undefined (insufficient or unmatched prior data)'})
    geo = json.loads(Path(__file__).with_name('geography.json').read_text())
    for s in stations:
        row = geo.get(s['id'])
        if not row or row[:2] != [s['lat'], s['lon']]:
            row = [None]*4  # unmatched stations must never inherit stale geography
        s['division'] = row[2]
        s['coast_tenths_km'] = row[3]
    meta['lead_version'] = 2
    lead_files(out, meta, q, counts, finite)
    by_state = {}
    for i, st in enumerate(stations):
        by_state.setdefault(st['state'], []).append(i)
    states = {}
    geography = {code: np.array([s['state'] == code for s in stations]) for code in ('AK','HI','PR')}
    map_stats = {}
    meta['ranked'] = {}
    for region, idx in [('US', slice(None)), *sorted(by_state.items())]:
        a, c, f = q[idx], counts[idx], finite[idx]
        states[region], stats = summarize(a, c, f, names, enabled, powers, ticks,
                                          region == 'US', vm, per, tiers, geography, by_state.values())
        # The nationwide map also needs the eligibility bits for every state.
        meta['ranked'][region] = [''.join(map(str, row)) for row in stats['eligible']]
        if region != 'US':
            map_stats[region] = {k: stats[k] for k in ('n', 'samples')}
            local = [stations[i] for i in idx]
            groups = {}
            for g, mask in terrain(local):
                gs, support = summarize(a[mask], c[mask], f[mask], names, enabled, powers, ticks, tiers=tiers)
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
        if region == 'US':
            national = stats
            print('National low-count exclusions (station/model/cells):', sum(map(sum, stats['excluded'])))
        else:
            write(out / 'support' / f'{region}.bin', stats, compressed=True)
    national['states'] = map_stats
    write(out / 'support/US.bin', national, compressed=True)
    write(out / 'states.json', states)
    write(out / 'meta.json', meta)

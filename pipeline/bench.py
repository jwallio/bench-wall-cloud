"""Forecast Verification Bench data pipeline.

Builds the static data behind bench.wall.cloud from dynamical.org sources:
  * model scores: dynamical.org forecast scorecard (statistics.parquet, stations.csv)
  * reference forecasts we score ourselves: climatology and persistence, from dynamical.org's
    ASOS archive (asos-parquet on Source Cooperative), processed the same way as the scorecard
  * storm case studies: gridded MRMS vs model precipitation from dynamical.org Zarr stores

Usage:
  python pipeline/bench.py all   --out dist/data --cache .cache
  python pipeline/bench.py scores|obs|baselines --out ... --cache ...
  python pipeline/bench.py case nov2026-nc --out ...

Heavy lifting runs in Polars (a Rust query engine): Parquet is read over HTTP with range requests,
selecting only the needed columns, so one year of hourly observations (about 54 million rows)
takes seconds instead of minutes.
"""
from __future__ import annotations
import argparse, hashlib, csv, datetime as dt, io, json, os, re, sys, time, urllib.request
from pathlib import Path
import numpy as np
import polars as pl
if __package__:
    from .matching import publish, registry, NO_EVENTS, UNDEFINED, LOW_COVERAGE, NO_PRIOR
else:
    from matching import publish, registry, NO_EVENTS, UNDEFINED, LOW_COVERAGE, NO_PRIOR

SCORECARD = 'https://assets.dynamical.org/scorecard'
ASOS = 'https://data.source.coop/dynamical/asos-parquet/year={year}/data.parquet'
TEMP = ['RMSE', 'RMSE_bc', 'MAE', 'MAE_bc', 'Bias', 'CRPS', 'CRPS_bc']
PREC = ['ETS', 'HSS', 'FSS', 'FrequencyBias', 'MAE', 'Bias', 'CRPS']
VM = [('temperature_2m', m) for m in TEMP] + [('precipitation_surface', m) for m in PREC]
PREC_AMOUNT = {'MAE', 'Bias', 'CRPS'}  # mm/s in source -> mm/day here
NS_DAY = 86_400_000_000_000
REFS = ['Climatology', 'Persistence']
CLIM_YEARS_N = 10
WET = 0.1  # mm/h, dynamical.org's wet threshold for 6-hour mean rates
BASELINE_COVERAGE_PERCENT = 75
OFFSET_DAYS = 180
RECENT_WINDOWS = {7: 30, 14: 90, 30: 90, 90: 180}
PRIOR_METRICS = ('RMSE_prior', 'RMSE_pool', 'RMSE_recent')
VM.extend(('temperature_2m', m) for m in PRIOR_METRICS)


def log(*a):
    print(time.strftime('%H:%M:%S'), *a, flush=True)


def download(url: str, path: Path) -> bool:
    """Download if changed (ETag/Last-Modified kept next to the file). Returns True if new content."""
    if os.environ.get('BENCH_OFFLINE'):
        if not path.exists():
            raise FileNotFoundError(f'Offline input missing: {path}')
        return False
    meta = path.with_suffix(path.suffix + '.etag')
    req = urllib.request.Request(url)
    if path.exists() and meta.exists():
        et = meta.read_text().strip()
        if et: req.add_header('If-None-Match', et)
    try:
        with urllib.request.urlopen(req, timeout=300) as r:
            data = r.read(); et = r.headers.get('ETag') or ''
    except urllib.error.HTTPError as e:
        if e.code == 304: return False
        raise
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + '.part'); tmp.write_bytes(data); tmp.replace(path)
    meta.write_text(et)
    return True


def clean_name(n: str) -> str:
    """'ASHEVILLE_MUNICIPAL_(ASOS)' -> 'Asheville Municipal'; leaves mixed-case names alone."""
    s = re.sub(r'_?\((ASOS|AWOS)\)', '', n).replace('_', ' ').strip()
    if s.upper() == s:
        s = re.sub(r'[A-Za-z]+', lambda m: m.group(0).capitalize(), s.lower())
    return re.sub(r'\s+', ' ', s)


# ---------------------------------------------------------------- scores (dynamical.org scorecard)
def load_stations(cache: Path) -> dict:
    st = {}
    for r in csv.DictReader(open(cache / 'stations.csv')):
        if r.get('country') != 'US': continue
        try: lat, lon = float(r['latitude']), float(r['longitude'])
        except ValueError: continue
        try: elev = round(float(r['elevation']))
        except (ValueError, KeyError): elev = None
        st[r['station_id']] = dict(id=r['station_id'], name=clean_name(r['name']), lat=round(lat, 4), lon=round(lon, 4),
                                   state=r['state'], county=r['county'] or '', elev=elev)
    return st


PRIOR_COVERAGE_PERCENT = 50


def prior_scores(rmse, bias, long_bias, n, long_n, aligned, days, outer=180):
    """Station × model × lead. Subtract nested signed-error sums before rounding."""
    # Estimate cadence separately for each model/lead, using positive Bias counts.
    import warnings
    with warnings.catch_warnings():
        warnings.filterwarnings('ignore', 'All-NaN slice encountered')
        twice = np.nanmedian(np.where(n > 0, n, np.nan), axis=0) * 2
    typical = np.nan_to_num(twice).astype(np.int64)
    denominator = 200 * days
    floor = np.maximum(1, (typical * (outer-days) * PRIOR_COVERAGE_PERCENT
                           + denominator-1) // denominator)
    prior_n = long_n.astype(np.int64) - n
    ok = (aligned & (n > 0) & (prior_n >= floor) & np.isfinite(long_bias)
          & np.isfinite(bias) & np.isfinite(rmse) & (rmse >= np.abs(bias)))
    total = np.where(ok, long_bias.astype(float)*long_n - bias.astype(float)*n, 0)
    pooled_n = np.where(ok, prior_n, 0).sum(-1, keepdims=True)
    offsets = (total / np.maximum(prior_n, 1),
               total.sum(-1, keepdims=True) / np.maximum(pooled_n, 1))
    # Same scored stations for both estimators. Preserve deterioration.
    return [np.where(ok, np.sqrt(np.maximum(0, rmse.astype(float)**2
                                             - 2*c*bias + c*c)), np.nan) for c in offsets]


def add_prior_scores(df, values, counts, flags, windows, leads):
    if 180 not in windows:
        raise ValueError('180-day Bias required for prior offsets')
    width = len(windows)*len(leads)
    def block(metric, array):
        start = VM.index(('temperature_2m', metric))*width
        return array[:, :, start:start+width].reshape(*array.shape[:2], len(windows), len(leads))

    # Validate dates per station rather than assuming that all stations report daily.
    ends = {}
    for metric in ('Bias', 'RMSE'):
        rows = df.filter((pl.col('variable') == 'temperature_2m') & (pl.col('metric') == metric))
        dates = np.full((*values.shape[:2], width), -1, np.int64)
        dates[rows['sid'].to_numpy(), rows['mid'].to_numpy(), rows['cell'].to_numpy() % width] = (
            rows['max_valid'].cast(pl.Int64).fill_null(-1).to_numpy())
        ends[metric] = dates.reshape(*values.shape[:2], len(windows), len(leads))
    bias, rmse = block('Bias', values), block('RMSE', values)
    n, nr = block('Bias', counts), block('RMSE', counts)
    for j, w in enumerate(windows):
        if w not in RECENT_WINDOWS:
            continue

        def fit(outer):
            k = windows.index(outer)
            end = ends['Bias'][:, :, j]
            aligned = ((end >= 0) & (end == ends['Bias'][:, :, k]) & (end == ends['RMSE'][:, :, j])
                       & (n[:, :, j] == nr[:, :, j]))
            return prior_scores(rmse[:, :, j], bias[:, :, j], bias[:, :, k],
                                n[:, :, j], n[:, :, k], aligned, w, outer)

        per_lead, pooled = fit(180)
        recent = per_lead if RECENT_WINDOWS[w] == 180 else fit(RECENT_WINDOWS[w])[0]
        for metric, score in zip(PRIOR_METRICS, (per_lead, pooled, recent), strict=True):
            block(metric, values)[:, :, j] = score
            block(metric, counts)[:, :, j] = nr[:, :, j]
            block(metric, flags)[:, :, j] = np.where(
                (nr[:, :, j] >= 0) & ~np.isfinite(score), NO_PRIOR, 0)


def build_scores(out: Path, cache: Path, *, intermediate=False):
    t0 = time.time()
    download(f'{SCORECARD}/stations.csv', cache / 'stations.csv')
    download(f'{SCORECARD}/statistics.parquet', cache / 'statistics.parquet')
    stations = load_stations(cache)
    parquet = cache / 'statistics.parquet'
    with parquet.open('rb') as stream:
        digest = hashlib.file_digest(stream, 'sha256').hexdigest()
    df = pl.read_parquet(parquet, columns=['station_id', 'model', 'variable', 'metric', 'lead_time',
                                         'window', 'value', 'count', 'min_valid', 'max_valid'])
    if df['count'].null_count() or df['count'].min() < 0 or df['value'].is_infinite().any():
        raise ValueError('Invalid score or sample count')
    log('scorecard rows', df.height)
    vm_df = pl.DataFrame({'variable': [v for v, _ in VM], 'metric': [m for _, m in VM], 'vm': list(range(len(VM)))}, schema={'variable': pl.Utf8, 'metric': pl.Utf8, 'vm': pl.Int32})
    df = df.with_columns(pl.col('variable').cast(pl.Utf8), pl.col('metric').cast(pl.Utf8), pl.col('model').cast(pl.Utf8), pl.col('station_id').cast(pl.Utf8))
    unknown = df.join(vm_df, on=['variable', 'metric'], how='anti').select('variable', 'metric').unique()
    if unknown.height: log('WARNING: unknown variable/metric pairs ignored:', unknown.rows())
    df = (df.join(vm_df, on=['variable', 'metric'])
            .with_columns((pl.col('lead_time').cast(pl.Int64) // NS_DAY).cast(pl.Int32).alias('lead'),
                          (pl.col('window').cast(pl.Int64) / NS_DAY).round().cast(pl.Int32).alias('wd'))
            .with_columns(pl.when(pl.col('variable').eq('precipitation_surface') & pl.col('metric').is_in(list(PREC_AMOUNT)))
                            .then(pl.col('value') * 86400.0).otherwise(pl.col('value')).alias('value')))
    windows = sorted(df['wd'].unique().to_list()); leads = list(range(int(df['lead'].max()) + 1))
    W, L = len(windows), len(leads)
    ids = sorted(s for s in df['station_id'].unique() if s in stations and stations[s]['state'])
    models = sorted(df['model'].unique().to_list())
    df = df.filter(pl.col('station_id').is_in(ids)).with_columns(
        pl.col('station_id').replace_strict(dict(zip(ids, range(len(ids)))), return_dtype=pl.Int32).alias('sid'),
        pl.col('model').replace_strict(dict(zip(models, range(len(models)))), return_dtype=pl.Int32).alias('mid'),
        ((pl.col('vm') * W + pl.col('wd').replace_strict(windows, list(range(W)))) * L + pl.col('lead')).alias('cell'))
    if df['lead'].min() < 0 or df['wd'].min() < 1:
        raise ValueError('Invalid window or lead')
    shape = (len(ids), len(models), len(VM)*W*L)
    idx = tuple(df[k].to_numpy() for k in ('sid', 'mid', 'cell'))
    values = np.full(shape, np.nan, np.float32)
    counts = np.full(shape, -1, np.int32)  # missing row distinct from count zero
    values[idx] = df['value'].to_numpy()
    counts[idx] = df['count'].to_numpy()
    if np.count_nonzero(counts >= 0) != df.height:
        raise ValueError('Duplicate station/model/cell')
    flags = np.zeros(shape, np.uint8)
    flags[(counts >= 0) & ~np.isfinite(values)] = UNDEFINED
    # Null ETS/HSS can also mean all-wet. Require a matching undefined
    # frequency bias (no observed wet bins) to infer a dry contingency table.
    cell = lambda m: slice((len(TEMP)+PREC.index(m))*W*L, (len(TEMP)+PREC.index(m)+1)*W*L)
    freq = cell('FrequencyBias')
    for metric in ('ETS', 'HSS'):
        c = cell(metric)
        dry = ((flags[:, :, c] == UNDEFINED) & (counts[:, :, c] > 0)
               & (counts[:, :, c] == counts[:, :, freq]) & (flags[:, :, freq] == UNDEFINED))
        flags[:, :, c][dry] = NO_EVENTS
    add_prior_scores(df, values, counts, flags, windows, leads)
    period_end = df['max_valid'].max(); w_max = max(windows)
    pstart = df.filter(pl.col('wd') == w_max)['min_valid'].min()
    fmt_d = lambda v: (v if isinstance(v, dt.datetime) else dt.datetime.fromtimestamp(v / 1e9, dt.UTC)).strftime('%Y-%m-%d')
    meta = dict(source='dynamical.org forecast scorecard (statistics.parquet, stations.csv), CC BY-NC-SA 4.0',
                built=dt.datetime.now(dt.UTC).strftime('%Y-%m-%dT%H:%MZ'),
                models=models, vm=[list(x) for x in VM], windows=windows, leads=leads,
                period_end=fmt_d(period_end), period_start_max=fmt_d(pstart), period_start_180=fmt_d(pstart),
                units={'temperature_2m': 'degC', 'precipitation_amount': 'mm/day'},
                stations=[stations[s] for s in ids], registry=registry(models),
                schema=2, recent_windows=RECENT_WINDOWS, prior_coverage_percent=PRIOR_COVERAGE_PERCENT, statistics_sha256=digest, baseline_coverage_percent=BASELINE_COVERAGE_PERCENT)
    # The baseline step reads the unfiltered station cube. Never re-average
    # the already matched regional summaries or rounded station exports.
    np.savez(cache / 'scores_arrays.npz', values=values, counts=counts, flags=flags,
             digest=digest, ids=ids, models=models)
    if intermediate:
        write_json(out / 'meta.json', meta)
    else:
        publish(out, meta, models, values, counts, flags)
    log(f'scores: {len(ids)} stations, period end {meta["period_end"]}, {time.time() - t0:.0f}s')


def write_json(path: Path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix('.part'); tmp.write_text(json.dumps(obj, separators=(',', ':'))); tmp.replace(path)


# ---------------------------------------------------------------- observations cache
def obs_year(year: int, ids: list[str], cache: Path):
    """Hourly-binned ASOS obs for one year, as dense int16 matrices (stations x hours of year).
    Temperature: hourly mean, 0.1 degC. Precipitation: hourly max of p01m, 0.1 mm. Missing = -32768."""
    t0 = time.time()
    lf = (pl.scan_parquet(ASOS.format(year=year))
            .select('station', 'valid', 'tmpc', 'p01m')
            .filter(pl.col('station').is_in(ids))
            .with_columns((pl.col('valid').dt.epoch('s') // 3600).cast(pl.Int64).alias('h'),
                          pl.when(pl.col('p01m') >= 0).then(pl.col('p01m')).alias('p'))
            .group_by('station', 'h').agg(pl.col('tmpc').mean().alias('t'), pl.col('p').max().alias('p')))
    df = lf.collect()
    h0 = int(dt.datetime(year, 1, 1, tzinfo=dt.UTC).timestamp() // 3600)
    nh = int(dt.datetime(year + 1, 1, 1, tzinfo=dt.UTC).timestamp() // 3600) - h0
    sids = sorted(df['station'].unique().to_list()); idx = {s: i for i, s in enumerate(sids)}
    T = np.full((len(sids), nh), -32768, np.int16); P = np.full((len(sids), nh), -32768, np.int16)
    si = df['station'].replace_strict(idx, return_dtype=pl.Int32).to_numpy(); hi = df['h'].to_numpy() - h0
    ok = (hi >= 0) & (hi < nh)
    t = df['t'].to_numpy(); p = df['p'].to_numpy()
    tv = np.where(np.isfinite(t), np.clip(np.round(t * 10), -32000, 32000), -32768).astype(np.int16)
    pv = np.where(np.isfinite(p), np.clip(np.round(p * 10), 0, 32000), -32768).astype(np.int16)
    T[si[ok], hi[ok]] = tv[ok]; P[si[ok], hi[ok]] = pv[ok]
    (cache / 'obs').mkdir(parents=True, exist_ok=True)
    np.savez_compressed(cache / 'obs' / f'{year}.npz', ids=np.array(sids), h0=h0, t=T, p=P)
    log(f'obs {year}: {df.height:,} station-hours, {len(sids)} stations, {time.time() - t0:.0f}s, '
        f'{os.path.getsize(cache / "obs" / f"{year}.npz") / 1e6:.0f} MB')


def update_obs(out: Path, cache: Path, refresh_years: list[int] | None = None):
    meta = json.loads((out / 'meta.json').read_text())
    ids = [s['id'] for s in meta['stations']]
    end = dt.date.fromisoformat(meta['period_end'])
    years = observation_years(end, max(meta['windows']))
    # the current year always changes; the previous year only while late reports still arrive
    refresh = set(refresh_years or [end.year] + ([end.year - 1] if end.timetuple().tm_yday <= 31 else []))
    for y in years:
        f = cache / 'obs' / f'{y}.npz'
        if os.environ.get('BENCH_OFFLINE'):
            if not f.exists():
                raise FileNotFoundError(f'Offline observation cache missing: {f}')
            continue
        if y in refresh or not f.exists():
            for attempt in range(3):
                try: obs_year(y, ids, cache); break
                except Exception as e:
                    log(f'obs {y} attempt {attempt + 1} failed: {e!r}'[:300])
                    if attempt == 2: raise
                    time.sleep(10)
    if os.environ.get('BENCH_OFFLINE'):
        return
    for f in (cache / 'obs').glob('*.npz'):
        if int(f.stem) not in years: f.unlink(); log('dropped old obs year', f.stem)


# ---------------------------------------------------------------- baselines
def load_obs(cache: Path, ids: list[str], years: list[int]):
    """Stack cached years aligned to `ids`, hourly from Jan 1 of the first year.
    Returns temperature as int16 tenths of a degree (-32768 = missing; about 0.5 GB for 11 years) and
    precipitation already reduced to 6-hour mean rates in mm/h (float32, NaN = fewer than 4 valid hours)."""
    h0 = int(dt.datetime(years[0], 1, 1, tzinfo=dt.UTC).timestamp() // 3600)
    h1 = int(dt.datetime(years[-1] + 1, 1, 1, tzinfo=dt.UTC).timestamp() // 3600)
    T = np.full((len(ids), h1 - h0), -32768, np.int16); P6 = np.full((len(ids), (h1 - h0) // 6), np.nan, np.float32)
    pos = {s: i for i, s in enumerate(ids)}
    for y in years:
        z = np.load(cache / 'obs' / f'{y}.npz')
        rows = np.array([pos.get(s, -1) for s in z['ids']]); keep = rows >= 0
        off = int(z['h0']) - h0; n = z['t'].shape[1]
        T[rows[keep], off:off + n] = z['t'][keep]
        p = z['p'][keep]; nb = n // 6
        blk = p[:, :nb * 6].reshape(p.shape[0], nb, 6); ok = blk != -32768
        cnt = ok.sum(-1); sm = np.where(ok, blk, 0).sum(-1, dtype=np.float64)
        with np.errstate(invalid='ignore', divide='ignore'):
            P6[rows[keep], off // 6:off // 6 + nb] = np.where(cnt >= 4, sm / np.maximum(cnt, 1) / 10, np.nan)
    return T, P6, h0


def t16(a):
    """int16 tenths -> float32 degrees with NaN."""
    f = a.astype(np.float32) / 10
    f[a == -32768] = np.nan
    return f


try:
    import numba

    @numba.njit(parallel=True, cache=True)
    def _clim_kernel(V, idx, scale, missing, y, out_mean, out_crps):
        """For each station s and target j: climatological sample V[s, idx[j, :]] (values == missing skipped,
        divided by scale). Writes the sample mean and the CRPS of the sample as an ensemble against y[s, j]."""
        NS, NT = y.shape; K = idx.shape[1]
        for s in numba.prange(NS):
            buf = np.empty(K, np.float64)
            for j in range(NT):
                n = 0
                for k in range(K):
                    v = V[s, idx[j, k]]
                    if v != missing and v == v:
                        buf[n] = v / scale; n += 1
                if n < 10:
                    out_mean[s, j] = np.nan; out_crps[s, j] = np.nan; continue
                b = np.sort(buf[:n]); yy = y[s, j]
                m = 0.0; exy = 0.0; exx = 0.0
                for i in range(n):
                    m += b[i]; exy += abs(b[i] - yy); exx += (2 * (i + 1) - n - 1) * b[i]
                out_mean[s, j] = m / n
                out_crps[s, j] = (exy / n - exx / (n * n)) if yy == yy else np.nan
except ImportError:  # pragma: no cover - numpy fallback
    _clim_kernel = None


def clim_stats(V, idx, scale, missing, y):
    mean = np.full(y.shape, np.nan, np.float64); crps = np.full(y.shape, np.nan, np.float64)
    if _clim_kernel is not None:
        _clim_kernel(V, idx.astype(np.int64), float(scale), V.dtype.type(missing), y.astype(np.float64), mean, crps)
        return mean, crps
    for a in range(0, V.shape[0], 32):
        b = min(V.shape[0], a + 32)
        x = V[a:b][:, idx].astype(np.float64)
        x[(x == missing) | ~np.isfinite(x)] = np.nan; x /= scale
        n = np.isfinite(x).sum(-1)
        mean[a:b] = np.divide(np.nansum(x, axis=-1), n, out=np.full(n.shape, np.nan), where=n >= 10)
        crps[a:b] = crps_sample(x, y[a:b])
    return mean, crps


def crps_sample(x, y, min_members=10):
    """CRPS of empirical ensembles (..., n) with NaNs against obs y (...)."""
    x = np.sort(x, axis=-1); ok = np.isfinite(x); n = ok.sum(-1).astype(np.float64)
    with np.errstate(invalid='ignore', divide='ignore'):
        e_xy = np.nansum(np.abs(x - y[..., None]), axis=-1) / n
        rank = np.arange(1, x.shape[-1] + 1)
        w = np.where(ok, 2 * rank - n[..., None] - 1, 0)
        e_xx = 2 * np.sum(w * np.where(ok, x, 0), axis=-1) / (n * n)
        out = e_xy - 0.5 * e_xx
    out[(n < min_members) | ~np.isfinite(y)] = np.nan
    return out


def observation_years(end, longest):
    first = end - dt.timedelta(days=longest + OFFSET_DAYS)
    return list(range(first.year - CLIM_YEARS_N, end.year + 1))


def window_indices(end_hour, days, step=1):
    """UTC temperature hours (start,end] or six-hour bin starts [start,end)."""
    if step not in (1, 6) or days < 1:
        raise ValueError('Invalid window')
    return np.arange(end_hour - 24*days, end_hour, step) + int(step == 1)


def covered(n, expected):
    return n * 100 >= BASELINE_COVERAGE_PERCENT * expected


def fit_offset(obs, clim, leads, stop, persistence, width=OFFSET_DAYS*24):
    """Pool training errors over available samples. stop is exclusive.
    Use unfilled observations here so interpolation cannot see past the cutoff.
    Climatology is identical at all leads and only needs to be counted once.
    obs has extra history at the left for persistence.
    """
    if stop < width or stop > clim.shape[1]:
        raise ValueError('Insufficient training history')
    prefix = obs.shape[1] - clim.shape[1]
    end = prefix + stop
    target = obs[:, end-width:end]
    total = np.zeros(len(obs))
    count = np.zeros(len(obs), np.int64)
    lags = [24*(d+1) for d in leads] if persistence else [0]
    if prefix < max(lags):
        raise ValueError('Missing lag history')
    for lag in lags:
        forecast = obs[:, end-width-lag:end-lag] if lag else clim[:, stop-width:stop]
        error = forecast - target
        count += np.isfinite(error).sum(1)
        total += np.nansum(error, axis=1, dtype=np.float64)
    return np.divide(total, count, out=np.full(len(obs), np.nan),
                     where=covered(count, width*len(lags)))[:, None]


def event_scores(forecast, observed, valid):
    # Rate in mm/h, compared in integer millionths to avoid binary boundary drift.
    scale = 1_000_000
    fa = (np.rint(forecast * scale) >= round(WET * scale)) & valid
    ob = (np.rint(observed * scale) >= round(WET * scale)) & valid
    h = (fa & ob).sum(1).astype(float)
    m = (~fa & ob).sum(1).astype(float)
    f = (fa & ~ob).sum(1).astype(float)
    n = valid.sum(1)
    cn = n - h - m - f
    with np.errstate(invalid='ignore', divide='ignore'):
        # Multiply through by n so degenerate contingency tables stay exact.
        random_n = (h+m)*(h+f)
        ets = (h*n-random_n) / ((h+m+f)*n-random_n)
        hss = 2*(h*cn-m*f) / ((h+m)*(m+cn)+(h+f)*(f+cn))
        freq = (h+f)/(h+m)
    return {'ETS': ets, 'HSS': hss, 'FrequencyBias': np.where(h+m > 0, freq, np.nan)}, (
        (n > 0) & (h+m+f == 0))


def build_baselines(out: Path, cache: Path, retrospective=False):
    meta = json.loads((out / 'meta.json').read_text())
    ids = [s['id'] for s in meta['stations']]
    windows, leads = meta['windows'], meta['leads']
    end = dt.datetime.fromisoformat(meta['period_end']).replace(tzinfo=dt.UTC)
    years = observation_years(end, max(windows))
    T, P6, h0 = load_obs(cache, ids, years)
    hour = int(end.timestamp() // 3600) - h0
    longest = max(windows)
    tv = window_indices(hour, longest + OFFSET_DAYS)
    bv = window_indices(hour, longest, 6)
    lag = 24*(1+max(leads))
    raw = t16(T[:, tv[0]-lag:hour+1])
    filled = fill_gaps(raw, 2)
    y_t = filled[:, -longest*24:]
    y_p = P6[:, bv//6]

    def clim_hours(times):
        # Previous ten complete years relative to each target, including
        # training targets across New Year. Wrap +/-15 days within the archive
        # of complete years instead of clipping or sampling the target year.
        result = []
        for h in times:
            t = dt.datetime.fromtimestamp(int(h+h0)*3600, dt.UTC)
            start = int(dt.datetime(t.year-CLIM_YEARS_N, 1, 1, tzinfo=dt.UTC).timestamp()//3600)-h0
            stop = int(dt.datetime(t.year, 1, 1, tzinfo=dt.UTC).timestamp()//3600)-h0
            day = 28 if (t.month, t.day) == (2, 29) else t.day
            base = np.array([int(t.replace(year=y, day=day).timestamp()//3600)-h0
                             for y in range(t.year-CLIM_YEARS_N, t.year)])
            offsets = base[:, None] + 24*np.arange(-15, 16)
            result.append(start + (offsets.ravel()-start) % (stop-start))
        return np.array(result)

    idx = clim_hours(tv)
    # Earlier training-only targets need the mean but no empirical CRPS.
    prior = np.empty((len(ids), OFFSET_DAYS*24), np.float32)
    for i in range(0, len(ids), 12):
        x = T[i:i+12, idx[:OFFSET_DAYS*24]]
        ok = x != -32768
        n = ok.sum(-1)
        prior[i:i+12] = np.divide(np.where(ok, x, 0).sum(-1), 10*n,
                                   out=np.full(n.shape, np.nan), where=n >= 10)
    clim_t, crps_t = clim_stats(T, idx[OFFSET_DAYS*24:], 10, -32768, y_t)
    clim_p, crps_p = clim_stats(P6, clim_hours(bv)//6, 1, np.nan, y_p)
    history = np.concatenate([prior, clim_t], axis=1)
    log('climatology samples done')
    shape = (len(ids), len(REFS), len(VM), len(windows), len(leads))
    values = np.full(shape, np.nan, np.float32)
    counts = np.full(shape, -1, np.int32)
    flags = np.zeros(shape, np.uint8)
    for ri, ref in enumerate(REFS):
        persist = ref == 'Persistence'
        offsets = {} if retrospective else {
            w: fit_offset(raw, history, leads, len(tv)-24*w, persist) for w in windows}
        for d in leads:
            if not persist and d:
                for arr in (values, counts, flags):
                    arr[:, ri, :, :, d] = arr[:, ri, :, :, 0]
                continue
            delay = 24*(d+1)
            ft = filled[:, -longest*24-delay:-delay] if persist else clim_t
            fp = P6[:, (bv-delay)//6] if persist else clim_p
            et = ft - y_t
            ep = (fp-y_p)*24
            if retrospective:
                with np.errstate(invalid='ignore', divide='ignore'):
                    legacy = (np.nansum(et[:, -OFFSET_DAYS*24:], axis=1) /
                              np.isfinite(et[:, -OFFSET_DAYS*24:]).sum(1))[:, None]
            for j, w in enumerate(windows):
                def put(metric, x, n, rain=False, dry=None):
                    key = ('precipitation_surface' if rain else 'temperature_2m', metric)
                    ix = (slice(None), ri, VM.index(key), j, d)
                    good = covered(n, w*(4 if rain else 24))
                    counts[ix] = n
                    values[ix] = np.where(good, x, np.nan)
                    flags[ix] = np.where(~good, LOW_COVERAGE, np.where(np.isfinite(x), 0, UNDEFINED))
                    if dry is not None:
                        flags[ix][dry & good] = NO_EVENTS

                def continuous(e, crps, rain):
                    n = np.isfinite(e).sum(1)
                    put('MAE', np.nansum(np.abs(e), axis=1)/n, n, rain)
                    put('Bias', np.nansum(e, axis=1)/n, n, rain)
                    nc = np.isfinite(crps).sum(1)
                    put('CRPS', np.nansum(crps, axis=1)/nc, nc, rain)
                    return n

                t = et[:, -24*w:]
                p = ep[:, -4*w:]
                with np.errstate(invalid='ignore', divide='ignore'):
                    nt = continuous(t, np.abs(t) if persist else crps_t[:, -24*w:], False)
                    np_ = continuous(p, np.abs(p) if persist else crps_p[:, -4*w:]*24, True)
                    put('RMSE', np.sqrt(np.nansum(t*t, axis=1)/nt), nt)
                    corrected = t - (legacy if retrospective else offsets[w])
                    # Keep the verification count even when training was insufficient.
                    valid = np.isfinite(corrected).any(1)
                    for name, score in [('MAE_bc', np.nansum(np.abs(corrected), axis=1)/nt),
                                        ('RMSE_bc', np.sqrt(np.nansum(corrected**2, axis=1)/nt))]:
                        put(name, np.where(valid, score, np.nan), nt)
                if persist:
                    scores, dry = event_scores(fp[:, -4*w:], y_p[:, -4*w:], np.isfinite(p))
                    for name, score in scores.items():
                        put(name, score, np_, True, dry if name in ('ETS', 'HSS') else None)
                else:
                    for name in ('ETS', 'HSS'):
                        put(name, np.zeros(len(ids)), np_, True)
    meta['baseline_offset'] = 'retrospective_per_lead' if retrospective else 'prior_180d_pooled'
    with np.load(cache / 'scores_arrays.npz') as z:
        if (z['digest'].item() != meta['statistics_sha256'] or z['ids'].tolist() != ids
                or z['models'].tolist() != meta['models']):
            raise ValueError('Cached scores do not match metadata')
        arrays = [np.concatenate([z[k], a.reshape(len(ids), len(REFS), -1)], axis=1)
                  for k, a in zip(('values', 'counts', 'flags'), (values, counts, flags))]
    publish(out, meta, meta['models'] + REFS, *arrays)
    log('baselines merged')


def fill_gaps(T, limit):
    """Linear interpolation across interior NaN runs of length <= limit along axis 1."""
    F = T.copy(); NS, NH = T.shape
    fin = np.isfinite(T)
    for s in range(NS):
        row = T[s]; f = fin[s]
        if f.sum() < 2: continue
        idx = np.flatnonzero(f)
        gaps = np.diff(idx) - 1
        for k in np.flatnonzero((gaps > 0) & (gaps <= limit)):
            i0, i1 = idx[k], idx[k + 1]
            F[s, i0 + 1:i1] = row[i0] + (row[i1] - row[i0]) * (np.arange(1, i1 - i0) / (i1 - i0))
    return F


# ---------------------------------------------------------------- case studies
def build_case(case_id: str, out: Path):
    import case_study
    case_study.build(case_id, out)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('step', choices=['all', 'scores', 'obs', 'baselines', 'case'])
    ap.add_argument('case_id', nargs='?')
    ap.add_argument('--out', type=Path, default=Path('dist/data'))
    ap.add_argument('--cache', type=Path, default=Path('.cache'))
    ap.add_argument('--refresh-years', type=int, nargs='*')
    ap.add_argument('--retrospective-offset', action='store_true', help='Reproduce legacy per-lead, in-window offsets')
    a = ap.parse_args()
    a.out.mkdir(parents=True, exist_ok=True); a.cache.mkdir(parents=True, exist_ok=True)
    if a.step in ('all', 'scores'): build_scores(a.out, a.cache, intermediate=a.step == 'all')
    if a.step in ('all', 'obs'): update_obs(a.out, a.cache, a.refresh_years)
    if a.step in ('all', 'baselines'): build_baselines(a.out, a.cache, a.retrospective_offset)
    if a.step == 'case': build_case(a.case_id, a.out)


if __name__ == '__main__':
    sys.path.insert(0, str(Path(__file__).parent))
    main()

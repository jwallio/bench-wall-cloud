"""Compare the pinned Day 1 station ticks directly with the published scorecard."""
import gzip
import hashlib
import json
import sys
from pathlib import Path

import polars as pl


def check(data, source):
    meta = json.loads((data / 'meta.json').read_text(encoding='utf-8'))
    with source.open('rb') as stream:
        digest = hashlib.file_digest(stream, 'sha256').hexdigest()
    assert digest == meta['statistics_sha256'] == '9f4a5f7099da9e2143aff8d09095c3aafd5c0b3233b293a2859145b75bb9e1db'
    frame = pl.scan_parquet(source).filter(
        pl.col('window').dt.total_days() == 90,
        pl.col('lead_time').dt.total_hours() == 24,
        pl.col('metric').is_in(['MAE', 'CRPS', 'ETS', 'FrequencyBias']),
    ).select('variable', 'metric', 'model', 'station_id', 'count', 'value').collect()
    rows = {(v, m, model, sid): (count, x) for v, m, model, sid, count, x in frame.iter_rows()}
    assert len(rows) == frame.height
    for start in [130, 380, 530, 580, 680]:
        with gzip.open(data / 'lead' / f'{start}.bin', 'rt', encoding='utf-8') as stream:
            file = json.load(stream)
        assert file['digest'] == digest and file['start'] == start
        variable, metric = meta['vm'][start // 50]
        scale = meta['scale'][start // 50]
        rate = 86400 if variable == 'precipitation_surface' and metric in ('MAE', 'CRPS') else 1
        checked = 0
        max_delta = 0
        for model, (ticks, counts) in file['rows'].items():
            info = meta['registry'][model]
            if info['reference']:
                continue
            for i, sid in enumerate(file['stations']):
                j = 10 * i + 1
                if counts[j] <= 0:
                    continue
                n, x = rows[variable, metric, info['source'], sid]
                assert n == counts[j], (model, sid, n, counts[j])
                # Upstream values are Float32. Allow one last-place rounding tick.
                delta = abs(round(x * rate * scale) - ticks[j])
                assert delta <= 1, (model, sid, x, ticks[j], delta)
                max_delta = max(max_delta, delta)
                checked += 1
        assert checked > 0
        print(variable, metric, checked, 'checked, maximum tick difference', max_delta)


if __name__ == '__main__':
    check(*map(Path, sys.argv[1:]))

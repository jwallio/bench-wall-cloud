# Phase 1 verification · 2026-12-20

The isolated build used base commit `93c30b46f1d00b4fb55269544b8ebb451b5174d6` and [dynamical.org statistics](https://assets.dynamical.org/scorecard/statistics.parquet) with SHA-256 `9f4a5f7099da9e2143aff8d09095c3aafd5c0b3233b293a2859145b75bb9e1db`. [Fixture identities](../tests/fixtures/phase1.json) also cover the station list, the earlier NC output and the cached annual observation arrays. The rolling public URLs will change. The frozen files are in the ignored checkout cache. No data archives are committed.

## Results

Numbers in parentheses are stations. MAE and RMSE are in °C. ETS is dimensionless. Values use equal station weights. The national comparison uses all previously selectable nationwide products, including ensembles, with a 90-day window. WeatherNext 3 is registered but disabled. HRDPS is partial nationally.

| NC comparison | Original | Revised |
|---|---:|---:|
| 7-day Day 6 MAE · GFS | 3.210 (77) | 3.208 (74) |
| AIFS Single | 2.460 (77) | 2.436 (74) |
| Climatology | 3.400 (74) | 5.169 (74) |
| Persistence | 2.950 (28) | 5.344 (74) |
| 7-day Day 5 ETS · GFS | 0.317 (77) | 0.348 (70) |
| AIFS Single | 0.168 (77) | 0.184 (70) |
| Climatology · chance reference | 0.000 (74) | 0.000 (70) |
| Persistence | 0.000 (5) | −0.050 (70) |
| 90-day Day 1 GFS MSE skill | 74.79% (77) | 73.87% (73) |

| US Day 1 model | Raw before | Raw after | Offset before | Offset after |
|---|---:|---:|---:|---:|
| AIFS ENS | 1.8100 (2634) | 1.7693 (2258) | 1.6900 (2634) | 1.6719 (2394) |
| AIFS Single | 1.8300 (2634) | 1.7894 (2258) | 1.6900 (2634) | 1.6715 (2394) |
| WeatherNext 2 | 1.9800 (2633) | 1.9624 (2258) | 1.9000 (2633) | 1.8902 (2394) |
| REFS | 2.0100 (2449) | 2.0062 (2258) | 1.9300 (2449) | 1.9291 (2394) |
| RRFS ENS | 2.0300 (2449) | 2.0287 (2258) | 1.9500 (2445) | 1.9512 (2394) |
| RRFS | 2.0900 (2449) | 2.0796 (2258) | 2.0000 (2449) | 2.0020 (2394) |
| IFS ENS | 2.1200 (2634) | 2.0977 (2258) | 2.0200 (2634) | 2.0126 (2394) |
| HRRR | 2.1500 (2449) | 2.1485 (2258) | 2.1000 (2449) | 2.1061 (2394) |
| GEFS | 2.4200 (2634) | 2.3759 (2258) | 2.2600 (2634) | 2.2452 (2394) |
| GFS | 2.5300 (2635) | 2.4833 (2258) | 2.3700 (2635) | 2.3558 (2394) |

The first two corrected rows were tied at the old output precision. Their revised difference is less than one station score tick. Raw and corrected metrics have different eligible sets. In the national raw cell, both references meet the coverage threshold. Neither does in the corrected cell. A direct estimate of the benefit of correction requires another intersection across the two metrics.

## Calculation and storage contract

- Use W complete 24-hour spans at every lead, with UTC hourly labels in (END − W, END] and six-hour bin starts in [END − W, END). END is midnight UTC on the scorecard endpoint date. Persistence uses the same UTC hour or bin d+1 days earlier. Upstream counts include repeated valid times across runs. Station matching cannot prove identical timestamps or availability.
- Require 75% of 24W hours or 4W bins to tolerate gaps while retaining most of a baseline window. A six-hour bin still requires four valid hours. Temperature interpolates interior gaps of at most two hours. Training uses unfilled observations to prevent cross-cutoff interpolation. The prior 180-day offset pools valid lead samples and also requires 75% coverage. Climatology uses at least ten historical samples drawn from the ten complete years before each target year, wrapping the ±15-day range within that history. This required one additional cache year for training. The retrospective flag restores the previous per-lead offset fit within the last 180 days, retaining the other fixes.
- Compute each model's median sample count per region and cell over reported counts. Exclude scores below 50% of the median to screen unusually thin records without imposing common forecast cadence. Require positive counts. The national pass excluded 289,499 otherwise finite station/model/cells across the stored catalogue. Regional exclusions are independent and must not be added to this figure.
- Require 90% of the regional station inventory to qualify for the common ranking set. Intersect all enabled qualifying series, including qualifying references. Partial series keep their own mean and n. Disabled products cannot narrow the common set. Pairwise scores, skill and wins use the two series' separate intersection after the count filter. Undefined skill denominators remain missing.
- For ETS/HSS, a dry contingency table has no wet observations or forecasts. For upstream aggregates infer this only from an undefined score and undefined frequency bias with the same positive sample count. A degenerate all-wet table remains undefined. For persistence use the actual contingency table. Climatological ETS/HSS are assigned zero when covered. The wet threshold is 0.1 mm/h, compared at millionth mm/h precision.
- Station values retain hundredths °C, thousandths for precipitation metrics, and unscaled integer counts. Regional means are computed from these ticks. Skill uses sums of matched station squared RMSE or sums of MAE/CRPS, stored in basis points. The paired consistency check retains the existing five-unit minimum and two-standard-error rule, now using stations nationwide. It is descriptive given spatial correlation. Win rates require three shared stations.
- Schema 2 uses the flat index (metric × number of windows + window) × number of leads + lead. The model axis follows meta.order. The gzip JSON in support/REGION.bin contains n, samples, available, minimum, excluded, eligible, skill and skill_n. Station entries are [count CSV, sparse status codes by cell, skill CSV]. Empty slots are missing. Regional support also holds terrain subsets. US pair rows hold n, left/right score sums in ticks, left/right wins, signed consistency, and left/right sample totals. State and terrain pairs use the same minimum counts locally.
- Data generation grew from 79,008,927 bytes across 52 files to 113,133,656 across 103. The new 51 compressed regional support files total 32,314,239 bytes. Only the selected region's support file is loaded. The largest file is TX.json at 6,015,424 bytes. These totals exclude static assets, case studies and temporary caches.

## Local checks

Run from this checkout in PowerShell with the frozen caches. The checked-in Python requirements were used for the three pipeline packages. The original pipeline is preserved in .cache/original.py. Regenerating the old observation cache with its original obs command would prune the additional training year. Reuse the original before directory.

```powershell
$env:BENCH_OFFLINE = '1'
$env:NUMBA_NUM_THREADS = '6'
$env:POLARS_MAX_THREADS = '6'
$py = '.cache/venv/Scripts/python.exe'
& $py pipeline/bench.py all --cache .cache/inputs --out .cache/verified
& $py -m unittest discover -s tests -v
& $py scripts/compare_before_after.py
node --check site/app.js
node tests/scorecard.cjs
git diff --check
```

The Python snapshot tests require the frozen local files. The Node check runs client calculations with local file responses and a stub DOM. It does not inspect browser layout. The standalone comparison refuses a mismatched Parquet digest. When using a fresh rolling snapshot, retain the pinned fixture and create a separate dated comparison.

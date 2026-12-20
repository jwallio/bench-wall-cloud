# Fixed-station curves and geographic consistency

Frozen December 20, 2026 build. Each headline cell is one selectable class, variable, metric, window and lead with at least two eligible products. The separate AIFS pair covers all comparable cells, including partial coverage. Its direction uses paired mean station loss. It never entered the cross-class headline totals.

| Region and class | Tested | Named before | Became close | Became named | Named now |
|---|---|---|---|---|---|
| US raw | 455 | 423 | 42 | 0 | 381 |
| US ensemble | 597 | 499 | 104 | 0 | 395 |
| US AIFS pair | 550 | 508 | 103 | 0 | 405 |
| US station | 20 | 18 | 5 | 0 | 13 |
| NC raw | 540 | 427 | 57 | 0 | 370 |
| NC ensemble | 700 | 453 | 72 | 10 | 391 |
| NC AIFS pair | 550 | 437 | 57 | 5 | 385 |
| NC station | 20 | 7 | 0 | 1 | 8 |
| US headlines | 1072 | 940 | 151 | 0 | 789 |
| NC headlines | 1260 | 887 | 129 | 11 | 769 |

## AIFS ENS and Single · 90-day temperature RMSE (°C)

| Area | Day | Stations | Units | ENS | Single | Before | After |
|---|---|---|---|---|---|---|---|
| US | 1 | 2567 | 50 | 1.80 | 1.82 | ENS | ENS |
| US | 5 | 2567 | 50 | 2.56 | 2.57 | ENS | Close |
| US | 9 | 2568 | 50 | 3.78 | 4.30 | ENS | ENS |
| NC | 1 | 77 | 8 | 1.74 | 1.77 | ENS | ENS |
| NC | 5 | 77 | 8 | 2.50 | 2.52 | Close | Close |
| NC | 9 | 77 | 8 | 3.86 | 4.32 | ENS | ENS |

The replay above uses the pair available on each individual day. The interactive paired curves require a fixed sample and can therefore have different counts.


## National 90-day temperature RMSE (°C)

Phase 2 → fixed. Default visible products include short-range models, partial products and both references. Each class uses a separate intersection over all available leads. Maximum absolute change covers Days 0–9 where available. A plus means the threshold holds to the product or display limit.

The short-range HRDPS footprint narrows the raw sample. Hiding HRDPS expands it to 2,211 stations for this snapshot. GFS threshold lead 5 → 4. AIFS Single threshold lead 6 → 6.

| Model | Fixed n | Day 1 | Day 5 | Day 9 | Max absolute change | 50% MSE lead |
|---|---|---|---|---|---|---|
| HRDPS | 1156 | 2.08 → 2.06 | — | — | 0.02 | 1+ |
| AIFS Single | 1156 | 1.79 → 1.77 | 2.57 → 2.60 | 4.30 → 4.47 | 0.16 | 6 |
| GFS | 1156 | 2.49 → 2.45 | 3.40 → 3.39 | 5.04 → 5.20 | 0.17 | 5 |
| HRRR | 1156 | 2.15 → 2.19 | — | — | 0.04 | 1+ |
| RRFS | 1156 | 2.08 → 2.10 | — | — | 0.03 | 2+ |
| AIFS ENS | 2211 | 1.77 → 1.77 | 2.56 → 2.54 | 3.78 → 3.81 | 0.03 | 7 |
| IFS ENS | 2211 | 2.10 → 2.10 | 2.78 → 2.77 | 3.92 → 3.93 | 0.02 | 6 |
| WeatherNext 2 | 2211 | 1.97 → 1.96 | 2.61 → 2.60 | 3.79 → 3.81 | 0.02 | 7 |
| WN3 15d 0.1° | 2211 | 1.91 → 1.91 | 2.44 → 2.47 | 3.65 → 3.73 | 0.08 | 7 |
| WN3 48h 0.1° | 2211 | 1.92 → 1.92 | — | — | 0.00 | 1+ |
| GEFS | 2211 | 2.38 → 2.37 | 3.15 → 3.13 | 4.16 → 4.18 | 0.03 | 5 |
| REFS | 2211 | 2.01 → 2.01 | — | — | 0.00 | 1+ |
| RRFS ENS | 2211 | 2.03 → 2.03 | — | — | 0.01 | 1+ |
| WN3 15d 0.05° | 2354 | 1.52 → 1.51 | 2.18 → 2.19 | 3.54 → 3.55 | 0.01 | 7 |
| WN3 48h 0.05° | 2354 | 1.50 → 1.50 | — | — | 0.00 | 1+ |

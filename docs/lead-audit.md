# Fixed-station curves and geographic consistency

Frozen December 20, 2026 build. Each headline cell is one selectable class, variable, metric, window and lead with at least two eligible products. The separate AIFS pair covers all comparable cells, including partial coverage. Its direction uses paired mean station loss. It never entered the cross-class headline totals.

Before uses the approved Phase 3 two-SE rule. After uses t(0.975, G−1) with the same clusters and equal station weights.

| Region and class | Tested | Named before | Became close | Became named | Named now |
|---|---|---|---|---|---|
| US raw | 455 | 381 | 0 | 0 | 381 |
| US ensemble | 597 | 395 | 1 | 0 | 394 |
| US AIFS pair | 550 | 405 | 0 | 0 | 405 |
| US station | 20 | 13 | 0 | 0 | 13 |
| NC raw | 540 | 370 | 13 | 0 | 357 |
| NC ensemble | 700 | 391 | 37 | 0 | 354 |
| NC AIFS pair | 550 | 385 | 23 | 0 | 362 |
| NC station | 20 | 8 | 3 | 0 | 5 |
| US headlines | 1072 | 789 | 1 | 0 | 788 |
| NC headlines | 1260 | 769 | 53 | 0 | 716 |

## Eleven NC cells promoted by the previous geographic rule

| Class | Field | Metric | Window | Day | Leader | Runner up | Divisions | Revised |
|---|---|---|---|---|---|---|---|---|
| station | Temperature | RMSE | 90 | 0 | WN3 15d 0.05° | WN3 48h 0.05° | 8 | Close |
| ensemble | Temperature | RMSE_bc | 14 | 3 | AIFS ENS | WeatherNext 2 | 8 | Close |
| ensemble | Temperature | MAE_bc | 30 | 1 | AIFS ENS | WeatherNext 2 | 8 | Close |
| ensemble | Temperature | MAE_bc | 30 | 2 | WeatherNext 2 | AIFS ENS | 8 | Retained |
| ensemble | Temperature | Bias | 14 | 6 | GEFS | IFS ENS | 8 | Close |
| ensemble | Temperature | CRPS | 14 | 2 | AIFS ENS | WeatherNext 2 | 8 | Retained |
| ensemble | Rain | ETS | 180 | 5 | WN3 15d 0.1° | IFS ENS | 8 | Close |
| ensemble | Rain | FrequencyBias | 90 | 7 | GEFS | WN3 15d 0.1° | 8 | Close |
| ensemble | Rain | MAE | 30 | 8 | GEFS | IFS ENS | 8 | Retained |
| ensemble | Rain | Bias | 30 | 5 | IFS ENS | GEFS | 8 | Close |
| ensemble | Rain | CRPS | 30 | 9 | GEFS | IFS ENS | 8 | Retained |

## AIFS ENS and Single · 90-day temperature RMSE (°C)

| Area | Day | Stations | Units | ENS | Single | Before | After |
|---|---|---|---|---|---|---|---|
| US | 1 | 2567 | 50 | 1.80 | 1.82 | ENS | ENS |
| US | 5 | 2567 | 50 | 2.56 | 2.57 | Close | Close |
| US | 9 | 2568 | 50 | 3.78 | 4.30 | ENS | ENS |
| NC | 1 | 77 | 8 | 1.74 | 1.77 | ENS | ENS |
| NC | 5 | 77 | 8 | 2.50 | 2.52 | Close | Close |
| NC | 9 | 77 | 8 | 3.86 | 4.32 | ENS | ENS |

The replay above uses the pair available on each individual day. The interactive paired curves require a fixed sample and can therefore have different counts.


## National 90-day temperature RMSE (°C)

Single-day scores → revised fixed curves. Only products with ≥90% coverage at each available lead enter the curves. Each class uses a separate intersection over all available leads. Maximum absolute change covers Days 0–9 where available. A plus means the threshold holds to the product or display limit.

Excluding HRDPS changes the raw sample from 1156 to 2211 stations. GFS threshold lead 5 → 4. AIFS Single threshold lead 6 → 6.

| Model | Fixed n | Day 1 | Day 5 | Day 9 | Max absolute change | 50% MSE lead |
|---|---|---|---|---|---|---|
| AIFS Single | 2211 | 1.79 → 1.79 | 2.57 → 2.55 | 4.30 → 4.33 | 0.03 | 6 |
| GFS | 2211 | 2.49 → 2.48 | 3.40 → 3.36 | 5.04 → 5.07 | 0.04 | 4 |
| HRRR | 2211 | 2.15 → 2.15 | — | — | 0.00 | 1+ |
| RRFS | 2211 | 2.08 → 2.08 | — | — | 0.00 | 2+ |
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

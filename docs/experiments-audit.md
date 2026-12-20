# Forecast experiments · December 20, 2026

All results below use 90-day temperature scores in °C. The map and curves use one fixed set per comparison. The difficulty screen uses all eligible products at Day 1.

## US · Day 1 offset analysis

| Forecast | n | Systematic share | Raw | Retrospective | Reduction |
|---|---:|---:|---:|---:|---:|
| HRDPS | 1253 | 7.52% | 2.08 | 2.06 | 1.06% |
| AIFS ENS | 2566 | 14.24% | 1.80 | 1.69 | 6.04% |
| AIFS Single | 2567 | 14.67% | 1.82 | 1.69 | 7.08% |
| IFS ENS | 2567 | 11.56% | 2.12 | 2.02 | 4.77% |
| WeatherNext 2 | 2566 | 13.14% | 1.98 | 1.89 | 4.30% |
| WN3 15d 0.05° | 2538 | 12.14% | 1.52 | 1.46 | 3.81% |
| WN3 15d 0.1° | 2535 | 12.54% | 1.89 | 1.84 | 2.80% |
| WN3 48h 0.05° | 2541 | 11.68% | 1.50 | 1.44 | 4.20% |
| WN3 48h 0.1° | 2540 | 13.50% | 1.90 | 1.82 | 4.42% |
| GEFS | 2569 | 14.74% | 2.41 | 2.26 | 6.41% |
| GFS | 2569 | 14.77% | 2.52 | 2.37 | 6.14% |
| HRRR | 2398 | 9.74% | 2.15 | 2.11 | 2.08% |
| REFS | 2397 | 9.75% | 2.01 | 1.93 | 4.04% |
| RRFS ENS | 2394 | 9.62% | 2.03 | 1.95 | 4.02% |
| RRFS | 2397 | 9.22% | 2.08 | 2.00 | 3.93% |

37 flagged of 2367 complete stations across 12 eligible products. Raw ranking before exclusions (2397) AIFS Single → RRFS → HRRR → GFS. After (2360) AIFS Single → RRFS → HRRR → GFS.


### Paired RMSE at Day 1

| First | Second | n | First − second | First wins | Median Δ | Mean win / loss margin | Majority reversal |
|---|---|---:|---:|---:|---:|---:|---|
| AIFS ENS | AIFS Single | 2566 | -0.02 | 59.20% | -0.02 | 0.08 / 0.07 | No |
| AIFS ENS | IFS ENS | 2566 | -0.32 | 87.22% | -0.34 | 0.41 / 0.31 | No |
| WN3 15d 0.05° | WN3 15d 0.1° | 2539 | -0.38 | 88.34% | -0.33 | 0.45 / 0.18 | No |
| WN3 48h 0.05° | WN3 48h 0.1° | 2542 | -0.40 | 89.73% | -0.36 | 0.46 / 0.18 | No |
| WN3 15d 0.1° | WeatherNext 2 | 2528 | -0.09 | 51.66% | -0.01 | 0.34 / 0.19 | No |
| WN3 48h 0.1° | WeatherNext 2 | 2529 | -0.08 | 50.77% | -0.01 | 0.34 / 0.20 | No |
| RRFS | HRRR | 2397 | -0.07 | 65.50% | -0.06 | 0.17 / 0.13 | No |
| GEFS | GFS | 2569 | -0.11 | 79.53% | -0.13 | 0.21 / 0.25 | No |
| REFS | RRFS ENS | 2397 | -0.02 | 72.55% | -0.02 | 0.04 / 0.03 | No |
| HRDPS | HRRR | 1224 | -0.12 | 69.44% | -0.13 | 0.28 / 0.23 | No |
| RRFS ENS | RRFS | 2397 | -0.05 | 78.18% | -0.05 | 0.07 / 0.04 | No |
| WN3 48h 0.05° | WN3 15d 0.05° | 2544 | -0.01 | 53.69% | -0.01 | 0.05 / 0.03 | No |
| WN3 48h 0.1° | WN3 15d 0.1° | 2543 | 0.01 | 33.15% | 0.01 | 0.03 / 0.04 | No |

### Day 1 ensemble comparisons on identical stations

The CRPS contrast measures the value of probabilistic information against a point forecast. It favors the ensemble by construction.

| Pair | n | Mean MAE | Single MAE | Δ MAE | CRPS | CRPS − single MAE |
|---|---:|---:|---:|---:|---:|---:|
| AIFS ENS vs AIFS Single | 2566 | 1.40 | 1.42 | -0.02 | 1.08 | -0.35 |
| GEFS vs GFS | 2569 | 1.90 | 1.97 | -0.07 | 1.61 | -0.36 |
| RRFS ENS vs RRFS | 2397 | 1.61 | 1.64 | -0.03 | 1.36 | -0.28 |

## NC · Day 1 offset analysis

| Forecast | n | Systematic share | Raw | Retrospective | Reduction |
|---|---:|---:|---:|---:|---:|
| HRDPS | 73 | 6.85% | 1.89 | 1.83 | 3.50% |
| AIFS ENS | 77 | 21.19% | 1.74 | 1.55 | 11.02% |
| AIFS Single | 77 | 21.45% | 1.77 | 1.58 | 10.50% |
| IFS ENS | 77 | 12.45% | 2.06 | 1.97 | 4.15% |
| WeatherNext 2 | 77 | 17.45% | 1.85 | 1.77 | 4.42% |
| WN3 15d 0.05° | 77 | 12.44% | 1.37 | 1.31 | 4.79% |
| WN3 15d 0.1° | 76 | 12.28% | 1.81 | 1.74 | 3.70% |
| WN3 48h 0.05° | 77 | 12.67% | 1.37 | 1.30 | 4.95% |
| WN3 48h 0.1° | 77 | 13.29% | 1.82 | 1.76 | 3.50% |
| GEFS | 77 | 14.95% | 2.30 | 2.14 | 6.82% |
| GFS | 77 | 11.40% | 2.37 | 2.26 | 4.80% |
| HRRR | 77 | 7.53% | 2.08 | 2.06 | 1.20% |
| REFS | 77 | 9.22% | 2.03 | 1.94 | 4.38% |
| RRFS ENS | 77 | 9.29% | 2.07 | 2.00 | 3.56% |
| RRFS | 77 | 9.12% | 2.08 | 1.98 | 4.77% |

0 flagged of 73 complete stations across 13 eligible products. Raw ranking before exclusions (73) AIFS Single → HRDPS → HRRR → RRFS → GFS. After (73) AIFS Single → HRDPS → HRRR → RRFS → GFS.

- HSE · 1.20× · range 0.63 °C · retained
- ECG · 0.78× · range 1.28 °C · retained

### Paired RMSE at Day 1

| First | Second | n | First − second | First wins | Median Δ | Mean win / loss margin | Majority reversal |
|---|---|---:|---:|---:|---:|---:|---|
| AIFS ENS | AIFS Single | 77 | -0.03 | 63.64% | -0.04 | 0.07 / 0.06 | No |
| AIFS ENS | IFS ENS | 77 | -0.31 | 88.31% | -0.37 | 0.39 / 0.29 | No |
| WN3 15d 0.05° | WN3 15d 0.1° | 77 | -0.42 | 85.71% | -0.48 | 0.52 / 0.20 | No |
| WN3 48h 0.05° | WN3 48h 0.1° | 77 | -0.45 | 85.71% | -0.51 | 0.54 / 0.17 | No |
| WN3 15d 0.1° | WeatherNext 2 | 77 | -0.05 | 55.84% | -0.03 | 0.19 / 0.13 | No |
| WN3 48h 0.1° | WeatherNext 2 | 77 | -0.03 | 50.65% | -0.01 | 0.19 / 0.15 | No |
| RRFS | HRRR | 77 | 0.00 | 50.65% | -0.01 | 0.15 / 0.16 | Yes |
| GEFS | GFS | 77 | -0.07 | 74.03% | -0.10 | 0.16 / 0.18 | No |
| REFS | RRFS ENS | 77 | -0.04 | 90.91% | -0.03 | 0.04 / 0.04 | No |
| HRDPS | HRRR | 73 | -0.14 | 84.93% | -0.12 | 0.19 / 0.14 | No |
| RRFS ENS | RRFS | 77 | -0.01 | 61.04% | -0.01 | 0.03 / 0.02 | No |
| WN3 48h 0.05° | WN3 15d 0.05° | 77 | 0.00 | 48.05% | 0.00 | 0.04 / 0.04 | No |
| WN3 48h 0.1° | WN3 15d 0.1° | 77 | 0.02 | 19.48% | 0.02 | 0.02 / 0.04 | No |

### Day 1 ensemble comparisons on identical stations

The CRPS contrast measures the value of probabilistic information against a point forecast. It favors the ensemble by construction.

| Pair | n | Mean MAE | Single MAE | Δ MAE | CRPS | CRPS − single MAE |
|---|---:|---:|---:|---:|---:|---:|
| AIFS ENS vs AIFS Single | 77 | 1.38 | 1.40 | -0.02 | 1.06 | -0.34 |
| GEFS vs GFS | 77 | 1.79 | 1.85 | -0.06 | 1.49 | -0.35 |
| RRFS ENS vs RRFS | 77 | 1.65 | 1.66 | -0.01 | 1.41 | -0.25 |

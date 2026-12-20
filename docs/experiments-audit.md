# Forecast experiments · December 20, 2026

All results below use 90-day temperature scores in °C. The map and curves use one fixed set per comparison. The difficulty screen uses all eligible products at Day 1.

## US · Day 1 offset analysis

| Forecast | n | Systematic share | Raw | Earlier bias by lead | Reduction |
|---|---:|---:|---:|---:|---:|
| HRDPS | 1222 | 7.38% | 2.12 | 2.24 | -5.59% |
| AIFS ENS | 2498 | 14.25% | 1.92 | 1.84 | 3.87% |
| AIFS Single | 2499 | 14.63% | 1.94 | 1.83 | 5.51% |
| IFS ENS | 2500 | 11.52% | 2.22 | 2.15 | 2.83% |
| WeatherNext 2 | 2500 | 13.14% | 2.10 | 2.00 | 4.38% |
| WN3 15d 0.05° | 2521 | 12.13% | 1.58 | 1.50 | 4.60% |
| WN3 15d 0.1° | 2521 | 12.57% | 1.99 | 1.89 | 5.14% |
| WN3 48h 0.05° | 2528 | 11.68% | 1.57 | 1.50 | 4.44% |
| WN3 48h 0.1° | 2526 | 13.52% | 2.00 | 1.89 | 5.68% |
| GEFS | 2502 | 14.67% | 2.52 | 2.41 | 4.49% |
| GFS | 2502 | 14.69% | 2.63 | 2.51 | 4.53% |
| HRRR | 2350 | 9.78% | 2.20 | 2.26 | -2.73% |

36 flagged of 2367 complete stations across 12 eligible products. Raw ranking before exclusions (2397) AIFS Single → RRFS → HRRR → GFS. After (2361) AIFS Single → RRFS → HRRR → GFS.


### Paired RMSE at Day 1

| First | Second | n | First − second | First wins | Median Δ | Mean win / loss margin | Majority reversal |
|---|---|---:|---:|---:|---:|---:|---|
| AIFS ENS | AIFS Single | 2566 | -0.02 | 61.89% | -0.02 | 0.08 / 0.07 | No |
| AIFS ENS | IFS ENS | 2566 | -0.32 | 87.37% | -0.34 | 0.41 / 0.31 | No |
| WN3 15d 0.05° | WN3 15d 0.1° | 2539 | -0.38 | 88.54% | -0.33 | 0.45 / 0.17 | No |
| WN3 48h 0.05° | WN3 48h 0.1° | 2542 | -0.40 | 90.09% | -0.36 | 0.46 / 0.17 | No |
| WN3 15d 0.1° | WeatherNext 2 | 2528 | -0.09 | 52.33% | -0.01 | 0.33 / 0.18 | No |
| WN3 48h 0.1° | WeatherNext 2 | 2529 | -0.08 | 51.56% | -0.01 | 0.34 / 0.20 | No |
| RRFS | HRRR | 2397 | -0.07 | 66.25% | -0.06 | 0.17 / 0.13 | No |
| GEFS | GFS | 2569 | -0.11 | 79.95% | -0.13 | 0.20 / 0.25 | No |
| REFS | RRFS ENS | 2397 | -0.02 | 77.72% | -0.02 | 0.04 / 0.02 | No |
| HRDPS | HRRR | 1224 | -0.12 | 69.93% | -0.13 | 0.27 / 0.23 | No |
| RRFS ENS | RRFS | 2397 | -0.05 | 80.81% | -0.05 | 0.07 / 0.03 | No |
| WN3 48h 0.05° | WN3 15d 0.05° | 2544 | -0.01 | 58.57% | -0.01 | 0.04 / 0.03 | No |
| WN3 48h 0.1° | WN3 15d 0.1° | 2543 | 0.01 | 37.79% | 0.01 | 0.03 / 0.03 | No |

### Day 1 ensemble comparisons on identical stations

The CRPS contrast measures the value of probabilistic information against a point forecast. It favors the ensemble by construction.

| Pair | n | Mean MAE | Single MAE | Δ MAE | CRPS | CRPS − single MAE |
|---|---:|---:|---:|---:|---:|---:|
| AIFS ENS vs AIFS Single | 2566 | 1.40 | 1.42 | -0.02 | 1.08 | -0.35 |
| GEFS vs GFS | 2569 | 1.90 | 1.97 | -0.07 | 1.61 | -0.36 |
| RRFS ENS vs RRFS | 2397 | 1.61 | 1.64 | -0.03 | 1.36 | -0.28 |

## NC · Day 1 offset analysis

| Forecast | n | Systematic share | Raw | Earlier bias by lead | Reduction |
|---|---:|---:|---:|---:|---:|
| HRDPS | 73 | 6.84% | 1.91 | 1.89 | 1.13% |
| AIFS ENS | 77 | 21.18% | 1.80 | 1.63 | 9.33% |
| AIFS Single | 77 | 21.44% | 1.82 | 1.65 | 9.49% |
| IFS ENS | 77 | 12.45% | 2.10 | 2.05 | 2.51% |
| WeatherNext 2 | 77 | 17.44% | 1.90 | 1.82 | 3.92% |
| WN3 15d 0.05° | 77 | 12.45% | 1.41 | 1.34 | 4.94% |
| WN3 15d 0.1° | 77 | 12.38% | 1.85 | 1.78 | 3.79% |
| WN3 48h 0.05° | 77 | 12.67% | 1.41 | 1.34 | 4.79% |
| WN3 48h 0.1° | 77 | 13.29% | 1.87 | 1.79 | 4.46% |
| GEFS | 77 | 14.96% | 2.35 | 2.21 | 6.01% |
| GFS | 77 | 11.40% | 2.42 | 2.29 | 5.18% |
| HRRR | 77 | 7.52% | 2.12 | 2.21 | -4.05% |

0 flagged of 73 complete stations across 13 eligible products. Raw ranking before exclusions (73) AIFS Single → HRDPS → HRRR → RRFS → GFS. After (73) AIFS Single → HRDPS → HRRR → RRFS → GFS.

- HSE · 1.20× · range 0.64 °C · retained
- ECG · 0.78× · range 1.28 °C · retained

### Paired RMSE at Day 1

| First | Second | n | First − second | First wins | Median Δ | Mean win / loss margin | Majority reversal |
|---|---|---:|---:|---:|---:|---:|---|
| AIFS ENS | AIFS Single | 77 | -0.03 | 68.83% | -0.04 | 0.07 / 0.06 | No |
| AIFS ENS | IFS ENS | 77 | -0.31 | 88.31% | -0.36 | 0.39 / 0.29 | No |
| WN3 15d 0.05° | WN3 15d 0.1° | 77 | -0.42 | 85.71% | -0.47 | 0.52 / 0.18 | No |
| WN3 48h 0.05° | WN3 48h 0.1° | 77 | -0.45 | 87.01% | -0.50 | 0.54 / 0.15 | No |
| WN3 15d 0.1° | WeatherNext 2 | 77 | -0.05 | 55.84% | -0.03 | 0.19 / 0.12 | No |
| WN3 48h 0.1° | WeatherNext 2 | 77 | -0.03 | 51.95% | -0.01 | 0.19 / 0.14 | No |
| RRFS | HRRR | 77 | 0.00 | 50.65% | -0.01 | 0.15 / 0.16 | Yes |
| GEFS | GFS | 77 | -0.07 | 74.03% | -0.09 | 0.16 / 0.18 | No |
| REFS | RRFS ENS | 77 | -0.04 | 94.81% | -0.03 | 0.04 / 0.03 | No |
| HRDPS | HRRR | 73 | -0.14 | 84.93% | -0.12 | 0.19 / 0.13 | No |
| RRFS ENS | RRFS | 77 | -0.01 | 68.83% | -0.01 | 0.03 / 0.02 | No |
| WN3 48h 0.05° | WN3 15d 0.05° | 77 | 0.00 | 54.55% | -0.01 | 0.04 / 0.04 | No |
| WN3 48h 0.1° | WN3 15d 0.1° | 77 | 0.02 | 20.78% | 0.02 | 0.02 / 0.04 | No |

### Day 1 ensemble comparisons on identical stations

The CRPS contrast measures the value of probabilistic information against a point forecast. It favors the ensemble by construction.

| Pair | n | Mean MAE | Single MAE | Δ MAE | CRPS | CRPS − single MAE |
|---|---:|---:|---:|---:|---:|---:|
| AIFS ENS vs AIFS Single | 77 | 1.38 | 1.40 | -0.02 | 1.06 | -0.34 |
| GEFS vs GFS | 77 | 1.79 | 1.85 | -0.06 | 1.49 | -0.35 |
| RRFS ENS vs RRFS | 77 | 1.65 | 1.66 | -0.01 | 1.41 | -0.25 |

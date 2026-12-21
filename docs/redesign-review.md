# Reviewing the Bench redesign

The reference run uses the December 20, 2026 statistics file, a 90-day window and Day 1. The input SHA-256 is `9f4a5f7099da9e2143aff8d09095c3aafd5c0b3233b293a2859145b75bb9e1db`. These values are regression evidence. The site calculates them from the current pipeline files.

## Temperature

All 14 forecast curves, the seasonal normal and the persistence curve reproduce the supplied MAE values to the displayed precision at each available lead. The ranking uses one intersection across classes and lead days. An eligible product needs a reported score with positive count at 90% of airports at every available lead. Matching the seasonal normal as well yields 2,289 airports in the contiguous states. Applying the older half-median sample cutoff first would leave 2,287. The detailed scorecard and the experiments keep that additional screen. Missing scores stay missing.

| Forecast | Airports | Target °F | Replay °F |
|---|---:|---:|---:|
| AIFS Single | 2,289 | 2.53 | 2.53 |
| RRFS | 2,289 | 2.94 | 2.94 |
| HRRR | 2,289 | 3.03 | 3.03 |
| GFS | 2,289 | 3.49 | 3.49 |
| AIFS ENS | 2,289 | 2.49 | 2.49 |
| WN3 48h 0.05° | 2,289 | 2.11 | 2.11 |
| WN3 15d 0.05° | 2,289 | 2.14 | 2.14 |
| Seasonal normal | 2,289 | 6.67 | 6.67 |
| Persistence | 2,258 | 7.25 | 7.25 |
| HRDPS | 1,189 | 2.88 | 2.88 |
| AIFS Single on HRDPS airports | 1,189 | 2.48 | 2.48 |

The actual difference between RRFS and AIFS Single rounds to **0.42°F**. Subtracting the rounded labels gives the mockup’s 0.41°F. The headline uses the geographic consistency test on the original station ticks. There is no fixed temperature cutoff.

The state tiles use eligible single runs within each state and day. AIFS Single leads in 44, RRFS in California, Colorado and Utah, HRRR in Nevada and GFS in Hawaii. No product meets the coverage requirement for Rhode Island. The tiles show measured order. A headline also needs geographic consistency. AIFS Single holds at least 50% MSE skill through Day 6 and remains positive through Day 9. GFS holds 50% through Day 4 and falls behind the normal on Day 8.

The temperature question panels reproduce the supplied signed biases, mean absolute station biases, RMSE and CRPS at displayed precision. The corrected panel gives 3.30°F for AIFS Single and 4.51°F for GFS across 2,532 airports. On this set raw GFS is 4.72°F, compared with 4.73°F in the example. These question-specific cohorts can differ from the common ranking cohort. For instance, the four single-run RMSE scores on the 2,289-airport board are 3.44, 3.82, 3.95 and 4.64°F in the order above. The question panel uses 2,448 airports and shows 3.46, 3.84, 3.97 and 4.66°F.

## Rain

The board keeps all forecast classes matched. The single-run question panel has its own matched set. The replay checks both explicitly. ETS uses 2,413 airports across classes and 2,442 for single runs, one fewer than the example’s 2,443. Frequency bias uses 2,107 and 2,199 respectively. Domain coverage for the latter uses the rain amount product before requiring defined ratios on every lead.

| Score | Forecast | Target | Board | Single question |
|---|---|---:|---:|---:|
| ETS | GFS | 0.342 | 0.3416 | 0.3426 |
| ETS | RRFS | 0.339 | 0.3384 | 0.3392 |
| ETS | HRRR | 0.327 | 0.3266 | 0.3268 |
| ETS | AIFS Single | 0.203 | 0.2030 | 0.2033 |
| Median frequency bias | HRRR | 1.29 | 1.283 | 1.292 |
| Median frequency bias | RRFS | 1.33 | 1.320 | 1.329 |
| Median frequency bias | GFS | 1.46 | 1.447 | 1.455 |
| Median frequency bias | AIFS Single | 3.31 | **3.283** | 3.315 |

The sole gap above 0.02 in the requested snapshot checks is −0.027 for AIFS Single frequency bias on the board. The single-run question panel displays 3.31. The rain amount question matches the four supplied mm/day figures. On the shared board the corresponding values are 2.65, 2.71, 2.88 and 3.28 mm/day for GFS, RRFS, HRRR and AIFS Single. The default U.S. view converts those six-hour average rates to inches per day.

The independent source check matched every sample count in 143,253 published model records. The maximum difference was one tick on precipitation MAE and zero on temperature MAE, ETS, frequency bias and rain CRPS. On 2,278 matched airports, the seasonal distribution scored 2.0095 mm/day versus 2.3345 for AIFS ENS, 2.0496 for IFS ENS, 2.4496 for WeatherNext 2, 2.0420 for GEFS and 1.8206 for RRFS ENS (rounded). The [upstream metrics](https://dynamical.org/scorecard/metrics/) and summary records cannot establish individual member alignment or the exact point-station neighbourhood for FSS. Both rain diagnostics remain under specialist scores.

## Experiments

Paired RMSE differences are means of station differences. The regional ranking uses the square root of mean station MSE. Do not subtract two displayed regional scores to reconstruct a paired finding.

- AIFS ENS minus Single at Days 0, 2, 7 and 8 is −0.01, −0.03, −0.46 and −0.66°F. The mockup lists 0, −0.04, −0.47 and −0.67°F. The Day 9 gap is −0.94°F with 98.48% of airports favoring the ensemble.
- The largest Day 1 gap is the 48-hour WN3 comparison at 0.72°F and 90.1% wins. The 15-day pair is 0.68°F and 88.5%. Both change training and grid spacing. AIFS ENS versus IFS ENS gives 0.57°F and 87.4%. GEFS versus GFS gives 0.21°F and 80.0%. RRFS versus HRRR gives 0.12°F and 66.2%. The examples give 0.58, 0.20 and 0.13°F for those last three. WN3 15d 0.1° beats WN2 by 0.16°F with 52.3% wins.
- At 121 of 310 airports at or above 1,000 m, HRRR or RRFS beats AIFS Single. Examples are selected by observed margin. Salida, Sunlight, Cottonwood Pass and Mount Wilson appear in this run. The 36 of 2,367 shared-error flags are candidates for investigation. Removing them changes no single-run national rank.
- On their respective raw and corrected overlaps, recent training reduces AIFS Single RMSE by 5.5% and GFS by 4.5%, and raises HRRR by 2.7%. GFS has a historical systematic share of 14.7%. Its Day 9 reduction is −0.1% compared with 0% in the example.

## Reproduction

Use the existing Python environment with the project requirements. Supply the frozen generated data directory and its original statistics file. The live deploy workflow never runs the frozen checks.

```sh
python -m unittest discover -s tests -v
node --check site/app.js
node --check site/theme.js
node --check site/dashboard.js
node --check site/experiments/experiments.js
node tests/verification.cjs
node tests/analysis.cjs
node tests/bench-data.cjs
node tests/scorecard.cjs "$DATA"
node tests/redesign-snapshot.cjs "$DATA" "$PARQUET"
python tests/redesign-source.py "$DATA" "$PARQUET"
git diff --check
```

For the browser check, verify Single, Ensemble, Station and All on the same temperature sample. Expand all rows, toggle traces and persistence, move to Day 5, switch questions, select North Carolina, change units, reload and open all four experiments. Check both modes at 1440 and 390 px. The outer brand Worker adds navigation on the custom hostname. The direct preview uses the same graphite tokens without the outer navigation.

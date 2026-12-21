# Earlier-period temperature offsets · December 20, 2026

The input is the Phase 1 pinned statistics.parquet, SHA-256 `9f4a5f7099da9e2143aff8d09095c3aafd5c0b3233b293a2859145b75bb9e1db`. The model correction uses its original RMSE, Bias, counts and valid dates only. The normal full-site build also uses the existing station list and previously cached ASOS data for reference forecasts. The case archive design is parked.

## NC Day 1 · 90 days · °C

The [offset experiment](../site/experiments/index.html) pairs each product with itself across all shared leads. The three examples each have 77 stations. The last column uses the published retrospective product. Negative reduction means higher error after the adjustment.

| Forecast | Raw | Earlier by lead | Reduction | Earlier pooled | Retrospective |
|---|---:|---:|---:|---:|---:|
| GFS | 2.42 | 2.29 | 5.18% | 2.30 | 2.29 |
| AIFS Single | 1.82 | 1.65 | 9.49% | 1.66 | 1.63 |
| HRRR | 2.12 | 2.21 | −4.05% | 2.16 | 2.09 |

An independent Parquet calculation gives GFS 2.294605 °C by lead. The requested 2.30 differs by one displayed hundredth. The pooled variant rounds to 2.30. AIFS Single and HRRR reproduce the requested two-decimal results. The test checks all 231 corrected station values and the unrounded regional calculations to six decimal places. Comparisons use integer ticks. Temperature RMSE and bias now retain thousandths for display and aggregation.

The default raw-class leaderboard includes HRDPS in NC. The 73 shared stations yield GFS 2.37 → 2.24, AIFS Single 1.79 → 1.60 and HRRR 2.05 → 2.16 for this cell. This is a different comparison population. The [experiment audit](experiments-audit.md) gives the station counts for each model’s own fixed intersection. The previous [lead replay](lead-audit.md) remains a historical Phase 3 snapshot.

## Support and interpretation

The [methodology](../site/methodology/index.html#references) gives the formula. Earlier training needs at least one record and at least 50% of the expected count estimated from positive scored Bias counts across stations for that model and lead. This follows the existing half-median convention, adjusted by the training-to-scoring duration ratio. It allows cadence to vary and screens short records. The speed of updates can itself change, so expected coverage is an estimate.

| Days scored | Earlier days | Finite raw station/model/lead cells | Supported by each earlier estimator |
|---:|---:|---:|---:|
| 7 | 173 | 179,561 | 176,290 |
| 14 | 166 | 180,595 | 176,367 |
| 30 | 150 | 181,216 | 175,743 |
| 90 | 90 | 245,301 | 221,012 |

These totals precede regional screening. The 180-day score has no earlier training data. A missing or inconsistent input cannot silently become a zero offset. The pooled estimator sums earlier errors and counts over supported leads. Station scores retain scored sample counts. The test separates valid times, with no guarantee of real-time availability before each issue. Shifted MAE cannot be inferred from the summaries.

## Recent training

The local v3.3 default uses the recent schedule for every model, fitting each lead separately. Full history, pooled leads and retrospective scores remain available. The US mean RMSE determined the choice. NC provides a regional check. Positive percentages below are reductions relative to the v3.2 full-history rule.

| Window | Earlier days used | US models | US reduction | NC models | NC reduction |
|---|---|---:|---:|---:|---:|
| 7 | 8–30 | 6 | 2.40% | 11 | 2.54% |
| 14 | 15–90 | 6 | 1.42% | 11 | 0.96% |
| 30 | 31–90 | 6 | 1.04% | 10 | −0.18% |
| 90 | 91–180 | 10 | 0.00% | 12 | 0.00% |
| All | Available windows by model | 10 | 0.85% | 15 | 0.64% |

For each model and window, require ≥90% coverage at every raw lead for raw RMSE, Bias and both fits. Use one station intersection for those four inputs across leads. The 50% prior threshold scales with the actual length of each training interval. Average station MSE, take its square root, then average the resulting RMSE equally across leads, available windows and finally models. Compute the percentage reduction from those averages. Overall US RMSE fell from 2.5847 to 2.5628 °C and NC from 2.3079 to 2.2931 °C. The 90-day inputs coincide by construction.

Only AIFS Single, AIFS ENS, IFS ENS, GEFS, GFS and WeatherNext 2 qualified in the shorter national comparisons. All six improved on each of those three windows. Individual NC results varied. The windows overlap and represent one end date, so this selection is exploratory. It has no independent seasonal validation. Run `node scripts/compare_training.cjs .cache/recent/data --detail` for model-level station counts and scores.

## Cloudflare preview

The [offsets preview](https://offsets-bench-wall-cloud-preview.jlwall33.workers.dev) serves the approved v3.2 package and regional RMSE changelog. The separate `wrangler.preview.jsonc` uses `dist/`, Worker `bench-wall-cloud-preview`, an empty previews block and no custom routes. Wrangler 4.161.0 created the preview with `wrangler preview --config wrangler.preview.jsonc --name offsets --ignore-base-config`. The production Worker kept the same deployment and version at 100% traffic. Seven representative responses matched local SHA-256 digests, including the methodology and NC support file.

The offline package contains 198 static assets. Generated data grows from 144,856,328 to 167,575,297 bytes. Schema 5 and lead format 2 identify the new layout. Keep site and data together on rollback. The prior local revision is `9599275`.

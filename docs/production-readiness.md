# v3.3 production readiness

[Preview](https://offsets-bench-wall-cloud-preview.jlwall33.workers.dev) · [Version tested](https://00958cd3-bench-wall-cloud-preview.jlwall33.workers.dev) · [Offset audit](offset-audit.md)

## Build budget

The [deployment workflow](../.github/workflows/deploy.yml) allows 45 minutes for the **whole job**. These measurements cover `bash scripts/build.sh`, including live downloads, processing, site assembly and sanity checks. Allow additional time for checkout, dependency installation, Actions cache transfer and upload. This was a local Ubuntu/WSL test, so runner hardware and network times can differ.

| CPU / RAM | Cache | Build time | 45 min used | Peak RSS | Cgroup peak |
|---|---|---:|---:|---:|---:|
| 4 / 16 GiB | cold | 5:07.13 | 11.4% | 4.10 GiB | 4.06 GiB |
| 4 / 16 GiB | warm | 1:59.28 | 4.4% | 4.13 GiB | 4.05 GiB |
| 2 / 7 GiB | cold | 6:29.37 | 14.4% | 3.78 GiB | 3.94 GiB |
| 2 / 7 GiB | warm | 2:03.22 | 4.6% | 3.78 GiB | 3.71 GiB |
| 2 / 7 GiB | 2016–2026 only | 2:50.99 | 6.3% | 3.65 GiB | 3.85 GiB |

The cold and warm pairs used separate Linux checkouts of `b8066e2` with Python 3.13.13 and `pip install -r requirements.txt`. Each cold run started without `.cache`. Its warm run reused the cache, with live input checks enabled in both. Each run had its own cgroup, CPU affinity and quota, no swap and a 2,700-second cap. The two budgets used disjoint logical CPUs and shared a network connection. GNU time reports wall time and peak process RSS. The cgroup peak includes charged file cache and can exclude shared pages charged elsewhere.

The four-core timing wrapper reported a shell parsing error after both service receipts were saved. Both build scripts and both isolated services exited 0. The saved timings, checksums and files were verified independently. The extra upgrade run used `496de6d` with the metadata file handle fix and the observation years cached by main. Its first harness invocation failed a CPU assertion before the build started. The corrected invocation enforced two CPUs and 7 GiB.

## Observation cache and tests

- For the December 20, 2026 scorecard the earliest training targets are in 2025. Their previous ten complete years start in 2015. Both cold caches fetched all twelve years. Both warm runs refreshed 2026 alone and preserved the size, modification time and SHA-256 of `2015.npz` within each pair.
- Starting with 2016–2026 fetched only 2015 and 2026. The workflow restores `.cache` using the `bench-cache-` prefix and saves it with a fresh run ID after a successful build. The four-core warm cache measured about 582 MB uncompressed, including intermediate arrays. A cache miss remains viable.
- The live build calculates a new SHA-256 from its scorecard and checks that intermediate data belongs to that run. [build.sh](../scripts/build.sh) checks freshness, NC coverage and the state file count. Neither step loads the frozen regression digest. The live file happened to match the [December fixture](../tests/fixtures/phase1.json) during this test.
- [PR checks](../.github/workflows/test.yml) have read-only repository permissions and no deployment step. `python -m unittest discover -s tests -v` passed all 28 tests with the local archive. Clean Linux runs passed 19 and skipped nine archive-dependent replays. `node --check site/app.js`, `node --check site/experiments/experiments.js`, `node tests/verification.cjs`, `node tests/analysis.cjs` and the local `node tests/scorecard.cjs dist/data` passed.

## Package and release boundary

The Linux builds produced 203 files totaling 176,775,022 bytes. The largest file was `data/st/TX.json` at 7,564,378 bytes. Each build verified 2,650 stations and 50 state files. The preview contained 203 files totaling 176,775,900 bytes. A full comparison of the warm outputs and the upgrade build against the preview found 196 byte-identical files. Six files differed only in line endings, accounting for all 878 extra bytes. The remaining file was metadata with a different build timestamp.

Wrangler 4.161.0 ran `wrangler preview --config wrangler.preview.jsonc --name offsets --ignore-base-config --json` for `bench-wall-cloud-preview` with no routes. It uploaded 113 files, reused 89 and consumed `_headers` as configuration. Ten HTTP responses matched local SHA-256 hashes, including the largest asset. The NC HRRR seven-day experiment selected recent training by default, showing 2.21 → 2.13 °C for 76 stations.

Production remained on deployment `faa8b4ac-7828-441f-acbf-b77d08e90054` at the same 100% version before and after preview upload. Merging this branch to main triggers production. The workflow also runs at 11:40 UTC daily.

## Production rollback

Only after approval, from the repository root, restore the pre-release Worker version and its static assets together.

```sh
npx wrangler@4.161.0 rollback 86e95f0d-c1e7-4360-9c43-627a1670e0f9 --config wrangler.jsonc --name bench-wall-cloud --message "Restore pre-v3.3 production"
```

Confirm the version receives 100% of traffic and verify the homepage and data through the production domain. Revert or fix the offending change on main before the next scheduled run to prevent redeployment. The rollback command was checked against Wrangler help and was never executed.

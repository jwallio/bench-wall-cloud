# Model Verification Bench · bench.wall.cloud

A daily scorecard of weather models against U.S. airport (ASOS) observations, with climatology and
persistence baselines, station maps for every state, and gridded storm case studies.

- **Model scores**: the [dynamical.org forecast scorecard](https://dynamical.org/scorecard/) (GFS, GEFS, HRRR,
  RRFS, RRFS ENS, REFS, ECMWF IFS ENS, AIFS Single, AIFS ENS, WeatherNext 2 and 3, HRDPS) at about 2,650 stations.
- **Baselines** this project scores itself from dynamical.org's ASOS archive: climatology (last 10 complete
  years) and persistence, processed the same way as the scorecard.
- **Case studies**: MRMS vs model precipitation read from dynamical.org's Zarr stores.

The site is static files on Cloudflare (Workers static assets). A GitHub Actions job rebuilds the data every
morning and deploys it.

The [redesign review](docs/redesign-review.md) records the frozen station replay, differences from the example scores and the commands for checking the dashboard. The [methodology](site/methodology/index.html) explains how the main ranking, question panels and detailed scorecard select airports.

## How it works

```
GitHub Actions (daily, 11:40 UTC)                   Cloudflare
 ├─ pipeline/bench.py scores    scorecard Parquet ─┐
 ├─ pipeline/bench.py obs       ASOS Parquet (HTTP │  wrangler deploy
 │                              range reads)       ├─────────────────► bench.wall.cloud
 ├─ pipeline/bench.py baselines climatology/persist│                  (dist/: site + data)
 └─ site/ copied to dist/  ────────────────────────┘
```

- `site/`: the page (`index.html`, `app.js`), self-hosted d3-geo/topojson (`vendor/`), U.S. Census county
  boundaries (`geo/`), committed case-study data (`data/case/`), `_headers` (caching, CSP).
- `pipeline/bench.py` uses Polars to read observation columns over HTTP and Numba to compile the climatology CRPS kernel.
  See the [production readiness report](docs/production-readiness.md) for build times, peak memory and rollback.
- GitHub Actions caches `.cache/`, including observation years, the scorecard, intermediate arrays and the compiled kernel.
  The earliest training date determines which ten complete climatology years are needed. The December 20 build
  uses 2015–2026. Daily runs refresh the current observation year and, in January, the preceding year.
- `pipeline/matching.py` builds the schema 5 registry and station sets. Raw single runs, ensembles and
  station-trained products rank separately. See the [methodology](site/methodology/index.html).
- `dist/` contains the site and generated files. The December 20 fixture uses about 176 MB for generated data with recent training,
  including gzip-compressed regional support files loaded on demand.

## Local verification

The [PR workflow](.github/workflows/test.yml) runs Python and JavaScript tests separately from deployment.
Nine historical checks skip without the pinned archive. The daily build checks live outputs against their own inputs.

Run `python -m unittest discover -s tests -v` and `node --check site/app.js`. Run
`node tests/scorecard.cjs .cache/recent/data` against the pinned schema 5 build. The snapshot checks need
the untracked inputs and outputs described in [Phase 1 verification](docs/phase1-verification.md).
Keep `.cache/verified`, `.cache/phase3-revised` and `.cache/offset/data` frozen. Copy `statistics.parquet`, `stations.csv` and `obs/` from `.cache/inputs` to `.cache/recent-inputs`. For an offline build, set `BENCH_OFFLINE=1` and run
`python pipeline/bench.py all --cache .cache/recent-inputs --out .cache/recent/data`. The [coverage and horizon audit](docs/phase1-audit.md)
describes the earlier combined station set. The current rankings match stations within each forecast class.

Run `node scripts/compare_training.cjs .cache/recent/data --detail` to replay the [training comparison](docs/offset-audit.md#recent-training).
See the [summary-based offset audit](docs/offset-audit.md) for validation, coverage and preview checks.
The [case archive design](docs/phase4-availability.md) is parked. The corrected scores use only scorecard statistics.

Use `node tests/verification.cjs` and `node tests/analysis.cjs` for the calculation tests. Run
`node scripts/replay_leads.cjs` and `node scripts/audit_experiments.cjs` to regenerate the
[lead replay](docs/lead-audit.md) and [experiment checks](docs/experiments-audit.md). The replay
uses the historical `.cache/phase3-revised` build and also needs `.cache/phase2` and `.cache/phase3-final`. Station arrays for a selected score
and window load on demand from `lead/`. Both views reject mismatched versions or input digests.

The daily build uses the checked-in station lookup. To regenerate it, place the NOAA ZIP at
`.cache/divisions.zip` and Natural Earth shapefile at `.cache/coast.shp`. The URLs and digests
are pinned in `scripts/station_geography.py`. Run that script with `--meta` pointing to a
current meta.json, review its coverage and rebuild. Unmatched locations have unknown geography.


## One-time setup

1. **wall.cloud on Cloudflare.** The domain must be an active zone in your Cloudflare account. Remove any
   existing DNS record for `bench.wall.cloud` (a custom domain can't replace an existing CNAME).
2. **GitHub repository.** Create an empty repository and push this folder:
   ```bash
   git remote add origin git@github.com:<you>/bench-wall-cloud.git
   git push -u origin main
   ```
3. **Cloudflare API token.** Cloudflare dashboard → My Profile → API Tokens → Create Token → template
   **Edit Cloudflare Workers**. Limit it to your account and the `wall.cloud` zone.
4. **GitHub secrets.** Repository → Settings → Secrets and variables → Actions → New repository secret:
   - `CLOUDFLARE_API_TOKEN`: the token from step 3
   - `CLOUDFLARE_ACCOUNT_ID`: shown on the Cloudflare dashboard's account home page
5. **First deploy.** Repository → Actions → *Build and deploy* → Run workflow. This targets production.
   The first run builds the observation cache. See [measured build times](docs/production-readiness.md).
6. Open https://bench.wall.cloud. If the custom domain isn't attached yet, the site is also at
   `https://bench-wall-cloud.<your-subdomain>.workers.dev`; add the domain under Workers & Pages →
   bench-wall-cloud → Settings → Domains & Routes, then set `"workers_dev": false` in `wrangler.jsonc`.

The [production workflow](.github/workflows/deploy.yml) runs daily at 11:40 UTC and on pushes to `main`
that touch the site, pipeline, scripts, production config, dependencies or deployment workflow.

## Local development

```bash
python -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
bash scripts/build.sh                 # builds dist/ with current data
python -m http.server --bind 127.0.0.1 -d dist 8000
```

Front-end changes only: edit `site/`, then copy it over an existing `dist/` (`cp -R site/. dist/`).

## Adding a storm case study

Add an entry to `pipeline/cases.json` (window, bounding box, model runs), then:

```bash
python pipeline/case_study.py <case-id> site/data .cache
git add site/data/case && git commit -m "Add case study <case-id>"
```

The page shows a case on any state whose `state` matches, with a picker when there are several.

## Data and licenses

- dynamical.org scorecard and ASOS archive: **CC BY-NC-SA 4.0** (non-commercial, share-alike). Scores derived
  from them on this site carry the same license. Commercial use needs permission from dynamical.org.
- NOAA MRMS, GFS, GEFS, HRRR, RRFS: U.S. government, public domain. ECMWF IFS and AIFS open data: CC BY 4.0.
- County and state boundaries: U.S. Census Bureau cartographic boundary files via
  [us-atlas](https://github.com/topojson/us-atlas) (ISC). d3-array, d3-geo, topojson-client: ISC.

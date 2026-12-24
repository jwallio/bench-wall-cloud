---
name: verify
description: Check a Model Bench change end to end (tests plus a real browser) before saying it is done, committing or merging it.
---
# Verify Model Bench

1. Run the same tests as the pull request check:
   ```bash
   pip install -r requirements.txt
   python -m unittest discover -s tests
   for f in app theme dashboard experiments/experiments; do node --check "site/$f.js"; done
   for t in verification analysis bench-data; do node "tests/$t.cjs"; done
   ```
   Nine Python tests skip without the frozen archive. That is normal; more than nine is not.
2. Run the page check. It serves your `site/` with the data now on bench.wall.cloud, so no build is needed:
   ```bash
   pip install playwright   # first time; uses installed Chrome, else run: playwright install chromium
   python .claude/skills/verify/check.py
   ```
   It must end in `PASS`. Open the screenshots it lists and look at what you changed, in both themes and at phone width.
3. **If you changed `pipeline/`, `scripts/` or the data format, step 2 is not enough.** Build with `bash scripts/build.sh`
   (2 to 7 minutes, about 4 GB of memory), then run `python .claude/skills/verify/check.py --data dist/data`.
4. If a score changed, recompute one by hand from the build's data and state both values.

The check does not cover the shared site shell that production adds. After a release, look at bench.wall.cloud itself.
Do not weaken a test or `check.py` to make a change pass. Report what you ran, what you saw and what remains unchecked.

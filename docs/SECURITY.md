# Threat model

A public, read-only static site built from public data. No accounts, payments, private user data or server code.
Normal web care is enough; do not add logins or heavy defenses unless asked.

## What matters
1. **Deploy credentials.** The Cloudflare token lives only in GitHub Actions secrets. Never print, copy or commit it.
   Pull request checks stay read-only and never deploy.
2. **Wrong scores are the main harm.** Keep the freshness and coverage checks in `scripts/build.sh`. A build that fails them must not deploy.
3. **Upstream files are untrusted.** Treat names and text from the scorecard as data: escape them before adding them to a page.
4. **Keep the content policy tight.** `site/_headers` blocks outside scripts. A new outside source needs approval.
5. **Dependencies stay pinned.** Update them on purpose, in their own change.

## Not a concern
Scraping, copying public data, or someone reading the source.

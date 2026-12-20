# PartRescue Cold-Start Handoff (v2)

**Date:** `2026-12-20`  
**Repo:** `https://github.com/Dhruvplaz-web/LineUp` (local: `E:\Software\LineUp`)  
**Branch:** `solo/research-v2-upgrades` (branched from `research-upgrades` at `dec9b77`, which itself is branched from `main` at `46933e0`; nothing pushed to remote yet)  
**Node:** `v22.24.0` via `fnm` (system Node is `v26.7.0` — always run `fnm use 22` for `better-sqlite3`!)

## What Was Done This Session
1. **International research expansion (`c45c65a`):** Expanded `research/sources.csv` from **105 → 169 unique URLs (`+64` new sources, zero duplicates)** across **all 9 types (A–I)** and **13+ countries/regions outside India** (US, CA, UK, DE, FR, NL, PT, ES, JP, CN, ID, TR, SG, EE, LatAm). Key finds: `KAMAMESHI` (JP, Nippon Steel spinout), `SparePartsNow` (DE), `Schaeffler Medias Interchange` (`GREEN/YELLOW/RED` fitment), `Yard Club` failure post-mortem (US), `ISO 15` & `ISO 5753-1`, `WCAG 2.2` / Material 3 `44px–48dp` targets.
2. **Upgraded docs & teammate requests:** Updated `RESEARCH_REPORT.md` (v2 addendum + fit-test scoring table), `LICENCE_LEDGER.md`, `THIRD_PARTY_NOTICES.md`, added `CHANGELOG_v2.md`, `docs/REQUESTS_TO_DISTRIBUTION.md` (left `Dockerfile`, CI, deploy config, `manifest.webmanifest` branding, and `README.md` top section untouched for teammate), and 6 design notes under `docs/design-notes/`.
3. **Implemented 6 v2 upgrades on `solo/research-v2-upgrades` (1 commit each):**
   - `81bbf77` — Schaeffler-style `GREEN`/`AMBER`/`RED` traffic-light fitment badges (`ResultsPage.tsx`)
   - `ff5a820` — Two-tier expanding wave fan-out (`POST /api/requests/:id/expand`, top 3 → next 5 distinct holders + UI buttons on `RequestPage.tsx`)
   - `708bdcc` — Handover pickup code (`PK-XXXX`) + pure-SVG offline QR code in printable Gate-Pass modal (`react-qr-code@2.2.0`, `MIT`, `19.5 KB` unpacked — only new dependency)
   - `697bf49` — Holder freshness confirmation nudge banner & `Needs confirm` filter chip (`HolderPage.tsx`)
   - `72d838b` — WCAG 2.2 / Material 3 `>= 44 px` touch-target pass across 12 interactive controls
   - `e5f445c` — Full 90-second Hingna demo lock integration test (`requests.test.ts`: zero exact ≤5 km, `h-01` `6205-ZZ` at ~2.97 km `verify`, `h-10` exact at ~8.97 km, 3-distinct fan-out, atomic accept + `GP-XXXXX` + `PK-XXXX` + `409`, decline-all → `expired`, expand wave, Admin `/api/impact` + `/api/cluster-risk`)

## Current Verification State
- **`npm test`:** `2 passed (2)`, **`24/24` tests passing** (`matcher.test.ts` 20 + `requests.test.ts` 4).
- **`npm run build`:** Server (`tsc`) + Client (`tsc -b && vite build`) exit `0` (`dist/assets/index-*.js` is `551.63 kB` minified / `164.85 kB` gzipped due to Leaflet + `react-qr-code`).
- **Honest-labelling audit:** Every page (`Home`, `Results`, `Request`, `Admin`, `About` + `Layout` header) explicitly marks `Simulated data` / `Assumption`.
- **`npm audit` (read-only, unforced):** `1 high` prod advisory (`zod <4.6.6`, `GHSA-mrhx-c7xc-m3w5` — fix is breaking `zod@4.6.7`); `4` total including dev deps (`1 mod`, `1 high`, `2 crit`). Left unforced per policy.
- **Live browser UAT:** **BLOCKED** — `chrome_devtools` MCP server is not connected in this environment (cannot open Chrome for visual 1440px/375px, OSM tile, print preview, or mic check).

## How to Run (Windows PowerShell)
```powershell
fnm env --shell power-shell | Out-String | Invoke-Expression; fnm use 22
npm test
npm run build
npm start   # http://localhost:3001
```

## Exact Next Steps (In Order)
1. **Confirm Round 1 deadline** with organizer (Polyground lists `19 Dec` reg / `11–20 Dec 2026` build round).
2. **Run live browser UAT** once `chrome_devtools` MCP is connected (or manually in Chrome DevTools at `1440×900` & `375×812`): test OSM tiles, Gate-Pass print preview + QR code, Escape close, console errors, Web Speech mic fallback.
3. **Teammate distribution tasks** (see `docs/REQUESTS_TO_DISTRIBUTION.md`): `docker build` cold-start smoke test, update `README.md` top section, triage `zod@4.6.7` + dev audit findings, review lazy-loading `ResultsMap` to cut bundle `< 500 kB`.
4. **Review & merge** `research-upgrades` + `solo/research-v2-upgrades` → `main` (and delete scratch clones outside repo when done).

## Known Bugs / Gotchas
- System Node is `v26.7.0` (breaks `npm view` and dislikes `better-sqlite3`); always run `fnm use 22`.
- Re-confirming a `csv`/`register_photo` row keeps its provenance `source`, so `HolderPage`'s `Needs confirm` filter still flags `source !== 'manual'` rows even after confirming (consider adding a `human_confirmed` boolean if desired later).
- `Aryan-Lade/PARTLYNX` returned HTTP `404` on GitHub (`2026-12-20`).

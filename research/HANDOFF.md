# PartRescue Cold-Start Handoff

**Date:** `2026-12-20`  
**Repo:** `https://github.com/Dhruvplaz-web/LineUp` (local: `E:\Software\LineUp`)  
**Branch:** `research-upgrades` (branched from `main` at `46933e0`, HEAD `e8da50f`)  
**Node:** `v22.24.0` via `fnm` (system Node is `v26.7.0` — use Node 22 for `better-sqlite3`!)

## What Was Done This Session
1. Cloned `LineUp` at `46933e0`, verified baseline `npm install`, `npm test` (19/19), and `npm run build` under Node 22.
2. Completed exhaustive public research across **105 sources** (25 live products, 30 GitHub repos, 16 OSS libs, Reddit/HN, arXiv, OEM bearing docs, post-mortems, UX, hackathon pages). Outputs in `/research/`:
   - `sources.csv` (105 rows, types A–I)
   - `RESEARCH_REPORT.md` (evidence-tagged report)
   - `LICENCE_LEDGER.md` (strictly no code copied from unlicensed/AGPL repos)
   - `THIRD_PARTY_NOTICES.md`
   - `UPGRADE_BACKLOG.md`
3. Implemented **8 atomic zero-dependency upgrades** on branch `research-upgrades` (NOT pushed to remote, NOT merged to `main` yet):
   - `ca9f5ee` — Cross-brand bearing suffixes (`FAG`/`NSK`/`NTN`/`Timken`), Devanagari digits, Indic terms, ISO 5753-1 `C3` warning
   - `a24d4c9` — Freshness traffic-light badge (`green`/`amber`/`red`) + collapsible deterministic Score math drawer
   - `2903602` — MIHAN SEZ gate-exit warning + 4-step escalation ladder
   - `e0cb8c7` — Dispatch terms (`loan_48h`/`direct_sale`/`mutual_swap`), printable Gate-Pass modal (`GP-XXXXX`), WhatsApp `wa.me` handoff
   - `f5ce9c3` — Messy WhatsApp/Excel paste-text preview import in `HolderPage`
   - `1d86a16` — Lifecycle HTTP integration tests (`requests.test.ts`: masking, 3-distinct fan-out, 409 race, `GP-XXXXX`, decline-all → `expired`) + expired "Search again" button
   - `6fdaf24` — Admin unmet-demand dealer stocking signal
   - `e8da50f` — Lightweight `manifest.webmanifest`, `#111111` SVG icon, theme-color meta

## Current Verification State
- **`npm test`:** `2 passed (2)`, **`23/23` tests passing** (`matcher.test.ts` 20 + `requests.test.ts` 3).
- **`npm run build`:** Both `server` (`tsc`) and `client` (`tsc -b && vite build`) exit `0`.
- **Hard constraints preserved:** Deterministic part identity/ranking, phone masking pre-accept, `Simulated data` & `Assumption` labels, optional AI OFF by default, demo-only `X-Persona-Id`.

## How to Run (Windows PowerShell)
```powershell
fnm env --shell power-shell | Out-String | Invoke-Expression; fnm use 22
npm test
npm run build
npm start   # http://localhost:3001 (serves /api/* + client/dist)
```

## Pending / Next Steps
1. **Review & merge `research-upgrades` → `main` & push** (all 8 upgrade commits + `/research/` deliverables are committed locally on `research-upgrades`; nothing has been pushed yet).
2. **Live visual browser UAT** at `1440 px` & `375 px` (check OSM tiles, Gate-Pass print modal, mobile bottom nav, console errors, Web Speech mic).
3. **Local `docker build`** test + verify `manifest.webmanifest` / `icon.svg` served cleanly.
4. **Optional:** Code-split Leaflet (`522.6 kB` main chunk warning) and review 4 `npm audit` findings.
5. **Highest-ROI next feature:** Two-tier expanding wave (`3 → 5`) or Tally XML purchase-record `P(has)` importer (see `UPGRADE_BACKLOG.md`).

## Known Issues / Gotchas
- `better-sqlite3` prefers Node 22 LTS (use `fnm use 22` in each new PowerShell session).
- `Aryan-Lade/PARTLYNX` returned HTTP `404` on GitHub (`2026-12-20`).
- Scratch clones of competitor repos sit outside the repo in the conversation artifact scratch folder — never copy code from unlicensed repos.

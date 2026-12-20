# Upgrade Backlog (Not Yet Implemented)

Ranked by demo/pilot impact vs. effort and risk. All items preserve PartRescue's core constraints (deterministic part identity, privacy-first phone masking, zero mandatory external services).

| Rank | Upgrade | Source / Evidence | Effort | Risk | Why Deferred / Upgrade Trigger |
|---|---|---|---|---|---|
| 1 | **Live Visual Browser UAT (1440 px & 375 px)** | Repo README known gap | 30 min | Low | Verify OpenStreetMap tile loading, mobile bottom-nav clearance, Gate-Pass print preview, and Web Speech API fallback in a real browser. |
| 2 | **Two-Tier Expanding Wave Fan-Out (Top 3 → Next 5)** | `PranjalLanjewar/Junction2027` (`S028`), `Kusholkoner/Purzaping` (`S040`) | 45–60 min | Low | When all 3 pinged holders decline or time out (`10 min`), add a single button/job to ping the next 5 distinct holders within 10–15 km. |
| 3 | **Purchase-Record Stock Probability (`Tally XML` / GST Invoice Importer)** | `Himanshu-joshi986/purza` (`S026`) | 2–3 hrs | Med | High-value real pilot differentiator: estimate `P(has)` from past purchase date + usage rate instead of requiring manual stock counts. |
| 4 | **Full Hindi & Marathi UI Localization (`i18next` + `react-i18next`)** | `shaanshuklaoriginal/purjalink` (`S037`), Screenroot (`S100`) | 1.5–2 hrs | Low | Translate core Engineer & Holder flows (`hi`, `mr`, `en`) — MIT licensed, active maintenance (`2026-12`). |
| 5 | **Shelf-Photo Verification on Acceptance & Disputed Fitment Policy** | `PranjalLanjewar/Junction2027` (`S028`), `sheessheikh20/partpulse` (`S027`) | 1.5–2 hrs | Med | Allow holder to attach optional compressed shelf photo (`multer` + local disk/blob) when accepting to cut wrong-part dispatches. |
| 6 | **Hybrid Lexical Search Index (`MiniSearch` or SQLite `FTS5`)** | arXiv `2608.24060v1` (`S079`), `lucaong/minisearch` (`S057`) | 1 hr | Low | Trigger when catalog exceeds `5,000` stock rows or `1,000` parts. Keep hard deterministic bearing/code matcher ahead of FTS. |
| 7 | **Native Excel (`.xlsx`) Parsing via Maintained Library** | `SheetJS` (`S067` warning) | 45 min | Med | Avoid npm `xlsx@0.18.5` (stale since 2022); evaluate current SheetJS tarball or `exceljs` only if factories refuse "Save as CSV". |
| 8 | **Local `docker build` + Fresh Cold-Start Check** | Repo README known gap | 15 min | Low | Confirm multi-stage `Dockerfile` builds cleanly with the new `manifest.webmanifest`, `icon.svg`, and DB migration. |
| 9 | **Optional Live `POST /api/explain` Smoke Test** | Repo README known gap | 10 min | Low | Verify with a real `ANTHROPIC_API_KEY` in `.env` (never commit key). |
| 10 | **Cluster Markers (`leaflet.markercluster`)** | `S061` (MIT, v2.0.0) | 30 min | Low | Trigger when pilot density exceeds `~50` active holders inside Hingna. |
| 11 | **ONDC B2B / Logistics Adapter Prototype** | `ONDC-Official` (`S051`), `ondc.tech` (`S094`) | 1–2 days | High | Post-pilot interoperability for cross-estate logistics (`ONDC:LOG10/11`) and open catalog discovery. |
| 12 | **Code-Split Leaflet / Vendor Bundle Chunk** | Vite build warning (`522.6 kB`) | 20 min | Low | Lazy-load `ResultsMap` via `React.lazy()` to drop main JS bundle below `500 kB`. |
| 13 | **Dependency Audit Review (`npm audit`)** | `npm install` output (4 findings) | 30 min | Med | Triage the 4 reported audit advisories before any public production deployment (avoid blind `--force`). |

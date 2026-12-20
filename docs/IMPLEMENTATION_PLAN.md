# Implementation Plan (Prioritized — Parallel vs. Sequential)

> **Scope note:** All items below marked **`[PROPOSED]`** are *not yet implemented* and must wait for developer pickup on feature branches. Existing verified code on `docs/team-setup` (`solo/research-v2-upgrades` base) already passes `24/24` tests and builds cleanly.

---

## Priority 0 — Merge & Stabilize Baseline (Do First, Owner: M4)
- **Task:** Merge `solo/research-v2-upgrades` (which already contains `research-upgrades`) into `main` so all 4 members branch from one consistent SHA.
- **Verify:** `npm test` (`24/24`), `npm run build` (exit `0`), local `docker build` cold-start smoke test.
- **Blocks:** Nothing else — can run immediately while M1/M2/M3 review task briefs.

---

## Wave 1 — High-ROI Parallel Work (Can Start Simultaneously)

| Member | Task (from Member Briefs) | Status | Depends On |
|---|---|---|---|
| **Member 1** | `[PROPOSED]` Fix `<article onClick>` keyboard a11y in `ResultsPage.tsx`; lazy-load `ResultsMap.tsx` via `React.lazy()` to drop bundle `< 500 kB`; live Chrome UAT (`1440×900` & `375×812`, print preview, mic fallback) | Parallel | None |
| **Member 2** | `[PROPOSED]` Add `6205-2RS` vs `C3` edge-case tests & `V-BELT`/`SENSOR`/`VALVE` fuzzy typo tests; verify `claude-3-5-haiku-latest` model ID + test `POST /api/explain` if key provided | Parallel | None |
| **Member 3** | `[PROPOSED]` Add `stock.human_confirmed` migration in `db.ts` (fixes `Needs confirm` staying amber after re-confirming imported CSV rows) + add `UNIQUE(request_id, holder_id)` guard + persist `req_lat`/`req_lng` on `requests` | Parallel | None (share contract delta with M4/M1) |
| **Member 4** | `[PROPOSED]` Align `@types/multer` (`v1.4.12` → check v2 compat) with `multer@2.5.0`; update `README.md` top section (`24` tests, v1/v2 features); triage `zod` advisory (`GHSA-mrhx-c7xc-m3w5`); run `docker build` | Parallel | None |

---

## Wave 2 — Dependent Integration (Needs Wave 1 Contracts)

| Task | Owner | Depends On |
|---|---|---|
| `[PROPOSED]` Update `RequestPage.tsx` to drop hardcoded `{ lat: 21.1, lng: 78.99 }` on `handleExpandWave()` (rely on server-stored `req_lat`/`req_lng`) | **Member 1** | **Member 3** (`requests.req_lat`/`req_lng` migration + API) |
| `[PROPOSED]` Update `HolderPage.tsx` `Needs confirm` filter to check `humanConfirmed` boolean returned from API | **Member 3** | **Member 3** DB migration + **Member 4** (`client/src/types.ts` update) |
| `[PROPOSED]` Fix `server/src/seed/data.ts` comment (`~8.9 km` → `~9.0 km` / `8.97 km`) and review any new Hingna pilot stock lines | **Member 2** | Confirm no test regressions with **Member 3** |
| `[PROPOSED]` Full cross-browser & Gate-Pass print verification on merged staging container | **Member 4** + **Member 1** | Wave 1 + Wave 2 PRs merged |

---

## Wave 3 — Post-Demo / Pilot Backlog (`[PROPOSED]`, Do Not Start Until Wave 1–2 Green)
1. **Hindi/Marathi light UI labels (`i18next`)** — M1 + M4 (if `i18next` approved).
2. **Optional shelf-photo verification on acceptance** — M3 (`multer` + storage) + M1 (`RequestPage`).
3. **Purchase-record stock probability (`Tally XML` / GST invoice importer)** — M2 (inference math) + M3 (upload route/UI).
4. **Search index (`MiniSearch` or SQLite `FTS5`)** — M2 (only when stock `> 5,000` rows).
5. **Map clustering (`leaflet.markercluster`)** — M1 (only when holders `> 50`).

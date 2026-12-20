# Integration Notes — Analytics & Integration Engineer

**Branch:** `feat/analytics-integration` (branched from `docs/team-setup` @ `2e3af1a`)  
**Date:** `2026-12-20`  
**Baseline note:** Prompt mentioned `23/23` tests and `522.6 kB` bundle; actual repo at `2e3af1a` already includes `solo/research-v2-upgrades` (`24/24` tests passing, `551.63 kB` minified / `164.85 kB` gzipped due to `react-qr-code`, `4` npm audit findings: 1 prod `zod <4.6.6`, 3 dev).

---

## Step 0: End-to-End Data-Flow Trace (Tables & Columns Read/Written)

1. **Search (`GET /api/search?q=&lat=&lng=&urgency=`)**
   - **Reads:** `stock` (`id, holder_id, part_id, raw_name, qty, unit, condition, surplus_only, last_confirmed_at, source, simulated`), `holders` (`id, name, type, estate, lat, lng, trust_score, verified, avg_response_min`), `parts` (`id, canonical_code, family, name, specs_json`). **Never** selects `holders.contact_phone`.
   - **Writes:** None.
2. **Urgent Request (`POST /api/requests`)**
   - **Reads:** Same join via `runSearchQuery()` to rank in-stock candidates and deduplicate top 3 distinct `holder_id`s (`line_down`) or 1 (`normal`).
   - **Writes:**
     - `requests`: `id, engineer_id, part_query, matched_part_id, urgency, status='open', created_at, simulated=1`.
     - `request_targets`: `id, request_id, holder_id, stock_id, status='pinged', eta_min, simulated=1`.
3. **Holder Acceptance (`POST /api/requests/:id/respond`)**
   - **Reads:** `requests` (`id, status, first_quote_at`), `request_targets` (`id, status, eta_min`).
   - **Writes (atomic transaction):**
     - Winning `request_targets`: `status='accepted', responded_at, eta_min`.
     - Losing `pinged` `request_targets`: `status='no_response', responded_at`.
     - `requests`: `status='accepted', accepted_holder_id, accepted_at, dispatch_terms, gate_pass_id, pickup_code, first_quote_at = COALESCE(first_quote_at, now)`.
   - **On decline:** target `status='declined', responded_at`; `requests.first_quote_at = COALESCE(first_quote_at, now)`; if 0 `pinged` targets remain, `requests.status='expired'`.
   - **Privacy reveal:** `formatRequestResponse()` returns `holders.contact_phone` ONLY where `requests.status='accepted' && accepted_holder_id === target.holder_id && target.status='accepted'`.
4. **Admin Dashboard (`GET /api/impact`, `PUT /api/settings/downtime-cost`, `GET /api/cluster-risk`, `POST /api/demo/reset`)**
   - **Reads:** `requests` (`id, part_query, matched_part_id, urgency, status, created_at, first_quote_at, accepted_at, delivered_at, accepted_holder_id`), `holders` (`id, name, type, estate, lat, lng`), `request_targets` (`request_id, holder_id, status, eta_min`), `stock` (`part_id, holder_id, qty, surplus_only, last_confirmed_at, source`), `parts` (`id, canonical_code, family, name`), `settings` (`key, value`).
   - **Writes:** `settings` (`downtime_cost_per_hour`, `baseline_external_hours` `[added in Task 2]`) on PUT; full transactional reseed on `POST /api/demo/reset`.

---

## Requests to Other Owners (Files We Did NOT Edit)

| Target File | Owner | Reason & Exact Change Requested |
|---|---|---|
| `server/src/routes/requests.ts` | Holder workflow (M3) | On `POST /api/requests`, note `request_targets` uniqueness (`idx_targets_req_holder` added by DB layer). Consider persisting `req_lat`/`req_lng` on `requests` so `POST /api/requests/:id/expand` doesn't fall back to Hingna `(21.1, 78.99)`. |
| `server/src/routes/stock.ts` | Holder workflow (M3) | Consider setting a `human_confirmed = 1` flag inside `POST /api/stock/:id/confirm` so imported `csv`/`register_photo` rows can clear `Needs confirm` while keeping provenance `source`. |
| `client/src/pages/HolderPage.tsx` | Holder workflow (M3) | Update `needsConfirmIds` once `humanConfirmed` exists. |
| `client/src/pages/ResultsPage.tsx` | Engineer UI (M1) | Replace clickable `<article onClick>` with keyboard-focusable `<button>` for WCAG keyboard selection; consider `React.lazy()` on `ResultsMap` to split bundle `< 500 kB`. |
| `client/src/pages/RequestPage.tsx` | Engineer UI (M1) | Remove hardcoded `{ lat: 21.1, lng: 78.99 }` in `handleExpandWave()` once `requests.req_lat`/`req_lng` are persisted. |
| `server/src/routes/search.ts` | Search engine (M2) | Verify Anthropic model ID `claude-3-5-haiku-latest` before any live `POST /api/explain` test. |
| `server/package.json` | Member 4 / release | Align `@types/multer` (`^1.4.12`) with `multer@^2.5.0`, and triage `zod <4.6.6` (`GHSA-mrhx-c7xc-m3w5`, breaking `zod@4.6.7`) in a dedicated migration PR. |

---

## Verification Log (Task 4 & Part 3)
- **`npm test`:** `4 passed (4)`, **`31/31` tests passing** (`matcher.test.ts` 20, `db.test.ts` 3, `admin.test.ts` 4, `requests.test.ts` 4).
- **`npm run build`:** Exit `0` (`server` `tsc` + `client` `tsc -b && vite build`; `556.84 kB` minified / `166.05 kB` gzipped).
- **Disposable temp-DB HTTP smoke test (port `3099`):** All 11 routes returned HTTP **`200`** — `/api/health`, `/api/impact`, `/api/cluster-risk`, `/manifest.webmanifest`, `/icon.svg`, `/`, `/results`, `/request/test-id`, `/holder`, `/admin`, `/about`.
- **Admin honest-labelling audit:** Every KPI, chart, and slider on `AdminPage.tsx` carries explicit `Simulated data`, `Proxy`, `Estimated`, or `Assumption` text; zero-denominator rates show `"No data yet"`.
- **Docker (VERIFIED `2026-12-20`):** `docker build -t partrescue:local .` succeeded on `node:22-bookworm-slim` (`604 MB`), cold start `1,739 ms`, hardened runtime to non-root **`USER node`** (`chown -R node:node /app/server/data`), `/api/health` (`18` holders, `28` parts, `60` stock), `/api/impact`, `/api/cluster-risk`, `/manifest.webmanifest`, `/icon.svg`, and all 6 SPA routes returned HTTP **`200`**. Hingna `6205-2RS` demo invariant verified inside container (`0` exact `<= 5 km`, `h-01` `2.97 km` `verify`, `h-10` `8.97 km` `closed_unit`, phones masked). `POST /api/demo/reset` succeeded as `node`.
- **Live browser UAT:** `chrome_devtools` MCP disconnected → **UNVERIFIED** visually in Chrome (`1440px` / `375px`).
- **Branch note:** Local only (`feat/analytics-integration`) — **not pushed, merged, or deployed**.

---

## Integration Log — `integration/local` (`2026-12-20`)
- **Fetched & merged:** `origin/main` (`e3af97e`, PR #1 `feat/m2-ai-search` by `shikha-code404`) + `feat/analytics-integration` (`6507cda`) — **zero merge conflicts**. (`origin/frontend_khushi` had no commits beyond `46933e0`.)
- **Included from PR #1:** `candBearing.sealSpecified` guard, belt/bearing separation, Indic `'पटटा'` typo, stricter fuzzy identity check, `POST /api/explain` 8s `AbortController` timeout + `claude-haiku-5-5` + numeric grounding guard, `matcher.test.ts` expansion, `search.test.ts`, and `docs/MEMBER_2_QA_REPORT.md` (which confirmed **19/19 live Chrome desktop/mobile `375px` scenarios**, real OpenStreetMap tiles, Gate-Pass QR print preview, and Escape close!).
- **Modified / hardened from Member 2 QA report:**
  - `server/src/matcher/normalize.ts`: fixed valve inch size (`ball valve 1 inch` → `BALL-VALVE-1IN`), motor phase (`motor 2HP single phase` → `MOTOR-2HP-1P`), and preserved `C2`/`C4`/`C5` bearing clearances (`6205-2RS-C4` no longer claims exact `C0`).
  - `server/src/matcher/findMatches.ts`: blocked unsupported bearing-shaped codes (e.g. `6211-2RS`) from fuzzy-matching different bearing sizes as `equivalent`.
  - `server/src/routes/search.ts`: trimmed whitespace-only explanations (`502`), bounded `swapChecks` (`max 10`, `label <= 120`, `detail <= 400`), rejected safety-override claims (`exact match`/`safe to fit without verification`) on non-exact matches and unsupported `ISO ####` claims (`502`).
  - Added regression tests to `matcher.test.ts` (`42/42`) and `search.test.ts` (`7/7`).
- **Combined verification:** **`60/60` tests passing across 5 suites** (`matcher` 42, `db` 3, `search` 7, `admin` 4, `requests` 4) + clean server & client build.
- **Still open / follow-ups:** Server-side re-derivation of `matchType`/`swapChecks` inside `POST /api/explain`, scoping `explainByStock` by query in `ResultsPage.tsx`, and `zod <4.6.6` advisory triage.

---

## Integration Log — Member 3 Backend Merged (`2026-12-20`)
- **Merged:** `origin/integration/m3-backend` (`1f5433b` by `Shreyash`, 8 commits; already includes `fix/m3-human-confirmed`) into `integration/local` — **zero Git conflicts**.
- **Audited & adapted after merge:**
  - `server/src/db.ts`: kept M3's `.immediate()` duplicate-target guard, `human_confirmed`, `req_lat`/`req_lng`, and `db.close()`-on-error alongside our `busy_timeout = 5000`, `CHECK` on `dispatch_terms`, and `INSERT OR IGNORE` half-seed recovery; removed redundant early `CREATE UNIQUE INDEX idx_targets_req_holder` and guarded `idx_requests_status_created` / `idx_targets_holder_status` behind column-existence checks so legacy migration tests pass cleanly.
  - `server/src/lib/searchService.ts` + `client/src/pages/ResultsPage.tsx`: freshness status & `"Unverified import"` badge now use `human_confirmed` (so re-confirming an imported CSV row turns it `GREEN` on `/results` too, not just `/holder`, while preserving `source`).
  - `client/src/types.ts`: added `humanConfirmed?: boolean` on `SearchResultItem` and `StockItem`.
  - `client/src/pages/RequestPage.tsx`: dropped hardcoded `{ lat: 21.1, lng: 78.99 }` in `handleExpandWave()` so expansion uses server-stored `requests.req_lat`/`req_lng`.
- **Combined verification:** **`110/110` tests passing across 7 Vitest suites** (`matcher` 42, `db` 3, `search` 7, `admin` 4, `stock-csv` 21, `stock` 8, `requests` 25) + clean server & client build (`README.md` updated).

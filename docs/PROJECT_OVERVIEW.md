# Project Overview — PartRescue (`LineUp`)

**Branch reviewed:** `docs/team-setup` (branched from `solo/research-v2-upgrades` @ `c76f14d`, which sits ahead of `origin/main` @ `46933e0`)  
**Review date:** `2026-12-20`  
**Stack:** React 19 + Vite 6 + TypeScript + Tailwind CSS v4 + Leaflet (`client/`) · Node.js 22 LTS + Express 5 + TypeScript + SQLite `better-sqlite3` (`server/`) · Vitest (`server/src/matcher/matcher.test.ts`, `server/src/routes/requests.test.ts`)

---

## 1. What PartRescue Is
A line-down spare parts rescue network for **MIDC Hingna, Nagpur**. When a factory line stops because a bearing, belt, sensor, valve, or motor fails, a maintenance engineer searches (text, part number, or Web Speech API voice), sees nearby holders ranked deterministically by distance, freshness, trust, response speed, and simulated courier ETA, and pings the **top 3 distinct holders** at once (expandable to the **next 5**). The first holder to accept wins atomically, revealing their phone number, dispatch terms, a printable `GP-XXXXX` Gate-Pass with `PK-XXXX` pickup code + offline SVG QR code, and a zero-API `wa.me` WhatsApp handoff.

**Hard product rules (preserve across all team PRs):**
- All seed data is fictional and labeled `Simulated data` in the UI; rupee savings, distances, and ETAs are estimates labeled `Assumption` / `simulated`.
- Part identity and ranking are **always deterministic** — optional AI (`POST /api/explain`) is OFF by default unless `ANTHROPIC_API_KEY` is set, and may only *explain* deterministic output.
- **No real auth, payments, escrow, courier dispatch, or WhatsApp API** — `X-Persona-Id` (`engineer` | `holder` | `admin`) stored in `localStorage` is demo-only.
- Phone numbers stay masked (`"Hidden until accepted"`) on `/api/search` and on non-winning request targets; revealed **only** after atomic acceptance.

---

## 2. Verification Snapshot (Fresh Run on Node `v22.24.0`)

| Check | Result | Notes |
|---|---|---|
| `npm test` | **PASS (`24/24`)** | `matcher.test.ts` (`20/20`, `26 ms`), `requests.test.ts` (`4/4`, `548 ms`) |
| `npm run build` | **PASS (exit `0`)** | `server`: `tsc`; `client`: `tsc -b && vite build` |
| `vite` chunk check | **WARN** | Main client bundle `551.63 kB` minified / `164.85 kB` gzipped (`> 500 kB` due to Leaflet + `react-qr-code`) |
| `npm audit` (read-only) | **WARN (4 total, 1 prod)** | Prod: `zod <4.6.6` (`GHSA-mrhx-c7xc-m3w5`, breaking fix `4.6.7`). Dev: 1 moderate, 2 critical. Not force-fixed. |
| Missing prereq / gotcha | **Node `v26.7.0` system** | Must activate Node `22.x` via `fnm use 22` (`better-sqlite3` & `npm view` expect Node 22 LTS). |
| **Not verified here** | Live browser UAT | `chrome_devtools` MCP server not connected — OSM tiles, `375px`/`1440px` layout, Gate-Pass print preview, mic fallback unverified in real Chrome. |
| **Not verified here** | `docker build` | Container build not executed locally in this review. |
| **Not verified here** | Live `POST /api/explain` | Only the `503` disabled path (no `ANTHROPIC_API_KEY`) is verified. |

---

## 3. Existing Features vs. Incomplete Work vs. Confirmed Defects

### Existing Features (Implemented & Code-Verified)
- **Deterministic matcher (`server/src/matcher/`):** `cleanTokens`, `parseBearing` (`6000–6010`, `6200–6210`, `6300–6310`), `normalize`, `fuzzyMatch` (`levenshtein` + `tokenOverlap`), `findMatches` (`exact`/`equivalents`/`similar` + `swapSafety`), `rank` (single `RANKING_CONFIG`, `qty > 0` first, `haversineKm`, `estimateEtaMin`, `scoreBreakdown`, `reasons[]`).
- **v1 & v2 upgrades already on this branch:** cross-brand bearing seal suffixes (`FAG 2RSR/2ZR`, `NSK DDU/DU/VV`, `NTN LLU/LU/LLB`, `Timken PP`), Devanagari digits + Marathi/Hindi shop-floor words, ISO 5753-1 `C3` warning, freshness traffic-light badges (`green`/`amber`/`red`), collapsible Score math drawer, `MIHAN` SEZ gate-exit warning, 4-step escalation ladder, Schaeffler-style `GREEN`/`AMBER`/`RED` fitment badges, dispatch terms (`loan_48h`/`direct_sale`/`mutual_swap`), `GP-XXXXX` printable Gate-Pass modal + `PK-XXXX` pickup code + offline SVG QR (`react-qr-code`), `wa.me` handoff, WhatsApp/Excel paste-text import preview, two-tier expanding wave (`POST /api/requests/:id/expand`), Holder `Needs confirm` nudge + filter, Admin unmet-demand stocking signal, `>= 44 px` touch-target pass, lightweight `manifest.webmanifest`.
- **Pages:** `HomePage`, `ResultsPage` (+ `ResultsMap` wrapped in `ErrorBoundary`), `RequestPage` (3 s polling + live timer), `HolderPage` (inbox, add item, CSV upload/paste preview/commit, confirm), `AdminPage` (6 KPIs, persisted ₹/hr slider, cluster risk, unmet demand, two-step demo reset), `AboutPage`.
- **Seeded Hingna demo scenario:** `18` fictional holders, `28` canonical parts, `60` messy stock rows, `downtime_cost_per_hour = 150000`. Zero exact `6205-2RS` within `5 km` of `(21.10, 78.99)`; `h-01` holds `6205-ZZ` (`2.97 km`, `verify`); `h-10` (Closed Unit) holds exact `6205-2RS` (`8.97 km`).
- **Single-service deploy:** Express serves `/api/*` and `client/dist` SPA fallback (`dotfiles: 'allow'`). Ready with `Dockerfile`, `render.yaml`, `.dockerignore`, `.env.example`.

### Incomplete Work / Unverified
- Live Chrome visual UAT (`1440×900` & `375×812`, OSM tiles, print preview, console errors, Web Speech mic).
- Local `docker build` & container cold-start smoke test.
- Live `POST /api/explain` test with a real `ANTHROPIC_API_KEY`.
- Full Hindi/Marathi UI translation (`i18next`), shelf-photo verification on accept, Tally XML purchase-record inference (`P(has)`), Leaflet lazy-load code splitting — all tracked as `[PROPOSED]` backlog items.

### Confirmed Defects & Drifts (Code-Verified)
1. **`HolderPage.tsx` `Needs confirm` stays amber after re-confirming imported rows:** `needsConfirmIds` checks `ageDays > 7 || s.source !== 'manual'`, while `POST /api/stock/:id/confirm` only updates `last_confirmed_at` and leaves `source` as `'csv'`/`'register_photo'`. **`[PROPOSED]` fix:** add a `human_confirmed INTEGER NOT NULL DEFAULT 0` column (or clear import warning once `last_confirmed_at` is explicitly re-confirmed).
2. **`RequestPage.tsx` `handleExpandWave` hardcodes Hingna origin:** Sends `{ lat: 21.1, lng: 78.99 }` instead of the requester's original search coordinates. **`[PROPOSED]` fix:** store `req_lat`/`req_lng` on `requests` at creation time.
3. **`ResultsPage.tsx` clickable `<article>`:** Uses `<article onClick>` to select a card for the map, which isn't keyboard-focusable. **`[PROPOSED]` fix:** add a semantic `<button>` ("Highlight on map") or make the header button focusable.
4. **`server/package.json` type mismatch:** Runtime `multer` is `^2.5.0` while `@types/multer` is `^1.4.12`. Works today, should align when upgrading types.
5. **`zod` security advisory (`GHSA-mrhx-c7xc-m3w5`):** `server/package.json` pins `^3.25.0`; fix is breaking `zod@4.6.7`. Do not force-upgrade without Zod v4 migration review.
6. **`README.md` drift:** Top `README.md` still states `19` Vitest tests (actually `24`) and omits v1/v2 features (`GP-XXXXX`, `PK-XXXX`, QR, expanding wave, SEZ warning, traffic-light fitment, paste import, unmet demand).
7. **Tiny comment inaccuracy in `server/src/seed/data.ts`:** Line 46 says `h10 ... is ~8.9 km away` (actual Haversine is `8.97 km`, rounds to `9.0 km`).
8. **Hardcoded `claude-3-5-haiku-latest` in `server/src/routes/search.ts`:** Verify Anthropic model ID before any live AI smoke test.

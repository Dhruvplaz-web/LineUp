# Architecture & End-to-End Data Flow

**Monorepo layout:** npm workspaces (`client/`, `server/`). In development, Vite (`:5173`) proxies `/api` to Express (`:3001`, configured in `client/vite.config.ts`). In production, Express (`server/src/index.ts`) serves both `/api/*` and the compiled SPA from `client/dist` via `express.static` plus catch-all `/{*splat}` with `{ root: clientDist, dotfiles: 'allow' }`.

---

## 1. High-Level System Diagram

```mermaid
flowchart LR
  subgraph Client["React 19 + Vite SPA (/client)"]
    Home["HomePage (/)<br/>Text / Web Speech / LINE DOWN / Estate"]
    Results["ResultsPage (/results)<br/>URL-first + AbortController + ResultsMap"]
    Req["RequestPage (/request/:id)<br/>3s poll + Gate-Pass QR + Expand"]
    Holder["HolderPage (/holder)<br/>Inbox + Add + CSV/Paste + Confirm"]
    Admin["AdminPage (/admin)<br/>6 KPIs + Slider + Risk + Reset"]
    Persona["PersonaContext<br/>X-Persona-Id header (localStorage)"]
  end

  subgraph Server["Express 5 API (/server)"]
    MW["X-Persona-Id Middleware<br/>(demo only)"]
    SearchSvc["searchService.ts<br/>DB join + freshness + SEZ"]
    Matcher["matcher/ (pure)<br/>normalize -> parseBearing -> findMatches -> rank"]
    Routes["routes/<br/>search | requests | stock | admin"]
    DB[("SQLite (WAL + FK)<br/>partrescue.db")]
  end

  Home -->|"URL params"| Results
  Persona -.->|"X-Persona-Id"| MW
  Results -->|"GET /api/search"| Routes
  Results -->|"POST /api/requests"| Routes
  Results -.->|"POST /api/explain (opt)"| Routes
  Req -->|"GET /api/requests/:id (3s)<br/>POST /api/requests/:id/expand"| Routes
  Holder -->|"GET/POST stock, confirm,<br/>CSV/paste upload & commit,<br/>POST respond"| Routes
  Admin -->|"GET impact, cluster-risk<br/>PUT downtime-cost, POST reset"| Routes
  MW --> Routes
  Routes --> SearchSvc
  SearchSvc --> Matcher
  SearchSvc --> DB
  Routes --> DB
```

---

## 2. Traced End-to-End Flows (Code-Verified)

### Flow A — Search Through Ranking (`GET /api/search`)
1. `HomePage.tsx` collects query (typed or Web Speech API `en-IN`/`hi-IN`/`mr-IN`), `LINE DOWN` toggle, and estate (`Hingna` default `(21.10, 78.99)` — no GPS required), then navigates to `/results?q=...&estate=...&lat=...&lng=...&urgency=...`.
2. `ResultsPage.tsx` reads state strictly from URL search params, calls `apiFetch('/api/search?...')` with an `AbortController` (cancelling stale fetches on rapid refine).
3. `server/src/routes/search.ts` validates `q`, `lat`, `lng`, `urgency` via `zod` (`searchQuerySchema`).
4. `server/src/lib/searchService.ts` (`runSearchQuery`) queries all `stock` joined with `holders` and left-joined with `parts` (fine at pilot scale; `[PROPOSED]` index/pushdown if catalog exceeds 5,000 rows).
5. `server/src/matcher/findMatches.ts`:
   - Calls `normalize(query)` and `parseBearing(query)` (handles Devanagari digits `०–९`, Indic terms, brand aliases, typos, and `SKF`/`FAG`/`NSK`/`NTN`/`Timken` seal suffixes).
   - **Strategy 1 (`bearing_exact`):** matches exact ISO dimensions (`boreMm`, `odMm`, `widthMm`). Identical seal + clearance → `exact` (`safe: true`). Same dimensions but differing seal/clearance/unspecified seal → `equivalent` (`swapSafety.safe = 'verify'` with concrete engineering checks including ISO 5753-1 `C3` warning). Nearby sizes or same-bore different series → `similar` (reference only, never ranked).
   - **Strategy 2 (`canonical_exact`):** exact non-bearing canonical code (e.g. `V-BELT-A42`, `PROX-M12-PNP`, `SOL-5-2-24V`), plus same-family `similar` items.
   - **Strategy 3 (`fuzzy`):** `fuzzyMatch` with `stripBrands: false` (token overlap + Levenshtein `<= 2`).
6. `server/src/matcher/rank.ts` scores `exact`, `equivalents`, and combined `rescueRanked` using `RANKING_CONFIG.weights[urgency]` (weights sum to `1.0`; `line_down` boosts `response` `0.15 → 0.20` and `eta` `0.15 → 0.25`, drops `trust` `0.20 → 0.10`). `qty > 0` **always** sorts ahead of `qty <= 0`.
7. `searchService.ts` masks every phone (`contactPhone: 'Hidden until accepted'`, `contactHidden: true`), derives `freshnessStatus` (`green`/`amber`/`red`), sets `sezWarning` when `holder.estate === 'MIHAN'` and requester is `> 4 km` outside MIHAN, and exposes `scoreBreakdown` + `rankingWeights`.
8. `ResultsPage.tsx` renders the 4-step escalation ladder, ranked cards with `GREEN`/`AMBER`/`RED` fitment dots, Swap-safety checks, collapsible **Score math** drawer, reference-only `RED` section, and `ResultsMap.tsx` (Leaflet + OpenStreetMap tiles) wrapped in `ErrorBoundary.tsx`.

### Flow B — Urgent Request & Atomic Holder Acceptance
1. Clicking **Send urgent request to top 3** calls `POST /api/requests` (`{ query, urgency, lat, lng }`).
2. `requests.ts` re-runs `runSearchQuery`, filters `qty > 0`, deduplicates by `holderId`, picks up to **`3` distinct holders** for `line_down` (`1` for `normal`), and inserts `requests` (`status='open'`) + `request_targets` (`status='pinged'`) inside a single synchronous SQLite transaction.
3. `RequestPage.tsx` polls `GET /api/requests/:id` every `3 s` and ticks the **minutes to first quote** timer every `1 s` until `firstQuoteAt` is set.
4. On `HolderPage.tsx`, the selected holder sees incoming pings (polled every `5 s`), selects dispatch terms (`loan_48h` / `direct_sale` / `mutual_swap`), adjusts optional ETA, and clicks **Accept & share phone** (`POST /api/requests/:id/respond`).
5. **Atomic first-accept-wins transaction (`requests.ts`):** checks `reqRow.status === 'open'` and `targetRow.status === 'pinged'`. Winning holder becomes `accepted` with final `eta_min`; all other `pinged` targets become `no_response`; `requests` records `accepted_holder_id`, `accepted_at`, `dispatch_terms`, `gate_pass_id` (`GP-XXXXX`), `pickup_code` (`PK-XXXX`), and `first_quote_at = COALESCE(first_quote_at, now)`. Any competing accept receives **`409 Conflict`**.
6. If all pinged holders `decline`, `remaining === 0` flips `requests.status = 'expired'`. On either `open` or `expired`, `POST /api/requests/:id/expand` atomically pings up to **5 more distinct unpinged holders** and reopens `status = 'open'`.
7. `formatRequestResponse` reveals `contact_phone` **only** where `req.status === 'accepted' && req.accepted_holder_id === t.holder_id && t.status === 'accepted'`. The engineer sees the revealed phone, printable **Gate-Pass modal** (`@media print`, pure-SVG QR via `react-qr-code`), `wa.me` WhatsApp link, and Copy button.

### Flow C — Stock Management & Messy CSV / Paste Import
- Single item (`POST /api/holders/:id/stock`): only `raw_name` required (`qty` defaults `1`, `unit` `'pcs'`, `condition` `'new'`, `surplus_only` `true`); deterministically mapped via `mapRawNameToPart()`.
- One-tap confirm (`POST /api/stock/:id/confirm`): updates `last_confirmed_at = now`.
- Messy CSV file (`multipart/form-data`, `multer` 2.x memory storage, `2 MB` max) OR pasted WhatsApp/Excel text (`{ csv }`) hits `POST /api/holders/:id/stock/upload` → **preview only** with fuzzy header detection (`rawname`/`itemdesc`/`qty`/`uom`/`cond`), per-row normalized code, confidence score, and warnings. Nothing writes to SQLite until `POST /api/holders/:id/stock/upload/commit` validates `part_id` against `parts` and inserts inside a transaction.

### Flow D — Admin Dashboard & Impact Metrics
- `GET /api/impact` aggregates live SQLite requests + targets against `settings.downtime_cost_per_hour` (default `150000`) and `BASELINE_EXTERNAL_HOURS = 6` to compute all 6 KPIs (`avgMinutesToFirstQuote`, `avgRequestToPartMin`, `hiddenStockHitRatePct`, `holderResponseRatePct`, `downtimeHoursSaved`, `idleStockUsedCount` + `estimatedValueSavedInr`).
- `PUT /api/settings/downtime-cost` persists slider changes (`10_000` to `2_000_000`).
- `GET /api/cluster-risk` computes `atRisk` (demanded parts with `<= 1` holder inside `10 km` of Hingna), `singleSourceWatchlist` (no demand yet, `<= 1` within `10 km`), and `unmetDemand` (`expired` or `matched_part_id IS NULL`).
- `POST /api/demo/reset` runs `seedDatabase(db, true)` in a single transaction.

---

## 3. Deployment Architecture
- **`Dockerfile`:** Multi-stage `node:22-bookworm-slim` (`build` installs deps including `python3 make g++` for `better-sqlite3` native fallback and runs `npm run build`; `runtime` copies `node_modules`, `server/dist`, `client/dist`, creates `/app/server/data`, exposes `3001`, runs `CMD ["npm", "start"]`).
- **`render.yaml`:** Single free-tier web service in `singapore`, Node `22.24.0`, `healthCheckPath: /api/health`, `DATABASE_PATH=./server/data/partrescue.db` (ephemeral filesystem on Render free tier — resets on redeploy/restart).
- **`.dockerignore`:** Let Member 4 verify before container build.

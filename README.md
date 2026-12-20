# PartRescue

A line-down spare parts rescue network for **MIDC Hingna, Nagpur**. When a factory line stops because one small part (bearing, belt, sensor, valve, or motor) is missing, PartRescue helps a maintenance engineer find who nearby holds it — or a safe equivalent — in under a minute, and ping the top 3 holders at once.

> **All seed data is fictional and labeled `Simulated data` in the UI.** Courier ETAs and rupee savings are simulated estimates.

---

## Stack

- **Monorepo**: `/client` and `/server` (npm workspaces)
- **Client**: React 19, Vite, TypeScript, React Router, Tailwind CSS v4, Leaflet (`react-leaflet` + OpenStreetMap tiles)
- **Server**: Node.js (22 LTS), Express 5, TypeScript, SQLite (`better-sqlite3`, auto-created & auto-seeded on first run), `zod`, `multer` 2.x, `papaparse`
- **Tests**: Vitest (`19` unit & integration tests for the deterministic matcher & ranking)
- **Deploy**: Single service — Express serves both `/api/*` and the built `client/dist` SPA.
- **Optional AI**: Off by default. If `ANTHROPIC_API_KEY` is set, an `Explain` button appears on search results. Part identity and ranking are **always** decided by deterministic rules.

---

## Quick Start

Requires **Node.js 22 LTS** (recommended for `better-sqlite3` prebuilt binaries).

```bash
npm install
npm test
npm run build
npm start
```

Open `http://localhost:3001`.

For local development with hot reload (Vite proxies `/api` to `http://localhost:3001`):

```bash
npm run dev
```

Open `http://localhost:5173`.

---

## Demo Walkthrough

1. **Swap-safety search (`/`)**: As **Engineer**, keep **LINE DOWN** ON, location **MIDC Hingna**, and search `6205 2rs bearing` (or click the chip).
   - Sees `Vidarbha Bearing & Mill Supply` (~3.0 km) ranked #1 with `6205-ZZ` and a **Swap-safety** card explaining why `2RS` vs `ZZ` must be verified (friction, heat, shaft RPM).
   - Sees `Laxmi Wire & Fasteners (Closed Unit)` (~9.0 km) holding an exact `6205-2RS`. No exact `6205-2RS` exists within 5 km.
   - All contact numbers are masked as `Hidden until accepted`.
2. **Urgent fan-out (`/results` → `/request/:id`)**: Click **Send urgent request to top 3**. Live status polls every 3 s with a **minutes to first quote** timer.
3. **First accept wins (`/holder`)**: Switch to **Holder** (or follow the link on `/request/:id`), enter an ETA, and click **Accept & share phone**.
   - First holder to accept wins; the other 2 targets become `no_response` (closed); `first_quote_at` is recorded; the winning holder's phone is revealed to the engineer.
4. **Messy CSV import (`/holder`)**: Click **Sample messy CSV**, upload the file, inspect the detected columns, canonical mappings, and per-row confidence scores, then click **Commit selected rows**.
5. **Impact & cluster risk (`/admin`)**: See updated **minutes to first quote**, **request-to-part time**, **hidden-stock hit rate**, **holder response rate**, **downtime hours saved**, and adjust the **₹/hour assumption** slider. Review **Cluster Risk** (demanded parts with `<= 1` holder within 10 km). Use **Reset demo data** to reseed.

---

## Architecture

```text
partrescue/
├── package.json              # Workspace root (dev, build, start, test)
├── Dockerfile                # Multi-stage single-service container build
├── render.yaml               # One-click Render deployment spec
├── .env.example
├── server/
│   └── src/
│       ├── index.ts          # Express app, X-Persona-Id header, SPA fallback
│       ├── db.ts             # SQLite schema + idempotent auto-seed
│       ├── seed/data.ts      # 18 fictional holders, 28 parts, 60 messy stock rows
│       ├── matcher/          # Pure deterministic functions + 19 Vitest tests
│       │   ├── bearingTable.ts
│       │   ├── normalize.ts
│       │   ├── fuzzy.ts
│       │   ├── findMatches.ts
│       │   └── rank.ts
│       ├── lib/searchService.ts
│       └── routes/
│           ├── search.ts     # GET /api/search, POST /api/explain (optional)
│           ├── requests.ts   # GET /api/holders, POST/GET /api/requests, respond
│           ├── stock.ts      # GET/POST stock, confirm, CSV upload preview/commit
│           └── admin.ts      # GET /api/impact, cluster-risk, settings, demo/reset
└── client/
    └── src/
        ├── App.tsx
        ├── context/PersonaContext.tsx
        ├── components/       # Layout, ResultsMap (Leaflet), ErrorBoundary
        └── pages/            # Home, Results, Request, Holder, Admin, About
```

---

## Constraint-to-Feature Map

| Constraint | Feature |
|---|---|
| Imperfect data | Deterministic `normalize` / `parseBearing`, typo map, brand aliases, mixed units, messy CSV preview-then-commit with confidence scores |
| Urgency | `LINE DOWN` weighting, top-3 distinct holder fan-out, live `minutes to first quote` timer, first-accept-wins transaction |
| Start small | Estate selector (default Hingna, no GPS required), 5–15 holder pilot plan before expanding |
| Trust & privacy | Surplus-only listings, phone numbers masked across search and non-winning targets, revealed only upon acceptance |
| Measurable impact | Impact dashboard with 6 core metrics, adjustable ₹/hour assumption slider, cluster-risk view |

---

## Environment Variables

See [.env.example](.env.example):

- `PORT` (default `3001`)
- `DATABASE_PATH` (default `./server/data/partrescue.db`)
- `ANTHROPIC_API_KEY` (optional — enables the `Explain` button on `/results`; off by default)

---

## Known Limitations

- **Demo persona header is NOT real authentication**: The server trusts the `X-Persona-Id` header (`engineer` | `holder` | `admin`) sent from `localStorage`. There is no login, password, OTP, or session verification.
- **All data is simulated**: The 18 holders, 60 stock rows, phone numbers, trust scores, and courier ETAs are fictional.
- **No external integrations**: No payments, escrow, courier dispatch API, or WhatsApp integration. Courier ETA is simulated from Haversine distance.
- **Optional AI**: Disabled unless `ANTHROPIC_API_KEY` is provided. Even when enabled, AI only explains deterministic matches and never decides identity or ranking.
- **Browser voice input**: Depends on Web Speech API support (`en-IN` / `hi-IN` / `mr-IN`); browsers without support fall back cleanly to typing.

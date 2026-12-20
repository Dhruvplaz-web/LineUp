# PartRescue

A line-down spare parts rescue network for **MIDC Hingna, Nagpur** (`Junction 2027` — Problem 2: *The Missing Spare Part*). When a factory line stops because a bearing, belt, sensor, valve, or motor fails, PartRescue helps a maintenance engineer find who nearby holds it — or a conditional equivalent — and ping the top 3 distinct holders at once.

> **All seed data is fictional and labeled `Simulated data` in the UI.** Courier ETAs, baselines, and rupee savings are estimates labeled **`Assumption`** or **`Estimated`**.

---

## Architecture (Single-Service Deploy)

```text
Browser (React 19 + Vite + Tailwind v4 + Leaflet + react-qr-code)
  ├── /                HomePage (text / Web Speech en-IN, hi-IN, mr-IN / LINE DOWN / estate)
  ├── /results         ResultsPage (URL-first, AbortController, G/A/R fitment, Score math, Map)
  ├── /request/:id     RequestPage (3s polling, timer, expand +5 wave, Gate-Pass QR, wa.me)
  ├── /holder          HolderPage (inbox, dispatch terms, add item, CSV/paste preview, confirm)
  ├── /admin           AdminPage (6 KPIs, median+mean, SVG charts, assumptions, cluster risk)
  └── /about           AboutPage (5 constraints + pilot plan)
            │   X-Persona-Id (demo only: engineer | holder | admin)
            ▼
Express 5 Server (Node.js 22 LTS + TypeScript + zod + multer 2.x + papaparse)
  ├── /api/health, /api/search, /api/explain (optional, OFF by default)
  ├── /api/holders, /api/requests, /api/requests/:id/respond, /api/requests/:id/expand
  ├── /api/holders/:id/stock, /api/stock/:id/confirm, /stock/upload & /commit
  ├── /api/impact, /api/settings/downtime-cost, /api/settings/baseline-hours, /api/cluster-risk, /api/demo/reset
  └── SPA fallback (/* -> client/dist/index.html, dotfiles: 'allow')
            ▼
SQLite (better-sqlite3 · WAL mode · foreign_keys=ON · busy_timeout=5000)
```

---

## Quick Start (Requires Node.js 22 LTS)

```powershell
# If system Node differs, switch to 22 LTS first:
fnm use 22

npm install
npm test        # 110 passing tests across 7 Vitest suites
npm run build   # tsc (server) + tsc -b && vite build (client)
npm start       # http://localhost:3001
```

For hot-reload development (Vite `:5173` proxies `/api` to `:3001`):

```powershell
npm run dev
```

Demo walkthrough & recovery steps: see [docs/demo.md](./docs/demo.md).  
Metric definitions & zero-denominator rules: see [docs/METRICS.md](./docs/METRICS.md).

---

## Five Problem Constraints → Features & Files

| Constraint | Feature | Primary Files |
|---|---|---|
| **Imperfect data** | Deterministic `normalize`/`parseBearing` (`SKF`/`FAG`/`NSK`/`NTN`/`Timken` suffixes, Devanagari digits, Indic terms, typos), messy CSV upload **and** WhatsApp/Excel paste-text preview-then-commit | `server/src/matcher/*`, `server/src/routes/stock.ts`, `client/src/pages/HolderPage.tsx` |
| **Urgency** | `LINE DOWN` weighting, top-3 distinct fan-out, two-tier expand (`+5`), atomic first-accept-wins (`409` on race), live `minutes to first quote` timer, `GP-XXXXX` Gate-Pass + `PK-XXXX` QR | `server/src/matcher/rank.ts`, `server/src/routes/requests.ts`, `client/src/pages/RequestPage.tsx` |
| **Start small** | Estate selector (default Hingna, no GPS required), `MIHAN` SEZ gate-exit warning, 5–15 holder pilot plan | `client/src/pages/HomePage.tsx`, `server/src/lib/searchService.ts`, `client/src/pages/AboutPage.tsx` |
| **Trust & privacy** | Surplus-only listings, phone masked on `/api/search` & non-winning targets (revealed only on accept), freshness badges (`G/A/R`), `Score math` drawer, `Needs confirm` nudge | `server/src/routes/requests.ts`, `client/src/pages/ResultsPage.tsx`, `client/src/pages/HolderPage.tsx` |
| **Measurable impact** | 6 KPIs (mean + median first quote, auto-closed excluded from response rate, `null` → `"No data yet"`), 2 accessible SVG charts, adjustable `₹/hr` & baseline-hours sliders, cluster risk + unmet demand | `server/src/routes/admin.ts`, `client/src/pages/AdminPage.tsx`, `docs/METRICS.md` |

---

## Environment Variables

See [.env.example](./.env.example):
- `PORT` (default `3001`)
- `DATABASE_PATH` (default `./server/data/partrescue.db`)
- `ANTHROPIC_API_KEY` *(optional — enables `Explain` on `/results`; OFF by default; AI never decides identity or ranking)*

---

## Deployment Notes & Honest Risks

- **Free-tier ephemeral filesystem (Render):** SQLite data resets on redeploy/restart. Auto-seeding restores the demo cleanly, **but live user data requires a persistent disk (paid plan) or managed DB**.
- **Cold starts:** Free Render web services spin down after 15 min idle (~60 s wake-up). Pre-warm `/api/health` before any live demo.
- **SQLite WAL single-writer:** Ideal for a single-estate pilot on local disk; **do not** run on NFS/SMB or multi-instance horizontal scaling. For backups, use SQLite Online Backup API or `VACUUM INTO`, never raw `cp` on a live WAL DB.
- **Docker:** `Dockerfile` uses multi-stage `node:22-bookworm-slim` running as non-root `USER node` (`chown -R node:node /app/server/data`), and `.dockerignore` excludes `.env`, `*.db*`, `node_modules`, and `dist`. *Status:* **verified locally** (`docker build -t partrescue:local .`, image `604 MB`, fresh cold start `~1.7 s`, all API/SPA routes HTTP `200`, `POST /api/demo/reset` OK as `node`).

---

## Known Limitations

- **Demo auth only:** `X-Persona-Id` (`engineer` | `holder` | `admin`) stored in `localStorage` is **NOT** real authentication or access control.
- **Simulated data & estimates:** All 18 holders, 60 stock rows, phone numbers, courier ETAs, and savings are fictional/simulated estimates.
- **No external integrations:** No payments, escrow, courier dispatch API, or WhatsApp Cloud API (`wa.me` opens a pre-filled draft message).
- **Dependency notes:** `npm audit` flags 1 high prod advisory (`zod <4.6.6`, `GHSA-mrhx-c7xc-m3w5`; breaking fix `zod@4.6.7`, not forced) and 3 dev advisories. `server/package.json` pairs `multer@^2.5.0` with `@types/multer@^1.4.12`.
- **Bundle note:** Main client chunk is `~557 kB` minified (`~166 kB` gzipped) due to Leaflet + `react-qr-code`.
- **Browser voice:** Depends on Web Speech API (`en-IN`/`hi-IN`/`mr-IN`); falls back cleanly to typing.

## Licence & Attribution

Third-party dependency licences and research attribution are recorded in [research/LICENCE_LEDGER.md](./research/LICENCE_LEDGER.md) and [research/THIRD_PARTY_NOTICES.md](./research/THIRD_PARTY_NOTICES.md). Zero code was copied from unlicensed or AGPL repositories.

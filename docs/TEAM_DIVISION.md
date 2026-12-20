# Team Division & Single-Owner File Matrix

**Team size:** 4 developers  
**Core rule:** **Exactly ONE owner per shared file.** Non-owners must never edit another owner's file directly on a feature branch without filing a short request (PR comment, issue, or entry in `docs/REQUESTS_TO_DISTRIBUTION.md`) and getting the owner's review/edit.

---

## 1. Role Definitions

| Member | Role | Owns |
|---|---|---|
| **Member 1** | **Engineer Interface** | `HomePage`, `ResultsPage`, `ResultsMap`, `RequestPage`, `ErrorBoundary`, `index.css` print/layout polish |
| **Member 2** | **Search Engine & Matcher** | Pure matcher (`server/src/matcher/*`), `searchService.ts`, `routes/search.ts`, `seed/data.ts` part catalog & scenarios |
| **Member 3** | **Holder Workflow & Requests** | `HolderPage`, `routes/stock.ts`, `routes/requests.ts`, `db.ts` migrations/schema, `requests.test.ts` |
| **Member 4** | **Integration, Admin & Deploy** | `AdminPage`, `AboutPage`, `routes/admin.ts`, `Layout`, `App`, `PersonaContext`, `index.ts`, `client/src/types.ts`, `server/src/types.ts`, `package*.json`, `Dockerfile`, `render.yaml`, `README.md`, `manifest.webmanifest`, docs/release |

---

## 2. Single-Owner Shared-File Table (Conflict Hotspots)

| Shared File | Single Owner | Who Else Depends On It | Change-Request Protocol |
|---|---|---|---|
| `client/src/types.ts` | **Member 4** | M1, M2, M3 | Open a tiny `[contract]` PR or comment with exact TS fields before editing; M4 merges contracts first. |
| `server/src/types.ts` | **Member 4** | M2, M3 | Same as above — shared union types (`Estate`, `Urgency`, `HolderType`, `StockSource`, etc.). |
| `server/src/db.ts` | **Member 3** | M2 (seed), M4 (admin/reset) | Any schema/column change goes through M3 as an idempotent `PRAGMA table_info` + `ALTER TABLE` migration. |
| `server/src/index.ts` | **Member 4** | M2, M3 | Request route mounts or middleware changes from M4. |
| `server/src/lib/searchService.ts` | **Member 2** | M1 (UI fields), M3 (`POST /api/requests` + `expand`) | Contract change requires M2 edit + notifying M1 & M3 before changing field names. |
| `server/src/seed/data.ts` | **Member 2** | M1 (demo scenario), M3 (inbox/stock), M4 (admin metrics) | Never break the Hingna `6205-2RS` demo invariant (`0` exact `<=5 km`, `h-01` `ZZ` `~2.97 km`, `h-10` exact `~8.97 km`). |
| `client/src/App.tsx` & `Layout.tsx` | **Member 4** | M1, M3 | New routes or nav links requested from M4. |
| `client/src/index.css` | **Member 1** | M3, M4 | Shared Tailwind tokens (`@theme`) and `@media print` Gate-Pass rules; M1 coordinates any token updates. |
| `package.json`, `package-lock.json`, `client/package.json`, `server/package.json` | **Member 4** | All | **No member installs npm packages unilaterally.** Request approval from M4 (licence + size + audit check). |
| `Dockerfile`, `render.yaml`, `.dockerignore`, `.env.example` | **Member 4** | All | Distribution-only files; request via `docs/REQUESTS_TO_DISTRIBUTION.md`. |
| `client/public/manifest.webmanifest` & `icon.svg` | **Member 4** | M1 | Branding/PWA metadata owned by M4. |
| `README.md` | **Member 4** | All | Update only after feature merges stabilize. |

---

## 3. Most Likely Merge Conflicts & How to Prevent Them
1. **`client/src/types.ts` + `package-lock.json`:** Highest conflict risk. Solution: lock API/type contracts first (`Phase A` by M4) and keep `npm install` restricted to M4.
2. **`server/src/routes/requests.ts` ↔ `client/src/pages/RequestPage.tsx`:** M3 owns the API; M1 owns the page. Freeze field names (`dispatchTerms`, `gatePassId`, `pickupCode`, `addedCount`) before coding in parallel.
3. **`server/src/db.ts` migrations:** Never edit `CREATE TABLE` without adding the matching `ALTER TABLE` guard for existing DB volumes.
4. **`server/src/seed/data.ts`:** Editing holder coordinates or stock rows can break `matcher.test.ts` and `requests.test.ts`. Always run `npm test` after any seed tweak.

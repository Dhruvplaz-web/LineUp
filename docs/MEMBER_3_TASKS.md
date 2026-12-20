# Member 3 Tasks — Holder Workflow, Stock & Request Transactions

**Role:** Holder Workspace, Stock CRUD, Messy CSV/Paste Import, Request Fan-Out, Atomic Accept, SQLite Schema & Migrations  
**Branch prefix:** `feat/m3-*` / `fix/m3-*`

## Owned Files (Single Owner)
- `client/src/pages/HolderPage.tsx`
- `server/src/routes/stock.ts`
- `server/src/routes/requests.ts`
- `server/src/db.ts`
- `server/src/routes/requests.test.ts`

## Do NOT Edit Directly (Request Owner)
- `client/src/types.ts` (owner: M4) · `server/src/types.ts` (owner: M4) · `client/src/pages/RequestPage.tsx` (owner: M1) · `server/src/lib/searchService.ts` (owner: M2) · `package*.json` (owner: M4)

---

## Ordered Tasks (All `[PROPOSED]`, On Top of Verified Baseline)

1. **Fix `Needs confirm` staying amber on re-confirmed CSV/photo rows (`fix/m3-human-confirmed`)** — *Parallel DB+API; coordinate `client/src/types.ts` update with M4*
   - In `server/src/db.ts`: add idempotent `ALTER TABLE` migration for `stock.human_confirmed INTEGER NOT NULL DEFAULT 0` (backfill existing `manual` rows as `1` or check `source = 'manual'`).
   - In `server/src/routes/stock.ts`: set `human_confirmed = 1` inside `POST /api/stock/:id/confirm` (preserving provenance `source` as `'csv'`/`'register_photo'`). Return `humanConfirmed: boolean`.
   - In `client/src/pages/HolderPage.tsx`: update `needsConfirmIds` to treat `humanConfirmed` rows confirmed within `<= 7` days as `GREEN` (no longer stuck amber).
   - **Acceptance criteria:** Re-confirming a CSV row clears it from `Needs confirm` while keeping `source: csv` visible; existing DB files migrate without data loss.
   - **Verify:** Add test in `requests.test.ts` or new `stock.test.ts` (confirm CSV import → confirm → `humanConfirmed === true`).

2. **Persist `req_lat`/`req_lng` on `requests` + DB uniqueness guard (`fix/m3-expand-origin-uniq`)** — *Parallel; notify M1 once merged*
   - Add `req_lat REAL` and `req_lng REAL` columns to `requests` (idempotent `ALTER TABLE`).
   - Store requester coordinates in `POST /api/requests`; use stored coordinates as default inside `POST /api/requests/:id/expand` when body omits `lat`/`lng`.
   - Add `CREATE UNIQUE INDEX IF NOT EXISTS idx_targets_req_holder ON request_targets(request_id, holder_id)` to prevent duplicate holder pings at the DB layer.
   - **Acceptance criteria:** Expanding a request originally created from `Butibori` finds nearest unpinged holders around `Butibori` even without passing coordinates on `/expand`.
   - **Verify:** Integration test in `requests.test.ts`.

3. **Add stock/CSV preview & commit integration tests (`test/m3-stock-csv`)** — *Parallel, no deps*
   - Cover: `POST /api/holders/:id/stock` (only `raw_name` required, `qty` defaults `1`), `POST /api/holders/:id/stock/upload` (messy header detection, preview does NOT write DB), `POST /api/holders/:id/stock/upload/commit` (transaction inserts valid rows, rejects invalid/empty payloads with `400`), and `POST /api/stock/:id/confirm`.
   - **Acceptance criteria:** `npm test` covers search, request lifecycle, expand wave, privacy masking, AND stock/CSV routes.

4. **Confirm privacy invariants on `GET /api/requests` (`?holderId=`)** — *Verify during review*
   - Ensure `GET /api/requests?holderId=...` never returns other holders' `contact_phone` or `request_targets`.

5. **Post-demo backlog (Wave 3):** Optional compressed shelf-photo attachment on accept (`multer` memory/disk + validation).

## Tests to Run Before Every PR
```powershell
fnm env --shell power-shell | Out-String | Invoke-Expression; fnm use 22
npm test
npm run build
```

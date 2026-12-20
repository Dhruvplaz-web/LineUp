# Member 1 Tasks — Engineer Interface

**Role:** Engineer Interface (search entry, results, map, live request tracking, Gate-Pass print UX, mobile a11y)  
**Branch prefix:** `feat/m1-*` / `fix/m1-*`

## Owned Files (Single Owner)
- `client/src/pages/HomePage.tsx`
- `client/src/pages/ResultsPage.tsx`
- `client/src/pages/RequestPage.tsx`
- `client/src/components/ResultsMap.tsx`
- `client/src/components/ErrorBoundary.tsx`
- `client/src/index.css` (Tailwind `@theme` tokens & `@media print` Gate-Pass styles)

## Do NOT Edit Directly (Request Owner)
- `client/src/types.ts` (owner: M4) · `server/src/routes/requests.ts` (owner: M3) · `server/src/lib/searchService.ts` (owner: M2) · `package*.json` (owner: M4)

---

## Ordered Tasks (All `[PROPOSED]`, On Top of Verified Baseline)

1. **Keyboard a11y fix on `ResultsPage.tsx` (`fix/m1-card-a11y`)** — *Parallel, no deps*
   - Replace non-focusable `<article onClick={() => setSelectedStockId(...)}>` with a semantic `<button type="button">` ("Show on map" / clickable card title button) while keeping `Score ... · math` and `Explain` buttons working cleanly without bubbling bugs.
   - **Acceptance criteria:** Tab + Enter highlights the pin on `ResultsMap`; no interactive `<article>` click trap; zero regressions in touch target height (`>= 44 px`).
   - **Verify:** `npm run build` + keyboard Tab/Enter walkthrough in Chrome.

2. **Lazy-load `ResultsMap.tsx` (`feat/m1-lazy-map`)** — *Parallel, no deps*
   - Use `React.lazy` + `<Suspense>` (with a layout-preserving pulsing skeleton fallback inside existing `ErrorBoundary`) so Leaflet splits into its own chunk and the main client JS bundle drops below Vite's `500 kB` warning.
   - **Acceptance criteria:** Vite build succeeds with no `> 500 kB` warning on `index-*.js`; map renders identically once `/results` loads.
   - **Verify:** `npm run build` (inspect chunk sizes).

3. **Live Visual Browser UAT (`docs/m1-browser-uat`)** — *Parallel, no deps*
   - Run the full 90-second Hingna demo in real Chrome at **`1440×900`** and **`375×812`**:
     - Home (`/`): `Simulated data`, `LINE DOWN` ON, `MIDC Hingna`, Web Speech mic fallback message when blocked/unsupported.
     - Results (`/results`): Escalation ladder, `h-01` `6205-ZZ` AMBER + Swap-safety card + Score math drawer, `h-10` `6205-2RS` GREEN, `Not compatible` RED section, OpenStreetMap tile loading.
     - Request (`/request/:id`): 3-holder fan-out, timer, post-accept phone reveal, `GP-XXXXX` + `PK-XXXX` + SVG QR, `window.print()` preview shows **only** `.gate-pass-sheet`, `Escape` closes modal.
     - Confirm zero console errors and `document.documentElement.scrollWidth <= 375` on mobile.
   - **Acceptance criteria:** Record pass/fail + screenshots in PR notes; file bugs against respective owners for any defects found.

4. **Drop hardcoded expand origin in `RequestPage.tsx` (`fix/m1-expand-origin`)** — *Blocked by **M3** (`requests.req_lat`/`req_lng`)*
   - Remove hardcoded `{ lat: 21.1, lng: 78.99 }` in `handleExpandWave()` once M3 persists original requester coordinates on the server.
   - **Acceptance criteria:** Searching from `Butibori` and clicking **Ping next 5 holders** expands relative to `Butibori`, not `Hingna`.
   - **Verify:** `npm run build` + manual test from `Butibori` estate.

5. **Post-demo backlog (Wave 3):** Hindi/Marathi UI labels (`i18next`, requires M4 dep approval), map clustering (`leaflet.markercluster` only if holders `> 50`).

## Tests to Run Before Every PR
```powershell
fnm env --shell power-shell | Out-String | Invoke-Expression; fnm use 22
npm test
npm run build
```

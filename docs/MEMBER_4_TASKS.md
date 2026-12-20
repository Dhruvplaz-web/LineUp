# Member 4 Tasks — Integration, Admin, Shared Contracts & Deploy

**Role:** Release Lead, Admin Dashboard, Shared Types, App Shell, Dependencies, Docker/Render Deploy, Documentation  
**Branch prefix:** `chore/m4-*` / `feat/m4-*` / `docs/m4-*`

## Owned Files (Single Owner)
- `client/src/pages/AdminPage.tsx`, `client/src/pages/AboutPage.tsx`
- `client/src/components/Layout.tsx`, `client/src/App.tsx`, `client/src/context/PersonaContext.tsx`
- `client/src/types.ts`, `server/src/types.ts`
- `server/src/routes/admin.ts`, `server/src/index.ts`
- `package.json`, `package-lock.json`, `client/package.json`, `server/package.json`
- `Dockerfile`, `render.yaml`, `.dockerignore`, `.env.example`
- `client/public/manifest.webmanifest`, `client/public/icon.svg`, `README.md`, `research/*`

---

## Ordered Tasks (All `[PROPOSED]`, On Top of Verified Baseline)

1. **Merge baseline branches to `main` (`Priority 0`)**
   - Review & merge `solo/research-v2-upgrades` (includes `research-upgrades`) → `main`, then `docs/team-setup` → `main`.
   - **Acceptance criteria:** `main` is green (`npm test` `24/24`, `npm run build` exits `0`). All 4 members branch fresh from `main`.

2. **Docker build & cold-start smoke test (`chore/m4-docker-verify`)** — *Parallel*
   - Run `docker build -t partrescue .` and start with a fresh DB volume, then verify `/api/health`, `/manifest.webmanifest`, `/icon.svg`, `/results`, `/holder`, `/admin`, `/about` all return HTTP `200`, and verify cold-start migration against a pre-v2 DB file.
   - **Acceptance criteria:** Container builds cleanly on `node:22-bookworm-slim` and passes SPA fallback check (`dotfiles: 'allow'`).

3. **Dependency & type hygiene (`chore/m4-deps-audit`)** — *Parallel*
   - Review `server/package.json` mismatch (`multer@^2.5.0` vs `@types/multer@^1.4.12`).
   - Triage `npm audit`: prod advisory `zod <4.6.6` (`GHSA-mrhx-c7xc-m3w5`, breaking fix `zod@4.6.7`) + 3 dev advisories. Decide explicitly whether to migrate to Zod v4 now (separate tested PR) or defer post-demo — **never run blind `npm audit fix --force`**.
   - **Acceptance criteria:** Document decision in PR / `research/LICENCE_LEDGER.md`.

4. **Update shared `client/src/types.ts` for M3 Wave 1 PRs (`feat/m4-type-contracts`)** — *Dependency for **M3***
   - Add `humanConfirmed?: boolean` on `StockItem` when M3 lands `stock.human_confirmed` migration.

5. **Update `README.md` top section (`docs/m4-readme-sync`)** — *After Wave 1 merges*
   - Update test count (`19` → current Vitest count), list v1/v2 features (`FAG`/`NSK`/`NTN`/`Timken`, Devanagari/Indic, traffic-light fitment, SEZ warning, expanding wave, `GP-XXXXX` Gate-Pass + `PK-XXXX` QR, `wa.me`, paste import, `Needs confirm`, unmet demand), and mention `fnm use 22`.
   - **Acceptance criteria:** README matches live code & exact test count.

6. **Final staging smoke check (`M4` + `M1`)** — *After Wave 1 + Wave 2*
   - Run full 90-second demo path on the deployed Render / Docker container, verify `Simulated data` / `Assumption` labels on every screen, and check `/api/demo/reset` cleanly restores 18 holders / 28 parts / 60 stock rows / 0 requests.

## Tests to Run Before Every PR
```powershell
fnm env --shell power-shell | Out-String | Invoke-Expression; fnm use 22
npm test
npm run build
```

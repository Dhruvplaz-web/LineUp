# Git Workflow, Reviews & Merge Order

**Repository:** `https://github.com/Dhruvplaz-web/LineUp`  
**Protected mindset:** Never force-push (`git push --force`), never commit `.db` / `.env` / secrets, never run `npm audit fix --force`.

---

## 1. Branching Strategy
- **`main`:** Always green (`npm test` + `npm run build` pass). Deploy target for Render / Docker.
- **`docs/team-setup`:** Current documentation-only review branch (branched from `solo/research-v2-upgrades` @ `c76f14d`).
- **Feature branches (one task per branch/PR, prefixed by role):**
  - Member 1: `feat/m1-<short-slug>` or `fix/m1-<short-slug>`
  - Member 2: `feat/m2-<short-slug>` or `test/m2-<short-slug>`
  - Member 3: `feat/m3-<short-slug>` or `fix/m3-<short-slug>`
  - Member 4: `chore/m4-<short-slug>` or `feat/m4-<short-slug>`

Use **Conventional Commits** (`feat(scope): ...`, `fix(scope): ...`, `test(scope): ...`, `docs(scope): ...`, `a11y(scope): ...`). One logical change per commit.

---

## 2. Daily Sync & Rebase Cadence
```powershell
fnm env --shell power-shell | Out-String | Invoke-Expression; fnm use 22
git fetch origin
git rebase origin/main
npm test
npm run build
```
Always rebase (never merge `main` back into tiny feature branches) before opening or updating a PR.

---

## 3. Required PR Review Checklist
Before approving any PR, the reviewer checks:
- [ ] Only files owned by this member were edited (shared files approved by their single owner per `TEAM_DIVISION.md`).
- [ ] No new npm dependencies without Member 4 sign-off + entry in `research/LICENCE_LEDGER.md` & `research/THIRD_PARTY_NOTICES.md`.
- [ ] Hard rules intact: deterministic matching/ranking, phone numbers masked pre-accept, `Simulated data` / `Assumption` labels preserved, AI optional & off by default, `X-Persona-Id` demo-only.
- [ ] Node `22.x` used; `npm test` and `npm run build` output pasted in PR description.
- [ ] At least **1 approving review** (Member 4 reviews any contract/deploy/dependency PR; Member 2 reviews any matcher/seed PR; Member 3 reviews any DB migration PR).

---

## 4. Merge Order
1. **First:** `solo/research-v2-upgrades` (includes `research-upgrades`) → `main` (owner: M4).
2. **Second:** `docs/team-setup` → `main` (owner: M4).
3. **Contract-first rule for Wave 1+:**
   1. Any `types.ts` / `db.ts` schema PR merges **first** (M4 / M3).
   2. Backend route/matcher PRs merge **second** (M2 / M3).
   3. Frontend page PRs merge **third** (M1 / M3 / M4).
   4. `README.md` + release/Docker verification PR merges **last** (M4).

---

## 5. Rollback Plan
- Prefer `git revert <sha>` on `main` (never rewrite history).
- If a DB migration fails on a local dev DB, delete `server/data/partrescue.db*` and restart `npm start` to recreate + reseed cleanly (note: Render free-tier disk is ephemeral).

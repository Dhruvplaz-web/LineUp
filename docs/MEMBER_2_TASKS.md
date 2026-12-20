# Member 2 Tasks — Search Engine & Deterministic Matcher

**Role:** Search Engine, Normalization, Equivalence/Swap-Safety, Ranking, Seed Data, Optional AI Explain  
**Branch prefix:** `feat/m2-*` / `test/m2-*`

## Owned Files (Single Owner)
- `server/src/matcher/bearingTable.ts`
- `server/src/matcher/normalize.ts`
- `server/src/matcher/fuzzy.ts`
- `server/src/matcher/findMatches.ts`
- `server/src/matcher/rank.ts`
- `server/src/matcher/index.ts`
- `server/src/matcher/matcher.test.ts`
- `server/src/lib/searchService.ts`
- `server/src/routes/search.ts`
- `server/src/seed/data.ts`

## Do NOT Edit Directly (Request Owner)
- `server/src/db.ts` (owner: M3) · `client/src/types.ts` (owner: M4) · `server/src/types.ts` (owner: M4) · `package*.json` (owner: M4)

---

## Ordered Tasks (All `[PROPOSED]`, On Top of Verified Baseline)

1. **Expand deterministic matcher edge-case tests (`test/m2-matcher-edges`)** — *Parallel, no deps*
   - Add Vitest coverage in `server/src/matcher/matcher.test.ts` for:
     - Ambiguous `6205-2RS` vs `6205-2RS-C3` and `6205-ZZ-C3` (ensure ISO 5753-1 seizure text triggers).
     - `FAG`/`NSK`/`NTN`/`Timken` suffixes combined with `C3` (e.g. `NSK 6205DDU C3`, `FAG 6205-2ZR-C3`).
     - Devanagari & Hinglish mixed inputs (`6205 बेयरिंग`, `6204 पटटा` typos, `solenoid vlv 5/2 24vdc`).
     - `MIHAN` SEZ flag: `sezWarning === true` from Hingna, `false` when requester searches from inside `MIHAN`.
     - Zero-qty stock strictly sorts last under both `normal` and `line_down`.
   - **Acceptance criteria:** All new + existing tests pass (`> 26` tests in `matcher.test.ts` + `requests.test.ts`).

2. **Fix seed doc comment accuracy (`fix/m2-seed-comment`)** — *Parallel, no deps*
   - Line 46 of `server/src/seed/data.ts` reads `h10 ... is ~8.9 km away`; actual Haversine from `(21.10, 78.99)` is `8.97 km` (`~9.0 km`). Update comment only (do **not** change coordinates — locked by `matcher.test.ts` and `requests.test.ts`).
   - **Acceptance criteria:** Comment matches `8.97 km`; all seed integration tests pass.

3. **Verify optional `POST /api/explain` model ID & error handling (`fix/m2-explain-check`)** — *Parallel, no deps*
   - Check `claude-3-5-haiku-latest` in `server/src/routes/search.ts` against current Anthropic model availability; verify `503` when `ANTHROPIC_API_KEY` is unset, `400` on bad body, `502` on upstream failure. Keep AI strictly *explanation-only* (never changes identity/ranking).
   - **Acceptance criteria:** Never commit an API key; document live test result (or confirm `503` only) in PR notes.

4. **Review `searchService.ts` contract stability for M1/M3** — *Coordinate before changing field names*
   - Confirm `freshnessStatus`, `scoreBreakdown`, `rankingWeights`, and `sezWarning` stay backwards-compatible; notify M4 before adding any new API fields.

5. **Post-demo backlog (Wave 3):** Tally XML / GST invoice purchase-record probability (`P(has)`), SQLite `FTS5` / `MiniSearch` if catalog `> 5,000` rows.

## Tests to Run Before Every PR
```powershell
fnm env --shell power-shell | Out-String | Invoke-Expression; fnm use 22
npm test
npm run build
```

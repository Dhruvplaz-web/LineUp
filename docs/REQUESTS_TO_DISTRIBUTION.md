# Requests to Distribution Teammate

Items intentionally NOT edited on `solo/research-v2-upgrades` so we respect ownership boundaries (`Dockerfile`, CI workflows, deployment config, `manifest.webmanifest` branding strings, and `README.md` top section):

1. **`Dockerfile` / Container smoke test:** Please run a fresh `docker build` and verify that `/api/health`, `/manifest.webmanifest`, `/icon.svg`, and the SQLite idempotent `ALTER TABLE` migration (`dispatch_terms`, `gate_pass_id`, `pickup_code`) succeed on cold start with an existing DB volume.
2. **`README.md` top section & demo walkthrough:** Update the top summary/demo walkthrough once `research-upgrades` + `solo/research-v2-upgrades` merge into `main` to mention:
   - Cross-brand bearing suffixes (`FAG`, `NSK`, `NTN`, `Timken`), Devanagari digits, Indic terms
   - Schaeffler-style `GREEN / AMBER / RED` fitment & freshness traffic lights + Score math drawer
   - `MIHAN` SEZ gate-exit warning & 4-step escalation ladder
   - Two-tier expanding wave (`top 3 → next 5`)
   - Dispatch terms, `GP-XXXXX` printable Gate-Pass + `PK-XXXX` pickup QR, `wa.me` handoff
   - Messy WhatsApp/Excel paste-text import + Holder confirmation nudge filter
   - Admin unmet-demand dealer stocking signal
   - Test count updated from `19` to the current Vitest count.
3. **`npm audit` triage before production:** Review the 4 reported npm audit advisories (1 moderate, 1 high, 2 critical) manually — do **not** run blind `npm audit fix --force`.
4. **Code-splitting note:** Vite warns main JS bundle is `>500 kB` (due to Leaflet). Consider lazy-loading `ResultsMap` in a follow-up bundle polish PR.
5. **Merge order:** `solo/research-v2-upgrades` is branched off `research-upgrades` (which itself is branched off `main` at `46933e0`). Merge `research-upgrades` first, or squash/merge `solo/research-v2-upgrades` straight into `main` after review.

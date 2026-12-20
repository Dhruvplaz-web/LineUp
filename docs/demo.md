# PartRescue — 2-Minute Demo Script & Recovery Guide

## Pre-Demo Checklist
1. Switch to Node 22 LTS: `fnm use 22`.
2. Build & start (or warm the live Render URL **2 minutes early** — free tier cold-starts take ~60 s after 15 min idle!):
   ```powershell
   npm run build
   npm start   # http://localhost:3001
   ```
3. Open in a **private/incognito window** (avoids stale `localStorage` persona/holder state).
4. Visit **`/admin` → Reset demo data → Confirm reset** (restores `18` holders, `28` parts, `60` stock rows, `0` requests in `< 2 s`).
5. Confirm the **Downtime cost / hr** slider sits at `₹1,50,000` (`Assumption`) and **Baseline search time** sits at `6 hr` (`Assumption`).

---

## 2-Minute Walkthrough

| Step | Action / Exact Input | Expected Result |
|---|---|---|
| **1. Search (`0:00–0:25`)** | As **Engineer** on `/`, keep **LINE DOWN** ON and **MIDC Hingna** selected. Click chip **`6205 2rs bearing`** (or type `६२०५ 2rs बेयरिंग`). | Redirects to `/results`. Normalized badge shows `6205-2RS`. Escalation ladder shows **1. Exact ≤ 5 km: None found**, **2. Equivalent: options**, **3. Outer / Closed unit: options**. `Vidarbha Bearing & Mill Supply` (`~3.0 km`) ranks #1 with **`6205-ZZ` (`AMBER` Verify before swapping)** + Swap-safety card (`2RS` vs `ZZ`). `Laxmi Wire & Fasteners (Closed Unit)` (`~9.0 km`) holds exact **`6205-2RS` (`GREEN` Exact · Drop-in)**. Reference-only sizes show **`RED` Not compatible**. All phones read **`Hidden until accepted`**. |
| **2. Score Math (`0:25–0:35`)** | Click **`Score ... · math`** on card #1. | Shows exact deterministic breakdown (`distance`, `availability`, `trust`, `response`, `eta`) & `LINE DOWN` weights — proves AI never decides rank. |
| **3. Fan-Out (`0:35–0:55`)** | Click **Send urgent request to top 3**. | Navigates to `/request/:id`. Live **minutes to first quote** timer ticks every 1 s; **3 distinct holders** show `Pinged · waiting` with masked phones. |
| **4. Holder Accept (`0:55–1:25`)** | Click **Open Holder inbox →** (switch role dropdown to **Holder** if needed). Verify `Needs confirm` nudge banner. Pick **Dispatch terms: `Emergency loan · 48-hr replacement`**, click **Accept & share phone**. | Status flips to `accepted`. Winning holder's phone is revealed; the other 2 targets automatically close as `Closed (another holder accepted)`. A `GP-XXXXX` Gate-Pass ID and `PK-XXXX` pickup code appear. |
| **5. Gate-Pass QR (`1:25–1:40`)** | Click **View engineer status →** then **Print Gate-Pass**. | Clean A4 clearance modal opens with **`GP-XXXXX`**, **`PK-XXXX`**, security sign-off lines, and **offline SVG QR code**. Press **Escape** to close (or print preview shows only the slip). Point out **WhatsApp handoff** link. |
| **6. Admin Impact (`1:40–2:00`)** | Switch to **Admin** (`/admin`). | Shows updated **median & mean Time to first quote**, **Request-to-part time** (`simulated courier ETA`), **Hidden-stock hit rate (proxy)**, **Holder response rate** (auto-closed excluded), **Downtime hours saved**, both **SVG charts**, adjustable **Assumptions panel** (`₹/hr` + `baseline hr`), and **Cluster Risk** with suggested shared-buffer actions. |

---

## Recovery Steps (If Something Goes Wrong Live)
- **OpenStreetMap tiles blocked / slow:** Ranked list stays fully usable (`ErrorBoundary` isolates map errors). Mention tiles require external internet while matching/QR/DB are 100% local.
- **Mic button unsupported / blocked:** Shows friendly fallback message — type directly or click the quick-search chip.
- **Cold start takes 30–60 s on Render:** Keep loading screen up; hit `/api/health` 2 min before presenting to pre-warm.
- **Request accidentally stuck or wrong holder clicked:** Click **Reset demo data → Confirm reset** on `/admin`, then repeat from Step 1 (takes `< 2 s`).
- **Testing "All declined → Expired" path:** Decline all 3 pinged holders → status turns `expired` → click **Expand wave (+5)** to reopen with the next 5 distinct holders!

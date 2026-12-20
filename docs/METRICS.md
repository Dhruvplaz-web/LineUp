# Metrics Specification — PartRescue Admin Dashboard

Every metric below is backed directly by `server/src/routes/admin.ts` and displayed on `client/src/pages/AdminPage.tsx`.  
**Zero-denominator rule:** Every rate/average returns `null` when its denominator is `0` (never `NaN`, `Infinity`, or a misleading `0%`). The UI renders `"No data yet"` for `null`.

---

## 1. Impact Metrics (`GET /api/impact`)

| Metric | API Field(s) | Exact Definition (Numerator / Denominator) | Unit | Excluded / Edge Cases | Label |
|---|---|---|---|---|---|
| **Time to first quote** | `avgMinutesToFirstQuote`, `medianMinutesToFirstQuote`, `pendingRequestsCount` | `first_quote_at - created_at` (clamped `>= 0`) over requests with **at least one accept** (`status = 'accepted'` and `first_quote_at IS NOT NULL`). Reports **both mean and median**. | minutes | Pending (`open`) requests excluded and counted separately in `pendingRequestsCount`. Decline-only (`expired`) excluded so quote timing isn't skewed by rejections. | `Simulated data` |
| **Request-to-part time** | `avgRequestToPartMin`, `deliveryIsSimulated` | For each `accepted` request: `(delivered_at - created_at)` if `delivered_at` exists; otherwise `(accepted_at - created_at) + accepted_eta_min` (fallback `20` min if `eta_min` null). | minutes | Non-accepted requests excluded. `delivered_at` is absent in demo flow → **simulated courier ETA** is explicitly flagged (`deliveryIsSimulated: true`). | `Estimated` / `Simulated courier ETA` |
| **Hidden-stock hit rate (proxy)** | `hiddenStockHitRatePct`, `hiddenStockHits` | Accepted rescues fulfilled by **non-dealers** (`holder.type != 'dealer'`: `factory_store`, `repair_shop`, `closed_unit`) divided by total `accepted` requests (`× 100`, rounded int). | `%` | *Proxy caveat:* True "would not have surfaced without PartRescue" requires buyer prior-knowledge surveys not stored in SQLite. Non-dealer origin is the closest honest proxy. | `Proxy · Simulated data` |
| **Holder response rate** | `holderResponseRatePct`, `respondedTargets`, `eligibleTargets` | Targets with `status IN ('accepted', 'declined')` divided by targets **NOT auto-closed** (`status != 'no_response'`, i.e. `accepted + declined + pinged`). | `%` | Targets marked `no_response` (auto-closed because another holder accepted first) are **explicitly excluded** so fast winners don't unfairly depress peer response rates. | `Simulated data` |
| **Downtime hours saved** | `downtimeHoursSaved` | `SUM(max(0, baselineExternalHours - reqToPartMinutes / 60))` across all `accepted` requests, rounded to 1 decimal. | hours | Adjustable assumption `baselineExternalHours` (default `6 hr`, persisted in `settings.baseline_external_hours`). | `Assumption` |
| **Estimated financial savings** | `estimatedValueSavedInr` | `round(downtimeHoursSaved × downtimeCostPerHour)`. Default `downtimeCostPerHour = 150000` (₹/hr). | INR (`₹`) | Vendor blogs quote wide MSME ranges (~₹50,000 to >₹5 lakh/hr); these are vendor claims, not peer-reviewed studies. Slider stays clearly marked `Assumption`. | `Assumption` |
| **Idle stock used** | `idleStockUsedCount` | Count of `accepted` requests. | count | Counts completed acceptances; `totalRequests` shown alongside. | `Simulated data` |

### Breakdown & Status Counts (Additive Fields)
- `counts.statusBreakdown`: `{ open, accepted, expired, cancelled }`
- `counts.eligibleTargets`: `totalTargets - noResponseTargets`
- `counts.pendingRequestsCount`: requests with `status = 'open'`
- `estateBreakdown[]`: `{ estate, holders, stockRows, acceptedRescues }` across `Hingna`, `MIHAN`, `Butibori`, `Kalmeshwar`.

---

## 2. Cluster Risk & Unmet Demand (`GET /api/cluster-risk`)

- **Radius:** `10 km` Haversine around Hingna center `(21.10, 78.99)`.
- **Distinct holder counting:** Uses `SELECT DISTINCT s.part_id, h.id ... WHERE s.part_id IS NOT NULL AND s.qty > 0`. Multiple listings of the **same exact `part_id`** at one holder count as **1 distinct holder**. Holders at `> 10.0 km` are excluded.
- **No silent merging of equivalents:** Counts **exact `part_id` only** — `6205-ZZ` is **never** merged into `6205-2RS`.
- **At-risk rule (`atRisk[]`):** Demanded parts (`demandCount > 0` in `requests.matched_part_id`) with **`0` or `1` distinct holder within `10 km`**:
  - `0` within 10 km → `riskLevel: 'critical'`, action: *"Add local buffer stock at a Hingna champion dealer or pre-agree mutual-aid backup from Butibori/Kalmeshwar."*
  - `1` within 10 km → `riskLevel: 'high'`, action: *"Single-source exposure: onboard a second Hingna holder or sign a shared-buffer standby agreement."*
  - `>= 2` within 10 km → `riskLevel: 'low'` (not flagged in `atRisk`).
- **Unmet demand (`unmetDemand[]`):** Groups `requests` where `status = 'expired' OR matched_part_id IS NULL` by `lower(trim(part_query))` with `requestCount` and `expiredCount`.

# API Contracts (Code-Verified)

**Base URL:** `/api` (proxied by Vite in dev; same-origin Express in prod)  
**Common Request Header:** `X-Persona-Id: engineer | holder | admin` (demo-only; defaults to `engineer` if missing/invalid).  
**Format:** JSON (except `POST /api/holders/:id/stock/upload` which accepts either `multipart/form-data` field `file` ≤ `2 MB` OR JSON `{ "csv": "..." }`).

> **Note:** All sample phone numbers and records below are **sanitized fictional placeholders**. Real phone numbers are masked as `"Hidden until accepted"` everywhere except on the winning accepted target.

---

## 1. Health

### `GET /api/health`
- **200 OK:**
```json
{
  "status": "ok",
  "service": "partrescue-server",
  "persona": "engineer",
  "aiEnabled": false,
  "simulated": true,
  "db": { "path": "partrescue.db", "holders": 18, "parts": 28, "stock": 60 },
  "timestamp": "2026-12-20T14:00:00.000Z"
}
```

---

## 2. Search & Optional Explain (`server/src/routes/search.ts`)

### `GET /api/search?q=&lat=&lng=&urgency=`
- **Query params (`zod`):** `q` (required, 1–120 chars), `lat` (`-90..90`, default `21.1`), `lng` (`-180..180`, default `78.99`), `urgency` (`normal | line_down`, default `normal`).
- **200 OK (abbreviated):**
```json
{
  "query": "6205 2rs bearing",
  "normalizedQuery": "6205-2RS",
  "parsedBearing": {
    "baseCode": "6205", "canonicalCode": "6205-2RS", "series": "62xx",
    "boreMm": 25, "odMm": 52, "widthMm": 15, "seal": "2RS", "clearance": "C0", "sealSpecified": true
  },
  "strategy": "bearing_exact",
  "location": { "lat": 21.1, "lng": 78.99 },
  "urgency": "line_down",
  "rankingWeights": { "distance": 0.25, "availability": 0.2, "trust": 0.1, "response": 0.2, "eta": 0.25 },
  "aiEnabled": false,
  "simulated": true,
  "exact": [],
  "equivalents": [
    {
      "stockId": "s-01", "holderId": "h-01", "holderName": "Vidarbha Bearing & Mill Supply",
      "holderType": "dealer", "estate": "Hingna", "distanceKm": 2.97, "etaMin": 19,
      "contactPhone": "Hidden until accepted", "contactHidden": true,
      "canonicalCode": "6205-ZZ", "qty": 6, "unit": "pcs",
      "freshnessStatus": "green", "matchType": "equivalent", "matchLabel": "Verify before swapping",
      "confidence": 0.85, "sezWarning": false,
      "swapSafety": { "safe": "verify", "checks": [{ "label": "Seal difference (2RS vs ZZ)", "detail": "..." }] },
      "score": 88.4,
      "scoreBreakdown": { "distance": 0.901, "availability": 0.985, "trust": 0.91, "response": 0.844, "eta": 0.789 },
      "reasons": ["3.0 km, confirmed 20 min ago, responds in ~7 min", "Estimated ETA ~19 min (simulated courier)", "6 in stock"]
    }
  ],
  "rescueRanked": [],
  "similar": []
}
```
- **400 Bad Request:** `{ "error": "Invalid search parameters", "details": { "q": ["Enter a part name or number"] } }`

### `POST /api/explain` (Optional — OFF by default)
- **Body:** `{ "query": "6205 2rs bearing", "candidateCode": "6205-ZZ", "matchType": "equivalent", "swapChecks": [{ "label": "...", "detail": "..." }] }`
- **200 OK (when `ANTHROPIC_API_KEY` is set):** `{ "enabled": true, "explanation": "..." }`
- **503 Service Unavailable (default when unset):** `{ "enabled": false, "error": "Optional AI explanations are disabled (ANTHROPIC_API_KEY is not set)." }`
- **400 Bad Request:** invalid body · **502 Bad Gateway:** upstream HTTP error / network failure.

---

## 3. Holders & Requests (`server/src/routes/requests.ts`)

### `GET /api/holders`
- **200 OK:** `{ "holders": [{ "id": "h-01", "name": "...", "type": "dealer", "estate": "Hingna", "lat": 21.12, "lng": 79.009, "trustScore": 91, "verified": true, "avgResponseMin": 7, "simulated": true }] }` (note: **no** `contact_phone` returned).

### `POST /api/requests`
- **Body:** `{ "query": "6205 2rs bearing", "urgency": "line_down", "lat": 21.1, "lng": 78.99 }`
- **201 Created:** Full `RequestResponse` (3 distinct holders for `line_down`, 1 for `normal`; all phones masked).
- **400 Bad Request:** invalid payload · **404 Not Found:** no in-stock matching holders.

### `GET /api/requests` & `GET /api/requests?holderId=h-01`
- Without `holderId`: **200 OK** `{ "requests": [RequestResponse, ...] }` (latest 50).
- With `holderId`: **200 OK** `{ "items": [{ "targetId": "...", "requestId": "...", "targetStatus": "pinged", "partQuery": "...", "urgency": "line_down", "requestStatus": "open", "etaMin": 19, "rawName": "...", "canonicalCode": "6205-ZZ", "qty": 6, "unit": "pcs" }] }`.

### `GET /api/requests/:id`
- **200 OK:** `RequestResponse` (includes `dispatchTerms`, `gatePassId`, `pickupCode`, `targets[]`, `acceptedHolder`).
- **404 Not Found:** `{ "error": "Request not found" }`.

### `POST /api/requests/:id/respond`
- **Body:** `{ "holderId": "h-01", "action": "accept" | "decline", "etaMin": 18, "dispatchTerms": "loan_48h" | "direct_sale" | "mutual_swap" }`
- **200 OK:** Updated `RequestResponse`. On `accept`, winning target shows `"contactHidden": false, "contactPhone": "+91 98XXX XXXXX"` (sanitized example), `gatePassId: "GP-A1B2C"`, `pickupCode: "PK-9F0E"`; losers become `status: "no_response"` (masked). If all decline, `status: "expired"`.
- **400:** invalid payload · **404:** request or target not found · **409 Conflict:** `{ "error": "Request already closed — another holder responded first." }` or duplicate response by same holder.

### `POST /api/requests/:id/expand`
- **Body (optional):** `{ "lat": 21.1, "lng": 78.99 }`
- **200 OK:** Updated `RequestResponse` + `"addedCount": 1..5`; reopens `expired → open`.
- **400:** invalid coordinates · **404:** request missing or zero additional unpinged holders · **409:** request is `accepted` or `cancelled`.

---

## 4. Stock & Messy Import (`server/src/routes/stock.ts`)

### `GET /api/holders/:id/stock`
- **200 OK:** `{ "holderId": "h-01", "items": [StockItem, ...] }` · **404:** holder not found.

### `POST /api/holders/:id/stock`
- **Body:** `{ "raw_name": "SKF 6205 2RSH", "qty": 1, "unit": "pcs", "condition": "new", "surplus_only": true }` (only `raw_name` required).
- **201 Created:** `{ "item": StockItem, "mapping": { "normalized": "6205-2RS", "matchedPartId": "p-...", "canonicalCode": "6205-2RS", "matchKind": "exact", "confidence": 1, "warning": null } }`.

### `POST /api/stock/:id/confirm`
- **200 OK:** `{ "item": StockItem }` (updates `last_confirmed_at`). **404:** stock row not found.

### `POST /api/holders/:id/stock/upload` (Preview ONLY)
- **Input:** `multipart/form-data` (`file`, max `2 MB`) OR JSON `{ "csv": "Item Desc,Qty\n..." }`.
- **200 OK:** `{ "previewOnly": true, "columnsDetected": { "name": "Item Desc", "qty": "Qty Avail", "unit": "UOM", "condition": "Cond" }, "rowCount": 6, "rows": [...] }`.
- **400:** empty/missing CSV or headerless · **404:** holder not found.

### `POST /api/holders/:id/stock/upload/commit`
- **Body:** `{ "rows": [{ "raw_name": "...", "qty": 4, "unit": "pcs", "condition": "new", "part_id": "p-..." | null }] }` (`1..500` rows).
- **201 Created:** `{ "insertedCount": 6, "insertedIds": ["s-...", ...] }`.

---

## 5. Admin & Demo Reset (`server/src/routes/admin.ts`)

### `GET /api/impact`
- **200 OK:** `{ "simulated": true, "assumptions": { "baselineExternalHours": 6, "downtimeCostPerHour": 150000, "note": "..." }, "counts": { ... }, "metrics": { "avgMinutesToFirstQuote": 1.2, "avgRequestToPartMin": 20.2, "hiddenStockHitRatePct": 50, "holderResponseRatePct": 33, "downtimeHoursSaved": 5.7, "idleStockUsedCount": 1, "hiddenStockHits": 0, "estimatedValueSavedInr": 855000 } }`

### `PUT /api/settings/downtime-cost`
- **Body:** `{ "downtimeCostPerHour": 200000 }` (int `10000..2000000`).
- **200 OK:** `{ "downtimeCostPerHour": 200000 }` · **400:** out of range.

### `GET /api/cluster-risk`
- **200 OK:** `{ "center": { "lat": 21.1, "lng": 78.99 }, "radiusKm": 10, "simulated": true, "atRisk": [...], "singleSourceWatchlist": [...], "unmetDemand": [{ "partQuery": "...", "requestCount": 1, "expiredCount": 1 }] }`.

### `POST /api/demo/reset`
- **200 OK:** `{ "reset": true, "holders": 18, "parts": 28, "stock": 60, "requests": 0 }`.

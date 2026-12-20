# Database Schema (`better-sqlite3`)

**Engine:** SQLite (`PRAGMA foreign_keys = ON`, `PRAGMA journal_mode = WAL`)  
**Default file:** `server/data/partrescue.db` (overridable via `DATABASE_PATH`)  
**Initialization:** Auto-created and idempotently seeded on first server boot (`getDb()` → `createSchema()` → `seedDatabase(db, false)` in `server/src/db.ts`).  
**Safe migrations:** `createSchema()` runs `PRAGMA table_info(requests)` and applies idempotent `ALTER TABLE` statements for `dispatch_terms`, `gate_pass_id`, and `pickup_code`.

---

## 1. Entity-Relationship Diagram

```mermaid
erDiagram
  holders ||--o{ stock : "holds surplus"
  parts ||--o{ stock : "maps to (optional)"
  parts ||--o{ requests : "matched_part_id (optional)"
  holders ||--o{ requests : "accepted_holder_id (optional)"
  requests ||--|{ request_targets : "pings distinct holders"
  holders ||--o{ request_targets : "receives ping"
  stock ||--o{ request_targets : "offered row (optional)"

  holders {
    TEXT id PK
    TEXT name
    TEXT type "factory_store|dealer|repair_shop|closed_unit"
    TEXT estate "Hingna|Butibori|MIHAN|Kalmeshwar"
    REAL lat
    REAL lng
    INTEGER trust_score "0..100"
    INTEGER verified "0|1"
    INTEGER avg_response_min
    TEXT contact_phone "masked until accepted"
    INTEGER contact_hidden "0|1"
    INTEGER simulated "0|1"
  }
  parts {
    TEXT id PK
    TEXT canonical_code UNIQUE
    TEXT family "bearing|belt|sensor|valve|motor|other"
    TEXT name
    TEXT specs_json
    INTEGER simulated "0|1"
  }
  stock {
    TEXT id PK
    TEXT holder_id FK
    TEXT part_id FK "nullable"
    TEXT raw_name
    REAL qty
    TEXT unit
    TEXT condition "new|used|refurbished"
    INTEGER surplus_only "0|1"
    TEXT last_confirmed_at "ISO-8601"
    TEXT source "manual|csv|register_photo"
    INTEGER simulated "0|1"
  }
  requests {
    TEXT id PK
    TEXT engineer_id
    TEXT part_query
    TEXT matched_part_id FK "nullable"
    TEXT urgency "normal|line_down"
    TEXT status "open|accepted|expired|cancelled"
    TEXT created_at "ISO-8601"
    TEXT first_quote_at "nullable ISO-8601"
    TEXT accepted_holder_id FK "nullable"
    TEXT accepted_at "nullable ISO-8601"
    TEXT delivered_at "nullable ISO-8601"
    TEXT dispatch_terms "nullable: loan_48h|direct_sale|mutual_swap"
    TEXT gate_pass_id "nullable: GP-XXXXX"
    TEXT pickup_code "nullable: PK-XXXX"
    INTEGER simulated "0|1"
  }
  request_targets {
    TEXT id PK
    TEXT request_id FK
    TEXT holder_id FK
    TEXT stock_id FK "nullable"
    TEXT status "pinged|accepted|declined|no_response"
    TEXT responded_at "nullable ISO-8601"
    INTEGER eta_min "nullable"
    INTEGER simulated "0|1"
  }
  settings {
    TEXT key PK
    TEXT value
  }
```

---

## 2. Indexes
- `idx_stock_holder` on `stock(holder_id)`
- `idx_stock_part` on `stock(part_id)`
- `idx_targets_request` on `request_targets(request_id)`
- `idx_targets_holder` on `request_targets(holder_id)`

---

## 3. Sanitized Example Rows

```json
// holders (fictional seed; phone sanitized)
{ "id": "h-01", "name": "Vidarbha Bearing & Mill Supply", "type": "dealer", "estate": "Hingna", "lat": 21.12, "lng": 79.009, "trust_score": 91, "verified": 1, "avg_response_min": 7, "contact_phone": "+91 98XXX XXXXX", "contact_hidden": 1, "simulated": 1 }

// parts
{ "id": "p-01", "canonical_code": "6205-2RS", "family": "bearing", "name": "Deep Groove Ball Bearing 6205-2RS", "specs_json": "{\"boreMm\":25,\"odMm\":52,\"widthMm\":15,\"seal\":\"2RS\"}", "simulated": 1 }

// stock
{ "id": "s-01", "holder_id": "h-01", "part_id": "p-02", "raw_name": "SKF 6205 2Z bearing", "qty": 6, "unit": "pcs", "condition": "new", "surplus_only": 1, "last_confirmed_at": "2026-12-20T13:40:00.000Z", "source": "manual", "simulated": 1 }

// settings
{ "key": "downtime_cost_per_hour", "value": "150000" }
```

---

## 4. `[PROPOSED]` Schema Changes (Not Yet Implemented)
1. **`stock.human_confirmed INTEGER NOT NULL DEFAULT 0`** — resolves the confirmed defect where re-confirming an imported `csv`/`register_photo` row keeps it flagged in `Needs confirm`.
2. **`requests.req_lat REAL` & `requests.req_lng REAL`** — persists the engineer's original search coordinates so `POST /api/requests/:id/expand` doesn't default to Hingna `(21.10, 78.99)`.
3. **`request_targets` unique constraint `UNIQUE(request_id, holder_id)`** — adds DB-level belt-and-suspenders protection against duplicate pings to the same holder during concurrent expand calls.

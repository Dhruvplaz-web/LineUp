import Database from 'better-sqlite3';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SEED_HOLDERS, SEED_PARTS, SEED_SETTINGS, SEED_STOCK } from './seed/data.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DB_PATH = path.resolve(__dirname, '..', 'data', 'partrescue.db');

export const DB_PATH = process.env.DATABASE_PATH
  ? path.resolve(process.env.DATABASE_PATH)
  : DEFAULT_DB_PATH;

let dbInstance: Database.Database | null = null;

function createSchema(db: Database.Database): void {
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;

    CREATE TABLE IF NOT EXISTS holders (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('factory_store', 'dealer', 'repair_shop', 'closed_unit')),
      estate TEXT NOT NULL CHECK (estate IN ('Hingna', 'Butibori', 'MIHAN', 'Kalmeshwar')),
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      trust_score INTEGER NOT NULL CHECK (trust_score >= 0 AND trust_score <= 100),
      verified INTEGER NOT NULL DEFAULT 0,
      avg_response_min INTEGER NOT NULL DEFAULT 15,
      contact_phone TEXT NOT NULL,
      contact_hidden INTEGER NOT NULL DEFAULT 1,
      simulated INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS parts (
      id TEXT PRIMARY KEY,
      canonical_code TEXT NOT NULL UNIQUE,
      family TEXT NOT NULL CHECK (family IN ('bearing', 'belt', 'sensor', 'valve', 'motor', 'other')),
      name TEXT NOT NULL,
      specs_json TEXT NOT NULL DEFAULT '{}',
      simulated INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS stock (
      id TEXT PRIMARY KEY,
      holder_id TEXT NOT NULL REFERENCES holders(id) ON DELETE CASCADE,
      part_id TEXT REFERENCES parts(id) ON DELETE SET NULL,
      raw_name TEXT NOT NULL,
      qty REAL NOT NULL DEFAULT 1,
      unit TEXT NOT NULL DEFAULT 'pcs',
      condition TEXT NOT NULL DEFAULT 'new' CHECK (condition IN ('new', 'used', 'refurbished')),
      surplus_only INTEGER NOT NULL DEFAULT 1,
      last_confirmed_at TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'csv', 'register_photo')),
      simulated INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS requests (
      id TEXT PRIMARY KEY,
      engineer_id TEXT NOT NULL,
      part_query TEXT NOT NULL,
      matched_part_id TEXT REFERENCES parts(id) ON DELETE SET NULL,
      urgency TEXT NOT NULL CHECK (urgency IN ('normal', 'line_down')),
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'accepted', 'expired', 'cancelled')),
      created_at TEXT NOT NULL,
      first_quote_at TEXT,
      accepted_holder_id TEXT REFERENCES holders(id) ON DELETE SET NULL,
      accepted_at TEXT,
      delivered_at TEXT,
      dispatch_terms TEXT CHECK (dispatch_terms IS NULL OR dispatch_terms IN ('loan_48h', 'direct_sale', 'mutual_swap')),
      gate_pass_id TEXT,
      pickup_code TEXT,
      simulated INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS request_targets (
      id TEXT PRIMARY KEY,
      request_id TEXT NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
      holder_id TEXT NOT NULL REFERENCES holders(id) ON DELETE CASCADE,
      stock_id TEXT REFERENCES stock(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'pinged' CHECK (status IN ('pinged', 'accepted', 'declined', 'no_response')),
      responded_at TEXT,
      eta_min INTEGER,
      simulated INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_stock_holder ON stock(holder_id);
    CREATE INDEX IF NOT EXISTS idx_stock_part ON stock(part_id);
    CREATE INDEX IF NOT EXISTS idx_targets_request ON request_targets(request_id);
    CREATE INDEX IF NOT EXISTS idx_targets_holder ON request_targets(holder_id);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_targets_req_holder ON request_targets(request_id, holder_id);
    CREATE INDEX IF NOT EXISTS idx_targets_holder_status ON request_targets(holder_id, status);
    CREATE INDEX IF NOT EXISTS idx_requests_status_created ON requests(status, created_at);
  `);

  // Safe idempotent migration for pre-existing DB files
  const reqCols = db.prepare('PRAGMA table_info(requests)').all() as Array<{ name: string }>;
  const colNames = new Set(reqCols.map((c) => c.name));
  if (!colNames.has('dispatch_terms')) {
    db.exec('ALTER TABLE requests ADD COLUMN dispatch_terms TEXT');
  }
  if (!colNames.has('gate_pass_id')) {
    db.exec('ALTER TABLE requests ADD COLUMN gate_pass_id TEXT');
  }
  if (!colNames.has('pickup_code')) {
    db.exec('ALTER TABLE requests ADD COLUMN pickup_code TEXT');
  }
}

export function seedDatabase(db: Database.Database, forceReset = false): void {
  const holderCount = (db.prepare('SELECT COUNT(*) as count FROM holders').get() as { count: number }).count;
  const partCount = (db.prepare('SELECT COUNT(*) as count FROM parts').get() as { count: number }).count;
  const stockCount = (db.prepare('SELECT COUNT(*) as count FROM stock').get() as { count: number }).count;
  const settingCount = (db.prepare('SELECT COUNT(*) as count FROM settings').get() as { count: number }).count;

  const isFullySeeded =
    holderCount >= SEED_HOLDERS.length &&
    partCount >= SEED_PARTS.length &&
    stockCount >= SEED_STOCK.length &&
    settingCount >= SEED_SETTINGS.length;

  if (isFullySeeded && !forceReset) {
    return;
  }

  const now = Date.now();
  const runSeed = db.transaction(() => {
    if (forceReset) {
      db.exec(`
        DELETE FROM request_targets;
        DELETE FROM requests;
        DELETE FROM stock;
        DELETE FROM parts;
        DELETE FROM holders;
        DELETE FROM settings;
      `);
    }

    const insertHolder = db.prepare(`
      INSERT OR IGNORE INTO holders (
        id, name, type, estate, lat, lng, trust_score, verified,
        avg_response_min, contact_phone, contact_hidden, simulated
      ) VALUES (
        @id, @name, @type, @estate, @lat, @lng, @trust_score, @verified,
        @avg_response_min, @contact_phone, @contact_hidden, @simulated
      )
    `);
    for (const h of SEED_HOLDERS) {
      insertHolder.run({
        ...h,
        verified: h.verified ? 1 : 0,
        contact_hidden: h.contact_hidden ? 1 : 0,
        simulated: h.simulated ? 1 : 0,
      });
    }

    const insertPart = db.prepare(`
      INSERT OR IGNORE INTO parts (id, canonical_code, family, name, specs_json, simulated)
      VALUES (@id, @canonical_code, @family, @name, @specs_json, @simulated)
    `);
    for (const p of SEED_PARTS) {
      insertPart.run({
        id: p.id,
        canonical_code: p.canonical_code,
        family: p.family,
        name: p.name,
        specs_json: JSON.stringify(p.specs),
        simulated: p.simulated ? 1 : 0,
      });
    }

    const insertStock = db.prepare(`
      INSERT OR IGNORE INTO stock (
        id, holder_id, part_id, raw_name, qty, unit, condition,
        surplus_only, last_confirmed_at, source, simulated
      ) VALUES (
        @id, @holder_id, @part_id, @raw_name, @qty, @unit, @condition,
        @surplus_only, @last_confirmed_at, @source, @simulated
      )
    `);
    for (const s of SEED_STOCK) {
      const confirmedAt = new Date(now - s.minutes_ago * 60_000).toISOString();
      insertStock.run({
        id: s.id,
        holder_id: s.holder_id,
        part_id: s.part_id,
        raw_name: s.raw_name,
        qty: s.qty,
        unit: s.unit,
        condition: s.condition,
        surplus_only: s.surplus_only ? 1 : 0,
        last_confirmed_at: confirmedAt,
        source: s.source,
        simulated: s.simulated ? 1 : 0,
      });
    }

    const insertSetting = db.prepare(`
      INSERT OR IGNORE INTO settings (key, value) VALUES (@key, @value)
    `);
    for (const setting of SEED_SETTINGS) {
      insertSetting.run(setting);
    }
  });

  runSeed();
}

export function getDb(): Database.Database {
  if (dbInstance) {
    return dbInstance;
  }

  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  dbInstance = new Database(DB_PATH);
  createSchema(dbInstance);
  seedDatabase(dbInstance, false);
  return dbInstance;
}

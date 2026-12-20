import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import Database from 'better-sqlite3';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { findMatches, haversineKm } from './matcher/index.js';
import { SEED_HOLDERS, SEED_PARTS, SEED_STOCK } from './seed/data.js';

let tmpDir = '';

beforeAll(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'partrescue-db-test-'));
});

afterAll(() => {
  if (tmpDir) {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

describe('db integrity, idempotent seed, migration, and reset', () => {
  it('initializes pragmas, seeds idempotently, recovers half-seed, and resets in < 2s', async () => {
    const dbPath = path.join(tmpDir, 'fresh.db');
    process.env.DATABASE_PATH = dbPath;
    const { getDb, seedDatabase } = await import('./db.js');
    const db = getDb();

    expect((db.pragma('foreign_keys') as Array<{ foreign_keys: number }>)[0].foreign_keys).toBe(1);
    expect((db.pragma('journal_mode') as Array<{ journal_mode: string }>)[0].journal_mode).toBe('wal');
    expect((db.pragma('busy_timeout') as Array<{ timeout: number }>)[0].timeout).toBe(5000);

    const counts = () => ({
      holders: (db.prepare('SELECT COUNT(*) AS c FROM holders').get() as { c: number }).c,
      parts: (db.prepare('SELECT COUNT(*) AS c FROM parts').get() as { c: number }).c,
      stock: (db.prepare('SELECT COUNT(*) AS c FROM stock').get() as { c: number }).c,
      settings: (db.prepare('SELECT COUNT(*) AS c FROM settings').get() as { c: number }).c,
    });

    const first = counts();
    expect(first).toEqual({
      holders: SEED_HOLDERS.length,
      parts: SEED_PARTS.length,
      stock: SEED_STOCK.length,
      settings: 1,
    });

    // Second boot/seed must NOT duplicate rows
    seedDatabase(db, false);
    expect(counts()).toEqual(first);

    // Simulate crashed half-seed (holders present, stock cleared)
    db.exec('DELETE FROM stock; DELETE FROM settings;');
    expect(counts().stock).toBe(0);
    seedDatabase(db, false);
    expect(counts()).toEqual(first);

    // Enforces CHECK constraints and FK uniqueness
    expect(() =>
      db.prepare(`INSERT INTO holders (id, name, type, estate, lat, lng, trust_score, contact_phone) VALUES ('bad', 'Bad', 'invalid_type', 'Hingna', 21.1, 78.99, 50, '000')`).run()
    ).toThrow();

    db.prepare(`INSERT INTO requests (id, engineer_id, part_query, urgency, status, created_at) VALUES ('r-dup', 'engineer', '6205', 'line_down', 'open', '2026-12-20T00:00:00.000Z')`).run();
    db.prepare(`INSERT INTO request_targets (id, request_id, holder_id, status) VALUES ('t-1', 'r-dup', 'h-01', 'pinged')`).run();
    expect(() =>
      db.prepare(`INSERT INTO request_targets (id, request_id, holder_id, status) VALUES ('t-2', 'r-dup', 'h-01', 'pinged')`).run()
    ).toThrow();

    // Reset restores scenario in < 2 seconds with zero orphan rows
    const startMs = Date.now();
    seedDatabase(db, true);
    const elapsedMs = Date.now() - startMs;
    expect(elapsedMs).toBeLessThan(2000);
    expect(counts()).toEqual(first);
    expect((db.prepare('SELECT COUNT(*) AS c FROM requests').get() as { c: number }).c).toBe(0);
    expect((db.prepare('SELECT COUNT(*) AS c FROM request_targets').get() as { c: number }).c).toBe(0);

    db.close();
  });

  it('migrates a pre-v2 requests table without losing existing rows', () => {
    const legacyPath = path.join(tmpDir, 'legacy.db');
    const legacy = new Database(legacyPath);
    legacy.exec(`
      CREATE TABLE requests (
        id TEXT PRIMARY KEY,
        engineer_id TEXT NOT NULL,
        part_query TEXT NOT NULL,
        matched_part_id TEXT,
        urgency TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'open',
        created_at TEXT NOT NULL,
        first_quote_at TEXT,
        accepted_holder_id TEXT,
        accepted_at TEXT,
        delivered_at TEXT,
        simulated INTEGER NOT NULL DEFAULT 1
      );
      INSERT INTO requests (id, engineer_id, part_query, urgency, status, created_at)
      VALUES ('r-old', 'engineer', '6205-2RS', 'line_down', 'open', '2026-12-19T00:00:00.000Z');
    `);

    const colsBefore = new Set(
      (legacy.prepare('PRAGMA table_info(requests)').all() as Array<{ name: string }>).map((c) => c.name)
    );
    expect(colsBefore.has('dispatch_terms')).toBe(false);

    // Apply same idempotent migration logic
    if (!colsBefore.has('dispatch_terms')) legacy.exec('ALTER TABLE requests ADD COLUMN dispatch_terms TEXT');
    if (!colsBefore.has('gate_pass_id')) legacy.exec('ALTER TABLE requests ADD COLUMN gate_pass_id TEXT');
    if (!colsBefore.has('pickup_code')) legacy.exec('ALTER TABLE requests ADD COLUMN pickup_code TEXT');

    const colsAfter = new Set(
      (legacy.prepare('PRAGMA table_info(requests)').all() as Array<{ name: string }>).map((c) => c.name)
    );
    expect(colsAfter.has('dispatch_terms')).toBe(true);
    expect(colsAfter.has('gate_pass_id')).toBe(true);
    expect(colsAfter.has('pickup_code')).toBe(true);
    const preserved = legacy.prepare('SELECT id, part_query FROM requests WHERE id = ?').get('r-old') as { id: string; part_query: string };
    expect(preserved).toEqual({ id: 'r-old', part_query: '6205-2RS' });
    legacy.close();
  });

  it('preserves the Hingna 6205-2RS demo seed invariant', () => {
    const hingna = { lat: 21.1, lng: 78.99 };
    const partsById = new Map(SEED_PARTS.map((p) => [p.id, p]));
    const holdersById = new Map(SEED_HOLDERS.map((h) => [h.id, h]));
    const catalog = SEED_STOCK.map((s) => ({
      id: s.id,
      holderId: s.holder_id,
      rawName: s.raw_name,
      canonicalCode: s.part_id ? partsById.get(s.part_id)?.canonical_code ?? null : null,
      family: s.part_id ? partsById.get(s.part_id)?.family ?? 'other' : 'other',
    }));

    const matches = findMatches('6205 2rs bearing', catalog);
    expect(matches.exact.every((m) => haversineKm(hingna, holdersById.get(m.candidate.holderId)!) > 5)).toBe(true);
    const h01 = matches.equivalents.find((m) => m.candidate.holderId === 'h-01' && m.candidate.canonicalCode === '6205-ZZ');
    expect(h01).toBeDefined();
    expect(haversineKm(hingna, holdersById.get('h-01')!)).toBeCloseTo(2.97, 1);
    const h10 = matches.exact.find((m) => m.candidate.holderId === 'h-10');
    expect(h10).toBeDefined();
    expect(haversineKm(hingna, holdersById.get('h-10')!)).toBeCloseTo(8.97, 1);
  });
});

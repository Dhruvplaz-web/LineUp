import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import Database from 'better-sqlite3';
import express from 'express';
import fs from 'node:fs';
import type { Server } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { holderStockView, stockFreshness } from '../../../client/src/pages/HolderPage';

type Item = Parameters<typeof stockFreshness>[0];
const previousPath = process.env.DATABASE_PATH;
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lineup-stock-'));
let server: Server;
let db: Database.Database;
let baseUrl: string;

beforeAll(async () => {
  process.env.DATABASE_PATH = path.join(tmpDir, 'stock.db');
  const { getDb } = await import('../db.js');
  const { stockRouter } = await import('./stock.js');
  const { searchRouter } = await import('./search.js');
  const { requestsRouter } = await import('./requests.js');
  db = getDb();
  const app = express().use(express.json());
  app.use((req, _res, next) => {
    req.personaId = req.header('X-Persona-Id') === 'holder' ? 'holder' : 'engineer';
    next();
  });
  app.use('/api', stockRouter, searchRouter, requestsRouter);
  server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('Missing test server address');
  baseUrl = `http://127.0.0.1:${addr.port}/api`;
});

afterAll(async () => {
  if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
  db?.close();
  if (previousPath === undefined) delete process.env.DATABASE_PATH;
  else process.env.DATABASE_PATH = previousPath;
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

async function post(route: string, body: unknown, status = 200) {
  const response = await fetch(baseUrl + route, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'X-Persona-Id': route === '/requests' ? 'engineer' : 'holder',
    },
    body: JSON.stringify(body),
  });
  expect(response.status).toBe(status);
  return response.json();
}

async function stock(holderId: string): Promise<Item[]> {
  const response = await fetch(`${baseUrl}/holders/${holderId}/stock`);
  expect(response.status).toBe(200);
  return (await response.json()).items;
}

async function importCsv(): Promise<Item> {
  const route = '/holders/h-01/stock/upload';
  const before = await stock('h-01');
  const preview = await post(route, { csv: 'Item Desc,Qty Avail\nSKF 6205 2RSH bearing,4 pcs' });
  expect(preview.previewOnly).toBe(true);
  expect(await stock('h-01')).toEqual(before);
  const result = await post(route + '/commit', { rows: preview.rows }, 201);
  expect(result.insertedCount).toBe(1);
  return (await stock('h-01')).find((item) => item.id === result.insertedIds[0])!;
}

describe('Inventory and search integration', () => {
  it('never maps a belt description with a bearing-shaped number to a bearing', async () => {
    const preview = await post('/holders/h-01/stock/upload', { csv: 'Item Desc,Qty\n6204 पटटा,2' });
    expect(preview.rows).toHaveLength(1);
    expect(preview.rows[0]).toMatchObject({ matchKind: 'unmatched', canonicalCode: null, part_id: null });
  });

  it('preserves seal and clearance from CSV through search and request routing', async () => {
    const upload = '/holders/h-01/stock/upload';
    const { rows } = await post(upload, { csv: 'Item Desc,Qty\nNSK 6205DDU C3,4 pcs' });
    expect(rows[0]).toMatchObject({ canonicalCode: '6205-2RS-C3', matchKind: 'exact' });
    const { insertedIds: [id] } = await post(upload + '/commit', { rows }, 201);
    const { item } = await post(`/stock/${id}/confirm`, {});
    expect(item).toMatchObject({ humanConfirmed: true, source: 'csv', canonicalCode: '6205-2RS-C3' });

    const response = await fetch(baseUrl + '/search?q=6205-2RS-C3&lat=21.12&lng=79.009&urgency=line_down');
    expect(response.status).toBe(200);
    const search = await response.json();
    expect(search.exact).toContainEqual(expect.objectContaining({
      stockId: id, lastConfirmedAt: item.lastConfirmedAt, source: 'csv',
      canonicalCode: item.canonicalCode, contactHidden: true,
    }));
    const request = await post('/requests', {
      query: search.query, urgency: search.urgency, ...search.location,
    }, 201);
    const targets = request.targets.filter((target: { holderId: string }) => target.holderId === 'h-01');
    expect(targets).toMatchObject([{
      stockId: id, canonicalCode: item.canonicalCode, contactPhone: 'Hidden until accepted',
    }]);
  });
});

describe('Holder stock confirmation', () => {
  it('creates manual stock as confirmed and preserves manual defaults on reload', async () => {
    const { item } = await post('/holders/h-01/stock', { raw_name: 'SKF 6205' }, 201);
    expect(item).toMatchObject({ source: 'manual', humanConfirmed: true, qty: 1, unit: 'pcs' });
    expect(await stock('h-01')).toContainEqual(item);
    expect(stockFreshness(item, Date.now())).toBe('green');
  });

  it('keeps a newly imported CSV pending until confirmed, then persists the source and timestamp', async () => {
    const imported = await importCsv();
    expect(imported).toMatchObject({ source: 'csv', humanConfirmed: false, qty: 4 });
    expect(stockFreshness(imported, Date.now())).toBe('amber');
    const { item } = await post(`/stock/${imported.id}/confirm`, {});
    expect(item).toMatchObject({ id: imported.id, source: 'csv', humanConfirmed: true });
    expect(await stock('h-01')).toContainEqual(item);
    expect(stockFreshness(item, Date.now())).toBe('green');
  });

  it('confirms register photos and restores the full list when the last pending row clears', async () => {
    const rows = await stock('h-10');
    const photo = rows.find((row) => row.source === 'register_photo')!;
    expect(photo.humanConfirmed).toBe(false);
    const csv = await importCsv();
    const now = Date.now();
    expect(holderStockView([photo, csv], true, now).pendingCount).toBe(2);
    const { item } = await post(`/stock/${photo.id}/confirm`, {});
    expect(item).toMatchObject({ source: 'register_photo', humanConfirmed: true });
    expect(Date.parse(item.lastConfirmedAt)).toBeGreaterThan(Date.parse(photo.lastConfirmedAt));
    expect(await stock('h-10')).toContainEqual(item);
    const filtered = holderStockView([item, csv], true, Date.now());
    expect(filtered.pendingCount).toBe(1);
    expect(filtered.visibleStock.map((row) => row.item.id)).toEqual([csv.id]);
    const confirmed = await post(`/stock/${csv.id}/confirm`, {});
    const cleared = holderStockView([item, confirmed.item], true, Date.now());
    expect(cleared.pendingCount).toBe(0);
    expect(cleared.visibleStock).toHaveLength(2);
  });

  it('uses inclusive seven- and thirty-day boundaries for a reloaded confirmed import', async () => {
    const imported = await importCsv();
    await post(`/stock/${imported.id}/confirm`, {});
    const item = (await stock('h-01')).find((row) => row.id === imported.id)!;
    const start = Date.parse(item.lastConfirmedAt);
    const day = 86_400_000;
    expect(stockFreshness(item, start + 7 * day)).toBe('green');
    expect(stockFreshness(item, start + 7 * day + 1)).toBe('amber');
    expect(stockFreshness(item, start + 30 * day)).toBe('amber');
    expect(stockFreshness(item, start + 30 * day + 1)).toBe('red');
  });

  it('keeps the existing 404 response for unknown stock', async () => {
    expect(await post('/stock/missing/confirm', {}, 404)).toEqual({ error: 'Stock item not found' });
  });

  it('migrates legacy stock twice without losing records or undoing later confirmations', async () => {
    const { createSchema } = await import('../db.js');
    const legacy = new Database(path.join(tmpDir, 'legacy.db'));
    try {
      legacy.exec(`
        CREATE TABLE stock (
          id TEXT PRIMARY KEY, holder_id TEXT, part_id TEXT, raw_name TEXT,
          qty REAL, unit TEXT, condition TEXT, surplus_only INTEGER,
          last_confirmed_at TEXT, source TEXT, simulated INTEGER
        );
        CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
        INSERT INTO settings VALUES ('keep', 'original');
      `);
      const insert = legacy.prepare(`
        INSERT INTO stock VALUES (?, 'h-01', NULL, 'Bearing', 4, 'pcs', 'new', 1,
          '2025-01-01T00:00:00.000Z', ?, 1)
      `);
      for (const source of ['manual', 'csv', 'register_photo']) insert.run(source, source);
      const read = () => legacy.prepare('SELECT * FROM stock ORDER BY id').all() as ItemRow[];
      type ItemRow = { source: string; human_confirmed?: number };
      const original = read();
      createSchema(legacy);
      expect(read()).toEqual(original.map((row) => ({
        ...row, human_confirmed: row.source === 'manual' ? 1 : 0,
      })));
      legacy.exec("UPDATE stock SET human_confirmed = 1 WHERE source = 'csv'");
      const confirmed = read();
      createSchema(legacy);
      expect(read()).toEqual(confirmed);
      expect(legacy.prepare('SELECT * FROM settings').all()).toEqual([{ key: 'keep', value: 'original' }]);
    } finally {
      legacy.close();
    }
  });
});

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type Database from 'better-sqlite3';
import express from 'express';
import fs from 'node:fs';
import type { Server } from 'node:http';
import os from 'node:os';
import path from 'node:path';

const previousPath = process.env.DATABASE_PATH;
const stock = '/holders/h-01/stock';
const upload = stock + '/upload';
const commit = upload + '/commit';
let tmpDir: string;
let server: Server;
let baseUrl: string;
let db: Database.Database;

beforeAll(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lineup-stock-'));
  process.env.DATABASE_PATH = path.join(tmpDir, 'test.db');
  const { getDb } = await import('../db.js');
  const { stockRouter } = await import('./stock.js');
  db = getDb();
  const app = express().use(express.json()).use('/api', stockRouter);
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
  if (tmpDir) fs.rmSync(tmpDir, { recursive: true, force: true });
});

async function post(route: string, body: object, status: number) {
  const response = await fetch(baseUrl + route, {
    method: 'POST',
    ...(body instanceof FormData
      ? { body }
      : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
  });
  expect(response.status).toBe(status);
  return response.json();
}

function changes() {
  return db.prepare('SELECT total_changes()').pluck().get();
}

function inventory() {
  return db.prepare('SELECT * FROM stock ORDER BY id').all();
}

describe('manual stock', () => {
  it('accepts raw_name alone, maps the catalogue part and stores the defaults', async () => {
    const { item, mapping } = await post(stock, { raw_name: '  SKF 6205 2RSH bearing  ' }, 201);
    expect(mapping).toMatchObject({ matchKind: 'exact', canonicalCode: '6205-2RS' });
    expect(item).toMatchObject({
      holderId: 'h-01', rawName: 'SKF 6205 2RSH bearing', partId: mapping.matchedPartId,
      qty: 1, unit: 'pcs', condition: 'new', surplusOnly: true, source: 'manual',
    });
    expect(db.prepare('SELECT qty, source FROM stock WHERE id = ?').get(item.id))
      .toEqual({ qty: 1, source: 'manual' });
  });

  it.each([{}, { raw_name: '  ' }, { raw_name: 'Bearing', qty: 0 }])('rejects %j', async (body) => {
    const before = changes();
    await post(stock, body, 400);
    expect(changes()).toBe(before);
  });
});

describe('CSV and paste preview', () => {
  it('maps messy multipart headers, quoted commas, embedded units and conditions without writes', async () => {
    const file = new FormData();
    const csv = [
      ' Cond , Qty Avail , Item Desc , UOM ',
      'Used,4 pcs,"Bearing, SKF 6205-2RS",',
      '',
      'Rewound,2,Motor,NOS',
    ].join('\r\n');
    file.append('file', new Blob([csv], { type: 'text/csv' }), 'surplus.csv');
    const before = changes();
    const preview = await post(upload, file, 200);
    expect(changes()).toBe(before);
    expect(preview).toMatchObject({
      previewOnly: true, rowCount: 2,
      columnsDetected: { name: 'Item Desc', qty: 'Qty Avail', unit: 'UOM', condition: 'Cond' },
      rows: [
        { raw_name: 'Bearing, SKF 6205-2RS', qty: 4, unit: 'pcs', condition: 'used' },
        { raw_name: 'Motor', qty: 2, unit: 'nos', condition: 'refurbished' },
      ],
    });
  });

  it('previews pasted inventory with a fallback name column and no separate unit column', async () => {
    const before = changes();
    const { rows, columnsDetected } = await post(upload, {
      csv: 'Warehouse label,On Hand\nCustom spacer,3 nos\nRetaining ring,',
    }, 200);
    expect(changes()).toBe(before);
    expect(columnsDetected).toEqual({ name: 'Warehouse label', qty: 'On Hand', unit: null, condition: null });
    expect(rows).toMatchObject([
      { raw_name: 'Custom spacer', qty: 3, unit: 'nos' },
      { raw_name: 'Retaining ring', qty: 1, unit: 'pcs' },
    ]);
  });

  it('allows a numeric label when a separate quantity header is present', async () => {
    const preview = await post(upload, { csv: 'Item Desc,2025,Qty\nBearing,10,3' }, 200);
    expect(preview.rows).toMatchObject([{ raw_name: 'Bearing', qty: 3 }]);
  });

  it.each([
    {}, { csv: '  ' }, { csv: 'Item Desc,Qty' },
    { csv: 'Bearing,4 pcs\nBelt,3 nos' },
    { csv: 'SKF 6205,4\nBelt,3' },
  ])(
    'rejects missing, empty or headerless inventory %j without writes', async (body) => {
      const before = changes();
      await post(upload, body, 400);
      expect(changes()).toBe(before);
    }
  );
});

describe('CSV commit', () => {
  it('persists only the selected preview rows and returns their unique IDs in order', async () => {
    const { rows } = await post(upload, {
      csv: 'Item Desc,Qty\nSKF 6205 2RSH bearing,4 pcs\nSkip this item,6\nCustom spacer,3 nos',
    }, 200);
    const before = inventory().length;
    const { insertedCount, insertedIds } = await post(commit, { rows: [rows[0], rows[2]] }, 201);
    expect(insertedCount).toBe(2);
    expect(insertedIds).toHaveLength(2);
    expect(new Set(insertedIds).size).toBe(2);
    expect(inventory()).toHaveLength(before + 2);
    const read = db.prepare('SELECT * FROM stock WHERE id = ?');
    expect(read.get(insertedIds[0])).toMatchObject({
      holder_id: 'h-01', source: 'csv', raw_name: rows[0].raw_name, qty: 4, part_id: rows[0].part_id,
    });
    expect(read.get(insertedIds[1])).toMatchObject({ raw_name: 'Custom spacer', qty: 3, unit: 'nos', source: 'csv' });
  });

  it.each([
    ['missing rows', {}],
    ['empty selection', { rows: [] }],
    ['blank name', { rows: [{ raw_name: ' ' }] }],
    ['invalid second quantity', { rows: [{ raw_name: 'Bearing' }, { raw_name: 'Belt', qty: -1 }] }],
    ['over 500 rows', { rows: Array(501).fill({ raw_name: 'Bearing' }) }],
  ] as const)('rejects %s before writing', async (_, body) => {
    const before = changes();
    await post(commit, body, 400);
    expect(changes()).toBe(before);
  });

  it('rolls back the first insert when SQLite rejects the second valid row', async () => {
    const before = inventory();
    db.exec(`
      CREATE TEMP TRIGGER fail_second BEFORE INSERT ON stock
      WHEN NEW.raw_name = 'Rollback second' AND EXISTS (
        SELECT 1 FROM stock WHERE raw_name = 'Rollback first'
      )
      BEGIN SELECT RAISE(ABORT, 'Injected second insert failure'); END;
    `);
    try {
      const writes = Number(changes());
      const response = await fetch(baseUrl + commit, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ rows: [{ raw_name: 'Rollback first' }, { raw_name: 'Rollback second' }] }),
      });
      expect(response.status).toBe(500);
      // SQLite counts the first successful INSERT even when the transaction is rolled back.
      expect(changes()).toBe(writes + 1);
      expect(db.inTransaction).toBe(false);
      expect(inventory()).toEqual(before);
    } finally {
      db.exec('DROP TRIGGER fail_second');
    }
  });
});

describe('stock confirmation', () => {
  it('persists a newer timestamp and preserves the imported source on reload', async () => {
    const { insertedIds: [id] } = await post(commit, { rows: [{ raw_name: 'Bearing', qty: 4 }] }, 201);
    const previous = '2020-01-01T00:00:00.000Z';
    db.prepare('UPDATE stock SET last_confirmed_at = ? WHERE id = ?').run(previous, id);
    const { item } = await post(`/stock/${id}/confirm`, {}, 200);
    expect(item).toMatchObject({ id, source: 'csv', qty: 4 });
    expect(Date.parse(item.lastConfirmedAt)).toBeGreaterThan(Date.parse(previous));
    const response = await fetch(baseUrl + stock);
    expect(response.status).toBe(200);
    expect((await response.json()).items).toContainEqual(item);
  });

  it('returns 404 for an unknown stock ID', async () => {
    await post('/stock/missing/confirm', {}, 404);
  });
});

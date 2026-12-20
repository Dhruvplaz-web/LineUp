import { Router, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import multer from 'multer';
import Papa from 'papaparse';
import { z } from 'zod';
import { getDb } from '../db.js';
import { findMatches, normalize, type MatchCandidate } from '../matcher/index.js';
import type { PartFamily, StockCondition, StockSource } from '../types.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 }, // 2 MB max CSV
});

const addStockSchema = z.object({
  raw_name: z.string().trim().min(1, 'Item name is required').max(160),
  qty: z.coerce.number().positive().max(100_000).default(1),
  unit: z.string().trim().min(1).max(20).default('pcs'),
  condition: z.enum(['new', 'used', 'refurbished']).default('new'),
  surplus_only: z.boolean().default(true),
});

const commitCsvSchema = z.object({
  rows: z
    .array(
      z.object({
        raw_name: z.string().trim().min(1).max(160),
        qty: z.coerce.number().positive().max(100_000).default(1),
        unit: z.string().trim().min(1).max(20).default('pcs'),
        condition: z.enum(['new', 'used', 'refurbished']).default('new'),
        part_id: z.string().trim().min(1).nullable().default(null),
      })
    )
    .min(1, 'Select at least one row to import')
    .max(500),
});

interface PartCatalogRow {
  id: string;
  canonical_code: string;
  family: PartFamily;
  name: string;
}

interface StockJoinedRow {
  id: string;
  holder_id: string;
  part_id: string | null;
  raw_name: string;
  qty: number;
  unit: string;
  condition: StockCondition;
  surplus_only: number;
  last_confirmed_at: string;
  source: StockSource;
  human_confirmed: number;
  simulated: number;
  canonical_code: string | null;
  part_name: string | null;
  family: PartFamily | null;
}

function loadPartsCatalog(): MatchCandidate[] {
  const db = getDb();
  const parts = db
    .prepare('SELECT id, canonical_code, family, name FROM parts')
    .all() as PartCatalogRow[];
  return parts.map((p) => ({
    id: p.id,
    rawName: p.name,
    canonicalCode: p.canonical_code,
    family: p.family,
  }));
}

function mapRawNameToPart(rawName: string, partsCatalog: MatchCandidate[]) {
  const normalized = normalize(rawName);
  const result = findMatches(rawName, partsCatalog);

  // Prefer exact canonical match against parts table
  const exactPart = result.exact[0];
  if (exactPart) {
    return {
      normalized,
      matchedPartId: exactPart.candidate.id,
      canonicalCode: exactPart.candidate.canonicalCode,
      matchKind: 'exact' as const,
      confidence: exactPart.confidence,
      warning: null as string | null,
    };
  }

  // Fuzzy fallback (only map if reasonably confident; otherwise leave part_id NULL)
  if (result.strategy === 'fuzzy' && result.equivalents[0]) {
    const eq = result.equivalents[0];
    return {
      normalized,
      matchedPartId: eq.candidate.id,
      canonicalCode: eq.candidate.canonicalCode,
      matchKind: 'fuzzy' as const,
      confidence: eq.confidence,
      warning: 'Fuzzy match — verify part code before committing',
    };
  }

  return {
    normalized,
    matchedPartId: null as string | null,
    canonicalCode: null as string | null,
    matchKind: 'unmatched' as const,
    confidence: 0,
    warning: 'No exact catalog match — will save as raw text (still searchable)',
  };
}

function findHeader(headers: string[], aliases: string[]): string | null {
  const lowered = headers.map((h) => ({
    original: h,
    key: h.toLowerCase().replace(/[^a-z0-9]/g, ''),
  }));
  for (const alias of aliases) {
    const hit = lowered.find((h) => h.key === alias || h.key.includes(alias));
    if (hit) return hit.original;
  }
  return null;
}

function parseQtyAndUnit(rawQty: string | undefined, rawUnit: string | undefined): { qty: number; unit: string } {
  const unitFallback = rawUnit?.trim().toLowerCase() || 'pcs';
  if (!rawQty || !rawQty.trim()) {
    return { qty: 1, unit: unitFallback };
  }
  const m = rawQty.trim().match(/^(\d+(?:\.\d+)?)\s*([a-zA-Z]+)?$/);
  if (m) {
    const num = Number(m[1]);
    return {
      qty: Number.isFinite(num) && num > 0 ? num : 1,
      unit: rawUnit?.trim().toLowerCase() || m[2]?.toLowerCase() || 'pcs',
    };
  }
  const fallbackNum = parseFloat(rawQty);
  return {
    qty: Number.isFinite(fallbackNum) && fallbackNum > 0 ? fallbackNum : 1,
    unit: unitFallback,
  };
}

function normalizeCondition(raw: string | undefined): StockCondition {
  const v = (raw ?? '').trim().toLowerCase();
  if (v.startsWith('use') || v.includes('old') || v.includes('second')) return 'used';
  if (v.startsWith('refurb') || v.includes('rewound') || v.includes('recond')) return 'refurbished';
  return 'new';
}

function holderExists(holderId: string): boolean {
  const db = getDb();
  const row = db.prepare('SELECT id FROM holders WHERE id = ?').get(holderId);
  return Boolean(row);
}

function formatStockRow(r: StockJoinedRow) {
  return {
    id: r.id,
    holderId: r.holder_id,
    partId: r.part_id,
    rawName: r.raw_name,
    qty: r.qty,
    unit: r.unit,
    condition: r.condition,
    surplusOnly: Boolean(r.surplus_only),
    lastConfirmedAt: r.last_confirmed_at,
    source: r.source,
    humanConfirmed: Boolean(r.human_confirmed),
    simulated: Boolean(r.simulated),
    canonicalCode: r.canonical_code,
    partName: r.part_name,
    family: r.family ?? 'other',
  };
}

export const stockRouter = Router();

stockRouter.get('/holders/:id/stock', (req: Request, res: Response) => {
  const holderId = String(req.params.id);
  if (!holderExists(holderId)) {
    res.status(404).json({ error: 'Holder not found' });
    return;
  }

  const db = getDb();
  const rows = db
    .prepare(
      `
      SELECT
        s.*, p.canonical_code, p.name AS part_name, p.family
      FROM stock s
      LEFT JOIN parts p ON p.id = s.part_id
      WHERE s.holder_id = ?
      ORDER BY s.last_confirmed_at DESC
    `
    )
    .all(holderId) as StockJoinedRow[];

  res.json({
    holderId,
    items: rows.map(formatStockRow),
  });
});

stockRouter.post('/holders/:id/stock', (req: Request, res: Response) => {
  const holderId = String(req.params.id);
  if (!holderExists(holderId)) {
    res.status(404).json({ error: 'Holder not found' });
    return;
  }

  const parsed = addStockSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid stock item',
      details: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const { raw_name, qty, unit, condition, surplus_only } = parsed.data;
  const partsCatalog = loadPartsCatalog();
  const mapping = mapRawNameToPart(raw_name, partsCatalog);
  const id = `s-${crypto.randomUUID().slice(0, 8)}`;
  const nowIso = new Date().toISOString();

  const db = getDb();
  db.prepare(
    `
    INSERT INTO stock (
      id, holder_id, part_id, raw_name, qty, unit, condition,
      surplus_only, last_confirmed_at, source, human_confirmed, simulated
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'manual', 1, 1)
  `
  ).run(
    id,
    holderId,
    mapping.matchedPartId,
    raw_name,
    qty,
    unit.toLowerCase(),
    condition,
    surplus_only ? 1 : 0,
    nowIso
  );

  const created = db
    .prepare(
      `
      SELECT s.*, p.canonical_code, p.name AS part_name, p.family
      FROM stock s LEFT JOIN parts p ON p.id = s.part_id
      WHERE s.id = ?
    `
    )
    .get(id) as StockJoinedRow;

  res.status(201).json({
    item: formatStockRow(created),
    mapping,
  });
});

stockRouter.post('/stock/:id/confirm', (req: Request, res: Response) => {
  const stockId = String(req.params.id);
  const db = getDb();
  const nowIso = new Date().toISOString();

  const info = db
    .prepare('UPDATE stock SET last_confirmed_at = ?, human_confirmed = 1 WHERE id = ?')
    .run(nowIso, stockId);

  if (info.changes === 0) {
    res.status(404).json({ error: 'Stock item not found' });
    return;
  }

  const updated = db
    .prepare(
      `
      SELECT s.*, p.canonical_code, p.name AS part_name, p.family
      FROM stock s LEFT JOIN parts p ON p.id = s.part_id
      WHERE s.id = ?
    `
    )
    .get(stockId) as StockJoinedRow;

  res.json({ item: formatStockRow(updated) });
});

stockRouter.post(
  '/holders/:id/stock/upload',
  upload.single('file'),
  (req: Request, res: Response) => {
    const holderId = String(req.params.id);
    if (!holderExists(holderId)) {
      res.status(404).json({ error: 'Holder not found' });
      return;
    }

    let csvText = '';
    if (req.file?.buffer) {
      csvText = req.file.buffer.toString('utf8');
    } else if (typeof req.body?.csv === 'string') {
      csvText = req.body.csv;
    }

    if (!csvText.trim()) {
      res.status(400).json({ error: 'Upload a non-empty CSV file.' });
      return;
    }

    const parsed = Papa.parse<Record<string, string>>(csvText, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim(),
    });

    const headers = parsed.meta.fields ?? [];
    const qtyCol = findHeader(headers, ['qty', 'quantity', 'count', 'stock', 'avail', 'bal', 'onhand', 'nos']);
    // PapaParse promotes the first inventory row to headers on headerless name/quantity input.
    // Keep arbitrary text labels valid, but reject a quantity such as "4" or "4 pcs".
    const firstRowIsStock = !qtyCol && /^\d+(?:\.\d+)?\s*[a-z]*$/i.test(headers[1] ?? '');
    if (headers.length === 0 || parsed.data.length === 0 || firstRowIsStock) {
      res.status(400).json({ error: 'CSV must include a header row and at least one data row.' });
      return;
    }

    // Flexible messy column detection
    const nameCol =
      findHeader(headers, [
        'rawname', 'partname', 'itemdesc', 'description', 'desc',
        'material', 'item', 'part', 'title', 'spare', 'name',
      ]) ?? headers[0];
    const unitCol = findHeader(headers, ['unit', 'uom', 'units']);
    const condCol = findHeader(headers, ['condition', 'cond', 'state', 'status']);

    const partsCatalog = loadPartsCatalog();

    const previewRows = parsed.data
      .slice(0, 500)
      .map((row, index) => {
        const rawName = String(row[nameCol] ?? '').trim();
        if (!rawName) return null;

        const { qty, unit } = parseQtyAndUnit(
          qtyCol ? row[qtyCol] : undefined,
          unitCol ? row[unitCol] : undefined
        );
        const condition = normalizeCondition(condCol ? row[condCol] : undefined);
        const mapping = mapRawNameToPart(rawName, partsCatalog);

        return {
          rowNumber: index + 1,
          raw_name: rawName,
          qty,
          unit,
          condition,
          normalized: mapping.normalized,
          part_id: mapping.matchedPartId,
          canonicalCode: mapping.canonicalCode,
          matchKind: mapping.matchKind,
          confidence: mapping.confidence,
          warning: mapping.warning,
          include: true,
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);

    res.json({
      previewOnly: true,
      columnsDetected: {
        name: nameCol,
        qty: qtyCol,
        unit: unitCol,
        condition: condCol,
      },
      rowCount: previewRows.length,
      rows: previewRows,
    });
  }
);

stockRouter.post('/holders/:id/stock/upload/commit', (req: Request, res: Response) => {
  const holderId = String(req.params.id);
  if (!holderExists(holderId)) {
    res.status(404).json({ error: 'Holder not found' });
    return;
  }

  const parsed = commitCsvSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid CSV commit payload',
      details: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const db = getDb();
  const validPartIds = new Set(
    (db.prepare('SELECT id FROM parts').all() as Array<{ id: string }>).map((p) => p.id)
  );
  const nowIso = new Date().toISOString();
  const insertedIds: string[] = [];

  const insertTx = db.transaction(() => {
    const stmt = db.prepare(
      `
      INSERT INTO stock (
        id, holder_id, part_id, raw_name, qty, unit, condition,
        surplus_only, last_confirmed_at, source, simulated
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, 'csv', 1)
    `
    );

    for (const row of parsed.data.rows) {
      const safePartId = row.part_id && validPartIds.has(row.part_id) ? row.part_id : null;
      const id = `s-${crypto.randomUUID().slice(0, 8)}`;
      stmt.run(id, holderId, safePartId, row.raw_name, row.qty, row.unit.toLowerCase(), row.condition, nowIso);
      insertedIds.push(id);
    }
  });

  insertTx();

  res.status(201).json({
    insertedCount: insertedIds.length,
    insertedIds,
  });
});

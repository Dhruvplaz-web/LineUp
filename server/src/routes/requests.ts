import { Router, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import { getDb } from '../db.js';
import { runSearchQuery } from '../lib/searchService.js';
import type { Estate, HolderType, RequestStatus, TargetStatus, Urgency } from '../types.js';

const HINGNA = { lat: 21.1, lng: 78.99 };

const createRequestSchema = z.object({
  query: z.string().trim().min(1, 'Part query is required').max(120),
  urgency: z.enum(['normal', 'line_down']).default('line_down'),
  lat: z.coerce.number().min(-90).max(90).default(HINGNA.lat),
  lng: z.coerce.number().min(-180).max(180).default(HINGNA.lng),
});

const respondSchema = z.object({
  holderId: z.string().trim().min(1),
  action: z.enum(['accept', 'decline']),
  etaMin: z.coerce.number().int().min(1).max(480).optional(),
  dispatchTerms: z.enum(['loan_48h', 'direct_sale', 'mutual_swap']).optional(),
});

interface RequestRow {
  id: string;
  engineer_id: string;
  part_query: string;
  req_lat: number | null;
  req_lng: number | null;
  matched_part_id: string | null;
  urgency: Urgency;
  status: RequestStatus;
  created_at: string;
  first_quote_at: string | null;
  accepted_holder_id: string | null;
  accepted_at: string | null;
  delivered_at: string | null;
  dispatch_terms: string | null;
  gate_pass_id: string | null;
  pickup_code: string | null;
  simulated: number;
  matched_canonical_code: string | null;
}

interface TargetJoinedRow {
  id: string;
  request_id: string;
  holder_id: string;
  stock_id: string | null;
  status: TargetStatus;
  responded_at: string | null;
  eta_min: number | null;
  holder_name: string;
  holder_type: HolderType;
  estate: Estate;
  trust_score: number;
  verified: number;
  avg_response_min: number;
  contact_phone: string;
  raw_name: string | null;
  qty: number | null;
  unit: string | null;
  canonical_code: string | null;
}

function formatRequestResponse(requestId: string, viewer: Request['personaId']) {
  const db = getDb();
  const reqRow = db
    .prepare(
      `
      SELECT r.*, p.canonical_code AS matched_canonical_code
      FROM requests r
      LEFT JOIN parts p ON p.id = r.matched_part_id
      WHERE r.id = ?
    `
    )
    .get(requestId) as RequestRow | undefined;

  if (!reqRow) return null;

  const targetRows = db
    .prepare(
      `
      SELECT
        t.id, t.request_id, t.holder_id, t.stock_id, t.status, t.responded_at, t.eta_min,
        h.name AS holder_name, h.type AS holder_type, h.estate, h.trust_score,
        h.verified, h.avg_response_min, h.contact_phone,
        s.raw_name, s.qty, s.unit,
        p.canonical_code
      FROM request_targets t
      JOIN holders h ON h.id = t.holder_id
      LEFT JOIN stock s ON s.id = t.stock_id
      LEFT JOIN parts p ON p.id = s.part_id
      WHERE t.request_id = ?
      ORDER BY t.id ASC
    `
    )
    .all(requestId) as TargetJoinedRow[];

  // The demo identifies roles only. It cannot distinguish individual engineers.
  const isRequestingEngineer = viewer === 'engineer' && reqRow.engineer_id === viewer;
  const targets = targetRows.map((t) => {
    const revealPhone =
      isRequestingEngineer &&
      reqRow.status === 'accepted' &&
      reqRow.accepted_holder_id === t.holder_id &&
      t.status === 'accepted';
    return {
      id: t.id,
      holderId: t.holder_id,
      holderName: t.holder_name,
      holderType: t.holder_type,
      estate: t.estate,
      trustScore: t.trust_score,
      verified: Boolean(t.verified),
      avgResponseMin: t.avg_response_min,
      stockId: t.stock_id,
      rawName: t.raw_name,
      canonicalCode: t.canonical_code,
      qty: t.qty,
      unit: t.unit,
      status: t.status,
      respondedAt: t.responded_at,
      etaMin: t.eta_min,
      contactHidden: !revealPhone,
      contactPhone: revealPhone ? t.contact_phone : 'Hidden until accepted',
    };
  });

  const acceptedTarget = targets.find((t) => t.status === 'accepted') ?? null;

  return {
    id: reqRow.id,
    engineerId: reqRow.engineer_id,
    partQuery: reqRow.part_query,
    matchedPartId: reqRow.matched_part_id,
    matchedCanonicalCode: reqRow.matched_canonical_code,
    urgency: reqRow.urgency,
    status: reqRow.status,
    createdAt: reqRow.created_at,
    firstQuoteAt: reqRow.first_quote_at,
    acceptedHolderId: reqRow.accepted_holder_id,
    acceptedAt: reqRow.accepted_at,
    deliveredAt: reqRow.delivered_at,
    dispatchTerms: reqRow.dispatch_terms,
    gatePassId: reqRow.gate_pass_id,
    pickupCode: reqRow.pickup_code,
    simulated: Boolean(reqRow.simulated),
    targets,
    acceptedHolder: acceptedTarget,
  };
}

export const requestsRouter = Router();

requestsRouter.get('/holders', (_req: Request, res: Response) => {
  const db = getDb();
  const rows = db
    .prepare(
      `
      SELECT id, name, type, estate, lat, lng, trust_score, verified, avg_response_min, simulated
      FROM holders
      ORDER BY estate = 'Hingna' DESC, name ASC
    `
    )
    .all() as Array<{
    id: string;
    name: string;
    type: HolderType;
    estate: Estate;
    lat: number;
    lng: number;
    trust_score: number;
    verified: number;
    avg_response_min: number;
    simulated: number;
  }>;

  res.json({
    holders: rows.map((h) => ({
      id: h.id,
      name: h.name,
      type: h.type,
      estate: h.estate,
      lat: h.lat,
      lng: h.lng,
      trustScore: h.trust_score,
      verified: Boolean(h.verified),
      avgResponseMin: h.avg_response_min,
      simulated: Boolean(h.simulated),
    })),
  });
});

requestsRouter.post('/requests', (req: Request, res: Response) => {
  const parsed = createRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid request payload',
      details: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const { query, urgency, lat, lng } = parsed.data;
  const search = runSearchQuery({ q: query, lat, lng, urgency });

  // Deduplicate by holder so line_down targets 3 DISTINCT holders
  const maxTargets = urgency === 'line_down' ? 3 : 1;
  const seenHolders = new Set<string>();
  const chosenTargets = search.rescueRanked.filter((item) => {
    if (item.qty <= 0 || seenHolders.has(item.holderId)) return false;
    seenHolders.add(item.holderId);
    return true;
  }).slice(0, maxTargets);

  if (chosenTargets.length === 0) {
    res.status(404).json({
      error: 'No in-stock holders matched this query. Try broadening your search.',
    });
    return;
  }

  const db = getDb();
  const requestId = `req-${crypto.randomUUID().slice(0, 8)}`;
  const nowIso = new Date().toISOString();
  const matchedPartId =
    search.exact[0]?.partId ?? search.rescueRanked[0]?.partId ?? null;

  const createTx = db.transaction(() => {
    db.prepare(
      `
      INSERT INTO requests (
        id, engineer_id, part_query, matched_part_id, urgency, req_lat, req_lng, status, created_at, simulated
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'open', ?, 1)
    `
    ).run(requestId, req.personaId, query, matchedPartId, urgency, lat, lng, nowIso);

    const insertTarget = db.prepare(
      `
      INSERT INTO request_targets (
        id, request_id, holder_id, stock_id, status, eta_min, simulated
      ) VALUES (?, ?, ?, ?, 'pinged', ?, 1)
    `
    );

    chosenTargets.forEach((item, index) => {
      insertTarget.run(
        `${requestId}-t${index + 1}`,
        requestId,
        item.holderId,
        item.stockId,
        item.etaMin
      );
    });
  });

  createTx();

  res.status(201).json(formatRequestResponse(requestId, req.personaId));
});

requestsRouter.get('/requests', (req: Request, res: Response) => {
  const holderId = typeof req.query.holderId === 'string' ? req.query.holderId.trim() : '';
  const db = getDb();

  // An empty or repeated inbox filter must never fall through to the full list.
  if (req.query.holderId !== undefined) {
    if (!holderId) {
      res.json({ items: [] });
      return;
    }
    const rows = db
      .prepare(
        `
        SELECT
          t.id AS target_id,
          t.request_id,
          t.holder_id,
          t.stock_id,
          t.status AS target_status,
          t.responded_at,
          t.eta_min,
          r.part_query,
          r.urgency,
          r.status AS request_status,
          r.created_at,
          r.first_quote_at,
          s.raw_name,
          s.qty,
          s.unit,
          p.canonical_code
        FROM request_targets t
        JOIN requests r ON r.id = t.request_id
        LEFT JOIN stock s ON s.id = t.stock_id
        LEFT JOIN parts p ON p.id = s.part_id
        WHERE t.holder_id = ?
        ORDER BY r.created_at DESC
      `
      )
      .all(holderId) as Array<{
      target_id: string;
      request_id: string;
      holder_id: string;
      stock_id: string | null;
      target_status: TargetStatus;
      responded_at: string | null;
      eta_min: number | null;
      part_query: string;
      urgency: Urgency;
      request_status: RequestStatus;
      created_at: string;
      first_quote_at: string | null;
      raw_name: string | null;
      qty: number | null;
      unit: string | null;
      canonical_code: string | null;
    }>;

    res.json({
      items: rows.map((row) => ({
        targetId: row.target_id,
        requestId: row.request_id,
        holderId: row.holder_id,
        stockId: row.stock_id,
        targetStatus: row.target_status,
        respondedAt: row.responded_at,
        etaMin: row.eta_min,
        partQuery: row.part_query,
        urgency: row.urgency,
        requestStatus: row.request_status,
        createdAt: row.created_at,
        firstQuoteAt: row.first_quote_at,
        rawName: row.raw_name,
        canonicalCode: row.canonical_code,
        qty: row.qty,
        unit: row.unit,
      })),
    });
    return;
  }

  const allIds = db
    .prepare('SELECT id FROM requests ORDER BY created_at DESC LIMIT 50')
    .all() as Array<{ id: string }>;
  res.json({
    requests: allIds
      .map((row) => formatRequestResponse(row.id, req.personaId))
      .filter((item): item is NonNullable<typeof item> => item !== null),
  });
});

requestsRouter.get('/requests/:id', (req: Request, res: Response) => {
  const payload = formatRequestResponse(String(req.params.id), req.personaId);
  if (!payload) {
    res.status(404).json({ error: 'Request not found' });
    return;
  }
  res.json(payload);
});

requestsRouter.post('/requests/:id/respond', (req: Request, res: Response) => {
  const parsed = respondSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid response payload',
      details: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const requestId = String(req.params.id);
  const { holderId, action, etaMin, dispatchTerms } = parsed.data;
  const db = getDb();
  const nowIso = new Date().toISOString();

  type Outcome =
    | { ok: true }
    | { ok: false; status: number; error: string };

  const respondTx = db.transaction((): Outcome => {
    const reqRow = db
      .prepare('SELECT id, status, first_quote_at FROM requests WHERE id = ?')
      .get(requestId) as { id: string; status: RequestStatus; first_quote_at: string | null } | undefined;

    if (!reqRow) {
      return { ok: false, status: 404, error: 'Request not found' };
    }

    const targetRow = db
      .prepare('SELECT id, status, eta_min FROM request_targets WHERE request_id = ? AND holder_id = ?')
      .get(requestId, holderId) as { id: string; status: TargetStatus; eta_min: number | null } | undefined;

    if (!targetRow) {
      return { ok: false, status: 404, error: 'Holder was not targeted on this request' };
    }

    if (reqRow.status !== 'open') {
      return {
        ok: false,
        status: 409,
        error: 'Request already closed — another holder responded first.',
      };
    }

    if (targetRow.status !== 'pinged') {
      return {
        ok: false,
        status: 409,
        error: `This holder already has status "${targetRow.status}".`,
      };
    }

    if (action === 'accept') {
      const finalEta = etaMin ?? targetRow.eta_min ?? 20;
      const finalTerms = dispatchTerms ?? 'loan_48h';
      const gatePassId = `GP-${crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 5)}`;
      const pickupCode = `PK-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      // First accept wins: close all other pinged targets as no_response
      db.prepare(
        `UPDATE request_targets SET status = 'accepted', responded_at = ?, eta_min = ? WHERE id = ?`
      ).run(nowIso, finalEta, targetRow.id);

      db.prepare(
        `UPDATE request_targets SET status = 'no_response', responded_at = ? WHERE request_id = ? AND id != ? AND status = 'pinged'`
      ).run(nowIso, requestId, targetRow.id);

      db.prepare(
        `
        UPDATE requests
        SET status = 'accepted',
            accepted_holder_id = ?,
            accepted_at = ?,
            dispatch_terms = ?,
            gate_pass_id = ?,
            pickup_code = ?,
            first_quote_at = COALESCE(first_quote_at, ?)
        WHERE id = ?
      `
      ).run(holderId, nowIso, finalTerms, gatePassId, pickupCode, nowIso, requestId);
    } else {
      db.prepare(
        `UPDATE request_targets SET status = 'declined', responded_at = ? WHERE id = ?`
      ).run(nowIso, targetRow.id);

      db.prepare(
        `UPDATE requests SET first_quote_at = COALESCE(first_quote_at, ?) WHERE id = ?`
      ).run(nowIso, requestId);

      const remaining = (
        db
          .prepare(
            `SELECT COUNT(*) AS c FROM request_targets WHERE request_id = ? AND status = 'pinged'`
          )
          .get(requestId) as { c: number }
      ).c;

      if (remaining === 0) {
        db.prepare(`UPDATE requests SET status = 'expired' WHERE id = ?`).run(requestId);
      }
    }

    return { ok: true };
  });

  const outcome = respondTx();
  if (!outcome.ok) {
    res.status(outcome.status).json({ error: outcome.error });
    return;
  }

  res.json(formatRequestResponse(requestId, req.personaId));
});

const expandSchema = z.object({
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
});

function expandRequest(requestId: string, location: z.infer<typeof expandSchema>, viewer: Request['personaId']) {
  const db = getDb();
  // Serialize selection and insertion so concurrent waves cannot reuse targets or reopen a closed request.
  return db.transaction(() => {
    const request = db.prepare(`
      SELECT part_query, urgency, status, req_lat, req_lng FROM requests WHERE id = ?
    `).get(requestId) as Pick<RequestRow, 'part_query' | 'urgency' | 'status' | 'req_lat' | 'req_lng'> | undefined;

    if (!request) return { status: 404, body: { error: 'Request not found' } };
    if (request.status === 'accepted' || request.status === 'cancelled') {
      return { status: 409, body: { error: `Cannot expand a ${request.status} request.` } };
    }

    const targets = db.prepare('SELECT holder_id FROM request_targets WHERE request_id = ?')
      .all(requestId) as Array<{ holder_id: string }>;
    const seen = new Set(targets.map((target) => target.holder_id));
    // Legacy requests have NULL origins. Fall back to Hingna for each missing coordinate.
    const search = runSearchQuery({
      q: request.part_query,
      lat: location.lat ?? request.req_lat ?? HINGNA.lat,
      lng: location.lng ?? request.req_lng ?? HINGNA.lng,
      urgency: request.urgency,
    });
    const nextHolders = search.rescueRanked.filter((item) => {
      if (item.qty <= 0 || seen.has(item.holderId)) return false;
      seen.add(item.holderId);
      return true;
    }).slice(0, 5);

    if (!nextHolders.length) {
      return { status: 404, body: { error: 'No additional unpinged holders match this part right now.' } };
    }

    const insertTarget = db.prepare(`
      INSERT INTO request_targets (
        id, request_id, holder_id, stock_id, status, eta_min, simulated
      ) VALUES (?, ?, ?, ?, 'pinged', ?, 1)
    `);
    nextHolders.forEach((item, offset) => {
      insertTarget.run(
        `${requestId}-t${targets.length + offset + 1}`,
        requestId,
        item.holderId,
        item.stockId,
        item.etaMin
      );
    });
    db.prepare("UPDATE requests SET status = 'open' WHERE id = ?").run(requestId);
    return { status: 200, body: { ...formatRequestResponse(requestId, viewer), addedCount: nextHolders.length } };
  }).immediate();
}

requestsRouter.post('/requests/:id/expand', (req: Request, res: Response) => {
  const parsed = expandSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid location payload' });
    return;
  }

  const result = expandRequest(String(req.params.id), parsed.data, req.personaId);
  res.status(result.status).json(result.body);
});

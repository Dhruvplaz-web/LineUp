import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { getDb, seedDatabase } from '../db.js';
import { haversineKm } from '../matcher/index.js';
import { ESTATE_COORDS } from '../types.js';

const DEFAULT_BASELINE_EXTERNAL_HOURS = 6; // Clearly labeled assumption: typical out-of-estate sourcing time
const CLUSTER_RADIUS_KM = 10;

const downtimeCostSchema = z.object({
  downtimeCostPerHour: z.coerce.number().int().min(10_000).max(2_000_000),
});

const baselineHoursSchema = z.object({
  baselineExternalHours: z.coerce.number().min(0.5).max(48),
});

function getNumericSetting(key: string, fallback: number): number {
  const db = getDb();
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined;
  const val = Number(row?.value ?? fallback);
  return Number.isFinite(val) && val > 0 ? val : fallback;
}

function getDowntimeCostPerHour(): number {
  return getNumericSetting('downtime_cost_per_hour', 150000);
}

function getBaselineExternalHours(): number {
  return getNumericSetting('baseline_external_hours', DEFAULT_BASELINE_EXTERNAL_HOURS);
}

function computeMedian(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const raw = sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  return Number(raw.toFixed(1));
}

export const adminRouter = Router();

adminRouter.get('/impact', (_req: Request, res: Response) => {
  const db = getDb();
  const downtimeCostPerHour = getDowntimeCostPerHour();
  const baselineExternalHours = getBaselineExternalHours();

  const requests = db
    .prepare(
      `
      SELECT
        r.id,
        r.urgency,
        r.status,
        r.created_at,
        r.first_quote_at,
        r.accepted_at,
        r.delivered_at,
        r.accepted_holder_id,
        h.type AS accepted_holder_type,
        h.estate AS accepted_holder_estate,
        t.eta_min AS accepted_eta_min
      FROM requests r
      LEFT JOIN holders h ON h.id = r.accepted_holder_id
      LEFT JOIN request_targets t
        ON t.request_id = r.id AND t.holder_id = r.accepted_holder_id AND t.status = 'accepted'
    `
    )
    .all() as Array<{
    id: string;
    urgency: string;
    status: string;
    created_at: string;
    first_quote_at: string | null;
    accepted_at: string | null;
    delivered_at: string | null;
    accepted_holder_id: string | null;
    accepted_holder_type: string | null;
    accepted_holder_estate: string | null;
    accepted_eta_min: number | null;
  }>;

  const targetCounts = db
    .prepare(
      `
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status IN ('accepted', 'declined') THEN 1 ELSE 0 END) AS responded,
        SUM(CASE WHEN status = 'no_response' THEN 1 ELSE 0 END) AS closed_by_winner
      FROM request_targets
    `
    )
    .get() as { total: number; responded: number | null; closed_by_winner: number | null };

  const totalRequests = requests.length;
  const acceptedRequests = requests.filter((r) => r.status === 'accepted');
  const statusBreakdown = {
    open: requests.filter((r) => r.status === 'open').length,
    accepted: acceptedRequests.length,
    expired: requests.filter((r) => r.status === 'expired').length,
    cancelled: requests.filter((r) => r.status === 'cancelled').length,
  };

  // Time to first quote: ONLY requests with at least one accept (pending/expired excluded)
  const firstQuoteDurations = acceptedRequests
    .filter((r) => r.first_quote_at)
    .map((r) => Math.max(0, (Date.parse(r.first_quote_at!) - Date.parse(r.created_at)) / 60_000));
  const avgMinutesToFirstQuote = firstQuoteDurations.length
    ? Number((firstQuoteDurations.reduce((a, b) => a + b, 0) / firstQuoteDurations.length).toFixed(1))
    : null;
  const medianMinutesToFirstQuote = computeMedian(firstQuoteDurations);

  // Request-to-part time (delivered_at if present, else accepted lag + simulated courier ETA)
  const deliveryIsSimulated = acceptedRequests.some((r) => !r.delivered_at);
  const reqToPartMinutes = acceptedRequests.map((r) => {
    if (r.delivered_at) {
      return Math.max(0, (Date.parse(r.delivered_at) - Date.parse(r.created_at)) / 60_000);
    }
    const acceptLagMin = r.accepted_at
      ? Math.max(0, (Date.parse(r.accepted_at) - Date.parse(r.created_at)) / 60_000)
      : 0;
    return acceptLagMin + (r.accepted_eta_min ?? 20);
  });
  const avgRequestToPartMin = reqToPartMinutes.length
    ? Number((reqToPartMinutes.reduce((a, b) => a + b, 0) / reqToPartMinutes.length).toFixed(1))
    : null;

  // Hidden-stock hit rate (honest proxy: accepted rescues fulfilled by non-dealers)
  const hiddenStockHits = acceptedRequests.filter(
    (r) => r.accepted_holder_type && r.accepted_holder_type !== 'dealer'
  ).length;
  const hiddenStockHitRatePct = acceptedRequests.length
    ? Math.round((hiddenStockHits / acceptedRequests.length) * 100)
    : null;

  // Holder response rate: EXCLUDES targets marked 'no_response' (closed because another holder won)
  const respondedCount = targetCounts.responded ?? 0;
  const closedByWinner = targetCounts.closed_by_winner ?? 0;
  const eligibleTargets = Math.max(0, targetCounts.total - closedByWinner);
  const holderResponseRatePct = eligibleTargets > 0
    ? Math.round((respondedCount / eligibleTargets) * 100)
    : null;

  // Estimated downtime hours saved (adjustable baseline assumption vs PartRescue time)
  const downtimeHoursSaved = Number(
    reqToPartMinutes
      .reduce((acc, mins) => acc + Math.max(0, baselineExternalHours - mins / 60), 0)
      .toFixed(1)
  );

  const estimatedValueSavedInr = Math.round(downtimeHoursSaved * downtimeCostPerHour);

  // Per-estate breakdown (holders, stock rows, accepted rescues)
  const estateHolders = db
    .prepare('SELECT estate, COUNT(*) AS holders FROM holders GROUP BY estate')
    .all() as Array<{ estate: string; holders: number }>;
  const estateStock = db
    .prepare(
      'SELECT h.estate, COUNT(s.id) AS stock_rows FROM holders h LEFT JOIN stock s ON s.holder_id = h.id GROUP BY h.estate'
    )
    .all() as Array<{ estate: string; stock_rows: number }>;
  const stockByEstate = new Map(estateStock.map((e) => [e.estate, e.stock_rows]));
  const rescuesByEstate = new Map<string, number>();
  for (const r of acceptedRequests) {
    if (r.accepted_holder_estate) {
      rescuesByEstate.set(r.accepted_holder_estate, (rescuesByEstate.get(r.accepted_holder_estate) ?? 0) + 1);
    }
  }
  const estateBreakdown = estateHolders
    .map((e) => ({
      estate: e.estate,
      holders: e.holders,
      stockRows: stockByEstate.get(e.estate) ?? 0,
      acceptedRescues: rescuesByEstate.get(e.estate) ?? 0,
    }))
    .sort((a, b) => b.holders - a.holders);

  res.json({
    simulated: true,
    assumptions: {
      baselineExternalHours,
      downtimeCostPerHour,
      deliveryIsSimulated,
      hiddenStockDefinition: 'Proxy: accepted rescues from non-dealers (factory store, repair shop, closed unit)',
      note: 'All figures are estimates using simulated requests and adjustable assumptions.',
    },
    counts: {
      totalRequests,
      acceptedRequests: acceptedRequests.length,
      pendingRequestsCount: statusBreakdown.open,
      statusBreakdown,
      totalTargets: targetCounts.total,
      eligibleTargets,
      closedByWinnerTargets: closedByWinner,
      respondedTargets: respondedCount,
      holdersActive: (db.prepare('SELECT COUNT(*) AS c FROM holders').get() as { c: number }).c,
      stockRows: (db.prepare('SELECT COUNT(*) AS c FROM stock').get() as { c: number }).c,
    },
    estateBreakdown,
    metrics: {
      avgMinutesToFirstQuote,
      medianMinutesToFirstQuote,
      avgRequestToPartMin,
      hiddenStockHitRatePct,
      holderResponseRatePct,
      downtimeHoursSaved,
      idleStockUsedCount: acceptedRequests.length,
      hiddenStockHits,
      estimatedValueSavedInr,
    },
  });
});

adminRouter.put('/settings/baseline-hours', (req: Request, res: Response) => {
  const parsed = baselineHoursSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Baseline sourcing hours must be between 0.5 and 48 hours.',
      details: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const db = getDb();
  db.prepare(
    `INSERT OR REPLACE INTO settings (key, value) VALUES ('baseline_external_hours', ?)`
  ).run(String(parsed.data.baselineExternalHours));

  res.json({ baselineExternalHours: parsed.data.baselineExternalHours });
});

adminRouter.put('/settings/downtime-cost', (req: Request, res: Response) => {
  const parsed = downtimeCostSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Downtime cost per hour must be between ₹10,000 and ₹20,00,000.',
      details: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const db = getDb();
  db.prepare(
    `INSERT OR REPLACE INTO settings (key, value) VALUES ('downtime_cost_per_hour', ?)`
  ).run(String(parsed.data.downtimeCostPerHour));

  res.json({ downtimeCostPerHour: parsed.data.downtimeCostPerHour });
});

adminRouter.get('/cluster-risk', (_req: Request, res: Response) => {
  const db = getDb();
  const center = { lat: ESTATE_COORDS.Hingna.lat, lng: ESTATE_COORDS.Hingna.lng };

  const parts = db
    .prepare('SELECT id, canonical_code, family, name FROM parts ORDER BY canonical_code ASC')
    .all() as Array<{ id: string; canonical_code: string; family: string; name: string }>;

  const demandRows = db
    .prepare(
      `
      SELECT matched_part_id AS part_id, COUNT(*) AS demand_count
      FROM requests
      WHERE matched_part_id IS NOT NULL
      GROUP BY matched_part_id
    `
    )
    .all() as Array<{ part_id: string; demand_count: number }>;
  const demandByPart = new Map(demandRows.map((d) => [d.part_id, d.demand_count]));

  const stockRows = db
    .prepare(
      `
      SELECT DISTINCT s.part_id, h.id AS holder_id, h.name AS holder_name, h.type AS holder_type, h.estate, h.lat, h.lng
      FROM stock s
      JOIN holders h ON h.id = s.holder_id
      WHERE s.part_id IS NOT NULL AND s.qty > 0
    `
    )
    .all() as Array<{
    part_id: string;
    holder_id: string;
    holder_name: string;
    holder_type: string;
    estate: string;
    lat: number;
    lng: number;
  }>;

  const holdersByPart = new Map<string, typeof stockRows>();
  for (const row of stockRows) {
    const list = holdersByPart.get(row.part_id) ?? [];
    list.push(row);
    holdersByPart.set(row.part_id, list);
  }

  const evaluated = parts.map((p) => {
    const candidates = holdersByPart.get(p.id) ?? [];
    const nearby = candidates
      .map((c) => ({
        holderId: c.holder_id,
        holderName: c.holder_name,
        holderType: c.holder_type,
        estate: c.estate,
        distanceKm: Number(haversineKm(center, { lat: c.lat, lng: c.lng }).toFixed(2)),
      }))
      .filter((c) => c.distanceKm <= CLUSTER_RADIUS_KM)
      .sort((a, b) => a.distanceKm - b.distanceKm);

    const demandCount = demandByPart.get(p.id) ?? 0;
    const riskLevel = nearby.length === 0 ? 'critical' : nearby.length === 1 ? 'high' : 'low';
    const suggestedAction =
      nearby.length === 0
        ? 'Add local buffer stock at a Hingna champion dealer or pre-agree mutual-aid backup from Butibori/Kalmeshwar.'
        : nearby.length === 1
          ? 'Single-source exposure: onboard a second Hingna holder or sign a shared-buffer standby agreement.'
          : 'Adequate local coverage (>= 2 distinct holders within 10 km).';
    return {
      partId: p.id,
      canonicalCode: p.canonical_code,
      name: p.name,
      family: p.family,
      demandCount,
      holdersWithin10Km: nearby.length,
      nearbyHolders: nearby,
      totalNetworkHolders: candidates.length,
      riskLevel,
      suggestedAction,
    };
  });

  // Primary cluster risk: parts WITH request demand held by <= 1 holder within 10 km
  const atRisk = evaluated
    .filter((p) => p.demandCount > 0 && p.holdersWithin10Km <= 1)
    .sort((a, b) => b.demandCount - a.demandCount || a.holdersWithin10Km - b.holdersWithin10Km);

  // Secondary watchlist: single-source parts in Hingna even before requests arrive
  const singleSourceWatchlist = evaluated
    .filter((p) => p.demandCount === 0 && p.holdersWithin10Km <= 1)
    .sort((a, b) => a.holdersWithin10Km - b.holdersWithin10Km)
    .slice(0, 10);

  // Unmet demand: requests that expired or matched no catalog part inside the network
  const unmetDemand = db
    .prepare(
      `
      SELECT part_query, COUNT(*) AS count, SUM(CASE WHEN status = 'expired' THEN 1 ELSE 0 END) AS expired_count
      FROM requests
      WHERE status = 'expired' OR matched_part_id IS NULL
      GROUP BY lower(trim(part_query))
      ORDER BY count DESC
      LIMIT 8
    `
    )
    .all() as Array<{ part_query: string; count: number; expired_count: number }>;

  res.json({
    center,
    radiusKm: CLUSTER_RADIUS_KM,
    simulated: true,
    atRisk,
    singleSourceWatchlist,
    unmetDemand: unmetDemand.map((u) => ({
      partQuery: u.part_query,
      requestCount: u.count,
      expiredCount: u.expired_count,
    })),
  });
});

adminRouter.post('/demo/reset', (_req: Request, res: Response) => {
  const db = getDb();
  seedDatabase(db, true);

  res.json({
    reset: true,
    holders: (db.prepare('SELECT COUNT(*) AS c FROM holders').get() as { c: number }).c,
    parts: (db.prepare('SELECT COUNT(*) AS c FROM parts').get() as { c: number }).c,
    stock: (db.prepare('SELECT COUNT(*) AS c FROM stock').get() as { c: number }).c,
    requests: (db.prepare('SELECT COUNT(*) AS c FROM requests').get() as { c: number }).c,
  });
});

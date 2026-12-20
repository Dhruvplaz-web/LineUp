import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import express from 'express';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type Database from 'better-sqlite3';

let tmpDir = '';
let server: http.Server;
let baseUrl = '';
let db: Database.Database;

beforeAll(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'partrescue-admin-test-'));
  process.env.DATABASE_PATH = path.join(tmpDir, 'admin.db');

  const { getDb } = await import('../db.js');
  const { adminRouter } = await import('./admin.js');
  db = getDb();

  const app = express();
  app.use(express.json());
  app.use('/api', adminRouter);

  server = app.listen(0);
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${typeof addr === 'object' && addr ? addr.port : 0}`;
});

beforeEach(() => {
  db.exec('DELETE FROM request_targets; DELETE FROM requests;');
  db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('downtime_cost_per_hour', '150000')`).run();
  db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('baseline_external_hours', '6')`).run();
});

afterAll(async () => {
  if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
  try { db.close(); } catch { /* ignore */ }
  if (tmpDir) fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('admin impact metrics & zero-denominator safety', () => {
  it('returns null rates (never NaN/Infinity/0%) on empty data', async () => {
    const res = await fetch(`${baseUrl}/api/impact`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      counts: { totalRequests: number; acceptedRequests: number; eligibleTargets: number };
      metrics: {
        avgMinutesToFirstQuote: number | null;
        medianMinutesToFirstQuote: number | null;
        avgRequestToPartMin: number | null;
        hiddenStockHitRatePct: number | null;
        holderResponseRatePct: number | null;
        downtimeHoursSaved: number;
        estimatedValueSavedInr: number;
      };
    };
    expect(body.counts.totalRequests).toBe(0);
    expect(body.metrics.avgMinutesToFirstQuote).toBeNull();
    expect(body.metrics.medianMinutesToFirstQuote).toBeNull();
    expect(body.metrics.avgRequestToPartMin).toBeNull();
    expect(body.metrics.hiddenStockHitRatePct).toBeNull();
    expect(body.metrics.holderResponseRatePct).toBeNull();
    expect(body.metrics.downtimeHoursSaved).toBe(0);
    expect(body.metrics.estimatedValueSavedInr).toBe(0);
  });

  it('excludes pending requests from quote timing and counts them separately', async () => {
    db.prepare(`INSERT INTO requests (id, engineer_id, part_query, urgency, status, created_at) VALUES ('r-pend', 'engineer', '6205', 'line_down', 'open', '2026-12-20T10:00:00.000Z')`).run();
    db.prepare(`INSERT INTO request_targets (id, request_id, holder_id, status) VALUES ('t-p1', 'r-pend', 'h-01', 'pinged')`).run();

    const body = (await (await fetch(`${baseUrl}/api/impact`)).json()) as {
      counts: { pendingRequestsCount: number; eligibleTargets: number; respondedTargets: number };
      metrics: { avgMinutesToFirstQuote: number | null; holderResponseRatePct: number | null };
    };
    expect(body.counts.pendingRequestsCount).toBe(1);
    expect(body.metrics.avgMinutesToFirstQuote).toBeNull();
    expect(body.counts.eligibleTargets).toBe(1);
    expect(body.counts.respondedTargets).toBe(0);
    expect(body.metrics.holderResponseRatePct).toBe(0);
  });

  it('computes exact mean, median, response rate excluding auto-closed no_response, and savings on mixed fixture', async () => {
    // Request 1: accepted by dealer (h-01), quote in 10m, accept at 10m + 20m ETA = 30m (0.5 hr); 1 winner + 1 declined + 1 no_response
    db.prepare(`INSERT INTO requests (id, engineer_id, part_query, urgency, status, created_at, first_quote_at, accepted_holder_id, accepted_at) VALUES ('r-1', 'engineer', '6205-ZZ', 'line_down', 'accepted', '2026-12-20T10:00:00.000Z', '2026-12-20T10:10:00.000Z', 'h-01', '2026-12-20T10:10:00.000Z')`).run();
    db.prepare(`INSERT INTO request_targets (id, request_id, holder_id, status, eta_min) VALUES ('t-1a', 'r-1', 'h-01', 'accepted', 20)`).run();
    db.prepare(`INSERT INTO request_targets (id, request_id, holder_id, status) VALUES ('t-1b', 'r-1', 'h-02', 'declined')`).run();
    db.prepare(`INSERT INTO request_targets (id, request_id, holder_id, status) VALUES ('t-1c', 'r-1', 'h-03', 'no_response')`).run();

    // Request 2: accepted by factory_store (h-02, non-dealer -> hidden stock), quote in 20m, delivered_at at +90m (1.5 hr)
    db.prepare(`INSERT INTO requests (id, engineer_id, part_query, urgency, status, created_at, first_quote_at, accepted_holder_id, accepted_at, delivered_at) VALUES ('r-2', 'engineer', 'A42', 'normal', 'accepted', '2026-12-20T10:00:00.000Z', '2026-12-20T10:20:00.000Z', 'h-02', '2026-12-20T10:20:00.000Z', '2026-12-20T11:30:00.000Z')`).run();
    db.prepare(`INSERT INTO request_targets (id, request_id, holder_id, status, eta_min) VALUES ('t-2a', 'r-2', 'h-02', 'accepted', 30)`).run();

    // Request 3: expired (all declined) — must NOT skew accepted time-to-first-quote!
    db.prepare(`INSERT INTO requests (id, engineer_id, part_query, urgency, status, created_at, first_quote_at) VALUES ('r-3', 'engineer', 'Rare custom gear', 'line_down', 'expired', '2026-12-20T10:00:00.000Z', '2026-12-20T12:00:00.000Z')`).run();
    db.prepare(`INSERT INTO request_targets (id, request_id, holder_id, status) VALUES ('t-3a', 'r-3', 'h-04', 'declined')`).run();

    // Eligible targets: 5 total - 1 no_response = 4; responded (accept+decline) = 4 -> 100%!
    const body = (await (await fetch(`${baseUrl}/api/impact`)).json()) as {
      counts: { acceptedRequests: number; eligibleTargets: number; closedByWinnerTargets: number; respondedTargets: number };
      metrics: {
        avgMinutesToFirstQuote: number;
        medianMinutesToFirstQuote: number;
        avgRequestToPartMin: number;
        hiddenStockHitRatePct: number;
        holderResponseRatePct: number;
        downtimeHoursSaved: number;
        estimatedValueSavedInr: number;
      };
    };

    expect(body.counts.acceptedRequests).toBe(2);
    expect(body.counts.closedByWinnerTargets).toBe(1);
    expect(body.counts.eligibleTargets).toBe(4);
    expect(body.counts.respondedTargets).toBe(4);
    expect(body.metrics.holderResponseRatePct).toBe(100);
    expect(body.metrics.avgMinutesToFirstQuote).toBe(15); // (10 + 20) / 2
    expect(body.metrics.medianMinutesToFirstQuote).toBe(15);
    expect(body.metrics.avgRequestToPartMin).toBe(60); // (30 + 90) / 2
    expect(body.metrics.hiddenStockHitRatePct).toBe(50); // 1 non-dealer (h-02) / 2
    // Savings: (6 - 0.5) + (6 - 1.5) = 5.5 + 4.5 = 10.0 hr * 150000 = 1,500,000
    expect(body.metrics.downtimeHoursSaved).toBe(10);
    expect(body.metrics.estimatedValueSavedInr).toBe(1500000);

    // Persisted baseline hours setting adjusts savings cleanly
    const putRes = await fetch(`${baseUrl}/api/settings/baseline-hours`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ baselineExternalHours: 4 }),
    });
    expect(putRes.status).toBe(200);
    const updated = (await (await fetch(`${baseUrl}/api/impact`)).json()) as {
      metrics: { downtimeHoursSaved: number; estimatedValueSavedInr: number };
    };
    // (4 - 0.5) + (4 - 1.5) = 6.0 hr * 150000 = 900,000
    expect(updated.metrics.downtimeHoursSaved).toBe(6);
    expect(updated.metrics.estimatedValueSavedInr).toBe(900000);
  });
});

describe('cluster risk distinct counting, 10 km boundary, and unmet demand', () => {
  it('flags 0 and 1 distinct holders, deduplicates multi-listings, excludes >10km, and keeps unmet demand', async () => {
    // Use disposable test part & holders inside this isolated DB
    db.prepare(`INSERT OR IGNORE INTO parts (id, canonical_code, family, name) VALUES ('p-zero', 'TEST-ZERO', 'bearing', 'Zero Holder Bearing')`).run();
    db.prepare(`INSERT OR IGNORE INTO parts (id, canonical_code, family, name) VALUES ('p-one', 'TEST-ONE', 'bearing', 'One Holder Multi-Listing')`).run();
    db.prepare(`INSERT OR IGNORE INTO parts (id, canonical_code, family, name) VALUES ('p-two', 'TEST-TWO', 'bearing', 'Two Holders Inside 10km')`).run();

    // p-one: h-01 has TWO stock listings of SAME part + h-far is >10 km away (Butibori)
    db.prepare(`INSERT OR IGNORE INTO stock (id, holder_id, part_id, raw_name, qty, unit, last_confirmed_at) VALUES ('s-t1', 'h-01', 'p-one', 'TEST-ONE A', 2, 'pcs', '2026-12-20T00:00:00.000Z')`).run();
    db.prepare(`INSERT OR IGNORE INTO stock (id, holder_id, part_id, raw_name, qty, unit, last_confirmed_at) VALUES ('s-t2', 'h-01', 'p-one', 'TEST-ONE B', 3, 'nos', '2026-12-20T00:00:00.000Z')`).run();
    db.prepare(`INSERT OR IGNORE INTO holders (id, name, type, estate, lat, lng, trust_score, contact_phone) VALUES ('h-far-11km', 'Outside 10km Unit', 'factory_store', 'Butibori', 20.995, 78.99, 80, '000')`).run();
    db.prepare(`INSERT OR IGNORE INTO stock (id, holder_id, part_id, raw_name, qty, unit, last_confirmed_at) VALUES ('s-t3', 'h-far-11km', 'p-one', 'TEST-ONE FAR', 5, 'pcs', '2026-12-20T00:00:00.000Z')`).run();

    // p-two: h-01 AND h-02 both hold it within 10 km -> NOT at risk
    db.prepare(`INSERT OR IGNORE INTO stock (id, holder_id, part_id, raw_name, qty, unit, last_confirmed_at) VALUES ('s-t4', 'h-01', 'p-two', 'TEST-TWO', 1, 'pcs', '2026-12-20T00:00:00.000Z')`).run();
    db.prepare(`INSERT OR IGNORE INTO stock (id, holder_id, part_id, raw_name, qty, unit, last_confirmed_at) VALUES ('s-t5', 'h-02', 'p-two', 'TEST-TWO', 1, 'pcs', '2026-12-20T00:00:00.000Z')`).run();

    // Demand requests
    db.prepare(`INSERT INTO requests (id, engineer_id, part_query, matched_part_id, urgency, status, created_at) VALUES ('rd-0', 'engineer', 'TEST-ZERO', 'p-zero', 'line_down', 'expired', '2026-12-20T10:00:00.000Z')`).run();
    db.prepare(`INSERT INTO requests (id, engineer_id, part_query, matched_part_id, urgency, status, created_at) VALUES ('rd-1', 'engineer', 'TEST-ONE', 'p-one', 'line_down', 'open', '2026-12-20T10:00:00.000Z')`).run();
    db.prepare(`INSERT INTO requests (id, engineer_id, part_query, matched_part_id, urgency, status, created_at) VALUES ('rd-2', 'engineer', 'TEST-TWO', 'p-two', 'line_down', 'open', '2026-12-20T10:00:00.000Z')`).run();
    db.prepare(`INSERT INTO requests (id, engineer_id, part_query, matched_part_id, urgency, status, created_at) VALUES ('rd-un', 'engineer', 'Unmatched Exotic Coupling', NULL, 'line_down', 'open', '2026-12-20T10:00:00.000Z')`).run();

    const risk = (await (await fetch(`${baseUrl}/api/cluster-risk`)).json()) as {
      atRisk: Array<{ partId: string; holdersWithin10Km: number; riskLevel: string; suggestedAction?: string }>;
      unmetDemand: Array<{ partQuery: string; requestCount: number; expiredCount: number }>;
    };

    const zero = risk.atRisk.find((r) => r.partId === 'p-zero');
    expect(zero?.holdersWithin10Km).toBe(0);
    expect(zero?.riskLevel).toBe('critical');
    expect(zero?.suggestedAction).toBeTruthy();

    const one = risk.atRisk.find((r) => r.partId === 'p-one');
    expect(one?.holdersWithin10Km).toBe(1); // deduplicated h-01, excluded h-far-11km!
    expect(one?.riskLevel).toBe('high');

    expect(risk.atRisk.find((r) => r.partId === 'p-two')).toBeUndefined();

    expect(risk.unmetDemand.some((u) => u.partQuery === 'TEST-ZERO' && u.expiredCount === 1)).toBe(true);
    expect(risk.unmetDemand.some((u) => u.partQuery === 'Unmatched Exotic Coupling')).toBe(true);
  });
});

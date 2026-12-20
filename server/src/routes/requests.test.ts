import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import express from 'express';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

let tmpDir = '';
let server: http.Server;
let baseUrl = '';

beforeAll(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'partrescue-test-'));
  process.env.DATABASE_PATH = path.join(tmpDir, 'test.db');

  const { getDb } = await import('../db.js');
  const { searchRouter } = await import('./search.js');
  const { requestsRouter } = await import('./requests.js');
  const { adminRouter } = await import('./admin.js');

  getDb();
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    req.personaId = 'engineer';
    next();
  });
  app.use('/api', searchRouter);
  app.use('/api', requestsRouter);
  app.use('/api', adminRouter);

  server = app.listen(0);
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  baseUrl = `http://127.0.0.1:${port}`;
});

afterAll(async () => {
  if (server) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
  const { getDb } = await import('../db.js');
  try {
    getDb().close();
  } catch {
    // Ignore if already closed
  }
  if (tmpDir) {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

describe('search & request lifecycle', () => {
  it('masks phones on /api/search and exposes freshness + scoreBreakdown + SEZ flag', async () => {
    const res = await fetch(`${baseUrl}/api/search?q=6205+2rs+bearing&lat=21.1&lng=78.99&urgency=line_down`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      rescueRanked: Array<{
        contactHidden: boolean;
        contactPhone: string;
        freshnessStatus: string;
        scoreBreakdown?: Record<string, number>;
        estate: string;
        sezWarning?: boolean;
      }>;
    };
    expect(body.rescueRanked.length).toBeGreaterThanOrEqual(3);
    for (const item of body.rescueRanked) {
      expect(item.contactHidden).toBe(true);
      expect(item.contactPhone).toBe('Hidden until accepted');
      expect(['green', 'amber', 'red']).toContain(item.freshnessStatus);
      expect(item.scoreBreakdown).toBeDefined();
      if (item.estate === 'MIHAN') {
        expect(item.sezWarning).toBe(true);
      }
    }
  });

  it('fans out to 3 distinct holders, reveals phone + gate-pass to winner only, and returns 409 to loser', async () => {
    const createRes = await fetch(`${baseUrl}/api/requests`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ query: '6205 2rs bearing', urgency: 'line_down', lat: 21.1, lng: 78.99 }),
    });
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as {
      id: string;
      status: string;
      targets: Array<{ holderId: string; status: string; contactHidden: boolean; contactPhone: string }>;
    };
    expect(created.status).toBe('open');
    expect(created.targets).toHaveLength(3);
    expect(new Set(created.targets.map((t) => t.holderId)).size).toBe(3);
    for (const t of created.targets) {
      expect(t.contactHidden).toBe(true);
      expect(t.contactPhone).toBe('Hidden until accepted');
    }

    const [winner, loser] = created.targets;
    const acceptRes = await fetch(`${baseUrl}/api/requests/${created.id}/respond`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        holderId: winner.holderId,
        action: 'accept',
        etaMin: 18,
        dispatchTerms: 'loan_48h',
      }),
    });
    expect(acceptRes.status).toBe(200);
    const accepted = (await acceptRes.json()) as {
      status: string;
      dispatchTerms: string;
      gatePassId: string;
      pickupCode: string;
      firstQuoteAt: string | null;
      targets: Array<{ holderId: string; status: string; contactHidden: boolean; contactPhone: string }>;
    };
    expect(accepted.status).toBe('accepted');
    expect(accepted.dispatchTerms).toBe('loan_48h');
    expect(accepted.gatePassId).toMatch(/^GP-[0-9A-F]{5}$/);
    expect(accepted.pickupCode).toMatch(/^PK-[0-9A-F]{4}$/);
    expect(accepted.firstQuoteAt).toBeTruthy();

    const winRow = accepted.targets.find((t) => t.holderId === winner.holderId)!;
    expect(winRow.status).toBe('accepted');
    expect(winRow.contactHidden).toBe(false);
    expect(winRow.contactPhone).not.toBe('Hidden until accepted');

    const others = accepted.targets.filter((t) => t.holderId !== winner.holderId);
    for (const o of others) {
      expect(o.status).toBe('no_response');
      expect(o.contactHidden).toBe(true);
      expect(o.contactPhone).toBe('Hidden until accepted');
    }

    const raceRes = await fetch(`${baseUrl}/api/requests/${created.id}/respond`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ holderId: loser.holderId, action: 'accept', etaMin: 20 }),
    });
    expect(raceRes.status).toBe(409);
  });

  it('transitions request to expired when all pinged holders decline', async () => {
    const createRes = await fetch(`${baseUrl}/api/requests`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ query: '6205 2rs bearing', urgency: 'line_down', lat: 21.1, lng: 78.99 }),
    });
    const created = (await createRes.json()) as {
      id: string;
      targets: Array<{ holderId: string }>;
    };

    let lastStatus = '';
    for (const t of created.targets) {
      const res = await fetch(`${baseUrl}/api/requests/${created.id}/respond`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ holderId: t.holderId, action: 'decline' }),
      });
      expect(res.status).toBe(200);
      const body = (await res.json()) as { status: string; firstQuoteAt: string | null };
      lastStatus = body.status;
      expect(body.firstQuoteAt).toBeTruthy();
    }
    expect(lastStatus).toBe('expired');
  });

  it('locks the 90-second Hingna demo scenario, expand wave, and admin impact update', async () => {
    const searchRes = await fetch(`${baseUrl}/api/search?q=6205+2rs+bearing&lat=21.1&lng=78.99&urgency=line_down`);
    expect(searchRes.status).toBe(200);
    const search = (await searchRes.json()) as {
      exact: Array<{ holderId: string; distanceKm: number; holderType: string }>;
      equivalents: Array<{ holderId: string; distanceKm: number; canonicalCode: string; swapSafety?: { safe: boolean | 'verify' } }>;
    };
    expect(search.exact.every((e) => e.distanceKm > 5)).toBe(true);
    const h01 = search.equivalents.find((e) => e.holderId === 'h-01' && e.canonicalCode === '6205-ZZ');
    expect(h01).toBeDefined();
    expect(h01!.distanceKm).toBeCloseTo(2.97, 1);
    expect(h01!.swapSafety?.safe).toBe('verify');
    const h10 = search.exact.find((e) => e.holderId === 'h-10' && e.holderType === 'closed_unit');
    expect(h10).toBeDefined();
    expect(h10!.distanceKm).toBeCloseTo(8.97, 1);

    // Check expand wave on a new request after all 3 decline
    const reqRes = await fetch(`${baseUrl}/api/requests`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ query: '6205 2rs bearing', urgency: 'line_down', lat: 21.1, lng: 78.99 }),
    });
    const created = (await reqRes.json()) as { id: string; targets: Array<{ holderId: string }> };
    const initialIds = new Set(created.targets.map((t) => t.holderId));
    for (const t of created.targets) {
      await fetch(`${baseUrl}/api/requests/${created.id}/respond`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ holderId: t.holderId, action: 'decline' }),
      });
    }

    const expandRes = await fetch(`${baseUrl}/api/requests/${created.id}/expand`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ lat: 21.1, lng: 78.99 }),
    });
    expect(expandRes.status).toBe(200);
    const expanded = (await expandRes.json()) as {
      status: string;
      addedCount: number;
      targets: Array<{ holderId: string; status: string }>;
    };
    expect(expanded.status).toBe('open');
    expect(expanded.addedCount).toBeGreaterThanOrEqual(1);
    const addedTargets = expanded.targets.filter((t) => !initialIds.has(t.holderId));
    expect(addedTargets.length).toBe(expanded.addedCount);
    expect(addedTargets.every((t) => t.status === 'pinged')).toBe(true);

    // Check Admin impact and unmet demand endpoints reflect live activity
    const impactRes = await fetch(`${baseUrl}/api/impact`);
    expect(impactRes.status).toBe(200);
    const impact = (await impactRes.json()) as {
      simulated: boolean;
      counts: { acceptedRequests: number };
      metrics: { avgMinutesToFirstQuote: number | null; downtimeHoursSaved: number };
    };
    expect(impact.simulated).toBe(true);
    expect(impact.counts.acceptedRequests).toBeGreaterThanOrEqual(1);
    expect(impact.metrics.avgMinutesToFirstQuote).not.toBeNull();
    expect(impact.metrics.downtimeHoursSaved).toBeGreaterThan(0);

    const riskRes = await fetch(`${baseUrl}/api/cluster-risk`);
    expect(riskRes.status).toBe(200);
    const risk = (await riskRes.json()) as { simulated: boolean; unmetDemand?: Array<{ partQuery: string }> };
    expect(risk.simulated).toBe(true);
    expect(Array.isArray(risk.unmetDemand)).toBe(true);
  });
});

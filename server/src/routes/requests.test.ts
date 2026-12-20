import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import express from 'express';
import Database from 'better-sqlite3';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

let tmpDir = '';
let server: http.Server;
let baseUrl = '';
let db: Database.Database;

beforeAll(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'partrescue-test-'));
  process.env.DATABASE_PATH = path.join(tmpDir, 'test.db');

  const { getDb } = await import('../db.js');
  const { searchRouter } = await import('./search.js');
  const { requestsRouter } = await import('./requests.js');
  const { adminRouter } = await import('./admin.js');

  db = getDb();
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const persona = req.header('X-Persona-Id')?.toLowerCase();
    req.personaId = persona === 'holder' || persona === 'admin' ? persona : 'engineer';
    next();
  });
  app.use('/api', searchRouter);
  app.use('/api', requestsRouter);
  app.use('/api', adminRouter);

  server = app.listen(0, '127.0.0.1');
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

describe('request expansion', () => {
  const butibori = { lat: 20.92, lng: 78.95 };
  const hingna = { lat: 21.1, lng: 78.99 };
  type Target = { holderId: string; etaMin: number; status: string };
  type Wave = { id: string; targets: Target[]; addedCount: number };

  async function post(route: string, status: number, body?: object) {
    const response = await fetch(baseUrl + '/api/requests' + route, {
      method: 'POST',
      ...(body && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
    });
    expect(response.status).toBe(status);
    return response.json();
  }

  function create(): Promise<Wave> {
    return post('', 201, { query: '6205 2rs bearing', urgency: 'line_down', ...butibori });
  }

  function origin(id: string) {
    return db.prepare('SELECT req_lat, req_lng FROM requests WHERE id = ?').get(id);
  }

  const summary = ({ holderId, etaMin }: Target) => ({ holderId, etaMin });

  async function expectedWave(request: Wave, location: typeof butibori) {
    const response = await fetch(`${baseUrl}/api/search?q=6205+2rs+bearing&urgency=line_down&lat=${location.lat}&lng=${location.lng}`);
    expect(response.status).toBe(200);
    const { rescueRanked } = await response.json() as { rescueRanked: Target[] };
    const contacted = new Set(request.targets.map((target) => target.holderId));
    return rescueRanked.filter((row) => !contacted.has(row.holderId)).slice(0, 5).map(summary);
  }

  function additions(initial: Wave, expanded: Wave) {
    const contacted = new Set(initial.targets.map((target) => target.holderId));
    return expanded.targets.filter((row) => !contacted.has(row.holderId)).map(summary);
  }

  it('uses the stored Butibori origin instead of Hingna for a bodyless expansion', async () => {
    const request = await create();
    expect(origin(request.id)).toEqual({ req_lat: butibori.lat, req_lng: butibori.lng });
    const expected = await expectedWave(request, butibori);
    expect(expected).not.toEqual(await expectedWave(request, hingna));
    const expanded = await post(`/${request.id}/expand`, 200);
    expect(additions(request, expanded)).toEqual(expected);
  });

  it.each([
    [hingna, hingna],
    [{ lat: 0 }, { lat: 0, lng: butibori.lng }],
    [{ lng: 0 }, { lat: butibori.lat, lng: 0 }],
  ])('honors an explicit override %j without changing the origin', async (override, expected) => {
    const request = await create();
    const expanded = await post(`/${request.id}/expand`, 200, override);
    expect(additions(request, expanded)).toEqual(await expectedWave(request, expected));
    expect(origin(request.id)).toEqual({ req_lat: butibori.lat, req_lng: butibori.lng });
  });

  it('falls back to Hingna for legacy requests without coordinates', async () => {
    const request = await create();
    db.prepare('UPDATE requests SET req_lat = NULL, req_lng = NULL WHERE id = ?').run(request.id);
    const expanded = await post(`/${request.id}/expand`, 200, {});
    expect(additions(request, expanded)).toEqual(await expectedWave(request, hingna));
  });

  it('skips declined and pinged holders across repeated waves, then returns 404 when exhausted', async () => {
    const request = await create();
    const route = `/${request.id}/expand`;
    const holderId = request.targets[0].holderId;
    await post(`/${request.id}/respond`, 200, { holderId, action: 'decline' });
    const first: Wave = await post(route, 200);
    expect(first.addedCount).toBe(5);
    expect(additions(request, first)).toHaveLength(5);
    const last: Wave = await post(route, 200);
    expect(last.addedCount).toBeGreaterThan(0);
    expect(last.addedCount).toBeLessThan(5);
    expect(additions(first, last)).toHaveLength(last.addedCount);
    expect(last.targets.find((t) => t.holderId === holderId)?.status).toBe('declined');
    expect(new Set(last.targets.map((t) => t.holderId)).size).toBe(last.targets.length);
    expect(await post(route, 404)).toEqual({ error: 'No additional unpinged holders match this part right now.' });
    expect(db.prepare('SELECT COUNT(*) AS n FROM request_targets WHERE request_id = ?').get(request.id))
      .toEqual({ n: last.targets.length });
  });

  it.each(['accepted', 'cancelled'])('cannot expand a %s request', async (status) => {
    const request = await create();
    if (status === 'accepted') {
      await post(`/${request.id}/respond`, 200, { holderId: request.targets[0].holderId, action: 'accept' });
    } else {
      db.prepare("UPDATE requests SET status = 'cancelled' WHERE id = ?").run(request.id);
    }
    await post(`/${request.id}/expand`, 409);
    const result = await fetch(`${baseUrl}/api/requests/${request.id}`);
    expect(await result.json()).toMatchObject({ status, targets: expect.any(Array) });
    expect(db.prepare('SELECT COUNT(*) AS n FROM request_targets WHERE request_id = ?').get(request.id))
      .toEqual({ n: request.targets.length });
  });

  it('rejects out-of-range overrides before adding any holders', async () => {
    const request = await create();
    await post(`/${request.id}/expand`, 400, { lat: 91 });
    await post(`/${request.id}/expand`, 400, { lng: -181 });
    expect((await post(`/${request.id}/expand`, 200)).addedCount).toBe(5);
  });
});

describe('request migrations', () => {
  function legacyDb() {
    const legacy = new Database(':memory:');
    legacy.exec(`
      CREATE TABLE requests (id TEXT PRIMARY KEY);
      INSERT INTO requests VALUES ('legacy');
      CREATE TABLE request_targets (id TEXT PRIMARY KEY, request_id TEXT, holder_id TEXT);
      INSERT INTO request_targets VALUES ('t1', 'legacy', 'h-01');
    `);
    return legacy;
  }

  it('adds nullable coordinates once and enforces unique holder pairs after reopening the schema', async () => {
    const { createSchema } = await import('../db.js');
    const legacy = legacyDb();
    try {
      createSchema(legacy);
      const read = legacy.prepare('SELECT id, req_lat, req_lng FROM requests');
      expect(read.get()).toEqual({ id: 'legacy', req_lat: null, req_lng: null });
      legacy.exec('UPDATE requests SET req_lat = 20.92, req_lng = 78.95');
      createSchema(legacy);
      expect(read.get()).toEqual({ id: 'legacy', req_lat: 20.92, req_lng: 78.95 });
      expect(() => legacy.exec("INSERT INTO request_targets VALUES ('t2', 'legacy', 'h-01')"))
        .toThrow(/UNIQUE constraint failed/);
    } finally {
      legacy.close();
    }
  });

  it('reports legacy duplicate pairs and counts without removing any rows', async () => {
    const { createSchema } = await import('../db.js');
    const legacy = legacyDb();
    try {
      legacy.exec("INSERT INTO request_targets VALUES ('t2', 'legacy', 'h-01')");
      const read = legacy.prepare('SELECT * FROM request_targets ORDER BY id');
      const before = read.all();
      expect(() => createSchema(legacy)).toThrow(/Duplicate request targets.*legacy.*h-01.*target_count":2/);
      expect(read.all()).toEqual(before);
    } finally {
      legacy.close();
    }
  });
});

describe('request privacy and competing responses', () => {
  type Target = {
    id: string;
    holderId: string;
    status: string;
    contactHidden: boolean;
    contactPhone: string;
    respondedAt: string | null;
  };
  type Rescue = {
    id: string;
    status: string;
    targets: Target[];
    acceptedHolderId: string | null;
    acceptedHolder: Target | null;
    firstQuoteAt: string | null;
    gatePassId: string | null;
    pickupCode: string | null;
  };

  async function get(path: string, persona = 'engineer') {
    const response = await fetch(`${baseUrl}/api/requests${path}`, {
      headers: { 'X-Persona-Id': persona },
    });
    expect(response.status).toBe(200);
    return response.json();
  }

  async function create(): Promise<Rescue> {
    const response = await fetch(baseUrl + '/api/requests', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'X-Persona-Id': 'engineer' },
      body: JSON.stringify({ query: '6205 2rs bearing', urgency: 'line_down' }),
    });
    expect(response.status).toBe(201);
    const request = await response.json() as Rescue;
    expect(request.targets).toHaveLength(3);
    return request;
  }

  function respond(id: string, holderId: string, action: 'accept' | 'decline' = 'accept') {
    return fetch(`${baseUrl}/api/requests/${id}/respond`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'X-Persona-Id': 'holder' },
      body: JSON.stringify({ holderId, action }),
    });
  }

  function checkPhones(payload: unknown, visibleHolder?: string) {
    const serialized = JSON.stringify(payload);
    const holders = db.prepare('SELECT id, contact_phone FROM holders').all() as
      Array<{ id: string; contact_phone: string }>;
    for (const holder of holders) {
      expect(serialized.includes(holder.contact_phone)).toBe(holder.id === visibleHolder);
    }
  }

  function checkTargets(request: Rescue, visibleHolder?: string) {
    checkPhones(request, visibleHolder);
    for (const target of request.targets) {
      if (target.holderId === visibleHolder) {
        const row = db.prepare('SELECT contact_phone FROM holders WHERE id = ?').get(visibleHolder) as
          { contact_phone: string };
        expect(target.contactHidden).toBe(false);
        expect(target.contactPhone).toBe(row.contact_phone);
        expect(request.acceptedHolder).toEqual(target);
      } else {
        expect(target.contactHidden).toBe(true);
        expect(target.contactPhone).toBe('Hidden until accepted');
      }
    }
  }

  it('masks all phone numbers on creation, detail and list before acceptance', async () => {
    const request = await create();
    expect(request.firstQuoteAt).toBeNull();
    expect(request.acceptedHolder).toBeNull();
    checkTargets(request);
    checkTargets(await get('/' + request.id));
    const list = await get('');
    checkTargets(list.requests.find((row: Rescue) => row.id === request.id));
  });

  it('returns only the selected holder’s own targets and no contacts before or after acceptance', async () => {
    const request = await create();
    async function checkInboxes() {
      for (const target of request.targets) {
        const inbox = await get('?holderId=' + target.holderId, 'holder');
        checkPhones(inbox);
        expect(Object.keys(inbox)).toEqual(['items']);
        const expected = db.prepare(`
          SELECT id FROM request_targets WHERE holder_id = ? ORDER BY id
        `).pluck().all(target.holderId);
        expect(inbox.items.map((item: { targetId: string }) => item.targetId).sort()).toEqual(expected);
        for (const item of inbox.items) {
          expect(item.holderId).toBe(target.holderId);
          expect(item).not.toHaveProperty('targets');
          expect(item).not.toHaveProperty('contactPhone');
          expect(item).not.toHaveProperty('contact_phone');
        }
        for (const other of request.targets) {
          if (other.id !== target.id) expect(JSON.stringify(inbox)).not.toContain(other.id);
        }
      }
    }
    await checkInboxes();
    expect((await respond(request.id, request.targets[0].holderId)).status).toBe(200);
    await checkInboxes();
  });

  it.each(['?holderId=', '?holderId=%20', '?holderId=h-01&holderId=h-02'])(
    'never falls back to the full request list for %s', async (query) => {
      const request = await create();
      expect((await respond(request.id, request.targets[0].holderId)).status).toBe(200);
      const inbox = await get(query, 'holder');
      expect(Object.keys(inbox)).toEqual(['items']);
      expect(inbox.items).toEqual([]);
    }
  );

  it('allows one competing acceptance and preserves the winner, codes and first quote through retries', async () => {
    const request = await create();
    const responses = await Promise.all(request.targets.map((t) => respond(request.id, t.holderId)));
    expect(responses.map((r) => r.status).sort()).toEqual([200, 409, 409]);
    const winnerIndex = responses.findIndex((r) => r.ok);
    const winner = request.targets[winnerIndex].holderId;
    const receipt = await responses[winnerIndex].json() as Rescue;
    checkTargets(receipt);
    const accepted: Rescue = await get('/' + request.id);
    expect(accepted.status).toBe('accepted');
    expect(accepted.acceptedHolderId).toBe(winner);
    expect(accepted.firstQuoteAt).toBeTruthy();
    expect(accepted.gatePassId).toMatch(/^GP-[0-9A-F]{5}$/);
    expect(accepted.pickupCode).toMatch(/^PK-[0-9A-F]{4}$/);
    expect(accepted.gatePassId).toBe(receipt.gatePassId);
    expect(accepted.pickupCode).toBe(receipt.pickupCode);
    expect(accepted.firstQuoteAt).toBe(receipt.firstQuoteAt);
    checkTargets(accepted, winner);
    expect(accepted.targets).toHaveLength(3);
    for (const target of accepted.targets) {
      expect(target.status).toBe(target.holderId === winner ? 'accepted' : 'no_response');
      expect(target.respondedAt).toBeTruthy();
      expect((await respond(request.id, target.holderId)).status).toBe(409);
    }
    expect(await get('/' + request.id)).toEqual(accepted);
    const list = await get('');
    expect(list.requests.find((row: Rescue) => row.id === request.id)).toEqual(accepted);
    expect(db.prepare("SELECT holder_id FROM request_targets WHERE request_id = ? AND status = 'accepted'")
      .pluck().all(request.id)).toEqual([winner]);
  });

  it.each(['holder', 'admin'])('keeps the winning phone masked on %s detail and list reads', async (persona) => {
    const request = await create();
    const winner = request.targets[0].holderId;
    expect((await respond(request.id, winner)).status).toBe(200);
    checkTargets(await get('/' + request.id), winner);
    checkPhones(await get('', persona));
    checkTargets(await get('/' + request.id, persona));
  });

  it('preserves an earlier decline and first_quote_at when a different supplier accepts', async () => {
    const request = await create();
    const [decliner, winner, loser] = request.targets;
    const decline = await respond(request.id, decliner.holderId, 'decline');
    expect(decline.status).toBe(200);
    const first = await decline.json() as Rescue;
    expect(first.firstQuoteAt).toBeTruthy();
    checkTargets(first);
    expect((await respond(request.id, decliner.holderId)).status).toBe(409);
    expect((await respond(request.id, winner.holderId)).status).toBe(200);
    const final: Rescue = await get('/' + request.id);
    expect(final.firstQuoteAt).toBe(first.firstQuoteAt);
    expect(final.targets.find((t) => t.id === decliner.id)).toEqual(first.targets.find((t) => t.id === decliner.id));
    expect(final.targets.find((t) => t.id === loser.id)?.status).toBe('no_response');
    checkTargets(final, winner.holderId);
  });

  it('expires only after all declines, keeping the first quote stable and every contact hidden', async () => {
    const request = await create();
    let firstQuote: string | null = null;
    for (const [index, target] of request.targets.entries()) {
      const response = await respond(request.id, target.holderId, 'decline');
      expect(response.status).toBe(200);
      const current = await response.json() as Rescue;
      firstQuote ??= current.firstQuoteAt;
      expect(firstQuote).toBeTruthy();
      expect(current.firstQuoteAt).toBe(firstQuote);
      expect(current.status).toBe(index === 2 ? 'expired' : 'open');
      expect(current.targets.filter((t) => t.status === 'declined')).toHaveLength(index + 1);
      checkTargets(current);
    }
    expect((await respond(request.id, request.targets[0].holderId)).status).toBe(409);
    const final = await get('/' + request.id);
    expect(final).toMatchObject({
      status: 'expired', firstQuoteAt: firstQuote, acceptedHolderId: null,
      acceptedHolder: null, gatePassId: null, pickupCode: null,
    });
    checkTargets(final);
  });
});

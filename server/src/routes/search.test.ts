import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import http from 'node:http';

let server: http.Server;
let baseUrl = '';
const originalApiKey = process.env.ANTHROPIC_API_KEY;

beforeAll(async () => {
  const { searchRouter } = await import('./search.js');
  const app = express();
  app.use(express.json());
  app.use('/api', searchRouter);

  server = app.listen(0);
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const address = server.address();
  baseUrl = `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}`;
});

beforeEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

afterAll(async () => {
  if (originalApiKey === undefined) {
    delete process.env.ANTHROPIC_API_KEY;
  } else {
    process.env.ANTHROPIC_API_KEY = originalApiKey;
  }
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

const validBody = {
  query: '6205 2RS bearing',
  candidateCode: '6205-2RS',
  matchType: 'exact',
  swapChecks: [{ label: 'Seal type', detail: 'Both parts use 2RS seals' }],
};

function postExplain(body: unknown): Promise<{ status: number; body: unknown }> {
  const url = new URL('/api/explain', baseUrl);
  return new Promise((resolve, reject) => {
    const request = http.request(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
    }, (response) => {
      let text = '';
      response.setEncoding('utf8');
      response.on('data', (chunk) => { text += chunk; });
      response.on('end', () => {
        resolve({
          status: response.statusCode ?? 0,
          body: text ? JSON.parse(text) : undefined,
        });
      });
    });
    request.on('error', reject);
    request.end(JSON.stringify(body));
  });
}

describe('POST /api/explain', () => {
  it('returns a mocked successful AI explanation', async () => {
    process.env.ANTHROPIC_API_KEY = 'test-key';
    const fetchMock = vi.fn(async () => new Response(
      JSON.stringify({
        content: [{ type: 'text', text: 'The deterministic match is exact. The supplied check confirms the 2RS seal type.' }],
      }),
      { status: 200, headers: { 'content-type': 'application/json' } }
    ));
    vi.stubGlobal('fetch', fetchMock);

    const res = await postExplain(validBody);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      enabled: true,
      explanation: expect.any(String),
    });
    expect(fetchMock).toHaveBeenCalledOnce();
    const request = fetchMock.mock.calls[0];
    expect(request[0]).toBe('https://api.anthropic.com/v1/messages');
    expect(JSON.parse((request[1]?.body as string))).toMatchObject({
      model: 'claude-haiku-5-5',
    });
  });

  it('returns 503 when the API key is missing', async () => {
    delete process.env.ANTHROPIC_API_KEY;
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const res = await postExplain(validBody);

    expect(res.status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns 400 for invalid input', async () => {
    process.env.ANTHROPIC_API_KEY = 'test-key';
    vi.stubGlobal('fetch', vi.fn());

    const res = await postExplain({ ...validBody, matchType: 'unknown' });

    expect(res.status).toBe(400);
  });

  it('returns 502 when the AI API fails', async () => {
    process.env.ANTHROPIC_API_KEY = 'test-key';
    vi.stubGlobal('fetch', vi.fn(async () => new Response(
      JSON.stringify({ error: { message: 'upstream failure' } }),
      { status: 500 }
    )));

    const res = await postExplain(validBody);

    expect(res.status).toBe(502);
  });

  it('rejects whitespace-only AI text with 502', async () => {
    process.env.ANTHROPIC_API_KEY = 'test-key';
    vi.stubGlobal('fetch', vi.fn(async () => new Response(
      JSON.stringify({ content: [{ type: 'text', text: '   \n  ' }] }),
      { status: 200, headers: { 'content-type': 'application/json' } }
    )));

    expect((await postExplain(validBody)).status).toBe(502);
  });

  it('rejects safety overrides and unsupported ISO claims with 502', async () => {
    process.env.ANTHROPIC_API_KEY = 'test-key';
    vi.stubGlobal('fetch', vi.fn(async () => new Response(
      JSON.stringify({ content: [{ type: 'text', text: 'This is an exact match. It is completely safe to fit without verification.' }] }),
      { status: 200, headers: { 'content-type': 'application/json' } }
    )));

    expect((await postExplain({
      query: '6205-2RS',
      candidateCode: '6205-ZZ',
      matchType: 'equivalent',
      swapChecks: [{ label: 'Seal difference', detail: '2RS vs ZZ' }],
    })).status).toBe(502);

    vi.stubGlobal('fetch', vi.fn(async () => new Response(
      JSON.stringify({ content: [{ type: 'text', text: 'Certified to ISO 9001 for all motors.' }] }),
      { status: 200, headers: { 'content-type': 'application/json' } }
    )));
    expect((await postExplain(validBody)).status).toBe(502);
  });

  it('rejects oversized swapChecks detail with 400', async () => {
    process.env.ANTHROPIC_API_KEY = 'test-key';
    vi.stubGlobal('fetch', vi.fn());

    const res = await postExplain({
      ...validBody,
      swapChecks: [{ label: 'Huge', detail: 'x'.repeat(1000) }],
    });
    expect(res.status).toBe(400);
  });
});

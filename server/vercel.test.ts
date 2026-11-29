import { describe, it, expect, beforeEach } from 'vitest';
import { vercelRoute } from './vercel.js';
import { ok } from './http.js';

function fakeRes() {
  const res = {
    statusCode: 0,
    body: undefined as unknown,
    headers: {} as Record<string, string>,
    status(code: number) { res.statusCode = code; return res; },
    json(body: unknown) { res.body = body; },
    setHeader(name: string, value: string) { res.headers[name] = value; }
  };
  return res;
}

describe('vercelRoute', () => {
  beforeEach(() => {
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });

  it('answers 503 when the backend is not configured, without calling the handler', async () => {
    let called = false;
    const route = vercelRoute(async () => { called = true; return ok({}); });
    const res = fakeRes();
    await route({ method: 'GET', headers: {}, query: {} }, res);
    expect(res.statusCode).toBe(503);
    expect(res.body).toMatchObject({ error: { code: 'not_configured' } });
    expect(res.headers['Cache-Control']).toBe('no-store');
    expect(called).toBe(false);
  });

  it('rejects oversized bodies before doing any work', async () => {
    const res = fakeRes();
    await vercelRoute(async () => ok({}))({ method: 'POST', headers: { 'content-length': '5000000' }, query: {} }, res);
    expect(res.statusCode).toBe(413);
  });
});

import { describe, it, expect } from 'vitest';
import { ApiClientError, createApiClient } from './apiClient';

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('api client', () => {
  it('sends the bearer token and JSON body', async () => {
    let seen: { url: string; init: RequestInit } | null = null;
    const api = createApiClient({
      getAccessToken: async () => 'tok',
      fetch: (async (url: string, init: RequestInit) => { seen = { url, init }; return jsonResponse(200, { patient: { id: 'p' } }); }) as typeof fetch
    });
    await api.updatePatient('p 1', 3, {} as never);
    expect(seen!.url).toBe('/api/patients/p%201');
    expect(seen!.init.method).toBe('PATCH');
    expect((seen!.init.headers as Record<string, string>).Authorization).toBe('Bearer tok');
    expect(JSON.parse(seen!.init.body as string)).toEqual({ base_version: 3, profile: {} });
  });

  it('maps server errors to ApiClientError with code and details', async () => {
    const api = createApiClient({
      getAccessToken: async () => 'tok',
      fetch: (async () => jsonResponse(409, { error: { code: 'version_conflict', message: 'Changed elsewhere', details: { current: { version: 2 } } } })) as typeof fetch
    });
    await expect(api.getMe()).rejects.toMatchObject({ status: 409, code: 'version_conflict', details: { current: { version: 2 } } });
  });

  it('reports network failures and missing sign-in distinctly', async () => {
    const offline = createApiClient({ getAccessToken: async () => 'tok', fetch: (async () => { throw new TypeError('Failed to fetch'); }) as typeof fetch });
    await expect(offline.getMe()).rejects.toMatchObject({ status: 0, code: 'network' });

    const signedOut = createApiClient({ getAccessToken: async () => null, fetch: (async () => jsonResponse(200, {})) as typeof fetch });
    const err = await signedOut.getMe().catch(e => e);
    expect(err).toBeInstanceOf(ApiClientError);
    expect(err.code).toBe('unauthenticated');
  });

  it('handles non-JSON error bodies', async () => {
    const api = createApiClient({ getAccessToken: async () => 'tok', fetch: (async () => new Response('Bad gateway', { status: 502 })) as typeof fetch });
    await expect(api.getMe()).rejects.toMatchObject({ status: 502, code: 'http_error' });
  });
});

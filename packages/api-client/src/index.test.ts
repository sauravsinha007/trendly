import { describe, expect, it, vi } from 'vitest';
import { ApiError, createApiClient } from './index.js';

const reply = (body: unknown, status = 200) =>
  vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }));

describe('api client', () => {
  it('builds the address and leaves out empty filters', async () => {
    const fetch = reply({ items: [], total: 0 });
    const api = createApiClient({ baseUrl: 'https://api.example.com/v1/', fetch });
    await api.listProducts({ category: 'sets', finish: undefined });
    expect(fetch.mock.calls[0]?.[0]).toBe('https://api.example.com/v1/products?category=sets');
  });
  it('reports the status when a request fails', async () => {
    const api = createApiClient({ baseUrl: 'https://x.test', fetch: reply({}, 404) });
    await expect(api.getProduct('missing')).rejects.toMatchObject({ status: 404 });
    await expect(api.getProduct('missing')).rejects.toBeInstanceOf(ApiError);
  });
  it('rejects a reply in the wrong shape', async () => {
    const api = createApiClient({ baseUrl: 'https://x.test', fetch: reply({ items: 'no' }) });
    await expect(api.listProducts()).rejects.toThrow();
  });
});

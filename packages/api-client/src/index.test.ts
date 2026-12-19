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
  it('sends the staff token only with admin calls', async () => {
    const fetch = reply({ id: '1', email: 'a@b.in', name: 'A', role: 'ADMIN', active: true });
    const api = createApiClient({ baseUrl: 'https://x.test', fetch, getToken: async () => 'abc' });
    await api.admin.me();
    expect(fetch.mock.calls[0]?.[0]).toBe('https://x.test/admin/me');
    expect(fetch.mock.calls[0]?.[1]?.headers).toMatchObject({ Authorization: 'Bearer abc' });
    await api.listCategories().catch(() => null);
    expect(fetch.mock.calls[1]?.[1]?.headers).not.toHaveProperty('Authorization');
  });
  it('asks for sign-in without calling the API when there is no token', async () => {
    const fetch = reply({});
    const api = createApiClient({ baseUrl: 'https://x.test', fetch });
    await expect(api.admin.me()).rejects.toMatchObject({ status: 401 });
    expect(fetch).not.toHaveBeenCalled();
  });
  it('passes on what the API says went wrong', async () => {
    const api = createApiClient({ baseUrl: 'https://x.test', fetch: reply({ message: ['name: Enter a name'] }, 400) });
    await expect(api.getProduct('x')).rejects.toThrow('name: Enter a name');
  });
  it('rejects a reply in the wrong shape', async () => {
    const api = createApiClient({ baseUrl: 'https://x.test', fetch: reply({ items: 'no' }) });
    await expect(api.listProducts()).rejects.toThrow();
  });
});

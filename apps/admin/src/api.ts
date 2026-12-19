import { createApiClient } from '@trendly/api-client';
import { getToken } from './auth';

const client = createApiClient({
  baseUrl: import.meta.env.VITE_API_URL ?? 'http://localhost:4000/v1',
  getToken,
});
export const api = client.admin;

/** Sample photos have addresses inside the store website, so add its address to those. */
const storeUrl = (import.meta.env.VITE_STORE_URL ?? 'http://localhost:8081').replace(/\/+$/, '');
export const photoUrl = (url: string) => (url.startsWith('/') ? storeUrl + url : url);

import {
  categorySchema,
  productListSchema,
  productSchema,
  type ProductQuery,
} from '@trendly/shared';
import { z } from 'zod';

export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export interface ApiClientOptions {
  /** For example http://localhost:4000/v1 */
  baseUrl: string;
  fetch?: typeof fetch;
}

export function createApiClient({ baseUrl, fetch: customFetch }: ApiClientOptions) {
  const root = baseUrl.replace(/\/+$/, '');
  const send: typeof fetch = customFetch ?? ((...args) => fetch(...args));

  async function get<T extends z.ZodType>(path: string, schema: T): Promise<z.infer<T>> {
    const response = await send(`${root}${path}`, { headers: { Accept: 'application/json' } });
    if (!response.ok) {
      throw new ApiError(response.status, `The request failed (${response.status})`);
    }
    return schema.parse(await response.json());
  }

  return {
    listProducts(query: Partial<ProductQuery> = {}) {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(query)) {
        if (value !== undefined) params.set(key, String(value));
      }
      const search = params.toString();
      return get(`/products${search ? `?${search}` : ''}`, productListSchema);
    },
    getProduct: (slug: string) => get(`/products/${encodeURIComponent(slug)}`, productSchema),
    listCategories: () => get('/categories', z.array(categorySchema)),
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;

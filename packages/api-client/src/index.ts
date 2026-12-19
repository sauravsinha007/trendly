import {
  activityListSchema,
  adminCategorySchema,
  adminProductSchema,
  adminVariantSchema,
  categoryTileSchema,
  couponSchema,
  loginSchema,
  productListSchema,
  productSchema,
  staffSchema,
  type CategoryOrder,
  type CategoryUpdate,
  type CouponInput,
  type PageQuery,
  type PhotosUpdate,
  type ProductCreate,
  type ProductDetails,
  type ProductQuery,
  type SetPasswordInput,
  type SignInInput,
  type StaffUpdate,
  type StockUpdate,
  type VariantPricing,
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

/** The API's own words for what went wrong, when it sent any. */
async function errorMessage(response: Response): Promise<string> {
  const body: unknown = await response.json().catch(() => null);
  const message = body && typeof body === 'object' && 'message' in body ? body.message : null;
  if (typeof message === 'string') return message;
  if (Array.isArray(message) && message.length) return message.join('. ');
  return `The request failed (${response.status})`;
}

type Send = typeof fetch;

async function request<T extends z.ZodType>(send: Send, url: string, schema: T, init?: RequestInit): Promise<z.infer<T>> {
  const response = await send(url, { ...init, headers: { Accept: 'application/json', ...init?.headers } });
  if (!response.ok) throw new ApiError(response.status, await errorMessage(response));
  return schema.parse(await response.json());
}

/**
 * Signing in and out. The base address must be on the website's own domain (such as
 * https://admin.example.com/auth), so the browser keeps the session cookie.
 */
export function createLoginClient({ baseUrl, fetch: customFetch }: Pick<ApiClientOptions, 'baseUrl' | 'fetch'>) {
  const root = baseUrl.replace(/\/+$/, '');
  const send: Send = customFetch ?? ((...args) => fetch(...args));
  const post = async (path: string, body: object = {}) => {
    const init = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
    return (await request(send, root + path, loginSchema, init)).token;
  };
  return {
    /** The token for API calls, or null when nobody is signed in. */
    session: async () => (await request(send, `${root}/session`, loginSchema)).token,
    signIn: (input: SignInInput) => post('/sign-in', input),
    signOut: () => post('/sign-out'),
    sendPasswordCode: (email: string) => post('/password-code', { email }),
    setPassword: (input: SetPasswordInput) => post('/password', input),
  };
}

export interface ApiClientOptions {
  /** For example http://localhost:4000/v1 */
  baseUrl: string;
  fetch?: typeof fetch;
  /** Gives the signed-in staff member's token. Needed only for the admin calls. */
  getToken?: () => Promise<string | null>;
}

export function createApiClient({ baseUrl, fetch: customFetch, getToken }: ApiClientOptions) {
  const root = baseUrl.replace(/\/+$/, '');
  const send: Send = customFetch ?? ((...args) => fetch(...args));

  const get = <T extends z.ZodType>(path: string, schema: T) => request(send, root + path, schema);

  async function staffRequest<T extends z.ZodType>(
    path: string,
    schema: T,
    method = 'GET',
    body?: unknown,
  ): Promise<z.infer<T>> {
    const token = await getToken?.();
    if (!token) throw new ApiError(401, 'Please sign in');
    return request(send, `${root}/admin${path}`, schema, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        // For a file the browser writes the header itself, with the boundary it picked.
        ...(body === undefined || body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined || body instanceof FormData ? body : JSON.stringify(body),
    });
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
    listCategories: () => get('/categories', z.array(categoryTileSchema)),

    /** Admin panel calls. The API checks the person's role on every one. */
    admin: {
      me: () => staffRequest('/me', staffSchema),
      listStaff: () => staffRequest('/staff', z.array(staffSchema)),
      updateStaff: (id: string, change: StaffUpdate) =>
        staffRequest(`/staff/${encodeURIComponent(id)}`, staffSchema, 'PATCH', change),
      listProducts: () => staffRequest('/products', z.array(adminProductSchema)),
      getProduct: (id: string) => staffRequest(`/products/${encodeURIComponent(id)}`, adminProductSchema),
      listCategories: () => staffRequest('/categories', z.array(adminCategorySchema)),
      createCategory: (name: string) => staffRequest('/categories', adminCategorySchema, 'POST', { name }),
      updateCategory: (id: string, category: CategoryUpdate) =>
        staffRequest(`/categories/${encodeURIComponent(id)}`, adminCategorySchema, 'PUT', category),
      orderCategories: (ids: CategoryOrder) => staffRequest('/categories', z.array(adminCategorySchema), 'PUT', ids),
      setCategoryImage: (id: string, photo: Blob) => {
        const form = new FormData();
        form.append('photo', photo);
        return staffRequest(`/categories/${encodeURIComponent(id)}/image`, adminCategorySchema, 'PUT', form);
      },
      createProduct: (product: ProductCreate) => staffRequest('/products', adminProductSchema, 'POST', product),
      updateProduct: (id: string, details: ProductDetails) =>
        staffRequest(`/products/${encodeURIComponent(id)}`, adminProductSchema, 'PUT', details),
      /** For good, photos included. */
      deleteProduct: (id: string) =>
        staffRequest(`/products/${encodeURIComponent(id)}`, z.object({ id: z.string() }), 'DELETE'),
      setPricing: (variantId: string, pricing: VariantPricing) =>
        staffRequest(`/variants/${encodeURIComponent(variantId)}/pricing`, adminVariantSchema, 'PUT', pricing),
      setStock: (variantId: string, stock: StockUpdate) =>
        staffRequest(`/variants/${encodeURIComponent(variantId)}/stock`, adminVariantSchema, 'PUT', stock),
      addPhoto: (productId: string, photo: Blob) => {
        const form = new FormData();
        form.append('photo', photo);
        return staffRequest(`/products/${encodeURIComponent(productId)}/photos`, adminProductSchema, 'POST', form);
      },
      updatePhotos: (productId: string, photos: PhotosUpdate) =>
        staffRequest(`/products/${encodeURIComponent(productId)}/photos`, adminProductSchema, 'PUT', photos),
      removePhoto: (productId: string, photoId: string) =>
        staffRequest(
          `/products/${encodeURIComponent(productId)}/photos/${encodeURIComponent(photoId)}`,
          adminProductSchema,
          'DELETE',
        ),
      listCoupons: () => staffRequest('/coupons', z.array(couponSchema)),
      getCoupon: (id: string) => staffRequest(`/coupons/${encodeURIComponent(id)}`, couponSchema),
      createCoupon: (coupon: CouponInput) => staffRequest('/coupons', couponSchema, 'POST', coupon),
      updateCoupon: (id: string, coupon: CouponInput) =>
        staffRequest(`/coupons/${encodeURIComponent(id)}`, couponSchema, 'PUT', coupon),
      listActivity: ({ page = 1, pageSize = 50 }: Partial<PageQuery> = {}) =>
        staffRequest(`/activity?page=${page}&pageSize=${pageSize}`, activityListSchema),
    },
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;

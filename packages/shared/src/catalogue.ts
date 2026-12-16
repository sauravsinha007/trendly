import { z } from 'zod';

export const finishSchema = z.enum(['GOLD', 'ROSE_GOLD', 'SILVER']);
export type Finish = z.infer<typeof finishSchema>;

export const categorySchema = z.object({ slug: z.string(), name: z.string() });
export type Category = z.infer<typeof categorySchema>;

export const productSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  finish: finishSchema,
  stone: z.string().nullable(),
  category: categorySchema,
  /** Null until the owner sets a price. Such a product is shown but cannot be bought. */
  pricePaise: z.number().int().nonnegative().nullable(),
  mrpPaise: z.number().int().nonnegative().nullable(),
  images: z.array(z.object({ url: z.string(), alt: z.string() })),
});
export type Product = z.infer<typeof productSchema>;

export const productListSchema = z.object({
  items: z.array(productSchema),
  total: z.number().int().nonnegative(),
});
export type ProductList = z.infer<typeof productListSchema>;

export const productQuerySchema = z.object({
  category: z.string().min(1).max(60).optional(),
  finish: finishSchema.optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(60).default(24),
});
export type ProductQuery = z.infer<typeof productQuerySchema>;

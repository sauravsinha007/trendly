import { z } from 'zod';

export const finishSchema = z.enum(['GOLD', 'ROSE_GOLD', 'SILVER']);
export type Finish = z.infer<typeof finishSchema>;

export const finishNames: Record<Finish, string> = {
  GOLD: 'Gold tone',
  ROSE_GOLD: 'Rose gold tone',
  SILVER: 'Silver tone',
};

export const categorySchema = z.object({ slug: z.string(), name: z.string() });
export type Category = z.infer<typeof categorySchema>;

/** Smaller copies of a photo for fast loading, smallest first. Empty for sample photos. */
const photoSizesSchema = z.array(z.object({ url: z.string(), width: z.number().int().positive() }));

/** A category in the store's menus and home page tiles. Null image: the tile shows only the name. */
export const categoryTileSchema = categorySchema.extend({
  image: z.object({ url: z.string(), sizes: photoSizesSchema }).nullable(),
});
export type CategoryTile = z.infer<typeof categoryTileSchema>;

/** A choice such as Size (2.4, 2.6) or Colour (Red, Blue), with its values in display order. */
export const productOptionSchema = z.object({
  name: z.string(),
  values: z.array(z.string()),
});
export type ProductOption = z.infer<typeof productOptionSchema>;

/**
 * What the customer actually buys: one combination of option values, such as
 * { Size: '2.4', Colour: 'Red' }. A product without options has one variant with
 * empty options.
 */
export const productVariantSchema = z.object({
  id: z.string(),
  options: z.record(z.string(), z.string()),
  /** Null until the owner sets a price. Such a variant is shown but cannot be bought. */
  pricePaise: z.number().int().nonnegative().nullable(),
  mrpPaise: z.number().int().nonnegative().nullable(),
  /** Whether the website can sell at least one (R10). The count itself stays private. */
  available: z.boolean(),
});
export type ProductVariant = z.infer<typeof productVariantSchema>;

export const productSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  finish: finishSchema,
  stone: z.string().nullable(),
  material: z.string().nullable(),
  care: z.string().nullable(),
  category: categorySchema,
  /** Lowest price among the variants ("from" price on listings). Null if none is priced. */
  pricePaise: z.number().int().nonnegative().nullable(),
  /** MRP of that lowest-priced variant. */
  mrpPaise: z.number().int().nonnegative().nullable(),
  /** True when any variant can be bought. */
  available: z.boolean(),
  options: z.array(productOptionSchema),
  variants: z.array(productVariantSchema),
  /** option and value are set when a photo shows one option value, such as the Red one. worn: the piece on a person. */
  images: z.array(
    z.object({
      url: z.string(),
      sizes: photoSizesSchema,
      alt: z.string(),
      option: z.string().nullable(),
      value: z.string().nullable(),
      worn: z.boolean(),
    }),
  ),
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

/** Priced but none left. A product without a price is "coming soon", not out of stock. */
export function isOutOfStock(item: { pricePaise: number | null; available: boolean }): boolean {
  return item.pricePaise !== null && !item.available;
}

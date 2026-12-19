import { z } from 'zod';
import { finishSchema } from './catalogue.js';

/** Catalogue shapes for the admin panel. They hold private prices and counts, so never send them to the store. */

/** ₹10 lakh. Stops a slipped finger from saving an absurd price. */
const maxPaise = 100_000_000;
const amount = z.number().int('Use at most two decimals').min(0, 'Cannot be below ₹0').max(maxPaise, 'Use at most ₹10,00,000');
const price = amount.min(100, 'Use at least ₹1').nullable();

const pricingFields = z.strictObject({
  /** Selling price, shown to customers in the store. */
  pricePaise: price,
  mrpPaise: price,
  wholesalePricePaise: amount.nullable(),
  amazonPricePaise: price,
  flipkartPricePaise: price,
  deliveryChargePaise: amount.nullable(),
  weightGrams: z.number().int('Use whole grams').min(1, 'Use at least 1 g').max(50_000, 'Use at most 50,000 g').nullable(),
});

/** All of a variant's prices and its weight, saved together. Null clears a value. */
export const variantPricingSchema = pricingFields.superRefine(checkMrp);
export type VariantPricing = z.infer<typeof pricingFields>;

/** Selling above the printed MRP is not allowed in India, on any channel. */
function checkMrp(pricing: Pick<VariantPricing, 'pricePaise' | 'mrpPaise' | 'amazonPricePaise' | 'flipkartPricePaise'>, context: z.RefinementCtx) {
  if (pricing.mrpPaise === null) return;
  for (const field of ['pricePaise', 'amazonPricePaise', 'flipkartPricePaise'] as const) {
    if ((pricing[field] ?? 0) > pricing.mrpPaise) {
      context.addIssue({ code: 'custom', path: [field], message: 'Cannot be more than the MRP' });
    }
  }
}

export const stockReasonSchema = z.enum([
  'NEW_STOCK',
  'SOLD_ELSEWHERE',
  'DAMAGED',
  'RETURNED',
  'COUNT_FIXED',
  'OTHER',
]);
export type StockReason = z.infer<typeof stockReasonSchema>;

export const stockReasonNames: Record<StockReason, string> = {
  NEW_STOCK: 'New stock arrived',
  SOLD_ELSEWHERE: 'Sold on Amazon, Flipkart or in person',
  DAMAGED: 'Damaged or lost',
  RETURNED: 'Returned by a customer',
  COUNT_FIXED: 'Corrected after counting',
  OTHER: 'Other',
};

const count = z.number().int('Use a whole number').min(0, 'Cannot be below 0').max(100_000, 'Use at most 1,00,000');

export const stockUpdateSchema = z.strictObject({
  onHand: count,
  /** The count the person was looking at. If it has changed since, the API refuses rather than overwrite a sale. */
  expectedOnHand: count,
  amazonBuffer: count,
  lowStockLevel: count,
  reason: stockReasonSchema,
  note: z.string().trim().max(200, 'Use at most 200 characters').nullable(),
});
export type StockUpdate = z.infer<typeof stockUpdateSchema>;

/** out: the website cannot sell any. low: at or below the warning level. */
export const stockStateSchema = z.enum(['in', 'low', 'out']);
export type StockState = z.infer<typeof stockStateSchema>;

export const adminVariantSchema = pricingFields.extend({
  id: z.string(),
  sku: z.string(),
  /** Such as "2.4, Red". Empty for a product without options. */
  label: z.string(),
  hidden: z.boolean(),
  onHand: count,
  held: count,
  amazonBuffer: count,
  lowStockLevel: count,
  /** What the website can sell now (R10). */
  sellable: count,
  stockState: stockStateSchema,
});
export type AdminVariant = z.infer<typeof adminVariantSchema>;

/** Upload limits, checked by the API and shown in the admin panel (A4). */
export const maxPhotos = 12;
export const maxPhotoBytes = 15 * 1024 * 1024;

export const adminPhotoSchema = z.object({
  id: z.string(),
  /** Null when the photo is in R2 but this environment has no R2 settings. */
  url: z.string().nullable(),
  alt: z.string(),
  worn: z.boolean(),
  optionValueId: z.string().nullable(),
});
export type AdminPhoto = z.infer<typeof adminPhotoSchema>;

/** Every photo of a product, in the order customers see them. */
export const photosUpdateSchema = z
  .array(
    z.strictObject({
      id: z.string(),
      alt: z.string().trim().min(1, 'Describe the photo').max(150, 'Use at most 150 characters'),
      worn: z.boolean(),
      /** Set when the photo shows one choice, such as Colour Red. */
      optionValueId: z.string().nullable(),
    }),
  )
  .max(maxPhotos);
export type PhotosUpdate = z.infer<typeof photosUpdateSchema>;

/** DRAFT: only staff see it. ACTIVE: on the website. ARCHIVED: taken off and kept for old orders. */
export const productStatusSchema = z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']);
export type ProductStatus = z.infer<typeof productStatusSchema>;

const details = (max: number) => z.string().trim().max(max, `Use at most ${max} characters`).nullable();
const detailFields = {
  name: z.string().trim().min(2, 'Enter a name').max(120, 'Use at most 120 characters'),
  categoryId: z.string().min(1, 'Choose a category'),
  finish: finishSchema,
  description: details(5000),
  stone: details(80),
  material: details(200),
  care: details(1000),
};

/** What customers read about a product, and whether it is on the website (A3). */
export const productDetailsSchema = z.strictObject({ ...detailFields, status: productStatusSchema });
export type ProductDetails = z.infer<typeof productDetailsSchema>;

/** Limits for choices such as Size and Colour. */
export const maxOptions = 3;
export const maxVariants = 100;

const choice = (empty: string) => z.string().trim().min(1, empty).max(40, 'Use at most 40 characters');
const newVariantSchema = z
  .strictObject({
    ...pricingFields.shape,
    /** One value for each option, in the order of the options. Empty for a product without options. */
    values: z.array(z.string().trim()),
    sku: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9][A-Z0-9-]{1,39}$/, 'Use 2 to 40 letters, numbers and dashes'),
    onHand: count,
    amazonBuffer: count,
    lowStockLevel: count,
  })
  .superRefine(checkMrp);

const same = (text: string) => text.trim().toLowerCase();
const repeated = (texts: string[]) => texts.findIndex((text, index) => texts.findIndex((t) => same(t) === same(text)) < index);

/**
 * A new product with its options and what is sold (A3). It always starts as a draft,
 * so nothing reaches the website before its photos are added.
 */
export const productCreateSchema = z
  .strictObject({
    ...detailFields,
    options: z
      .array(
        z.strictObject({
          name: choice('Name this choice, such as Size'),
          values: z.array(choice('Enter a value')).min(1, 'Enter at least one value').max(30, 'Use at most 30 values'),
        }),
      )
      .max(maxOptions, `Use at most ${maxOptions} choices`),
    variants: z.array(newVariantSchema).min(1, 'Keep at least one').max(maxVariants, `Use at most ${maxVariants} combinations`),
  })
  .superRefine(({ options, variants }, context) => {
    const problem = (path: (string | number)[], message: string) => context.addIssue({ code: 'custom', path, message });
    const name = repeated(options.map((option) => option.name));
    if (name > 0) problem(['options', name, 'name'], 'Used twice');
    options.forEach((option, index) => {
      const value = repeated(option.values);
      if (value > 0) problem(['options', index, 'values'], `“${option.values[value]}” is there twice`);
    });
    variants.forEach(({ values }, index) => {
      if (values.length !== options.length || values.some((value, i) => !options[i]!.values.includes(value))) {
        problem(['variants', index, 'values'], 'Needs one value for each choice');
      }
    });
    // The database does not check this one: two variants with the same combination.
    const twin = repeated(variants.map(({ values }) => JSON.stringify(values)));
    if (twin > 0) problem(['variants', twin, 'values'], 'This combination is there twice');
    const sku = repeated(variants.map((variant) => variant.sku));
    if (sku > 0) problem(['variants', sku, 'sku'], 'Each one needs its own SKU');
  });
export type ProductCreate = z.infer<typeof productCreateSchema>;

/** Every combination of the options' values, first option first. One empty combination when there are no options. */
export function combinations(options: { values: string[] }[]): string[][] {
  return options.reduce<string[][]>((all, { values }) => all.flatMap((row) => values.map((value) => [...row, value])), [[]]);
}

/** A SKU to start from: "Evil Eye Bangle" in 2.4 and Red becomes EEB-24-RED. */
export function suggestSku(name: string, values: string[]): string {
  const plain = (text: string) => text.normalize('NFKD').toUpperCase().replace(/[^A-Z0-9 ]/g, '');
  const words = plain(name).split(' ').filter(Boolean);
  const start = words.length > 1 ? words.map((word) => word[0]).join('') : (words[0] ?? '').slice(0, 4);
  return [start, ...values.map((value) => plain(value).replaceAll(' ', '').slice(0, 6))].filter(Boolean).join('-').slice(0, 40);
}

/** The last part of a product's web address: "Evil Eye Bangle" becomes evil-eye-bangle. */
export function slugify(name: string): string {
  const slug = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f'’]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 80)
    .replace(/^-+|-+$/g, '');
  return slug || 'product';
}

/** The name as a web address, with a number added when another one has it. */
export function freeSlug(name: string, taken: string[]): string {
  const slug = slugify(name);
  let free = slug;
  for (let number = 2; taken.includes(free); number += 1) free = `${slug}-${number}`;
  return free;
}

const categoryName = z.string().trim().min(2, 'Enter a name').max(60, 'Use at most 60 characters');
export const categoryCreateSchema = z.strictObject({ name: categoryName });
export type CategoryCreate = z.infer<typeof categoryCreateSchema>;
/** Hiding a category takes its products off the website too (A7). */
export const categoryUpdateSchema = z.strictObject({ name: categoryName, hidden: z.boolean() });
export type CategoryUpdate = z.infer<typeof categoryUpdateSchema>;
/** The id of every category, in the order customers see them. */
export const categoryOrderSchema = z.array(z.string()).min(1).max(500);
export type CategoryOrder = z.infer<typeof categoryOrderSchema>;

/** A category in the admin panel, hidden ones included. */
export const adminCategorySchema = z.object({
  id: z.string(),
  name: z.string(),
  hidden: z.boolean(),
  /** How many products are in it, drafts included. */
  products: z.number().int().nonnegative(),
  /** The photo on its home page tile. */
  imageUrl: z.string().nullable(),
});
export type AdminCategory = z.infer<typeof adminCategorySchema>;

export const adminProductSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  status: productStatusSchema,
  finish: finishSchema,
  category: z.string(),
  categoryId: z.string(),
  description: z.string().nullable(),
  stone: z.string().nullable(),
  material: z.string().nullable(),
  care: z.string().nullable(),
  imageUrl: z.string().nullable(),
  photos: z.array(adminPhotoSchema),
  /** Choices a photo can be tied to, such as "Colour: Red". */
  optionValues: z.array(z.object({ id: z.string(), label: z.string() })),
  variants: z.array(adminVariantSchema),
});
export type AdminProduct = z.infer<typeof adminProductSchema>;

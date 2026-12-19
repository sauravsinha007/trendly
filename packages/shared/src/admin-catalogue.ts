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
export const variantPricingSchema = pricingFields.superRefine((pricing, context) => {
  // Selling above the printed MRP is not allowed in India, on any channel.
  if (pricing.mrpPaise === null) return;
  for (const field of ['pricePaise', 'amazonPricePaise', 'flipkartPricePaise'] as const) {
    if ((pricing[field] ?? 0) > pricing.mrpPaise) {
      context.addIssue({ code: 'custom', path: [field], message: 'Cannot be more than the MRP' });
    }
  }
});
export type VariantPricing = z.infer<typeof variantPricingSchema>;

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

export const adminProductSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  status: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']),
  finish: finishSchema,
  category: z.string(),
  imageUrl: z.string().nullable(),
  photos: z.array(adminPhotoSchema),
  /** Choices a photo can be tied to, such as "Colour: Red". */
  optionValues: z.array(z.object({ id: z.string(), label: z.string() })),
  variants: z.array(adminVariantSchema),
});
export type AdminProduct = z.infer<typeof adminProductSchema>;

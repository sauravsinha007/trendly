import type { Prisma } from '@trendly/database';
import type { AdminProduct, AdminVariant } from '@trendly/shared';
import type { PhotoStore } from '../photos/photo-store.js';
import { photoAddress } from '../photos/photo-view.js';
import { sellable } from './product-view.js';

/** Everything the admin panel shows for a variant, private prices and counts included. */
export const adminVariantSelect = {
  id: true,
  sku: true,
  hidden: true,
  pricePaise: true,
  mrpPaise: true,
  wholesalePricePaise: true,
  amazonPricePaise: true,
  flipkartPricePaise: true,
  deliveryChargePaise: true,
  weightGrams: true,
  stock: { select: { onHand: true, held: true, amazonBuffer: true, lowStockLevel: true } },
  optionValues: {
    select: { optionValue: { select: { value: true } } },
    orderBy: { option: { position: 'asc' } },
  },
} satisfies Prisma.ProductVariantSelect;

export const adminProductSelect = {
  id: true,
  slug: true,
  name: true,
  status: true,
  finish: true,
  description: true,
  stone: true,
  material: true,
  care: true,
  categoryId: true,
  category: { select: { name: true } },
  images: {
    select: { id: true, url: true, storageKey: true, widths: true, alt: true, isWorn: true, optionValueId: true },
    orderBy: [{ position: 'asc' }, { id: 'asc' }],
  },
  options: {
    select: { name: true, values: { select: { id: true, value: true }, orderBy: { position: 'asc' } } },
    orderBy: { position: 'asc' },
  },
  variants: { select: adminVariantSelect, orderBy: [{ position: 'asc' }, { id: 'asc' }] },
} satisfies Prisma.ProductSelect;

export type AdminVariantRow = Prisma.ProductVariantGetPayload<{ select: typeof adminVariantSelect }>;
export type AdminProductRow = Prisma.ProductGetPayload<{ select: typeof adminProductSelect }>;

export function toAdminVariant({ stock, optionValues, ...row }: AdminVariantRow): AdminVariant {
  const counts = stock ?? { onHand: 0, held: 0, amazonBuffer: 0, lowStockLevel: 2 };
  const left = sellable(counts);
  return {
    ...row,
    label: optionValues.map((item) => item.optionValue.value).join(', '),
    ...counts,
    sellable: left,
    stockState: left === 0 ? 'out' : left <= counts.lowStockLevel ? 'low' : 'in',
  };
}

export function toAdminProduct(
  { category, images, options, variants, ...row }: AdminProductRow,
  store: Pick<PhotoStore, 'address'>,
): AdminProduct {
  const photos = images.map((image) => {
    const address = photoAddress(image, store);
    return {
      id: image.id,
      // The smallest copy is plenty for the admin's thumbnails.
      url: address?.sizes[0]?.url ?? address?.url ?? null,
      alt: image.alt,
      worn: image.isWorn,
      optionValueId: image.optionValueId,
    };
  });
  return {
    ...row,
    category: category.name,
    imageUrl: (photos.find((photo) => !photo.worn) ?? photos[0])?.url ?? null,
    photos,
    optionValues: options.flatMap((option) =>
      option.values.map(({ id, value }) => ({ id, label: `${option.name}: ${value}` })),
    ),
    variants: variants.map(toAdminVariant),
  };
}

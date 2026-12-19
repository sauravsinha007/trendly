import type { Prisma } from '@trendly/database';
import type { Product } from '@trendly/shared';
import type { PhotoStore } from '../photos/photo-store.js';
import { photoAddress } from '../photos/photo-view.js';

/** What the API reads for a product. Internal fields such as SKU and stock counts never leave it. */
export const productSelect = {
  id: true,
  slug: true,
  name: true,
  description: true,
  finish: true,
  stone: true,
  material: true,
  care: true,
  category: { select: { slug: true, name: true } },
  options: {
    select: { name: true, values: { select: { value: true }, orderBy: { position: 'asc' } } },
    orderBy: { position: 'asc' },
  },
  variants: {
    where: { hidden: false },
    select: {
      id: true,
      pricePaise: true,
      mrpPaise: true,
      stock: { select: { onHand: true, held: true, amazonBuffer: true } },
      optionValues: { select: { option: { select: { name: true } }, optionValue: { select: { value: true } } } },
    },
    orderBy: [{ position: 'asc' }, { id: 'asc' }],
  },
  images: {
    select: {
      url: true,
      storageKey: true,
      widths: true,
      alt: true,
      isWorn: true,
      optionValue: { select: { value: true, option: { select: { name: true } } } },
    },
    orderBy: [{ position: 'asc' }, { id: 'asc' }],
  },
} satisfies Prisma.ProductSelect;

export type ProductRow = Prisma.ProductGetPayload<{ select: typeof productSelect }>;

/** Pieces the website may sell: in hand, minus held in checkout, minus the Amazon buffer (R10). */
export function sellable(stock: { onHand: number; held: number; amazonBuffer: number } | null): number {
  return stock ? Math.max(0, stock.onHand - stock.held - stock.amazonBuffer) : 0;
}

/** Turns a database row into the public product shape. */
export function toProduct(row: ProductRow, store: Pick<PhotoStore, 'address'>): Product {
  const variants = row.variants.map((variant) => ({
    id: variant.id,
    options: Object.fromEntries(variant.optionValues.map((ov) => [ov.option.name, ov.optionValue.value])),
    pricePaise: variant.pricePaise,
    mrpPaise: variant.mrpPaise,
    available: variant.pricePaise !== null && sellable(variant.stock) > 0,
  }));

  let cheapest: (typeof variants)[number] | undefined;
  for (const variant of variants) {
    if (variant.pricePaise === null) continue;
    if (cheapest === undefined || variant.pricePaise < cheapest.pricePaise!) cheapest = variant;
  }

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    finish: row.finish,
    stone: row.stone,
    material: row.material,
    care: row.care,
    category: row.category,
    pricePaise: cheapest?.pricePaise ?? null,
    mrpPaise: cheapest?.mrpPaise ?? null,
    available: variants.some((variant) => variant.available),
    options: row.options.map((option) => ({ name: option.name, values: option.values.map((v) => v.value) })),
    variants,
    images: row.images.flatMap((image) => {
      const address = photoAddress(image, store);
      if (!address) return [];
      return {
        ...address,
        alt: image.alt,
        option: image.optionValue?.option.name ?? null,
        value: image.optionValue?.value ?? null,
        worn: image.isWorn,
      };
    }),
  };
}

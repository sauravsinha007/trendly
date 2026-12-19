import { describe, expect, it } from 'vitest';
import {
  combinations,
  freeSlug,
  productCreateSchema,
  slugify,
  stockUpdateSchema,
  suggestSku,
  variantPricingSchema,
} from './admin-catalogue.js';
import { isOutOfStock } from './catalogue.js';
import { parseRupees, rupeesText } from './money.js';

describe('typed amounts', () => {
  it('reads rupees as exact paise', () => {
    expect(parseRupees('499')).toBe(49900);
    expect(parseRupees('₹1,299.5')).toBe(129950);
    expect(parseRupees('1299.55')).toBe(129955);
    expect(parseRupees('  ')).toBeNull();
    for (const bad of ['-5', '12.345', 'abc', '1e3', '.']) expect(parseRupees(bad)).toBeUndefined();
  });
  it('shows paise back as typed text', () => {
    expect(rupeesText(49900)).toBe('499');
    expect(rupeesText(129950)).toBe('1299.50');
    expect(rupeesText(null)).toBe('');
  });
});

describe('variant prices', () => {
  const pricing = {
    pricePaise: 49900,
    mrpPaise: 79900,
    wholesalePricePaise: 20000,
    amazonPricePaise: 54900,
    flipkartPricePaise: null,
    deliveryChargePaise: 0,
    weightGrams: 35,
  };
  it('accepts a full set, with free delivery and gaps', () => {
    expect(variantPricingSchema.parse(pricing)).toEqual(pricing);
  });
  it('refuses any selling price above the MRP', () => {
    for (const field of ['pricePaise', 'amazonPricePaise', 'flipkartPricePaise']) {
      const result = variantPricingSchema.safeParse({ ...pricing, [field]: 80000 });
      expect(result.error?.issues[0]?.path).toEqual([field]);
    }
  });
  it('refuses a zero selling price, fractions and unknown fields', () => {
    expect(variantPricingSchema.safeParse({ ...pricing, pricePaise: 0 }).success).toBe(false);
    expect(variantPricingSchema.safeParse({ ...pricing, pricePaise: 100.5 }).success).toBe(false);
    expect(variantPricingSchema.safeParse({ ...pricing, sku: 'X' }).success).toBe(false);
  });
});

describe('stock', () => {
  it('refuses a count below zero', () => {
    const change = { expectedOnHand: 1, amazonBuffer: 0, lowStockLevel: 2, reason: 'DAMAGED', note: null };
    expect(stockUpdateSchema.safeParse({ ...change, onHand: -1 }).success).toBe(false);
    expect(stockUpdateSchema.safeParse({ ...change, onHand: 0 }).success).toBe(true);
  });
  it('is out of stock only when there is a price', () => {
    expect(isOutOfStock({ pricePaise: 49900, available: false })).toBe(true);
    expect(isOutOfStock({ pricePaise: 49900, available: true })).toBe(false);
    expect(isOutOfStock({ pricePaise: null, available: false })).toBe(false);
  });
});

describe('a new product', () => {
  const variant = {
    values: ['2.4', 'Red'],
    sku: 'eeb-24-red',
    pricePaise: 49900,
    mrpPaise: null,
    wholesalePricePaise: null,
    amazonPricePaise: null,
    flipkartPricePaise: null,
    deliveryChargePaise: null,
    weightGrams: null,
    onHand: 3,
    amazonBuffer: 0,
    lowStockLevel: 2,
  };
  const product = {
    name: ' Evil Eye Bangle ',
    categoryId: 'c1',
    finish: 'GOLD',
    description: null,
    stone: null,
    material: null,
    care: null,
    options: [
      { name: 'Size', values: ['2.4', '2.6'] },
      { name: 'Colour', values: ['Red'] },
    ],
    variants: [variant, { ...variant, values: ['2.6', 'Red'], sku: 'EEB-26-RED' }],
  };
  const pathsOf = (change: object) =>
    productCreateSchema.safeParse({ ...product, ...change }).error?.issues.map((issue) => issue.path.join('.')) ?? [];

  it('accepts options and variants, and tidies the name and SKU', () => {
    const parsed = productCreateSchema.parse(product);
    expect(parsed.name).toBe('Evil Eye Bangle');
    expect(parsed.variants[0]!.sku).toBe('EEB-24-RED');
  });
  it('accepts some combinations left out, and no options at all', () => {
    expect(pathsOf({ variants: [variant] })).toEqual([]);
    expect(pathsOf({ options: [], variants: [{ ...variant, values: [] }] })).toEqual([]);
  });
  it('refuses repeated names, values, combinations and SKUs', () => {
    expect(pathsOf({ options: [product.options[0], { name: 'size', values: ['Red'] }] })).toEqual(['options.1.name']);
    expect(pathsOf({ options: [{ name: 'Size', values: ['2.4', '2.6'] }, { name: 'Colour', values: ['Red', 'red'] }] })).toEqual(['options.1.values']);
    expect(pathsOf({ variants: [variant, { ...variant, sku: 'OTHER' }] })).toEqual(['variants.1.values']);
    expect(pathsOf({ variants: [variant, { ...variant, values: ['2.6', 'Red'], sku: 'EEB-24-RED' }] })).toEqual(['variants.1.sku']);
  });
  it('refuses a variant with a missing or unknown value', () => {
    for (const values of [['2.4'], ['2.4', 'Blue'], ['Red', '2.4'], []]) {
      expect(pathsOf({ variants: [{ ...variant, values }] })).toEqual(['variants.0.values']);
    }
  });
  it('refuses a price above the MRP, no variants, and a status', () => {
    expect(pathsOf({ variants: [{ ...variant, mrpPaise: 40000 }] })).toEqual(['variants.0.pricePaise']);
    expect(pathsOf({ variants: [{ ...variant, amazonBuffer: -1 }] })).toEqual(['variants.0.amazonBuffer']);
    expect(pathsOf({ variants: [] })).toEqual(['variants']);
    expect(productCreateSchema.safeParse({ ...product, status: 'ACTIVE' }).success).toBe(false);
  });
  it('lists every combination', () => {
    expect(combinations([])).toEqual([[]]);
    expect(combinations(product.options)).toEqual([['2.4', 'Red'], ['2.6', 'Red']]);
  });
  it('suggests SKUs and web addresses', () => {
    expect(suggestSku('Evil Eye Bangle', ['2.4', 'Red'])).toBe('EEB-24-RED');
    expect(suggestSku('Jhumka', [])).toBe('JHUM');
    expect(suggestSku('', [])).toBe('');
    expect(slugify("  Queen's Évil-Eye  Bangle! ")).toBe('queens-evil-eye-bangle');
    expect(slugify('कंगन')).toBe('product');
    expect(freeSlug('Rings', [])).toBe('rings');
    expect(freeSlug('Rings', ['rings', 'rings-2', 'rings-box'])).toBe('rings-3');
  });
});

import { describe, expect, it } from 'vitest';
import { stockUpdateSchema, variantPricingSchema } from './admin-catalogue.js';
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

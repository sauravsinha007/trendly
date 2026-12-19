import { ConflictException } from '@nestjs/common';
import type { Staff } from '@trendly/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toAdminVariant, type AdminVariantRow } from '../src/products/admin-product-view.js';
import { PhotoStore } from '../src/photos/photo-store.js';
import { AdminProductsService } from '../src/products/admin-products.service.js';
import { productSelect } from '../src/products/product-view.js';

const me: Staff = { id: 'asha', email: 'asha@example.com', name: 'Asha', role: 'ADMIN', active: true };
const pricing = {
  pricePaise: 49900,
  mrpPaise: 79900,
  wholesalePricePaise: null,
  amazonPricePaise: null,
  flipkartPricePaise: null,
  deliveryChargePaise: null,
  weightGrams: null,
};

let row: AdminVariantRow & { product: { id: string; name: string } };
let log: string[];
let changes: unknown[];
const tx = {
  productVariant: {
    findUnique: async () => structuredClone(row),
    findUniqueOrThrow: async () => structuredClone(row),
    update: vi.fn(async ({ data }: { data: object }) => Object.assign(row, data)),
  },
  stock: {
    updateMany: async ({ where, data }: { where: { onHand: number }; data: object }) => {
      if (row.stock?.onHand !== where.onHand) return { count: 0 };
      Object.assign(row.stock, data);
      return { count: 1 };
    },
  },
  stockChange: { create: async ({ data }: { data: unknown }) => void changes.push(data) },
  activityLog: { create: async ({ data }: { data: { summary: string } }) => void log.push(data.summary) },
};
const service = new AdminProductsService({ $transaction: (work: (t: unknown) => unknown) => work(tx) }, new PhotoStore({}));

beforeEach(() => {
  log = [];
  changes = [];
  tx.productVariant.update.mockClear();
  row = {
    id: 'v1',
    sku: 'EEB-24',
    hidden: false,
    ...pricing,
    stock: { onHand: 5, held: 0, amazonBuffer: 0, lowStockLevel: 2 },
    optionValues: [{ optionValue: { value: '2.4' } }],
    product: { id: 'p1', name: 'Evil Eye Bangle' },
  };
});

describe('admin prices', () => {
  it('saves and logs only what changed', async () => {
    await service.setPricing(me, 'v1', { ...pricing, pricePaise: 54900, wholesalePricePaise: 20000, weightGrams: 35 });
    expect(log).toEqual([
      'Evil Eye Bangle (2.4): selling price ₹499 → ₹549, wholesale price not set → ₹200, weight not set → 35 g',
    ]);
  });
  it('writes nothing when nothing changed', async () => {
    await service.setPricing(me, 'v1', pricing);
    expect(tx.productVariant.update).not.toHaveBeenCalled();
    expect(log).toEqual([]);
  });
  it('never reads private prices for the public store', () => {
    const publicFields = Object.keys(productSelect.variants.select);
    for (const field of ['wholesalePricePaise', 'amazonPricePaise', 'flipkartPricePaise', 'deliveryChargePaise', 'weightGrams', 'sku']) {
      expect(publicFields).not.toContain(field);
    }
  });
});

describe('admin stock', () => {
  const update = { expectedOnHand: 5, amazonBuffer: 0, lowStockLevel: 2, reason: 'DAMAGED', note: 'Broken clasp' } as const;
  it('records the change, the reason and the person', async () => {
    const after = await service.setStock(me, 'v1', { ...update, onHand: 0 });
    expect(after).toMatchObject({ onHand: 0, sellable: 0, stockState: 'out' });
    expect(changes).toEqual([
      { variantId: 'v1', staffId: 'asha', onHandBefore: 5, onHandAfter: 0, reason: 'DAMAGED', note: 'Broken clasp' },
    ]);
    expect(log).toEqual(['Evil Eye Bangle (2.4): stock 5 → 0 (Damaged or lost: Broken clasp)']);
  });
  it('refuses to overwrite a count that changed meanwhile', async () => {
    row.stock!.onHand = 4;
    await expect(service.setStock(me, 'v1', { ...update, onHand: 10 })).rejects.toBeInstanceOf(ConflictException);
    expect(row.stock!.onHand).toBe(4);
    expect(changes).toEqual([]);
  });
  it('tells in, low and out of stock apart', () => {
    const state = (onHand: number, held = 0, amazonBuffer = 0) =>
      toAdminVariant({ ...row, stock: { onHand, held, amazonBuffer, lowStockLevel: 2 } }).stockState;
    expect(state(3)).toBe('in');
    expect(state(2)).toBe('low');
    expect(state(5, 2, 1)).toBe('low');
    expect(state(3, 1, 2)).toBe('out');
    expect(toAdminVariant({ ...row, stock: null }).stockState).toBe('out');
  });
});

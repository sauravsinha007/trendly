import { BadRequestException, ConflictException } from '@nestjs/common';
import type { ProductCreate, Staff } from '@trendly/shared';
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

describe('deleting a product', () => {
  const events: string[] = [];
  let found: object | null;
  const db = {
    $transaction: async (work: (t: unknown) => unknown) => {
      const result = await work(db);
      events.push('saved');
      return result;
    },
    $queryRaw: async () => [],
    product: { findUnique: async () => found, delete: async () => void events.push('row deleted') },
    activityLog: tx.activityLog,
  };
  const store = new PhotoStore({});
  store.remove = async (key, widths) => void events.push(`${key} ${widths.join(',')}`);
  const deleting = new AdminProductsService(db, store);

  it('removes the rows first, then every uploaded photo', async () => {
    found = {
      name: 'Moon Ring',
      images: [{ storageKey: 'products/p1/a', widths: [400, 800] }, { storageKey: null, widths: [] }, { storageKey: 'products/p1/b', widths: [400] }],
      variants: [{ sku: 'MR-6' }, { sku: 'MR-7' }],
    };
    expect(await deleting.remove(me, 'p1')).toEqual({ id: 'p1' });
    expect(events).toEqual(['row deleted', 'saved', 'products/p1/a 400,800', 'products/p1/b 400']);
    expect(log).toEqual(['Deleted Moon Ring for good: MR-6, MR-7']);
  });
  it('touches no photo when the product is not there', async () => {
    events.length = 0;
    found = null;
    await expect(deleting.remove(me, 'gone')).rejects.toThrow('Product not found');
    expect(events).toEqual([]);
  });
});

describe('adding a product', () => {
  const details = { name: 'Moon Ring', categoryId: 'rings', finish: 'SILVER', description: '', stone: null, material: 'Brass', care: null } as const;
  const product: ProductCreate = {
    ...details,
    options: [{ name: 'Size', values: ['6', '7'] }],
    variants: [
      { ...pricing, values: ['7'], sku: 'MR-7', onHand: 4, amazonBuffer: 1, lowStockLevel: 3 },
      { ...pricing, values: ['6'], sku: 'MR-6', onHand: 0, amazonBuffer: 0, lowStockLevel: 2 },
    ],
  };
  type Data = { data: Record<string, unknown> };
  let saved: Record<string, unknown[]>;
  let skus: string[];
  let slugs: string[];
  let current: Record<string, unknown>;
  const many = (table: string) => async ({ data }: { data: unknown[] }) => void (saved[table] = data);
  const db = {
    category: { findUnique: async ({ where }: { where: { id: string } }) => (where.id === 'rings' ? { id: 'rings' } : null) },
    product: {
      findMany: async () => slugs.map((slug) => ({ slug })),
      create: async ({ data }: Data) => {
        saved.product = [data];
        current = { ...data, status: 'DRAFT' };
        return { id: 'new', options: [{ id: 'size', values: [{ id: 'six', value: '6' }, { id: 'seven', value: '7' }] }] };
      },
      findUnique: async () => view(),
      update: async ({ data }: Data) => {
        Object.assign(current, data);
        return view();
      },
    },
    productVariant: {
      findMany: async ({ where }: { where: { sku: { in: string[] } } }) =>
        skus.filter((sku) => where.sku.in.includes(sku)).map((sku) => ({ sku })),
      // Returned in another order, as a database may.
      createManyAndReturn: async ({ data }: { data: { sku: string }[] }) => {
        saved.variants = data;
        return data.map(({ sku }) => ({ id: `id-${sku}`, sku })).toReversed();
      },
    },
    variantOptionValue: { createMany: many('values') },
    stock: { createMany: many('stock') },
    stockChange: { createMany: many('stockChanges') },
    activityLog: tx.activityLog,
  };
  const view = () => ({ ...current, category: { name: 'Rings' }, images: [], options: [], variants: [] });
  const adding = new AdminProductsService({ ...db, $transaction: (work: (t: unknown) => unknown) => work(db) }, new PhotoStore({}));

  beforeEach(() => {
    saved = {};
    skus = [];
    slugs = [];
  });

  it('saves a draft with the right value, stock and reason for each variant', async () => {
    const after = await adding.create(me, product);
    expect(after.status).toBe('DRAFT');
    expect(saved.product).toMatchObject([{ slug: 'moon-ring', description: null, material: 'Brass' }]);
    expect(saved.values).toEqual([
      { variantId: 'id-MR-7', optionId: 'size', optionValueId: 'seven' },
      { variantId: 'id-MR-6', optionId: 'size', optionValueId: 'six' },
    ]);
    expect(saved.stock).toEqual([
      { variantId: 'id-MR-7', onHand: 4, amazonBuffer: 1, lowStockLevel: 3 },
      { variantId: 'id-MR-6', onHand: 0, amazonBuffer: 0, lowStockLevel: 2 },
    ]);
    expect(saved.variants?.[0]).not.toHaveProperty('onHand');
    expect(saved.stockChanges).toMatchObject([{ variantId: 'id-MR-7', staffId: 'asha', onHandBefore: 0, onHandAfter: 4 }]);
    expect(log).toEqual(['Added Moon Ring as a draft: MR-7, MR-6; 4 in stock']);
  });
  it('numbers the web address when the name is used already', async () => {
    slugs = ['moon-ring', 'moon-ring-2', 'moon-ring-box'];
    await adding.create(me, product);
    expect(saved.product).toMatchObject([{ slug: 'moon-ring-3' }]);
  });
  it('refuses a used SKU and an unknown category, saving nothing', async () => {
    skus = ['MR-6'];
    await expect(adding.create(me, product)).rejects.toThrow('Already used by another product: SKU MR-6');
    await expect(adding.create(me, { ...product, categoryId: 'gone' })).rejects.toBeInstanceOf(BadRequestException);
    expect(saved).toEqual({});
    expect(log).toEqual([]);
  });
  it('changes details and status, and logs each once', async () => {
    await adding.create(me, product);
    log = [];
    await adding.setDetails(me, 'new', { ...details, stone: 'Pearl', status: 'ACTIVE' });
    expect(log).toEqual(['Moon Ring: changed stone', 'Put on sale: Moon Ring']);
    await adding.setDetails(me, 'new', { ...details, stone: 'Pearl', status: 'ACTIVE' });
    expect(log).toHaveLength(2);
    expect(current.slug).toBe('moon-ring');
  });
});

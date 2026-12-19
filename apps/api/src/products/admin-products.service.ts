import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { PrismaClient } from '@trendly/database';
import {
  formatPaise,
  stockReasonNames,
  type AdminProduct,
  type AdminVariant,
  type Staff,
  type StockUpdate,
  type VariantPricing,
} from '@trendly/shared';
import { DATABASE } from '../database.module.js';
import { PhotoStore } from '../photos/photo-store.js';
import { logActivity } from '../staff/activity.js';
import { adminProductSelect, adminVariantSelect, toAdminProduct, toAdminVariant } from './admin-product-view.js';

const pricingNames: Record<keyof VariantPricing, string> = {
  pricePaise: 'selling price',
  mrpPaise: 'MRP',
  wholesalePricePaise: 'wholesale price',
  amazonPricePaise: 'Amazon price',
  flipkartPricePaise: 'Flipkart price',
  deliveryChargePaise: 'delivery charge',
  weightGrams: 'weight',
};

const show = (field: keyof VariantPricing, value: number | null) =>
  value === null ? 'not set' : field === 'weightGrams' ? `${value} g` : formatPaise(value);

@Injectable()
export class AdminProductsService {
  private readonly db: PrismaClient;
  constructor(
    @Inject(DATABASE) db: object,
    @Inject(PhotoStore) private readonly photos: PhotoStore,
  ) {
    this.db = db as PrismaClient;
  }

  /** Every product, drafts included. The shop has tens of pieces, so the panel searches and filters them itself. */
  async list(): Promise<AdminProduct[]> {
    const rows = await this.db.product.findMany({
      select: adminProductSelect,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
    return rows.map((row) => toAdminProduct(row, this.photos));
  }

  async find(id: string): Promise<AdminProduct> {
    const row = await this.db.product.findUnique({ where: { id }, select: adminProductSelect });
    if (!row) throw new NotFoundException('Product not found');
    return toAdminProduct(row, this.photos);
  }

  async setPricing(me: Staff, variantId: string, pricing: VariantPricing): Promise<AdminVariant> {
    return this.db.$transaction(async (tx) => {
      const before = await tx.productVariant.findUnique({
        where: { id: variantId },
        select: { ...adminVariantSelect, product: { select: { id: true, name: true } } },
      });
      if (!before) throw new NotFoundException('Product not found');

      const changes = (Object.keys(pricingNames) as (keyof VariantPricing)[])
        .filter((field) => before[field] !== pricing[field])
        .map((field) => `${pricingNames[field]} ${show(field, before[field])} → ${show(field, pricing[field])}`);
      const { product, ...variant } = before;
      if (changes.length === 0) return toAdminVariant(variant);

      const after = toAdminVariant(
        await tx.productVariant.update({ where: { id: variantId }, data: pricing, select: adminVariantSelect }),
      );
      await logActivity(tx, me, {
        action: 'product.pricing',
        entity: 'product',
        entityId: product.id,
        summary: `${nameOf(product.name, after)}: ${changes.join(', ')}`,
      });
      return after;
    });
  }

  async setStock(
    me: Staff,
    variantId: string,
    { onHand, expectedOnHand, amazonBuffer, lowStockLevel, reason, note }: StockUpdate,
  ): Promise<AdminVariant> {
    return this.db.$transaction(async (tx) => {
      const select = { ...adminVariantSelect, product: { select: { id: true, name: true } } } as const;
      const found = await tx.productVariant.findUnique({ where: { id: variantId }, select });
      if (!found) throw new NotFoundException('Product not found');
      if (!found.stock) await tx.stock.upsert({ where: { variantId }, create: { variantId }, update: {} });

      // Saves only if the count is still what the person saw, so a sale in between is never lost.
      const { count } = await tx.stock.updateMany({
        where: { variantId, onHand: expectedOnHand },
        data: { onHand, amazonBuffer, lowStockLevel },
      });
      if (count === 0) {
        throw new ConflictException('The stock changed while you were editing. Reload to see the new count.');
      }
      if (onHand !== expectedOnHand) {
        await tx.stockChange.create({
          data: { variantId, staffId: me.id, onHandBefore: expectedOnHand, onHandAfter: onHand, reason, note },
        });
      }

      const old = found.stock ?? { amazonBuffer: 0, lowStockLevel: 2 };
      const changes = [
        onHand !== expectedOnHand &&
          `stock ${expectedOnHand} → ${onHand} (${stockReasonNames[reason]}${note ? `: ${note}` : ''})`,
        amazonBuffer !== old.amazonBuffer && `Amazon buffer ${old.amazonBuffer} → ${amazonBuffer}`,
        lowStockLevel !== old.lowStockLevel && `low-stock level ${old.lowStockLevel} → ${lowStockLevel}`,
      ].filter(Boolean);
      const { product, ...variant } = await tx.productVariant.findUniqueOrThrow({ where: { id: variantId }, select });
      const after = toAdminVariant(variant);
      if (changes.length > 0) {
        await logActivity(tx, me, {
          action: 'product.stock',
          entity: 'product',
          entityId: product.id,
          summary: `${nameOf(product.name, after)}: ${changes.join(', ')}`,
        });
      }
      return after;
    });
  }
}

const nameOf = (product: string, variant: AdminVariant) =>
  variant.label ? `${product} (${variant.label})` : product;

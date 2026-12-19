import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, type PrismaClient } from '@trendly/database';
import {
  formatPaise,
  freeSlug,
  slugify,
  stockReasonNames,
  type AdminProduct,
  type AdminVariant,
  type ProductCreate,
  type ProductDetails,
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

const detailNames: Record<Exclude<keyof ProductDetails, 'status'>, string> = {
  name: 'name',
  categoryId: 'category',
  finish: 'finish',
  description: 'description',
  stone: 'stone',
  material: 'material',
  care: 'care',
};
const statusActions: Record<ProductDetails['status'], string> = {
  DRAFT: 'Moved to draft',
  ACTIVE: 'Put on sale',
  ARCHIVED: 'Archived',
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

  /** Adds a product as a draft, with its options, variants and first stock, all or nothing (A3). */
  async create(me: Staff, { options, variants, ...details }: ProductCreate): Promise<AdminProduct> {
    // Checked before the transaction, to keep it short. If someone takes a SKU or address
    // in between, the database refuses it below.
    const [taken, slug] = await Promise.all([
      this.db.productVariant.findMany({
        where: { sku: { in: variants.map(({ sku }) => sku) } },
        select: { sku: true },
      }),
      this.freeSlug(details.name),
      this.needCategory(this.db, details.categoryId),
    ]);
    if (taken.length > 0) {
      throw new ConflictException(`Already used by another product: SKU ${taken.map(({ sku }) => sku).join(', ')}`);
    }
    const save = async (tx: Prisma.TransactionClient): Promise<string> => {
      const { id, options: saved } = await tx.product.create({
        data: {
          ...withoutBlanks(details),
          slug,
          options: {
            create: options.map(({ name, values }, position) => ({
              name,
              position,
              values: { create: values.map((value, index) => ({ value, position: index })) },
            })),
          },
        },
        select: {
          id: true,
          options: {
            select: { id: true, values: { select: { id: true, value: true } } },
            orderBy: { position: 'asc' },
          },
        },
      });
      // Looked up once, so each combination below is only a few ids.
      const valueIds = saved.map((option) => new Map(option.values.map(({ id: valueId, value }) => [value, valueId])));

      const rows = await tx.productVariant.createManyAndReturn({
        data: variants.map(
          ({ values: _values, onHand: _onHand, amazonBuffer: _amazonBuffer, lowStockLevel: _lowStockLevel, ...variant }, position) => ({
            ...variant,
            position,
            productId: id,
          }),
        ),
        select: { id: true, sku: true },
      });
      const variantIds = new Map(rows.map((row) => [row.sku, row.id]));
      const idOf = (sku: string) => variantIds.get(sku)!;
      await tx.variantOptionValue.createMany({
        data: variants.flatMap(({ sku, values }) =>
          values.map((value, index) => ({
            variantId: idOf(sku),
            optionId: saved[index]!.id,
            optionValueId: valueIds[index]!.get(value)!,
          })),
        ),
      });
      await tx.stock.createMany({
        data: variants.map(({ sku, onHand, amazonBuffer, lowStockLevel }) => ({ variantId: idOf(sku), onHand, amazonBuffer, lowStockLevel })),
      });
      await tx.stockChange.createMany({
        data: variants
          .filter(({ onHand }) => onHand > 0)
          .map(({ sku, onHand }) => ({
            variantId: idOf(sku),
            staffId: me.id,
            onHandBefore: 0,
            onHandAfter: onHand,
            reason: 'NEW_STOCK' as const,
            note: 'First stock',
          })),
      });
      const pieces = variants.reduce((sum, { onHand }) => sum + onHand, 0);
      await logActivity(tx, me, {
        action: 'product.created',
        entity: 'product',
        entityId: id,
        summary: `Added ${details.name} as a draft: ${skuList(variants)}; ${pieces} in stock`,
      });
      return id;
    };
    let id: string;
    try {
      // Several trips to the database: the usual 5 seconds could run out on a slow connection.
      id = await this.db.$transaction(save, { timeout: 20_000 });
    } catch (error) {
      // Someone else took the same SKU or web address in the same moment.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Another product was just added with the same name or SKU. Try again.');
      }
      throw error;
    }
    return this.find(id);
  }

  /** Changes what customers read, and whether the product is on the website. Its web address stays, so links keep working. */
  async setDetails(me: Staff, id: string, input: ProductDetails): Promise<AdminProduct> {
    const details = withoutBlanks(input);
    return this.db.$transaction(async (tx) => {
      const before = await tx.product.findUnique({ where: { id }, select: adminProductSelect });
      if (!before) throw new NotFoundException('Product not found');
      const changed = (Object.keys(detailNames) as (keyof typeof detailNames)[]).filter(
        (field) => before[field] !== details[field],
      );
      const moved = before.status !== details.status;
      if (changed.length === 0 && !moved) return toAdminProduct(before, this.photos);
      if (changed.includes('categoryId')) await this.needCategory(tx, details.categoryId);

      const after = await tx.product.update({ where: { id }, data: details, select: adminProductSelect });
      const log = (action: string, summary: string) =>
        logActivity(tx, me, { action, entity: 'product', entityId: id, summary });
      if (changed.length > 0) {
        const name = before.name === after.name ? after.name : `${before.name} (now ${after.name})`;
        await log('product.details', `${name}: changed ${changed.map((field) => detailNames[field]).join(', ')}`);
      }
      if (moved) await log('product.status', `${statusActions[after.status]}: ${after.name}`);
      return toAdminProduct(after, this.photos);
    });
  }

  /**
   * Deletes a product for good, with its options, variants, stock history and photos.
   * The activity log keeps a line about it. Once orders exist (A8), refuse here when
   * the product has been sold: those are archived instead.
   */
  async remove(me: Staff, id: string): Promise<{ id: string }> {
    const images = await this.db.$transaction(async (tx) => {
      // Waits for a photo upload to finish, so its files are not missed. One that comes later cleans up after itself.
      await tx.$queryRaw`SELECT "id" FROM "Product" WHERE "id" = ${id} FOR UPDATE`;
      const product = await tx.product.findUnique({
        where: { id },
        select: {
          name: true,
          images: { select: { storageKey: true, widths: true } },
          variants: { select: { sku: true }, orderBy: { position: 'asc' } },
        },
      });
      if (!product) throw new NotFoundException('Product not found');
      await tx.product.delete({ where: { id } });
      await logActivity(tx, me, {
        action: 'product.deleted',
        entity: 'product',
        entityId: id,
        summary: `Deleted ${product.name} for good: ${skuList(product.variants)}`,
      });
      return product.images;
    });
    // Files go only after the database agreed, so a product still on show never loses its photos.
    await Promise.all(images.map(({ storageKey, widths }) => storageKey && this.photos.remove(storageKey, widths)));
    return { id };
  }

  private async needCategory(tx: Prisma.TransactionClient, id: string): Promise<void> {
    if (!(await tx.category.findUnique({ where: { id }, select: { id: true } }))) {
      throw new BadRequestException('This category no longer exists. Choose another.');
    }
  }

  /** The name as a web address, with a number added when another product has it. */
  private async freeSlug(name: string): Promise<string> {
    const rows = await this.db.product.findMany({ where: { slug: { startsWith: slugify(name) } }, select: { slug: true } });
    return freeSlug(name, rows.map((row) => row.slug));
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

/** An empty text is saved as not set. */
const withoutBlanks = <T extends Pick<ProductDetails, 'description' | 'stone' | 'material' | 'care'>>(details: T): T => ({
  ...details,
  description: details.description || null,
  stone: details.stone || null,
  material: details.material || null,
  care: details.care || null,
});

const skuList = (variants: { sku: string }[]) =>
  variants.length > 5 ? `${variants.length} combinations` : variants.map(({ sku }) => sku).join(', ');

const nameOf = (product: string, variant: AdminVariant) =>
  variant.label ? `${product} (${variant.label})` : product;

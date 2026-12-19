import { randomUUID } from 'node:crypto';
import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma, PrismaClient } from '@trendly/database';
import { maxPhotos, type AdminProduct, type PhotosUpdate, type Staff } from '@trendly/shared';
import { DATABASE } from '../database.module.js';
import { adminProductSelect, toAdminProduct } from '../products/admin-product-view.js';
import { logActivity } from '../staff/activity.js';
import { PhotoStore } from './photo-store.js';
import { resizePhoto } from './resize.js';

/** Product photos: add, describe, reorder and remove (A4). */
@Injectable()
export class PhotosService {
  private readonly db: PrismaClient;
  constructor(
    @Inject(DATABASE) db: object,
    @Inject(PhotoStore) private readonly store: PhotoStore,
  ) {
    this.db = db as PrismaClient;
  }

  async add(me: Staff, productId: string, file: Buffer): Promise<AdminProduct> {
    this.store.requireReady();
    const found = await this.db.product.findUnique({
      where: { id: productId },
      select: { _count: { select: { images: true } } },
    });
    if (!found) throw new NotFoundException('Product not found');
    if (found._count.images >= maxPhotos) throw tooMany();

    const files = await resizePhoto(file);
    const widths = files.map((item) => item.width);
    const storageKey = `products/${productId}/${randomUUID()}`;
    await this.store.save(storageKey, files);
    try {
      return await this.change(productId, async (tx, product) => {
        // Counted again under the lock, in case two people were uploading.
        if (product.images.length >= maxPhotos) throw tooMany();
        const last = Math.max(-1, ...product.images.map((image) => image.position));
        await tx.productImage.create({
          data: { productId, storageKey, widths, alt: product.name, position: last + 1 },
        });
        await logActivity(tx, me, entry(productId, 'photo.added', `${product.name}: added a photo`));
      });
    } catch (error) {
      await this.store.remove(storageKey, widths);
      throw error;
    }
  }

  /** Saves the order, descriptions and marks of all the product's photos together. */
  update(me: Staff, productId: string, photos: PhotosUpdate): Promise<AdminProduct> {
    return this.change(productId, async (tx, product) => {
      const known = new Set(product.images.map((image) => image.id));
      if (photos.length !== known.size || photos.some((photo) => !known.delete(photo.id))) {
        throw new ConflictException('The photos changed while you were editing. Reload to see them.');
      }
      const values = new Set(product.options.flatMap((option) => option.values.map((value) => value.id)));
      for (const [position, { id, alt, worn, optionValueId }] of photos.entries()) {
        if (optionValueId !== null && !values.has(optionValueId)) {
          throw new BadRequestException('That choice does not belong to this product');
        }
        await tx.productImage.update({ where: { id }, data: { position, alt, isWorn: worn, optionValueId } });
      }
      await logActivity(tx, me, entry(productId, 'photo.updated', `${product.name}: changed photo order or details`));
    });
  }

  async remove(me: Staff, productId: string, photoId: string): Promise<AdminProduct> {
    let removed: { storageKey: string | null; widths: number[] } | undefined;
    const after = await this.change(productId, async (tx, product) => {
      removed = product.images.find((image) => image.id === photoId);
      if (!removed) throw new NotFoundException('Photo not found');
      await tx.productImage.delete({ where: { id: photoId } });
      await logActivity(tx, me, entry(productId, 'photo.removed', `${product.name}: removed a photo`));
    });
    // Files go only after the database agreed, so a photo on show never loses its file.
    if (removed?.storageKey) await this.store.remove(removed.storageKey, removed.widths);
    return after;
  }

  /** Runs a change with the product locked, so photo edits happen one after another. */
  private change(
    productId: string,
    work: (tx: Prisma.TransactionClient, product: LockedProduct) => Promise<void>,
  ): Promise<AdminProduct> {
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Product" WHERE "id" = ${productId} FOR UPDATE`;
      const product = await tx.product.findUnique({ where: { id: productId }, select: lockedSelect });
      if (!product) throw new NotFoundException('Product not found');
      await work(tx, product);
      const after = await tx.product.findUniqueOrThrow({ where: { id: productId }, select: adminProductSelect });
      return toAdminProduct(after, this.store);
    });
  }
}

const lockedSelect = {
  name: true,
  images: { select: { id: true, position: true, storageKey: true, widths: true } },
  options: { select: { values: { select: { id: true } } } },
} satisfies Prisma.ProductSelect;
type LockedProduct = Prisma.ProductGetPayload<{ select: typeof lockedSelect }>;

const tooMany = () => new BadRequestException(`A product can have at most ${maxPhotos} photos. Remove one first`);
const entry = (entityId: string, action: string, summary: string) => ({ action, entity: 'product', entityId, summary });

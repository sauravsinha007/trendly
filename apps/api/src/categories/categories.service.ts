import { randomUUID } from 'node:crypto';
import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, type PrismaClient } from '@trendly/database';
import { freeSlug, type AdminCategory, type CategoryCreate, type CategoryOrder, type CategoryUpdate, type Staff } from '@trendly/shared';
import { DATABASE } from '../database.module.js';
import { PhotoStore } from '../photos/photo-store.js';
import { categoryImage, categoryImageSelect } from '../photos/photo-view.js';
import { resizePhoto } from '../photos/resize.js';
import { logActivity } from '../staff/activity.js';

const select = {
  id: true,
  name: true,
  hidden: true,
  ...categoryImageSelect,
  _count: { select: { products: true } },
} satisfies Prisma.CategorySelect;
type Row = Prisma.CategoryGetPayload<{ select: typeof select }>;

/** Adds, renames, reorders and hides categories, and sets their images (A7). */
@Injectable()
export class CategoriesService {
  private readonly db: PrismaClient;
  constructor(
    @Inject(DATABASE) db: object,
    @Inject(PhotoStore) private readonly photos: PhotoStore,
  ) {
    this.db = db as PrismaClient;
  }

  list(): Promise<AdminCategory[]> {
    return this.listIn(this.db);
  }

  create(me: Staff, { name }: CategoryCreate): Promise<AdminCategory> {
    return this.change(async (tx) => {
      const all = await tx.category.findMany({ select: { id: true, name: true, slug: true, position: true } });
      refuseSameName(all, name);
      const row = await tx.category.create({
        data: {
          name,
          slug: freeSlug(name, all.map(({ slug }) => slug)),
          position: Math.max(-1, ...all.map(({ position }) => position)) + 1,
        },
        select,
      });
      await logActivity(tx, me, entry(row.id, 'category.created', `Added the category ${name}`));
      return this.toCategory(row);
    });
  }

  /** The web address stays when the name changes, so links keep working. */
  update(me: Staff, id: string, { name, hidden }: CategoryUpdate): Promise<AdminCategory> {
    return this.change(async (tx) => {
      const all = await tx.category.findMany({ select });
      const before = all.find((category) => category.id === id);
      if (!before) throw notFound();
      if (before.name === name && before.hidden === hidden) return this.toCategory(before);
      refuseSameName(all.filter((category) => category.id !== id), name);

      const row = await tx.category.update({ where: { id }, data: { name, hidden }, select });
      if (before.name !== name) {
        await logActivity(tx, me, entry(id, 'category.renamed', `Renamed the category ${before.name} to ${name}`));
      }
      if (before.hidden !== hidden) {
        await logActivity(tx, me, entry(id, 'category.hidden', `${hidden ? 'Hid' : 'Showed'} the category ${name}`));
      }
      return this.toCategory(row);
    });
  }

  reorder(me: Staff, ids: CategoryOrder): Promise<AdminCategory[]> {
    return this.change(async (tx) => {
      const before = await this.listIn(tx);
      const known = new Set(before.map(({ id }) => id));
      if (ids.length !== known.size || ids.some((id) => !known.delete(id))) {
        throw new ConflictException('The categories changed while you were editing. Reload to see them.');
      }
      if (ids.every((id, index) => before[index]!.id === id)) return before;
      for (const [position, id] of ids.entries()) await tx.category.update({ where: { id }, data: { position } });
      const after = await this.listIn(tx);
      await logActivity(tx, me, entry('all', 'category.order', `Changed the category order to ${after.map(({ name }) => name).join(', ')}`));
      return after;
    });
  }

  async setImage(me: Staff, id: string, file: Buffer): Promise<AdminCategory> {
    this.photos.requireReady();
    if (!(await this.db.category.findUnique({ where: { id }, select: { id: true } }))) throw notFound();
    const files = await resizePhoto(file);
    const imageWidths = files.map(({ width }) => width);
    // A new folder every time, because browsers keep an address's photo for good.
    const imageKey = `categories/${id}/${randomUUID()}`;
    await this.photos.save(imageKey, files);

    let before: Row | null = null;
    let after: AdminCategory;
    try {
      after = await this.change(async (tx) => {
        // Locked, so when two people change it together the files of both old images are removed.
        await tx.$queryRaw`SELECT "id" FROM "Category" WHERE "id" = ${id} FOR UPDATE`;
        before = await tx.category.findUnique({ where: { id }, select });
        if (!before) throw notFound();
        const row = await tx.category.update({ where: { id }, data: { imageUrl: null, imageKey, imageWidths }, select });
        const verb = before.imageKey || before.imageUrl ? 'Changed' : 'Added';
        await logActivity(tx, me, entry(id, 'category.image', `${verb} the image of the category ${row.name}`));
        return this.toCategory(row);
      });
    } catch (error) {
      await this.photos.remove(imageKey, imageWidths);
      throw error;
    }
    // The old files go only after the database agreed, so an image on show never loses its file.
    const old = before as Row | null;
    if (old?.imageKey) await this.photos.remove(old.imageKey, old.imageWidths);
    return after;
  }

  private toCategory(row: Row): AdminCategory {
    const image = categoryImage(row, this.photos);
    return {
      id: row.id,
      name: row.name,
      hidden: row.hidden,
      products: row._count.products,
      imageUrl: image && (image.sizes[0]?.url ?? image.url),
    };
  }

  private async listIn(tx: Prisma.TransactionClient): Promise<AdminCategory[]> {
    const rows = await tx.category.findMany({ select, orderBy: [{ position: 'asc' }, { name: 'asc' }] });
    return rows.map((row) => this.toCategory(row));
  }

  private async change<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    try {
      return await this.db.$transaction(work, { timeout: 20_000 });
    } catch (error) {
      // Two people added the same name in the same moment.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw nameTaken();
      throw error;
    }
  }
}

const notFound = () => new NotFoundException('Category not found');
const nameTaken = () => new ConflictException('There is already a category with this name');
function refuseSameName(others: { name: string }[], name: string) {
  if (others.some((other) => other.name.toLowerCase() === name.toLowerCase())) throw nameTaken();
}
const entry = (entityId: string, action: string, summary: string) => ({ action, entity: 'category', entityId, summary });

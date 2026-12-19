import { Inject, Injectable } from '@nestjs/common';
import type { Prisma, PrismaClient } from '@trendly/database';
import type { CategoryTile, Product, ProductList, ProductQuery } from '@trendly/shared';
import { DATABASE } from '../database.module.js';
import { PhotoStore } from '../photos/photo-store.js';
import { categoryImage, categoryImageSelect } from '../photos/photo-view.js';
import { productSelect, toProduct } from './product-view.js';

@Injectable()
export class ProductsService {
  private readonly db: PrismaClient;
  constructor(
    @Inject(DATABASE) db: object,
    @Inject(PhotoStore) private readonly photos: PhotoStore,
  ) {
    this.db = db as PrismaClient;
  }

  async list({ category, finish, page, pageSize }: ProductQuery): Promise<ProductList> {
    const where: Prisma.ProductWhereInput = {
      status: 'ACTIVE',
      finish,
      category: { slug: category, hidden: false },
    };
    const [items, total] = await Promise.all([
      this.db.product.findMany({
        where,
        select: productSelect,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.db.product.count({ where }),
    ]);
    return { items: items.map((row) => toProduct(row, this.photos)), total };
  }

  async findBySlug(slug: string): Promise<Product | null> {
    const row = await this.db.product.findFirst({
      where: { slug, status: 'ACTIVE', category: { hidden: false } },
      select: productSelect,
    });
    return row && toProduct(row, this.photos);
  }

  /** Categories with something on sale, so a new empty one does not lead customers to an empty page. */
  async categories(): Promise<CategoryTile[]> {
    const rows = await this.db.category.findMany({
      where: { hidden: false, products: { some: { status: 'ACTIVE' } } },
      select: { slug: true, name: true, ...categoryImageSelect },
      orderBy: { position: 'asc' },
    });
    return rows.map((row) => ({ slug: row.slug, name: row.name, image: categoryImage(row, this.photos) }));
  }
}

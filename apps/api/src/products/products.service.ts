import { Inject, Injectable } from '@nestjs/common';
import type { Prisma, PrismaClient } from '@trendly/database';
import type { Category, Product, ProductList, ProductQuery } from '@trendly/shared';
import { DATABASE } from '../database.module.js';
import { PhotoStore } from '../photos/photo-store.js';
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

  categories(): Promise<Category[]> {
    return this.db.category.findMany({
      where: { hidden: false },
      select: { slug: true, name: true },
      orderBy: { position: 'asc' },
    });
  }
}

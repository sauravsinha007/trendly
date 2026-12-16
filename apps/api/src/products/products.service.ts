import { Inject, Injectable } from '@nestjs/common';
import type { Prisma, PrismaClient } from '@trendly/database';
import type { Category, Product, ProductList, ProductQuery } from '@trendly/shared';
import { DATABASE } from '../database.module.js';

/** Only these fields leave the API. Internal ones such as SKU and stock stay private. */
const publicFields = {
  id: true,
  slug: true,
  name: true,
  description: true,
  finish: true,
  stone: true,
  pricePaise: true,
  mrpPaise: true,
  category: { select: { slug: true, name: true } },
  images: { select: { url: true, alt: true }, orderBy: { position: 'asc' } },
} satisfies Prisma.ProductSelect;

@Injectable()
export class ProductsService {
  private readonly db: PrismaClient;
  constructor(@Inject(DATABASE) db: object) {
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
        select: publicFields,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.db.product.count({ where }),
    ]);
    return { items, total };
  }

  findBySlug(slug: string): Promise<Product | null> {
    return this.db.product.findFirst({
      where: { slug, status: 'ACTIVE', category: { hidden: false } },
      select: publicFields,
    });
  }

  categories(): Promise<Category[]> {
    return this.db.category.findMany({
      where: { hidden: false },
      select: { slug: true, name: true },
      orderBy: { position: 'asc' },
    });
  }
}

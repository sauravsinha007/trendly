import { Controller, Get, Inject, NotFoundException, Param, Query } from '@nestjs/common';
import { productQuerySchema, type CategoryTile, type Product, type ProductList } from '@trendly/shared';
import { validate } from '../validate.js';
import { ProductsService } from './products.service.js';

@Controller()
export class ProductsController {
  constructor(@Inject(ProductsService) private readonly products: ProductsService) {}

  @Get('products')
  list(@Query() query: Record<string, unknown>): Promise<ProductList> {
    return this.products.list(validate(productQuerySchema, query));
  }

  @Get('products/:slug')
  async get(@Param('slug') slug: string): Promise<Product> {
    const product = await this.products.findBySlug(slug);
    if (!product) throw new NotFoundException('Product not found');
    return product;
  }

  @Get('categories')
  categories(): Promise<CategoryTile[]> {
    return this.products.categories();
  }
}

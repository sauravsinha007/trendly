import { BadRequestException, Controller, Get, Inject, NotFoundException, Param, Query } from '@nestjs/common';
import { productQuerySchema, type Category, type Product, type ProductList } from '@trendly/shared';
import { ProductsService } from './products.service.js';

@Controller()
export class ProductsController {
  constructor(@Inject(ProductsService) private readonly products: ProductsService) {}

  @Get('products')
  list(@Query() query: Record<string, unknown>): Promise<ProductList> {
    const parsed = productQuerySchema.safeParse(query);
    if (!parsed.success) {
      throw new BadRequestException(
        parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
      );
    }
    return this.products.list(parsed.data);
  }

  @Get('products/:slug')
  async get(@Param('slug') slug: string): Promise<Product> {
    const product = await this.products.findBySlug(slug);
    if (!product) throw new NotFoundException('Product not found');
    return product;
  }

  @Get('categories')
  categories(): Promise<Category[]> {
    return this.products.categories();
  }
}

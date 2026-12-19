import { Body, Controller, Delete, Get, Inject, Param, Post, Put } from '@nestjs/common';
import {
  productCreateSchema,
  productDetailsSchema,
  stockUpdateSchema,
  variantPricingSchema,
  type AdminProduct,
  type AdminVariant,
  type Staff,
} from '@trendly/shared';
import { CurrentStaff, StaffCan } from '../auth/staff.guard.js';
import { validate } from '../validate.js';
import { AdminProductsService } from './admin-products.service.js';

/** Products, with their prices, weight and stock, for the admin panel (A3, A6). */
@Controller('admin')
export class AdminProductsController {
  constructor(@Inject(AdminProductsService) private readonly products: AdminProductsService) {}

  @Get('products')
  @StaffCan('view', 'catalogue')
  list(): Promise<AdminProduct[]> {
    return this.products.list();
  }

  @Get('products/:id')
  @StaffCan('view', 'catalogue')
  find(@Param('id') id: string): Promise<AdminProduct> {
    return this.products.find(id);
  }

  @Post('products')
  @StaffCan('edit', 'catalogue')
  create(@CurrentStaff() me: Staff, @Body() body: unknown): Promise<AdminProduct> {
    return this.products.create(me, validate(productCreateSchema, body));
  }

  @Put('products/:id')
  @StaffCan('edit', 'catalogue')
  setDetails(@CurrentStaff() me: Staff, @Param('id') id: string, @Body() body: unknown): Promise<AdminProduct> {
    return this.products.setDetails(me, id, validate(productDetailsSchema, body));
  }

  @Delete('products/:id')
  @StaffCan('edit', 'catalogue')
  remove(@CurrentStaff() me: Staff, @Param('id') id: string): Promise<{ id: string }> {
    return this.products.remove(me, id);
  }

  @Put('variants/:id/pricing')
  @StaffCan('edit', 'catalogue')
  setPricing(@CurrentStaff() me: Staff, @Param('id') id: string, @Body() body: unknown): Promise<AdminVariant> {
    return this.products.setPricing(me, id, validate(variantPricingSchema, body));
  }

  @Put('variants/:id/stock')
  @StaffCan('edit', 'catalogue')
  setStock(@CurrentStaff() me: Staff, @Param('id') id: string, @Body() body: unknown): Promise<AdminVariant> {
    return this.products.setStock(me, id, validate(stockUpdateSchema, body));
  }
}

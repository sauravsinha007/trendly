import { Body, Controller, Get, Inject, Param, Put } from '@nestjs/common';
import {
  stockUpdateSchema,
  variantPricingSchema,
  type AdminProduct,
  type AdminVariant,
  type Staff,
} from '@trendly/shared';
import { CurrentStaff, StaffCan } from '../auth/staff.guard.js';
import { validate } from '../validate.js';
import { AdminProductsService } from './admin-products.service.js';

/** Prices, weight and stock for the admin panel (A3, A6). */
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

import { Body, Controller, Get, Inject, Param, Post, Put } from '@nestjs/common';
import { couponInputSchema, type Coupon, type Staff } from '@trendly/shared';
import { CurrentStaff, StaffCan } from '../auth/staff.guard.js';
import { validate } from '../validate.js';
import { CouponsService } from './coupons.service.js';

/** Discount codes (A12). Only admins change them; staff can look. */
@Controller('admin/coupons')
export class CouponsController {
  constructor(@Inject(CouponsService) private readonly coupons: CouponsService) {}

  @Get()
  @StaffCan('view', 'marketing')
  list(): Promise<Coupon[]> {
    return this.coupons.list();
  }

  @Get(':id')
  @StaffCan('view', 'marketing')
  get(@Param('id') id: string): Promise<Coupon> {
    return this.coupons.get(id);
  }

  @Post()
  @StaffCan('edit', 'marketing')
  create(@CurrentStaff() me: Staff, @Body() body: unknown): Promise<Coupon> {
    return this.coupons.create(me, validate(couponInputSchema, body));
  }

  @Put(':id')
  @StaffCan('edit', 'marketing')
  update(@CurrentStaff() me: Staff, @Param('id') id: string, @Body() body: unknown): Promise<Coupon> {
    return this.coupons.update(me, id, validate(couponInputSchema, body));
  }
}

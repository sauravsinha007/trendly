import { describe, expect, it } from 'vitest';
import { couponInputSchema, couponStatus, describeDiscount, todayInIndia, type CouponInput } from './coupons.js';

const percent: CouponInput = {
  code: 'DIWALI10', kind: 'PERCENT', percentOff: 10, amountOffPaise: null, maxDiscountPaise: 20_000, minOrderPaise: 0,
  startsOn: '2026-12-01', endsOn: '2026-12-31', maxUses: 100, maxUsesPerCustomer: 1, active: true,
};
const fixed: CouponInput = { ...percent, kind: 'FIXED', percentOff: null, amountOffPaise: 10_000, maxDiscountPaise: null, minOrderPaise: 99_900 };
const wrongFields = (coupon: object) =>
  couponInputSchema.safeParse(coupon).error?.issues.map((issue) => issue.path[0]) ?? [];

describe('coupons (A12)', () => {
  it('stores the code in capitals', () => {
    expect(couponInputSchema.parse({ ...percent, code: ' diwali10 ' }).code).toBe('DIWALI10');
    expect(wrongFields({ ...percent, code: 'TEN OFF' })).toEqual(['code']);
  });
  it('keeps percentage and fixed amounts apart', () => {
    expect(wrongFields(percent)).toEqual([]);
    expect(wrongFields(fixed)).toEqual([]);
    expect(wrongFields({ ...percent, percentOff: null })).toEqual(['percentOff']);
    expect(wrongFields({ ...percent, percentOff: 100 })).toEqual(['percentOff']);
    expect(wrongFields({ ...fixed, maxDiscountPaise: 500 })).toEqual(['maxDiscountPaise']);
  });
  it('never lets a fixed discount make an order free', () => {
    expect(wrongFields({ ...fixed, minOrderPaise: 10_000 })).toEqual(['minOrderPaise']);
    expect(wrongFields({ ...fixed, minOrderPaise: 10_001 })).toEqual([]);
  });
  it('checks dates and limits against each other', () => {
    expect(wrongFields({ ...percent, endsOn: '2026-11-30' })).toEqual(['endsOn']);
    expect(wrongFields({ ...percent, endsOn: percent.startsOn })).toEqual([]);
    expect(wrongFields({ ...percent, maxUses: 2, maxUsesPerCustomer: 3 })).toEqual(['maxUsesPerCustomer']);
  });
  it('works through the whole last day, by the date in India', () => {
    expect(couponStatus(percent, '2026-11-30')).toBe('scheduled');
    expect(couponStatus(percent, '2026-12-01')).toBe('live');
    expect(couponStatus(percent, '2026-12-31')).toBe('live');
    expect(couponStatus(percent, '2027-01-01')).toBe('ended');
    expect(couponStatus({ ...percent, active: false }, '2026-12-10')).toBe('off');
    expect(todayInIndia(new Date('2026-12-31T18:29:59Z'))).toBe('2026-12-31');
    expect(todayInIndia(new Date('2026-12-31T18:30:00Z'))).toBe('2027-01-01');
  });
  it('describes the discount', () => {
    expect(describeDiscount(percent)).toBe('10% off, up to ₹200');
    expect(describeDiscount(fixed)).toBe('₹100 off');
  });
});

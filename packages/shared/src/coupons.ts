import { z } from 'zod';
import { formatPaise } from './money.js';

/** Discount codes (A12, C10). Dates are days in India; a coupon works from the start of the first to the end of the last. */

const maxPaise = 100_000_000;
const amount = z.number().int('Use at most two decimals').min(0, 'Cannot be below ₹0').max(maxPaise, 'Use at most ₹10,00,000');
const uses = z.number('Enter a whole number').int('Use a whole number').min(1, 'Use at least 1').max(1_000_000, 'Use at most 10,00,000');

export const couponKindSchema = z.enum(['PERCENT', 'FIXED']);
export type CouponKind = z.infer<typeof couponKindSchema>;

const couponFields = z.strictObject({
  /** Stored in capitals, so customers can type it either way. */
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{3,20}$/, 'Use 3 to 20 letters and numbers, without spaces'),
  kind: couponKindSchema,
  /** Only for PERCENT. */
  percentOff: z.number('Enter a whole number').int('Use a whole number').min(1, 'Use at least 1').max(90, 'Use at most 90').nullable(),
  /** Only for FIXED. */
  amountOffPaise: amount.min(100, 'Use at least ₹1').nullable(),
  /** The most a PERCENT coupon takes off. Null means no limit. */
  maxDiscountPaise: amount.min(100, 'Use at least ₹1').nullable(),
  /** 0 means any order. */
  minOrderPaise: amount,
  startsOn: z.iso.date('Choose a date'),
  /** Null means it runs until switched off. */
  endsOn: z.iso.date('Choose a date').nullable(),
  /** Null means no limit. */
  maxUses: uses.nullable(),
  maxUsesPerCustomer: uses.nullable(),
  active: z.boolean(),
});

/** Everything about a coupon, saved together. */
export const couponInputSchema = couponFields.superRefine((coupon, context) => {
  const problem = (path: keyof CouponInput, message: string) => context.addIssue({ code: 'custom', path: [path], message });
  if (coupon.kind === 'PERCENT') {
    if (coupon.percentOff === null) problem('percentOff', 'Enter the percentage');
    if (coupon.amountOffPaise !== null) problem('amountOffPaise', 'Only for a fixed amount');
  } else {
    if (coupon.amountOffPaise === null) problem('amountOffPaise', 'Enter the amount');
    // Otherwise a small order would cost nothing, or less.
    else if (coupon.minOrderPaise <= coupon.amountOffPaise) problem('minOrderPaise', 'Must be more than the discount');
    if (coupon.percentOff !== null) problem('percentOff', 'Only for a percentage');
    if (coupon.maxDiscountPaise !== null) problem('maxDiscountPaise', 'Only for a percentage');
  }
  if (coupon.endsOn !== null && coupon.endsOn < coupon.startsOn) problem('endsOn', 'Cannot be before the first day');
  if (coupon.maxUses !== null && coupon.maxUsesPerCustomer !== null && coupon.maxUsesPerCustomer > coupon.maxUses) {
    problem('maxUsesPerCustomer', 'Cannot be more than the total uses');
  }
});
export type CouponInput = z.infer<typeof couponFields>;

export const couponStatusSchema = z.enum(['live', 'scheduled', 'ended', 'off']);
export type CouponStatus = z.infer<typeof couponStatusSchema>;

export const couponSchema = couponFields.extend({ id: z.string(), status: couponStatusSchema });
export type Coupon = z.infer<typeof couponSchema>;

const indiaDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });
/** The date in India, such as "2026-12-19". */
export const todayInIndia = (now = new Date()) => indiaDay.format(now);

export function couponStatus(coupon: Pick<CouponInput, 'active' | 'startsOn' | 'endsOn'>, today = todayInIndia()): CouponStatus {
  if (!coupon.active) return 'off';
  if (coupon.endsOn !== null && coupon.endsOn < today) return 'ended';
  return coupon.startsOn > today ? 'scheduled' : 'live';
}

/** Such as "10% off, up to ₹200" or "₹100 off". */
export function describeDiscount(coupon: Pick<CouponInput, 'kind' | 'percentOff' | 'amountOffPaise' | 'maxDiscountPaise'>): string {
  if (coupon.kind === 'FIXED') return `${formatPaise(coupon.amountOffPaise ?? 0)} off`;
  const limit = coupon.maxDiscountPaise === null ? '' : `, up to ${formatPaise(coupon.maxDiscountPaise)}`;
  return `${coupon.percentOff}% off${limit}`;
}

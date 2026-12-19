import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, type PrismaClient } from '@trendly/database';
import { couponStatus, describeDiscount, formatPaise, type Coupon, type CouponInput, type Staff } from '@trendly/shared';
import { DATABASE } from '../database.module.js';
import { logActivity } from '../staff/activity.js';

const select = {
  id: true, code: true, kind: true, percentOff: true, amountOffPaise: true, maxDiscountPaise: true, minOrderPaise: true,
  startsOn: true, endsOn: true, maxUses: true, maxUsesPerCustomer: true, active: true,
} satisfies Prisma.CouponSelect;
type Row = Prisma.CouponGetPayload<{ select: typeof select }>;

const day = (date: Date) => date.toISOString().slice(0, 10);
function toCoupon(row: Row): Coupon {
  const coupon = { ...row, startsOn: day(row.startsOn), endsOn: row.endsOn && day(row.endsOn) };
  return { ...coupon, status: couponStatus(coupon) };
}
const toData = (input: CouponInput) => ({
  ...input,
  startsOn: new Date(input.startsOn),
  endsOn: input.endsOn === null ? null : new Date(input.endsOn),
});

/** The rules in words, for the activity log. */
const rules = (coupon: CouponInput) =>
  [
    describeDiscount(coupon),
    coupon.minOrderPaise > 0 && `orders from ${formatPaise(coupon.minOrderPaise)}`,
    coupon.endsOn ? `${coupon.startsOn} to ${coupon.endsOn}` : `from ${coupon.startsOn}`,
    coupon.maxUses !== null && `${coupon.maxUses} uses in total`,
    coupon.maxUsesPerCustomer !== null && `${coupon.maxUsesPerCustomer} per customer`,
  ]
    .filter(Boolean)
    .join('; ');

/** Discount codes in the admin panel (A12). Using one at checkout (C10, R8) is not built yet. */
@Injectable()
export class CouponsService {
  private readonly db: PrismaClient;
  constructor(@Inject(DATABASE) db: object) {
    this.db = db as PrismaClient;
  }

  async list(): Promise<Coupon[]> {
    const rows = await this.db.coupon.findMany({ select, orderBy: [{ active: 'desc' }, { startsOn: 'desc' }, { id: 'desc' }] });
    return rows.map(toCoupon);
  }

  async get(id: string): Promise<Coupon> {
    const row = await this.db.coupon.findUnique({ where: { id }, select });
    if (!row) throw new NotFoundException('Coupon not found');
    return toCoupon(row);
  }

  create(me: Staff, input: CouponInput): Promise<Coupon> {
    return this.save(async (tx) => {
      const coupon = toCoupon(await tx.coupon.create({ data: toData(input), select }));
      await logActivity(tx, me, {
        action: 'coupon.created',
        entity: 'coupon',
        entityId: coupon.id,
        summary: `Created coupon ${coupon.code}: ${rules(coupon)}${coupon.active ? '' : ' (switched off)'}`,
      });
      return coupon;
    });
  }

  update(me: Staff, id: string, input: CouponInput): Promise<Coupon> {
    return this.save(async (tx) => {
      const row = await tx.coupon.findUnique({ where: { id }, select });
      if (!row) throw new NotFoundException('Coupon not found');
      const before = toCoupon(row);
      const after = toCoupon(await tx.coupon.update({ where: { id }, data: toData(input), select }));
      const log = (action: string, summary: string) =>
        logActivity(tx, me, { action, entity: 'coupon', entityId: id, summary });
      if (after.code !== before.code) await log('coupon.renamed', `Renamed coupon ${before.code} to ${after.code}`);
      if (rules(after) !== rules(before)) {
        await log('coupon.changed', `Changed coupon ${after.code} from “${rules(before)}” to “${rules(after)}”`);
      }
      if (after.active !== before.active) {
        await log('coupon.active', `Switched ${after.active ? 'on' : 'off'} coupon ${after.code}`);
      }
      return after;
    });
  }

  private async save(work: (tx: Prisma.TransactionClient) => Promise<Coupon>): Promise<Coupon> {
    try {
      return await this.db.$transaction(work);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Another coupon already uses this code');
      }
      throw error;
    }
  }
}

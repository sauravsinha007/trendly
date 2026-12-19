import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, type PrismaClient } from '@trendly/database';
import {
  staffRoleNames,
  type ActivityList,
  type PageQuery,
  type RegisterInput,
  type Staff,
  type StaffUpdate,
} from '@trendly/shared';
import { hashPassword } from 'better-auth/crypto';
import { DATABASE } from '../database.module.js';
import { logActivity } from './activity.js';
import { roleColumns, staffSelect, toStaff } from './staff-view.js';

@Injectable()
export class StaffService {
  private readonly db: PrismaClient;
  constructor(@Inject(DATABASE) db: object) {
    this.db = db as PrismaClient;
  }

  async list(): Promise<Staff[]> {
    const rows = await this.db.user.findMany({
      where: { userType: { in: ['ADMIN', 'STAFF'] } },
      select: staffSelect,
      orderBy: [{ active: 'desc' }, { name: 'asc' }, { id: 'asc' }],
    });
    return rows.flatMap((row) => toStaff(row) ?? []);
  }

  /**
   * Registers an admin or staff member with a password. Someone already in the table
   * without a password, such as a customer, keeps their account and gets this access.
   */
  async register(input: RegisterInput): Promise<Staff> {
    const { name, email, userType } = input;
    const staffRole = input.userType === 'STAFF' ? input.staffRole : null;
    const password = await hashPassword(input.password);
    try {
      return await this.db.$transaction(async (tx) => {
        // Whoever registers the person vouches for the address, so no code is needed.
        const data = { name, userType, staffRole, active: true, emailVerified: true };
        const { id } = await tx.user.upsert({ where: { email }, create: { email, ...data }, update: data });
        // Refused by the database when a password exists, which undoes the lines above too.
        await tx.account.create({ data: { userId: id, accountId: id, providerId: 'credential', password } });
        const staff = toStaff(await tx.user.findUniqueOrThrow({ where: { id }, select: staffSelect }))!;
        await logActivity(tx, null, {
          action: 'staff.registered',
          entity: 'staff',
          entityId: id,
          summary: `Registered ${name} (${email}) as ${staffRoleNames[staff.role]} through the API`,
        });
        return staff;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Someone with this email is already registered');
      }
      throw error;
    }
  }

  async update(me: Staff, id: string, change: StaffUpdate): Promise<Staff> {
    // Keeps at least one admin: nobody can lock themselves out.
    if (id === me.id && (change.role !== undefined || change.active !== undefined)) {
      throw new ForbiddenException('You cannot change your own role or switch yourself off');
    }
    return this.db.$transaction(async (tx) => {
      // Locks the admins, then checks again, so two admins switching each other
      // off at the same moment cannot leave the shop with none.
      const admins = await tx.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "User" WHERE "userType" = 'ADMIN' AND "active" ORDER BY "id" FOR UPDATE`;
      if (!admins.some((admin) => admin.id === me.id)) {
        throw new ForbiddenException('Your role does not allow this');
      }
      const row = await tx.user.findUnique({ where: { id }, select: staffSelect });
      const before = row && toStaff(row);
      if (!before) throw new NotFoundException('Staff member not found');
      const { role, ...rest } = change;
      const data = { ...rest, ...(role && roleColumns(role)) };
      const after = toStaff(await tx.user.update({ where: { id }, data, select: staffSelect }))!;

      const log = (action: string, summary: string) =>
        logActivity(tx, me, { action, entity: 'staff', entityId: id, summary });
      if (after.name !== before.name) {
        await log('staff.renamed', `Renamed ${before.name} to ${after.name}`);
      }
      if (after.role !== before.role) {
        await log(
          'staff.role',
          `Changed ${after.name} from ${staffRoleNames[before.role]} to ${staffRoleNames[after.role]}`,
        );
      }
      if (after.active !== before.active) {
        await log('staff.active', `Switched ${after.active ? 'on' : 'off'} ${after.name}'s account`);
      }
      return after;
    });
  }

  async activity({ page, pageSize }: PageQuery): Promise<ActivityList> {
    const [rows, total] = await Promise.all([
      this.db.activityLog.findMany({
        select: { id: true, summary: true, createdAt: true, staff: { select: { name: true } } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.db.activityLog.count(),
    ]);
    return {
      items: rows.map(({ id, summary, createdAt, staff }) => ({
        id,
        summary,
        by: staff?.name ?? null,
        at: createdAt.toISOString(),
      })),
      total,
    };
  }
}

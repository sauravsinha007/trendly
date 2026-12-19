import {
  applyDecorators,
  createParamDecorator,
  ForbiddenException,
  Header,
  Inject,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  UseGuards,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { PrismaClient } from '@trendly/database';
import { can, type AdminArea, type Staff } from '@trendly/shared';
import type { Request } from 'express';
import { DATABASE } from '../database.module.js';
import { staffSelect, toStaff } from '../staff/staff-view.js';

type Need = 'any-staff' | { level: 'view' | 'edit'; area: AdminArea };
const NEED = 'staff-need';
type StaffRequest = Request & { staff?: Staff };

/**
 * Lets a request in only for a signed-in, active admin or staff member whose role
 * allows it (A1). Customers are in the same User table, so being signed in is not
 * enough. Both rows are read on every request, so signing someone out, switching
 * them off or changing their role works at once.
 */
@Injectable()
export class StaffGuard implements CanActivate {
  private readonly db: PrismaClient;
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(DATABASE) db: object,
  ) {
    this.db = db as PrismaClient;
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const need = this.reflector.get<Need | undefined>(NEED, context.getHandler());
    // A route that forgot to say what it needs stays shut.
    if (!need) throw new ForbiddenException('This action is not open to anyone');

    const request = context.switchToHttp().getRequest<StaffRequest>();
    const token = /^Bearer (\S+)$/i.exec(request.headers.authorization ?? '')?.[1];
    if (!token) throw new UnauthorizedException('Please sign in');
    const session = await this.db.session.findUnique({
      where: { token },
      select: { expiresAt: true, user: { select: { ...staffSelect, emailVerified: true } } },
    });
    if (!session || session.expiresAt <= new Date() || !session.user.emailVerified) {
      throw new UnauthorizedException('Please sign in again');
    }
    const staff = toStaff(session.user);
    if (!staff?.active) throw new ForbiddenException('This account has no access to the admin panel');
    if (need !== 'any-staff' && !can(staff.role, need.level, need.area)) {
      throw new ForbiddenException('Your role does not allow this');
    }
    request.staff = staff;
    return true;
  }
}

const guarded = (need: Need) =>
  applyDecorators(UseGuards(StaffGuard), SetMetadata(NEED, need), Header('Cache-Control', 'no-store'));

/** Open to every active staff member, whatever their role. */
export const AnyStaff = () => guarded('any-staff');

/** Open to roles with this access: @StaffCan('edit', 'catalogue'). */
export const StaffCan = (level: 'view' | 'edit', area: AdminArea) => guarded({ level, area });

/** The signed-in staff member. Use only on a guarded route. */
export const CurrentStaff = createParamDecorator((_: unknown, context: ExecutionContext): Staff => {
  const { staff } = context.switchToHttp().getRequest<StaffRequest>();
  if (!staff) throw new Error('CurrentStaff needs @AnyStaff() or @StaffCan() on the route');
  return staff;
});

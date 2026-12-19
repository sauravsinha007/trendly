import type { Prisma } from '@trendly/database';
import type { Staff, StaffRole } from '@trendly/shared';

export const staffSelect = {
  id: true,
  email: true,
  name: true,
  userType: true,
  staffRole: true,
  active: true,
} satisfies Prisma.UserSelect;
type UserRow = Prisma.UserGetPayload<{ select: typeof staffSelect }>;

/** The person as the admin panel sees them, or null for a customer. */
export function toStaff({ id, email, name, userType, staffRole, active }: UserRow): Staff | null {
  const role: StaffRole | null = userType === 'ADMIN' ? 'ADMIN' : userType === 'STAFF' ? staffRole : null;
  return role && { id, email, name, role, active };
}

/** The two columns behind a role. */
export const roleColumns = (role: StaffRole) =>
  role === 'ADMIN' ? { userType: 'ADMIN' as const, staffRole: null } : { userType: 'STAFF' as const, staffRole: role };

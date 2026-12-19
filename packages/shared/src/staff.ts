import { z } from 'zod';
import { emailSchema, passwordSchema } from './login.js';

/** A person's place in the admin panel: User.userType ADMIN, or STAFF with one of the staff roles. */
export const staffRoleSchema = z.enum(['ADMIN', 'CATALOGUE', 'ORDERS']);
export type StaffRole = z.infer<typeof staffRoleSchema>;

export const staffRoleNames: Record<StaffRole, string> = {
  ADMIN: 'Admin',
  CATALOGUE: 'Catalogue staff',
  ORDERS: 'Order staff',
};

/** Parts of the admin panel that roles open or close. */
export type AdminArea = 'catalogue' | 'orders' | 'marketing' | 'customers' | 'settings';
export type AccessLevel = 'none' | 'view' | 'edit';

/**
 * The PRD's "Role access" table, kept once for the API (which enforces it) and the
 * admin panel (which hides what a person cannot use). The dashboard and refunds
 * need finer rules, so they join when they are built.
 */
const access: Record<StaffRole, Record<AdminArea, AccessLevel>> = {
  ADMIN: { catalogue: 'edit', orders: 'edit', marketing: 'edit', customers: 'edit', settings: 'edit' },
  CATALOGUE: { catalogue: 'edit', orders: 'none', marketing: 'view', customers: 'none', settings: 'none' },
  ORDERS: { catalogue: 'view', orders: 'edit', marketing: 'view', customers: 'edit', settings: 'none' },
};

export function can(role: StaffRole, level: 'view' | 'edit', area: AdminArea): boolean {
  const has = access[role][area];
  return has === 'edit' || has === level;
}

export const staffSchema = z.object({
  id: z.string(),
  email: z.string(),
  name: z.string(),
  role: staffRoleSchema,
  active: z.boolean(),
});
export type Staff = z.infer<typeof staffSchema>;

const nameSchema = z.string().trim().min(1, 'Enter a name').max(80, 'Use at most 80 characters');

/** Registering an admin or staff member, with their first password. */
const registerFields = {
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
};
export const registerSchema = z.discriminatedUnion('userType', [
  z.strictObject({ ...registerFields, userType: z.literal('ADMIN') }),
  z.strictObject({ ...registerFields, userType: z.literal('STAFF'), staffRole: z.enum(['CATALOGUE', 'ORDERS']) }),
]);
export type RegisterInput = z.infer<typeof registerSchema>;

export const staffUpdateSchema = z
  .strictObject({ name: nameSchema, role: staffRoleSchema, active: z.boolean() })
  .partial()
  .refine((change) => Object.values(change).some((value) => value !== undefined), 'Nothing to change');
export type StaffUpdate = z.infer<typeof staffUpdateSchema>;

/** One line of the activity log (A17). */
export const activitySchema = z.object({
  id: z.string(),
  summary: z.string(),
  /** Null when a command made the change. */
  by: z.string().nullable(),
  at: z.iso.datetime(),
});
export type Activity = z.infer<typeof activitySchema>;

export const activityListSchema = z.object({
  items: z.array(activitySchema),
  total: z.number().int().nonnegative(),
});
export type ActivityList = z.infer<typeof activityListSchema>;

export const pageQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
});
export type PageQuery = z.infer<typeof pageQuerySchema>;

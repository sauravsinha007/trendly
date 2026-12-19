import { describe, expect, it } from 'vitest';
import { can, registerSchema, staffUpdateSchema } from './staff.js';

describe('role access', () => {
  it('follows the PRD table', () => {
    expect(can('ADMIN', 'edit', 'settings')).toBe(true);
    expect(can('CATALOGUE', 'edit', 'catalogue')).toBe(true);
    expect(can('CATALOGUE', 'view', 'orders')).toBe(false);
    expect(can('ORDERS', 'view', 'catalogue')).toBe(true);
    expect(can('ORDERS', 'edit', 'catalogue')).toBe(false);
    expect(can('ORDERS', 'view', 'settings')).toBe(false);
  });
});

describe('staff input', () => {
  const person = { email: ' Asha@Example.COM ', name: ' Asha ', password: 'a-long-password' };
  it('stores emails in one form', () => {
    expect(registerSchema.parse({ ...person, userType: 'ADMIN' })).toMatchObject({ email: 'asha@example.com', name: 'Asha' });
  });
  it('needs a role for staff, refuses one for admins, and never registers customers', () => {
    const ok = (extra: object) => registerSchema.safeParse({ ...person, ...extra }).success;
    expect(ok({ userType: 'STAFF', staffRole: 'ORDERS' })).toBe(true);
    expect(ok({ userType: 'STAFF' })).toBe(false);
    expect(ok({ userType: 'ADMIN', staffRole: 'ORDERS' })).toBe(false);
    expect(ok({ userType: 'CUSTOMER' })).toBe(false);
    expect(ok({ userType: 'ADMIN', password: 'short' })).toBe(false);
  });
  it('refuses empty changes and unknown fields', () => {
    expect(staffUpdateSchema.safeParse({}).success).toBe(false);
    expect(staffUpdateSchema.safeParse({ email: 'new@example.com' }).success).toBe(false);
    expect(staffUpdateSchema.safeParse({ active: false }).success).toBe(true);
  });
});

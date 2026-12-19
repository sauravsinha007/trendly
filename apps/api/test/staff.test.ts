import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@trendly/database';
import type { Staff } from '@trendly/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { configureApp } from '../src/app.js';
import { StaffGuard } from '../src/auth/staff.guard.js';
import { DATABASE } from '../src/database.module.js';
import { LOGIN_ORIGINS } from '../src/auth/login.controller.js';
import { isThisComputer, REGISTER_RULES, RegisterController } from '../src/staff/register.controller.js';
import { StaffController } from '../src/staff/staff.controller.js';
import { StaffService } from '../src/staff/staff.service.js';

type Row = Omit<Staff, 'role'> & { userType: 'ADMIN' | 'STAFF' | 'CUSTOMER'; staffRole: 'CATALOGUE' | 'ORDERS' | null; emailVerified: boolean };
const row = (person: Staff): Row => {
  const { role, ...rest } = person;
  return { ...rest, emailVerified: true, userType: role === 'ADMIN' ? 'ADMIN' : 'STAFF', staffRole: role === 'ADMIN' ? null : role };
};
const customer = (id: string): Row => ({ ...row(person(id, 'ADMIN')), userType: 'CUSTOMER' });
const person = (id: string, role: Staff['role'], active = true): Staff => ({
  id,
  email: `${id}@example.com`,
  name: id,
  role,
  active,
});

let rows: Row[];
let log: string[];
let passwords: Map<string, string>;
const registerKey = 'only-for-tests-only-for-tests-only';
const registerRules = { openOnThisComputer: false, key: registerKey };
const db = {
  // A token is "<user id>:<anything>"; "expired" makes an old session.
  session: {
    findUnique: vi.fn(async ({ where }: { where: { token: string } }) => {
      const [id, kind] = where.token.split(':');
      const user = rows.find((item) => item.id === id);
      return user && kind ? { expiresAt: new Date(Date.now() + (kind === 'expired' ? -1 : 60_000)), user } : null;
    }),
  },
  user: {
    findUnique: vi.fn(
      async ({ where }: { where: { id?: string; email?: string } }) =>
        rows.find((item) => item.id === where.id || item.email === where.email) ?? null,
    ),
    findUniqueOrThrow: vi.fn(async ({ where }: { where: { id: string } }) => rows.find((item) => item.id === where.id)),
    findMany: vi.fn(async () => rows.filter((item) => item.userType !== 'CUSTOMER')),
    upsert: vi.fn(async ({ where, create, update }: { where: { email: string }; create: Row; update: Partial<Row> }) => {
      const found = rows.find((item) => item.email === where.email);
      if (found) return Object.assign(found, update);
      const added = { ...create, id: 'new' };
      rows.push(added);
      return added;
    }),
    update: vi.fn(async ({ where, data }: { where: { id: string }; data: Partial<Row> }) => {
      const index = rows.findIndex((item) => item.id === where.id);
      return (rows[index] = { ...rows[index]!, ...data });
    }),
  },
  account: {
    create: vi.fn(async ({ data }: { data: { userId: string; password: string } }) => {
      if (passwords.has(data.userId)) {
        throw new Prisma.PrismaClientKnownRequestError('taken', { code: 'P2002', clientVersion: 'test' });
      }
      passwords.set(data.userId, data.password);
    }),
  },
  activityLog: {
    create: vi.fn(async ({ data }: { data: { summary: string; staffId: string } }) => {
      log.push(`${data.staffId}: ${data.summary}`);
    }),
  },
  $queryRaw: vi.fn(async () => rows.filter((item) => item.userType === 'ADMIN' && item.active)),
  $transaction: vi.fn(async (work: (tx: unknown) => unknown) => work(db)),
};

let app: INestApplication;
let url: string;

beforeAll(async () => {
  const module = await Test.createTestingModule({
    controllers: [RegisterController, StaffController],
    providers: [
      StaffService,
      StaffGuard,
      { provide: REGISTER_RULES, useValue: registerRules },
      { provide: LOGIN_ORIGINS, useValue: ['http://localhost:5173'] },
      { provide: DATABASE, useValue: db },
    ],
  }).compile();
  app = module.createNestApplication();
  configureApp(app, []);
  await app.listen(0, '127.0.0.1');
  url = (await app.getUrl()) + '/v1/admin';
});
afterAll(() => app?.close());
beforeEach(() => {
  passwords = new Map();
  registerRules.openOnThisComputer = false;
  log = [];
  rows = [
    row(person('asha', 'ADMIN')),
    row(person('ravi', 'CATALOGUE')),
    row(person('meera', 'ORDERS')),
    row(person('old', 'ADMIN', false)),
    customer('priya'),
  ];
});

const token = (id: string, kind = 'session') => `${id}:${kind}`;

async function call(path: string, as?: string, method = 'GET', body?: unknown) {
  const response = await fetch(url + path, {
    method,
    headers: {
      ...(as ? { Authorization: `Bearer ${as}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, body: (await response.json()) as any, headers: response.headers };
}

describe('staff sign-in (A1)', () => {
  it('lets in active staff and never caches the answer', async () => {
    const result = await call('/me', token('ravi'));
    expect(result.status).toBe(200);
    expect(result.body).toEqual(person('ravi', 'CATALOGUE'));
    expect(result.headers.get('cache-control')).toBe('no-store');
  });
  it('refuses a missing, unknown or expired session', async () => {
    expect((await call('/me')).status).toBe(401);
    expect((await call('/me', 'nonsense')).status).toBe(401);
    expect((await call('/me', token('asha', 'expired'))).status).toBe(401);
  });
  it('refuses an email nobody has verified', async () => {
    rows[0]!.emailVerified = false;
    expect((await call('/me', token('asha'))).status).toBe(401);
  });
  it('refuses a customer account and a switched-off staff account', async () => {
    expect((await call('/me', token('priya'))).status).toBe(403);
    expect((await call('/me', token('old'))).status).toBe(403);
  });
});

describe('registering (A1)', () => {
  const neha = { name: 'Neha', email: 'New@Example.com', password: 'a-long-password', userType: 'STAFF', staffRole: 'ORDERS' };
  const register = async (body: object, key?: string, origin?: string) => {
    const response = await fetch(url.replace('/admin', '/auth/register'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(key ? { 'X-Register-Key': key } : {}), ...(origin ? { Origin: origin } : {}) },
      body: JSON.stringify(body),
    });
    return { status: response.status, body: (await response.json()) as any };
  };

  it('needs the register key, even from a signed-in admin', async () => {
    expect((await register(neha)).status).toBe(401);
    expect((await register(neha, 'wrong')).status).toBe(401);
    expect(rows).toHaveLength(5);
  });
  it('needs no key on local from the same computer, but refuses other websites', async () => {
    registerRules.openOnThisComputer = true;
    expect((await register(neha, undefined, 'https://other.example')).status).toBe(403);
    expect(rows).toHaveLength(5);
    expect((await register(neha)).status).toBe(201);
  });
  it('knows its own computer from others on the network', () => {
    expect(['127.0.0.1', '::1', '::ffff:127.0.0.1'].every(isThisComputer)).toBe(true);
    expect(['192.168.1.5', '::ffff:10.0.0.4', undefined].some(isThisComputer)).toBe(false);
  });
  it('registers once, stores only a hash, and logs it', async () => {
    const added = await register(neha, registerKey);
    expect(added.status).toBe(201);
    expect(added.body).toEqual({ id: 'new', email: 'new@example.com', name: 'Neha', role: 'ORDERS', active: true });
    expect(passwords.get('new')).toMatch(/^[0-9a-f]{32}:[0-9a-f]{128}$/);
    expect((await register(neha, registerKey)).status).toBe(409);
    expect(log).toEqual(['null: Registered Neha (new@example.com) as Order staff through the API']);
  });
  it('gives a customer staff access without a second account', async () => {
    const added = await register({ ...neha, email: 'priya@example.com' }, registerKey);
    expect(added.body).toMatchObject({ id: 'priya', role: 'ORDERS' });
    expect(rows).toHaveLength(5);
  });
  it('refuses customers, staff without a role and weak passwords', async () => {
    expect((await register({ ...neha, userType: 'CUSTOMER' }, registerKey)).status).toBe(400);
    expect((await register({ ...neha, staffRole: undefined }, registerKey)).status).toBe(400);
    expect((await register({ ...neha, password: 'short' }, registerKey)).status).toBe(400);
  });
});

describe('staff list and log (A17)', () => {
  it('is for admins only', async () => {
    for (const id of ['ravi', 'meera']) {
      const as = token(id);
      expect((await call('/staff', as)).status).toBe(403);
      expect((await call('/activity', as)).status).toBe(403);
      expect((await call(`/staff/${id}`, as, 'PATCH', { role: 'ADMIN' })).status).toBe(403);
    }
    expect((await call('/staff', token('asha'))).body).toHaveLength(4);
  });
  it('leaves customers out of the list and out of reach', async () => {
    expect((await call('/staff/priya', token('asha'), 'PATCH', { role: 'ADMIN' })).status).toBe(404);
  });
  it('keeps the two role columns in step', async () => {
    const as = token('asha');
    expect((await call('/staff/ravi', as, 'PATCH', { role: 'ADMIN' })).body.role).toBe('ADMIN');
    expect(rows[1]).toMatchObject({ userType: 'ADMIN', staffRole: null });
    expect((await call('/staff/ravi', as, 'PATCH', { role: 'ORDERS' })).body.role).toBe('ORDERS');
    expect(rows[1]).toMatchObject({ userType: 'STAFF', staffRole: 'ORDERS' });
  });
  it('refuses bad input', async () => {
    const as = token('asha');
    expect((await call('/staff/ravi', as, 'PATCH', { role: 'KING' })).status).toBe(400);
    expect((await call('/staff/ravi', as, 'PATCH', { email: 'other@example.com' })).status).toBe(400);
    expect((await call('/staff/nobody', as, 'PATCH', { active: false })).status).toBe(404);
  });
  it('switching a person off works on their next request', async () => {
    const ravi = token('ravi');
    expect((await call('/me', ravi)).status).toBe(200);
    expect((await call('/staff/ravi', token('asha'), 'PATCH', { active: false })).status).toBe(200);
    expect((await call('/me', ravi)).status).toBe(403);
    expect(log).toEqual(["asha: Switched off ravi's account"]);
  });
  it('never lets an admin lock themselves out', async () => {
    const as = token('asha');
    expect((await call('/staff/asha', as, 'PATCH', { active: false })).status).toBe(403);
    expect((await call('/staff/asha', as, 'PATCH', { role: 'ORDERS' })).status).toBe(403);
    expect((await call('/staff/asha', as, 'PATCH', { name: 'Asha K' })).status).toBe(200);
  });
  it('stops an admin who was switched off while the request was on its way', async () => {
    db.$queryRaw.mockResolvedValueOnce([]);
    expect((await call('/staff/ravi', token('asha'), 'PATCH', { active: false })).status).toBe(403);
    expect(log).toEqual([]);
  });
});

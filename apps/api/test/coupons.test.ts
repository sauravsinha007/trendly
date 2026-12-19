import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@trendly/database';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { configureApp } from '../src/app.js';
import { StaffGuard } from '../src/auth/staff.guard.js';
import { CouponsController } from '../src/coupons/coupons.controller.js';
import { CouponsService } from '../src/coupons/coupons.service.js';
import { DATABASE } from '../src/database.module.js';

const input = {
  code: 'diwali10', kind: 'PERCENT', percentOff: 10, amountOffPaise: null, maxDiscountPaise: 20_000, minOrderPaise: 99_900,
  startsOn: '2020-01-01', endsOn: null as string | null, maxUses: 100, maxUsesPerCustomer: 1, active: true,
};
const users = {
  asha: { userType: 'ADMIN', staffRole: null },
  ravi: { userType: 'STAFF', staffRole: 'CATALOGUE' },
} as const;

let rows: any[];
let log: string[];
const refuseTaken = (code: string, id?: string) => {
  if (rows.some((row) => row.code === code && row.id !== id)) {
    throw new Prisma.PrismaClientKnownRequestError('taken', { code: 'P2002', clientVersion: 'test' });
  }
};
const db = {
  session: {
    findUnique: vi.fn(async ({ where }: { where: { token: keyof typeof users } }) =>
      users[where.token] && {
        expiresAt: new Date(Date.now() + 60_000),
        user: { id: where.token, email: `${where.token}@example.com`, name: where.token, active: true, emailVerified: true, ...users[where.token] },
      }),
  },
  coupon: {
    findMany: vi.fn(async () => rows),
    findUnique: vi.fn(async ({ where }: any) => rows.find((row) => row.id === where.id) ?? null),
    create: vi.fn(async ({ data }: any) => {
      refuseTaken(data.code);
      const row = { ...data, id: `c${rows.length + 1}` };
      rows.push(row);
      return row;
    }),
    update: vi.fn(async ({ where, data }: any) => {
      refuseTaken(data.code, where.id);
      const index = rows.findIndex((row) => row.id === where.id);
      return (rows[index] = { ...rows[index], ...data });
    }),
  },
  activityLog: { create: vi.fn(async ({ data }: any) => void log.push(`${data.staffId}: ${data.summary}`)) },
  $transaction: vi.fn(async (work: (tx: unknown) => unknown) => work(db)),
};

let app: INestApplication;
let url: string;
beforeAll(async () => {
  const module = await Test.createTestingModule({
    controllers: [CouponsController],
    providers: [CouponsService, StaffGuard, { provide: DATABASE, useValue: db }],
  }).compile();
  app = module.createNestApplication();
  configureApp(app, []);
  await app.listen(0, '127.0.0.1');
  url = `${await app.getUrl()}/v1/admin/coupons`;
});
afterAll(() => app?.close());
beforeEach(() => {
  rows = [];
  log = [];
});

async function call(path = '', method = 'GET', body?: object, as: string | null = 'asha') {
  const response = await fetch(url + path, {
    method,
    headers: { ...(as && { Authorization: `Bearer ${as}` }), ...(body && { 'Content-Type': 'application/json' }) },
    body: body && JSON.stringify(body),
  });
  return { status: response.status, body: (await response.json()) as any };
}

describe('coupons in the admin (A12)', () => {
  it('creates a coupon, reads it back and logs the rules (A17)', async () => {
    const added = await call('', 'POST', input);
    expect(added.status).toBe(201);
    expect(added.body).toEqual({ ...input, id: 'c1', code: 'DIWALI10', status: 'live' });
    expect((await call()).body).toEqual([added.body]);
    expect((await call('/c1')).body).toEqual(added.body);
    expect(log).toEqual([
      'asha: Created coupon DIWALI10: 10% off, up to ₹200; orders from ₹999; from 2020-01-01; 100 uses in total; 1 per customer',
    ]);
  });
  it('changes and switches off a coupon, logging only what changed', async () => {
    await call('', 'POST', input);
    log = [];
    expect((await call('/c1', 'PUT', input)).status).toBe(200);
    expect(log).toEqual([]);
    expect((await call('/c1', 'PUT', { ...input, active: false })).body.status).toBe('off');
    expect((await call('/c1', 'PUT', { ...input, active: false, endsOn: '2020-02-01', maxUses: null })).body.endsOn).toBe('2020-02-01');
    expect(log).toHaveLength(2);
    expect(log[0]).toBe('asha: Switched off coupon DIWALI10');
    expect(log[1]).toContain('2020-01-01 to 2020-02-01');
  });
  it('refuses a code in use, a bad coupon and an unknown one', async () => {
    await call('', 'POST', input);
    await call('', 'POST', { ...input, code: 'OTHER' });
    expect((await call('', 'POST', { ...input, code: 'Diwali10' })).status).toBe(409);
    expect((await call('/c2', 'PUT', input)).status).toBe(409);
    expect((await call('', 'POST', { ...input, code: 'NEW', percentOff: 95 })).status).toBe(400);
    expect((await call('/none', 'PUT', input)).status).toBe(404);
    expect((await call('/none')).status).toBe(404);
  });
  it('lets staff look but only admins change', async () => {
    await call('', 'POST', input);
    expect((await call('', 'GET', undefined, 'ravi')).status).toBe(200);
    expect((await call('', 'POST', { ...input, code: 'MINE' }, 'ravi')).status).toBe(403);
    expect((await call('/c1', 'PUT', input, 'ravi')).status).toBe(403);
    expect((await call('', 'GET', undefined, null)).status).toBe(401);
    expect(rows).toHaveLength(1);
  });
});

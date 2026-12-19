import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { memoryAdapter } from 'better-auth/adapters/memory';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { configureApp } from '../src/app.js';
import { LoginLimits } from '../src/auth/login-limits.js';
import { LOGIN, LOGIN_ORIGINS, LoginController } from '../src/auth/login.controller.js';
import { createLogin } from '../src/auth/login.js';
import { Mailer, type Email } from '../src/email.js';

const site = 'https://admin.example';
const email = 'asha@example.com';
const password = 'a-long-test-password';
let tables: Record<string, Record<string, unknown>[]>;
let sent: Email[];
let tries: Map<string, number>;
let app: INestApplication;
let url: string;

beforeEach(async () => {
  const now = new Date();
  tables = {
    user: [{ id: 'asha', email, name: 'Asha', emailVerified: false, createdAt: now, updatedAt: now }],
    account: [],
    session: [],
    verification: [],
  };
  sent = [];
  tries = new Map();
  const mailer = { requireReady: () => {}, send: async (mail: Email) => void sent.push(mail) };
  const limits = {
    take: async (action: string, who: string) => void tries.set(`${action}:${who}`, (tries.get(`${action}:${who}`) ?? 0) + 1),
    clear: async (action: string, who: string) => void tries.delete(`${action}:${who}`),
  };
  const env = { APP_ENV: 'dev' as const, AUTH_SECRET: 'only-for-tests-only-for-tests-only-for-tests' };
  const module = await Test.createTestingModule({
    controllers: [LoginController],
    providers: [
      { provide: LOGIN, useValue: createLogin(memoryAdapter(tables), env, mailer) },
      { provide: LOGIN_ORIGINS, useValue: [site] },
      { provide: LoginLimits, useValue: limits },
      { provide: Mailer, useValue: mailer },
    ],
  }).compile();
  app = module.createNestApplication();
  configureApp(app, [site]);
  await app.listen(0, '127.0.0.1');
  url = (await app.getUrl()) + '/v1/auth';
});
afterEach(() => app?.close());

async function call(path: string, body?: object, headers: Record<string, string> = {}) {
  const response = await fetch(url + path, {
    method: body ? 'POST' : 'GET',
    headers: { Origin: site, ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: body && JSON.stringify(body),
  });
  const cookies = response.headers.getSetCookie();
  return {
    status: response.status,
    body: (await response.json()) as { token?: string | null; message?: unknown },
    cookies,
    cookie: cookies.map((cookie) => cookie.split(';')[0]).join('; '),
  };
}
const codeFor = async (address = email) => {
  expect((await call('/password-code', { email: address })).status).toBe(200);
  return /\d{6}/.exec(sent.at(-1)?.text ?? '')?.[0] ?? '';
};
const setUp = async () => call('/password', { email, code: await codeFor(), password });

describe('login (A1)', () => {
  it('sets a first password with an emailed code, signs in and out', async () => {
    expect((await call('/sign-in', { email, password })).status).toBe(401);
    expect((await setUp()).status).toBe(200);
    expect(tables.user![0]!.emailVerified).toBe(true);
    expect(JSON.stringify(tables)).not.toContain(password);

    const signedIn = await call('/sign-in', { email: ' Asha@Example.com ', password });
    expect(signedIn.status).toBe(200);
    expect(signedIn.cookies.join()).toMatch(/HttpOnly/i);
    expect(signedIn.cookies.join()).toMatch(/Secure/);
    expect(signedIn.cookies.join()).toMatch(/SameSite=Lax/i);
    expect((await call('/session', undefined, { Cookie: signedIn.cookie })).body.token).toBe(signedIn.body.token);

    await call('/sign-out', {}, { Cookie: signedIn.cookie });
    expect(tables.session).toHaveLength(0);
    expect((await call('/session', undefined, { Cookie: signedIn.cookie })).body.token).toBeNull();
  });
  it('a new password ends every open session and the old password', async () => {
    await setUp();
    const { cookie } = await call('/sign-in', { email, password });
    const next = 'another-long-password';
    expect((await call('/password', { email, code: await codeFor(), password: next })).status).toBe(200);
    expect((await call('/session', undefined, { Cookie: cookie })).body.token).toBeNull();
    expect((await call('/sign-in', { email, password })).status).toBe(401);
    expect((await call('/sign-in', { email, password: next })).status).toBe(200);
  });
  it('gives the same answer for an unknown address, and creates nobody', async () => {
    const known = await call('/password-code', { email });
    const unknown = await call('/password-code', { email: 'stranger@example.com' });
    expect(unknown.body).toEqual(known.body);
    expect(sent.map((mail) => mail.to)).toEqual([email]);
    const wrong = await call('/password', { email: 'stranger@example.com', code: '123456', password });
    expect(wrong.status).toBe(400);
    expect(tables.user).toHaveLength(1);
  });
  it('stops after five wrong codes, and a code works once', async () => {
    const code = await codeFor();
    const wrong = code === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) expect((await call('/password', { email, code: wrong, password })).status).toBe(400);
    expect((await call('/password', { email, code, password })).status).not.toBe(200);
    const fresh = await codeFor();
    expect((await call('/password', { email, code: fresh, password })).status).toBe(200);
    expect((await call('/password', { email, code: fresh, password })).status).toBe(400);
  });
  it('never stores a code as it was sent', async () => {
    const code = await codeFor();
    expect(code).toHaveLength(6);
    expect(tables.verification).toHaveLength(1);
    expect(String(tables.verification![0]!.value)).not.toContain(code);
  });
  it('counts failed sign-ins and forgets them after a good one', async () => {
    await setUp();
    await call('/sign-in', { email, password: 'wrong' });
    await call('/sign-in', { email, password: 'wrong' });
    expect(tries.get(`sign-in:${email}`)).toBe(2);
    await call('/sign-in', { email, password });
    expect(tries.has(`sign-in:${email}`)).toBe(false);
  });
  it('refuses other websites, weak passwords and extra fields', async () => {
    expect((await call('/sign-in', { email, password }, { Origin: 'https://evil.example' })).status).toBe(403);
    expect((await call('/password', { email, code: '123456', password: 'short' })).status).toBe(400);
    expect((await call('/sign-in', { email, password, userType: 'ADMIN' })).status).toBe(400);
  });
  it('does not expose the library routes, such as signing up', async () => {
    expect((await call('/sign-up/email', { email: 'x@y.in', name: 'X', password })).status).toBe(404);
    expect((await call('/update-user', { name: 'X' })).status).toBe(404);
  });
});

import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { configureApp } from '../src/app.js';
import { HealthController } from '../src/health/health.controller.js';
import { DATABASE } from '../src/database.module.js';
import { PhotoStore } from '../src/photos/photo-store.js';
import { ProductsController } from '../src/products/products.controller.js';
import { ProductsService } from '../src/products/products.service.js';

const db = {
  product: {
    findMany: vi.fn(async (_args: unknown) => []),
    count: vi.fn(async () => 0),
    findFirst: vi.fn(async () => null),
  },
  $queryRaw: vi.fn(async () => {
    throw new Error('offline');
  }),
};

let app: INestApplication;
let url: string;

beforeAll(async () => {
  const module = await Test.createTestingModule({
    controllers: [HealthController, ProductsController],
    providers: [ProductsService, { provide: DATABASE, useValue: db }, { provide: PhotoStore, useValue: new PhotoStore({}) }],
  }).compile();
  app = module.createNestApplication();
  configureApp(app, ['https://shop.example']);
  await app.listen(0, '127.0.0.1');
  url = (await app.getUrl()) + '/v1';
});
afterAll(() => app?.close());

describe('API', () => {
  it('is alive without the database, but not ready', async () => {
    expect((await fetch(`${url}/health`)).status).toBe(200);
    expect((await fetch(`${url}/health/ready`)).status).toBe(503);
  });
  it('only ever lists active products', async () => {
    const response = await fetch(`${url}/products?category=sets&page=2&pageSize=10`);
    expect(await response.json()).toEqual({ items: [], total: 0 });
    expect(db.product.findMany.mock.calls.at(-1)?.[0]).toMatchObject({
      where: { status: 'ACTIVE', category: { slug: 'sets', hidden: false } },
      skip: 10,
      take: 10,
    });
  });
  it('refuses bad filters', async () => {
    expect((await fetch(`${url}/products?pageSize=5000`)).status).toBe(400);
    expect((await fetch(`${url}/products?finish=PLASTIC`)).status).toBe(400);
  });
  it('answers 404 for an unknown product', async () => {
    expect((await fetch(`${url}/products/nope`)).status).toBe(404);
  });
});

import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Staff } from '@trendly/shared';
import sharp from 'sharp';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PhotoStore } from '../src/photos/photo-store.js';
import { PhotosService } from '../src/photos/photos.service.js';
import { resizePhoto } from '../src/photos/resize.js';

const me: Staff = { id: 'asha', email: 'asha@example.com', name: 'Asha', role: 'ADMIN', active: true };
const picture = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: '#c9a24b' } });

// A stand-in for R2 that keeps files in memory and can be told to refuse some.
const files = new Map<string, { type?: string; cache?: string; signed: boolean; size: number }>();
let refuse = '';
let server: Server;
let store: PhotoStore;
beforeAll(async () => {
  server = createServer((request, response) => {
    let size = 0;
    request.on('data', (chunk: Buffer) => (size += chunk.length));
    request.on('end', () => {
      if (refuse && request.url!.endsWith(refuse) && request.method === 'PUT') {
        response.writeHead(403).end('<Error><Code>AccessDenied</Code></Error>');
        return;
      }
      if (request.method === 'PUT') {
        files.set(request.url!, {
          type: request.headers['content-type'],
          cache: request.headers['cache-control'],
          signed: /^AWS4-HMAC-SHA256 Credential=id\//.test(request.headers.authorization ?? ''),
          size,
        });
      } else files.delete(request.url!);
      response.writeHead(request.method === 'PUT' ? 200 : 204).end();
    });
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  store = new PhotoStore({
    R2_ENDPOINT: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    R2_BUCKET: 'photos-test',
    R2_ACCESS_KEY_ID: 'id',
    R2_SECRET_ACCESS_KEY: 'secret',
    PHOTO_BASE_URL: 'https://photos.example/',
  });
});
afterAll(() => void server.close());

type Image = { id: string; url: string | null; storageKey: string | null; widths: number[]; alt: string; isWorn: boolean; optionValueId: string | null; position: number };
let images: Image[];
let log: string[];
let failSaving = false;
const product = () => ({
  id: 'p1',
  slug: 'bangle',
  name: 'Bangle',
  status: 'ACTIVE',
  finish: 'GOLD',
  category: { name: 'Bangles' },
  options: [{ name: 'Colour', values: [{ id: 'red', value: 'Red' }] }],
  variants: [],
  images: images.toSorted((a, b) => a.position - b.position),
  _count: { images: images.length },
});
const db = {
  $queryRaw: async () => [],
  $transaction: (work: (tx: unknown) => unknown) => work(db),
  product: {
    findUnique: async ({ where }: { where: { id: string } }) => (where.id === 'p1' ? product() : null),
    findUniqueOrThrow: async () => product(),
  },
  productImage: {
    create: async ({ data }: { data: Partial<Image> }) => {
      if (failSaving) throw new Error('database down');
      images.push({ id: `new${images.length}`, url: null, isWorn: false, optionValueId: null, ...data } as Image);
    },
    update: async ({ where, data }: { where: { id: string }; data: Partial<Image> }) =>
      Object.assign(images.find((image) => image.id === where.id)!, data),
    delete: async ({ where }: { where: { id: string } }) => (images = images.filter((image) => image.id !== where.id)),
  },
  activityLog: { create: async ({ data }: { data: { summary: string } }) => void log.push(data.summary) },
};
const sample = (id: string, position: number): Image => ({
  id, position, url: `/sample/${id}.jpg`, storageKey: null, widths: [], alt: id, isWorn: false, optionValueId: null,
});

beforeEach(() => {
  files.clear();
  refuse = '';
  failSaving = false;
  log = [];
  images = [sample('a', 0), sample('b', 1)];
});

describe('resizing', () => {
  it('makes WebP copies and never enlarges', async () => {
    const big = await resizePhoto(await picture(2400, 2400).jpeg().toBuffer());
    expect(big.map((file) => file.width)).toEqual([400, 800, 1600]);
    const small = await resizePhoto(await picture(600, 600).png().toBuffer());
    expect(small.map((file) => file.width)).toEqual([400, 600]);
    expect(await sharp(small[0]!.data).metadata()).toMatchObject({ format: 'webp', width: 400, height: 400 });
  });
  it('drops hidden details and turns the photo upright', async () => {
    const file = await picture(1000, 600)
      .jpeg()
      .withExif({ IFD0: { Copyright: 'secret place' } })
      .withMetadata({ orientation: 6 })
      .toBuffer();
    const [first] = await resizePhoto(file);
    const details = await sharp(first!.data).metadata();
    expect(details.exif).toBeUndefined();
    expect(details.height).toBeGreaterThan(details.width!);
  });
  it('refuses files that are not photos, and tiny ones', async () => {
    await expect(resizePhoto(Buffer.from('<script>alert(1)</script>'))).rejects.toThrow('cannot be used');
    await expect(resizePhoto(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="900" height="900"/>'))).rejects.toThrow('cannot be used');
    await expect(resizePhoto(await picture(300, 900).jpeg().toBuffer())).rejects.toThrow('too small');
  });
});

describe('photos (A4)', () => {
  it('uploads signed files and adds the photo last', async () => {
    const after = await new PhotosService(db, store).add(me, 'p1', await picture(900, 900).jpeg().toBuffer());
    expect(files.size).toBe(3);
    for (const file of files.values()) {
      expect(file).toMatchObject({ type: 'image/webp', signed: true, cache: expect.stringContaining('immutable') });
      expect(file.size).toBeGreaterThan(0);
    }
    expect(after.photos).toHaveLength(3);
    expect(after.photos[2]!.url).toMatch(/^https:\/\/photos\.example\/products\/p1\/[\w-]+\/400\.webp$/);
    expect(log).toEqual(['Bangle: added a photo']);
  });
  it('leaves nothing behind when R2 or the database fails', async () => {
    const file = await picture(900, 900).jpeg().toBuffer();
    refuse = '/800.webp';
    await expect(new PhotosService(db, store).add(me, 'p1', file)).rejects.toThrow('could not be saved');
    expect(files.size).toBe(0);
    refuse = '';
    failSaving = true;
    await expect(new PhotosService(db, store).add(me, 'p1', file)).rejects.toThrow('database down');
    expect(files.size).toBe(0);
    expect(images).toHaveLength(2);
  });
  it('says so when uploads are not set up', async () => {
    await expect(new PhotosService(db, new PhotoStore({})).add(me, 'p1', Buffer.alloc(0))).rejects.toThrow('not set up');
  });
  it('saves order and details, but not over someone else\'s change', async () => {
    const service = new PhotosService(db, store);
    const details = { worn: false, optionValueId: null };
    const after = await service.update(me, 'p1', [
      { id: 'b', alt: 'Red one', worn: true, optionValueId: 'red' },
      { id: 'a', alt: 'Plain', ...details },
    ]);
    expect(after.photos.map((photo) => [photo.id, photo.worn, photo.optionValueId])).toEqual([
      ['b', true, 'red'],
      ['a', false, null],
    ]);
    const a = { id: 'a', alt: 'x', ...details };
    await expect(service.update(me, 'p1', [a])).rejects.toThrow('changed while');
    await expect(service.update(me, 'p1', [a, a])).rejects.toThrow('changed while');
    await expect(service.update(me, 'p1', [a, { ...a, id: 'b', optionValueId: 'other' }])).rejects.toThrow('does not belong');
  });
  it('removes the photo and its files', async () => {
    const service = new PhotosService(db, store);
    const added = await service.add(me, 'p1', await picture(900, 900).jpeg().toBuffer());
    const after = await service.remove(me, 'p1', added.photos[2]!.id);
    expect(after.photos).toHaveLength(2);
    expect(files.size).toBe(0);
    await expect(service.remove(me, 'p1', 'nope')).rejects.toThrow('not found');
  });
});

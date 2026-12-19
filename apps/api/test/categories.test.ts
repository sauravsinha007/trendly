import { ConflictException, NotFoundException } from '@nestjs/common';
import sharp from 'sharp';
import type { Staff } from '@trendly/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PhotoStore } from '../src/photos/photo-store.js';
import { CategoriesService } from '../src/categories/categories.service.js';

const me: Staff = { id: 'asha', email: 'asha@example.com', name: 'Asha', role: 'ADMIN', active: true };
type Row = { id: string; name: string; slug: string; position: number; hidden: boolean; imageUrl: string | null; imageKey: string | null; imageWidths: number[] };
let rows: Row[];
let log: string[];
const noImage = { imageUrl: null, imageKey: null, imageWidths: [] };
const view = (row: Row) => ({ ...row, _count: { products: 0 } });
const db = {
  $queryRaw: async () => [],
  $transaction: (work: (tx: unknown) => unknown) => work(db),
  category: {
    findMany: async () => rows.toSorted((a, b) => a.position - b.position).map(view),
    findUnique: async ({ where }: { where: { id: string } }) => {
      const row = rows.find(({ id }) => id === where.id);
      return row ? view(row) : null;
    },
    create: async ({ data }: { data: Partial<Row> }) => {
      const row = { id: 'new', hidden: false, ...noImage, ...data } as Row;
      rows.push(row);
      return view(row);
    },
    update: async ({ where, data }: { where: { id: string }; data: Partial<Row> }) =>
      view(Object.assign(rows.find((row) => row.id === where.id)!, data)),
  },
  activityLog: { create: async ({ data }: { data: { summary: string } }) => void log.push(data.summary) },
};
const photos = {
  requireReady: () => {},
  address: (key: string, width: number) => `https://photos.test/${key}/${width}.webp`,
  save: vi.fn(async () => {}),
  remove: vi.fn(async () => {}),
};
const service = new CategoriesService(db, photos as unknown as PhotoStore);

beforeEach(() => {
  vi.clearAllMocks();
  log = [];
  rows = [
    { id: 'a', name: 'Sets', slug: 'sets', position: 0, hidden: false, ...noImage },
    { id: 'b', name: 'Earrings', slug: 'earrings', position: 1, hidden: false, ...noImage },
  ];
});

describe('categories', () => {
  it('adds one at the end, with its own web address', async () => {
    rows[0]!.name = 'Gift sets';
    await service.create(me, { name: 'Sets' });
    expect(rows[2]).toMatchObject({ name: 'Sets', slug: 'sets-2', position: 2 });
    expect(log).toEqual(['Added the category Sets']);
  });
  it('refuses a name that is used, in any capitals', async () => {
    await expect(service.create(me, { name: 'EARRINGS' })).rejects.toBeInstanceOf(ConflictException);
    await expect(service.update(me, 'a', { name: 'earrings', hidden: false })).rejects.toBeInstanceOf(ConflictException);
    expect(log).toEqual([]);
  });
  it('renames and hides, keeping the web address', async () => {
    await service.update(me, 'a', { name: 'SETS', hidden: true });
    expect(rows[0]).toMatchObject({ name: 'SETS', slug: 'sets', hidden: true });
    expect(log).toEqual(['Renamed the category Sets to SETS', 'Hid the category SETS']);
    await service.update(me, 'a', { name: 'SETS', hidden: true });
    expect(log).toHaveLength(2);
    await expect(service.update(me, 'x', { name: 'Rings', hidden: false })).rejects.toBeInstanceOf(NotFoundException);
  });
  it('replaces an image, then removes the old files', async () => {
    const file = await sharp({ create: { width: 900, height: 600, channels: 3, background: 'teal' } }).png().toBuffer();
    rows[0]!.imageUrl = '/sample/sets.jpg';
    const first = await service.setImage(me, 'a', file);
    const { imageKey } = rows[0]!;
    expect(rows[0]).toMatchObject({ imageUrl: null, imageWidths: [400, 800, 900] });
    expect(first.imageUrl).toBe(`https://photos.test/${imageKey}/400.webp`);
    expect(photos.remove).not.toHaveBeenCalled();

    await service.setImage(me, 'a', file);
    expect(rows[0]!.imageKey).not.toBe(imageKey);
    expect(photos.remove.mock.calls).toEqual([[imageKey, [400, 800, 900]]]);
    expect(log).toEqual(['Changed the image of the category Sets', 'Changed the image of the category Sets']);
  });
  it('keeps the old image and leaves no new files when saving fails', async () => {
    const file = await sharp({ create: { width: 400, height: 400, channels: 3, background: 'teal' } }).png().toBuffer();
    Object.assign(rows[0]!, { imageKey: 'old', imageWidths: [400] });
    const update = vi.spyOn(db.category, 'update').mockRejectedValueOnce(new Error('database away'));
    await expect(service.setImage(me, 'a', file)).rejects.toThrow('database away');
    update.mockRestore();
    expect(rows[0]!.imageKey).toBe('old');
    expect(photos.remove.mock.calls).toEqual([[expect.stringMatching(/^categories\/a\//), [400]]]);
    await expect(service.setImage(me, 'x', file)).rejects.toBeInstanceOf(NotFoundException);
    expect(log).toEqual([]);
  });
  it('saves a full order only', async () => {
    expect((await service.reorder(me, ['b', 'a'])).map(({ id }) => id)).toEqual(['b', 'a']);
    expect(log).toEqual(['Changed the category order to Earrings, Sets']);
    for (const ids of [['a'], ['a', 'a'], ['a', 'x']]) {
      await expect(service.reorder(me, ids)).rejects.toBeInstanceOf(ConflictException);
    }
  });
});

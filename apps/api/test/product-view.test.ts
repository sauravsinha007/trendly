import { describe, expect, it } from 'vitest';
import { sellable, toProduct, type ProductRow } from '../src/products/product-view.js';

const stock = (onHand: number, held = 0, amazonBuffer = 0) => ({ onHand, held, amazonBuffer });
const store = { address: (key: string, width: number) => `https://photos.example/${key}/${width}.webp` };
const value = (option: string, v: string) => ({ option: { name: option }, optionValue: { value: v } });

const base: ProductRow = {
  id: 'p1',
  slug: 'evil-eye-bangle',
  name: 'Evil Eye Bangle',
  description: null,
  finish: 'GOLD',
  stone: 'Blue eye',
  material: null,
  care: null,
  category: { slug: 'bangles-and-bracelets', name: 'Bangles and bracelets' },
  options: [],
  variants: [],
  images: [],
};

describe('product view', () => {
  it('sells only what is in hand, minus held pieces and the Amazon buffer', () => {
    expect(sellable(stock(10, 3, 2))).toBe(5);
    expect(sellable(stock(2, 3, 0))).toBe(0);
    expect(sellable(null)).toBe(0);
  });

  it('shows a product without options through its single variant', () => {
    const product = toProduct({
      ...base,
      variants: [{ id: 'v1', pricePaise: 49900, mrpPaise: 79900, stock: stock(4), optionValues: [] }],
    }, store);
    expect(product).toMatchObject({ pricePaise: 49900, mrpPaise: 79900, available: true, options: [] });
    expect(product.variants).toEqual([
      { id: 'v1', options: {}, pricePaise: 49900, mrpPaise: 79900, available: true },
    ]);
  });

  it('lists options and each variant\'s combination, priced from the cheapest', () => {
    const product = toProduct({
      ...base,
      options: [
        { name: 'Size', values: [{ value: '2.4' }, { value: '2.6' }] },
        { name: 'Colour', values: [{ value: 'Red' }, { value: 'Blue' }] },
      ],
      variants: [
        { id: 'a', pricePaise: 59900, mrpPaise: 89900, stock: stock(1), optionValues: [value('Size', '2.6'), value('Colour', 'Red')] },
        { id: 'b', pricePaise: 49900, mrpPaise: 79900, stock: stock(0), optionValues: [value('Size', '2.4'), value('Colour', 'Blue')] },
      ],
    }, store);
    expect(product.options).toEqual([
      { name: 'Size', values: ['2.4', '2.6'] },
      { name: 'Colour', values: ['Red', 'Blue'] },
    ]);
    expect(product.variants.map((v) => [v.options, v.available])).toEqual([
      [{ Size: '2.6', Colour: 'Red' }, true],
      [{ Size: '2.4', Colour: 'Blue' }, false],
    ]);
    expect(product).toMatchObject({ pricePaise: 49900, mrpPaise: 79900, available: true });
  });

  it('cannot sell a variant without a price, even with stock', () => {
    const product = toProduct({
      ...base,
      variants: [{ id: 'v1', pricePaise: null, mrpPaise: null, stock: stock(9), optionValues: [] }],
    }, store);
    expect(product).toMatchObject({ pricePaise: null, available: false });
  });

  it('marks a photo that belongs to one option value', () => {
    const product = toProduct({
      ...base,
      images: [
        { url: 'a.jpg', storageKey: null, widths: [], alt: 'Bangle', isWorn: false, optionValue: null },
        { url: null, storageKey: 'products/p1/x', widths: [800, 400], alt: 'Red bangle', isWorn: true, optionValue: { value: 'Red', option: { name: 'Colour' } } },
      ],
    }, store);
    expect(product.images).toEqual([
      { url: 'a.jpg', sizes: [], alt: 'Bangle', option: null, value: null, worn: false },
      {
        url: 'https://photos.example/products/p1/x/800.webp',
        sizes: [
          { url: 'https://photos.example/products/p1/x/400.webp', width: 400 },
          { url: 'https://photos.example/products/p1/x/800.webp', width: 800 },
        ],
        alt: 'Red bangle',
        option: 'Colour',
        value: 'Red',
        worn: true,
      },
    ]);
  });

  it('leaves out uploaded photos when R2 is not set up', () => {
    const images = [{ url: null, storageKey: 'k', widths: [400], alt: 'Bangle', isWorn: false, optionValue: null }];
    expect(toProduct({ ...base, images }, { address: () => null }).images).toEqual([]);
  });
});

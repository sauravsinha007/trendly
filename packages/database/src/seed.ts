import { loadAppEnv, missingSetting } from './app-env.js';
import { createDatabase, type Finish } from './index.js';

const appEnv = loadAppEnv();
// Sample products are for local and dev only. Production gets the owner's real catalogue.
if (appEnv === 'prod') throw new Error('The seed adds sample products and never runs on prod.');

const url = process.env.DATABASE_URL;
if (!url) throw new Error(missingSetting('DATABASE_URL', appEnv));
console.log(`Seeding ${appEnv}…`);

const categories = [
  ['necklaces', 'Necklaces'],
  ['bangles-and-bracelets', 'Bangles and bracelets'],
  ['earrings', 'Earrings'],
  ['sets', 'Sets'],
] as const;

// Working names from the design. Prices, SKUs and stock come from the owner.
const products: [slug: string, name: string, finish: Finish, stone: string | null, category: string][] = [
  ['bow-station-necklace', 'Bow Station Necklace', 'GOLD', null, 'necklaces'],
  ['emerald-green-set', 'Emerald Green Set', 'GOLD', 'Green', 'sets'],
  ['evil-eye-bangle', 'Evil Eye Bangle', 'GOLD', 'Blue eye', 'bangles-and-bracelets'],
  ['linked-oval-earrings', 'Linked Oval Earrings', 'GOLD', null, 'earrings'],
  ['linked-hearts-necklace', 'Linked Hearts Necklace', 'ROSE_GOLD', null, 'necklaces'],
  ['blossom-vine-bracelet', 'Blossom Vine Bracelet', 'GOLD', 'Pink and purple', 'bangles-and-bracelets'],
  ['sculpted-heart-necklace', 'Sculpted Heart Necklace', 'GOLD', null, 'necklaces'],
  ['daisy-bangle', 'Daisy Bangle', 'GOLD', null, 'bangles-and-bracelets'],
  ['emerald-drop-necklace', 'Emerald Drop Necklace', 'GOLD', 'Green', 'necklaces'],
  ['evil-eye-link-bangle', 'Evil Eye Link Bangle', 'GOLD', 'Blue eye', 'bangles-and-bracelets'],
  ['little-heart-necklace', 'Little Heart Necklace', 'GOLD', null, 'necklaces'],
  ['pearl-wreath-pendant', 'Pearl Wreath Pendant', 'SILVER', null, 'necklaces'],
  ['halo-heart-necklace', 'Halo Heart Necklace', 'SILVER', null, 'necklaces'],
];

const db = createDatabase(url);
try {
  for (const [position, [slug, name]] of categories.entries()) {
    await db.category.upsert({ where: { slug }, create: { slug, name, position }, update: {} });
  }
  for (const [index, [slug, name, finish, stone, category]] of products.entries()) {
    // "update: {}" means running this again never overwrites the owner's changes.
    await db.product.upsert({
      where: { slug },
      update: {},
      create: {
        slug,
        name,
        finish,
        stone,
        status: 'ACTIVE',
        category: { connect: { slug: category } },
        // No options yet: one variant carries the SKU, price and stock.
        variants: {
          create: { sku: `TEMP-${String(index + 1).padStart(3, '0')}`, stock: { create: {} } },
        },
      },
    });
  }
  console.log(`Ready: ${categories.length} categories and ${products.length} products.`);
} finally {
  await db.$disconnect();
}

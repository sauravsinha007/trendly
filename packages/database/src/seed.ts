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

// Which sample photos exist for each product: on a plain background, worn, or both.
const samplePhotos: Record<string, { plain?: true; worn?: true }> = {
  'bow-station-necklace': { plain: true, worn: true },
  'emerald-green-set': { plain: true },
  'evil-eye-bangle': { plain: true },
  'linked-oval-earrings': { plain: true },
  'linked-hearts-necklace': { plain: true, worn: true },
  'blossom-vine-bracelet': { plain: true },
  'sculpted-heart-necklace': { plain: true },
  'daisy-bangle': { plain: true, worn: true },
  'emerald-drop-necklace': { worn: true },
  'halo-heart-necklace': { worn: true },
};

const db = createDatabase(url);
try {
  for (const [position, [slug, name]] of categories.entries()) {
    await db.category.upsert({ where: { slug }, create: { slug, name, position }, update: {} });
    // Sample image, also for a category added before categories had one.
    await db.category.updateMany({
      where: { slug, imageUrl: null, imageKey: null },
      data: { imageUrl: `/sample/home/category-${slug}.jpg` },
    });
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
  // Sample photos, cut from the home page design, are served by the store website from
  // apps/store/public/sample. Added only to a product that has no photos yet.
  let photos = 0;
  for (const [slug, name] of products) {
    const files = samplePhotos[slug];
    if (!files) continue;
    const product = await db.product.findUniqueOrThrow({ where: { slug }, select: { id: true, _count: { select: { images: true } } } });
    if (product._count.images > 0) continue;
    const images = [
      ...(files.plain ? [{ url: `/sample/products/${slug}.jpg`, alt: name, isWorn: false }] : []),
      ...(files.worn ? [{ url: `/sample/products/worn-${slug}.jpg`, alt: `${name}, worn`, isWorn: true }] : []),
    ];
    await db.productImage.createMany({
      data: images.map((image, position) => ({ ...image, productId: product.id, position })),
    });
    photos += images.length;
  }
  console.log(`Ready: ${categories.length} categories, ${products.length} products, ${photos} new sample photos.`);
} finally {
  await db.$disconnect();
}

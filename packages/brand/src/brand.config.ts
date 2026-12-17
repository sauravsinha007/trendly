/**
 * THE ONE PLACE TO CHANGE THE STORE'S BRAND.
 *
 * Name, logo, colours, fonts, home page words, contact links, language,
 * currency and feature switches all come from here. The store, the admin
 * panel and the API read it through @trendly/brand; no app hard-codes them.
 *
 * After editing, run `pnpm build` (or restart `pnpm dev`). A wrong value stops
 * the build with a message naming the field.
 *
 * Day-to-day shop settings the owner changes without a developer, such as
 * delivery charges, the return window and policy text, belong in the admin
 * Settings page (PRD A16), not here.
 */
import type { Brand } from './schema.js';

export const brandConfig: Brand = {
  name: 'Trendly',
  slug: 'trendly',
  tagline: 'Everyday gold, without the gold price',
  description:
    'Fashion necklaces, bangles, earrings and matching sets, delivered across India.',

  // Files are in packages/brand/assets. To change the logo, replace
  // assets/logo-original.png and run `pnpm --filter @trendly/brand logo`.
  logo: {
    useImage: true,
    alt: 'Trendly',
  },

  // Taken from the approved home page design and the Trendly logo (navy #0F2052, gold #DFAC40).
  colors: {
    primary: '#0F2052',
    onPrimary: '#FFFFFF',
    accent: '#DFAC40',
    feature: '#0B3B2E',
    background: '#FFFFFF',
    surface: '#EEF1F8',
    text: '#0F2052',
    textMuted: '#515C80',
    textOnPrimaryMuted: '#D5DBEC',
    border: '#D5DBEC',
  },

  // From the home page design. The website loads them from webStylesheet; the phone apps will need the font files.
  fonts: {
    heading: 'Tenor Sans',
    body: 'Hanken Grotesk',
    webStylesheet:
      'https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;600;700&family=Tenor+Sans&display=swap',
  },

  copy: {
    heroTitle: 'Everyday gold, without the gold price',
    heroText:
      'Fashion necklaces, bangles, earrings and matching sets, for college, work and everything after.',
    heroButton: 'Shop the collection',
    categoriesTitle: 'What are you looking for?',
    collectionTitle: 'The collection',
    wornTitle: 'See the size on skin',
    wornText: 'Photos on a plain background can fool you. Here is how each piece sits when it is worn.',
    beforeYouOrderTitle: 'Before you order',
    footerText: 'Fashion jewellery for every day, also sold on Amazon as Trendly Store.',
  },

  // Open decision D5: support WhatsApp number and email.
  contact: { email: null, whatsapp: null },

  social: { instagram: null, facebook: null, amazonStore: null },

  locale: { language: 'en-IN', country: 'IN' },

  features: {
    wishlist: true,
    reviews: true,
    coupons: true,
    guestCheckout: true,
    // Open decision D1.
    cashOnDelivery: false,
    // Needs D3 and D7.
    pinCodeCheck: false,
    whatsappChat: false,
  },
};

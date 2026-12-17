import { z } from 'zod';

const hexColor = z
  .string()
  .regex(/^#(?:[0-9a-fA-F]{3}){1,2}$/, 'must be a hex colour such as #0F2052');

export const brandSchema = z.object({
  /** Shown in page titles, the header, emails and app stores. */
  name: z.string().min(1).max(40),
  /** Lower-case letters, numbers and dashes. Used for the app slug and the deep-link scheme. */
  slug: z.string().regex(/^[a-z][a-z0-9-]{1,30}$/, 'must be lower-case letters, numbers and dashes'),
  tagline: z.string().max(120),
  /** One or two sentences for search results and link previews. */
  description: z.string().max(300),

  /**
   * The logo files themselves are in packages/brand/assets. To change the logo,
   * replace assets/logo-original.png and run `pnpm --filter @trendly/brand logo`.
   */
  logo: z.object({
    /** False shows the name as text in the brand colours instead of the logo files. */
    useImage: z.boolean(),
    /** Read aloud by screen readers. */
    alt: z.string().min(1),
  }),

  colors: z.object({
    /** Header, hero, headings and main buttons. */
    primary: hexColor,
    /** Text and icons placed on the primary colour. */
    onPrimary: hexColor,
    /** Highlights, offers and the logo mark. */
    accent: hexColor,
    /** Background of a featured section, such as a collection spotlight. */
    feature: hexColor,
    /** Page background. */
    background: hexColor,
    /** Cards, photo placeholders and quiet panels. */
    surface: hexColor,
    /** Main text on the background. */
    text: hexColor,
    /** Secondary text on the background. */
    textMuted: hexColor,
    /** Secondary text on the primary colour. */
    textOnPrimaryMuted: hexColor,
    /** Lines between rows and around fields. */
    border: hexColor,
  }),

  /** Font family names. Null uses the device's own font. A custom font must also be loaded by each app. */
  fonts: z.object({
    heading: z.string().nullable(),
    body: z.string().nullable(),
    /** Stylesheet that loads the fonts on the website, such as a Google Fonts link. Null: no web font to load. */
    webStylesheet: z.url().nullable(),
  }),

  /** Words on the home page that belong to the brand, not to the catalogue. */
  copy: z.object({
    heroTitle: z.string().min(1),
    heroText: z.string(),
    /** Button under the hero text that jumps to the collection. */
    heroButton: z.string().min(1),
    /** Heading over the category tiles. */
    categoriesTitle: z.string().min(1),
    collectionTitle: z.string().min(1),
    /** Heading and line over the photos of pieces being worn. */
    wornTitle: z.string().min(1),
    wornText: z.string(),
    /** Heading of the delivery, payment and returns notes. */
    beforeYouOrderTitle: z.string().min(1),
    /** Line under the logo in the footer. */
    footerText: z.string(),
  }),

  /** Launch defaults. The admin Settings page (A16) will override these once it exists. */
  contact: z.object({
    email: z.email().nullable(),
    /** International format without spaces, such as +919876543210. */
    whatsapp: z.string().regex(/^\+[1-9]\d{7,14}$/).nullable(),
  }),

  social: z.object({
    instagram: z.url().nullable(),
    facebook: z.url().nullable(),
    amazonStore: z.url().nullable(),
  }),

  /** Prices are always rupees, stored as whole paise; currency is not a brand setting. */
  locale: z.object({
    /** BCP 47 language tag, such as en-IN. */
    language: z.string().min(2),
    /** ISO 3166 code of the one country the shop delivers to. */
    country: z.string().length(2),
  }),

  /** Switch whole features on or off. Off means the feature is hidden everywhere. */
  features: z.object({
    wishlist: z.boolean(),
    reviews: z.boolean(),
    coupons: z.boolean(),
    guestCheckout: z.boolean(),
    cashOnDelivery: z.boolean(),
    pinCodeCheck: z.boolean(),
    whatsappChat: z.boolean(),
  }),
});

export type Brand = z.infer<typeof brandSchema>;
export type BrandFeature = keyof Brand['features'];

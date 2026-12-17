/**
 * Home page banners and notes the shop owner will change from the admin
 * panel's Settings page (PRD A15, A16). Until that exists, they live here.
 * Photos are samples cut from the home page design, in apps/store/public/sample.
 * Brand words (headings, hero text) are in packages/brand instead.
 */
export const homeContent = {
  hero: {
    image: {
      url: '/sample/home/hero.jpg',
      /** Smaller copies for phones; the browser picks one. */
      srcSet: '/sample/home/hero-900.jpg 900w, /sample/home/hero.jpg 1400w',
      width: 1400,
      height: 1043,
      alt: 'Earrings, a heart necklace and a bracelet being worn',
    },
  },

  /** Photo for each category tile, by category slug. A category without one shows its name only. */
  categoryPhotos: {
    necklaces: { url: '/sample/home/category-necklaces.jpg', alt: 'A gold heart necklace being worn' },
    'bangles-and-bracelets': { url: '/sample/home/category-bangles-and-bracelets.jpg', alt: 'A gold bangle with white daisies' },
    earrings: { url: '/sample/home/category-earrings.jpg', alt: 'Gold linked oval earrings' },
    sets: { url: '/sample/home/category-sets.jpg', alt: 'A necklace and earrings set with green stones' },
  } as Record<string, { url: string; alt: string } | undefined>,

  /** One story with the products that go with it. Null hides the section. */
  feature: {
    title: 'The one for wedding season',
    text: 'Emerald-green stones in a sparkling border, with the pendant and earrings already matched. Wear the full set for the function, then the pendant alone for dinner.',
    image: { url: '/sample/home/feature-wedding.jpg', alt: 'Emerald green pendant and earrings on a jewellery box' },
    productSlugs: ['emerald-green-set', 'emerald-drop-necklace'],
  } as { title: string; text: string; image: { url: string; alt: string }; productSlugs: string[] } | null,

  /** Short notes before ordering. Delivery days, charges and the return window come from settings later. */
  notes: [
    { title: 'Delivery', text: 'Across India, with tracking. Delivery time and charges are shown before you pay.' },
    { title: 'Payment', text: 'UPI, cards, netbanking and wallets, handled securely by Razorpay.' },
    { title: 'Returns', text: 'Send it back if it is not right. The return window is shown before you pay.' },
    { title: 'Keeping the shine', text: 'Put it on after perfume, keep it dry, and store each piece separately.' },
  ],
};

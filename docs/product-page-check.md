# Product page technical check (December 2026)

The PRD asks for one product page built in Expo Router and measured against two quality targets before any more pages are built. If it misses them, the website moves to Next.js.

**Result: Expo Router passes both targets. Stay on Expo Router.** One condition: product photos must be served resized and compressed (see Speed).

## What was built

`apps/store/src/app/products/[slug].tsx`, using Expo Router 58's static rendering:

- `generateStaticParams` makes one HTML file per product at build time.
- `loader` gives the page its product data; `generateMetadata` sets the title, description, canonical link and Open Graph tags.
- Product data for Google as JSON-LD: name, brand, category, material, photos and one offer per variant with price in INR and stock state.
- Size and colour choices (options and variants) with price, MRP, saving and stock per variant.
- On the web the main photo is a plain `<img>` with width, height and `fetchpriority="high"`, so the browser starts loading it before any JavaScript runs.

Test data was the Evil Eye Bangle on the Neon `local` branch: sizes 2.4 (₹499, in stock) and 2.6 (₹549, sold out), with description, material and care.

## Search engines: passes

With JavaScript off, the page HTML already contains:

| Item | Present |
| --- | --- |
| `<title>` "Evil Eye Bangle \| Trendly" and meta description | Yes |
| One `<h1>` with the product name | Yes |
| Price, MRP, sizes, stock state, material, care, category | Yes, as text |
| Photo as `<img>` with `alt` | Yes |
| Open Graph tags (`og:type` product, image, locale `en_IN`) | Yes |
| JSON-LD `Product` with one `Offer` per size | Yes |

Lighthouse SEO, Accessibility and Best practices: 100 each.

Still to do for the PRD target: a `sitemap.xml` and `robots.txt`, and setting `EXPO_PUBLIC_SITE_URL` so canonical and share links are full addresses.

## Speed: passes, with resized photos

Lighthouse 12, mobile, simulated slow 4G (1.6 Mbit/s, 150 ms) and 4× slower CPU, served with gzip. Median of three runs.

| Measure | 1,500 px photo (480 KB) | 800 px photo (62 KB) | Target |
| --- | --- | --- | --- |
| Largest Contentful Paint (main content) | 4.1 s | **2.0 s** | 2.5 s |
| First Contentful Paint | 1.7 s | 1.7 s | |
| Total Blocking Time | 78 ms | 87 ms | under 200 ms |
| Layout shift | 0 | 0 | under 0.1 |
| Performance score | 86 | **98** | |

The largest element is the product photo, so photo size decides the result. The JavaScript (about 400 KB gzipped, mostly React Native Web) loads after the page is already drawn and blocks the main thread for under 100 ms.

What this means for building the store:

- Serve photos through an image service that resizes per screen (about 800 px for phones, the 1,500 px original only for zoom) and uses WebP or AVIF. Upload the originals, never put them straight on the page.
- Host the website on a CDN with Brotli or gzip.
- Watch the JavaScript size as pages are added: it is the next limit after photos.

## Things found on the way

- The build now calls the API to list products. Without the API (as in CI) it warns and makes no product pages. A release build must run with the API reachable, or the site goes live without product pages; make that build fail instead of warn before the first release.
- The layout's brand title replaced the product title after JavaScript loaded. Fixed by setting the title with `Head` on the product page too.
- Not tested: a real mid-range phone on a real 4G network, and Google's own crawl. Check both with PageSpeed Insights and Search Console once a staging site is live.

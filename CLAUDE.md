# Trendly

Online jewellery store for India: customer website (iOS and Android later), admin panel and API. The product spec is [docs/PRD.md](docs/PRD.md); requirement IDs such as C5, A16, R3 and B2 come from it. Cite them in commits and code comments when a change implements one.

## Layout

pnpm workspaces and Turborepo. Node 22.12 or newer, pnpm 10.

| Folder | What it is |
| --- | --- |
| `apps/store` | Customer website: React Native, Expo Router (static web export) |
| `apps/admin` | Admin panel: React, Vite |
| `apps/api` | API: NestJS. The only code that touches the database or holds secrets |
| `packages/brand` | The one brand config: name, logo, colours, fonts, words, contacts, feature switches |
| `packages/theme` | Spacing and sizes, plus colours and fonts re-exported from brand |
| `packages/shared` | Zod schemas, types and price formatting shared by every app |
| `packages/api-client` | Typed API calls for store and admin |
| `packages/database` | Prisma schema, migrations and seed |

Packages build to `dist/` and apps import the build, so turbo runs `^build` before `dev`, `typecheck` and `test`. Do not run `pnpm build` while `pnpm dev` is running: it empties the API's `dist/`, and the running API stops until `pnpm dev` is started again.

## Commands

```bash
pnpm install
pnpm dev                       # everything; or dev:store, dev:admin, dev:api
pnpm typecheck && pnpm test && pnpm build   # run all three before pushing
pnpm db:migrate --name <name>  # schema change; commit the new migration folder
pnpm db:admin <email> "<name>"  # make someone an admin
pnpm db:deploy                 # apply committed migrations to local; db:deploy:dev for dev
```

## Brand: never hard-code it

The code is white-label. `packages/brand/src/brand.config.ts` is the only place for the store name, logo, colours, fonts, home page words, contact details, social links, language and feature switches.

- Read the brand with `import { brand, isFeatureOn } from '@trendly/brand'`. Never write the store name, a hex colour or brand wording in an app.
- Use colours by role from `@trendly/theme`: `colors.primary`, `colors.onPrimary`, `colors.accent`, `colors.feature`, `colors.background`, `colors.surface`, `colors.text`, `colors.textMuted`, `colors.textOnPrimaryMuted`, `colors.border`. Do not name colours after their look (no `navy` or `gold`).
- Admin CSS uses only `var(--color-…)`, `var(--space-…)`, `var(--font-size-…)`, `var(--font-heading)` and `var(--font-body)`. `apps/admin/src/main.tsx` sets them from `cssVariables()`.
- Admin `index.html` gets brand values through `%BRAND_…%` placeholders, filled by the plugin in `apps/admin/vite.config.ts`.
- Store app name, slug, scheme and colours come from `apps/store/app.config.ts`; there is no `app.json`. Web page title, description and theme colour are set with `expo-router/head` in `apps/store/src/app/_layout.tsx`.
- Do not add `apps/store/src/app/+html.tsx`: with Expo SDK 58 here, a custom HTML shell stops the web export from adding its scripts, so the page never loads its code.
- `expo-router/head` does not reach the built HTML. Put a page's title, description and share tags in its `generateMetadata` export, so search engines see them.
- Phone and desktop layouts differ through CSS in `apps/store/src/web.tsx`, keyed on data attributes set with `web({ split: '' })`, `web({ grid: 'products' })` or `web({ show: 'wide' | 'narrow' })`. Do not switch layout with `useWindowDimensions`: the built HTML would show the wrong layout until JavaScript loads.
- Children of `<Link asChild>` must get one style object, not an array: use `StyleSheet.flatten`.
- Home page banners, the feature story and the "before you order" notes are in `apps/store/src/home-content.ts` until the admin Settings page exists (A15, A16). Their sample photos, and the sample product photos the seed adds, are in `apps/store/public/sample`.
- On the web, show photos with the `Photo` component (a plain `<img>`, lazy below the top of the page). Pass `srcSet={srcSetOf(image)}` and `sizes` for product photos, so phones load a small copy.
- Logo files live in `packages/brand/assets`: `logo-original.png` (the source), `logo.png` (symbol above name), `logo-horizontal.png` (symbol beside name), `icon.png` (square, app icon and browser tab). To change the logo, replace `logo-original.png` and run `pnpm --filter @trendly/brand logo`; it remakes the other three and `src/logo-files.ts` (their sizes; never edit that file by hand). Never copy logo files into an app.
- Import logo files from the package, such as `import logo from '@trendly/brand/assets/logo-horizontal.png'`, and size them with `logoFiles` from `@trendly/brand`. In the store use the `<Logo variant="horizontal" | "stacked" />` component, which shows the name as text when `brand.logo.useImage` is false.
- The logo is gold on a transparent background, so place it on `colors.primary` (or another dark colour); gold on white is too faint to read.
- A new brand field goes into `packages/brand/src/schema.ts` (with a comment saying what it is for) and `brand.config.ts`, then is read through `brand`. A new feature switch goes under `features`, and code checks it with `isFeatureOn`.
- Things the owner changes day to day (delivery charges, return window, policies, home page banner) belong in admin settings, PRD A15 and A16, not in the brand config.

## Database

Neon project `trendly` (`falling-glitter-89067331`, Singapore) has three branches, one per environment. `APP_ENV` picks the environment (default `local`); `loadAppEnv()` in `packages/database/src/app-env.ts` loads `.env.<APP_ENV>` from the repo root, and values already set (Render, Vercel) always win.

| `APP_ENV` | File | Neon branch |
| --- | --- | --- |
| `local` | `.env.local` | `local` (`br-still-surf-bipjd495`) |
| `dev` | `.env.dev` | `develop` (`br-floral-scene-bi9p7np7`) |
| `prod` | `.env.prod` lists names only; values live in Render | `production` (`br-nameless-band-biiwunip`) |

- The three files are never committed, and there are no `.example` copies. The README lists every setting. Never write the production password into any file, `.env.prod` included.
- Schema changes: `pnpm db:migrate --name <name>` on local, commit the migration, then `pnpm db:deploy:dev`. Production migrations run in Render's deploy step. The Prisma config refuses `migrate dev` and `migrate reset` outside local, and the seed refuses prod.
- Never copy real customer data into `local` or `develop`.
- New server settings go into the Zod schema in `apps/api/src/env.ts` the README's settings table and the three `.env` files.

## Catalogue model

Category → Product → options → variants (`packages/database/prisma/schema.prisma`).

- **Product**: what the customer browses (name, description, finish, photos).
- **ProductOption / ProductOptionValue**: a choice and its values, such as Size (2.4, 2.6) or Colour (Red, Blue). The owner calls these "modifiers".
- **ProductVariant**: what is sold, packed and counted. One combination of values, with its own SKU, prices, weight and `Stock`. `pricePaise` is the selling price. `wholesalePricePaise`, `amazonPricePaise`, `flipkartPricePaise`, `deliveryChargePaise` and `weightGrams` are for staff only. A product without options has exactly one variant with no values. Orders will point at a variant.
- **VariantOptionValue**: one value per option per variant. The database refuses a value from another option.
- **ProductImage.optionValueId**: set when a photo shows one value (the Red one). A photo has either `url` (a sample) or `storageKey` and `widths` (an upload), never both.
- The API turns rows into the public shape in `apps/api/src/products/product-view.ts`: the product's `pricePaise` is the cheapest variant ("from" price), and `available` comes from R10 per variant. SKUs, staff-only prices and stock counts never reach the store; only `/v1/admin` sends them (`admin-product-view.ts`).
- **Out of stock** means priced but none left to sell: use `isOutOfStock` from `@trendly/shared`. No price means "coming soon". Store pages are built ahead of time, so they fetch today's price and stock again when opened; keep that when adding pages that show either.
- Change stock only through `AdminProductsService.setStock`, which writes a `StockChange` row and refuses if the count moved meanwhile. `create` writes the first count the same way.
- **Adding a product** (`productCreateSchema`, `AdminProductsService.create`) always makes a draft. The Add product page then uploads the photos one by one to that draft (`uploadPhotos` in `PhotoPicker.tsx`); a failed photo is reported on the product's page and never adds the product twice. The status is set in Details on the product's page. The web address (`slug`) is made from the name once and never changes, so links keep working. Options and variants cannot be changed after adding yet.
- **Deleting a product** (`AdminProductsService.remove`) is permanent: the database cascades to options, variants, stock and photos, then the files leave R2. When orders are built, their link to a variant must be `onDelete: Restrict`, and `remove` must refuse a product that was sold; archive it instead.
- **Categories** (A7, `apps/api/src/categories`): add, rename, reorder and hide, never delete. The web address stays when the name changes. Two categories cannot have the same name in any capitals; only the API checks this. The public list leaves out categories with nothing on sale. Each has one image for its home page tile, kept like a product photo: `imageUrl` (a sample) or `imageKey` and `imageWidths` (an upload in R2 under `categories/`), never both. `setImage` saves the new files first and removes the old ones last.
- **TaxClass / TaxRate** are tables only. Nothing reads them until the CA confirms the rates (D8).
- Not enforced by the database: two variants with the same combination, and a variant missing a value for one of its product's options. `productCreateSchema` checks both; check them again when the admin can edit options.

## Admin panel and staff sign-in

- Login runs in our API with the Better Auth library (`apps/api/src/auth/login.ts`), in our own tables, so nothing depends on Neon's login service. Do not use `neon_auth`.
- **User** holds everyone: `userType` is `ADMIN`, `STAFF` or `CUSTOMER`, and `staffRole` is set for staff only (the database checks this). New users are `CUSTOMER` by default. Never accept `userType`, `staffRole` or `active` from a customer route, and never treat "signed in" as "staff". The admin sees both columns as one `role`; convert with `toStaff` and `roleColumns` in `apps/api/src/staff/staff-view.ts`.
- **Account** holds the hashed password. Never select it outside the login code.
- Only `LoginController` (`/v1/auth/…`) calls the library. Its built-in routes stay unconnected, because they include signing up and editing accounts. Admins and staff are registered with `POST /v1/auth/register` and the `X-Register-Key` header (`REGISTER_KEY`; not needed on `local` from the same computer, and never open it in dev or prod), never from a screen: the owner does not want registration in the admin for now. "Forgot password" uses an emailed code. Customer sign-in (C16) is not built.
- `LoginLimits` counts tries per email address. Limits per visitor are still to come, with Cloudflare at hosting.
- Email goes through `Mailer` (`apps/api/src/email.ts`) and Resend. On `local` without a key, emails, codes included, are written in the API's terminal; other environments refuse instead.
- Every admin route needs `@StaffCan('view' | 'edit', area)` or `@AnyStaff()` from `apps/api/src/auth/staff.guard.ts`. Who can do what is the `access` table in `packages/shared/src/staff.ts`; the admin uses the same table to hide things, but the API decides.
- Log each change with `logActivity(tx, me, …)` inside the same transaction (A17).
- The admin reaches login through its own `/auth` path, so cookies stay same-site: a Vite proxy in development, and a rewrite to the API's `/v1/auth` that the host needs when the admin is deployed. The admin's address must be in `CORS_ORIGINS`.
- The left menu is the list in `apps/admin/src/sections.ts`. A page with `soon` shows "not built yet"; to build it, remove `soon` and add the screen to `built` in `App.tsx`. Never fill such a page with made-up data.
- Coupons (A12): rules in `packages/shared/src/coupons.ts`, repeated as CHECK constraints in the database. Dates are days in India; use `couponStatus`, never compare dates by hand. Uses are not counted yet: checkout (C10) must add a coupon-use table and check the limits again when payment starts (R8), then remove the note on the Coupons page.
- `bruno/` is the API collection for Bruno. Add a request there when adding a route worth calling by hand, and keep keys, emails and passwords in `vars:secret`, never in the files.
- `pnpm db:admin` makes someone an admin without a password or the key; they set one with "Forgot your password?".

## Product photos (A4)

- Photos are in Cloudflare R2, reached only through `PhotoStore` (`apps/api/src/photos/photo-store.ts`). Uploads stay off until all five R2 settings are set; the API names the missing ones when it starts. `local` and `dev` use the bucket `trendly-photos-dev`; production needs its own bucket and key.
- The API decodes every upload and writes new WebP copies (400, 800 and up to 1600 px wide), which also drops hidden details such as location. Never store the file as it was sent.
- The database keeps the folder (`storageKey`), not the web address. `photoAddress` builds the address from `PHOTO_BASE_URL`, so changing domain needs no data change.
- A photo's address never gets new content, because browsers keep it for a year. A changed photo is a new upload.

## Rules that must not break

- Prices are whole paise (`pricePaise`), in rupees. Format with `formatPaise` from `@trendly/shared`. The API calculates every price, discount and total; it ignores totals sent by a browser (R1).
- An order becomes Paid only from a verified Razorpay webhook, and a repeated webhook changes nothing (R3, R4).
- Never commit `.env` or any key. `EXPO_PUBLIC_` and `VITE_` values are visible to every visitor, so no secrets there.
- Validate every API input with a Zod schema from `@trendly/shared`.
- Accessibility (WCAG 2.2 AA): touch targets at least `touchTarget` (44 px), `role` and `aria-level` on headings, `alt` on every image, readable contrast. Check contrast when changing brand colours.
- Copy is plain, Indian English: "colour", "jewellery", "₹".

## Git

- `develop` is the dev environment and `main` is production. Branch from `develop`, open pull requests into `develop`, and reach `main` only through a pull request from `develop`.
- CI runs typecheck, test and build on every pull request.

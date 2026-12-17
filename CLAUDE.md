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

Packages build to `dist/` and apps import the build, so turbo runs `^build` before `dev`, `typecheck` and `test`.

## Commands

```bash
pnpm install
pnpm dev                       # everything; or dev:store, dev:admin, dev:api
pnpm typecheck && pnpm test && pnpm build   # run all three before pushing
pnpm db:migrate --name <name>  # schema change; commit the new migration folder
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
- On the web, show photos with the `Photo` component (a plain `<img>`, lazy below the top of the page).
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
| `prod` | none, Render settings only | `production` (`br-nameless-band-biiwunip`) |

- Commit only `.env.*.example`. Never write the production password into any file.
- Schema changes: `pnpm db:migrate --name <name>` on local, commit the migration, then `pnpm db:deploy:dev`. Production migrations run in Render's deploy step. The Prisma config refuses `migrate dev` and `migrate reset` outside local, and the seed refuses prod.
- Never copy real customer data into `local` or `develop`.
- New server settings go into the Zod schema in `apps/api/src/env.ts` and all three templates.

## Catalogue model

Category → Product → options → variants (`packages/database/prisma/schema.prisma`).

- **Product**: what the customer browses (name, description, finish, photos).
- **ProductOption / ProductOptionValue**: a choice and its values, such as Size (2.4, 2.6) or Colour (Red, Blue). The owner calls these "modifiers".
- **ProductVariant**: what is sold, packed and counted. One combination of values, with its own SKU, price, MRP and `Stock`. A product without options has exactly one variant with no values. Orders will point at a variant.
- **VariantOptionValue**: one value per option per variant. The database refuses a value from another option.
- **ProductImage.optionValueId**: set when a photo shows one value (the Red one).
- The API turns rows into the public shape in `apps/api/src/products/product-view.ts`: the product's `pricePaise` is the cheapest variant ("from" price), and `available` comes from R10 per variant. SKUs and stock counts never leave the API.
- Not yet enforced by the database, so check in code when the admin can edit options: two variants with the same combination, and a variant missing a value for one of its product's options.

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

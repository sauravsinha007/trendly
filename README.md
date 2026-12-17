# Trendly

Online jewellery store: customer website (later iOS and Android), admin panel and API.

| Folder | What it is |
| --- | --- |
| `apps/store` | Customer website: React Native with Expo Router |
| `apps/admin` | Admin panel: React with Vite (read-only product list for now) |
| `apps/api` | API: NestJS |
| `packages/database` | Prisma schema, migrations and first products |
| `packages/shared` | Types, validation and price formatting |
| `packages/api-client` | Typed API calls used by the store and admin |
| `packages/brand` | The one brand config: name, logo, colours, words and feature switches |
| `packages/theme` | Sizes and spacing, with colours and fonts from `packages/brand` |

## First-time setup

You need Node.js 22.12 or newer, pnpm 10 and access to the Neon project `trendly` (Singapore).

```bash
corepack enable
pnpm install
cp .env.local.example .env.local  # then put in the password from Neon (branch "local" > Connect)
pnpm db:deploy                    # creates the tables from the committed migrations
pnpm db:seed                      # adds 4 categories and 13 products (once per branch)
pnpm dev                          # starts everything
```

After changing `packages/database/prisma/schema.prisma`, run `pnpm db:migrate --name <what-changed>` and commit the new folder in `packages/database/prisma/migrations`.

- Store: http://localhost:8081
- Admin: http://localhost:5173
- API: http://localhost:4000/v1/health

## Change the brand

Edit `packages/brand/src/brand.config.ts`, then restart `pnpm dev` or run `pnpm build`. It sets the store name, logo, colours, fonts, home page words, contact and social links, language and feature switches for the website, the app and the admin panel. A wrong value stops the build and names the field.

To change the logo, replace `packages/brand/assets/logo-original.png` (a one-colour logo, symbol above the name, on a plain background) and run:

```bash
pnpm --filter @trendly/brand logo
```

It makes the header logo, the stacked logo and the square app icon from it.

## Environments

| `APP_ENV` | Settings file | Neon branch | Used for |
| --- | --- | --- | --- |
| `local` (default) | `.env.local` | `local` | Your machine: `pnpm dev`, `pnpm db:*` |
| `dev` | `.env.dev` | `develop` | Shared dev site; from your machine only `pnpm db:deploy:dev` and `pnpm db:seed:dev` |
| `prod` | none: Render settings | `production` | Live shop. `.env.prod.example` only lists the variables |

Only the `*.example` templates are committed. Deployed apps read their settings from Render and Vercel, never from a file. `prisma migrate dev` runs only on local, and the seed never runs on prod.

To run your local API against dev data: `APP_ENV=dev pnpm dev:api`.

## Before you push

```bash
pnpm typecheck && pnpm test && pnpm build
```

## Rules

- Never commit `.env` or any key. `VITE_` and `EXPO_PUBLIC_` values are visible to everyone.
- Work on a branch from `develop` and open a pull request into `develop`; `main` is production and takes pull requests from `develop`.
- Never write the store name, a colour or brand wording in an app; read it from `@trendly/brand` and `@trendly/theme`.
- Prices are whole paise. The API decides every price and total.
- Admin changes to data wait until staff login is in place.

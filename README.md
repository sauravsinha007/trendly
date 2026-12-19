# Trendly

Online jewellery store: customer website (later iOS and Android), admin panel and API.

| Folder | What it is |
| --- | --- |
| `apps/store` | Customer website: React Native with Expo Router |
| `apps/admin` | Admin panel: React with Vite (products, photos, stock, categories, coupons and staff) |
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
# create .env.local in this folder: see "Settings" below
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
| `prod` | `.env.prod`, names only | `production` | Live shop. The values live in Render, never in this file |

None of these files is committed, so keep a safe copy of your own. Deployed apps read their settings from Render and Vercel, never from a file. `prisma migrate dev` runs only on local, and the seed never runs on prod.

To run your local API against dev data: `APP_ENV=dev pnpm dev:api`.

### Settings

| Name | What to put |
| --- | --- |
| `APP_ENV` | `local`, `dev` or `prod` |
| `DATABASE_URL` | Neon > the branch > Connect, with connection pooling on |
| `DIRECT_DATABASE_URL` | The same with pooling off; used only for migrations |
| `AUTH_SECRET` | At least 32 random characters, different in each environment: `openssl rand -base64 48`. Changing it signs everyone out |
| `REGISTER_KEY` | Another 32 or more random characters. Its holder can register admins and staff, so guard it like a password. Not needed for an API running as `local` on your own computer. Anywhere else, empty turns registering off |
| `RESEND_API_KEY` | Resend > API keys. On `local`, leave empty to see login codes in the terminal |
| `EMAIL_FROM` | The address emails come from, on a domain verified in Resend |
| `R2_ENDPOINT` | Cloudflare R2's S3 API address, without the bucket name |
| `R2_BUCKET` | `trendly-photos-dev` for `local` and `dev`; production needs its own |
| `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | R2 > Manage API tokens, "Object Read & Write" for that bucket only |
| `PHOTO_BASE_URL` | The bucket's public address |
| `PORT` | `4000` |
| `CORS_ORIGINS` | Websites allowed to call the API, separated by commas. Local: `http://localhost:8081,http://localhost:5173` |

Uploads stay off until all five photo settings are filled in. Deployed websites also need `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_SITE_URL` (store) and `VITE_API_URL` (admin), set in Vercel; on your machine the API address defaults to `http://localhost:4000/v1`.

## Register admins and staff

There is no screen for this. Open the `bruno` folder in [Bruno](https://www.usebruno.com) (Open Collection), choose the **TrendlyLocal** environment and fill in its secret values. Then run **Register admin** or **Register staff**, and sign in to the admin panel with that email and password. This needs no key while the API runs as `local` on the same computer. For any other API, add the header `X-Register-Key` with that environment's `REGISTER_KEY`.

## Before you push

```bash
pnpm typecheck && pnpm test && pnpm build
```

## Rules

- Never commit `.env` or any key. `VITE_` and `EXPO_PUBLIC_` values are visible to everyone.
- Work on a branch from `develop` and open a pull request into `develop`; `main` is production and takes pull requests from `develop`.
- Never write the store name, a colour or brand wording in an app; read it from `@trendly/brand` and `@trendly/theme`.
- Prices are whole paise. The API decides every price and total.

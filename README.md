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
| `packages/theme` | Brand colours, sizes and spacing |

## First-time setup

You need Node.js 22.12 or newer, pnpm 10 and a Neon project in Singapore.

```bash
corepack enable
pnpm install
cp .env.example .env              # then paste in your two Neon connection strings
pnpm db:migrate --name init       # creates the tables and the first migration file
pnpm db:seed                      # adds 4 categories and 13 products
pnpm dev                          # starts everything
```

Commit the new folder in `packages/database/prisma/migrations`.

- Store: http://localhost:8081
- Admin: http://localhost:5173
- API: http://localhost:4000/v1/health

## Before you push

```bash
pnpm typecheck && pnpm test && pnpm build
```

## Rules

- Never commit `.env` or any key. `VITE_` and `EXPO_PUBLIC_` values are visible to everyone.
- Work on a branch and open a pull request into `main`.
- Prices are whole paise. The API decides every price and total.
- Admin changes to data wait until staff login is in place.

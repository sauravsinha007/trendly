import { defineConfig } from 'prisma/config';
import { loadAppEnv } from './src/app-env.ts';

const appEnv = loadAppEnv();

// `migrate dev` and `migrate reset` can wipe data, so they run only on local.
// Shared environments take committed migrations with `migrate deploy`.
const [command, subcommand] = process.argv.slice(2).filter((arg) => !arg.startsWith('-'));
if (appEnv !== 'local' && command === 'migrate' && (subcommand === 'dev' || subcommand === 'reset')) {
  throw new Error(`prisma migrate ${subcommand} runs only on local. For ${appEnv} use pnpm db:deploy:${appEnv}.`);
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Migrations need Neon's direct connection. Generating the client needs none.
  datasource: { url: process.env.DIRECT_DATABASE_URL ?? process.env.DATABASE_URL ?? '' },
});

import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadEnvFile } from 'node:process';

/**
 * Which environment this process works on. Set APP_ENV to choose; the default is local.
 *   local  your machine, Neon branch "local"
 *   dev    the shared dev environment, Neon branch "develop"
 *   prod   live shop data, Neon branch "production"
 */
export const appEnvs = ['local', 'dev', 'prod'] as const;
export type AppEnv = (typeof appEnvs)[number];

/**
 * Reads APP_ENV and loads .env.<APP_ENV> from the repository root, if that file
 * exists. Values already set in the environment win, so hosting settings on
 * Render and Vercel are never overridden by a file.
 */
export function loadAppEnv(): AppEnv {
  const appEnv = process.env.APP_ENV ?? 'local';
  if (!(appEnvs as readonly string[]).includes(appEnv)) {
    throw new Error(`APP_ENV is "${appEnv}". It must be one of: ${appEnvs.join(', ')}.`);
  }
  const file = new URL(`../../../.env.${appEnv}`, import.meta.url);
  if (existsSync(file)) loadEnvFile(fileURLToPath(file));
  return appEnv as AppEnv;
}

/** A message for a missing setting that names the file to fill in. */
export function missingSetting(name: string, appEnv: AppEnv): string {
  return appEnv === 'prod'
    ? `${name} is missing. Production settings live in Render, not in a file.`
    : `${name} is missing. Copy .env.${appEnv}.example to .env.${appEnv} and fill it in.`;
}

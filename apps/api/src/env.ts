import { appEnvs, loadAppEnv, missingSetting } from '@trendly/database';
import { z } from 'zod';

const envSchema = z.object({
  APP_ENV: z.enum(appEnvs).default('local'),
  DATABASE_URL: z.string().min(1),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:8081,http://localhost:5173')
    .transform((value) => value.split(',').map((origin) => origin.trim()).filter(Boolean)),
});
export type Env = z.infer<typeof envSchema>;

/** Reads settings once at start-up and stops with a clear message if one is wrong. */
export function loadEnv(): Env {
  const appEnv = loadAppEnv();
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    const problems = result.error.issues.map((issue) =>
      issue.path[0] === 'DATABASE_URL' && process.env.DATABASE_URL === undefined
        ? missingSetting('DATABASE_URL', appEnv)
        : `${issue.path.join('.')}: ${issue.message}`,
    );
    throw new Error(`Settings problem:\n${problems.join('\n')}`);
  }
  return result.data;
}

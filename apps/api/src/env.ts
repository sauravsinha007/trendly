import { appEnvs, loadAppEnv, missingSetting } from '@trendly/database';
import { z } from 'zod';

// An empty line in an env file means "not set".
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema.optional());

const envSchema = z.object({
  APP_ENV: z.enum(appEnvs).default('local'),
  DATABASE_URL: z.string().min(1),
  /** Protects sessions and emailed codes. Different in each environment. */
  AUTH_SECRET: z.string().min(32, 'Use at least 32 random characters'),
  /** Lets its holder register admins and staff through the API. Not needed on local from the same computer; elsewhere, without it, registering is off. */
  REGISTER_KEY: optional(z.string().min(32, 'Use at least 32 random characters')),
  /** Email through Resend. On local, codes show in the terminal until both are set. */
  RESEND_API_KEY: optional(z.string()),
  EMAIL_FROM: optional(z.email()),
  /** Cloudflare R2, where product photos are kept (A4). Uploads stay off until all five are set. */
  R2_ENDPOINT: optional(z.url({ protocol: /^https?$/ })),
  R2_BUCKET: optional(z.string()),
  R2_ACCESS_KEY_ID: optional(z.string()),
  R2_SECRET_ACCESS_KEY: optional(z.string()),
  PHOTO_BASE_URL: optional(z.url({ protocol: /^https?$/ })),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:8081,http://localhost:5173')
    .transform((value) => value.split(',').map((origin) => origin.trim()).filter(Boolean)),
});
export type Env = z.infer<typeof envSchema>;

const photoSettings = ['R2_ENDPOINT', 'R2_BUCKET', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'PHOTO_BASE_URL'] as const;
/** The R2 settings still to fill in before photo uploads work. */
export const missingPhotoSettings = (env: Partial<Env>) => photoSettings.filter((name) => env[name] === undefined);

/** Reads settings once at start-up and stops with a clear message if one is wrong. */
export function loadEnv(): Env {
  const appEnv = loadAppEnv();
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    const problems = result.error.issues.map((issue) =>
      issue.path.length === 1 && !process.env[String(issue.path[0])]
        ? missingSetting(String(issue.path[0]), appEnv)
        : `${issue.path.join('.')}: ${issue.message}`,
    );
    throw new Error(`Settings problem:\n${problems.join('\n')}`);
  }
  return result.data;
}

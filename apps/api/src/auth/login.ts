import { Logger } from '@nestjs/common';
import { brand } from '@trendly/brand';
import { maxPassword, minPassword } from '@trendly/shared';
import { betterAuth, type BetterAuthOptions } from 'better-auth';
import { emailOTP } from 'better-auth/plugins/email-otp';
import type { Mailer } from '../email.js';
import type { Env } from '../env.js';

const codeMinutes = 10;

/**
 * The login library (Better Auth), keeping everything in our own tables. Only
 * LoginController calls it: its built-in web routes, which include signing up and
 * changing accounts, are never connected.
 */
export function createLogin(
  database: BetterAuthOptions['database'],
  env: Pick<Env, 'APP_ENV' | 'AUTH_SECRET'>,
  mailer: Pick<Mailer, 'send'>,
) {
  const log = new Logger('Login');
  return betterAuth({
    database,
    secret: env.AUTH_SECRET,
    // Only used to build links, and we send none.
    baseURL: 'http://localhost',
    emailAndPassword: {
      enabled: true,
      // People are added by an admin. Customers will get accounts through C16.
      disableSignUp: true,
      requireEmailVerification: true,
      minPasswordLength: minPassword,
      maxPasswordLength: maxPassword,
      revokeSessionsOnPasswordReset: true,
    },
    session: { expiresIn: 7 * 24 * 60 * 60, updateAge: 24 * 60 * 60 },
    plugins: [
      emailOTP({
        disableSignUp: true,
        expiresIn: codeMinutes * 60,
        allowedAttempts: 5,
        storeOTP: 'encrypted',
        sendVerificationOTP: ({ email, otp }) =>
          mailer.send({
            to: email,
            subject: `${otp} is your ${brand.name} code`,
            text:
              `Your ${brand.name} code is ${otp}. It works for ${codeMinutes} minutes.\n\n` +
              'If you did not ask for it, ignore this email. Never share the code with anyone.',
          }),
      }),
    ],
    advanced: {
      useSecureCookies: env.APP_ENV !== 'local',
      database: { generateId: 'uuid' },
      // Not waiting for the email keeps the reply equally fast whether or not the address
      // has an account, so nobody can find out who works here.
      backgroundTasks: {
        handler: (task) => void task.catch((error: unknown) => log.error(`Code not sent. ${String(error)}`)),
      },
    },
    logger: { level: 'error' },
    telemetry: { enabled: false },
  });
}
export type Login = ReturnType<typeof createLogin>;

import { z } from 'zod';

/** Email addresses are stored in one form, so one person cannot have two accounts. */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email('Enter a full email address, such as name@example.com'));

export const minPassword = 6;
export const maxPassword = 128;
/** A password being chosen. */
export const passwordSchema = z
  .string()
  .min(minPassword, `Use at least ${minPassword} characters`)
  .max(maxPassword, `Use at most ${maxPassword} characters`);

export const signInSchema = z.strictObject({
  email: emailSchema,
  password: z.string().min(1, 'Enter your password').max(maxPassword),
});
export type SignInInput = z.infer<typeof signInSchema>;

export const passwordCodeSchema = z.strictObject({ email: emailSchema });

/** Sets a first password or replaces a forgotten one, using the code sent by email. */
export const setPasswordSchema = z.strictObject({
  email: emailSchema,
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6 numbers from the email'),
  password: passwordSchema,
});
export type SetPasswordInput = z.infer<typeof setPasswordSchema>;

/** The token for API calls; null when nobody is signed in. */
export const loginSchema = z.object({ token: z.string().nullable() });

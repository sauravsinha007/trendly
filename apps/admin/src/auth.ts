import { createLoginClient } from '@trendly/api-client';

/**
 * Login calls go through this site's own /auth path (vite.config.ts in development, a
 * rewrite on the host when deployed). Same-site cookies keep sign-in working in
 * Safari, which blocks cookies from other sites.
 */
const login = createLoginClient({ baseUrl: `${window.location.origin}/auth` });

// Kept in memory only. After a reload the cookie, which page scripts cannot read, gives it again.
let token: Promise<string | null> | undefined;

/** The token for API calls, or null when nobody is signed in. */
export function getToken(): Promise<string | null> {
  token ??= login.session().catch((error: unknown) => {
    token = undefined;
    throw error;
  });
  return token;
}

export const auth = {
  ...login,
  async signIn(email: string, password: string): Promise<void> {
    token = Promise.resolve(await login.signIn({ email, password }));
  },
};

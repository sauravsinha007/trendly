import { brand } from '@trendly/brand';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin, type ProxyOptions } from 'vite';

/** Fills %BRAND_…% placeholders in index.html from the brand config. */
function brandHtml(): Plugin {
  const escape = (text: string) =>
    text.replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]!);
  const values: Record<string, string> = {
    BRAND_NAME: brand.name,
    BRAND_LANGUAGE: brand.locale.language,
    BRAND_THEME_COLOR: brand.colors.primary,
  };
  return {
    name: 'brand-html',
    // Before Vite's own %ENV% step, so it never sees these placeholders.
    transformIndexHtml: {
      order: 'pre',
      handler: (html) =>
        html.replace(/%(BRAND_[A-Z_]+)%/g, (match, key: string) =>
          key in values ? escape(values[key]!) : match,
        ),
    },
  };
}

/**
 * Sends /auth on this site to the API's login routes while developing. The deployed
 * site needs the same rewrite on its host. See src/auth.ts for why.
 */
function authProxy(): Record<string, ProxyOptions> {
  const api = new URL(process.env.VITE_API_URL ?? 'http://localhost:4000/v1');
  return {
    '/auth': { target: api.origin, changeOrigin: true, rewrite: (path) => api.pathname.replace(/\/+$/, '') + path },
  };
}

export default defineConfig(({ command }) => ({
  plugins: [react(), brandHtml()],
  server: { port: 5173, strictPort: true, ...(command === 'serve' && { proxy: authProxy() }) },
}));

import { brand } from '@trendly/brand';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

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

export default defineConfig({ plugins: [react(), brandHtml()], server: { port: 5173, strictPort: true } });

import { brand } from '@trendly/brand';
import iconUrl from '@trendly/brand/assets/icon.png';
import { cssVariables } from '@trendly/theme';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';

// Colours, spacing and fonts come from the brand config; styles.css only uses var(--…).
for (const [name, value] of Object.entries(cssVariables())) {
  document.documentElement.style.setProperty(name, value);
}
document.documentElement.lang = brand.locale.language;

const favicon = document.createElement('link');
favicon.rel = 'icon';
favicon.href = iconUrl;
document.head.append(favicon);

if (brand.fonts.webStylesheet) {
  const fonts = document.createElement('link');
  fonts.rel = 'stylesheet';
  fonts.href = brand.fonts.webStylesheet;
  document.head.append(fonts);
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

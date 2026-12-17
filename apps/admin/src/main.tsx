import { brand } from '@trendly/brand';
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

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

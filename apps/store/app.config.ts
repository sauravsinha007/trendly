import type { ExpoConfig } from 'expo/config';
// The brand comes from packages/brand/src/brand.config.ts; edit it there, not here.
import { brand } from '@trendly/brand';

const config: ExpoConfig = {
  name: brand.name,
  slug: brand.slug,
  scheme: brand.slug,
  description: brand.description,
  version: '0.1.0',
  orientation: 'portrait',
  userInterfaceStyle: 'light',
  backgroundColor: brand.colors.background,
  primaryColor: brand.colors.primary,
  web: {
    output: 'static',
    bundler: 'metro',
    name: brand.name,
    shortName: brand.name,
    lang: brand.locale.language,
    description: brand.description,
    themeColor: brand.colors.primary,
    backgroundColor: brand.colors.background,
  },
  plugins: ['expo-router'],
  experiments: { typedRoutes: true },
};

export default config;

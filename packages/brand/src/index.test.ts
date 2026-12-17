import { describe, expect, it } from 'vitest';
import { brandConfig } from './brand.config.js';
import { brand, isFeatureOn, parseBrand } from './index.js';

describe('brand config', () => {
  it('is valid as committed', () => {
    expect(brand.name).toBe(brandConfig.name);
  });

  it('names every wrong field', () => {
    const broken = {
      ...brandConfig,
      slug: 'Not A Slug',
      colors: { ...brandConfig.colors, primary: 'navy' },
    };
    expect(() => parseBrand(broken)).toThrow(/brand\.slug[\s\S]*brand\.colors\.primary/);
  });

  it('refuses a logo without a description for screen readers', () => {
    const broken = { ...brandConfig, logo: { ...brandConfig.logo, alt: '' } };
    expect(() => parseBrand(broken)).toThrow(/brand\.logo\.alt/);
  });

  it('reads feature switches', () => {
    expect(isFeatureOn('cashOnDelivery')).toBe(brandConfig.features.cashOnDelivery);
  });
});

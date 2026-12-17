import { brandConfig } from './brand.config.js';
import { brandSchema, type Brand, type BrandFeature } from './schema.js';

export { brandSchema, type Brand, type BrandFeature };
export { logoFiles } from './logo-files.js';

/** Checks a brand config and explains every wrong field at once. */
export function parseBrand(input: unknown): Brand {
  const result = brandSchema.safeParse(input);
  if (!result.success) {
    const problems = result.error.issues.map((issue) => `brand.${issue.path.join('.')}: ${issue.message}`);
    throw new Error(`Brand config problem (packages/brand/src/brand.config.ts):\n${problems.join('\n')}`);
  }
  return result.data;
}

/** The checked brand. Read it from here, never copy its values into an app. */
export const brand: Brand = parseBrand(brandConfig);

export function isFeatureOn(feature: BrandFeature): boolean {
  return brand.features[feature];
}

import { brand } from '@trendly/brand';

/**
 * Colours come from packages/brand/src/brand.config.ts. Use these names, which
 * say what a colour is for, never a hex value or a colour's own name.
 */
export const colors = brand.colors;
export type ColorName = keyof typeof colors;

/** Null means the device's own font. */
export const fonts = brand.fonts;

export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 40, xxl: 64 } as const;

export const fontSize = { sm: 15, md: 16, lg: 18, xl: 30, xxl: 40, hero: 42 } as const;

/** Smallest comfortable size for anything people tap. */
export const touchTarget = 44;

const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/**
 * The theme as CSS custom properties, such as --color-primary and --space-md,
 * for web apps that style with CSS.
 */
export function cssVariables(): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const [name, value] of Object.entries(colors)) vars[`--color-${kebab(name)}`] = value;
  for (const [name, value] of Object.entries(space)) vars[`--space-${name}`] = `${value}px`;
  for (const [name, value] of Object.entries(fontSize)) vars[`--font-size-${name}`] = `${value}px`;
  const system = 'system-ui, sans-serif';
  vars['--font-heading'] = fonts.heading ? `${fonts.heading}, ${system}` : system;
  vars['--font-body'] = fonts.body ? `${fonts.body}, ${system}` : system;
  vars['--touch-target'] = `${touchTarget}px`;
  return vars;
}

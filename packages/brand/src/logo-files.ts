// Written by scripts/make-logo-files.cjs (pnpm --filter @trendly/brand logo). Do not edit by hand.
/** The logo files in packages/brand/assets and their sizes in pixels. */
export const logoFiles = {
  /** Symbol above the name, transparent background. */
  stacked: { file: 'logo.png', width: 526, height: 505 },
  /** Symbol beside the name, transparent background. */
  horizontal: { file: 'logo-horizontal.png', width: 744, height: 195 },
  /** Symbol on the background colour, square. */
  icon: { file: 'icon.png', width: 1024, height: 1024 },
} as const;

import { fonts } from '@trendly/theme';

/** Font styles from the brand config; empty when the brand uses the device font. */
export const headingFont = fonts.heading ? { fontFamily: fonts.heading, fontWeight: '400' as const } : {};
export const bodyFont = fonts.body ? { fontFamily: fonts.body } : {};

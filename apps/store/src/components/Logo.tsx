import { brand, logoFiles } from '@trendly/brand';
import horizontalLogo from '@trendly/brand/assets/logo-horizontal.png';
import stackedLogo from '@trendly/brand/assets/logo.png';
import { colors, fonts, fontSize } from '@trendly/theme';
import { Image, StyleSheet, Text } from 'react-native';

const variants = {
  /** Symbol beside the name: headers and other short spaces. */
  horizontal: { source: horizontalLogo, ...logoFiles.horizontal },
  /** Symbol above the name: footers and large spaces. */
  stacked: { source: stackedLogo, ...logoFiles.stacked },
};

interface LogoProps {
  variant?: keyof typeof variants;
  /** Height in points; the width follows the logo's shape. */
  height?: number;
  /** Colour of the name when the brand config shows it as text instead of an image. */
  color?: string;
}

/** The brand logo from packages/brand/assets, or the name as text if the brand config turns the image off. */
export function Logo({ variant = 'horizontal', height = 32, color = colors.onPrimary }: LogoProps) {
  if (brand.logo.useImage) {
    const file = variants[variant];
    return (
      <Image
        source={file.source}
        alt={brand.logo.alt}
        accessibilityLabel={brand.logo.alt}
        resizeMode="contain"
        style={{ height, width: (height * file.width) / file.height }}
      />
    );
  }
  return (
    <Text accessibilityLabel={brand.logo.alt} style={[styles.wordmark, { color }]}>
      {brand.name}
    </Text>
  );
}

const styles = StyleSheet.create({
  wordmark: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    letterSpacing: 1,
    ...(fonts.heading ? { fontFamily: fonts.heading } : null),
  },
});

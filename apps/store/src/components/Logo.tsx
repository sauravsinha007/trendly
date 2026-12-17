import { brand } from '@trendly/brand';
import { colors, fonts, fontSize } from '@trendly/theme';
import { Image, StyleSheet, Text } from 'react-native';

/** The brand's logo image, or its name as text until a logo is set in the brand config. */
export function Logo({ color = colors.onPrimary, height = 28 }: { color?: string; height?: number }) {
  if (brand.logo.url) {
    return (
      <Image
        source={{ uri: brand.logo.url }}
        alt={brand.logo.alt}
        resizeMode="contain"
        style={{ height, width: height * 4 }}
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

import { brand } from '@trendly/brand';
import { colors, fontSize, space, touchTarget } from '@trendly/theme';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { homeContent } from '@/home-content';
import { bodyFont, headingFont } from '@/type';
import { web } from '@/web';
import { Photo } from '../Photo';

export function Hero({ onShop }: { onShop: () => void }) {
  const { image } = homeContent.hero;
  return (
    <View style={styles.hero}>
      <View style={styles.inner} {...web({ split: '' })}>
        <View style={styles.text}>
          <Text role="heading" aria-level={1} style={styles.title} {...web({ type: 'display' })}>
            {brand.copy.heroTitle}
          </Text>
          {brand.copy.heroText !== '' && <Text style={styles.intro}>{brand.copy.heroText}</Text>}
          <Pressable role="button" onPress={onShop} style={styles.button}>
            <Text style={styles.buttonText}>{brand.copy.heroButton}</Text>
          </Pressable>
        </View>
        <View style={[styles.photo, { aspectRatio: image.width / image.height }]}>
          <Photo url={image.url} srcSet={image.srcSet} sizes="(min-width: 900px) 55vw, 100vw" alt={image.alt} eager />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.primary, paddingHorizontal: space.md, paddingVertical: space.xl },
  inner: { maxWidth: 1280, width: '100%', alignSelf: 'center', gap: space.xl, alignItems: 'center' },
  text: { flex: 1, gap: space.lg, alignSelf: 'stretch', justifyContent: 'center', maxWidth: 560 },
  title: { ...headingFont, color: colors.onPrimary, fontSize: fontSize.hero, lineHeight: 48 },
  intro: { ...bodyFont, color: colors.textOnPrimaryMuted, fontSize: fontSize.lg, lineHeight: 27, maxWidth: 400 },
  button: {
    alignSelf: 'flex-start',
    minHeight: touchTarget + 6,
    paddingHorizontal: space.lg,
    justifyContent: 'center',
    backgroundColor: colors.accent,
  },
  buttonText: { ...bodyFont, color: colors.primary, fontSize: fontSize.md, fontWeight: '600' },
  photo: { flex: 1.15, width: '100%', overflow: 'hidden' },
});

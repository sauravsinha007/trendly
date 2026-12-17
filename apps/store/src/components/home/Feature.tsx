import { formatPaise, type Product } from '@trendly/shared';
import { colors, fontSize, space, touchTarget } from '@trendly/theme';
import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { productHref } from '@/catalogue';
import { homeContent } from '@/home-content';
import { bodyFont, headingFont } from '@/type';
import { web } from '@/web';
import { Photo } from '../Photo';

/** One story, such as wedding season, with the pieces that go with it. */
export function Feature({ products }: { products: Product[] }) {
  const feature = homeContent.feature;
  if (!feature) return null;
  const pieces = feature.productSlugs
    .map((slug) => products.find((product) => product.slug === slug))
    .filter((product): product is Product => product !== undefined);

  return (
    <View style={styles.section} {...web({ split: '' })}>
      <View style={styles.photo}>
        <Photo url={feature.image.url} alt={feature.image.alt} />
      </View>
      <View style={styles.panel}>
        <Text role="heading" aria-level={2} style={styles.title} {...web({ type: 'title' })}>
          {feature.title}
        </Text>
        <Text style={styles.text}>{feature.text}</Text>
        <View>
          {pieces.map((product) => {
            const photo = product.images.find((image) => !image.worn) ?? product.images[0];
            return (
              <View key={product.id} style={styles.piece}>
                <View style={styles.thumb}>{photo && <Photo url={photo.url} alt="" />}</View>
                <View style={styles.pieceText}>
                  <Link href={productHref(product)} style={styles.pieceName}>
                    {product.name}
                  </Link>
                  <Text style={styles.piecePrice}>
                    {product.pricePaise === null ? 'Price coming soon' : formatPaise(product.pricePaise)}
                  </Text>
                </View>
                {/* Opens the product page until the bag (C9) exists. */}
                <Link href={productHref(product)} asChild>
                  <Pressable role="button" aria-label={`Add ${product.name}`} style={styles.add}>
                    <Text style={styles.addText}>Add</Text>
                  </Pressable>
                </Link>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { backgroundColor: colors.feature, marginVertical: space.xl },
  photo: { flex: 1, aspectRatio: 1.03, overflow: 'hidden' },
  panel: { flex: 1, padding: space.lg, paddingVertical: space.xl, justifyContent: 'center', gap: space.lg },
  title: { ...headingFont, color: colors.onPrimary, fontSize: fontSize.xl, maxWidth: 480 },
  text: { ...bodyFont, color: colors.onPrimary, opacity: 0.9, fontSize: fontSize.md, lineHeight: 26, maxWidth: 440 },
  piece: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: colors.textOnPrimaryMuted,
    maxWidth: 560,
  },
  thumb: { width: 70, height: 70, backgroundColor: colors.surface, overflow: 'hidden' },
  pieceText: { flex: 1, gap: 2 },
  pieceName: { ...bodyFont, color: colors.onPrimary, fontSize: fontSize.md, fontWeight: '600' },
  piecePrice: { ...bodyFont, color: colors.onPrimary, fontSize: fontSize.sm },
  add: { minHeight: touchTarget, minWidth: 64, paddingHorizontal: space.md, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.accent },
  addText: { ...bodyFont, color: colors.primary, fontSize: fontSize.sm, fontWeight: '700' },
});

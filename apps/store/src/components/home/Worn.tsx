import { brand } from '@trendly/brand';
import type { Product } from '@trendly/shared';
import { colors, fontSize, space } from '@trendly/theme';
import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { productHref } from '@/catalogue';
import { bodyFont, headingFont } from '@/type';
import { web } from '@/web';
import { Photo, srcSetOf } from '../Photo';

/** Pieces with a photo of them being worn (ProductImage.isWorn). Hidden when there are none. */
export function Worn({ products }: { products: Product[] }) {
  const worn = products
    .map((product) => ({ product, photo: product.images.find((image) => image.worn) }))
    .filter((item) => item.photo !== undefined)
    .slice(0, 5);
  if (worn.length === 0) return null;

  return (
    <View style={styles.section}>
      <Text role="heading" aria-level={2} style={styles.title} {...web({ type: 'title' })}>
        {brand.copy.wornTitle}
      </Text>
      {brand.copy.wornText !== '' && <Text style={styles.text}>{brand.copy.wornText}</Text>}
      <View style={styles.row} {...web({ grid: 'worn' })}>
        {worn.map(({ product, photo }) => (
          <Link key={product.id} href={productHref(product)} asChild>
            <Pressable style={styles.item}>
              <View style={styles.photo}>
                <Photo url={photo!.url} alt={photo!.alt} srcSet={srcSetOf(photo!)} sizes="(min-width: 900px) 256px, 60vw" />
              </View>
              <Text style={styles.name}>{product.name}</Text>
            </Pressable>
          </Link>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { paddingHorizontal: space.md, paddingVertical: space.xl, gap: space.md, maxWidth: 1312, width: '100%', alignSelf: 'center' },
  title: { ...headingFont, color: colors.text, fontSize: fontSize.xl },
  text: { ...bodyFont, color: colors.textMuted, fontSize: fontSize.md, lineHeight: 24, maxWidth: 460, marginBottom: space.sm },
  row: { flexDirection: 'row', gap: space.md },
  item: { flex: 1, gap: space.sm, minWidth: 0 },
  photo: { aspectRatio: 0.75, backgroundColor: colors.surface, overflow: 'hidden' },
  name: { ...bodyFont, color: colors.text, fontSize: fontSize.sm, fontWeight: '600' },
});

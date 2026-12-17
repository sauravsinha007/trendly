import { formatPaise, type Product } from '@trendly/shared';
import { colors, fontSize, space } from '@trendly/theme';
import { Link } from 'expo-router';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { finishNames } from '@/finish';

export function ProductCard({ product }: { product: Product }) {
  const image = product.images[0];
  return (
    <Link href={{ pathname: '/products/[slug]', params: { slug: product.slug } }} asChild>
      <Pressable style={styles.card}>
        <View style={styles.photo}>
          {image ? (
            <Image source={{ uri: image.url }} alt={image.alt} style={styles.image} />
          ) : (
            <Text style={styles.missing}>Photo coming soon</Text>
          )}
        </View>
        <Text style={styles.name}>{product.name}</Text>
        <Text style={styles.finish}>{finishNames[product.finish]}</Text>
        <Text style={styles.price}>
          {product.pricePaise === null ? 'Price coming soon' : formatPaise(product.pricePaise)}
        </Text>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  card: { flexGrow: 1, flexShrink: 1, flexBasis: 156, maxWidth: 300, gap: space.xs },
  photo: {
    aspectRatio: 1,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.sm,
  },
  image: { width: '100%', height: '100%' },
  missing: { color: colors.textMuted, fontSize: fontSize.sm },
  name: { color: colors.text, fontSize: fontSize.md, fontWeight: '600' },
  finish: { color: colors.textMuted, fontSize: fontSize.sm },
  price: { color: colors.text, fontSize: fontSize.md, fontWeight: '600' },
});

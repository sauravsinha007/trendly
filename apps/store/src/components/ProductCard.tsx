import { isFeatureOn } from '@trendly/brand';
import { formatPaise, type Product } from '@trendly/shared';
import { colors, fontSize, space, touchTarget } from '@trendly/theme';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { productHref } from '@/catalogue';
import { finishLine } from '@/finish';
import { bodyFont } from '@/type';
import { Icon } from '@/web';
import { Photo } from './Photo';

export function ProductCard({ product }: { product: Product }) {
  const image = product.images.find((photo) => !photo.worn) ?? product.images[0];
  // Not saved anywhere yet: the wishlist (C8) is still to be built.
  const [saved, setSaved] = useState(false);

  return (
    <View style={styles.card}>
      <Link href={productHref(product)} asChild>
        <Pressable aria-label={product.name} style={styles.photo}>
          {image ? <Photo url={image.url} alt={image.alt} /> : <Text style={styles.missing}>Photo coming soon</Text>}
        </Pressable>
      </Link>
      {isFeatureOn('wishlist') && (
        <Pressable
          role="button"
          aria-pressed={saved}
          aria-label={`Save ${product.name}`}
          onPress={() => setSaved(!saved)}
          style={styles.heart}
        >
          <View style={styles.heartCircle}>
            <Icon name="heart" color={colors.text} size={18} filled={saved} />
          </View>
        </Pressable>
      )}
      <Link href={productHref(product)} style={styles.name}>
        {product.name}
      </Link>
      <Text style={styles.finish}>{finishLine(product)}</Text>
      <Text style={styles.price}>
        {product.pricePaise === null ? 'Price coming soon' : formatPaise(product.pricePaise)}
      </Text>
      {/* The bag (C9) is not built yet, so this opens the product page to choose a size. */}
      <Link href={productHref(product)} asChild>
        <Pressable role="button" style={styles.add}>
          <Text style={styles.addText}>Add to bag</Text>
        </Pressable>
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.xs, minWidth: 0 },
  photo: {
    aspectRatio: 1,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: space.sm,
  },
  missing: { ...bodyFont, color: colors.textMuted, fontSize: fontSize.sm },
  heart: { position: 'absolute', top: 0, right: 0, width: touchTarget + 8, height: touchTarget + 8, alignItems: 'center', justifyContent: 'center' },
  heartCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { ...bodyFont, color: colors.text, fontSize: fontSize.md, fontWeight: '600' },
  finish: { ...bodyFont, color: colors.textMuted, fontSize: fontSize.sm },
  price: { ...bodyFont, color: colors.text, fontSize: fontSize.md, fontWeight: '600', marginTop: space.xs },
  add: {
    marginTop: space.sm,
    minHeight: touchTarget,
    borderWidth: 1,
    borderColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addText: { ...bodyFont, color: colors.text, fontSize: fontSize.sm, fontWeight: '600' },
});

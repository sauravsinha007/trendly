import { brand } from '@trendly/brand';
import type { Category } from '@trendly/shared';
import { colors, fontSize, space, touchTarget } from '@trendly/theme';
import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { categoryHref } from '@/catalogue';
import { homeContent } from '@/home-content';
import { bodyFont, headingFont } from '@/type';
import { Icon, web } from '@/web';
import { Photo } from '../Photo';

function Tile({ category, size }: { category: Category; size: 'tall' | 'wide' | 'small' }) {
  const photo = homeContent.categoryPhotos[category.slug];
  return (
    <Link href={categoryHref(category)} asChild>
      <Pressable aria-label={category.name} style={StyleSheet.flatten([styles.tile, size === 'small' && styles.small])}>
        <View style={[styles.photo, photoSize[size]]}>{photo && <Photo url={photo.url} alt="" />}</View>
        <View style={styles.label}>
          <Text style={styles.name}>{category.name}</Text>
          <Icon name="arrow" color={colors.text} size={18} />
        </View>
      </Pressable>
    </Link>
  );
}

/** First category large on the left; the second wide on the right; the rest side by side under it. */
export function CategoryTiles({ categories }: { categories: Category[] }) {
  if (categories.length === 0) return null;
  const [first, second, ...rest] = categories;
  return (
    <View style={styles.section}>
      <Text role="heading" aria-level={2} style={styles.title} {...web({ type: 'title' })}>
        {brand.copy.categoriesTitle}
      </Text>
      <View style={styles.grid} {...web({ split: '' })}>
        {first && (
          <View style={styles.left}>
            <Tile category={first} size="tall" />
          </View>
        )}
        <View style={styles.right}>
          {second && <Tile category={second} size="wide" />}
          {rest.length > 0 && (
            <View style={styles.row}>
              {rest.map((category) => (
                <Tile key={category.slug} category={category} size="small" />
              ))}
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { paddingHorizontal: space.md, paddingVertical: space.xl, gap: space.lg, maxWidth: 1312, width: '100%', alignSelf: 'center' },
  title: { ...headingFont, color: colors.text, fontSize: fontSize.xl },
  grid: { gap: space.md },
  left: { flex: 0.74 },
  right: { flex: 1, gap: space.md },
  row: { flexDirection: 'row', gap: space.md },
  tile: { backgroundColor: colors.surface, flexGrow: 1 },
  small: { flex: 1 },
  photo: { overflow: 'hidden', backgroundColor: colors.border },
  label: {
    minHeight: touchTarget + 8,
    paddingHorizontal: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  name: { ...bodyFont, color: colors.text, fontSize: fontSize.md, fontWeight: '600' },
});

const photoSize = StyleSheet.create({
  tall: { aspectRatio: 1, flexGrow: 1 },
  wide: { aspectRatio: 2.9 },
  small: { aspectRatio: 1.68 },
});

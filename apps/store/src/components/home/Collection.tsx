import { brand } from '@trendly/brand';
import type { Category, Product } from '@trendly/shared';
import { colors, fontSize, space, touchTarget } from '@trendly/theme';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { bodyFont, headingFont } from '@/type';
import { web } from '@/web';
import { ProductCard } from '../ProductCard';

const firstLook = 8;

interface CollectionProps {
  products: Product[];
  categories: Category[];
  /** Category slug from the address, such as ?category=sets. Undefined shows all. */
  category: string | undefined;
}

/** Product grid with category filters. Shows eight pieces until "Show all" is pressed. */
export function Collection({ products, categories, category }: CollectionProps) {
  const router = useRouter();
  const [showAll, setShowAll] = useState(false);
  // The whole catalogue is small, so filtering happens here; a large one would ask the API (C3).
  const shown = category ? products.filter((product) => product.category.slug === category) : products;
  const visible = showAll ? shown : shown.slice(0, firstLook);

  const filters = [{ slug: undefined, name: 'All' }, ...categories];

  return (
    <View style={styles.section}>
      <View style={styles.top}>
        <Text role="heading" aria-level={2} style={styles.title} {...web({ type: 'title' })}>
          {brand.copy.collectionTitle}
        </Text>
        <View role="radiogroup" aria-label="Show" style={styles.filters}>
          {filters.map((filter) => {
            const selected = filter.slug === category;
            return (
              <Pressable
                key={filter.slug ?? 'all'}
                role="radio"
                aria-checked={selected}
                onPress={() => {
                  setShowAll(false);
                  router.setParams({ category: filter.slug });
                }}
                style={[styles.filter, selected && styles.filterOn]}
              >
                <Text style={[styles.filterText, selected && styles.filterTextOn]}>{filter.name}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {shown.length === 0 ? (
        <Text style={styles.note}>Nothing here yet. New pieces are on the way.</Text>
      ) : (
        <View style={styles.grid} {...web({ grid: 'products' })}>
          {visible.map((product) => (
            <View key={product.id} style={styles.cell}>
              <ProductCard product={product} />
            </View>
          ))}
        </View>
      )}

      {!showAll && shown.length > firstLook && (
        <Pressable role="button" onPress={() => setShowAll(true)} style={styles.more}>
          <Text style={styles.moreText}>Show all {shown.length} pieces</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { paddingHorizontal: space.md, paddingVertical: space.xl, gap: space.lg, maxWidth: 1312, width: '100%', alignSelf: 'center' },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  title: { ...headingFont, color: colors.text, fontSize: fontSize.xl },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, flexShrink: 1, maxWidth: '100%' },
  filter: {
    minHeight: touchTarget,
    paddingHorizontal: space.md,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.text,
  },
  filterOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  filterText: { ...bodyFont, color: colors.text, fontSize: fontSize.sm, fontWeight: '600' },
  filterTextOn: { color: colors.onPrimary },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  cell: { flexBasis: 156, flexGrow: 1, minWidth: 0 },
  note: { ...bodyFont, color: colors.textMuted, fontSize: fontSize.md },
  more: {
    alignSelf: 'center',
    minHeight: touchTarget + 6,
    paddingHorizontal: space.lg,
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  moreText: { ...bodyFont, color: colors.onPrimary, fontSize: fontSize.md, fontWeight: '600' },
});

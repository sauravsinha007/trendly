import { brand } from '@trendly/brand';
import type { Product } from '@trendly/shared';
import { colors, fonts, fontSize, space, touchTarget } from '@trendly/theme';
import { Stack } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api } from '@/api';
import { Footer } from '@/components/Footer';
import { ProductCard } from '@/components/ProductCard';

type State =
  | { kind: 'loading' }
  | { kind: 'failed' }
  | { kind: 'ready'; products: Product[] };

export default function Home() {
  const [state, setState] = useState<State>({ kind: 'loading' });

  const load = useCallback(async () => {
    setState({ kind: 'loading' });
    try {
      const { items } = await api.listProducts();
      setState({ kind: 'ready', products: items });
    } catch {
      setState({ kind: 'failed' });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <ScrollView>
      <Stack.Screen options={{ title: brand.name }} />
      <View style={styles.hero}>
        <Text role="heading" aria-level={1} style={styles.headline}>
          {brand.copy.heroTitle}
        </Text>
        {brand.copy.heroText !== '' && <Text style={styles.intro}>{brand.copy.heroText}</Text>}
      </View>
      <View style={styles.section}>
        <Text role="heading" aria-level={2} style={styles.title}>
          {brand.copy.collectionTitle}
        </Text>
        {state.kind === 'loading' && <Text style={styles.note}>Loading the collection…</Text>}
        {state.kind === 'failed' && (
          <View role="alert" style={styles.failed}>
            <Text style={styles.note}>The collection could not be loaded.</Text>
            <Pressable role="button" onPress={load} style={styles.retry}>
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </View>
        )}
        {state.kind === 'ready' && (
          <View style={styles.grid}>
            {state.products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </View>
        )}
      </View>
      <Footer />
    </ScrollView>
  );
}

const heading = fonts.heading ? { fontFamily: fonts.heading } : {};

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.primary, padding: space.lg, paddingVertical: space.xxl, gap: space.md },
  headline: { color: colors.onPrimary, fontSize: fontSize.hero, lineHeight: 48, maxWidth: 560, ...heading },
  intro: { color: colors.textOnPrimaryMuted, fontSize: fontSize.lg, lineHeight: 27, maxWidth: 480 },
  section: { padding: space.md, paddingVertical: space.xl, gap: space.lg },
  title: { color: colors.text, fontSize: fontSize.xl, ...heading },
  note: { color: colors.textMuted, fontSize: fontSize.md },
  failed: { gap: space.md, alignItems: 'flex-start' },
  retry: {
    minHeight: touchTarget,
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    backgroundColor: colors.primary,
  },
  retryText: { color: colors.onPrimary, fontSize: fontSize.md, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
});

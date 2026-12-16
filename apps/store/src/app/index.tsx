import type { Product } from '@trendly/shared';
import { colors, fontSize, space, touchTarget } from '@trendly/theme';
import { Stack } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api } from '@/api';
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
      <Stack.Screen options={{ title: 'Trendly' }} />
      <View style={styles.hero}>
        <Text role="heading" aria-level={1} style={styles.headline}>
          Everyday gold, without the gold price
        </Text>
        <Text style={styles.intro}>
          Fashion necklaces, bangles, earrings and matching sets, for college, work and everything after.
        </Text>
      </View>
      <View style={styles.section}>
        <Text role="heading" aria-level={2} style={styles.title}>
          The collection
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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.navy, padding: space.lg, paddingVertical: space.xxl, gap: space.md },
  headline: { color: colors.white, fontSize: fontSize.hero, lineHeight: 48, maxWidth: 560 },
  intro: { color: colors.textOnNavy, fontSize: fontSize.lg, lineHeight: 27, maxWidth: 480 },
  section: { padding: space.md, paddingVertical: space.xl, gap: space.lg },
  title: { color: colors.navy, fontSize: fontSize.xl },
  note: { color: colors.textMuted, fontSize: fontSize.md },
  failed: { gap: space.md, alignItems: 'flex-start' },
  retry: {
    minHeight: touchTarget,
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    backgroundColor: colors.navy,
  },
  retryText: { color: colors.white, fontSize: fontSize.md, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
});

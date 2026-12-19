import { brand } from '@trendly/brand';
import type { CategoryTile, Product } from '@trendly/shared';
import { colors, fontSize, space, touchTarget } from '@trendly/theme';
import { Stack, useLoaderData, useLocalSearchParams } from 'expo-router';
import { type ComponentRef, useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, type ScrollViewInstance, StyleSheet, Text, View } from 'react-native';
import { api } from '@/api';
import { useCategories } from '@/catalogue';
import { Footer } from '@/components/Footer';
import { BeforeYouOrder } from '@/components/home/BeforeYouOrder';
import { CategoryTiles } from '@/components/home/CategoryTiles';
import { Collection } from '@/components/home/Collection';
import { Feature } from '@/components/home/Feature';
import { Hero } from '@/components/home/Hero';
import { Worn } from '@/components/home/Worn';
import { homeContent } from '@/home-content';
import { bodyFont } from '@/type';

interface HomeData {
  products: Product[];
  categories: CategoryTile[];
}

export function generateMetadata() {
  const siteUrl = process.env.EXPO_PUBLIC_SITE_URL?.replace(/\/+$/, '');
  return {
    title: `${brand.name}: ${brand.tagline}`,
    description: brand.description,
    alternates: siteUrl ? { canonical: `${siteUrl}/` } : undefined,
    openGraph: {
      type: 'website',
      title: brand.name,
      description: brand.description,
      siteName: brand.name,
      locale: brand.locale.language.replace('-', '_'),
      url: siteUrl && `${siteUrl}/`,
      images: siteUrl ? [{ url: `${siteUrl}${homeContent.hero.image.url}`, alt: homeContent.hero.image.alt }] : undefined,
    },
  };
}

// Build time: the home page HTML already holds the products, so it shows them before JavaScript loads.
// Without the API (CI) it returns null and the page loads them in the browser instead.
export async function loader(): Promise<HomeData | null> {
  try {
    const [list, categories] = await Promise.all([api.listProducts({ pageSize: 60 }), api.listCategories()]);
    return { products: list.items, categories };
  } catch {
    return null;
  }
}

type State = { kind: 'loading' } | { kind: 'failed' } | { kind: 'ready'; products: Product[] };

export default function Home() {
  const built = useLoaderData<typeof loader>();
  const { category } = useLocalSearchParams<{ category?: string }>();
  const categories = useCategories(built?.categories);
  const [state, setState] = useState<State>(built ? { kind: 'ready', products: built.products } : { kind: 'loading' });

  const load = useCallback(async () => {
    setState({ kind: 'loading' });
    try {
      const { items } = await api.listProducts({ pageSize: 60 });
      setState({ kind: 'ready', products: items });
    } catch {
      setState({ kind: 'failed' });
    }
  }, []);

  useEffect(() => {
    if (!built) {
      void load();
      return;
    }
    // The page was built earlier, so fetch today's prices and stock. If that fails, keep what it has.
    let live = true;
    api
      .listProducts({ pageSize: 60 })
      .then(({ items }) => live && setState({ kind: 'ready', products: items }))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [built, load]);

  // Jump to the collection from the hero button, and when a category is picked from a menu.
  const scroller = useRef<ScrollViewInstance>(null);
  const collection = useRef<ComponentRef<typeof View>>(null);
  const collectionY = useRef(0);
  const toCollection = useCallback(() => {
    // On the web onLayout does not fire again when photos above push the collection down, so ask the browser.
    if (Platform.OS === 'web') {
      (collection.current as unknown as HTMLElement | null)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      scroller.current?.scrollTo({ y: collectionY.current, animated: true });
    }
  }, []);
  const firstCategory = useRef(category);
  useEffect(() => {
    if (category !== firstCategory.current) toCollection();
    firstCategory.current = undefined;
  }, [category, toCollection]);

  const products = state.kind === 'ready' ? state.products : [];

  return (
    <ScrollView ref={scroller}>
      <Stack.Screen options={{ title: brand.name }} />
      <Hero onShop={toCollection} />
      <CategoryTiles categories={categories} />
      <View ref={collection} onLayout={(event) => (collectionY.current = event.nativeEvent.layout.y)}>
        {state.kind === 'ready' ? (
          <Collection products={products} categories={categories} category={category} />
        ) : (
          <View style={styles.status}>
            {state.kind === 'loading' && <Text style={styles.note}>Loading the collection…</Text>}
            {state.kind === 'failed' && (
              <View role="alert" style={styles.failed}>
                <Text style={styles.note}>The collection could not be loaded.</Text>
                <Pressable role="button" onPress={load} style={styles.retry}>
                  <Text style={styles.retryText}>Try again</Text>
                </Pressable>
              </View>
            )}
          </View>
        )}
      </View>
      <Feature products={products} />
      <Worn products={products} />
      <BeforeYouOrder />
      <Footer />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  status: { padding: space.md, paddingVertical: space.xl, maxWidth: 1312, width: '100%', alignSelf: 'center' },
  note: { ...bodyFont, color: colors.textMuted, fontSize: fontSize.md },
  failed: { gap: space.md, alignItems: 'flex-start' },
  retry: { minHeight: touchTarget, justifyContent: 'center', paddingHorizontal: space.lg, backgroundColor: colors.primary },
  retryText: { ...bodyFont, color: colors.onPrimary, fontSize: fontSize.md, fontWeight: '600' },
});

import { brand } from '@trendly/brand';
import { ApiError } from '@trendly/api-client';
import { formatPaise, isOutOfStock, type Product, type ProductVariant } from '@trendly/shared';
import { colors, fonts, fontSize, space, touchTarget } from '@trendly/theme';
import { Link, Stack, useLoaderData } from 'expo-router';
import Head from 'expo-router/head';
import { createElement, useEffect, useMemo, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api } from '@/api';
import { Footer } from '@/components/Footer';
import { Photo, srcSetOf } from '@/components/Photo';
import { finishNames } from '@/finish';

type Params = Record<string, string | string[]>;
const slugOf = (params: Params) => String(params.slug);

/** Address of the website, such as https://trendly.in. Needed for canonical and share links. */
const siteUrl = process.env.EXPO_PUBLIC_SITE_URL?.replace(/\/+$/, '');

// Build time: one page per product, rendered to HTML so search engines read it without JavaScript.
// Needs the API running. Without it (CI) the build warns and makes no product pages.
export async function generateStaticParams(): Promise<{ slug: string }[]> {
  try {
    const { items } = await api.listProducts({ pageSize: 60 });
    return items.map((product) => ({ slug: product.slug }));
  } catch (error) {
    console.warn(`Product pages skipped: the API could not be reached (${String(error)})`);
    return [];
  }
}

export async function loader(_request: unknown, params: Params): Promise<Product | null> {
  return api.getProduct(slugOf(params)).catch(() => null);
}

export async function generateMetadata(_request: unknown, params: Params) {
  const product = await api.getProduct(slugOf(params)).catch(() => null);
  if (!product) return { title: `Not found | ${brand.name}` };
  const description = describe(product);
  const image = product.images[0];
  const url = siteUrl && `${siteUrl}/products/${product.slug}`;
  return {
    title: `${product.name} | ${brand.name}`,
    description,
    alternates: url ? { canonical: url } : undefined,
    openGraph: {
      type: 'product',
      title: product.name,
      description,
      siteName: brand.name,
      locale: brand.locale.language.replace('-', '_'),
      url,
      images: image ? [{ url: image.url, alt: image.alt }] : undefined,
    },
  };
}

/** One sentence for search results and link previews. */
function describe(product: Product): string {
  const parts = [finishNames[product.finish].toLowerCase(), product.stone && `${product.stone.toLowerCase()} stones`];
  const price = product.pricePaise === null ? '' : ` ${formatPaise(product.pricePaise)}.`;
  return (
    product.description ??
    `${product.name} in ${parts.filter(Boolean).join(' with ')}, from ${brand.name}.${price} Delivered across India.`
  );
}

/** Product data Google reads for rich results (price, stock), as JSON-LD. */
function structuredData(product: Product) {
  const offers = product.variants
    .filter((variant) => variant.pricePaise !== null)
    .map((variant) => ({
      '@type': 'Offer',
      price: (variant.pricePaise! / 100).toFixed(2),
      priceCurrency: 'INR',
      availability: `https://schema.org/${variant.available ? 'InStock' : 'OutOfStock'}`,
      ...(siteUrl && { url: `${siteUrl}/products/${product.slug}` }),
    }));
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: describe(product),
    brand: { '@type': 'Brand', name: brand.name },
    category: product.category.name,
    ...(product.material && { material: product.material }),
    ...(product.images.length > 0 && { image: product.images.map((image) => image.url) }),
    ...(offers.length > 0 && { offers }),
  };
}

/**
 * On the web a plain <img> is written into the HTML, so the browser starts the
 * download before any JavaScript runs (the photo is the largest thing on the page).
 * React Native's Image only appears after JavaScript loads.
 */
function ProductPhoto({ image }: { image: Product['images'][number] }) {
  const { url, alt } = image;
  if (Platform.OS === 'web') {
    return createElement('img', {
      src: url,
      srcSet: srcSetOf(image),
      sizes: '(min-width: 640px) 560px, 100vw',
      alt,
      width: 1500,
      height: 1500,
      fetchPriority: 'high',
      decoding: 'async',
      style: { width: '100%', height: '100%', objectFit: 'cover', display: 'block' },
    });
  }
  return <Image source={{ uri: url }} alt={alt} style={styles.image} resizeMode="cover" />;
}

function findVariant(product: Product, chosen: Record<string, string>): ProductVariant | undefined {
  return product.variants.find((variant) =>
    product.options.every((option) => variant.options[option.name] === chosen[option.name]),
  );
}

/** The product as built into the page, then replaced with today's price and stock once the API answers. */
function useFreshProduct(built: Product | null): Product | null {
  const [fresh, setFresh] = useState<{ slug: string; product: Product | null } | null>(null);
  const slug = built?.slug;
  useEffect(() => {
    if (!slug) return;
    let live = true;
    api
      .getProduct(slug)
      .then((product) => live && setFresh({ slug, product }))
      .catch((error: unknown) => {
        // Taken off sale since the build. Any other failure keeps the built page.
        if (live && error instanceof ApiError && error.status === 404) setFresh({ slug, product: null });
      });
    return () => {
      live = false;
    };
  }, [slug]);
  return fresh && fresh.slug === slug ? fresh.product : built;
}

export default function ProductPage() {
  const product = useFreshProduct(useLoaderData<typeof loader>());
  // Start on the first variant that can be bought, else the first one.
  const start = product && (product.variants.find((v) => v.available) ?? product.variants[0]);
  const [chosen, setChosen] = useState<Record<string, string>>(start?.options ?? {});
  const [picked, setPicked] = useState<string | null>(null);
  const variant = useMemo(() => (product ? findVariant(product, chosen) : undefined), [product, chosen]);

  if (!product) {
    return (
      <View style={styles.section}>
        <Stack.Screen options={{ title: 'Not found' }} />
        <Text role="heading" aria-level={1} style={styles.name}>
          This piece could not be found
        </Text>
        <Link href="/" style={styles.link}>
          Back to the collection
        </Link>
      </View>
    );
  }

  // The photo they tapped, else one showing their choice (the Red one), else the first.
  const image =
    product.images.find((photo) => photo.url === picked) ??
    product.images.find((photo) => photo.option !== null && chosen[photo.option] === photo.value) ??
    product.images[0];
  const price = variant?.pricePaise ?? null;
  const mrp = variant?.mrpPaise ?? null;
  const saving = price !== null && mrp !== null && mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;
  const stockText = !variant
    ? 'This combination is not made'
    : variant.available
      ? 'In stock'
      : isOutOfStock(variant)
        ? 'Out of stock'
        : 'Not on sale yet';

  return (
    <ScrollView>
      <Stack.Screen options={{ title: product.name }} />
      {/* After JavaScript loads, keep the product title; otherwise the layout's brand-only title wins. */}
      <Head>
        <title>{`${product.name} | ${brand.name}`}</title>
      </Head>
      {Platform.OS === 'web' &&
        createElement('script', {
          type: 'application/ld+json',
          dangerouslySetInnerHTML: { __html: JSON.stringify(structuredData(product)).replace(/</g, '\\u003c') },
        })}
      <View style={styles.page}>
        <View style={styles.gallery}>
          <View style={styles.photo}>
            {image ? <ProductPhoto image={image} /> : <Text style={styles.muted}>Photo coming soon</Text>}
          </View>
          {product.images.length > 1 && (
            <View role="group" aria-label="Photos" style={styles.thumbs}>
              {product.images.map((photo, index) => (
                <Pressable
                  key={photo.url}
                  role="button"
                  aria-label={`Photo ${index + 1}: ${photo.alt}`}
                  aria-pressed={photo === image}
                  onPress={() => setPicked(photo.url)}
                  style={[styles.thumb, photo === image && styles.thumbOn]}
                >
                  <Photo url={photo.sizes[0]?.url ?? photo.url} alt="" />
                </Pressable>
              ))}
            </View>
          )}
        </View>

        <View style={styles.details}>
          <Link href="/" style={styles.link}>
            {product.category.name}
          </Link>
          <Text role="heading" aria-level={1} style={styles.name}>
            {product.name}
          </Text>

          <View style={styles.priceRow}>
            {price === null ? (
              <Text style={styles.price}>Price coming soon</Text>
            ) : (
              <>
                <Text style={styles.price}>{formatPaise(price)}</Text>
                {saving > 0 && (
                  <>
                    <Text style={styles.mrp} accessibilityLabel={`MRP ${formatPaise(mrp!)}`}>
                      {formatPaise(mrp!)}
                    </Text>
                    <Text style={styles.saving}>{saving}% off</Text>
                  </>
                )}
              </>
            )}
          </View>

          <Text style={styles.muted}>
            {[finishNames[product.finish], product.stone && `${product.stone} stones`].filter(Boolean).join(' · ')}
          </Text>

          {product.options.map((option) => (
            <View key={option.name} style={styles.option} role="radiogroup" aria-label={option.name}>
              <Text style={styles.label}>
                {option.name}: <Text style={styles.value}>{chosen[option.name]}</Text>
              </Text>
              <View style={styles.choices}>
                {option.values.map((value) => {
                  const selected = chosen[option.name] === value;
                  const exists = product.variants.some((v) => v.options[option.name] === value);
                  // With the other choices as they are, such as Colour Red, is this size sold out?
                  const match = findVariant(product, { ...chosen, [option.name]: value });
                  const soldOut = match !== undefined && isOutOfStock(match);
                  return (
                    <Pressable
                      key={value}
                      role="radio"
                      aria-checked={selected}
                      aria-label={soldOut ? `${value}, out of stock` : value}
                      disabled={!exists}
                      onPress={() => {
                        setPicked(null);
                        setChosen({ ...chosen, [option.name]: value });
                      }}
                      style={[styles.choice, selected && styles.choiceSelected, !exists && styles.choiceMissing]}
                    >
                      <Text style={[
                          styles.choiceText,
                          soldOut && styles.choiceTextSoldOut,
                          selected && styles.choiceTextSelected,
                        ]}>{value}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))}

          <Text style={[styles.stock, variant?.available ? styles.inStock : styles.soldOut]}>{stockText}</Text>

          {product.description && <Text style={styles.body}>{product.description}</Text>}
          {product.material && (
            <Text style={styles.body}>
              <Text style={styles.label}>Material: </Text>
              {product.material}
            </Text>
          )}
          {product.care && (
            <Text style={styles.body}>
              <Text style={styles.label}>Care: </Text>
              {product.care}
            </Text>
          )}
        </View>
      </View>
      <Footer />
    </ScrollView>
  );
}

const heading = fonts.heading ? { fontFamily: fonts.heading } : {};

const styles = StyleSheet.create({
  page: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg, padding: space.md, paddingVertical: space.lg },
  gallery: { flexGrow: 1, flexBasis: 320, maxWidth: 560, gap: space.sm },
  thumbs: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  thumb: { width: 72, height: 72, backgroundColor: colors.surface, overflow: 'hidden', borderWidth: 2, borderColor: colors.background },
  thumbOn: { borderColor: colors.primary },
  photo: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: { width: '100%', height: '100%' },
  details: { flexGrow: 1, flexBasis: 300, maxWidth: 520, gap: space.md },
  section: { padding: space.lg, gap: space.md },
  link: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
    textDecorationLine: 'underline',
    minHeight: touchTarget,
    paddingVertical: space.sm,
  },
  name: { color: colors.text, fontSize: fontSize.xl, lineHeight: 36, ...heading },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm, flexWrap: 'wrap' },
  price: { color: colors.text, fontSize: fontSize.lg, fontWeight: '700' },
  mrp: { color: colors.textMuted, fontSize: fontSize.md, textDecorationLine: 'line-through' },
  saving: { color: colors.feature, fontSize: fontSize.md, fontWeight: '600' },
  muted: { color: colors.textMuted, fontSize: fontSize.md },
  option: { gap: space.sm },
  label: { color: colors.text, fontSize: fontSize.md, fontWeight: '600' },
  value: { fontWeight: '400' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  choice: {
    minHeight: touchTarget,
    minWidth: touchTarget,
    paddingHorizontal: space.md,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  choiceSelected: { borderColor: colors.primary, backgroundColor: colors.primary },
  choiceMissing: { opacity: 0.4 },
  choiceText: { color: colors.text, fontSize: fontSize.md },
  choiceTextSoldOut: { color: colors.textMuted, textDecorationLine: 'line-through' },
  choiceTextSelected: { color: colors.onPrimary },
  stock: { fontSize: fontSize.md, fontWeight: '600' },
  inStock: { color: colors.feature },
  soldOut: { color: colors.textMuted },
  body: { color: colors.text, fontSize: fontSize.md, lineHeight: 24 },
});

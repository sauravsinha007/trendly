import { brand } from '@trendly/brand';
import { colors } from '@trendly/theme';
import { Stack } from 'expo-router';
import Head from 'expo-router/head';
import { StatusBar } from 'expo-status-bar';
import { Logo } from '@/components/Logo';

export default function RootLayout() {
  return (
    <>
      {/* Web only: search and link-preview details from the brand config. */}
      <Head>
        <title>{brand.name}</title>
        <meta name="description" content={brand.description} />
        <meta name="theme-color" content={colors.primary} />
        <meta property="og:site_name" content={brand.name} />
        {brand.logo.url ? <link rel="icon" href={brand.logo.url} /> : null}
      </Head>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          title: brand.name,
          headerTitle: () => <Logo />,
          headerStyle: { backgroundColor: colors.primary },
          headerTintColor: colors.onPrimary,
          contentStyle: { backgroundColor: colors.background },
        }}
      />
    </>
  );
}

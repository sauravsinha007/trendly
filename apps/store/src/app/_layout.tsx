import { brand } from '@trendly/brand';
import { colors } from '@trendly/theme';
import { Stack } from 'expo-router';
import Head from 'expo-router/head';
import { StatusBar } from 'expo-status-bar';
import { SiteHeader } from '@/components/SiteHeader';
import { WebStyles } from '@/web';

export default function RootLayout() {
  return (
    <>
      {/* Web only: search and link-preview details from the brand config. */}
      <Head>
        <title>{brand.name}</title>
        <meta name="description" content={brand.description} />
        <meta name="theme-color" content={colors.primary} />
        <meta property="og:site_name" content={brand.name} />
      </Head>
      <WebStyles />
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          title: brand.name,
          header: () => <SiteHeader />,
          contentStyle: { backgroundColor: colors.background },
        }}
      />
    </>
  );
}

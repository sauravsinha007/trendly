import { colors, fontSize, space, touchTarget } from '@trendly/theme';
import { type Href, Link } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { categoryHref, notBuiltYet, useCategories } from '@/catalogue';
import { bodyFont } from '@/type';
import { Icon, type IconName, web } from '@/web';
import { Logo } from './Logo';

// Search (C4), account and bag (C9) pages are still to be built; until then these open the not-found page.
const tools: { icon: IconName; label: string; href: Href }[] = [
  { icon: 'search', label: 'Search', href: notBuiltYet('/search') },
  { icon: 'account', label: 'Your account', href: notBuiltYet('/account') },
];

/** Site header: logo, category links and the search, account and bag buttons. */
export function SiteHeader() {
  const categories = useCategories();
  const bagCount = 0; // The bag (C9) is not built yet.

  const links = categories.map((category) => (
    <Link key={category.slug} href={categoryHref(category)} style={styles.navLink}>
      {category.name}
    </Link>
  ));

  return (
    <View role="banner" style={styles.header}>
      <View style={styles.row}>
        <Link href="/" aria-label="Home" style={styles.home}>
          <Logo height={34} />
        </Link>
        <View role="navigation" aria-label="Categories" style={styles.nav} {...web({ show: 'wide' })}>
          {links}
        </View>
        <View style={styles.tools}>
          {tools.map((tool) => (
            <Link key={tool.label} href={tool.href} asChild>
              <Pressable aria-label={tool.label} style={styles.tool}>
                <Icon name={tool.icon} color={colors.onPrimary} />
              </Pressable>
            </Link>
          ))}
          <Link href={notBuiltYet('/bag')} asChild>
            <Pressable aria-label={`Bag, ${bagCount} items`} style={StyleSheet.flatten([styles.tool, styles.bag])}>
              <Icon name="bag" color={colors.onPrimary} />
              <Text style={styles.count}>{bagCount}</Text>
            </Pressable>
          </Link>
        </View>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.navRow}
        {...web({ show: 'narrow' })}
      >
        {links}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { backgroundColor: colors.primary, paddingHorizontal: space.md },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 72, gap: space.md, maxWidth: 1280, width: '100%', alignSelf: 'center' },
  home: { minHeight: touchTarget, justifyContent: 'center' },
  nav: { flex: 1, flexDirection: 'row', justifyContent: 'center', gap: space.lg },
  navRow: { gap: space.lg, paddingBottom: space.sm },
  navLink: {
    ...bodyFont,
    color: colors.onPrimary,
    fontSize: fontSize.md,
    fontWeight: '600',
    minHeight: touchTarget,
    lineHeight: touchTarget,
  },
  tools: { flexDirection: 'row', alignItems: 'center', marginLeft: 'auto' },
  tool: { minWidth: touchTarget, minHeight: touchTarget, alignItems: 'center', justifyContent: 'center' },
  bag: { flexDirection: 'row', gap: 4 },
  count: { ...bodyFont, color: colors.onPrimary, fontSize: fontSize.sm, fontWeight: '700' },
});

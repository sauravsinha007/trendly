import { brand, isFeatureOn } from '@trendly/brand';
import { colors, fontSize, space, touchTarget } from '@trendly/theme';
import { type Href, Link } from 'expo-router';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { categoryHref, notBuiltYet, useCategories } from '@/catalogue';
import { bodyFont } from '@/type';
import { Logo } from './Logo';

// Order tracking and policy pages are still to be built; until then they open the not-found page.
const helpLinks: { label: string; href: Href }[] = [
  { label: 'Track an order', href: notBuiltYet('/track') },
  { label: 'Shipping', href: notBuiltYet('/shipping') },
  { label: 'Returns and refunds', href: notBuiltYet('/returns') },
  { label: 'Privacy', href: notBuiltYet('/privacy') },
  { label: 'Terms', href: notBuiltYet('/terms') },
];

/** Contact and social links come from the brand config; a link that is not set is left out. */
export function Footer() {
  const categories = useCategories();
  const { contact, social } = brand;
  const contacts: { label: string; url: string }[] = [];
  if (contact.whatsapp && isFeatureOn('whatsappChat')) {
    contacts.push({ label: `WhatsApp ${contact.whatsapp}`, url: `https://wa.me/${contact.whatsapp.slice(1)}` });
  }
  if (contact.email) contacts.push({ label: contact.email, url: `mailto:${contact.email}` });
  if (social.instagram) contacts.push({ label: 'Instagram', url: social.instagram });
  if (social.facebook) contacts.push({ label: 'Facebook', url: social.facebook });
  if (social.amazonStore) contacts.push({ label: `${brand.name} on Amazon`, url: social.amazonStore });

  return (
    <View role="contentinfo" style={styles.footer}>
      <View style={styles.inner}>
        <View style={styles.about}>
          <Logo height={44} />
          {brand.copy.footerText !== '' && <Text style={styles.muted}>{brand.copy.footerText}</Text>}
        </View>
        {categories.length > 0 && (
          <View role="navigation" aria-label="Shop" style={styles.column}>
            {categories.map((category) => (
              <Link key={category.slug} href={categoryHref(category)} style={styles.link}>
                {category.name}
              </Link>
            ))}
          </View>
        )}
        <View role="navigation" aria-label="Help" style={styles.column}>
          {helpLinks.map((link) => (
            <Link key={link.label} href={link.href} style={styles.link}>
              {link.label}
            </Link>
          ))}
        </View>
        {contacts.length > 0 && (
          <View style={styles.column}>
            <Text role="heading" aria-level={2} style={styles.heading}>
              Need help?
            </Text>
            {contacts.map((item) => (
              <Pressable key={item.url} role="link" onPress={() => void Linking.openURL(item.url)} style={styles.contact}>
                <Text style={styles.muted}>{item.label}</Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>
      <Text style={[styles.muted, styles.small]}>
        © {new Date().getFullYear()} {brand.name}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: { backgroundColor: colors.primary, paddingHorizontal: space.md, paddingVertical: space.xl, gap: space.xl },
  inner: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.lg, columnGap: space.xl, maxWidth: 1280, width: '100%', alignSelf: 'center' },
  about: { flexBasis: 300, flexGrow: 2, gap: space.md },
  column: { flexBasis: 160, flexGrow: 1 },
  heading: { ...bodyFont, color: colors.onPrimary, fontSize: fontSize.md, fontWeight: '700', minHeight: touchTarget, lineHeight: touchTarget },
  link: { ...bodyFont, color: colors.onPrimary, fontSize: fontSize.md, minHeight: touchTarget, lineHeight: touchTarget },
  contact: { minHeight: touchTarget, justifyContent: 'center' },
  muted: { ...bodyFont, color: colors.textOnPrimaryMuted, fontSize: fontSize.md, lineHeight: 24, maxWidth: 340 },
  small: { fontSize: fontSize.sm, maxWidth: 1280, width: '100%', alignSelf: 'center' },
});

import { brand, isFeatureOn } from '@trendly/brand';
import { colors, fontSize, space, touchTarget } from '@trendly/theme';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Logo } from './Logo';

/** Contact and social links come from the brand config; a link that is not set is left out. */
export function Footer() {
  const links: { label: string; url: string }[] = [];
  const { contact, social } = brand;
  if (contact.whatsapp && isFeatureOn('whatsappChat')) {
    links.push({ label: 'WhatsApp us', url: `https://wa.me/${contact.whatsapp.slice(1)}` });
  }
  if (contact.email) links.push({ label: contact.email, url: `mailto:${contact.email}` });
  if (social.instagram) links.push({ label: 'Instagram', url: social.instagram });
  if (social.facebook) links.push({ label: 'Facebook', url: social.facebook });
  if (social.amazonStore) links.push({ label: `${brand.name} on Amazon`, url: social.amazonStore });

  return (
    <View role="contentinfo" style={styles.footer}>
      <Logo variant="stacked" height={88} />
      <Text style={styles.tagline}>{brand.tagline}</Text>
      {links.length > 0 && (
        <View style={styles.links}>
          {links.map((link) => (
            <Pressable
              key={link.url}
              role="link"
              onPress={() => void Linking.openURL(link.url)}
              style={styles.link}
            >
              <Text style={styles.linkText}>{link.label}</Text>
            </Pressable>
          ))}
        </View>
      )}
      <Text style={styles.small}>
        © {new Date().getFullYear()} {brand.name}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: { backgroundColor: colors.primary, padding: space.lg, paddingVertical: space.xl, gap: space.md },
  tagline: { color: colors.textOnPrimaryMuted, fontSize: fontSize.md },
  links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg },
  link: { minHeight: touchTarget, justifyContent: 'center' },
  linkText: { color: colors.onPrimary, fontSize: fontSize.md, textDecorationLine: 'underline' },
  small: { color: colors.textOnPrimaryMuted, fontSize: fontSize.sm },
});

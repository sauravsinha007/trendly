import { brand } from '@trendly/brand';
import { colors, fontSize, space } from '@trendly/theme';
import { StyleSheet, Text, View } from 'react-native';
import { homeContent } from '@/home-content';
import { bodyFont, headingFont } from '@/type';
import { web } from '@/web';

export function BeforeYouOrder() {
  return (
    <View style={styles.band}>
      <View style={styles.inner} {...web({ split: '' })}>
        <Text role="heading" aria-level={2} style={styles.title} {...web({ type: 'title' })}>
          {brand.copy.beforeYouOrderTitle}
        </Text>
        <View style={styles.notes} {...web({ grid: 'notes' })}>
          {homeContent.notes.map((note) => (
            <View key={note.title} style={styles.note}>
              <Text role="heading" aria-level={3} style={styles.noteTitle}>
                {note.title}
              </Text>
              <Text style={styles.noteText}>{note.text}</Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  band: { backgroundColor: colors.surface, paddingHorizontal: space.md, paddingVertical: space.xxl, marginTop: space.xl },
  inner: { maxWidth: 1280, width: '100%', alignSelf: 'center', gap: space.lg },
  title: { ...headingFont, flex: 1, color: colors.text, fontSize: fontSize.xl },
  notes: { flex: 1.6, gap: space.lg },
  note: { gap: space.xs },
  noteTitle: { ...bodyFont, color: colors.text, fontSize: fontSize.md, fontWeight: '600' },
  noteText: { ...bodyFont, color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 22 },
});

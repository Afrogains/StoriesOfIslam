import { AlertTriangle, BookOpen, X } from 'lucide-react-native';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { APP_DISCLAIMER } from '../data/disclaimer';
import { alpha, radius, shadow } from '../theme/tokens';
import { Body, BodyStrong, Caption, Overline, Row, Small, Title, useTheme } from './ui';

export type DisclaimerModalProps = {
  visible: boolean;
  onClose: () => void;
};

/** App-wide Disclaimer & Attribution modal clearly stating non-ownership and crediting Qalam Institute & scholarly sources. */
export default function DisclaimerModal({ visible, onClose }: DisclaimerModalProps) {
  const { colors, isDark } = useTheme();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close disclaimer" />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.paper,
              borderColor: colors.border,
            },
            shadow('lg', isDark),
          ]}
        >
          <Row justify="space-between" align="center" style={styles.head}>
            <Row gap={8} align="center" style={styles.flex}>
              <View style={[styles.iconBadge, { backgroundColor: alpha(colors.gold, isDark ? 0.2 : 0.14) }]}>
                <AlertTriangle size={16} color={colors.gold} />
              </View>
              <View style={styles.flex}>
                <Overline color={colors.gold}>{APP_DISCLAIMER.eyebrow}</Overline>
                <Title style={styles.title}>{APP_DISCLAIMER.title}</Title>
              </View>
            </Row>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Close disclaimer"
              style={[styles.closeBtn, { backgroundColor: colors.cardAlt }]}
            >
              <X size={16} color={colors.ink} />
            </Pressable>
          </Row>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
            <View
              style={[
                styles.leadBox,
                {
                  backgroundColor: isDark ? alpha(colors.gold, 0.14) : colors.goldSoft,
                  borderColor: alpha(colors.gold, 0.45),
                },
              ]}
            >
              <BodyStrong color={colors.ink} style={styles.leadText}>
                {APP_DISCLAIMER.lead}
              </BodyStrong>
            </View>

            {APP_DISCLAIMER.paragraphs.map((paragraph, index) => (
              <Body key={index} color={colors.inkMuted} style={styles.paragraph}>
                {paragraph}
              </Body>
            ))}

            <View style={[styles.sourcesCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Row gap={6} align="center" style={styles.sourcesHead}>
                <BookOpen size={14} color={colors.emerald} />
                <Overline color={colors.emerald}>Referenced Sources</Overline>
              </Row>
              {APP_DISCLAIMER.sources.map((source) => (
                <View key={source.name} style={styles.sourceItem}>
                  <BodyStrong style={styles.sourceName}>{source.name}</BodyStrong>
                  <Small color={colors.inkMuted}>{source.detail}</Small>
                </View>
              ))}
            </View>
          </ScrollView>

          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.doneBtn,
              { backgroundColor: colors.emerald, opacity: pressed ? 0.88 : 1 },
            ]}
          >
            <Caption color="#FFFFFF" style={styles.doneLabel}>
              Close
            </Caption>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.58)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  sheet: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '86%',
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 18,
    gap: 14,
  },
  head: { gap: 10 },
  flex: { flex: 1, minWidth: 0 },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 19, lineHeight: 24 },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { gap: 12, paddingBottom: 4 },
  leadBox: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: 12,
  },
  leadText: { fontSize: 14, lineHeight: 21 },
  paragraph: { fontSize: 13.5, lineHeight: 21 },
  sourcesCard: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: 12,
    gap: 10,
    marginTop: 4,
  },
  sourcesHead: { marginBottom: 2 },
  sourceItem: { gap: 2 },
  sourceName: { fontSize: 13.5, lineHeight: 19 },
  doneBtn: {
    borderRadius: radius.lg,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneLabel: { fontSize: 14, fontWeight: '800' },
});

import { BookOpen, ChevronDown, ChevronUp, Highlighter, Search, Share2, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';
import {
  NAWAWI_COLLECTION,
  NAWAWI_FORTY,
  gradeLabel,
  type NawawiHadith,
} from '../data/nawawiForty';
import { useHighlights } from '../hooks/useHighlights';
import { openNawawiPdf } from '../services/nawawiPdf';
import { formatHadithShare } from '../services/share';
import { BODY_FONT_FAMILY, alpha, radius, shadow } from '../theme/tokens';
import { useShareSheet } from './ShareSheet';
import {
  ArabicInline,
  Body,
  BodyStrong,
  Caption,
  Overline,
  Row,
  Small,
  Title,
  useTheme,
} from './ui';

export type HadithCollectionModalProps = {
  visible: boolean;
  onClose: () => void;
};

/** Full browser for An-Nawawi's Forty Hadith (42 narrations) launched from Explore. */
export default function HadithCollectionModal({ visible, onClose }: HadithCollectionModalProps) {
  const { colors, isDark } = useTheme();
  const { openShare } = useShareSheet();
  const { addHighlight } = useHighlights();
  const [query, setQuery] = useState('');
  const [expandedNum, setExpandedNum] = useState<number | null>(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [...NAWAWI_FORTY];
    return NAWAWI_FORTY.filter(
      (item) =>
        String(item.n) === q ||
        item.subject.toLowerCase().includes(q) ||
        item.narrator.toLowerCase().includes(q) ||
        item.textEn.toLowerCase().includes(q) ||
        item.source.toLowerCase().includes(q) ||
        item.textAr.includes(query.trim()),
    );
  }, [query]);

  const saveHadith = (hadith: NawawiHadith) => {
    addHighlight({
      text: `${hadith.textEn}\n\n${hadith.textAr}`,
      kind: 'hadith',
      sourceLabel: `${NAWAWI_COLLECTION.title} · Hadith ${hadith.n} · ${hadith.subject}`,
      storyTitle: `Hadith ${hadith.n}`,
    });
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.screen, { backgroundColor: colors.paper }]}>
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <Row justify="space-between" align="center">
            <View style={styles.flex}>
              <Overline color={colors.emerald}>{NAWAWI_COLLECTION.titleAr}</Overline>
              <Title style={styles.title}>{NAWAWI_COLLECTION.title}</Title>
              <Caption color={colors.inkMuted}>
                {NAWAWI_COLLECTION.compiler} · {NAWAWI_FORTY.length} hadiths
              </Caption>
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Close hadith collection"
              style={[styles.closeBtn, { backgroundColor: colors.cardAlt }]}
            >
              <X size={18} color={colors.ink} />
            </Pressable>
          </Row>

          <View style={[styles.searchBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Search size={16} color={colors.inkSubtle} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search hadith by number, topic, or narrator…"
              placeholderTextColor={colors.inkSubtle}
              style={[styles.searchInput, { color: colors.ink }]}
              accessibilityLabel="Search Forty Hadith"
            />
            {query ? (
              <Pressable onPress={() => setQuery('')} hitSlop={8} accessibilityLabel="Clear search">
                <X size={14} color={colors.inkMuted} />
              </Pressable>
            ) : null}
          </View>
        </View>

        <FlatList
          data={filtered}
          keyExtractor={(item) => String(item.n)}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => {
            const open = expandedNum === item.n;
            return (
              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: colors.card,
                    borderColor: open ? alpha(colors.emerald, 0.45) : colors.border,
                  },
                  shadow('sm', isDark),
                ]}
              >
                <Pressable
                  onPress={() => setExpandedNum((curr) => (curr === item.n ? null : item.n))}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: open }}
                  style={styles.cardHead}
                >
                  <View style={[styles.numPill, { backgroundColor: alpha(colors.emerald, isDark ? 0.22 : 0.12) }]}>
                    <Caption color={colors.emerald} style={styles.numText}>
                      {item.n}
                    </Caption>
                  </View>
                  <View style={styles.flex}>
                    <BodyStrong numberOfLines={open ? undefined : 1}>{item.subject}</BodyStrong>
                    <Caption color={colors.inkMuted} numberOfLines={1}>
                      {item.narrator} · {gradeLabel(item.grade)}
                    </Caption>
                  </View>
                  {open ? (
                    <ChevronUp size={16} color={colors.inkMuted} />
                  ) : (
                    <ChevronDown size={16} color={colors.inkMuted} />
                  )}
                </Pressable>

                {open ? (
                  <View style={styles.cardBody}>
                    <ArabicInline color={colors.ink} style={styles.arabic} align="right">
                      {item.textAr}
                    </ArabicInline>
                    <Body color={colors.ink} style={styles.english}>
                      {item.textEn}
                    </Body>
                    <Caption color={colors.inkSubtle}>{item.source}</Caption>
                    <Row gap={8} style={styles.actions}>
                      <Pressable
                        onPress={() => openShare(formatHadithShare(item))}
                        accessibilityRole="button"
                        style={[styles.actionBtn, { borderColor: colors.border, backgroundColor: colors.cardAlt }]}
                      >
                        <Share2 size={13} color={colors.ink} />
                        <Caption color={colors.ink}>Share</Caption>
                      </Pressable>
                      <Pressable
                        onPress={() => saveHadith(item)}
                        accessibilityRole="button"
                        style={[styles.actionBtn, { borderColor: colors.border, backgroundColor: colors.cardAlt }]}
                      >
                        <Highlighter size={13} color={colors.gold} />
                        <Caption color={colors.gold}>Save highlight</Caption>
                      </Pressable>
                      <Pressable
                        onPress={() => void openNawawiPdf(item.pdfPage)}
                        accessibilityRole="button"
                        style={[styles.actionBtn, { borderColor: colors.border, backgroundColor: colors.cardAlt }]}
                      >
                        <BookOpen size={13} color={colors.emerald} />
                        <Caption color={colors.emerald}>Source PDF</Caption>
                      </Pressable>
                    </Row>
                  </View>
                ) : (
                  <Small color={colors.inkMuted} numberOfLines={2} style={styles.preview}>
                    {item.textEn}
                  </Small>
                )}
              </View>
            );
          }}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1, minWidth: 0 },
  header: {
    paddingHorizontal: 18,
    paddingTop: 52,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  title: { fontSize: 22, lineHeight: 28 },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingHorizontal: 12,
    minHeight: 44,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    fontFamily: BODY_FONT_FAMILY,
    fontSize: 14,
    paddingVertical: 8,
    ...(({ outlineStyle: 'none' } as unknown) as object),
  },
  list: { padding: 16, gap: 10, paddingBottom: 40 },
  card: {
    borderWidth: 1,
    borderRadius: radius.xl,
    padding: 14,
    gap: 8,
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  numPill: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numText: { fontWeight: '800' },
  preview: { lineHeight: 19 },
  cardBody: { gap: 10, paddingTop: 4 },
  arabic: { fontSize: 18, lineHeight: 32 },
  english: { fontSize: 14, lineHeight: 22 },
  actions: { flexWrap: 'wrap', marginTop: 2 },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
});

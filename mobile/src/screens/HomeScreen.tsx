import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { useNavigation } from '@react-navigation/native';
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  ClipboardCheck,
  FolderOpen,
  Headphones,
  Search,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import CollapsiblePanel from '../components/CollapsiblePanel';
import FeaturedHadithCard from '../components/FeaturedHadithCard';
import ModeToggle from '../components/ModeToggle';
import {
  ArabicInline,
  Pill,
  Row,
  Small,
  useTheme,
} from '../components/ui';
import { useCatalog } from '../data/CatalogProvider';
import { SECTION_ORDER } from '../data/catalogBrowse';
import { sectionsMeta } from '../data/catalogMeta';
import { useLibrary } from '../hooks/useLibrary';
import { useMobileLayout } from '../hooks/useMobileLayout';
import { useQuizResults } from '../hooks/useQuizResults';
import { requestExplore } from '../navigation/exploreIntent';
import type { RootTabParamList } from '../navigation/types';
import {
  BODY_FONT_FAMILY,
  DISPLAY_FONT_FAMILY,
  alpha,
  brandGradients,
  radius,
  shadow,
} from '../theme/tokens';
import type { SectionSlug } from '../types/catalog';

type HomeTabs = BottomTabNavigationProp<RootTabParamList, 'Home'>;

const sectionIcons: Record<SectionSlug, LucideIcon> = {
  'qisas-al-anbiya': BookOpen,
  'qisas-al-quran': BookMarked,
  'seerah-shamail': Sparkles,
  sahabah: Users,
};

/**
 * Home — cream catalog layout: brand header, section pills, search,
 * daily featured hadith, and the Progress section underneath.
 */
export default function HomeScreen() {
  const { colors, isDark } = useTheme();
  const { padX, pillEndPad, screenContent } = useMobileLayout();
  const navigation = useNavigation<HomeTabs>();
  const scrollRef = useRef<ScrollView>(null);
  const { stories } = useCatalog();
  const { savedCount } = useLibrary();
  const { summary: quizSummary } = useQuizResults();

  const [sectionFilter, setSectionFilter] = useState<SectionSlug | 'all'>('all');
  const [query, setQuery] = useState('');

  const resetToLanding = useCallback(() => {
    setSectionFilter('all');
    setQuery('');
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  }, []);

  useEffect(() => {
    return navigation.addListener('tabPress', resetToLanding);
  }, [navigation, resetToLanding]);

  const emerald = brandGradients.emerald[isDark ? 'dark' : 'light'];

  const goExplore = (section: SectionSlug | 'all' = 'all', search = '') => {
    requestExplore({ section, query: search });
    navigation.navigate('Explore');
  };

  const submitSearch = () => {
    goExplore(sectionFilter, query.trim());
  };

  const metrics = [
    {
      key: 'stories',
      label: 'Stories',
      value: String(stories.length),
      icon: BookOpen,
      tint: colors.emerald,
    },
    {
      key: 'audio',
      label: 'Listen',
      value: 'Soon',
      icon: Headphones,
      tint: colors.azure,
    },
    {
      key: 'saved',
      label: 'Saved',
      value: String(savedCount),
      icon: FolderOpen,
      tint: colors.gold,
    },
    {
      key: 'checks',
      label: 'Chapter checks',
      value: String(quizSummary.chapters),
      icon: ClipboardCheck,
      tint: '#EA580C',
    },
  ] as const;

  return (
    <View style={[styles.screen, { backgroundColor: colors.paper }]}>
      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={[styles.content, screenContent]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Row justify="space-between" align="center" style={styles.header}>
          <Pressable
            onPress={resetToLanding}
            accessibilityRole="button"
            accessibilityLabel="Return to Home landing"
            style={styles.brandBlock}
          >
            <Text style={[styles.brand, { color: colors.ink }]} numberOfLines={1}>
              Stories of Islam
            </Text>
            <ArabicInline color={colors.emerald} style={styles.greetingAr} align="left">
              السلام عليكم ورحمة الله
            </ArabicInline>
          </Pressable>
          <ModeToggle />
        </Row>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginHorizontal: -padX }}
          contentContainerStyle={[
            styles.pills,
            { paddingLeft: padX, paddingRight: padX + pillEndPad },
          ]}
        >
          <Pill
            label="All"
            selected={sectionFilter === 'all'}
            onPress={() => setSectionFilter('all')}
            gradient={emerald}
            bold
          />
          {SECTION_ORDER.map((slug) => {
            const Icon = sectionIcons[slug];
            return (
              <Pill
                key={slug}
                label={sectionsMeta[slug].shortTitle}
                selected={sectionFilter === slug}
                onPress={() => setSectionFilter(slug)}
                icon={Icon}
                gradient={emerald}
                bold
              />
            );
          })}
        </ScrollView>

        <View
          style={[
            styles.searchBar,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
            },
            shadow('sm', isDark),
          ]}
        >
          <Search size={18} color={colors.inkSubtle} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={submitSearch}
            placeholder="Search stories or figures…"
            placeholderTextColor={colors.inkSubtle}
            returnKeyType="search"
            style={[styles.searchInput, { color: colors.ink }]}
            accessibilityLabel="Search stories"
          />
          <Pressable
            onPress={submitSearch}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Search in Explore"
            style={[styles.searchGo, { backgroundColor: colors.emerald }]}
          >
            <ArrowRight size={16} color="#FFFFFF" />
          </Pressable>
        </View>

        <FeaturedHadithCard />

        <CollapsiblePanel
          storageKey="progress"
          title="Your progress"
          summary={`${savedCount} saved · ${quizSummary.chapters} chapter ${quizSummary.chapters === 1 ? 'check' : 'checks'}${quizSummary.chapters ? ` · ${Math.round(quizSummary.accuracy * 100)}% correct` : ''}`}
          icon={TrendingUp}
          tint={colors.gold}
          defaultOpen
        >
          <View style={styles.metricsGrid}>
            {metrics.map((metric) => {
              const Icon = metric.icon;
              return (
                <View
                  key={metric.key}
                  style={[
                    styles.metricCard,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.border,
                    },
                    shadow('sm', isDark),
                  ]}
                >
                  <View
                    style={[
                      styles.metricIcon,
                      { backgroundColor: alpha(metric.tint, isDark ? 0.2 : 0.12) },
                    ]}
                  >
                    <Icon size={16} color={metric.tint} strokeWidth={2.25} />
                  </View>
                  <View style={styles.metricCopy}>
                    <Text style={[styles.metricValue, { color: colors.ink }]} numberOfLines={1}>
                      {metric.value}
                    </Text>
                    <Small color={colors.inkMuted} numberOfLines={1}>
                      {metric.label}
                    </Small>
                  </View>
                </View>
              );
            })}
          </View>
        </CollapsiblePanel>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { flex: 1 },
  content: { gap: 0 },
  header: { marginBottom: 14 },
  brandBlock: { flex: 1, minWidth: 0, paddingRight: 8 },
  brand: {
    fontFamily: DISPLAY_FONT_FAMILY,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  greetingAr: { marginTop: 2, fontSize: 14, lineHeight: 26 },
  pills: { gap: 8, paddingBottom: 14 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: radius.xl,
    paddingLeft: 14,
    paddingRight: 6,
    minHeight: 48,
    marginBottom: 14,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    fontFamily: BODY_FONT_FAMILY,
    fontSize: 14,
    paddingVertical: 10,
    ...(({ outlineStyle: 'none' } as unknown) as object),
  },
  searchGo: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  metricCard: {
    flexGrow: 1,
    flexBasis: '47%',
    maxWidth: '48.5%',
    borderWidth: 1,
    borderRadius: radius.xl,
    paddingVertical: 12,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  metricIcon: {
    width: 34,
    height: 34,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricCopy: { flex: 1, minWidth: 0, gap: 1 },
  metricValue: {
    fontFamily: DISPLAY_FONT_FAMILY,
    fontSize: 20,
    lineHeight: 24,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
});

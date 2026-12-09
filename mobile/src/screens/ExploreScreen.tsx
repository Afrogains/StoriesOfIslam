import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  ChevronLeft,
  Compass,
  Filter,
  Gamepad2,
  Headphones,
  ScrollText,
  Search,
  SearchX,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import DisclaimerModal from '../components/DisclaimerModal';
import HadithCollectionModal from '../components/HadithCollectionModal';
import ModeToggle from '../components/ModeToggle';
import ProphetsRoster from '../components/ProphetsRoster';
import QuranStoriesPath from '../components/QuranStoriesPath';
import SahabahRoster from '../components/SahabahRoster';
import SeerahPath from '../components/SeerahPath';
import StoryCard, { sectionIcons } from '../components/StoryCard';
import StorySessionModal, { type StorySessionMode } from '../components/StorySessionModal';
import {
  ArabicInline,
  Body,
  BodyStrong,
  Caption,
  EmptyState,
  Overline,
  Pill,
  ProgressBar,
  Row,
  Small,
  useTheme,
} from '../components/ui';
import { SECTION_ORDER } from '../data/catalogBrowse';
import { sectionsMeta } from '../data/catalogMeta';
import type { AuthenticityGrade, MediaFilter, SectionSlug, StoryItem } from '../types/catalog';
import { useCatalog } from '../data/CatalogProvider';
import { NAWAWI_FORTY, utcDayNumber } from '../data/nawawiForty';
import { preferProphetCatalogStory, prophetChapterToStoryItem } from '../data/prophetChapters';
import { preferSahabahCatalogStory, sahabahChapterToStoryItem } from '../data/sahabahChapters';
import { quranStoryToStoryItem } from '../data/quranStories';
import { isSeerahTimelineStory, resolveSeerahTimelineStory } from '../data/seerahTimeline';
import { storiesForProphetSlug, storiesForSahabahSlug } from '../data/storyAdapters';
import { divineNames } from '../data/theNames';
import { namesWithAudioCount } from '../data/theNamesAudio';
import {
  EMPTY_READING_BOOKMARK,
  formatReadingPercent,
  type ReadingBookmark,
} from '../hooks/readingBookmark';
import { useLastActiveStory } from '../hooks/useLastActiveStory';
import { useMobileLayout } from '../hooks/useMobileLayout';
import { useReadingBookmark } from '../hooks/useReadingBookmark';
import { takeExploreIntent } from '../navigation/exploreIntent';
import type { RootTabParamList } from '../navigation/types';
import {
  BODY_FONT_FAMILY,
  DISPLAY_FONT_FAMILY,
  alpha,
  brandGradients,
  radius,
  sectionAccent,
  shadow,
} from '../theme/tokens';
import type { ProphetFigure } from '../data/theProphets';
import { theProphets } from '../data/theProphets';
import type { SahabahFigure } from '../data/theSahabah';
import { theSahabah } from '../data/theSahabah';

type ExploreTabs = BottomTabNavigationProp<RootTabParamList, 'Explore'>;

type GradeFilter = 'all' | AuthenticityGrade;
type SortKey = 'default' | 'duration' | 'title';

type CuratedTopic = {
  id: string;
  title: string;
  subtitle: string;
  accent: string;
  match: (story: StoryItem) => boolean;
};

const CURATED_TOPICS: CuratedTopic[] = [
  {
    id: 'patience',
    title: 'Patience in Trial',
    subtitle: 'Ayyub, Yusuf, Yaqub & Musa',
    accent: '#0F766E',
    match: (story) =>
      /\b(ayyub|job|yusuf|joseph|yaqub|jacob|musa|moses|yunus|jonah)\b/i.test(
        `${story.title} ${story.figureName}`,
      ),
  },
  {
    id: 'tawhid',
    title: 'Calling to Tawhid',
    subtitle: 'Ibrahim, Nuh, Hud & Salih',
    accent: '#B45309',
    match: (story) =>
      /\b(ibrahim|abraham|nuh|noah|hud|salih|shuayb|shuaib|idris)\b/i.test(
        `${story.title} ${story.figureName}`,
      ),
  },
  {
    id: 'character',
    title: 'Mercy & Character',
    subtitle: 'Seerah & Shama’il lessons',
    accent: '#D97706',
    match: (story) => story.sectionSlug === 'seerah-shamail',
  },
  {
    id: 'companions',
    title: 'Steadfast Companions',
    subtitle: 'Lives of the noble Sahabah',
    accent: '#0284C7',
    match: (story) => story.sectionSlug === 'sahabah',
  },
];

const grades: { id: GradeFilter; label: string }[] = [
  { id: 'all', label: 'Any grade' },
  { id: 'sahih', label: 'Sahih' },
  { id: 'hasan', label: 'Hasan' },
  { id: 'historical', label: 'Historical' },
];

const formats: { id: MediaFilter; label: string }[] = [
  { id: 'all', label: 'Any format' },
  { id: 'audio', label: 'Incoming' },
  { id: 'text', label: 'Text only' },
];

const sorts: { id: SortKey; label: string }[] = [
  { id: 'default', label: 'Recommended' },
  { id: 'duration', label: 'Longest first' },
  { id: 'title', label: 'A → Z' },
];

function sortStories(list: StoryItem[], sortBy: SortKey): StoryItem[] {
  if (sortBy === 'duration') return [...list].sort((a, b) => b.durationMs - a.durationMs);
  if (sortBy === 'title') return [...list].sort((a, b) => a.title.localeCompare(b.title));
  return list;
}

function pickRandomStory(pool: StoryItem[]): StoryItem | null {
  if (!pool.length) return null;
  return pool[Math.floor(Math.random() * pool.length)] ?? null;
}

function CollectionTile({
  slug,
  count,
  onOpen,
}: {
  slug: SectionSlug;
  count: number;
  onOpen: () => void;
}) {
  const { colors, isDark } = useTheme();
  const meta = sectionsMeta[slug];
  const accent = sectionAccent(slug, isDark);
  const Icon = sectionIcons[slug];
  return (
    <Pressable
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={`Open ${meta.title}, ${count} stories`}
      style={({ pressed }) => [
        styles.tile,
        {
          backgroundColor: isDark ? colors.card : colors.paper,
          borderColor: alpha(accent.primary, isDark ? 0.4 : 0.18),
          opacity: pressed ? 0.92 : 1,
        },
        shadow('sm', isDark),
      ]}
    >
      <LinearGradient
        colors={[alpha(accent.primary, isDark ? 0.22 : 0.12), 'transparent']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.tileWash}
      />
      <View style={[styles.tileIcon, { backgroundColor: isDark ? alpha(accent.primary, 0.2) : accent.surface }]}>
        <Icon size={20} color={accent.primary} strokeWidth={2.1} />
      </View>
      <Text style={[styles.tileTitle, { color: colors.ink }]} numberOfLines={2}>
        {meta.shortTitle}
      </Text>
      <Text style={[styles.tileArabic, { color: accent.primary }]} numberOfLines={1}>
        {meta.titleAr}
      </Text>
      <Caption color={colors.inkMuted} style={styles.tileCount}>
        {count} {meta.countLabel.toLowerCase()}
      </Caption>
      <View style={styles.tileFooter}>
        <Small color={colors.inkSubtle} numberOfLines={1} style={styles.tileTag}>
          {meta.conceptTagline.split('&')[0]?.trim() ?? meta.subtitle}
        </Small>
        <ArrowRight size={14} color={accent.primary} />
      </View>
    </Pressable>
  );
}

/** Explore: rich Islamic learning discovery hub — quick access, collections, curated tracks, hadith & daily reflection. */
export default function ExploreScreen() {
  const { colors, isDark } = useTheme();
  const { padX, pillEndPad, screenContent } = useMobileLayout();
  const navigation = useNavigation<ExploreTabs>();
  const scrollRef = useRef<ScrollView>(null);
  const { stories } = useCatalog();
  const { lastActive, refresh: refreshLastActive, markActive } = useLastActiveStory();

  const [selectedSection, setSelectedSection] = useState<SectionSlug | 'all'>('all');
  const [activeTopicId, setActiveTopicId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [mediaFilter, setMediaFilter] = useState<MediaFilter>('all');
  const [gradeFilter, setGradeFilter] = useState<GradeFilter>('all');
  const [sortBy, setSortBy] = useState<SortKey>('default');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [activeStory, setActiveStory] = useState<StoryItem | null>(null);
  const [sessionMode, setSessionMode] = useState<StorySessionMode>(null);
  const [hadithModalOpen, setHadithModalOpen] = useState(false);
  const [disclaimerOpen, setDisclaimerOpen] = useState(false);

  const continueStory = useMemo(() => {
    if (!stories.length || !lastActive.storyId) return null;
    return stories.find((story) => story.id === lastActive.storyId) ?? null;
  }, [stories, lastActive.storyId]);

  const { load: loadReadBookmark } = useReadingBookmark(continueStory?.id ?? 'none');
  const [bookmark, setBookmark] = useState<ReadingBookmark>(EMPTY_READING_BOOKMARK);

  useEffect(() => {
    void refreshLastActive();
  }, [refreshLastActive, stories.length]);

  useEffect(() => {
    if (!continueStory) {
      setBookmark(EMPTY_READING_BOOKMARK);
      return;
    }
    void loadReadBookmark().then(setBookmark);
  }, [continueStory, loadReadBookmark]);

  useFocusEffect(
    useCallback(() => {
      void refreshLastActive();
      const intent = takeExploreIntent();
      if (!intent) return;
      if (intent.section) {
        setSelectedSection(intent.section);
        setActiveTopicId(null);
      }
      if (typeof intent.query === 'string') setQuery(intent.query);
    }, [refreshLastActive]),
  );

  useEffect(() => {
    return navigation.addListener('tabPress', () => {
      setQuery('');
      setMediaFilter('all');
      setGradeFilter('all');
      setSortBy('default');
      setSelectedSection('all');
      setActiveTopicId(null);
      setFiltersOpen(false);
      setActiveStory(null);
      setSessionMode(null);
      setHadithModalOpen(false);
      setDisclaimerOpen(false);
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    });
  }, [navigation]);

  const emeraldGradient = brandGradients.emerald[isDark ? 'dark' : 'light'];
  const activeFilterCount =
    (mediaFilter === 'all' ? 0 : 1) + (gradeFilter === 'all' ? 0 : 1) + (sortBy === 'default' ? 0 : 1);

  const sectionCounts = useMemo(() => {
    const counts = {} as Record<SectionSlug, number>;
    for (const slug of SECTION_ORDER) counts[slug] = 0;
    for (const story of stories) counts[story.sectionSlug] += 1;
    return counts;
  }, [stories]);

  const activeTopic = useMemo(
    () => CURATED_TOPICS.find((topic) => topic.id === activeTopicId) ?? null,
    [activeTopicId],
  );

  const filteredStories = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const list = stories.filter((story) => {
      if (activeTopic && !activeTopic.match(story)) return false;
      if (selectedSection !== 'all' && story.sectionSlug !== selectedSection) return false;
      if (!activeTopic && selectedSection === 'seerah-shamail' && !needle && isSeerahTimelineStory(story.id)) return false;
      if (!activeTopic && selectedSection === 'qisas-al-quran' && !needle) return false;
      if (mediaFilter === 'audio') return false;
      if (mediaFilter === 'text' && story.hasAudio) return false;
      if (gradeFilter !== 'all' && story.authenticityGrade !== gradeFilter) return false;
      if (!needle) return true;
      return (
        story.title.toLowerCase().includes(needle) ||
        story.titleAr.includes(needle) ||
        story.figureName.toLowerCase().includes(needle) ||
        story.summary.toLowerCase().includes(needle) ||
        story.sourceCitation.toLowerCase().includes(needle)
      );
    });
    return sortStories(list, sortBy);
  }, [stories, selectedSection, activeTopic, mediaFilter, gradeFilter, query, sortBy]);

  const searching = query.trim().length > 0;
  const showPathShelf =
    !searching && !activeTopic && (selectedSection === 'seerah-shamail' || selectedSection === 'qisas-al-quran');
  const showCatalogHome = selectedSection === 'all' && !searching && !activeTopic && activeFilterCount === 0;
  const activeMeta = selectedSection !== 'all' && !activeTopic ? sectionsMeta[selectedSection] : null;
  const accent = selectedSection !== 'all' && !activeTopic ? sectionAccent(selectedSection, isDark) : null;

  const dailyName = useMemo(() => {
    const index = ((utcDayNumber() % divineNames.length) + divineNames.length) % divineNames.length;
    return divineNames[index] ?? divineNames[0];
  }, []);

  const audioCount = useMemo(() => namesWithAudioCount(), []);

  const resolveProphetStory = (prophet: ProphetFigure): StoryItem | null => {
    const matches = storiesForProphetSlug(stories, prophet.slug, prophet.nameEn);
    const preferred = preferProphetCatalogStory(matches, prophet.nameEn);
    return prophetChapterToStoryItem(prophet.slug, preferred) ?? preferred ?? null;
  };

  const resolveSahabahStory = (companion: SahabahFigure): StoryItem | null => {
    const matches = storiesForSahabahSlug(stories, companion.slug, companion.nameEn);
    const preferred = preferSahabahCatalogStory(matches, companion.nameEn);
    return sahabahChapterToStoryItem(companion.slug, preferred) ?? preferred ?? null;
  };

  const openProphetStories = (prophet: ProphetFigure) => {
    const story = resolveProphetStory(prophet);
    if (!story) return;
    void markActive(story.id, 'read');
    setActiveStory(story);
    setSessionMode('read');
  };

  const openSahabahStories = (companion: SahabahFigure) => {
    const story = resolveSahabahStory(companion);
    if (!story) return;
    void markActive(story.id, 'read');
    setActiveStory(story);
    setSessionMode('read');
  };

  const openStory = (story: StoryItem, mode: Exclude<StorySessionMode, null>) => {
    if (story.sectionSlug === 'qisas-al-anbiya') {
      const prophet =
        theProphets.find(
          (item) =>
            item.nameEn.toLowerCase() === story.figureName.toLowerCase() ||
            story.figureName.toLowerCase().includes(item.nameEn.toLowerCase()) ||
            item.nameEn.toLowerCase().includes(story.figureName.toLowerCase()),
        ) ?? null;
      if (prophet) {
        const full = resolveProphetStory(prophet);
        if (full) {
          void markActive(full.id, mode);
          setActiveStory(full);
          setSessionMode(mode);
          return;
        }
      }
    }
    if (story.sectionSlug === 'sahabah') {
      const companion =
        theSahabah.find(
          (item) =>
            item.nameEn.toLowerCase() === story.figureName.toLowerCase() ||
            story.figureName.toLowerCase().includes(item.nameEn.toLowerCase()) ||
            item.nameEn.toLowerCase().includes(story.figureName.toLowerCase()) ||
            story.id.includes(item.slug),
        ) ?? null;
      if (companion) {
        const full = resolveSahabahStory(companion);
        if (full) {
          void markActive(full.id, mode);
          setActiveStory(full);
          setSessionMode(mode);
          return;
        }
      }
    }
    void markActive(story.id, mode);
    setActiveStory(story);
    setSessionMode(mode);
  };

  const resetAll = () => {
    setQuery('');
    setMediaFilter('all');
    setGradeFilter('all');
    setSortBy('default');
    setSelectedSection('all');
    setActiveTopicId(null);
  };

  const surpriseMe = () => {
    const pool =
      selectedSection === 'all'
        ? stories
        : stories.filter((story) => story.sectionSlug === selectedSection);
    const chosen = pickRandomStory(pool);
    if (chosen) openStory(chosen, 'read');
  };

  const quickAccessItems = [
    {
      key: 'names',
      title: 'The 99 Names',
      subtitle: `${audioCount} audio lessons`,
      tint: colors.gold,
      icon: Sparkles,
      onPress: () => navigation.navigate('Names'),
    },
    {
      key: 'hadith',
      title: '40 Hadith',
      subtitle: `An-Nawawi · ${NAWAWI_FORTY.length}`,
      tint: colors.emerald,
      icon: ScrollText,
      onPress: () => setHadithModalOpen(true),
    },
    {
      key: 'games',
      title: 'Prophetic Games',
      subtitle: '30 Prophets · 3 hints',
      tint: '#D97706',
      icon: Gamepad2,
      onPress: () => navigation.navigate('Play'),
    },
    {
      key: 'random',
      title: 'Surprise Story',
      subtitle: 'Read a random pick',
      tint: colors.azure,
      icon: Shuffle,
      onPress: surpriseMe,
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
        <View style={styles.hero}>
          <LinearGradient
            colors={
              isDark
                ? [alpha(colors.emerald, 0.22), alpha(colors.gold, 0.08), 'transparent']
                : [alpha('#047857', 0.14), alpha('#D97706', 0.06), 'transparent']
            }
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.heroWash}
          />
          <Row justify="space-between" align="flex-start" style={styles.header}>
            <View style={styles.brandBlock}>
              <Text style={[styles.brand, { color: colors.ink }]}>Explore</Text>
              <ArabicInline color={colors.emerald} style={styles.brandAr} align="left">
                استكشف
              </ArabicInline>
              <Body color={colors.inkMuted} style={styles.brandLead}>
                Your hub for prophetic stories, Quranic narratives, hadith, and The Names.
              </Body>
            </View>
            <ModeToggle />
          </Row>
        </View>

        <View
          style={[
            styles.search,
            { backgroundColor: colors.card, borderColor: colors.border },
            shadow('sm', isDark),
          ]}
        >
          <Search size={17} color={colors.inkSubtle} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={
              selectedSection === 'all'
                ? 'Search a story, prophet, or companion…'
                : `Search in ${sectionsMeta[selectedSection].shortTitle}…`
            }
            placeholderTextColor={colors.inkSubtle}
            style={[styles.searchInput, { color: colors.ink }]}
            accessibilityLabel="Search the collection"
          />
          {query ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8} accessibilityLabel="Clear search">
              <X size={15} color={colors.inkMuted} />
            </Pressable>
          ) : null}
          <Pressable
            onPress={() => setFiltersOpen((open) => !open)}
            style={[
              styles.filterToggle,
              {
                backgroundColor: filtersOpen || activeFilterCount ? colors.emerald : colors.subtleBg,
              },
            ]}
            accessibilityRole="button"
            accessibilityState={{ expanded: filtersOpen }}
            accessibilityLabel={`Filters${activeFilterCount ? `, ${activeFilterCount} active` : ''}`}
          >
            <SlidersHorizontal
              size={15}
              color={filtersOpen || activeFilterCount ? '#FFFFFF' : colors.inkMuted}
            />
          </Pressable>
        </View>

        {filtersOpen ? (
          <View style={[styles.filterPanel, { backgroundColor: isDark ? colors.cardAlt : colors.subtleBg }]}>
            <Row justify="space-between" style={styles.filterHead}>
              <Row gap={7}>
                <Filter size={14} color={colors.emerald} />
                <Overline color={colors.ink}>Refine</Overline>
              </Row>
              {activeFilterCount ? (
                <Pressable onPress={resetAll} accessibilityRole="button" accessibilityLabel="Clear all filters">
                  <Caption color={colors.gold}>Clear</Caption>
                </Pressable>
              ) : null}
            </Row>
            <Caption color={colors.inkSubtle} style={styles.filterLabel}>
              Authenticity
            </Caption>
            <Row gap={7} style={styles.filterGroup}>
              {grades.map((grade) => (
                <Pill
                  key={grade.id}
                  label={grade.label}
                  selected={gradeFilter === grade.id}
                  onPress={() => setGradeFilter(grade.id)}
                  gradient={emeraldGradient}
                />
              ))}
            </Row>
            <Caption color={colors.inkSubtle} style={styles.filterLabel}>
              Format
            </Caption>
            <Row gap={7} style={styles.filterGroup}>
              {formats.map((format) => (
                <Pill
                  key={format.id}
                  label={format.label}
                  selected={mediaFilter === format.id}
                  onPress={() => setMediaFilter(format.id)}
                  gradient={emeraldGradient}
                />
              ))}
            </Row>
            <Caption color={colors.inkSubtle} style={styles.filterLabel}>
              Sort
            </Caption>
            <Row gap={7} style={styles.filterGroupLast}>
              {sorts.map((sort) => (
                <Pill
                  key={sort.id}
                  label={sort.label}
                  selected={sortBy === sort.id}
                  onPress={() => setSortBy(sort.id)}
                  gradient={brandGradients.gold[isDark ? 'dark' : 'light']}
                />
              ))}
            </Row>
          </View>
        ) : null}

        {!showCatalogHome ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginHorizontal: -padX }}
            contentContainerStyle={[styles.pillsContent, { paddingLeft: padX, paddingRight: padX + pillEndPad }]}
          >
            <Pill
              label="Explore Home"
              selected={selectedSection === 'all' && !activeTopic}
              onPress={() => {
                setSelectedSection('all');
                setActiveTopicId(null);
              }}
              gradient={emeraldGradient}
            />
            {SECTION_ORDER.map((slug) => (
              <Pill
                key={slug}
                label={sectionsMeta[slug].shortTitle}
                icon={sectionIcons[slug]}
                selected={selectedSection === slug && !activeTopic}
                onPress={() => {
                  if (selectedSection === slug && !activeTopic) {
                    setSelectedSection('all');
                    scrollRef.current?.scrollTo({ y: 0, animated: true });
                    return;
                  }
                  setActiveTopicId(null);
                  setSelectedSection(slug);
                }}
                gradient={sectionAccent(slug, isDark).accentGradient}
              />
            ))}
          </ScrollView>
        ) : null}

        {showCatalogHome ? (
          <View style={styles.hubStack}>
            {continueStory ? (
              <Pressable
                onPress={() => openStory(continueStory, 'read')}
                accessibilityRole="button"
                accessibilityLabel={`Continue reading ${continueStory.title}, ${formatReadingPercent(bookmark.percent)}`}
                style={({ pressed }) => [
                  styles.resumeCard,
                  {
                    backgroundColor: colors.card,
                    borderColor: alpha(colors.emerald, isDark ? 0.45 : 0.25),
                    opacity: pressed ? 0.92 : 1,
                  },
                  shadow('sm', isDark),
                ]}
              >
                <Row justify="space-between" align="center">
                  <Row gap={6} align="center">
                    <BookOpen size={14} color={colors.emerald} />
                    <Overline color={colors.emerald}>Continue reading</Overline>
                  </Row>
                  <Caption color={colors.emerald} style={styles.resumePct}>
                    {formatReadingPercent(bookmark.percent)}
                  </Caption>
                </Row>
                <BodyStrong numberOfLines={1} style={styles.resumeTitle}>
                  {continueStory.title}
                </BodyStrong>
                <ProgressBar
                  value={bookmark.percent}
                  gradient={brandGradients.gold[isDark ? 'dark' : 'light']}
                  height={4}
                />
              </Pressable>
            ) : null}

            <View style={styles.hubBlock}>
              <Row justify="space-between" align="center" style={styles.blockHead}>
                <Overline color={colors.emerald}>Quick Access</Overline>
                <Caption color={colors.inkMuted}>Jump right in</Caption>
              </Row>
              <View style={styles.quickGrid}>
                {quickAccessItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Pressable
                      key={item.key}
                      onPress={item.onPress}
                      accessibilityRole="button"
                      accessibilityLabel={`${item.title}, ${item.subtitle}`}
                      style={({ pressed }) => [
                        styles.quickCard,
                        {
                          backgroundColor: colors.card,
                          borderColor: colors.border,
                          opacity: pressed ? 0.9 : 1,
                        },
                        shadow('sm', isDark),
                      ]}
                    >
                      <View
                        style={[
                          styles.quickIcon,
                          { backgroundColor: alpha(item.tint, isDark ? 0.2 : 0.12) },
                        ]}
                      >
                        <Icon size={17} color={item.tint} strokeWidth={2.2} />
                      </View>
                      <View style={styles.quickCopy}>
                        <BodyStrong numberOfLines={1} style={styles.quickTitle}>
                          {item.title}
                        </BodyStrong>
                        <Caption color={colors.inkMuted} numberOfLines={1}>
                          {item.subtitle}
                        </Caption>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.hubBlock}>
              <Row justify="space-between" align="center" style={styles.blockHead}>
                <View style={styles.sectionHeadCopy}>
                  <Overline color={colors.emerald}>Learning Tracks</Overline>
                  <Caption color={colors.inkMuted}>{stories.length} stories across four collections</Caption>
                </View>
                <Pressable
                  onPress={surpriseMe}
                  accessibilityRole="button"
                  accessibilityLabel="Open a random story"
                  style={styles.surprise}
                >
                  <Shuffle size={13} color={colors.gold} />
                  <Caption color={colors.gold}>Random</Caption>
                </Pressable>
              </Row>
              <View style={styles.tileGrid}>
                {SECTION_ORDER.map((slug) => (
                  <CollectionTile
                    key={slug}
                    slug={slug}
                    count={sectionCounts[slug]}
                    onOpen={() => setSelectedSection(slug)}
                  />
                ))}
              </View>
            </View>

            <View style={styles.hubBlock}>
              <Row justify="space-between" align="center" style={styles.blockHead}>
                <Overline color={colors.emerald}>Curated Study Topics</Overline>
                <Caption color={colors.inkMuted}>Guided themes</Caption>
              </Row>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ marginHorizontal: -padX }}
                contentContainerStyle={[
                  styles.topicsRow,
                  { paddingLeft: padX, paddingRight: padX + pillEndPad },
                ]}
              >
                {CURATED_TOPICS.map((topic) => (
                  <Pressable
                    key={topic.id}
                    onPress={() => setActiveTopicId(topic.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`Explore topic ${topic.title}`}
                    style={({ pressed }) => [
                      styles.topicCard,
                      {
                        backgroundColor: colors.card,
                        borderColor: alpha(topic.accent, isDark ? 0.45 : 0.25),
                        opacity: pressed ? 0.9 : 1,
                      },
                      shadow('sm', isDark),
                    ]}
                  >
                    <View style={[styles.topicBar, { backgroundColor: topic.accent }]} />
                    <Row gap={6} align="center">
                      <Compass size={14} color={topic.accent} />
                      <BodyStrong numberOfLines={1} style={styles.topicTitle}>
                        {topic.title}
                      </BodyStrong>
                    </Row>
                    <Caption color={colors.inkMuted} numberOfLines={2}>
                      {topic.subtitle}
                    </Caption>
                    <Row gap={4} align="center" style={styles.topicFooter}>
                      <Caption color={topic.accent} style={styles.topicCta}>
                        Explore theme
                      </Caption>
                      <ArrowRight size={12} color={topic.accent} />
                    </Row>
                  </Pressable>
                ))}
              </ScrollView>
            </View>

            <Pressable
              onPress={() => navigation.navigate('Names')}
              accessibilityRole="button"
              accessibilityLabel={`Daily reflection on ${dailyName.transliteration}, ${dailyName.meaning}. Open The Names`}
              style={({ pressed }) => [styles.reflectionWrap, { opacity: pressed ? 0.92 : 1 }, shadow('sm', isDark)]}
            >
              <LinearGradient
                colors={brandGradients.night[isDark ? 'dark' : 'light']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.reflectionCard}
              >
                <Row justify="space-between" align="center">
                  <Overline color="#FDE68A">Daily Reflection · Asma’ul Husna</Overline>
                  <Caption color="rgba(255,255,255,0.68)">#{dailyName.number}/99</Caption>
                </Row>
                <Row justify="space-between" align="center" gap={12}>
                  <View style={styles.reflectionCopy}>
                    <Text style={styles.reflectionName}>{dailyName.transliteration}</Text>
                    <Small color="rgba(253,230,138,0.92)">{dailyName.meaning}</Small>
                  </View>
                  <ArabicInline color="#FDE68A" style={styles.reflectionAr}>
                    {dailyName.arabic}
                  </ArabicInline>
                </Row>
                <Body color="#E2E8F0" style={styles.reflectionBody}>
                  {dailyName.reflection}
                </Body>
                <Row gap={5} align="center">
                  <Caption color="#FDE68A" style={styles.reflectionCta}>
                    Open The Names &amp; audio lessons
                  </Caption>
                  <ArrowRight size={13} color="#FDE68A" />
                </Row>
              </LinearGradient>
            </Pressable>

            <Pressable
              onPress={() => setDisclaimerOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="Open disclaimer and source attribution"
              style={({ pressed }) => [
                styles.attributionCard,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  opacity: pressed ? 0.88 : 1,
                },
              ]}
            >
              <AlertTriangle size={15} color={colors.gold} />
              <View style={styles.attributionCopy}>
                <BodyStrong style={styles.attributionTitle}>Disclaimer &amp; Sources</BodyStrong>
                <Caption color={colors.inkMuted}>
                  No ownership claimed · References Qalam Institute &amp; authentic scholarly works
                </Caption>
              </View>
              <ArrowRight size={14} color={colors.inkMuted} />
            </Pressable>
          </View>
        ) : null}

        {activeTopic ? (
          <View style={styles.sectionHero}>
            <Pressable
              onPress={() => setActiveTopicId(null)}
              accessibilityRole="button"
              accessibilityLabel="Back to Explore"
              style={styles.backRow}
            >
              <ChevronLeft size={16} color={colors.inkMuted} />
              <Caption color={colors.inkMuted}>Back to Explore</Caption>
            </Pressable>
            <Overline color={activeTopic.accent}>Curated Study Topic</Overline>
            <Text style={[styles.sectionTitle, { color: colors.ink }]}>{activeTopic.title}</Text>
            <Body color={colors.inkMuted} style={styles.sectionBody}>
              {activeTopic.subtitle} · {filteredStories.length}{' '}
              {filteredStories.length === 1 ? 'story' : 'stories'}
            </Body>
          </View>
        ) : null}

        {activeMeta && accent ? (
          <View style={styles.sectionHero}>
            <Pressable
              onPress={() => setSelectedSection('all')}
              accessibilityRole="button"
              accessibilityLabel="Back to Explore"
              style={styles.backRow}
            >
              <ChevronLeft size={16} color={colors.inkMuted} />
              <Caption color={colors.inkMuted}>All collections</Caption>
            </Pressable>
            <Overline color={accent.primary}>{activeMeta.subtitle}</Overline>
            <Text style={[styles.sectionTitle, { color: colors.ink }]}>{activeMeta.title}</Text>
            <Text style={[styles.sectionArabic, { color: accent.primary }]}>{activeMeta.titleAr}</Text>
            <Body color={colors.inkMuted} style={styles.sectionBody}>
              {activeMeta.description}
            </Body>
            <Row gap={10} style={styles.sectionMeta} align="center">
              <Caption color={accent.primary} style={styles.sectionCount}>
                {sectionCounts[selectedSection as SectionSlug]} {activeMeta.countLabel.toLowerCase()}
              </Caption>
              <Pressable onPress={surpriseMe} accessibilityRole="button" style={styles.surprise}>
                <Shuffle size={13} color={colors.gold} />
                <Caption color={colors.gold}>Random</Caption>
              </Pressable>
            </Row>
          </View>
        ) : null}

        {!activeTopic && selectedSection === 'qisas-al-anbiya' ? <ProphetsRoster onSelect={openProphetStories} /> : null}
        {!activeTopic && selectedSection === 'qisas-al-quran' ? (
          <QuranStoriesPath
            onSelect={(slug) => {
              const story = quranStoryToStoryItem(slug);
              if (!story) return;
              void markActive(story.id, 'read');
              setActiveStory(story);
              setSessionMode('read');
            }}
          />
        ) : null}
        {!activeTopic && selectedSection === 'seerah-shamail' ? (
          <SeerahPath
            onSelect={(slug) => {
              const story = resolveSeerahTimelineStory(slug);
              if (!story) return;
              void markActive(story.id, 'read');
              setActiveStory(story);
              setSessionMode('read');
            }}
          />
        ) : null}
        {!activeTopic && selectedSection === 'sahabah' ? <SahabahRoster onSelect={openSahabahStories} /> : null}

        {filteredStories.length === 0 && !showPathShelf && !showCatalogHome ? (
          <EmptyState
            icon={mediaFilter === 'audio' ? Headphones : SearchX}
            title={mediaFilter === 'audio' ? 'Listening is incoming' : 'Nothing found'}
            description={
              mediaFilter === 'audio'
                ? 'Spoken playback is a future feature. Reset filters and read stories now.'
                : 'No story matches this combination of search and filters.'
            }
            actionLabel="Reset everything"
            onAction={resetAll}
            gradient={emeraldGradient}
          />
        ) : searching ||
          Boolean(activeTopic) ||
          activeFilterCount > 0 ||
          (selectedSection !== 'all' &&
            !showPathShelf &&
            selectedSection !== 'qisas-al-anbiya' &&
            selectedSection !== 'sahabah') ? (
          <View style={styles.list}>
            {searching || activeFilterCount > 0 ? (
              <Overline style={styles.resultsLabel}>
                {filteredStories.length} {filteredStories.length === 1 ? 'result' : 'results'}
              </Overline>
            ) : null}
            {filteredStories.map((story) => (
              <StoryCard
                key={story.id}
                story={story}
                variant="compact"
                onRead={() => openStory(story, 'read')}
                onListen={() => openStory(story, 'listen')}
              />
            ))}
          </View>
        ) : null}

        {!activeTopic &&
        selectedSection !== 'all' &&
        !searching &&
        (selectedSection === 'qisas-al-anbiya' || selectedSection === 'sahabah') ? (
          <Caption color={colors.inkSubtle} style={styles.footerHint}>
            Tap a name to open their story.
          </Caption>
        ) : null}
      </ScrollView>

      <StorySessionModal
        story={activeStory}
        mode={sessionMode}
        onChangeMode={(mode) => {
          setSessionMode(mode);
          if (!mode) {
            setActiveStory(null);
            void refreshLastActive();
          } else if (activeStory) {
            void markActive(activeStory.id, mode);
          }
        }}
      />

      <HadithCollectionModal visible={hadithModalOpen} onClose={() => setHadithModalOpen(false)} />
      <DisclaimerModal visible={disclaimerOpen} onClose={() => setDisclaimerOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { flex: 1 },
  content: { gap: 0 },
  hero: {
    marginHorizontal: -4,
    marginBottom: 10,
    borderRadius: radius.xl,
    overflow: 'hidden',
  },
  heroWash: {
    ...StyleSheet.absoluteFill,
  },
  header: { marginBottom: 6, paddingHorizontal: 4, paddingTop: 4 },
  brandBlock: { flex: 1, minWidth: 0, gap: 2, paddingRight: 8 },
  brand: {
    fontFamily: DISPLAY_FONT_FAMILY,
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  brandAr: { fontSize: 18, lineHeight: 30 },
  brandLead: { marginTop: 4, lineHeight: 20, maxWidth: 290 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingLeft: 14,
    paddingRight: 8,
    paddingVertical: 6,
    borderRadius: radius.xl,
    borderWidth: 1,
    minHeight: 48,
    marginBottom: 14,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 8,
    fontFamily: BODY_FONT_FAMILY,
    fontSize: 14,
    fontWeight: '500',
    ...(({ outlineStyle: 'none' } as unknown) as object),
  },
  filterToggle: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  filterPanel: { borderRadius: radius.xl, padding: 14, marginBottom: 14, gap: 2 },
  filterHead: { marginBottom: 10 },
  filterLabel: { marginBottom: 8, marginTop: 4, fontWeight: '700' },
  filterGroup: { marginBottom: 12, flexWrap: 'wrap' },
  filterGroupLast: { flexWrap: 'wrap' },
  pillsContent: { gap: 8, paddingBottom: 14 },
  hubStack: { gap: 18, marginBottom: 8 },
  hubBlock: { gap: 10 },
  blockHead: { marginBottom: 2 },
  sectionHeadCopy: { gap: 2 },
  surprise: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  resumeCard: {
    borderWidth: 1,
    borderRadius: radius.xl,
    padding: 14,
    gap: 8,
  },
  resumeTitle: { fontSize: 15, lineHeight: 20 },
  resumePct: { fontWeight: '800' },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  quickCard: {
    width: '48%',
    flexGrow: 1,
    flexBasis: '47%',
    maxWidth: '49%',
    borderWidth: 1,
    borderRadius: radius.xl,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  quickIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  quickCopy: { flex: 1, minWidth: 0, gap: 1 },
  quickTitle: { fontSize: 13.5, lineHeight: 18 },
  tileGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  tile: {
    width: '48%',
    flexGrow: 1,
    flexBasis: '47%',
    maxWidth: '49%',
    minHeight: 156,
    borderWidth: 1,
    borderRadius: radius.xl,
    padding: 14,
    overflow: 'hidden',
    gap: 4,
  },
  tileWash: {
    ...StyleSheet.absoluteFill,
  },
  tileIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  tileTitle: {
    fontFamily: DISPLAY_FONT_FAMILY,
    fontSize: 18,
    lineHeight: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  tileArabic: {
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'left',
  },
  tileCount: { fontWeight: '700', marginTop: 2 },
  tileFooter: {
    marginTop: 'auto',
    paddingTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  tileTag: { flex: 1, minWidth: 0 },
  topicsRow: { gap: 10, paddingBottom: 4 },
  topicCard: {
    width: 196,
    borderWidth: 1,
    borderRadius: radius.xl,
    padding: 14,
    paddingLeft: 16,
    gap: 6,
    overflow: 'hidden',
  },
  topicBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
  },
  topicTitle: { fontSize: 14, lineHeight: 19, flex: 1 },
  topicFooter: { marginTop: 4 },
  topicCta: { fontWeight: '700' },
  reflectionWrap: { borderRadius: radius.xl, overflow: 'hidden' },
  reflectionCard: {
    borderRadius: radius.xl,
    padding: 16,
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(253,230,138,0.22)',
  },
  reflectionCopy: { flex: 1, minWidth: 0, gap: 2 },
  reflectionName: {
    fontFamily: DISPLAY_FONT_FAMILY,
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  reflectionAr: { fontSize: 24, lineHeight: 34, flexShrink: 0 },
  reflectionBody: { fontSize: 13.5, lineHeight: 20 },
  reflectionCta: { fontWeight: '700' },
  attributionCard: {
    borderWidth: 1,
    borderRadius: radius.xl,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  attributionCopy: { flex: 1, minWidth: 0, gap: 2 },
  attributionTitle: { fontSize: 13.5, lineHeight: 18 },
  sectionHero: { marginBottom: 16, gap: 4 },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 2, marginBottom: 8, alignSelf: 'flex-start' },
  sectionTitle: {
    fontFamily: DISPLAY_FONT_FAMILY,
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  sectionArabic: {
    fontSize: 16,
    lineHeight: 26,
    textAlign: 'left',
  },
  sectionBody: { marginTop: 4, lineHeight: 22 },
  sectionMeta: { marginTop: 10 },
  sectionCount: { fontWeight: '800' },
  list: { gap: 12, marginBottom: 8 },
  resultsLabel: { marginBottom: 8 },
  footerHint: { marginTop: 8, marginBottom: 4 },
});

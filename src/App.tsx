import React, { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  BarChart3,
  Bell,
  BellRing,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Car,
  ChevronDown,
  CloudDownload,
  CloudOff,
  Coffee,
  Compass,
  Eye,
  Flame,
  GitCommitHorizontal,
  HelpCircle,
  Smile,
  Headphones,
  Home,
  Languages,
  LayoutGrid,
  Loader2,
  LogOut,
  MapPin,
  Mic,
  Monitor,
  Moon,
  PlaySquare,
  Radar,
  RefreshCw,
  Scale,
  Search,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Sun,
  User as UserIcon,
  X,
  Zap,
} from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  clearPendingRedirectFlagFast,
  getFirebaseRuntime,
  hasPendingRedirectSignInFast,
  resetFirebaseRuntimeCache,
  withAuthTimeout,
} from './lib/firebaseLoader';
import {
  AdSenseSettings,
  AIRecommendation,
  CATEGORIES,
  CategoryId,
  DEFAULT_ADSENSE_SETTINGS,
  Lang,
  NewsArticle,
  ReadingHistoryRecord,
  ROLE_META,
  SUPER_ADMIN_EMAILS,
  UserProfile,
  UserRole,
} from './types';
import {
  formatCacheAgeLabel,
  formatRelativeTime,
  formatRelativeTimeLocale,
  getLocalizedCategoryLabel,
  HOME_LOCALE_TEXT,
  resolveUiLocale,
  t,
  tLocale,
} from './lib/i18n';
import { APP_VERSION } from './lib/version';
import {
  cacheFeedLocally,
  downloadOfflineReadingPack,
  loadCachedFeedLocally,
  loadLocalHistory,
  loadOfflineVault,
  removeArticleOffline,
  saveArticleOffline,
  saveLocalHistory,
} from './lib/offlineStorage';
import {
  useAutoTheme,
  useOnlineStatus,
  usePushNotifications,
} from './hooks/usePWAInstall';
import { EditorialImage } from './components/EditorialImage';
import { AdSenseSlot, type ActiveDirectCampaignLite } from './components/AdSenseSlot';
import { ConsentBanner } from './components/ConsentBanner';
import { openConsentPreferences, CONSENT_CHANGED_EVENT } from './lib/consent';
import { ensureGa4LoadedWithConsent, trackArticleRead, trackPageView, trackSearchQuery } from './lib/analytics';
import {
  isProductionAdHost,
  loadCertifiedCmpScriptOnce,
  type AdPlacementConfig,
} from './lib/monetization';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { BrandLogo } from './components/BrandLogo';
import { CountrySwitcher } from './components/CountrySwitcher';
import { VnNativeEditionStrip } from './components/VnNativeEditionStrip';
import type { SuperAppTab } from './lib/superAppConfig';
import {
  buildMarketPath,
  MARKET_CONFIGS,
  parseMarketFromPath,
  resolveInitialMarket,
  saveMarketPreference,
  type MarketCode,
} from './lib/market';
import { DailyUtilitiesBar } from './components/DailyUtilitiesBar';
import { KeywordWatchlistBar } from './components/KeywordWatchlistBar';
import { buildEventClusters } from './lib/eventClustering';
import {
  articleMatchesKeyword,
  loadWatchlistKeywords,
  saveWatchlistKeywords,
} from './lib/keywordWatchlist';
import { loadVocabFlashcards, VocabFlashcard } from './lib/vocabFlashcards';
import { articleMatchesLocalCity, VN_LOCAL_REGIONS } from './lib/localNews';
import { deduplicateAndVerifyArticles } from './lib/storyDedup';
import {
  checkDueDigestWindow,
  DailyDigestSettings,
  getLocalDateKey,
  loadDigestSettings,
  pickPersonalizedDigestStories,
  saveDigestSettings,
} from './lib/dailyDigest';
import {
  evaluateThresholdAlerts,
  loadThresholdAlertRules,
  saveThresholdAlertRules,
  ThresholdAlertRule,
} from './lib/marketAlerts';
import type { DailyUtilitiesPayload } from './components/DailyLifeHubModal';
import { prefetchArticleContent } from './lib/articlePrefetch';
import { AutoAiBadgeIcon } from './components/AutoAiBadgeIcon';
import { applyDynamicSeo, buildArticleSeoPath, buildCategorySeoPath, parseSeoLocation } from './lib/seo';
import {
  loadSavedQuotes,
  removeSavedQuote,
  SavedQuoteItem,
  updateSavedQuoteById,
} from './lib/savedQuotes';
import {
  computeWatchedStoryMatches,
  isArticleWatched,
  loadWatchedStories,
  loadWeekendDoneIds,
  saveWatchedStories,
  saveWeekendDoneIds,
  toggleWatchStory,
  WatchedStory,
} from './lib/readerIntelligence';
import {
  loadMyFeedPreferences,
  loadReadingStreak,
  loadSavedCollections,
  MyFeedPreferences,
  ReadingStreakState,
  recordArticleReadForStreak,
  SavedCollectionsState,
  saveMyFeedPreferences,
  saveSavedCollections,
} from './lib/readerPreferences';

const ArticleReader = lazy(() =>
  import('./components/ArticleReader').then((m) => ({ default: m.ArticleReader }))
);
const LibraryView = lazy(() =>
  import('./components/LibraryView').then((m) => ({ default: m.LibraryView }))
);
const AdminCMS = lazy(() =>
  import('./components/AdminCMS').then((m) => ({ default: m.AdminCMS }))
);
const DailyBriefingModal = lazy(() =>
  import('./components/DailyBriefingModal').then((m) => ({ default: m.DailyBriefingModal }))
);
const MyFeedDrawer = lazy(() =>
  import('./components/MyFeedDrawer').then((m) => ({ default: m.MyFeedDrawer }))
);
const NewsReelsModal = lazy(() =>
  import('./components/NewsReelsModal').then((m) => ({ default: m.NewsReelsModal }))
);
const PodcastShowModal = lazy(() =>
  import('./components/PodcastShowModal').then((m) => ({ default: m.PodcastShowModal }))
);
const MultiSourceCompareModal = lazy(() =>
  import('./components/MultiSourceCompareModal').then((m) => ({ default: m.MultiSourceCompareModal }))
);
const EventTimelineModal = lazy(() =>
  import('./components/EventTimelineModal').then((m) => ({ default: m.EventTimelineModal }))
);
const VocabFlashcardsModal = lazy(() =>
  import('./components/VocabFlashcardsModal').then((m) => ({ default: m.VocabFlashcardsModal }))
);
const AudioQueuePlayer = lazy(() =>
  import('./components/AudioQueuePlayer').then((m) => ({ default: m.AudioQueuePlayer }))
);
const ReadingStreakModal = lazy(() =>
  import('./components/ReadingStreakModal').then((m) => ({ default: m.ReadingStreakModal }))
);
const ExecutiveScanView = lazy(() =>
  import('./components/ExecutiveScanView').then((m) => ({ default: m.ExecutiveScanView }))
);
const DailyDigestModal = lazy(() =>
  import('./components/DailyDigestModal').then((m) => ({ default: m.DailyDigestModal }))
);
const LifeRelaxHubModal = lazy(() =>
  import('./components/LifeRelaxHubModal').then((m) => ({ default: m.LifeRelaxHubModal }))
);
const MediaKitView = lazy(() =>
  import('./components/MediaKitView').then((m) => ({ default: m.MediaKitView }))
);
const AdvertiserPortalView = lazy(() =>
  import('./components/AdvertiserPortalView').then((m) => ({ default: m.AdvertiserPortalView }))
);
const VistaIntelligenceView = lazy(() =>
  import('./components/VistaIntelligenceView').then((m) => ({ default: m.VistaIntelligenceView }))
);
const DeveloperPortalView = lazy(() =>
  import('./components/DeveloperPortalView').then((m) => ({ default: m.DeveloperPortalView }))
);
const VistaOriginalPublicView = lazy(() =>
  import('./components/VistaOriginalPublicView').then((m) => ({ default: m.VistaOriginalPublicView }))
);
const VistaModulesNav = lazy(() =>
  import('./components/VistaModulesNav').then((m) => ({ default: m.VistaModulesNav }))
);
const BusinessRadarView = lazy(() =>
  import('./components/BusinessRadarView').then((m) => ({ default: m.BusinessRadarView }))
);
const ResearchWorkspaceView = lazy(() =>
  import('./components/ResearchWorkspaceView').then((m) => ({ default: m.ResearchWorkspaceView }))
);
const VistaAssistantView = lazy(() =>
  import('./components/VistaAssistantView').then((m) => ({ default: m.VistaAssistantView }))
);
const VistaMyDayView = lazy(() =>
  import('./components/VistaMyDayView').then((m) => ({ default: m.VistaMyDayView }))
);
const VistaEventGraphView = lazy(() =>
  import('./components/VistaEventGraphView').then((m) => ({ default: m.VistaEventGraphView }))
);
const VistaPoliciesView = lazy(() =>
  import('./components/VistaPoliciesView').then((m) => ({ default: m.VistaPoliciesView }))
);
const VistaCommandPalette = lazy(() =>
  import('./components/VistaCommandPalette').then((m) => ({ default: m.VistaCommandPalette }))
);
const MarketAlertsModal = lazy(() =>
  import('./components/MarketAlertsModal').then((m) => ({ default: m.MarketAlertsModal }))
);
const NewsMapModal = lazy(() =>
  import('./components/NewsMapModal').then((m) => ({ default: m.NewsMapModal }))
);
const MediaLensModal = lazy(() =>
  import('./components/MediaLensModal').then((m) => ({ default: m.MediaLensModal }))
);
const StoryWatchModal = lazy(() =>
  import('./components/StoryWatchModal').then((m) => ({ default: m.StoryWatchModal }))
);
const WeekendEditionModal = lazy(() =>
  import('./components/WeekendEditionModal').then((m) => ({ default: m.WeekendEditionModal }))
);
const ReadingWrappedModal = lazy(() =>
  import('./components/ReadingWrappedModal').then((m) => ({ default: m.ReadingWrappedModal }))
);
const SuperAppView = lazy(() =>
  import('./components/superapp/SuperAppView').then((m) => ({ default: m.SuperAppView }))
);

let readerPrefetched = false;
const prefetchArticleReader = () => {
  if (readerPrefetched) return;
  readerPrefetched = true;
  void import('./components/ArticleReader');
};

const EN_HEADLINES_CACHE_KEY = 'tm24_en_headlines_v1';
function loadCachedEnHeadlines(): Record<string, { titleEn: string; summaryEn: string }> {
  try {
    const raw = localStorage.getItem(EN_HEADLINES_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, { titleEn: string; summaryEn: string }>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}
function saveCachedEnHeadlines(map: Record<string, { titleEn: string; summaryEn: string }>) {
  try {
    const entries = Object.entries(map).slice(-160);
    localStorage.setItem(EN_HEADLINES_CACHE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // ignore quota
  }
}

const FAV_SOURCES_KEY = 'tm24_fav_sources_v1';
function loadFavoriteSources(): string[] {
  try {
    const raw = localStorage.getItem(FAV_SOURCES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function buildInstantLocalSummaryBullets(article: NewsArticle, lang: Lang): string[] {
  const title = (lang === 'en' ? article.titleEn || article.titleVi : article.titleVi).trim();
  const summary = (lang === 'en' ? article.summaryEn || article.summaryVi : article.summaryVi).trim();
  const body = (lang === 'en' ? article.contentEn || article.contentVi : article.contentVi).trim();
  const rawPool = `${summary}. ${body}`
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 28 && s.toLowerCase() !== title.toLowerCase());

  const bullets: string[] = [];
  const seen = new Set<string>();
  for (const s of rawPool) {
    const key = s.slice(0, 40).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    bullets.push(s.length > 175 ? `${s.slice(0, 172)}…` : s);
    if (bullets.length >= 3) break;
  }
  if (bullets.length === 0 && summary) {
    bullets.push(summary);
  }
  if (bullets.length < 2) {
    bullets.push(
      lang === 'vi'
        ? `Nguồn đưa tin: ${article.sourceName} · Chuyên mục ${CATEGORIES.find((c) => c.id === article.category)?.labelVi || article.category}.`
        : `Reported by ${article.sourceName} · ${CATEGORIES.find((c) => c.id === article.category)?.labelEn || article.category}.`
    );
  }
  return bullets.slice(0, 3);
}

type AppView =
  | 'home'
  | 'foryou'
  | 'library'
  | 'cms'
  | 'radar'
  | 'workspace'
  | 'assistant'
  | 'myday'
  | 'events'
  | 'policies'
  | 'media_kit'
  | 'advertiser'
  | 'original'
  | 'intelligence'
  | 'developers'
  | 'superapp';

export default function App() {
  const [activeMarket, setActiveMarket] = useState<MarketCode>(() => {
    try {
      return resolveInitialMarket(window.location.pathname);
    } catch {
      return 'VN';
    }
  });
  const [lang, setLang] = useState<Lang>(() => {
    try {
      const qLang = new URLSearchParams(window.location.search).get('lang');
      if (qLang === 'en' || qLang === 'vi') return qLang;
      return localStorage.getItem('tm24_lang') === 'en' ? 'en' : 'vi';
    } catch {
      return 'vi';
    }
  });
  const uiLocale = resolveUiLocale(activeMarket, lang);
  const homeTxt = HOME_LOCALE_TEXT[uiLocale];
  const [regionalScope, setRegionalScope] = useState<'all' | 'national' | 'local'>('all');
  const [regionalRssArticles, setRegionalRssArticles] = useState<NewsArticle[]>([]);
  const [regionalPublishedArticles, setRegionalPublishedArticles] = useState<NewsArticle[]>([]);
  const [regionalLoading, setRegionalLoading] = useState<boolean>(false);
  const [regionalMeta, setRegionalMeta] = useState<{
    freshness: 'fresh' | 'stale' | 'empty';
    cacheAgeSec: number | null;
    healthyFeedCount: number;
    totalFeedCount: number;
    verifiedArticleCount: number;
  } | null>(null);
  const [activeView, setActiveView] = useState<AppView>(() => {
    try {
      const parsed = parseSeoLocation(window.location.pathname, window.location.search);
      if (parsed.specialRoute) return parsed.specialRoute;
    } catch {
      // ignore
    }
    return 'home';
  });
  const [selectedCategory, setSelectedCategory] = useState<CategoryId | 'all'>(() => {
    try {
      const parsed = parseSeoLocation(window.location.pathname, window.location.search);
      if (parsed.category) return parsed.category;
    } catch {
      // ignore
    }
    return 'all';
  });
  const [selectedSource, setSelectedSource] = useState<string>('all');
  const [favoriteSources, setFavoriteSources] = useState<string[]>(() => loadFavoriteSources());
  const [searchQuery, setSearchQuery] = useState(() => {
    try {
      return parseSeoLocation(window.location.pathname, window.location.search).searchQuery || '';
    } catch {
      return '';
    }
  });
  const [selectedArticle, setSelectedArticle] = useState<NewsArticle | null>(null);
  const [readerZenMode, setReaderZenMode] = useState(false);
  const [savedQuotes, setSavedQuotes] = useState<SavedQuoteItem[]>(() => loadSavedQuotes());
  const [expandedQuickSummaries, setExpandedQuickSummaries] = useState<Record<string, boolean>>({});
  const [quickSummaryCache, setQuickSummaryCache] = useState<
    Record<string, { bulletsVi: string[]; bulletsEn: string[]; loading?: boolean; ai?: boolean }>
  >({});

  // Sliding crimson indicator refs for the sticky Main Category Menu
  const categoryStripRef = useRef<HTMLDivElement | null>(null);
  const categoryTabRefs = useRef<Map<string, HTMLElement>>(new Map());
  const [menuIndicator, setMenuIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  // Auth & User Profile
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(() => hasPendingRedirectSignInFast());
  const [authError, setAuthError] = useState<string | null>(null);
  const [authRetryPreferPopup, setAuthRetryPreferPopup] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const interactiveSignInRef = useRef(false);

  // Data: CMS + Live RSS + Offline
  const [cmsArticles, setCmsArticles] = useState<NewsArticle[]>([]);
  const [liveRssArticles, setLiveRssArticles] = useState<NewsArticle[]>(() => loadCachedFeedLocally());
  const [loadingFeed, setLoadingFeed] = useState(() => loadCachedFeedLocally().length === 0);
  const [syncingFeed, setSyncingFeed] = useState(false);
  const [classifyingAI, setClassifyingAI] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [feedError, setFeedError] = useState<string | null>(null);

  // AI Smart Recommendations
  const [recommendations, setRecommendations] = useState<AIRecommendation[]>([]);
  const [loadingRecs, setLoadingRecs] = useState(false);
  const [recsError, setRecsError] = useState<string | null>(null);
  const recsFetchedOnceRef = useRef(false);

  // Reading History & Offline Vault
  const [history, setHistory] = useState<ReadingHistoryRecord[]>(() => loadLocalHistory());
  const [offlineVault, setOfflineVault] = useState<Record<string, NewsArticle>>(() => loadOfflineVault());

  // Reader Engagement Utilities: 60s Briefing, News Reels, 2-Host Background Podcast, Event Timeline, Keyword Watchlist, Compare, Flashcards
  const [showBriefingModal, setShowBriefingModal] = useState(false);
  const [showReelsModal, setShowReelsModal] = useState(false);
  const [podcastMode, setPodcastMode] = useState<'closed' | 'expanded' | 'minimized'>('closed');
  const [showTimelineModal, setShowTimelineModal] = useState(false);
  const [selectedTimelineId, setSelectedTimelineId] = useState<string | null>(null);
  const [watchlistKeywords, setWatchlistKeywords] = useState<string[]>(() => loadWatchlistKeywords());
  const [activeWatchKeyword, setActiveWatchKeyword] = useState<string | null>(null);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [showFlashcardsModal, setShowFlashcardsModal] = useState(false);
  const [showMobileAccountSheet, setShowMobileAccountSheet] = useState(false);
  const [showMobileToolsSheet, setShowMobileToolsSheet] = useState(false);
  const [showDesktopToolsMenu, setShowDesktopToolsMenu] = useState(false);
  const desktopToolsRef = useRef<HTMLDivElement | null>(null);
  const [vocabCards, setVocabCards] = useState<VocabFlashcard[]>(() => loadVocabFlashcards());
  const [showMyFeedDrawer, setShowMyFeedDrawer] = useState(false);
  const [feedMode, setFeedMode] = useState<'all' | 'myfeed'>('all');
  const [myFeedPrefs, setMyFeedPrefs] = useState<MyFeedPreferences>(() => loadMyFeedPreferences());
  const [readingStreak, setReadingStreak] = useState<ReadingStreakState>(() => loadReadingStreak());
  const [savedCollections, setSavedCollections] = useState<SavedCollectionsState>(() => loadSavedCollections());

  // Next-Gen Super-Utilities & Habit State: City Local News, Audio Queue (Drive Mode), Streak Modal, Offline Pack, Watchlist Push Alerts
  const [selectedCityId, setSelectedCityId] = useState<string>(() => {
    try {
      return localStorage.getItem('tm24_city') || 'hcm';
    } catch {
      return 'hcm';
    }
  });
  const [localOnly, setLocalOnly] = useState(false);
  const [showFilterDrawer, setShowFilterDrawer] = useState(false);
  const [dedupEnabled, setDedupEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('tm24_dedup') !== '0';
    } catch {
      return true;
    }
  });
  const [scanMode, setScanMode] = useState<'broadsheet' | 'scan'>('broadsheet');
  const [showDigestModal, setShowDigestModal] = useState(false);
  const [digestSettings, setDigestSettings] = useState<DailyDigestSettings>(() => loadDigestSettings());
  const [showMarketAlertsModal, setShowMarketAlertsModal] = useState(false);
  const [showNewsMapModal, setShowNewsMapModal] = useState(false);
  const [showMediaLensModal, setShowMediaLensModal] = useState(false);
  const [showLifeRelaxModal, setShowLifeRelaxModal] = useState(false);
  const [showVistaModulesNav, setShowVistaModulesNav] = useState(false);
  const [superAppTab, setSuperAppTab] = useState<SuperAppTab>('play');
  const [showCommandPalette, setShowCommandPalette] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowCommandPalette((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
  const [lifeRelaxTab, setLifeRelaxTab] = useState<'guides' | 'relax' | 'jokes' | 'quiz'>('guides');
  const [showStoryWatchModal, setShowStoryWatchModal] = useState(false);
  const [showWeekendModal, setShowWeekendModal] = useState(false);
  const [showWrappedModal, setShowWrappedModal] = useState(false);
  const [watchedStories, setWatchedStories] = useState<WatchedStory[]>(() => loadWatchedStories());
  const [weekendDoneIds, setWeekendDoneIds] = useState<string[]>(() => loadWeekendDoneIds());
  const [marketAlertRules, setMarketAlertRules] = useState<ThresholdAlertRule[]>(() => loadThresholdAlertRules());
  const [liveUtilitiesData, setLiveUtilitiesData] = useState<DailyUtilitiesPayload | null>(null);
  const [audioQueueMode, setAudioQueueMode] = useState<'closed' | 'expanded' | 'minimized'>('closed');
  const [showStreakModal, setShowStreakModal] = useState(false);
  const [offlinePackProgress, setOfflinePackProgress] = useState<{ done: number; total: number } | null>(null);
  const [watchlistAlertsEnabled, setWatchlistAlertsEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('tm24_watch_alerts') === '1';
    } catch {
      return false;
    }
  });
  const notifiedWatchIdsRef = useRef<Set<string>>(new Set());
  const watchSeededRef = useRef(false);

  // Google AdSense & Monetization V1.1 Settings
  const [adSenseConfig, setAdSenseConfig] = useState<AdSenseSettings>(DEFAULT_ADSENSE_SETTINGS);
  const [monetizationPublic, setMonetizationPublic] = useState<{
    globalEnabled: boolean;
    autoAdsEnabled: boolean;
    cmpEnabled: boolean;
    cmpScriptUrl: string;
    disabledCategories: string[];
    disabledDevices: ('desktop' | 'mobile' | 'tablet')[];
    placements: AdPlacementConfig[];
    activeCampaigns: ActiveDirectCampaignLite[];
  }>({
    globalEnabled: true,
    autoAdsEnabled: true,
    cmpEnabled: true,
    cmpScriptUrl: '',
    disabledCategories: [],
    disabledDevices: [],
    placements: [],
    activeCampaigns: [],
  });
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterConsent, setNewsletterConsent] = useState(false);
  const [newsletterStatus, setNewsletterStatus] = useState<string | null>(null);
  const [newsletterSubmitting, setNewsletterSubmitting] = useState(false);
  const [newsletterSignupsEnabled, setNewsletterSignupsEnabled] = useState(false);
  const [adminAdPreview, setAdminAdPreview] = useState<boolean>(() => {
    try {
      return localStorage.getItem('tm24_admin_ad_preview_v1') === '1';
    } catch {
      return false;
    }
  });
  const isAdminUser = Boolean(userProfile && ROLE_META[userProfile.role].canManageUsersAndAds);
  const showAdminAdPreview = isAdminUser && adminAdPreview;
  const handleToggleAdminAdPreview = useCallback((next?: boolean) => {
    setAdminAdPreview((prev) => {
      const val = typeof next === 'boolean' ? next : !prev;
      try {
        localStorage.setItem('tm24_admin_ad_preview_v1', val ? '1' : '0');
      } catch {
        // ignore
      }
      return val;
    });
  }, []);

  useEffect(() => {
    fetch('/api/vista/newsletter/editions')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { signupsEnabled?: boolean } | null) => {
        if (data) setNewsletterSignupsEnabled(Boolean(data.signupsEnabled));
      })
      .catch(() => {
        setNewsletterSignupsEnabled(false);
      });
  }, []);

  useEffect(() => {
    fetch('/api/monetization/public')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        setMonetizationPublic({
          globalEnabled: data.globalEnabled !== false,
          autoAdsEnabled: data.autoAdsEnabled !== false,
          cmpEnabled: data.cmpEnabled !== false,
          cmpScriptUrl: typeof data.cmpScriptUrl === 'string' ? data.cmpScriptUrl : '',
          disabledCategories: Array.isArray(data.disabledCategories) ? data.disabledCategories : [],
          disabledDevices: Array.isArray(data.disabledDevices) ? data.disabledDevices : [],
          placements: Array.isArray(data.placements) ? data.placements : [],
          activeCampaigns: Array.isArray(data.activeCampaigns) ? data.activeCampaigns : [],
        });
      })
      .catch(() => {
        // Keep safe defaults
      });
  }, []);

  // Load Google-certified CMP (Funding Choices) only on production host when configured
  useEffect(() => {
    if (monetizationPublic.cmpScriptUrl && isProductionAdHost()) {
      loadCertifiedCmpScriptOnce(monetizationPublic.cmpScriptUrl);
    }
  }, [monetizationPublic.cmpScriptUrl]);

  // Initialize consent-gated GA4 & re-evaluate when user updates cookie preferences
  useEffect(() => {
    ensureGa4LoadedWithConsent();
    const onConsentChange = () => {
      ensureGa4LoadedWithConsent();
    };
    window.addEventListener(CONSENT_CHANGED_EVENT, onConsentChange);
    return () => window.removeEventListener(CONSENT_CHANGED_EVENT, onConsentChange);
  }, []);

  // Consent-gated first-party pageview tracking (never fires without analytics consent)
  useEffect(() => {
    trackPageView(window.location.pathname, selectedCategory !== 'all' ? selectedCategory : undefined);
  }, [selectedCategory, activeView]);

  // Debounced consent-gated search tracking
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) return;
    const timer = window.setTimeout(() => {
      trackSearchQuery(trimmed);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewsletterStatus(null);
    if (!newsletterEmail.trim() || !newsletterConsent) {
      setNewsletterStatus(
        lang === 'vi'
          ? 'Vui lòng nhập email hợp lệ và tick đồng ý nhận bản tin.'
          : 'Enter a valid email and tick the consent checkbox.',
      );
      return;
    }
    setNewsletterSubmitting(true);
    try {
      const resp = await fetch('/api/vista/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: newsletterEmail.trim(),
          lang,
          consentGiven: true,
          source: 'footer',
        }),
      });
      const body = (await resp.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!resp.ok || !body.ok) {
        setNewsletterStatus(body.error || (lang === 'vi' ? 'Không thể đăng ký lúc này.' : 'Subscription failed.'));
        return;
      }
      setNewsletterEmail('');
      setNewsletterConsent(false);
      setNewsletterStatus(
        lang === 'vi'
          ? 'Đã ghi nhận đăng ký bản tin VISTA24. Cảm ơn bạn!'
          : 'Subscribed to the VISTA24 briefing. Thank you!',
      );
    } catch {
      setNewsletterStatus(lang === 'vi' ? 'Lỗi kết nối.' : 'Network error.');
    } finally {
      setNewsletterSubmitting(false);
    }
  };

  // Theme, Online, Push
  const { preference: themePref, cycleTheme } = useAutoTheme();
  const isOnline = useOnlineStatus();
  const { isSupported: pushSupported, permission: pushPermission, requestPermission, sendNotification } =
    usePushNotifications();

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage((cur) => (cur === msg ? null : cur)), 3800);
  }, []);

  const toggleLang = useCallback(() => {
    setLang((prev) => {
      const next: Lang = prev === 'vi' ? 'en' : 'vi';
      try {
        localStorage.setItem('tm24_lang', next);
      } catch {
        // Ignore
      }
      return next;
    });
  }, []);

  const langRef = useRef<Lang>(lang);
  langRef.current = lang;
  const pushPermissionRef = useRef(pushPermission);
  pushPermissionRef.current = pushPermission;

  // Load CMS articles from Firestore (lazy Firebase runtime — never blocks first paint)
  const fetchCmsArticles = useCallback(async (profile?: UserProfile | null) => {
    try {
      const { lib, firestoreMod } = await getFirebaseRuntime();
      const { db } = lib;
      const { collection, getDocs, limit, orderBy, query, Timestamp, where } = firestoreMod;

      const mapDoc = (d: { id: string; data: () => Record<string, unknown> }): NewsArticle => {
        const data = d.data();
        const pubIso =
          data.publishedAt instanceof Timestamp
            ? data.publishedAt.toDate().toISOString()
            : new Date().toISOString();
        return {
          id: d.id,
          titleVi: String(data.titleVi || ''),
          titleEn: String(data.titleEn || ''),
          summaryVi: String(data.summaryVi || ''),
          summaryEn: String(data.summaryEn || ''),
          contentVi: String(data.contentVi || ''),
          contentEn: String(data.contentEn || ''),
          category: (data.category as CategoryId) || 'thoi-su',
          sourceName: String(data.sourceName || 'TinMới24'),
          sourceUrl: String(data.sourceUrl || ''),
          imageUrl: String(data.imageUrl || ''),
          tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
          status: (data.status as NewsArticle['status']) || 'published',
          isBreaking: Boolean(data.isBreaking),
          isFeatured: Boolean(data.isFeatured),
          aiClassified: Boolean(data.aiClassified),
          authorId: String(data.authorId || ''),
          authorName: String(data.authorName || 'Tòa soạn'),
          viewsCount: Number(data.viewsCount) || 0,
          publishedAt: pubIso,
          origin: 'cms',
        };
      };

      const isEditor = profile ? ROLE_META[profile.role].canModerateAll : false;
      const q = isEditor
        ? query(collection(db, 'articles'), orderBy('publishedAt', 'desc'), limit(60))
        : query(
            collection(db, 'articles'),
            where('status', '==', 'published'),
            orderBy('publishedAt', 'desc'),
            limit(40)
          );
      const snap = await getDocs(q);
      const mergedMap = new Map<string, NewsArticle>();
      for (const d of snap.docs) {
        mergedMap.set(d.id, mapDoc(d));
      }

      // Also fetch Contributor / Author own drafts & pending submissions
      if (profile && !isEditor && ROLE_META[profile.role].canAccessCMS) {
        try {
          const ownSnap = await getDocs(
            query(collection(db, 'articles'), where('authorId', '==', profile.uid), limit(40))
          );
          for (const d of ownSnap.docs) {
            mergedMap.set(d.id, mapDoc(d));
          }
        } catch (ownErr) {
          console.warn('Own drafts load note:', ownErr instanceof Error ? ownErr.message : ownErr);
        }
      }

      const list = Array.from(mergedMap.values()).sort(
        (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
      );
      setCmsArticles(list);
    } catch (err) {
      console.warn('CMS articles load note:', err instanceof Error ? err.message : err);
    }
  }, []);

  // Deferred Firebase Bootstrap: Auth + AdSense + CMS + Redirect completion
  // Scheduled during browser idle time (or immediately if returning from Google redirect)
  // so the ~1.5MB Firebase SDK never delays initial FCP/LCP!
  const redirectCheckedRef = useRef(false);
  useEffect(() => {
    let active = true;
    let unsubscribeAuth: (() => void) | null = null;

    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        interactiveSignInRef.current = false;
        clearPendingRedirectFlagFast();
        setSigningIn(false);
      }
    };
    window.addEventListener('pageshow', handlePageShow);

    const startFirebase = async () => {
      try {
        const { lib, authMod, firestoreMod } = await getFirebaseRuntime();
        if (!active) return;

        const { auth, completeGoogleRedirectSignIn, db } = lib;
        const { onAuthStateChanged } = authMod;
        const { collection, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, Timestamp, updateDoc, where } =
          firestoreMod;

        // Non-blocking AdSense settings load
        getDoc(doc(db, 'settings', 'adsense'))
          .then((snap) => {
            if (!active || !snap.exists()) return;
            const data = snap.data();
            setAdSenseConfig({
              enabled: Boolean(data.enabled),
              publisherId: String(data.publisherId || DEFAULT_ADSENSE_SETTINGS.publisherId),
              testMode: Boolean(data.testMode),
              topBannerSlot: String(data.topBannerSlot || DEFAULT_ADSENSE_SETTINGS.topBannerSlot),
              inFeedSlot: String(data.inFeedSlot || DEFAULT_ADSENSE_SETTINGS.inFeedSlot),
              sidebarSlot: String(data.sidebarSlot || DEFAULT_ADSENSE_SETTINGS.sidebarSlot),
              inArticleSlot: String(data.inArticleSlot || DEFAULT_ADSENSE_SETTINGS.inArticleSlot),
              inFeedFrequency: Number(data.inFeedFrequency) || 4,
              updatedBy: String(data.updatedBy || ''),
            });
          })
          .catch(() => {
            // Keep defaults if offline
          });

        // Non-blocking durable Monetization V1.1 config & active direct campaigns load
        getDoc(doc(db, 'settings', 'monetization'))
          .then((snap) => {
            if (!active || !snap.exists()) return;
            const data = snap.data();
            setMonetizationPublic((prev) => ({
              ...prev,
              globalEnabled: data.globalEnabled !== false,
              autoAdsEnabled: data.autoAdsEnabled !== false,
              cmpEnabled: data.cmpEnabled !== false,
              cmpScriptUrl: typeof data.cmpScriptUrl === 'string' ? data.cmpScriptUrl : prev.cmpScriptUrl,
              disabledCategories: Array.isArray(data.disabledCategories)
                ? data.disabledCategories.map((c: unknown) => String(c))
                : prev.disabledCategories,
              disabledDevices: Array.isArray(data.disabledDevices)
                ? data.disabledDevices.filter(
                    (d: unknown): d is 'desktop' | 'mobile' | 'tablet' =>
                      d === 'desktop' || d === 'mobile' || d === 'tablet',
                  )
                : prev.disabledDevices,
              placements: Array.isArray(data.placements) ? (data.placements as AdPlacementConfig[]) : prev.placements,
            }));
          })
          .catch(() => {
            // Keep server/default values if offline
          });

        getDocs(query(collection(db, 'adCampaigns'), where('status', '==', 'active'), limit(25)))
          .then((snap) => {
            if (!active || snap.empty) return;
            const nowMs = Date.now();
            const live: ActiveDirectCampaignLite[] = [];
            snap.docs.forEach((d) => {
              const c = d.data();
              const startDate = String(c.startDate || '');
              const endDate = String(c.endDate || '');
              if (startDate) {
                const sMs = Date.parse(startDate);
                if (!Number.isNaN(sMs) && nowMs < sMs) return;
              }
              if (endDate) {
                const eMs = Date.parse(endDate);
                if (!Number.isNaN(eMs) && nowMs > eMs + 24 * 60 * 60 * 1000 - 1) return;
              }
              live.push({
                id: String(c.id || d.id),
                advertiserName: String(c.advertiserName || 'Sponsor'),
                title: String(c.title || ''),
                type: c.type === 'sponsored_article' ? 'sponsored_article' : 'banner',
                placementId: c.placementId,
                imageUrl: String(c.imageUrl || ''),
                targetUrl: String(c.targetUrl || ''),
                sponsorLabel: String(c.sponsorLabel || 'Tài trợ / Sponsored'),
                summary: String(c.summary || ''),
                categories: Array.isArray(c.categories) ? c.categories.map((x: unknown) => String(x)) : [],
                startDate,
                endDate,
              });
            });
            setMonetizationPublic((prev) => ({
              ...prev,
              activeCampaigns: live,
            }));
          })
          .catch(() => {
            // Keep server/default values if offline
          });

        // Complete Google Sign-In redirect flow on Mobile Chrome / Safari / PWA
        if (!redirectCheckedRef.current) {
          redirectCheckedRef.current = true;
          completeGoogleRedirectSignIn()
            .then((outcome) => {
              if (!active) return;
              interactiveSignInRef.current = false;
              clearPendingRedirectFlagFast();
              setSigningIn(false);
              if (outcome.status === 'signed_in') {
                setAuthError(null);
                setAuthRetryPreferPopup(false);
                showToast(langRef.current === 'vi' ? 'Đăng nhập Google thành công!' : 'Signed in with Google!');
              } else if (outcome.status === 'partitioned_fallback') {
                const msg =
                  langRef.current === 'vi'
                    ? 'Trình duyệt chặn cookie chuyển hướng. Bấm "Thử lại bằng cửa sổ" để đăng nhập trực tiếp.'
                    : 'Browser blocked redirect cookies. Tap "Retry with popup" to sign in directly.';
                setAuthError(msg);
                setAuthRetryPreferPopup(true);
                showToast(msg);
              } else if (outcome.status === 'error') {
                setAuthError(outcome.message);
                setAuthRetryPreferPopup(true);
                showToast(outcome.message);
              }
            })
            .catch(() => {
              if (!active) return;
              interactiveSignInRef.current = false;
              clearPendingRedirectFlagFast();
              setSigningIn(false);
            });
        }

        const syncUser = async (fbUser: FirebaseUser | null) => {
          if (!active) return;
          if (!fbUser) {
            setUserProfile(null);
            setAuthReady(true);
            void fetchCmsArticles(null);
            return;
          }

          // P0 fix: Auth succeeded — immediately unlock UI so Firestore latency NEVER hangs login!
          interactiveSignInRef.current = false;
          clearPendingRedirectFlagFast();
          setSigningIn(false);
          setAuthError(null);
          setAuthRetryPreferPopup(false);

          const userRef = doc(db, 'users', fbUser.uid);
          const profileCacheKey = `tm24_user_profile_${fbUser.uid}`;
          const isBootstrappedSuperAdmin =
            Boolean(fbUser.emailVerified && fbUser.email) &&
            SUPER_ADMIN_EMAILS.some((e) => e.toLowerCase() === fbUser.email!.toLowerCase());

          // Safe immediate profile: lowest role ('subscriber') unless verified owner or cached matching uid
          let immediateRole: UserRole = isBootstrappedSuperAdmin ? 'super_admin' : 'subscriber';
          let cachedProfile: UserProfile | null = null;
          try {
            const cachedRaw = localStorage.getItem(profileCacheKey);
            if (cachedRaw) {
              const parsed = JSON.parse(cachedRaw) as UserProfile;
              if (parsed && parsed.uid === fbUser.uid) {
                cachedProfile = parsed;
                // Preserve cached role transiently only if email is verified (server & rules still enforce RBAC)
                if (fbUser.emailVerified && parsed.role) {
                  immediateRole = isBootstrappedSuperAdmin ? 'super_admin' : parsed.role;
                }
              }
            }
          } catch {
            // Ignore cache parse issues
          }

          const immediateProfile: UserProfile = {
            uid: fbUser.uid,
            email: fbUser.email || cachedProfile?.email || '',
            displayName: fbUser.displayName || cachedProfile?.displayName || fbUser.email?.split('@')[0] || 'Độc giả',
            photoURL: fbUser.photoURL || cachedProfile?.photoURL || '',
            role: immediateRole,
            preferredLang: cachedProfile?.preferredLang === 'en' ? 'en' : langRef.current,
            pushEnabled: Boolean(cachedProfile?.pushEnabled),
          };
          setUserProfile(immediateProfile);
          setAuthReady(true);

          // Reconcile authoritative profile & role from Firestore with a strict 6s timeout
          let resolvedProfile: UserProfile = immediateProfile;
          try {
            const existingSnap = await withAuthTimeout(
              getDoc(userRef),
              6000,
              'firestore_profile_timeout',
            );

            if (existingSnap.exists()) {
              const data = existingSnap.data();
              let resolvedRole: UserRole = (data.role as UserRole) || 'subscriber';

              if (isBootstrappedSuperAdmin && resolvedRole !== 'super_admin') {
                try {
                  await withAuthTimeout(
                    updateDoc(userRef, {
                      role: 'super_admin',
                      updatedAt: serverTimestamp(),
                    }),
                    5000,
                    'firestore_upgrade_timeout',
                  );
                  resolvedRole = 'super_admin';
                } catch (upgradeErr) {
                  console.warn('Super Admin auto-upgrade retry note:', upgradeErr);
                  resolvedRole = 'super_admin';
                }
              }

              resolvedProfile = {
                uid: fbUser.uid,
                email: String(data.email || fbUser.email || ''),
                displayName: String(data.displayName || fbUser.displayName || 'Độc giả'),
                photoURL: String(data.photoURL || fbUser.photoURL || ''),
                role: resolvedRole,
                preferredLang: data.preferredLang === 'en' ? 'en' : 'vi',
                pushEnabled: Boolean(data.pushEnabled),
              };
            } else if (fbUser.emailVerified && fbUser.email) {
              const initialRole: UserRole = isBootstrappedSuperAdmin ? 'super_admin' : 'subscriber';
              const newDoc = {
                uid: fbUser.uid,
                email: fbUser.email.slice(0, 254),
                displayName: (fbUser.displayName || fbUser.email.split('@')[0] || 'Độc giả').slice(0, 100),
                photoURL: (fbUser.photoURL || '').slice(0, 500),
                role: initialRole,
                preferredLang: langRef.current,
                pushEnabled: false,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              };
              await withAuthTimeout(setDoc(userRef, newDoc), 6000, 'firestore_create_timeout');
              resolvedProfile = {
                uid: newDoc.uid,
                email: newDoc.email,
                displayName: newDoc.displayName,
                photoURL: newDoc.photoURL,
                role: newDoc.role,
                preferredLang: newDoc.preferredLang,
                pushEnabled: newDoc.pushEnabled,
              };
            }

            try {
              localStorage.setItem(profileCacheKey, JSON.stringify(resolvedProfile));
            } catch {
              // Ignore storage quota errors
            }
          } catch (err) {
            console.warn(
              'User profile sync deferred (keeping verified auth session):',
              err instanceof Error ? err.message : String(err),
            );
          }

          if (!active) return;
          setUserProfile(resolvedProfile);
          void fetchCmsArticles(resolvedProfile);

          if (active) {
            try {
              const hSnap = await withAuthTimeout(
                getDocs(query(collection(db, 'users', fbUser.uid, 'history'), orderBy('readAt', 'desc'), limit(40))),
                6000,
                'firestore_history_timeout',
              );
              const remoteHistory: ReadingHistoryRecord[] = hSnap.docs.map((d) => {
                const data = d.data();
                const readIso =
                  data.readAt instanceof Timestamp ? data.readAt.toDate().toISOString() : new Date().toISOString();
                return {
                  articleId: d.id,
                  titleVi: String(data.titleVi || ''),
                  titleEn: String(data.titleEn || ''),
                  category: (data.category as CategoryId) || 'thoi-su',
                  sourceName: String(data.sourceName || ''),
                  imageUrl: String(data.imageUrl || ''),
                  isBookmarked: Boolean(data.isBookmarked),
                  savedOffline: Boolean(data.savedOffline),
                  readAt: readIso,
                };
              });
              if (remoteHistory.length > 0 && active) {
                setHistory(remoteHistory);
                saveLocalHistory(remoteHistory);
              }
            } catch (err) {
              console.warn('History load note:', err instanceof Error ? err.message : err);
            }
          }
        };

        unsubscribeAuth = onAuthStateChanged(auth, (fbUser) => {
          void syncUser(fbUser);
        });
      } catch (err) {
        console.warn('Firebase deferred boot note:', err instanceof Error ? err.message : err);
        resetFirebaseRuntimeCache();
        interactiveSignInRef.current = false;
        clearPendingRedirectFlagFast();
        if (active) {
          setSigningIn(false);
          setAuthReady(true);
        }
      }
    };

    const isPendingRedirect = hasPendingRedirectSignInFast();
    let idleId: number | null = null;
    let timerId: ReturnType<typeof setTimeout> | null = null;

    if (isPendingRedirect) {
      void startFirebase();
    } else if (typeof globalThis.requestIdleCallback === 'function') {
      idleId = globalThis.requestIdleCallback(() => void startFirebase(), { timeout: 1400 });
    } else {
      timerId = globalThis.setTimeout(() => void startFirebase(), 600);
    }

    return () => {
      active = false;
      window.removeEventListener('pageshow', handlePageShow);
      if (idleId !== null && typeof globalThis.cancelIdleCallback === 'function') {
        globalThis.cancelIdleCallback(idleId);
      }
      if (timerId !== null) globalThis.clearTimeout(timerId);
      if (unsubscribeAuth) unsubscribeAuth();
    };
  }, [fetchCmsArticles, showToast]);

  // Fetch live Vietnamese RSS feeds from Express backend
  const fetchLiveFeeds = useCallback(
    async (force = false) => {
      setSyncingFeed(true);
      setFeedError(null);
      try {
        const res = await fetch(`/api/news/live${force ? '?force=1' : ''}`);
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) {
          throw new Error(
            `API tin tức phản hồi không hợp lệ (HTTP ${res.status}). Vui lòng redeploy bản mới nhất lên Vercel.`
          );
        }
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Không thể tải nguồn tin RSS.');
        }
        const incoming: NewsArticle[] = (data.articles || []).map((a: Record<string, unknown>) => ({
          id: String(a.id || ''),
          titleVi: String(a.titleVi || ''),
          titleEn: String(a.titleEn || ''),
          summaryVi: String(a.summaryVi || ''),
          summaryEn: String(a.summaryEn || ''),
          contentVi: String(a.contentVi || ''),
          contentEn: String(a.contentEn || ''),
          category: (a.category as CategoryId) || 'thoi-su',
          sourceName: String(a.sourceName || 'VnExpress'),
          sourceUrl: String(a.sourceUrl || ''),
          imageUrl: String(a.imageUrl || ''),
          tags: Array.isArray(a.tags) ? a.tags.map(String) : [],
          status: 'published',
          isBreaking: Boolean(a.isBreaking),
          isFeatured: Boolean(a.isFeatured),
          aiClassified: Boolean(a.aiClassified),
          authorId: 'rss-aggregator',
          authorName: String(a.sourceName || 'Báo chí VN'),
          viewsCount: Number(a.viewsCount) || 0,
          publishedAt: typeof a.publishedAt === 'string' ? a.publishedAt : '',
          origin: 'rss',
        }));

        setLiveRssArticles(incoming);
        cacheFeedLocally(incoming);

        if (force) {
          showToast(
            langRef.current === 'vi'
              ? `Đã cập nhật ${incoming.length} tin mới nhất từ các báo lớn tại Việt Nam.`
              : `Synced ${incoming.length} latest dispatches from Vietnamese press.`
          );
          if (pushPermissionRef.current === 'granted' && incoming[0]) {
            void sendNotification('TinMới24 · Tin nóng mới cập nhật', incoming[0].titleVi);
          }
        }
      } catch (err) {
        const fallback = loadCachedFeedLocally();
        if (fallback.length > 0) {
          setLiveRssArticles(fallback);
        }
        setFeedError(err instanceof Error ? err.message : 'Lỗi tải tin tức');
      } finally {
        setLoadingFeed(false);
        setSyncingFeed(false);
      }
    },
    [sendNotification, showToast]
  );

  const lastHomeRefreshRef = useRef<number>(Date.now());

  useEffect(() => {
    lastHomeRefreshRef.current = Date.now();
    void fetchLiveFeeds(false);
  }, [fetchLiveFeeds]);

  // Auto-refresh homepage news & CMS feed every 5 minutes (and on tab focus after 2+ mins)
  useEffect(() => {
    const AUTO_REFRESH_MS = 5 * 60 * 1000;
    const FOCUS_STALE_MS = 2 * 60 * 1000;

    const triggerRefresh = () => {
      if (activeView !== 'home' || selectedArticle) return;
      if (document.visibilityState !== 'visible') return;
      lastHomeRefreshRef.current = Date.now();
      void fetchLiveFeeds(false);
      void fetchCmsArticles(userProfile);
    };

    const intervalId = window.setInterval(triggerRefresh, AUTO_REFRESH_MS);

    const onVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastHomeRefreshRef.current >= FOCUS_STALE_MS) {
        triggerRefresh();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [activeView, selectedArticle, fetchLiveFeeds, fetchCmsArticles, userProfile]);

  // Fetch isolated native RSS + published editions for TH and ID (ZERO VN mixing!)
  const fetchRegionalMarketFeed = useCallback(
    async (marketCode: MarketCode, scope: 'all' | 'national' | 'local' = 'all') => {
      if (marketCode === 'VN') return;
      setRegionalLoading(true);
      try {
        const [rssRes, edRes] = await Promise.all([
          fetch(
            `/api/vista/regional-feed?countryCode=${encodeURIComponent(marketCode)}&scope=${encodeURIComponent(scope)}&limit=200`,
          ),
          fetch(
            `/api/content-studio?publishedOnly=true&countryCode=${encodeURIComponent(marketCode)}`,
          ).catch(() => null),
        ]);
        const validCategories = new Set<string>(CATEGORIES.map((c) => c.id));
        const expectedLang = marketCode === 'TH' ? 'th' : 'id';

        const rssCt = rssRes.headers.get('content-type') || '';
        if (rssRes.ok && rssCt.includes('application/json')) {
          const data = await rssRes.json();
          const items = Array.isArray(data.items) ? data.items : [];
          const mapped: NewsArticle[] = items
            .filter(
              (a: Record<string, unknown>) =>
                a.countryCode === marketCode &&
                typeof a.url === 'string' &&
                /^https?:\/\//i.test(a.url),
            )
            .map((a: Record<string, unknown>) => {
              const rawCat = String(a.category || 'thoi-su');
              const category: CategoryId = validCategories.has(rawCat)
                ? (rawCat as CategoryId)
                : 'thoi-su';
              const rawImg = typeof a.imageUrl === 'string' ? a.imageUrl.trim() : '';
              const safeImg = /^https?:\/\//i.test(rawImg) ? rawImg : '';
              const locality = String(a.locality || '');
              const scopeLabel = String(a.scope || 'national');
              const outlet = String(a.outlet || a.domain || '');
              return {
                id: String(a.id || ''),
                titleVi: String(a.title || ''),
                titleEn: String(a.title || ''),
                summaryVi: String(a.excerpt || ''),
                summaryEn: String(a.excerpt || ''),
                contentVi: String(a.excerpt || ''),
                contentEn: String(a.excerpt || ''),
                category,
                sourceName: outlet,
                sourceUrl: String(a.url || ''),
                imageUrl: safeImg,
                tags: [scopeLabel, locality, outlet].filter(Boolean),
                status: 'published' as const,
                isBreaking: Boolean(a.isBreaking),
                isFeatured: Boolean(a.isFeatured),
                aiClassified: false,
                authorId: 'regional-rss',
                authorName: String(a.author || outlet),
                viewsCount: 0,
                publishedAt: typeof a.publishedAt === 'string' ? a.publishedAt : '',
                origin: 'rss' as const,
              };
            });
          setRegionalRssArticles(mapped);
          const rd = data.readiness || {};
          setRegionalMeta({
            freshness: (data.freshness || rd.freshness || (mapped.length > 0 ? 'fresh' : 'empty')) as
              | 'fresh'
              | 'stale'
              | 'empty',
            cacheAgeSec:
              typeof data.cacheAgeSec === 'number'
                ? data.cacheAgeSec
                : typeof rd.cacheAgeSec === 'number'
                  ? rd.cacheAgeSec
                  : null,
            healthyFeedCount: Number(rd.healthyFeedCount || 0),
            totalFeedCount: Number(rd.totalFeedCount || 0),
            verifiedArticleCount: Number(rd.verifiedArticleCount || mapped.length),
          });
        }

        if (edRes && edRes.ok) {
          const edData = await edRes.json();
          const editions = Array.isArray(edData.items) ? edData.items : [];
          const mappedEd: NewsArticle[] = editions
            .filter((e: Record<string, unknown>) => e.countryCode === marketCode && e.language === expectedLang)
            .map((e: Record<string, unknown>) => {
              const rawCat = String(e.category || 'thoi-su');
              const category: CategoryId = validCategories.has(rawCat)
                ? (rawCat as CategoryId)
                : 'thoi-su';
              const sources = Array.isArray(e.sources) ? (e.sources as Record<string, unknown>[]) : [];
              const firstSrc = sources[0];
              const summary = String(e.leadSummary || e.impact || '');
              const body = [
                e.leadSummary,
                Array.isArray(e.keyFacts) ? e.keyFacts.join('\n') : '',
                e.context,
                e.impact,
              ]
                .filter(Boolean)
                .join('\n\n');
              return {
                id: String(e.id || ''),
                titleVi: String(e.headline || ''),
                titleEn: String(e.headline || ''),
                summaryVi: summary,
                summaryEn: summary,
                contentVi: body,
                contentEn: body,
                category,
                sourceName: 'VISTA24',
                sourceUrl: typeof firstSrc?.url === 'string' && /^https?:\/\//i.test(firstSrc.url) ? firstSrc.url : '',
                imageUrl: '',
                tags: ['VISTA24', String(e.locality || '')].filter(Boolean),
                status: 'published' as const,
                isBreaking: false,
                isFeatured: true,
                aiClassified: false,
                authorId: 'vista24-editorial',
                authorName: 'VISTA24',
                viewsCount: 0,
                publishedAt: typeof e.publishedAt === 'string' ? e.publishedAt : '',
                origin: 'cms' as const,
              };
            });
          setRegionalPublishedArticles(mappedEd);
        } else {
          setRegionalPublishedArticles([]);
        }
      } catch {
        setRegionalMeta((prev) => prev || { freshness: 'empty', cacheAgeSec: null, healthyFeedCount: 0, totalFeedCount: 0, verifiedArticleCount: 0 });
      } finally {
        setRegionalLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (activeMarket === 'VN') return;
    setRegionalRssArticles([]);
    setRegionalPublishedArticles([]);
    void fetchRegionalMarketFeed(activeMarket, regionalScope);
  }, [activeMarket, regionalScope, fetchRegionalMarketFeed]);

  // Combine published CMS articles + live RSS articles per activeMarket (STRICT country isolation!)
  const mergedArticles = useMemo(() => {
    if (activeMarket !== 'VN') {
      const map = new Map<string, NewsArticle>();
      for (const ed of regionalPublishedArticles) {
        if (ed.id) map.set(ed.id, ed);
      }
      for (const rss of regionalRssArticles) {
        if (rss.id && !map.has(rss.id)) {
          map.set(rss.id, rss);
        }
      }
      return Array.from(map.values()).sort(
        (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
      );
    }
    const publishedCms = cmsArticles.filter((a) => a.status === 'published');
    const map = new Map<string, NewsArticle>();
    for (const art of publishedCms) {
      map.set(art.id, art);
    }
    for (const rss of liveRssArticles) {
      if (!map.has(rss.id)) {
        map.set(rss.id, rss);
      }
    }
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    );
  }, [activeMarket, regionalPublishedArticles, regionalRssArticles, cmsArticles, liveRssArticles]);

  const pushSeoPath = useCallback((nextPath: string, replace = false) => {
    if (typeof window === 'undefined') return;
    try {
      const current = `${window.location.pathname}${window.location.search}`;
      if (current === nextPath) return;
      if (replace) {
        window.history.replaceState({}, '', nextPath);
      } else {
        window.history.pushState({}, '', nextPath);
      }
    } catch {
      // Ignore History API restrictions in sandboxed environments
    }
  }, []);

  // Deep link support for clean SEO paths (/tin/<slug>--<id>) and legacy (?article=<id>)
  const initialDeepLinkResolvedRef = useRef(false);
  useEffect(() => {
    if (mergedArticles.length === 0 || initialDeepLinkResolvedRef.current) return;
    const parsed = parseSeoLocation(window.location.pathname, window.location.search);
    if (parsed.articleId) {
      const target = mergedArticles.find((a) => a.id === parsed.articleId) || offlineVault[parsed.articleId];
      if (target) {
        initialDeepLinkResolvedRef.current = true;
        setSelectedArticle(target);
        // Normalize legacy ?article= URL into clean shareable /tin/<slug>--<id>
        pushSeoPath(buildArticleSeoPath(target), true);
      }
    } else {
      initialDeepLinkResolvedRef.current = true;
    }
  }, [mergedArticles, offlineVault, pushSeoPath]);

  const handleSelectMarket = useCallback(
    (code: MarketCode) => {
      saveMarketPreference(code);
      setActiveMarket(code);
      setSelectedArticle(null);
      setReaderZenMode(false);
      setActiveView('home');
      setFeedMode('all');
      setSelectedCategory('all');
      setSelectedSource('all');
      setSearchQuery('');
      setActiveWatchKeyword(null);
      setLocalOnly(false);
      setRegionalScope('all');
      if (typeof document !== 'undefined') {
        document.documentElement.lang = MARKET_CONFIGS[code].htmlLang;
      }
      pushSeoPath(buildMarketPath(code));
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [pushSeoPath],
  );

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang =
        activeMarket === 'VN' ? (lang === 'en' ? 'en' : 'vi') : MARKET_CONFIGS[activeMarket].htmlLang;
    }
  }, [activeMarket, lang]);

  // Native Browser Back / Forward navigation sync for clean SEO URLs & market routes
  useEffect(() => {
    const onPopState = () => {
      const parsed = parseSeoLocation(window.location.pathname, window.location.search);
      const pathMarket = parseMarketFromPath(window.location.pathname);
      if (pathMarket) {
        setActiveMarket(pathMarket);
      }
      if (parsed.articleId) {
        const target = mergedArticles.find((a) => a.id === parsed.articleId) || offlineVault[parsed.articleId] || null;
        setSelectedArticle(target);
      } else if (parsed.specialRoute) {
        setSelectedArticle(null);
        setReaderZenMode(false);
        setActiveView(parsed.specialRoute);
      } else {
        setSelectedArticle(null);
        setReaderZenMode(false);
        setActiveView('home');
        setFeedMode('all');
        setSelectedCategory(parsed.category || 'all');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [mergedArticles, offlineVault]);

  // Smooth sliding crimson indicator tracking active tab in the sticky Main Category Menu
  const activeMenuTabKey =
    activeView !== 'home'
      ? ''
      : selectedArticle
        ? selectedArticle.category
        : feedMode === 'myfeed'
          ? 'myfeed'
          : selectedCategory;

  const updateCategoryIndicator = useCallback(() => {
    const strip = categoryStripRef.current;
    const activeEl = activeMenuTabKey ? categoryTabRefs.current.get(activeMenuTabKey) : undefined;
    if (!strip || !activeEl) {
      setMenuIndicator((prev) => (prev.ready ? { ...prev, ready: false } : prev));
      return;
    }
    const left = activeEl.offsetLeft;
    const width = activeEl.offsetWidth;
    setMenuIndicator({ left, width, ready: width > 0 });
  }, [activeMenuTabKey]);

  useLayoutEffect(() => {
    updateCategoryIndicator();
    const onResize = () => updateCategoryIndicator();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [updateCategoryIndicator, lang, selectedArticle, activeView]);

  // Close Desktop Tools popover on outside click
  useEffect(() => {
    if (!showDesktopToolsMenu) return;
    const onPointerDown = (e: MouseEvent) => {
      if (desktopToolsRef.current && !desktopToolsRef.current.contains(e.target as Node)) {
        setShowDesktopToolsMenu(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [showDesktopToolsMenu]);

  // Dynamic Runtime SEO: update <title>, meta description, canonical, OpenGraph & NewsArticle/ItemList JSON-LD
  useEffect(() => {
    const visibleList =
      selectedCategory === 'all'
        ? mergedArticles
        : mergedArticles.filter((a) => a.category === selectedCategory);
    applyDynamicSeo({
      article: selectedArticle,
      category: selectedCategory,
      lang,
      searchQuery,
      visibleArticles: visibleList,
      marketCode: activeMarket,
    });
  }, [selectedArticle, selectedCategory, lang, searchQuery, mergedArticles, activeMarket]);

  // Available newspaper sources with counts (starred favorite sources sorted first)
  const sourceStats = useMemo(() => {
    const counts = new Map<string, number>();
    const pool =
      feedMode === 'all' && selectedCategory !== 'all'
        ? mergedArticles.filter((a) => a.category === selectedCategory)
        : mergedArticles;
    for (const a of pool) {
      if (a.sourceName) {
        counts.set(a.sourceName, (counts.get(a.sourceName) || 0) + 1);
      }
    }
    const favSet = new Set(favoriteSources);
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count, isFav: favSet.has(name) }))
      .sort((a, b) => Number(b.isFav) - Number(a.isFav) || b.count - a.count || a.name.localeCompare(b.name));
  }, [mergedArticles, feedMode, selectedCategory, favoriteSources]);

  const availableSources = useMemo(() => {
    const set = new Set<string>();
    mergedArticles.forEach((a) => {
      if (a.sourceName) set.add(a.sourceName);
    });
    return Array.from(set).sort();
  }, [mergedArticles]);

  const handleToggleFavoriteSource = useCallback((sourceName: string) => {
    setFavoriteSources((prev) => {
      const exists = prev.includes(sourceName);
      const next = exists ? prev.filter((s) => s !== sourceName) : [sourceName, ...prev];
      try {
        localStorage.setItem(FAV_SOURCES_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const handleToggleQuickSummary = useCallback(
    (article: NewsArticle) => {
      const nextOpen = !expandedQuickSummaries[article.id];
      setExpandedQuickSummaries((prev) => ({ ...prev, [article.id]: nextOpen }));
      if (!nextOpen) return;

      // 1. Instant 0ms local 3-bullet summary (or cached digest from localStorage)
      const existing = quickSummaryCache[article.id];
      if (existing && (existing.ai || existing.loading)) return;

      try {
        const cachedDigestRaw = localStorage.getItem(`tm24_digest_${article.id}`);
        if (cachedDigestRaw) {
          const parsed = JSON.parse(cachedDigestRaw) as { bulletsVi?: string[]; bulletsEn?: string[] };
          if (Array.isArray(parsed.bulletsVi) && parsed.bulletsVi.length > 0) {
            setQuickSummaryCache((prev) => ({
              ...prev,
              [article.id]: {
                bulletsVi: parsed.bulletsVi!,
                bulletsEn: parsed.bulletsEn?.length ? parsed.bulletsEn : parsed.bulletsVi!,
                ai: true,
                loading: false,
              },
            }));
            return;
          }
        }
      } catch {
        // ignore
      }

      const instantVi = buildInstantLocalSummaryBullets(article, 'vi');
      const instantEn = buildInstantLocalSummaryBullets(article, 'en');
      setQuickSummaryCache((prev) => ({
        ...prev,
        [article.id]: { bulletsVi: instantVi, bulletsEn: instantEn, loading: true, ai: false },
      }));

      // 2. Non-blocking upgrade via /api/ai/summarize
      void (async () => {
        try {
          const res = await fetch('/api/ai/summarize', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              titleVi: article.titleVi,
              summaryVi: article.summaryVi,
              contentVi: article.contentVi,
            }),
          });
          if (!res.ok) throw new Error('summary unavailable');
          const data = (await res.json()) as { bulletsVi?: string[]; bulletsEn?: string[] };
          if (Array.isArray(data.bulletsVi) && data.bulletsVi.length > 0) {
            try {
              localStorage.setItem(`tm24_digest_${article.id}`, JSON.stringify(data));
            } catch {
              // ignore
            }
            setQuickSummaryCache((prev) => ({
              ...prev,
              [article.id]: {
                bulletsVi: data.bulletsVi!,
                bulletsEn: data.bulletsEn?.length ? data.bulletsEn : instantEn,
                loading: false,
                ai: true,
              },
            }));
            return;
          }
        } catch {
          // Keep clean instant local summary
        }
        setQuickSummaryCache((prev) => ({
          ...prev,
          [article.id]: { ...(prev[article.id] || { bulletsVi: instantVi, bulletsEn: instantEn }), loading: false },
        }));
      })();
    },
    [expandedQuickSummaries, quickSummaryCache]
  );

  // Helper for crawlable SEO <a> links that preserve Cmd/Ctrl+click & right-click copy URL
  const handleSeoHrefClick = useCallback((e: React.MouseEvent<HTMLAnchorElement>, action: () => void) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    action();
  }, []);

  // Articles matching My Feed (Followed Categories / Sources / Keywords)
  const myFeedArticles = useMemo(() => {
    const hasFilter =
      myFeedPrefs.categories.length > 0 ||
      myFeedPrefs.sources.length > 0 ||
      myFeedPrefs.keywords.length > 0;
    if (!hasFilter) return mergedArticles;
    return mergedArticles.filter((art) => {
      const catMatch = myFeedPrefs.categories.includes(art.category);
      const srcMatch = myFeedPrefs.sources.includes(art.sourceName);
      const hay = `${art.titleVi} ${art.titleEn} ${art.summaryVi} ${art.tags.join(' ')}`.toLowerCase();
      const kwMatch = myFeedPrefs.keywords.some((kw) => hay.includes(kw.toLowerCase()));
      return catMatch || srcMatch || kwMatch;
    });
  }, [mergedArticles, myFeedPrefs]);

  // Auto-clustered Hot Unfolding Event Timelines strictly scoped to the active market & locale
  const eventClusters = useMemo(
    () => buildEventClusters(mergedArticles, 7, uiLocale),
    [mergedArticles, uiLocale],
  );

  const handleAddWatchKeyword = useCallback(
    (kw: string) => {
      const updated = saveWatchlistKeywords([kw, ...watchlistKeywords]);
      setWatchlistKeywords(updated);
      showToast(
        lang === 'vi'
          ? `Đã thêm từ khóa theo dõi "#${kw.trim()}".`
          : `Now tracking keyword "#${kw.trim()}".`
      );
    },
    [watchlistKeywords, lang, showToast]
  );

  const handleRemoveWatchKeyword = useCallback(
    (kw: string) => {
      const updated = saveWatchlistKeywords(watchlistKeywords.filter((item) => item !== kw));
      setWatchlistKeywords(updated);
    },
    [watchlistKeywords]
  );

  // Filtered articles for main feed
  const filteredArticles = useMemo(() => {
    const base = feedMode === 'myfeed' ? myFeedArticles : mergedArticles;
    const q = searchQuery.trim().toLowerCase();
    return base.filter((art) => {
      if (feedMode === 'all' && selectedCategory !== 'all' && art.category !== selectedCategory) return false;
      if (selectedSource !== 'all' && art.sourceName !== selectedSource) return false;
      if (localOnly && !articleMatchesLocalCity(art, selectedCityId)) return false;
      if (activeWatchKeyword === '__ALL_WATCHLIST__') {
        if (!watchlistKeywords.some((kw) => articleMatchesKeyword(art, kw))) return false;
      } else if (activeWatchKeyword) {
        if (!articleMatchesKeyword(art, activeWatchKeyword)) return false;
      }
      if (q) {
        const hay = `${art.titleVi} ${art.titleEn} ${art.summaryVi} ${art.sourceName} ${art.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    feedMode,
    mergedArticles,
    myFeedArticles,
    selectedCategory,
    selectedSource,
    localOnly,
    selectedCityId,
    activeWatchKeyword,
    watchlistKeywords,
    searchQuery,
  ]);

  // Automatic Turbo VI -> EN headline translation whenever user switches to EN mode on VN market
  const enTranslatingIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (activeMarket !== 'VN' || lang !== 'en' || filteredArticles.length === 0) return;

    const cachedMap = loadCachedEnHeadlines();
    const visibleSlice = filteredArticles.slice(0, 18);
    const fromCacheHits: Record<string, { titleEn: string; summaryEn: string }> = {};
    const toTranslate: NewsArticle[] = [];

    for (const art of visibleSlice) {
      if (art.titleEn && art.titleEn.trim().length > 4) continue;
      if (cachedMap[art.id]?.titleEn) {
        fromCacheHits[art.id] = cachedMap[art.id];
      } else if (!enTranslatingIdsRef.current.has(art.id)) {
        toTranslate.push(art);
      }
    }

    if (Object.keys(fromCacheHits).length > 0) {
      setLiveRssArticles((prev) =>
        prev.map((a) =>
          fromCacheHits[a.id]
            ? { ...a, titleEn: fromCacheHits[a.id].titleEn, summaryEn: fromCacheHits[a.id].summaryEn }
            : a
        )
      );
    }

    if (toTranslate.length === 0) return;
    toTranslate.forEach((a) => enTranslatingIdsRef.current.add(a.id));

    let cancelled = false;
    const runFastBatch = async () => {
      try {
        const res = await fetch('/api/ai/translate-headlines', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            articles: toTranslate.map((a) => ({
              id: a.id,
              titleVi: a.titleVi,
              summaryVi: a.summaryVi,
            })),
          }),
        });
        const ct = res.headers.get('content-type') || '';
        if (!res.ok || !ct.includes('application/json') || cancelled) return;
        const data = (await res.json()) as {
          translations?: { id: string; titleEn: string; summaryEn: string }[];
        };
        if (cancelled || !Array.isArray(data.translations) || data.translations.length === 0) return;

        const freshMap = { ...loadCachedEnHeadlines() };
        const byId = new Map<string, { titleEn: string; summaryEn: string }>();
        for (const tr of data.translations) {
          if (tr.id && tr.titleEn) {
            const entry = { titleEn: tr.titleEn, summaryEn: tr.summaryEn || tr.titleEn };
            byId.set(tr.id, entry);
            freshMap[tr.id] = entry;
          }
        }
        saveCachedEnHeadlines(freshMap);
        setLiveRssArticles((prev) => {
          const updated = prev.map((a) => {
            const hit = byId.get(a.id);
            return hit ? { ...a, titleEn: hit.titleEn, summaryEn: hit.summaryEn } : a;
          });
          cacheFeedLocally(updated);
          return updated;
        });
      } catch {
        // Release ids on transient error so retry is possible
        toTranslate.forEach((a) => enTranslatingIdsRef.current.delete(a.id));
      }
    };
    void runFastBatch();
    return () => {
      cancelled = true;
    };
  }, [lang, filteredArticles]);

  // Run Gemini AI Batch Classification & Bilingual EN Translation
  const handleRunAiClassification = async () => {
    const batch = liveRssArticles.filter((a) => !a.aiClassified).slice(0, 10);
    const targetBatch = batch.length > 0 ? batch : liveRssArticles.slice(0, 8);
    if (targetBatch.length === 0) return;

    setClassifyingAI(true);
    setFeedError(null);
    try {
      const res = await fetch('/api/ai/classify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ articles: targetBatch }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'AI không thể phân loại bài viết.');
      }

      const byId = new Map<
        string,
        { category: CategoryId; tags: string[]; titleEn: string; summaryEn: string; isBreaking: boolean }
      >();
      for (const item of data.classified || []) {
        byId.set(item.id, item);
      }

      setLiveRssArticles((prev) => {
        const updated = prev.map((a) => {
          const aiRes = byId.get(a.id);
          if (!aiRes) return a;
          return {
            ...a,
            category: aiRes.category || a.category,
            tags: aiRes.tags?.length ? aiRes.tags.slice(0, 5) : a.tags,
            titleEn: aiRes.titleEn || a.titleEn,
            summaryEn: aiRes.summaryEn || a.summaryEn,
            contentEn: aiRes.summaryEn || a.contentEn,
            isBreaking: typeof aiRes.isBreaking === 'boolean' ? aiRes.isBreaking : a.isBreaking,
            aiClassified: true,
          };
        });
        cacheFeedLocally(updated);
        return updated;
      });

      showToast(
        lang === 'vi'
          ? `AI đã phân loại chính xác và dịch song ngữ ${byId.size} bài báo.`
          : `AI classified and translated ${byId.size} news stories.`
      );
    } catch (err) {
      setFeedError(err instanceof Error ? err.message : 'Lỗi phân loại AI');
    } finally {
      setClassifyingAI(false);
    }
  };

  // Run Gemini AI Smart Article Recommendations
  const fetchAiRecommendations = useCallback(async () => {
    if (mergedArticles.length === 0) return;
    setLoadingRecs(true);
    setRecsError(null);
    try {
      const res = await fetch('/api/ai/recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          history: history.slice(0, 10),
          candidates: mergedArticles.slice(0, 20),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Không thể tải gợi ý AI.');
      }
      setRecommendations(Array.isArray(data.recommendations) ? data.recommendations : []);
    } catch (err) {
      setRecsError(err instanceof Error ? err.message : 'Lỗi gợi ý AI');
    } finally {
      setLoadingRecs(false);
    }
  }, [history, mergedArticles]);

  // Trigger AI recommendations automatically once VN articles arrive (when online)
  useEffect(() => {
    if (activeMarket === 'VN' && isOnline && mergedArticles.length > 0 && !recsFetchedOnceRef.current) {
      recsFetchedOnceRef.current = true;
      void fetchAiRecommendations();
    }
  }, [activeMarket, isOnline, mergedArticles.length, fetchAiRecommendations]);

  // Record reading history (local + Firestore if signed in)
  const recordHistory = useCallback(
    async (article: NewsArticle, overrides?: Partial<Pick<ReadingHistoryRecord, 'isBookmarked' | 'savedOffline'>>) => {
      const existingRec = history.find((h) => h.articleId === article.id);
      const nextRec: ReadingHistoryRecord = {
        articleId: article.id,
        titleVi: article.titleVi.slice(0, 240),
        titleEn: (article.titleEn || '').slice(0, 240),
        category: article.category,
        sourceName: article.sourceName.slice(0, 80),
        imageUrl: article.imageUrl.slice(0, 600),
        isBookmarked: overrides?.isBookmarked ?? existingRec?.isBookmarked ?? false,
        savedOffline: overrides?.savedOffline ?? existingRec?.savedOffline ?? Boolean(offlineVault[article.id]),
        readAt: new Date().toISOString(),
      };

      setHistory((prev) => {
        const filtered = prev.filter((item) => item.articleId !== article.id);
        const updated = [nextRec, ...filtered].slice(0, 60);
        saveLocalHistory(updated);
        return updated;
      });

      if (userProfile) {
        const safeId = article.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
        const path = `users/${userProfile.uid}/history/${safeId}`;
        try {
          const { lib, firestoreMod } = await getFirebaseRuntime();
          const histRef = firestoreMod.doc(lib.db, 'users', userProfile.uid, 'history', safeId);
          await firestoreMod.setDoc(
            histRef,
            {
              articleId: safeId,
              titleVi: nextRec.titleVi,
              titleEn: nextRec.titleEn,
              category: nextRec.category,
              sourceName: nextRec.sourceName,
              imageUrl: nextRec.imageUrl,
              isBookmarked: nextRec.isBookmarked,
              savedOffline: nextRec.savedOffline,
              readAt: firestoreMod.serverTimestamp(),
              updatedAt: firestoreMod.serverTimestamp(),
            },
            { merge: false }
          );
        } catch (err) {
          console.warn('Firestore history sync note:', path, err instanceof Error ? err.message : err);
        }
      }
    },
    [history, offlineVault, userProfile]
  );

  const handleOpenArticle = useCallback(
    (article: NewsArticle) => {
      setSelectedArticle(article);
      pushSeoPath(buildArticleSeoPath(article));
      void recordHistory(article);
      setReadingStreak(recordArticleReadForStreak(article.id));
      trackArticleRead({
        articleId: article.id,
        title: lang === 'en' ? article.titleEn || article.titleVi : article.titleVi,
        category: article.category,
      });

      // Increment view counter on Firestore CMS published articles for verified users
      if (article.origin === 'cms' && userProfile) {
        void getFirebaseRuntime()
          .then(({ lib, firestoreMod }) => {
            const artRef = firestoreMod.doc(lib.db, 'articles', article.id);
            return firestoreMod.updateDoc(artRef, {
              viewsCount: article.viewsCount + 1,
              updatedAt: firestoreMod.serverTimestamp(),
            });
          })
          .catch(() => {
            // Non-blocking metric update
          });
      }
    },
    [pushSeoPath, recordHistory, userProfile]
  );

  const handleSelectCategoryNav = useCallback(
    (cat: CategoryId | 'all') => {
      setSelectedArticle(null);
      setReaderZenMode(false);
      setActiveView('home');
      setFeedMode('all');
      setSelectedCategory(cat);
      if (activeMarket === 'VN') {
        pushSeoPath(buildCategorySeoPath(cat));
      } else {
        pushSeoPath(buildMarketPath(activeMarket));
      }
      if (typeof window !== 'undefined' && window.scrollY > 120) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [activeMarket, pushSeoPath]
  );

  const handleUpdateMyFeed = useCallback((next: MyFeedPreferences) => {
    setMyFeedPrefs(next);
    saveMyFeedPreferences(next);
  }, []);

  const handleCityChange = useCallback((nextCity: string) => {
    setSelectedCityId(nextCity);
    try {
      localStorage.setItem('tm24_city', nextCity);
    } catch {
      // ignore
    }
  }, []);

  const handleToggleWatchlistAlerts = useCallback(async () => {
    if (watchlistAlertsEnabled) {
      setWatchlistAlertsEnabled(false);
      try {
        localStorage.setItem('tm24_watch_alerts', '0');
      } catch {
        // ignore
      }
      showToast(lang === 'vi' ? 'Đã tắt báo tin khẩn theo từ khóa.' : 'Keyword breaking alerts paused.');
      return;
    }

    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        const perm = await Notification.requestPermission();
        if (perm !== 'granted') {
          showToast(
            lang === 'vi'
              ? 'Vui lòng cho phép Thông báo trình duyệt để nhận cảnh báo tin khẩn.'
              : 'Please allow browser notifications to receive breaking keyword alerts.'
          );
          return;
        }
      } else if (Notification.permission === 'denied') {
        showToast(
          lang === 'vi'
            ? 'Trình duyệt đang chặn thông báo. Hãy bật lại trong cài đặt trang web.'
            : 'Browser notifications are blocked in site settings.'
        );
        return;
      }
    }

    setWatchlistAlertsEnabled(true);
    try {
      localStorage.setItem('tm24_watch_alerts', '1');
    } catch {
      // ignore
    }
    showToast(
      lang === 'vi'
        ? 'Đã bật cảnh báo tức thì cho các từ khóa theo dõi.'
        : 'Live keyword breaking alerts enabled.'
    );
  }, [watchlistAlertsEnabled, lang, showToast]);

  const handleDownloadOfflinePack = useCallback(async () => {
    if (offlinePackProgress) return;
    const pool = filteredArticles.length >= 6 ? filteredArticles : mergedArticles;
    if (pool.length === 0) return;
    const targetCount = Math.min(20, pool.length);
    setOfflinePackProgress({ done: 0, total: targetCount });
    try {
      const res = await downloadOfflineReadingPack(pool.slice(0, targetCount), (done, total) => {
        setOfflinePackProgress({ done, total });
      });
      setOfflineVault(res.vault);
      showToast(
        lang === 'vi'
          ? `Đã tải gói ${res.savedCount} bài đầy đủ + ảnh để đọc khi đi máy bay/mất mạng.`
          : `Downloaded ${res.savedCount} full stories + images for offline reading.`
      );
    } catch {
      showToast(lang === 'vi' ? 'Không thể tải gói Offline lúc này.' : 'Offline pack download failed.');
    } finally {
      setOfflinePackProgress(null);
    }
  }, [offlinePackProgress, filteredArticles, mergedArticles, lang, showToast]);

  // Fire native browser alert when a fresh article matches a tracked watchlist keyword
  useEffect(() => {
    if (mergedArticles.length === 0) return;
    if (!watchSeededRef.current) {
      mergedArticles.forEach((a) => notifiedWatchIdsRef.current.add(a.id));
      watchSeededRef.current = true;
      return;
    }
    if (!watchlistAlertsEnabled || watchlistKeywords.length === 0) return;
    if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') {
      return;
    }

    const freshMatches = mergedArticles.filter(
      (a) =>
        !notifiedWatchIdsRef.current.has(a.id) &&
        watchlistKeywords.some((kw) => articleMatchesKeyword(a, kw))
    );
    freshMatches.forEach((a) => notifiedWatchIdsRef.current.add(a.id));

    const top = freshMatches[0];
    if (top) {
      try {
        const n = new Notification(
          lang === 'vi' ? 'Tin khẩn theo dõi · TinMới24' : 'Watchlist Alert · TinMới24',
          {
            body: lang === 'en' ? top.titleEn || top.titleVi : top.titleVi,
            icon: '/logo-512.png',
          }
        );
        n.onclick = () => {
          window.focus();
          handleOpenArticle(top);
          n.close();
        };
      } catch {
        // Ignore notification errors on restricted environments
      }
    }
  }, [mergedArticles, watchlistAlertsEnabled, watchlistKeywords, lang, handleOpenArticle]);

  const handleAssignFolder = useCallback(
    (articleId: string, folderId: string) => {
      setSavedCollections((prev) => {
        const next: SavedCollectionsState = {
          ...prev,
          articleFolderMap: { ...prev.articleFolderMap, [articleId]: folderId },
        };
        saveSavedCollections(next);
        return next;
      });
      showToast(lang === 'vi' ? 'Đã chuyển bài vào thư mục.' : 'Moved article to folder.');
    },
    [lang, showToast]
  );

  const handleCreateFolder = useCallback(
    (name: string) => {
      const cleaned = name.trim().slice(0, 32);
      if (!cleaned) return;
      const id = `folder-${Date.now().toString(36)}`;
      setSavedCollections((prev) => {
        const next: SavedCollectionsState = {
          ...prev,
          folders: [...prev.folders, { id, nameVi: cleaned, nameEn: cleaned }],
        };
        saveSavedCollections(next);
        return next;
      });
      showToast(lang === 'vi' ? `Đã tạo thư mục "${cleaned}".` : `Created folder "${cleaned}".`);
    },
    [lang, showToast]
  );

  const handleToggleBookmark = useCallback(
    (article: NewsArticle) => {
      const current = history.find((h) => h.articleId === article.id)?.isBookmarked ?? false;
      void recordHistory(article, { isBookmarked: !current });
      showToast(
        !current
          ? lang === 'vi'
            ? 'Đã thêm vào danh sách tin đã lưu.'
            : 'Saved to your bookmarks.'
          : lang === 'vi'
            ? 'Đã bỏ lưu bài viết.'
            : 'Removed from bookmarks.'
      );
    },
    [history, lang, recordHistory, showToast]
  );

  const handleToggleOffline = useCallback(
    (article: NewsArticle) => {
      const isAlreadySaved = Boolean(offlineVault[article.id]);
      if (isAlreadySaved) {
        const nextVault = removeArticleOffline(article.id);
        setOfflineVault(nextVault);
        void recordHistory(article, { savedOffline: false });
        showToast(lang === 'vi' ? 'Đã gỡ khỏi kho đọc ngoại tuyến.' : 'Removed from offline vault.');
      } else {
        const nextVault = saveArticleOffline(article);
        setOfflineVault(nextVault);
        void recordHistory(article, { savedOffline: true });
        showToast(
          lang === 'vi'
            ? 'Đã lưu bài viết vào máy — có thể đọc ngay cả khi mất mạng.'
            : 'Saved locally for offline reading.'
        );
      }
    },
    [lang, offlineVault, recordHistory, showToast]
  );

  const handlePublishRssToCms = useCallback(
    async (article: NewsArticle): Promise<NewsArticle | null> => {
      if (!userProfile || !ROLE_META[userProfile.role].canPublish) return null;
      const safeId = article.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
      const path = `articles/${safeId}`;
      const { lib, firestoreMod } = await getFirebaseRuntime();
      try {
        await firestoreMod.setDoc(firestoreMod.doc(lib.db, 'articles', safeId), {
          titleVi: article.titleVi.slice(0, 240),
          titleEn: (article.titleEn || '').slice(0, 240),
          summaryVi: article.summaryVi.slice(0, 1200),
          summaryEn: (article.summaryEn || '').slice(0, 1200),
          contentVi: article.contentVi.slice(0, 30000),
          contentEn: (article.contentEn || '').slice(0, 30000),
          category: article.category,
          sourceName: article.sourceName.slice(0, 80),
          sourceUrl: article.sourceUrl.slice(0, 600),
          imageUrl: article.imageUrl.slice(0, 600),
          tags: article.tags.slice(0, 6),
          status: 'published',
          isBreaking: ROLE_META[userProfile.role].canModerateAll ? article.isBreaking : false,
          isFeatured: ROLE_META[userProfile.role].canModerateAll ? article.isFeatured : false,
          aiClassified: article.aiClassified,
          authorId: userProfile.uid,
          authorName: userProfile.displayName.slice(0, 100),
          viewsCount: 0,
          publishedAt: firestoreMod.Timestamp.fromDate(new Date(article.publishedAt)),
          createdAt: firestoreMod.serverTimestamp(),
          updatedAt: firestoreMod.serverTimestamp(),
        });
        await fetchCmsArticles(userProfile);
        const promoted: NewsArticle = { ...article, id: safeId, origin: 'cms' };
        setSelectedArticle(promoted);
        showToast(lang === 'vi' ? 'Đã lưu bài vào tòa soạn và mở bình luận trực tiếp!' : 'Published to newsroom — live comments enabled!');
        return promoted;
      } catch (err) {
        lib.handleFirestoreError(err, lib.OperationType.CREATE, path);
        return null;
      }
    },
    [fetchCmsArticles, lang, showToast, userProfile]
  );

  // Failsafe watchdog: signingIn can NEVER remain stuck forever on stale redirect/SW/network stalls
  useEffect(() => {
    if (!signingIn) return;
    const timeoutMs = interactiveSignInRef.current ? 50_000 : 15_000;
    const timer = window.setTimeout(() => {
      interactiveSignInRef.current = false;
      clearPendingRedirectFlagFast();
      setSigningIn(false);
      setAuthRetryPreferPopup(true);
      setAuthError(
        langRef.current === 'vi'
          ? 'Quá trình đăng nhập quá thời gian chờ. Bạn vẫn có thể đọc tin bình thường hoặc bấm "Thử lại".'
          : 'Sign-in timed out. You can continue reading as a guest or tap "Retry".',
      );
    }, timeoutMs);
    return () => window.clearTimeout(timer);
  }, [signingIn]);

  const handleSignIn = async (options?: { forcePopup?: boolean }) => {
    if (signingIn) return;
    interactiveSignInRef.current = true;
    setAuthError(null);
    setSigningIn(true);
    let redirecting = false;
    try {
      const { lib } = await getFirebaseRuntime();
      const outcome = await lib.signInWithGoogle({
        forcePopup: options?.forcePopup ?? authRetryPreferPopup,
      });
      setShowAccountMenu(false);
      if (outcome.status === 'redirect_started') {
        redirecting = true;
        // Safety release in case mobile browser blocks redirect navigation silently
        window.setTimeout(() => {
          if (hasPendingRedirectSignInFast()) {
            interactiveSignInRef.current = false;
            clearPendingRedirectFlagFast();
            setSigningIn(false);
            setAuthRetryPreferPopup(true);
            setAuthError(
              langRef.current === 'vi'
                ? 'Không chuyển hướng được tới Google. Bấm "Thử lại bằng cửa sổ" để đăng nhập.'
                : 'Could not redirect to Google. Tap "Retry with popup" to sign in.',
            );
          }
        }, 12_000);
        return;
      }
      setAuthError(null);
      setAuthRetryPreferPopup(false);
      showToast(lang === 'vi' ? 'Đăng nhập Google thành công!' : 'Signed in with Google!');
    } catch (err) {
      resetFirebaseRuntimeCache();
      clearPendingRedirectFlagFast();
      const msg =
        err instanceof Error
          ? err.message
          : lang === 'vi'
            ? 'Đăng nhập không thành công. Vui lòng thử lại.'
            : 'Sign-in failed. Please try again.';
      setAuthError(msg);
      setAuthRetryPreferPopup(true);
      showToast(msg);
    } finally {
      if (!redirecting) {
        interactiveSignInRef.current = false;
        setSigningIn(false);
      }
    }
  };

  const handleSignOut = async () => {
    const prevUid = userProfile?.uid;
    setShowAccountMenu(false);
    setAuthError(null);
    setAuthRetryPreferPopup(false);
    interactiveSignInRef.current = false;
    clearPendingRedirectFlagFast();
    setSigningIn(false);
    try {
      const { lib } = await getFirebaseRuntime();
      await withAuthTimeout(lib.signOutUser(), 8000, 'Đăng xuất quá thời gian chờ.');
      if (prevUid) {
        try {
          localStorage.removeItem(`tm24_user_profile_${prevUid}`);
        } catch {
          // Ignore storage error
        }
      }
      setUserProfile(null);
      showToast(lang === 'vi' ? 'Đã đăng xuất.' : 'Signed out.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : lang === 'vi' ? 'Không thể đăng xuất lúc này.' : 'Sign-out failed.';
      showToast(msg);
    }
  };

  const handlePushToggle = async () => {
    if (!pushSupported) {
      showToast(lang === 'vi' ? 'Trình duyệt này chưa hỗ trợ thông báo đẩy.' : 'Push notifications are not supported in this browser.');
      return;
    }
    if (pushPermission === 'granted') {
      const lead = mergedArticles[0];
      await sendNotification(
        'TinMới24 · Tin nóng Việt Nam',
        lead ? (lang === 'en' ? lead.titleEn || lead.titleVi : lead.titleVi) : 'Cập nhật tin tức mới nhất!'
      );
      showToast(lang === 'vi' ? 'Đã gửi thử thông báo đẩy tin nóng!' : 'Sent a breaking news test alert!');
      return;
    }
    const perm = await requestPermission();
    if (perm === 'granted') {
      showToast(lang === 'vi' ? 'Đã bật thông báo đẩy tin nóng!' : 'Breaking news alerts enabled!');
      if (mergedArticles[0]) {
        await sendNotification('TinMới24 · Đã kích hoạt thông báo', mergedArticles[0].titleVi);
      }
    } else {
      showToast(lang === 'vi' ? 'Bạn đã chặn quyền thông báo trên trình duyệt.' : 'Notification permission was blocked.');
    }
  };

  const getCategoryLabel = (catId: CategoryId) => getLocalizedCategoryLabel(catId, uiLocale);

  // Smart near-duplicate clustering & multi-source verification signal
  const dedupedGroups = useMemo(
    () => deduplicateAndVerifyArticles(filteredArticles),
    [filteredArticles]
  );

  const verificationByArticleId = useMemo(() => {
    const map = new Map<string, { count: number; level: 'verified' | 'corroborated' | 'single'; sources: string[] }>();
    for (const g of dedupedGroups) {
      map.set(g.primary.id, {
        count: g.sourceCount,
        level: g.verificationLevel,
        sources: g.sources,
      });
    }
    return map;
  }, [dedupedGroups]);

  const feedArticles = useMemo(
    () => (dedupEnabled ? dedupedGroups.map((g) => g.primary) : filteredArticles),
    [dedupEnabled, dedupedGroups, filteredArticles]
  );

  const hiddenDuplicateCount = Math.max(0, filteredArticles.length - dedupedGroups.length);

  // Live threshold alert hits (no cooldown for badge display)
  const activeThresholdHits = useMemo(
    () => evaluateThresholdAlerts(marketAlertRules, liveUtilitiesData, false),
    [marketAlertRules, liveUtilitiesData]
  );

  // Notify once per 6h cooldown when a threshold rule crosses
  useEffect(() => {
    if (!liveUtilitiesData || marketAlertRules.length === 0) return;
    const dueHits = evaluateThresholdAlerts(marketAlertRules, liveUtilitiesData, true);
    if (dueHits.length === 0) return;

    const top = dueHits[0];
    const now = Date.now();
    const hitIds = new Set(dueHits.map((h) => h.rule.id));
    setMarketAlertRules((prev) => {
      const updated = prev.map((r) => (hitIds.has(r.id) ? { ...r, lastTriggeredAt: now } : r));
      return saveThresholdAlertRules(updated);
    });

    showToast(lang === 'vi' ? top.messageVi : top.messageEn);
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(lang === 'vi' ? 'Cảnh báo biến động · TinMới24' : 'Threshold Alert · TinMới24', {
          body: lang === 'vi' ? top.messageVi : top.messageEn,
          icon: '/logo-512.png',
        });
      } catch {
        // ignore notification errors
      }
    }
  }, [liveUtilitiesData, marketAlertRules, lang, showToast]);

  // Scheduled Morning (07:00) & Evening (21:00) Personalized Daily Digest watcher
  const dispatchDigestNotification = useCallback(
    (edition: 'morning' | 'evening', stories: NewsArticle[]) => {
      const top = stories[0];
      if (!top) return;
      const title =
        edition === 'morning'
          ? lang === 'vi'
            ? `Bản tin sáng · ${stories.length} tin đáng chú ý`
            : `Morning Digest · ${stories.length} top stories`
          : lang === 'vi'
            ? `Tổng kết tối · ${stories.length} tin quan trọng`
            : `Evening Digest · ${stories.length} key stories`;
      const body = lang === 'en' ? top.titleEn || top.titleVi : top.titleVi;
      showToast(`${title}: ${body}`);
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        try {
          const n = new Notification(title, { body, icon: '/logo-512.png' });
          n.onclick = () => {
            window.focus();
            handleOpenArticle(top);
            n.close();
          };
        } catch {
          // ignore
        }
      }
    },
    [lang, showToast, handleOpenArticle]
  );

  useEffect(() => {
    if (!digestSettings.enabled || mergedArticles.length === 0) return;
    const check = () => {
      const due = checkDueDigestWindow(digestSettings);
      if (!due) return;
      const dateKey = getLocalDateKey();
      const picks = pickPersonalizedDigestStories(mergedArticles, myFeedPrefs, 5);
      dispatchDigestNotification(due, picks);
      setDigestSettings((prev) =>
        saveDigestSettings({
          ...prev,
          lastMorningSentDate: due === 'morning' ? dateKey : prev.lastMorningSentDate,
          lastEveningSentDate: due === 'evening' ? dateKey : prev.lastEveningSentDate,
        })
      );
    };
    check();
    const id = window.setInterval(check, 60 * 1000);
    return () => window.clearInterval(id);
  }, [digestSettings, mergedArticles, myFeedPrefs, dispatchDigestNotification]);

  const handleUpdateDigestSettings = useCallback((next: DailyDigestSettings) => {
    setDigestSettings(saveDigestSettings(next));
    if (next.enabled && typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      void Notification.requestPermission();
    }
  }, []);

  const handleUpdateMarketAlertRules = useCallback((next: ThresholdAlertRule[]) => {
    setMarketAlertRules(saveThresholdAlertRules(next));
  }, []);

  const handleToggleDedup = useCallback(() => {
    setDedupEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('tm24_dedup', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const leadStory = feedArticles[0] || null;
  const heroSubStories = feedArticles.slice(1, 3);
  const secondaryStories = feedArticles.slice(3, 6);
  const streamStories = feedArticles.slice(6);
  const [streamTab, setStreamTab] = useState<string>('all');
  const [streamVisibleCount, setStreamVisibleCount] = useState<number>(8);

  useEffect(() => {
    setStreamTab('all');
  }, [selectedCategory]);

  useEffect(() => {
    setStreamVisibleCount(8);
  }, [streamTab, selectedCategory, searchQuery, selectedSource, feedMode]);

  const streamTabs = useMemo(() => {
    if (selectedCategory === 'all') {
      const counts = new Map<string, number>();
      for (const art of streamStories) {
        counts.set(art.category, (counts.get(art.category) || 0) + 1);
      }
      const tabs: { id: string; label: string; count: number }[] = [
        { id: 'all', label: getLocalizedCategoryLabel('all', uiLocale), count: streamStories.length },
      ];
      for (const cat of CATEGORIES) {
        const count = counts.get(cat.id) || 0;
        if (count > 0) {
          tabs.push({
            id: cat.id,
            label: getLocalizedCategoryLabel(cat.id, uiLocale),
            count,
          });
        }
      }
      return tabs;
    }

    const tabs: { id: string; label: string; count: number }[] = [
      { id: 'all', label: homeTxt.latest, count: streamStories.length },
    ];
    const multiCount = streamStories.filter((a) => (verificationByArticleId.get(a.id)?.count || 0) >= 2).length;
    if (multiCount > 0) {
      tabs.push({ id: 'multi', label: homeTxt.multiSource, count: multiCount });
    }
    const featuredCount = streamStories.filter((a) => a.isFeatured).length;
    if (featuredCount > 0) {
      tabs.push({ id: 'featured', label: homeTxt.featured, count: featuredCount });
    }
    return tabs;
  }, [streamStories, selectedCategory, uiLocale, homeTxt.latest, homeTxt.multiSource, homeTxt.featured, verificationByArticleId]);

  const activeStreamTab = streamTabs.some((tabItem) => tabItem.id === streamTab) ? streamTab : 'all';

  const filteredStreamStories = useMemo(() => {
    if (activeStreamTab === 'all') return streamStories;
    if (selectedCategory === 'all') {
      return streamStories.filter((art) => art.category === activeStreamTab);
    }
    if (activeStreamTab === 'multi') {
      return streamStories.filter((art) => (verificationByArticleId.get(art.id)?.count || 0) >= 2);
    }
    if (activeStreamTab === 'featured') {
      return streamStories.filter((art) => art.isFeatured);
    }
    return streamStories;
  }, [streamStories, activeStreamTab, selectedCategory, verificationByArticleId]);

  const visibleStreamStories = useMemo(
    () => filteredStreamStories.slice(0, streamVisibleCount),
    [filteredStreamStories, streamVisibleCount],
  );
  const remainingStreamCount = Math.max(0, filteredStreamStories.length - visibleStreamStories.length);

  const [showBackToTop, setShowBackToTop] = useState(false);
  const [isNavStuck, setIsNavStuck] = useState(false);

  // Realign active crimson underline when sticky menu swaps Home icon <-> compact brand icon
  useEffect(() => {
    const raf = window.requestAnimationFrame(updateCategoryIndicator);
    return () => window.cancelAnimationFrame(raf);
  }, [isNavStuck, updateCategoryIndicator]);

  // Silently warm-prefetch the Lead Story full content so opening #1 headline is 0ms instant
  useEffect(() => {
    if (!leadStory || selectedArticle) return;
    const timer = window.setTimeout(() => {
      prefetchArticleReader();
      void prefetchArticleContent(leadStory.id, leadStory.sourceUrl);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [leadStory, selectedArticle]);

  // Show smooth Back-to-Top floating action & sticky menu compact logo when scrolled past header
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setShowBackToTop(y > 460);
      setIsNavStuck(y > 110);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const bookmarkedIdSet = useMemo(
    () => new Set(history.filter((h) => h.isBookmarked).map((h) => h.articleId)),
    [history]
  );

  const resolvedRecommendations = useMemo(() => {
    return recommendations
      .map((rec) => {
        const art = mergedArticles.find((a) => a.id === rec.articleId);
        return art ? { article: art, reasonVi: rec.reasonVi, reasonEn: rec.reasonEn } : null;
      })
      .filter((x): x is { article: NewsArticle; reasonVi: string; reasonEn: string } => Boolean(x));
  }, [recommendations, mergedArticles]);

  return (
    <div className="min-h-screen bg-[#F8F6F2] dark:bg-[#0C0B0A] text-[#141210] dark:text-[#F4F2ED] transition-colors">
      {/* =========================================================
          TOP BAR CONTRACT: Strict 1-row, 3-zone header
          [Wordmark] — [4 single-line nav links] — [1 primary action]
      ========================================================= */}
      {!(selectedArticle && readerZenMode) && (
      <header className="relative z-40 bg-[#F8F6F2]/95 dark:bg-[#0C0B0A]/95 backdrop-blur-md border-b border-stone-200/90 dark:border-stone-800/80">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-12 md:h-[52px] flex items-center justify-between gap-2 md:gap-4">
          {/* Zone 1: Single-line brand mark & wordmark */}
          <a
            href={buildMarketPath(activeMarket)}
            onClick={(e) => handleSeoHrefClick(e, () => handleSelectMarket(activeMarket))}
            className="whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700/40 rounded-lg"
          >
            <BrandLogo />
          </a>

          {/* Zone 2: clean single-line text navigation links */}
          <nav className="hidden lg:flex items-center gap-4 text-sm font-medium text-stone-600 dark:text-stone-300">
            <button
              type="button"
              onClick={() => {
                setSelectedArticle(null);
                setActiveView('home');
              }}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                activeView === 'home' && !selectedArticle
                  ? 'border-red-700 dark:border-red-500 text-stone-950 dark:text-stone-50 font-semibold'
                  : 'border-transparent hover:text-stone-950 dark:hover:text-stone-50'
              }`}
            >
              {tLocale(resolveUiLocale(activeMarket, lang), 'navHome')}
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedArticle(null);
                setActiveView('foryou');
              }}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                activeView === 'foryou' && !selectedArticle
                  ? 'border-red-700 dark:border-red-500 text-stone-950 dark:text-stone-50 font-semibold'
                  : 'border-transparent hover:text-stone-950 dark:hover:text-stone-50'
              }`}
            >
              {tLocale(resolveUiLocale(activeMarket, lang), 'navForYou')}
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedArticle(null);
                setActiveView('superapp');
              }}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                activeView === 'superapp' && !selectedArticle
                  ? 'border-red-700 dark:border-red-500 text-stone-950 dark:text-stone-50 font-semibold'
                  : 'border-transparent hover:text-stone-950 dark:hover:text-stone-50'
              }`}
            >
              Super App
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedArticle(null);
                setActiveView('library');
              }}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                activeView === 'library' && !selectedArticle
                  ? 'border-red-700 dark:border-red-500 text-stone-950 dark:text-stone-50 font-semibold'
                  : 'border-transparent hover:text-stone-950 dark:hover:text-stone-50'
              }`}
            >
              {tLocale(resolveUiLocale(activeMarket, lang), 'navLibrary')}
            </button>
            {userProfile && ROLE_META[userProfile.role].canAccessCMS && (
              <button
                type="button"
                onClick={() => {
                  setSelectedArticle(null);
                  setActiveView('cms');
                }}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                  activeView === 'cms' && !selectedArticle
                    ? 'border-red-700 dark:border-red-500 text-stone-950 dark:text-stone-50 font-semibold'
                    : 'border-transparent hover:text-stone-950 dark:hover:text-stone-50'
                }`}
              >
                {tLocale(resolveUiLocale(activeMarket, lang), 'navCMS')}
              </button>
            )}
          </nav>

          {/* Zone 3 (Mobile): Inline compact CountrySwitcher + Bilingual/Flashcards/Theme */}
          <div className="md:hidden inline-flex items-center gap-1.5 shrink-0">
            <CountrySwitcher
              activeMarket={activeMarket}
              onSelectMarket={handleSelectMarket}
              variant="mobile"
            />
            <button
              type="button"
              onClick={() => setShowFlashcardsModal(true)}
              aria-label="Flashcards"
              className="inline-flex items-center justify-center gap-0.5 h-7 min-w-7 px-1.5 rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-[10.5px] font-medium text-stone-800 dark:text-stone-100 active:scale-95 transition-transform whitespace-nowrap"
              title="Flashcards EN"
            >
              <BookOpen className="w-3.5 h-3.5 text-red-700 dark:text-red-400 shrink-0" />
              {vocabCards.length > 0 && (
                <span className="font-mono text-[9.5px] font-bold text-red-700 dark:text-red-400">
                  {vocabCards.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-0.5 h-7 px-1.5 rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-[10.5px] font-semibold text-stone-800 dark:text-stone-100 active:scale-95 transition-transform whitespace-nowrap"
              title="Switch VI / EN"
            >
              <Languages className="w-3 h-3 text-red-700 dark:text-red-400 shrink-0" />
              <span>{lang === 'vi' ? 'VI' : 'EN'}</span>
            </button>

            <button
              type="button"
              onClick={cycleTheme}
              aria-label="Theme"
              className="inline-flex items-center justify-center w-7 h-7 rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-200 active:scale-95 transition-transform shrink-0"
            >
              {themePref === 'auto' ? (
                <Monitor className="w-3.5 h-3.5" />
              ) : themePref === 'dark' ? (
                <Moon className="w-3.5 h-3.5" />
              ) : (
                <Sun className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          {/* Zone 3 (Desktop): One-tap Country Switcher + Single Primary Account / Sign-In Action */}
          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            <CountrySwitcher
              activeMarket={activeMarket}
              onSelectMarket={handleSelectMarket}
              variant="desktop"
            />
            <div className="relative shrink-0">
            {userProfile ? (
              <>
                <button
                  type="button"
                  onClick={() => setShowAccountMenu((v) => !v)}
                  className="inline-flex items-center gap-2 min-h-[38px] pl-1.5 pr-3 py-1 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-xs font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0"
                >
                  <span className="w-7 h-7 rounded-full bg-red-700 text-white flex items-center justify-center overflow-hidden text-xs font-semibold shrink-0">
                    {userProfile.photoURL ? (
                      <img
                        src={userProfile.photoURL}
                        alt={userProfile.displayName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      userProfile.displayName.charAt(0).toUpperCase()
                    )}
                  </span>
                  <span className="max-w-[120px] truncate leading-tight">{userProfile.displayName}</span>
                </button>

                {showAccountMenu && (
                  <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 shadow-xl p-3 z-50 space-y-2">
                    <div className="px-2 py-1.5 border-b border-stone-100 dark:border-stone-800">
                      <p className="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">
                        {userProfile.displayName}
                      </p>
                      <p className="text-xs text-stone-500 dark:text-stone-400 truncate">{userProfile.email}</p>
                      <div className="mt-1 flex items-center justify-between gap-2">
                        <p className="text-xs font-medium text-red-700 dark:text-red-400">
                          {lang === 'vi' ? ROLE_META[userProfile.role].labelVi : ROLE_META[userProfile.role].labelEn}
                        </p>
                        <span className="font-mono text-[10px] text-stone-500 dark:text-stone-400">
                          {APP_VERSION}
                        </span>
                      </div>
                    </div>
                    {ROLE_META[userProfile.role].canAccessCMS && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowAccountMenu(false);
                          setSelectedArticle(null);
                          setActiveView('cms');
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800"
                      >
                        <Shield className="w-3.5 h-3.5" />
                        <span>{t(lang, 'navCMS')}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{t(lang, 'signOut')}</span>
                    </button>
                  </div>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={() => void handleSignIn()}
                disabled={signingIn}
                className="inline-flex items-center gap-2 min-h-[38px] px-3.5 py-1 rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-950 text-xs font-semibold hover:opacity-90 disabled:opacity-70 transition-opacity whitespace-nowrap shrink-0"
              >
                {signingIn ? (
                  <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />
                ) : (
                  <UserIcon className="w-3.5 h-3.5 shrink-0" />
                )}
                <span className="flex flex-col items-start leading-none">
                  <span className="leading-tight">
                    {signingIn
                      ? activeMarket === 'TH'
                        ? 'กำลังเข้าสู่ระบบ...'
                        : activeMarket === 'ID'
                        ? 'Sedang masuk...'
                        : lang === 'vi'
                        ? 'Đang đăng nhập...'
                        : 'Signing in...'
                      : tLocale(resolveUiLocale(activeMarket, lang), 'signIn')}
                  </span>
                  <span className="mt-0.5 font-mono text-[9px] leading-none opacity-75">
                    {APP_VERSION}
                  </span>
                </span>
              </button>
            )}
            </div>
          </div>
        </div>
      </header>
      )}

      {/* Non-blocking auth error/retry notice — never prevents guests from reading news */}
      {authError && !userProfile && (
        <div
          role="alert"
          className="bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-900/70 px-4 py-2 text-xs text-amber-950 dark:text-amber-100"
        >
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <span className="leading-snug">{authError}</span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleSignIn({ forcePopup: authRetryPreferPopup })}
                disabled={signingIn}
                className="px-2.5 py-1 rounded-md bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-950 font-semibold hover:opacity-90 disabled:opacity-60"
              >
                {lang === 'vi'
                  ? authRetryPreferPopup
                    ? 'Thử lại bằng cửa sổ'
                    : 'Thử lại'
                  : authRetryPreferPopup
                    ? 'Retry with popup'
                    : 'Retry'}
              </button>
              <button
                type="button"
                onClick={() => setAuthError(null)}
                aria-label={lang === 'vi' ? 'Đóng thông báo' : 'Dismiss'}
                className="px-2 py-1 rounded-md border border-amber-300 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-900/40"
              >
                {lang === 'vi' ? 'Đóng' : 'Dismiss'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Operational Daily Utilities Strip (VN market only so TH/ID stay pure) */}
      {activeMarket === 'VN' && !selectedArticle && activeView !== 'cms' && (
        <DailyUtilitiesBar
          lang={lang}
          briefingCount={Math.min(5, mergedArticles.length)}
          onOpenBriefing={() => setShowBriefingModal(true)}
          cityId={selectedCityId}
          onCityChange={handleCityChange}
          onDataLoaded={setLiveUtilitiesData}
          onOpenMarketAlerts={() => setShowMarketAlertsModal(true)}
          alertHitCount={activeThresholdHits.length}
        />
      )}

      {/* Main Category Menu — Shared across VN / TH / ID with pure localized labels */}
      {activeView !== 'cms' && !readerZenMode && (
        <nav
          aria-label={homeTxt.categoriesNav}
          className="sticky top-0 z-30 border-b border-stone-200/90 dark:border-stone-800/80 bg-[#FDFCFA]/95 dark:bg-[#141210]/95 backdrop-blur-md shadow-[0_2px_10px_-6px_rgba(20,18,16,0.14)]"
        >
          <div className="max-w-7xl mx-auto px-3 sm:px-6 flex items-center gap-1.5 md:gap-2">
            {/* Compact brand icon appears only when scrolled past the main header */}
            {isNavStuck && (
              <a
                href={buildMarketPath(activeMarket)}
                aria-label="VISTA24"
                title="VISTA24"
                onClick={(e) =>
                  handleSeoHrefClick(e, () => {
                    handleSelectCategoryNav('all');
                    if (typeof window !== 'undefined') {
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                  })
                }
                className="shrink-0 py-1.5 flex items-center hover:opacity-85 transition-opacity tm24-fade-in"
              >
                <BrandLogo size="xs" showWordmark={false} showVersion={false} />
              </a>
            )}

            <div
              ref={categoryStripRef}
              className="relative flex-1 min-w-0 flex items-center gap-1 md:gap-1.5 overflow-x-auto no-scrollbar py-0.5"
            >
              {/* Smooth Compositor-Only Sliding Crimson Active Indicator */}
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute bottom-0 left-0 h-[2.5px] rounded-full bg-[#B91C1C] dark:bg-[#F87171] transition-[transform,width,opacity] duration-250 ease-out ${
                  menuIndicator.ready ? 'opacity-100' : 'opacity-0'
                }`}
                style={{
                  transform: `translateX(${menuIndicator.left}px)`,
                  width: `${menuIndicator.width}px`,
                }}
              />

              {/* Home icon sits tightly beside My Feed when main header is visible; swaps to V24 on scroll */}
              <div className="flex items-center gap-1 shrink-0">
                {!isNavStuck && (
                  <a
                    href={buildMarketPath(activeMarket)}
                    aria-label={homeTxt.home}
                    title={homeTxt.home}
                    onClick={(e) =>
                      handleSeoHrefClick(e, () => {
                        handleSelectCategoryNav('all');
                        setFeedMode('all');
                        if (typeof window !== 'undefined') {
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }
                      })
                    }
                    className={`inline-flex items-center justify-center shrink-0 p-1.5 rounded-md transition-colors ${
                      activeView === 'home' && !selectedArticle && feedMode === 'all' && selectedCategory === 'all'
                        ? 'text-[#B91C1C] dark:text-[#F87171] bg-[#B91C1C]/[0.08] dark:bg-[#F87171]/15'
                        : 'text-stone-700 dark:text-stone-300 hover:text-[#B91C1C] dark:hover:text-[#F87171] hover:bg-[#B91C1C]/[0.08] dark:hover:bg-[#F87171]/15'
                    }`}
                  >
                    <Home className="w-4 h-4" />
                  </a>
                )}

                <button
                  type="button"
                  ref={(el) => {
                    if (el) categoryTabRefs.current.set('myfeed', el);
                    else categoryTabRefs.current.delete('myfeed');
                  }}
                  onClick={() => {
                    setActiveView('home');
                    setFeedMode('myfeed');
                    if (typeof window !== 'undefined' && window.scrollY > 120) {
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                  }}
                  className={`px-2 py-1.5 rounded-md text-xs sm:text-[12.5px] whitespace-nowrap shrink-0 transition-colors ${
                    feedMode === 'myfeed' && activeView === 'home'
                      ? 'text-[#B91C1C] dark:text-[#F87171] font-semibold bg-[#B91C1C]/[0.07] dark:bg-[#F87171]/12'
                      : 'font-medium text-stone-700 dark:text-stone-300 hover:text-[#B91C1C] dark:hover:text-[#F87171] hover:bg-[#B91C1C]/[0.08] dark:hover:bg-[#F87171]/15'
                  }`}
                >
                  {homeTxt.myFeed}
                </button>
              </div>
              {CATEGORIES.map((cat) => {
                const active = feedMode === 'all' && selectedCategory === cat.id && activeView === 'home';
                return (
                  <a
                    key={cat.id}
                    href={activeMarket === 'VN' ? buildCategorySeoPath(cat.id) : buildMarketPath(activeMarket)}
                    ref={(el) => {
                      if (el) categoryTabRefs.current.set(cat.id, el);
                      else categoryTabRefs.current.delete(cat.id);
                    }}
                    onClick={(e) => handleSeoHrefClick(e, () => handleSelectCategoryNav(cat.id))}
                    className={`px-2 py-1.5 rounded-md text-xs sm:text-[12.5px] whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'text-[#B91C1C] dark:text-[#F87171] font-semibold bg-[#B91C1C]/[0.07] dark:bg-[#F87171]/12'
                        : 'font-medium text-stone-700 dark:text-stone-300 hover:text-[#B91C1C] dark:hover:text-[#F87171] hover:bg-[#B91C1C]/[0.08] dark:hover:bg-[#F87171]/15'
                    }`}
                  >
                    {getLocalizedCategoryLabel(cat.id, uiLocale)}
                  </a>
                );
              })}
            </div>
          </div>
        </nav>
      )}

      {/* Unified Single-Row Search & Action Toolbar — Shared across VN / TH / ID */}
      {!selectedArticle && activeView !== 'cms' && (
        <div className="border-b border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900/60">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-1.5 flex flex-col md:flex-row md:items-center md:justify-between gap-2">
            {/* Left: Real full-width Search input + Local/Scope + Collapsible Filter Toggle */}
            <div className="flex items-center gap-1.5 w-full md:flex-1 md:min-w-0">
              <div className="relative flex-1 min-w-[140px] md:max-w-[300px]">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={tLocale(uiLocale, 'searchPlaceholder')}
                  className="w-full h-8 pl-8 pr-2.5 rounded-lg border border-stone-200 dark:border-stone-800 bg-[#F9F8F6] dark:bg-stone-950 text-xs text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-red-700/30"
                />
              </div>

              {activeMarket === 'VN' ? (
                <button
                  type="button"
                  onClick={() => setLocalOnly((v) => !v)}
                  className={`hidden sm:inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    localOnly
                      ? 'border-[#B91C1C] bg-[#B91C1C] text-white font-semibold'
                      : 'border-stone-200 dark:border-stone-800 bg-[#F9F8F6] dark:bg-stone-950 text-stone-700 dark:text-stone-200 hover:border-[#B91C1C]/45'
                  }`}
                >
                  <MapPin className={`w-3.5 h-3.5 ${localOnly ? 'text-white' : 'text-[#B91C1C] dark:text-[#F87171]'}`} />
                  <span>{VN_LOCAL_REGIONS[selectedCityId]?.nameVi || 'TP.HCM'}</span>
                </button>
              ) : (
                <div className="hidden sm:inline-flex items-center rounded-lg border border-stone-200 dark:border-stone-800 bg-[#F9F8F6] dark:bg-stone-950 p-0.5 shrink-0">
                  {(['all', 'national', 'local'] as const).map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => setRegionalScope(sc)}
                      className={`px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors ${
                        regionalScope === sc
                          ? 'bg-[#B91C1C] text-white'
                          : 'text-stone-600 dark:text-stone-300 hover:text-[#B91C1C]'
                      }`}
                    >
                      {sc === 'all' ? homeTxt.allScope : sc === 'national' ? homeTxt.nationalScope : homeTxt.localScope}
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowVistaModulesNav(true)}
                title={homeTxt.modules}
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-stone-200 dark:border-stone-800 bg-[#F9F8F6] dark:bg-stone-950 text-stone-700 dark:text-stone-200 hover:border-[#B91C1C]/45 hover:text-[#B91C1C] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
              >
                <LayoutGrid className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                <span className="hidden sm:inline">{homeTxt.modules}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowCommandPalette(true)}
                title={lang === 'vi' ? 'Điều hướng nhanh (Ctrl/Cmd+K)' : 'Command Palette (Ctrl/Cmd+K)'}
                className="inline-flex items-center gap-1 h-8 px-2 rounded-lg border border-stone-200 dark:border-stone-800 bg-[#F9F8F6] dark:bg-stone-950 text-stone-600 dark:text-stone-300 hover:border-[#B91C1C]/45 hover:text-[#B91C1C] text-xs font-mono whitespace-nowrap shrink-0 transition-colors"
              >
                <Search className="w-3.5 h-3.5" />
                <span className="hidden lg:inline text-[10px]">⌘K</span>
              </button>

              {activeView === 'home' && (() => {
                const activeFilterCount =
                  (selectedSource !== 'all' ? 1 : 0) + (activeWatchKeyword ? 1 : 0);
                return (
                  <button
                    type="button"
                    onClick={() => setShowFilterDrawer((v) => !v)}
                    aria-expanded={showFilterDrawer}
                    className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      showFilterDrawer || activeFilterCount > 0
                        ? 'border-[#B91C1C]/45 bg-red-50/80 dark:bg-red-950/35 text-[#B91C1C] dark:text-[#F87171]'
                        : 'border-stone-200 dark:border-stone-800 bg-[#F9F8F6] dark:bg-stone-950 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>{homeTxt.filters}</span>
                    {activeFilterCount > 0 && (
                      <span className="font-mono text-[10px] font-bold tabular-nums">({activeFilterCount})</span>
                    )}
                    <ChevronDown className={`w-3 h-3 transition-transform ${showFilterDrawer ? 'rotate-180' : ''}`} />
                  </button>
                );
              })()}

              {activeView === 'home' && (
                <button
                  type="button"
                  onClick={() => setScanMode((m) => (m === 'scan' ? 'broadsheet' : 'scan'))}
                  title={homeTxt.scan}
                  className={`hidden sm:inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    scanMode === 'scan'
                      ? 'border-[#141210] dark:border-stone-100 bg-[#141210] dark:bg-stone-100 text-white dark:text-stone-950 font-semibold'
                      : 'border-stone-200 dark:border-stone-800 bg-[#F9F8F6] dark:bg-stone-950 text-stone-700 dark:text-stone-200 hover:border-[#B91C1C]/45'
                  }`}
                >
                  <Zap className={`w-3.5 h-3.5 ${scanMode === 'scan' ? 'text-amber-400 dark:text-[#B91C1C]' : 'text-[#B91C1C] dark:text-[#F87171]'}`} />
                  <span>{homeTxt.scan}</span>
                </button>
              )}
            </div>

            {/* COMPACT MOBILE ACTION BAR (4 crisp equal slots, zero horizontal clutter) */}
            <div className="grid grid-cols-4 gap-1.5 w-full md:hidden">
              <button
                type="button"
                onClick={() => setShowReelsModal(true)}
                className="tm24-press inline-flex items-center justify-center gap-1 h-8 px-2 rounded-lg bg-[#141210] dark:bg-stone-100 text-white dark:text-stone-950 text-[11px] font-semibold hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                <PlaySquare className="w-3.5 h-3.5 text-red-400 dark:text-red-700 shrink-0" />
                <span>Reels</span>
              </button>

              <button
                type="button"
                onClick={() => setPodcastMode('expanded')}
                className="tm24-press inline-flex items-center justify-center gap-1 h-8 px-2 rounded-lg border border-red-700/30 bg-red-50/75 dark:bg-red-950/35 text-[11px] font-semibold text-[#B91C1C] dark:text-[#F87171] whitespace-nowrap"
              >
                <Mic className="w-3.5 h-3.5 shrink-0" />
                <span>Podcast</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedTimelineId(eventClusters[0]?.id || null);
                  setShowTimelineModal(true);
                }}
                className="tm24-press inline-flex items-center justify-center gap-1 h-8 px-2 rounded-lg border border-stone-200 dark:border-stone-800 bg-[#F8F6F2] dark:bg-[#161412] text-[11px] font-medium text-stone-800 dark:text-stone-200 whitespace-nowrap"
              >
                <GitCommitHorizontal className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171] shrink-0" />
                <span>{activeMarket === 'TH' ? 'เหตุการณ์' : activeMarket === 'ID' ? 'Peristiwa' : lang === 'vi' ? 'Sự kiện' : 'Events'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowMobileToolsSheet(true)}
                className="tm24-press inline-flex items-center justify-center gap-1 h-8 px-2 rounded-lg bg-[#B91C1C] text-white text-[11px] font-semibold hover:bg-[#991B1B] shadow-[0_1px_2px_rgba(185,28,28,0.22)] whitespace-nowrap"
              >
                {syncingFeed || classifyingAI ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{activeMarket === 'TH' ? 'เครื่องมือ' : activeMarket === 'ID' ? 'Alat' : lang === 'vi' ? 'Tiện ích' : 'Tools'}</span>
              </button>
            </div>

            {/* SLEEK UNCLUTTERED DESKTOP ACTION BAR */}
            <div className="hidden md:flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowReelsModal(true)}
                className="tm24-press inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-[#141210] dark:bg-stone-100 text-white dark:text-stone-950 text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                <PlaySquare className="w-3.5 h-3.5 text-red-400 dark:text-red-700" />
                <span>{activeMarket === 'VN' && lang === 'vi' ? 'Tin Reels' : 'Reels'}</span>
              </button>

              <button
                type="button"
                onClick={() => setPodcastMode('expanded')}
                className="tm24-press inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-red-700/30 bg-red-50/70 dark:bg-red-950/30 text-xs font-semibold text-[#B91C1C] dark:text-[#F87171] hover:bg-red-100/80 dark:hover:bg-red-950/60 transition-colors whitespace-nowrap"
              >
                <Mic className="w-3.5 h-3.5" />
                <span>Podcast</span>
              </button>

              {/* Quick VI/EN Toggle (VN market only so TH/ID stay pure) */}
              {activeMarket === 'VN' && (
                <button
                  type="button"
                  onClick={toggleLang}
                  className="tm24-press inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-stone-200 dark:border-stone-800 bg-[#F8F6F2] dark:bg-[#161412] text-xs font-semibold text-stone-800 dark:text-stone-200 hover:bg-stone-200/60 dark:hover:bg-stone-800 transition-colors whitespace-nowrap"
                  title="Switch VI / EN"
                >
                  <Languages className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                  <span>{lang === 'vi' ? 'VI/EN' : 'EN/VI'}</span>
                </button>
              )}

              {/* Compact Refresh Icon */}
              <button
                type="button"
                onClick={() =>
                  void (activeMarket === 'VN'
                    ? fetchLiveFeeds(true)
                    : fetchRegionalMarketFeed(activeMarket, regionalScope))
                }
                disabled={activeMarket === 'VN' ? syncingFeed : regionalLoading}
                title={tLocale(uiLocale, 'syncNow')}
                aria-label={tLocale(uiLocale, 'syncNow')}
                className="tm24-press inline-flex items-center justify-center w-8 h-8 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-50 transition-colors"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${(activeMarket === 'VN' ? syncingFeed : regionalLoading) ? 'animate-spin' : ''}`}
                />
              </button>

              {/* Desktop Compact Utilities Popover (Timelines, Compare, Drive Audio, Offline Pack, Streak, Flashcards, Topics, Theme, Push, PWA) */}
              <div className="relative" ref={desktopToolsRef}>
                <button
                  type="button"
                  onClick={() => setShowDesktopToolsMenu((v) => !v)}
                  aria-expanded={showDesktopToolsMenu}
                  className={`tm24-press inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                    showDesktopToolsMenu
                      ? 'border-[#B91C1C]/45 bg-red-50/70 dark:bg-red-950/35 text-[#B91C1C] dark:text-[#F87171]'
                      : 'border-stone-200 dark:border-stone-800 bg-[#F8F6F2] dark:bg-[#161412] text-stone-800 dark:text-stone-200 hover:bg-stone-200/60 dark:hover:bg-stone-800'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                  <span>{activeMarket === 'TH' ? 'เครื่องมือ' : activeMarket === 'ID' ? 'Alat' : lang === 'vi' ? 'Tiện ích' : 'Tools'}</span>
                  <ChevronDown className={`w-3 h-3 transition-transform ${showDesktopToolsMenu ? 'rotate-180' : ''}`} />
                </button>

                {showDesktopToolsMenu && (
                  <div className="tm24-fade-in absolute right-0 top-10 z-50 w-64 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] shadow-2xl p-2 space-y-1 ring-1 ring-black/5">
                    <button
                      type="button"
                      onClick={() => {
                        setShowDesktopToolsMenu(false);
                        setSelectedTimelineId(eventClusters[0]?.id || null);
                        setShowTimelineModal(true);
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800"
                    >
                      <span className="inline-flex items-center gap-2">
                        <GitCommitHorizontal className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                        <span>{lang === 'vi' ? 'Dòng sự kiện đa nguồn' : 'Event Timelines'}</span>
                      </span>
                      <span className="font-mono text-[10px] text-stone-500 tabular-nums">{eventClusters.length}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowDesktopToolsMenu(false);
                        setShowCompareModal(true);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800"
                    >
                      <Scale className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                      <span>{lang === 'vi' ? 'So sánh đa góc nhìn' : 'Multi-Source Compare'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowDesktopToolsMenu(false);
                        setShowNewsMapModal(true);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800"
                    >
                      <MapPin className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                      <span>{lang === 'vi' ? 'Bản đồ tin nóng' : 'Live News Map'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowDesktopToolsMenu(false);
                        setShowMediaLensModal(true);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800"
                    >
                      <Radar className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                      <span>{lang === 'vi' ? 'Góc nhìn & Tin ít báo đưa' : 'Media Lens & Blindspots'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowDesktopToolsMenu(false);
                        setShowDigestModal(true);
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Sun className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        <span>{lang === 'vi' ? 'Bản tin 7h & 21h' : 'Daily Digest 7/21'}</span>
                      </span>
                      <span className={`font-mono text-[10px] ${digestSettings.enabled ? 'text-emerald-700 dark:text-emerald-400 font-semibold' : 'text-stone-400'}`}>
                        {digestSettings.enabled ? 'ON' : 'OFF'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowDesktopToolsMenu(false);
                        setShowMarketAlertsModal(true);
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800"
                    >
                      <span className="inline-flex items-center gap-2">
                        <BellRing className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                        <span>{lang === 'vi' ? 'Cảnh báo giá / AQI' : 'Threshold Alerts'}</span>
                      </span>
                      <span className={`font-mono text-[10px] tabular-nums ${activeThresholdHits.length > 0 ? 'font-bold text-[#B91C1C] dark:text-[#F87171]' : 'text-stone-500'}`}>
                        {activeThresholdHits.length > 0 ? activeThresholdHits.length : marketAlertRules.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowDesktopToolsMenu(false);
                        setShowStoryWatchModal(true);
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Bell className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                        <span>{lang === 'vi' ? 'Bám sát vụ việc' : 'Story Watch'}</span>
                      </span>
                      <span className="font-mono text-[10px] text-stone-500 tabular-nums">
                        {watchedStories.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowDesktopToolsMenu(false);
                        setShowWeekendModal(true);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                      <span>{lang === 'vi' ? 'Báo cuối tuần' : 'Weekend Edition'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowDesktopToolsMenu(false);
                        setShowWrappedModal(true);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800"
                    >
                      <BarChart3 className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                      <span>{lang === 'vi' ? 'Thống kê đọc (Wrapped)' : 'Reading Wrapped'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowDesktopToolsMenu(false);
                        setAudioQueueMode('expanded');
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Car className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                        <span>{lang === 'vi' ? 'Radio Nghe lái xe' : 'Drive Audio Queue'}</span>
                      </span>
                      <span className="font-mono text-[10px] text-stone-500 tabular-nums">12</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowDesktopToolsMenu(false);
                        void handleDownloadOfflinePack();
                      }}
                      disabled={Boolean(offlinePackProgress)}
                      className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-60"
                    >
                      <span className="inline-flex items-center gap-2">
                        <CloudDownload className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                        <span>
                          {offlinePackProgress
                            ? `${lang === 'vi' ? 'Đang tải' : 'Saving'} ${offlinePackProgress.done}/${offlinePackProgress.total}`
                            : lang === 'vi'
                              ? 'Tải 20 tin Offline'
                              : 'Save 20 Offline'}
                        </span>
                      </span>
                      <span className="font-mono text-[10px] text-stone-500 tabular-nums">
                        {Object.keys(offlineVault).length}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowDesktopToolsMenu(false);
                        setShowStreakModal(true);
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Compass className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                        <span>{lang === 'vi' ? 'Chuỗi đọc & Đa góc nhìn' : 'Streak & Topic Balance'}</span>
                      </span>
                      <span className="font-mono text-[10px] font-semibold text-[#B91C1C] dark:text-[#F87171] tabular-nums">
                        {readingStreak.currentStreak}d
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowDesktopToolsMenu(false);
                        setShowFlashcardsModal(true);
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800"
                    >
                      <span className="inline-flex items-center gap-2">
                        <BookOpen className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                        <span>Flashcards VI/EN</span>
                      </span>
                      <span className="font-mono text-[11px] text-stone-500 tabular-nums">{vocabCards.length}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowDesktopToolsMenu(false);
                        setShowMyFeedDrawer(true);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                      <span>{lang === 'vi' ? 'Tùy chỉnh chủ đề Theo dõi' : 'Customize My Feed'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={cycleTheme}
                      className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800"
                    >
                      <span className="inline-flex items-center gap-2">
                        {themePref === 'auto' ? (
                          <Monitor className="w-3.5 h-3.5" />
                        ) : themePref === 'dark' ? (
                          <Moon className="w-3.5 h-3.5" />
                        ) : (
                          <Sun className="w-3.5 h-3.5" />
                        )}
                        <span>{lang === 'vi' ? 'Giao diện' : 'Appearance'}</span>
                      </span>
                      <span className="text-[11px] text-stone-500">
                        {themePref === 'auto'
                          ? t(lang, 'themeAuto')
                          : themePref === 'dark'
                            ? t(lang, 'themeDark')
                            : t(lang, 'themeLight')}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handlePushToggle()}
                      className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-medium transition-colors ${
                        pushPermission === 'granted'
                          ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/30'
                          : 'text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        {pushPermission === 'granted' ? (
                          <BellRing className="w-3.5 h-3.5" />
                        ) : (
                          <Bell className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                        )}
                        <span>{lang === 'vi' ? 'Thông báo tin nóng' : 'Breaking Alerts'}</span>
                      </span>
                    </button>

                    <div className="pt-1 border-t border-stone-100 dark:border-stone-800 px-1">
                      <PWAInstallButton lang={lang} />
                    </div>
                  </div>
                )}
              </div>

              {/* Primary Gemini AI Classify & Translate CTA (VN market only; TH/ID are already native) */}
              {activeMarket === 'VN' && (
                <button
                  type="button"
                  onClick={handleRunAiClassification}
                  disabled={classifyingAI}
                  className="tm24-press inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-[#B91C1C] text-white text-xs font-semibold hover:bg-[#991B1B] shadow-[0_1px_2px_rgba(185,28,28,0.24)] disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  {classifyingAI ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {classifyingAI
                      ? t(lang, 'aiClassifying')
                      : lang === 'vi'
                        ? 'Dịch AI'
                        : 'AI Classify'}
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Collapsible Sources & Keyword Watchlist Drawer (Hidden by default for ultra-clean above-the-fold feed) */}
          {activeView === 'home' && showFilterDrawer && (
            <div className="tm24-fade-in">
              {sourceStats.length > 1 && (
                <div className="border-t border-stone-100 dark:border-stone-800/70 bg-[#FAF8F4] dark:bg-[#11100E]">
                  <div className="max-w-7xl mx-auto px-4 sm:px-6 py-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    <button
                      type="button"
                      onClick={() => setLocalOnly((v) => !v)}
                      className={`sm:hidden inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        localOnly
                          ? 'border-[#B91C1C] bg-[#B91C1C] text-white'
                          : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] text-stone-800 dark:text-stone-200'
                      }`}
                    >
                      <MapPin className={`w-3 h-3 ${localOnly ? 'text-white' : 'text-[#B91C1C] dark:text-[#F87171]'}`} />
                      <span>{VN_LOCAL_REGIONS[selectedCityId]?.nameVi || 'TP.HCM'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleToggleDedup}
                      className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        dedupEnabled
                          ? 'border-emerald-700/40 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-700 dark:text-emerald-400'
                          : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] text-stone-600 dark:text-stone-300'
                      }`}
                    >
                      <ShieldCheck className="w-3 h-3" />
                      <span>
                        {lang === 'vi'
                          ? `Gộp tin trùng${hiddenDuplicateCount > 0 ? ` (${hiddenDuplicateCount})` : ''}`
                          : `Dedupe${hiddenDuplicateCount > 0 ? ` (${hiddenDuplicateCount})` : ''}`}
                      </span>
                    </button>
                    <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400 shrink-0 mr-1">
                      {lang === 'vi' ? 'Nguồn báo:' : 'Press:'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedSource('all')}
                      className={`h-7 px-2.5 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                        selectedSource === 'all'
                          ? 'bg-[#141210] dark:bg-[#F4F2ED] text-white dark:text-[#141210] font-semibold'
                          : 'text-stone-600 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-stone-800'
                      }`}
                    >
                      {t(lang, 'allSources')}
                    </button>
                    {sourceStats.map(({ name, count, isFav }) => {
                      const active = selectedSource === name;
                      return (
                        <div
                          key={name}
                          className={`inline-flex items-center rounded-lg border shrink-0 transition-colors ${
                            active
                              ? 'border-[#B91C1C] bg-red-50 dark:bg-red-950/45 text-[#B91C1C] dark:text-[#F87171]'
                              : 'border-stone-200/80 dark:border-stone-800 bg-white dark:bg-[#161412] text-stone-700 dark:text-stone-300 hover:border-stone-300 dark:hover:border-stone-700'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedSource(active ? 'all' : name)}
                            className="h-7 pl-2.5 pr-1.5 text-[11px] font-medium whitespace-nowrap inline-flex items-center gap-1"
                          >
                            <span>{name}</span>
                            <span className="font-mono text-[10px] opacity-60 tabular-nums">{count}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleFavoriteSource(name)}
                            aria-label={isFav ? `Unpin ${name}` : `Pin ${name}`}
                            title={
                              lang === 'vi'
                                ? isFav
                                  ? `Bỏ ghim ${name}`
                                  : `Ghim báo yêu thích ${name}`
                                : isFav
                                  ? `Unpin ${name}`
                                  : `Pin favorite ${name}`
                            }
                            className="h-7 px-1.5 text-stone-400 hover:text-amber-500 transition-colors"
                          >
                            <Star
                              className={`w-3 h-3 ${isFav ? 'fill-amber-500 text-amber-500' : ''}`}
                            />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {mergedArticles.length > 0 && (
                <KeywordWatchlistBar
                  lang={lang}
                  articles={mergedArticles}
                  keywords={watchlistKeywords}
                  activeKeyword={activeWatchKeyword}
                  onSelectKeyword={(kw) => {
                    setActiveWatchKeyword(kw);
                    if (kw) {
                      setSelectedCategory('all');
                      setFeedMode('all');
                    }
                  }}
                  onAddKeyword={handleAddWatchKeyword}
                  onRemoveKeyword={handleRemoveWatchKeyword}
                  alertsEnabled={watchlistAlertsEnabled}
                  onToggleAlerts={() => void handleToggleWatchlistAlerts()}
                />
              )}
            </div>
          )}
        </div>
      )}

      {/* Toast & Error Feedback */}
      {toastMessage && (
        <div
          role="status"
          className="tm24-fade-in fixed top-20 right-4 z-50 max-w-sm rounded-xl bg-[#141210] dark:bg-[#F4F2ED] text-white dark:text-[#141210] px-4 py-3 text-xs font-medium shadow-xl ring-1 ring-black/10"
        >
          {toastMessage}
        </div>
      )}

      {feedError && !selectedArticle && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4">
          <div className="rounded-xl border border-amber-500/40 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-4">
            <span>{feedError}</span>
            <button
              type="button"
              onClick={() => setFeedError(null)}
              className="font-semibold underline whitespace-nowrap"
            >
              {t(lang, 'close')}
            </button>
          </div>
        </div>
      )}

      {/* =========================================================
          MAIN VIEWPORT ROUTING (Lazy-Loaded Secondary Views)
      ========================================================= */}
      <main>
        <Suspense
          fallback={
            <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-4">
              <div className="h-7 w-1/3 rounded-lg tm24-shimmer" />
              <div className="h-64 w-full rounded-2xl tm24-shimmer" />
              <div className="h-24 w-full rounded-xl tm24-shimmer" />
            </div>
          }
        >
        {selectedArticle ? (
          <ArticleReader
            article={selectedArticle}
            allArticles={mergedArticles}
            lang={lang}
            onToggleLang={toggleLang}
            user={userProfile}
            authReady={authReady}
            onSignIn={() => void handleSignIn()}
            globalAdsEnabled={monetizationPublic.globalEnabled}
            onClose={() => {
              setSelectedArticle(null);
              setReaderZenMode(false);
              pushSeoPath(buildCategorySeoPath(selectedCategory));
            }}
            onSelectArticle={handleOpenArticle}
            onSelectCategory={(cat) => {
              handleSelectCategoryNav(cat);
            }}
            onSearchTag={(tag) => {
              setSelectedArticle(null);
              setReaderZenMode(false);
              setActiveView('home');
              setSelectedCategory('all');
              setSearchQuery(tag);
              pushSeoPath(`/?q=${encodeURIComponent(tag)}`);
            }}
            isBookmarked={Boolean(history.find((h) => h.articleId === selectedArticle.id)?.isBookmarked)}
            isSavedOffline={Boolean(offlineVault[selectedArticle.id])}
            onToggleBookmark={handleToggleBookmark}
            onToggleOffline={handleToggleOffline}
            adSenseConfig={adSenseConfig}
            previewAdsInAdmin={showAdminAdPreview}
            onPublishRssToCms={handlePublishRssToCms}
            vocabCount={vocabCards.length}
            onVocabCardsUpdated={setVocabCards}
            onOpenFlashcards={() => setShowFlashcardsModal(true)}
            savedQuotes={savedQuotes}
            onSavedQuotesUpdated={setSavedQuotes}
            onZenModeChange={setReaderZenMode}
            utilities={liveUtilitiesData}
            isWatchedStory={isArticleWatched(watchedStories, selectedArticle.id)}
            onToggleWatchStory={(art) => {
              const res = toggleWatchStory(art, watchedStories);
              setWatchedStories(res.watches);
              showToast(
                res.added
                  ? lang === 'vi'
                    ? 'Đã thêm vào danh sách Bám sát vụ việc.'
                    : 'Added to Story Watch.'
                  : lang === 'vi'
                    ? 'Đã ngừng bám sát vụ việc này.'
                    : 'Removed from Story Watch.'
              );
            }}
            onArticleEnriched={(enriched) => {
              setSelectedArticle((cur) => (cur && cur.id === enriched.id ? enriched : cur));
              setLiveRssArticles((prev) => {
                const updated = prev.map((a) => (a.id === enriched.id ? { ...a, ...enriched } : a));
                cacheFeedLocally(updated);
                return updated;
              });
              if (offlineVault[enriched.id]) {
                setOfflineVault(saveArticleOffline(enriched));
              }
            }}
          />
        ) : activeView === 'radar' ? (
          <BusinessRadarView
            lang={lang}
            articles={mergedArticles}
            onBack={() => setActiveView('home')}
            onSelectArticle={handleOpenArticle}
            onOpenWorkspace={() => setActiveView('workspace')}
          />
        ) : activeView === 'workspace' ? (
          <ResearchWorkspaceView
            lang={lang}
            onBack={() => setActiveView('home')}
          />
        ) : activeView === 'assistant' ? (
          <VistaAssistantView
            lang={lang}
            articles={mergedArticles}
            onBack={() => setActiveView('home')}
            onSelectArticle={handleOpenArticle}
            onOpenWorkspace={() => setActiveView('workspace')}
          />
        ) : activeView === 'myday' ? (
          <VistaMyDayView
            articles={mergedArticles}
            lang={lang}
            followedCategories={myFeedPrefs.categories}
            bookmarkedIds={bookmarkedIdSet}
            onSelectArticle={handleOpenArticle}
            onBack={() => setActiveView('home')}
          />
        ) : activeView === 'events' ? (
          <VistaEventGraphView
            lang={lang}
            onBack={() => setActiveView('home')}
          />
        ) : activeView === 'policies' ? (
          <VistaPoliciesView
            lang={lang}
            userEmail={userProfile?.email || null}
            onBack={() => setActiveView('home')}
            getIdToken={async () => {
              try {
                const rt = await getFirebaseRuntime();
                return rt.lib.auth.currentUser ? await rt.lib.auth.currentUser.getIdToken() : null;
              } catch {
                return null;
              }
            }}
          />
        ) : activeView === 'media_kit' ? (
          <MediaKitView
            lang={lang}
            onOpenAdvertiserPortal={() => {
              setActiveView('advertiser');
              pushSeoPath('/advertiser');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onBackHome={() => {
              setActiveView('home');
              pushSeoPath('/');
            }}
          />
        ) : activeView === 'advertiser' ? (
          <AdvertiserPortalView
            lang={lang}
            user={userProfile}
            onSignIn={() => void handleSignIn()}
            onBackMediaKit={() => {
              setActiveView('media_kit');
              pushSeoPath('/media-kit');
            }}
          />
        ) : activeView === 'original' ? (
          <VistaOriginalPublicView
            lang={lang}
            onBackHome={() => {
              setActiveView('home');
              pushSeoPath('/');
            }}
          />
        ) : activeView === 'intelligence' ? (
          <VistaIntelligenceView
            lang={lang}
            onBackHome={() => {
              setActiveView('home');
              pushSeoPath('/');
            }}
          />
        ) : activeView === 'developers' ? (
          <DeveloperPortalView
            lang={lang}
            user={userProfile}
            onSignIn={() => void handleSignIn()}
            onBackHome={() => {
              setActiveView('home');
              pushSeoPath(buildMarketPath(activeMarket));
            }}
          />
        ) : activeView === 'superapp' ? (
          <SuperAppView
            initialTab={superAppTab}
            market={activeMarket}
            locale={resolveUiLocale(activeMarket, lang)}
            userId={userProfile?.uid ?? null}
            articles={activeMarket === 'VN' ? mergedArticles : []}
            userEmail={userProfile?.email}
            onBackToNews={() => {
              setActiveView('home');
              pushSeoPath(buildMarketPath(activeMarket));
            }}
            onOpenNewsMap={() => setShowNewsMapModal(true)}
            onOpenPodcast={() => setPodcastMode('expanded')}
            onOpenReels={() => setShowReelsModal(true)}
            onOpenLifeRelax={() => {
              setLifeRelaxTab('guides');
              setShowLifeRelaxModal(true);
            }}
            onOpenFlashcards={() => setShowFlashcardsModal(true)}
          />
        ) : activeView === 'cms' ? (
          <AdminCMS
            lang={lang}
            user={userProfile}
            onSignIn={() => void handleSignIn()}
            cmsArticles={cmsArticles}
            liveRssArticles={liveRssArticles}
            adSenseConfig={adSenseConfig}
            onAdSenseSaved={setAdSenseConfig}
            onRefreshCmsArticles={() => fetchCmsArticles(userProfile)}
            onSyncLiveRss={() => fetchLiveFeeds(true)}
            adminAdPreview={showAdminAdPreview}
            onToggleAdminAdPreview={handleToggleAdminAdPreview}
            onPreviewPlacementsOnSite={() => {
              handleToggleAdminAdPreview(true);
              setSelectedArticle(null);
              setActiveView('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        ) : activeView === 'library' ? (
          <LibraryView
            lang={lang}
            history={history}
            offlineArticles={offlineVault}
            allArticles={mergedArticles}
            streak={readingStreak}
            collections={savedCollections}
            vocabCount={vocabCards.length}
            onOpenFlashcards={() => setShowFlashcardsModal(true)}
            savedQuotes={savedQuotes}
            onRemoveSavedQuote={(id) => {
              setSavedQuotes(removeSavedQuote(id));
              showToast(lang === 'vi' ? 'Đã xóa trích dẫn.' : 'Removed saved quote.');
            }}
            onUpdateSavedQuote={(id, patch) => {
              setSavedQuotes(updateSavedQuoteById(id, patch));
              showToast(lang === 'vi' ? 'Đã lưu ghi chú.' : 'Saved note.');
            }}
            onAssignFolder={handleAssignFolder}
            onCreateFolder={handleCreateFolder}
            onOpenArticle={handleOpenArticle}
            onRemoveOffline={(id) => {
              setOfflineVault(removeArticleOffline(id));
              showToast(lang === 'vi' ? 'Đã xóa khỏi kho ngoại tuyến.' : 'Removed from offline cache.');
            }}
            onClearLocalHistory={() => {
              setHistory([]);
              saveLocalHistory([]);
              showToast(lang === 'vi' ? 'Đã xóa lịch sử đọc trên thiết bị.' : 'Cleared local reading history.');
            }}
          />
        ) : activeView === 'foryou' ? (
          /* Smart AI Recommendations Full Page */
          <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 pb-6 md:pb-12">
            <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-stone-200 dark:border-stone-800">
              <div>
                <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-stone-950 dark:text-stone-50">
                  {t(lang, 'recommendedTitle')}
                </h1>
                <p className="mt-1.5 text-sm text-stone-500 dark:text-stone-400">
                  {t(lang, 'recommendedSubtitle')}
                </p>
              </div>
              <button
                type="button"
                onClick={fetchAiRecommendations}
                disabled={loadingRecs}
                className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-xs font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {loadingRecs ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>{t(lang, 'refreshRecs')}</span>
              </button>
            </div>

            {recsError && (
              <p className="mt-4 text-sm text-red-700 dark:text-red-400">{recsError}</p>
            )}

            {loadingRecs ? (
              <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="h-44 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 animate-pulse"
                  />
                ))}
              </div>
            ) : resolvedRecommendations.length === 0 ? (
              <div className="mt-8 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-10 text-center space-y-3">
                <p className="text-sm text-stone-600 dark:text-stone-300">
                  {lang === 'vi'
                    ? 'Hãy bấm "Làm mới gợi ý AI" để Gemini tuyển chọn bài viết phù hợp nhất dựa trên thói quen đọc của bạn.'
                    : 'Click "Refresh AI Picks" to generate personalized story recommendations.'}
                </p>
              </div>
            ) : (
              <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
                {resolvedRecommendations.map(({ article, reasonVi, reasonEn }) => (
                  <article
                    key={article.id}
                    className="group border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 rounded-2xl overflow-hidden flex flex-col sm:flex-row"
                  >
                    <button
                      type="button"
                      onClick={() => handleOpenArticle(article)}
                      className="sm:w-44 aspect-[16/10] sm:aspect-auto shrink-0 overflow-hidden bg-stone-200 dark:bg-stone-800"
                    >
                      <EditorialImage
                        src={article.imageUrl}
                        alt={article.titleVi}
                        category={article.category}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </button>
                    <div className="p-5 flex-1 flex flex-col justify-between">
                      <div>
                        <p className="text-xs font-medium text-red-700 dark:text-red-400">
                          {lang === 'en' ? reasonEn : reasonVi}
                        </p>
                        <button
                          type="button"
                          onClick={() => handleOpenArticle(article)}
                          className="mt-1.5 text-left"
                        >
                          <h2 className="font-serif text-lg font-semibold text-stone-950 dark:text-stone-50 leading-snug group-hover:text-red-700 dark:group-hover:text-red-400 transition-colors line-clamp-2">
                            {lang === 'en' ? article.titleEn || article.titleVi : article.titleVi}
                          </h2>
                        </button>
                      </div>
                      <div className="mt-3 flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                        <span>{article.sourceName}</span>
                        <span>·</span>
                        <span>{getCategoryLabel(article.category)}</span>
                        <span>·</span>
                        <span className="tabular-nums">{formatRelativeTime(article.publishedAt, lang)}</span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        ) : (
          /* =========================================================
             FRONT PAGE: COMPACT 3-TIER EDITORIAL BROADSHEET + SIDEBAR
          ========================================================= */
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 sm:py-4 pb-5 md:pb-8 space-y-4 sm:space-y-5">
            {/* Top Leaderboard Ad Slot (production/direct only) */}
            <AdSenseSlot
              config={adSenseConfig}
              placement="homepage_top"
              category={selectedCategory !== 'all' ? selectedCategory : undefined}
              globalEnabled={monetizationPublic.globalEnabled}
              disabledCategories={monetizationPublic.disabledCategories}
              disabledDevices={monetizationPublic.disabledDevices}
              directCampaign={monetizationPublic.activeCampaigns.find((c) => c.placementId === 'homepage_top') || null}
              previewInAdmin={showAdminAdPreview}
              lang={lang}
            />

            {activeMarket !== 'VN' && (
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-stone-200/80 dark:border-stone-800/80 text-[11px] text-stone-600 dark:text-stone-400">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-stone-900 dark:text-stone-100">
                    {MARKET_CONFIGS[activeMarket].label}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{homeTxt.regionalNotice}</span>
                  {regionalMeta && regionalMeta.healthyFeedCount > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums font-medium text-emerald-700 dark:text-emerald-400">
                        {regionalMeta.healthyFeedCount}/{regionalMeta.totalFeedCount} RSS
                      </span>
                    </>
                  )}
                  {regionalMeta && regionalMeta.cacheAgeSec != null && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {formatCacheAgeLabel(regionalMeta.cacheAgeSec, uiLocale)}
                      </span>
                    </>
                  )}
                </div>
                <div className="flex sm:hidden items-center gap-1">
                  {(['all', 'national', 'local'] as const).map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => setRegionalScope(sc)}
                      className={`px-2 py-0.5 rounded-md text-[10.5px] font-medium whitespace-nowrap transition-colors ${
                        regionalScope === sc
                          ? 'bg-[#B91C1C] text-white'
                          : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
                      }`}
                    >
                      {sc === 'all' ? homeTxt.allScope : sc === 'national' ? homeTxt.nationalScope : homeTxt.localScope}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {(activeMarket === 'VN' ? loadingFeed : regionalLoading) && filteredArticles.length === 0 ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 h-60 sm:h-72 rounded-xl tm24-shimmer" />
                <div className="lg:col-span-5 space-y-3 py-1">
                  <div className="h-4 w-1/3 rounded tm24-shimmer" />
                  <div className="h-8 w-5/6 rounded-lg tm24-shimmer" />
                  <div className="h-20 rounded-lg tm24-shimmer" />
                </div>
              </div>
            ) : filteredArticles.length === 0 ? (
              <div className="rounded-2xl border border-stone-200/90 dark:border-stone-800/80 bg-white dark:bg-[#161412] p-8 text-center space-y-3">
                <p className="font-serif text-xl text-stone-900 dark:text-stone-100">
                  {homeTxt.noMatches}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('all');
                    setSelectedSource('all');
                    setLocalOnly(false);
                    setRegionalScope('all');
                    setActiveWatchKeyword(null);
                    setSearchQuery('');
                  }}
                  className="tm24-press px-4 py-2 rounded-lg bg-[#141210] dark:bg-[#F4F2ED] text-white dark:text-[#141210] text-xs font-semibold"
                >
                  {homeTxt.resetFilters}
                </button>
              </div>
            ) : scanMode === 'scan' ? (
              <ExecutiveScanView
                groups={dedupedGroups}
                lang={lang}
                bookmarkedIds={bookmarkedIdSet}
                onOpenArticle={handleOpenArticle}
                onToggleBookmark={handleToggleBookmark}
                onSelectCategory={(cat) => {
                  setScanMode('broadsheet');
                  handleSelectCategoryNav(cat);
                }}
              />
            ) : (
              <>
                {/* TIER 1: DOMINANT LEAD STORY (Immediately above the fold!) */}
                {leadStory && (
                  <section
                    onMouseEnter={() => {
                      prefetchArticleReader();
                      void prefetchArticleContent(leadStory.id, leadStory.sourceUrl);
                    }}
                    onTouchStart={() => {
                      prefetchArticleReader();
                      void prefetchArticleContent(leadStory.id, leadStory.sourceUrl);
                    }}
                    className="tm24-fade-in grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch pb-5 border-b border-stone-200/90 dark:border-stone-800/80"
                  >
                    <a
                      href={buildArticleSeoPath(leadStory)}
                      onClick={(e) => handleSeoHrefClick(e, () => handleOpenArticle(leadStory))}
                      className="lg:col-span-7 aspect-[16/9] lg:aspect-auto lg:min-h-[308px] overflow-hidden rounded-xl bg-stone-200/80 dark:bg-stone-800/80 ring-1 ring-inset ring-black/5 dark:ring-white/10 group text-left block"
                    >
                      <EditorialImage
                        src={leadStory.imageUrl}
                        alt={leadStory.titleVi}
                        category={leadStory.category}
                        priority
                        allowStockFallback={activeMarket === 'VN'}
                        className="w-full h-full object-cover tm24-img-zoom"
                      />
                    </a>

                    <div className="lg:col-span-5 flex flex-col justify-between py-0.5">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400">
                          {leadStory.isBreaking && (
                            <>
                              <span className="font-bold text-[#B91C1C] dark:text-[#F87171]">
                                {tLocale(uiLocale, 'breakingLabel')}
                              </span>
                              <span aria-hidden="true">·</span>
                            </>
                          )}
                          <a
                            href={activeMarket === 'VN' ? buildCategorySeoPath(leadStory.category) : buildMarketPath(activeMarket)}
                            onClick={(e) => handleSeoHrefClick(e, () => handleSelectCategoryNav(leadStory.category))}
                            className="font-semibold text-stone-800 dark:text-stone-200 hover:text-[#B91C1C] dark:hover:text-[#F87171]"
                          >
                            {getCategoryLabel(leadStory.category)}
                          </a>
                          <span aria-hidden="true">·</span>
                          <span>{leadStory.sourceName}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{formatRelativeTimeLocale(leadStory.publishedAt, uiLocale)}</span>
                          {(() => {
                            const v = verificationByArticleId.get(leadStory.id);
                            if (!v || v.count < 2) return null;
                            return (
                              <>
                                <span aria-hidden="true">·</span>
                                <span
                                  title={v.sources.join(', ')}
                                  className={`inline-flex items-center gap-1 font-medium tabular-nums ${
                                    v.level === 'verified'
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : 'text-stone-600 dark:text-stone-300'
                                  }`}
                                >
                                  <ShieldCheck className="w-3.5 h-3.5" />
                                  {homeTxt.sourcesCount(v.count)}
                                </span>
                              </>
                            );
                          })()}
                        </div>

                        <a
                          href={buildArticleSeoPath(leadStory)}
                          onClick={(e) => handleSeoHrefClick(e, () => handleOpenArticle(leadStory))}
                          className="mt-2 text-left group block"
                        >
                          <h1 className="font-serif text-xl sm:text-2xl lg:text-[31px] font-semibold tracking-[-0.015em] leading-[1.18] text-[#141210] dark:text-[#F6F4EF] group-hover:text-[#B91C1C] dark:group-hover:text-[#F87171] transition-colors">
                            <AutoAiBadgeIcon article={leadStory} lang={lang} />
                            {lang === 'en' ? leadStory.titleEn || leadStory.titleVi : leadStory.titleVi}
                          </h1>
                        </a>

                        <p className="mt-2.5 text-sm text-stone-600 dark:text-stone-300 leading-relaxed line-clamp-3">
                          {lang === 'en' ? leadStory.summaryEn || leadStory.summaryVi : leadStory.summaryVi}
                        </p>

                        {/* Instant 3-Bullet Quick Summary Panel on Lead Story */}
                        {expandedQuickSummaries[leadStory.id] && quickSummaryCache[leadStory.id] && (
                          <div className="mt-3 rounded-xl border border-stone-200/90 dark:border-stone-800 bg-[#FAF8F4] dark:bg-[#161412] p-3 space-y-1.5">
                            <div className="flex items-center justify-between text-[11px] font-semibold text-[#B91C1C] dark:text-[#F87171]">
                              <span className="inline-flex items-center gap-1">
                                <Sparkles className="w-3 h-3" />
                                {lang === 'vi' ? '3 ý chính tóm tắt nhanh' : '3-Point Quick Summary'}
                              </span>
                              {quickSummaryCache[leadStory.id].loading && (
                                <Loader2 className="w-3 h-3 animate-spin text-stone-400" />
                              )}
                            </div>
                            <ul className="space-y-1 text-xs text-stone-700 dark:text-stone-300 leading-relaxed">
                              {(lang === 'en'
                                ? quickSummaryCache[leadStory.id].bulletsEn
                                : quickSummaryCache[leadStory.id].bulletsVi
                              ).map((pt, i) => (
                                <li key={i} className="flex items-start gap-2">
                                  <span className="font-mono text-[10px] font-semibold text-[#B91C1C] dark:text-[#F87171] mt-0.5 shrink-0">
                                    0{i + 1}
                                  </span>
                                  <span>{pt}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {/* 2 Compact Companion Headlines Filling Hero Right Column */}
                        {heroSubStories.length > 0 && (
                          <div className="mt-3.5 pt-1 border-t border-stone-200/85 dark:border-stone-800/80 divide-y divide-stone-200/75 dark:divide-stone-800/75">
                            {heroSubStories.map((sub) => (
                              <a
                                key={sub.id}
                                href={buildArticleSeoPath(sub)}
                                onMouseEnter={() => {
                                  prefetchArticleReader();
                                  void prefetchArticleContent(sub.id, sub.sourceUrl);
                                }}
                                onClick={(e) => handleSeoHrefClick(e, () => handleOpenArticle(sub))}
                                className="group py-2.5 flex items-start gap-3 text-left"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5 text-[10.5px] text-stone-500 dark:text-stone-400">
                                    <span className="font-semibold text-[#B91C1C] dark:text-[#F87171]">
                                      {getCategoryLabel(sub.category)}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span className="truncate">{sub.sourceName}</span>
                                    <span aria-hidden="true">·</span>
                                    <span className="tabular-nums shrink-0">
                                      {formatRelativeTimeLocale(sub.publishedAt, uiLocale)}
                                    </span>
                                  </div>
                                  <h2 className="mt-0.5 font-serif text-[14.5px] font-semibold leading-snug text-[#141210] dark:text-[#F6F4EF] group-hover:text-[#B91C1C] dark:group-hover:text-[#F87171] line-clamp-2 transition-colors">
                                    <AutoAiBadgeIcon article={sub} lang={lang} />
                                    {lang === 'en' ? sub.titleEn || sub.titleVi : sub.titleVi}
                                  </h2>
                                </div>
                                <div className="w-[88px] aspect-[16/10] shrink-0 overflow-hidden rounded-lg bg-stone-200/80 dark:bg-stone-800/80 ring-1 ring-inset ring-black/5 dark:ring-white/10">
                                  <EditorialImage
                                    src={sub.imageUrl}
                                    alt={sub.titleVi}
                                    category={sub.category}
                                    allowStockFallback={activeMarket === 'VN'}
                                    className="w-full h-full object-cover tm24-img-zoom"
                                  />
                                </div>
                              </a>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="mt-3 pt-3 border-t border-stone-200/90 dark:border-stone-800/80 flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <a
                            href={buildArticleSeoPath(leadStory)}
                            onClick={(e) => handleSeoHrefClick(e, () => handleOpenArticle(leadStory))}
                            className="tm24-press px-3.5 py-2 rounded-lg bg-[#B91C1C] text-white text-xs font-semibold hover:bg-[#991B1B] shadow-[0_1px_3px_rgba(185,28,28,0.28)] transition-colors whitespace-nowrap"
                          >
                            {homeTxt.readStory}
                          </a>
                          <button
                            type="button"
                            onClick={() => handleToggleQuickSummary(leadStory)}
                            className={`tm24-press inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border text-xs font-medium whitespace-nowrap transition-colors ${
                              expandedQuickSummaries[leadStory.id]
                                ? 'border-[#B91C1C]/45 bg-red-50/75 dark:bg-red-950/40 text-[#B91C1C] dark:text-[#F87171]'
                                : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800'
                            }`}
                          >
                            <Sparkles className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                            <span>{homeTxt.quickBrief}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowCompareModal(true)}
                            className="tm24-press hidden sm:inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 whitespace-nowrap"
                          >
                            <Scale className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                            <span>{homeTxt.compare}</span>
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleOffline(leadStory)}
                            aria-label={t(lang, 'saveOffline')}
                            className={`min-h-[38px] min-w-[38px] rounded-lg border flex items-center justify-center transition-colors ${
                              offlineVault[leadStory.id]
                                ? 'border-emerald-600/40 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                                : 'border-stone-200 dark:border-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                            }`}
                          >
                            {offlineVault[leadStory.id] ? (
                              <CloudOff className="w-4 h-4" />
                            ) : (
                              <CloudDownload className="w-4 h-4" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleBookmark(leadStory)}
                            aria-label={t(lang, 'bookmark')}
                            className={`min-h-[38px] min-w-[38px] rounded-lg border flex items-center justify-center transition-colors ${
                              history.find((h) => h.articleId === leadStory.id)?.isBookmarked
                                ? 'border-red-700/40 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
                                : 'border-stone-200 dark:border-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                            }`}
                          >
                            {history.find((h) => h.articleId === leadStory.id)?.isBookmarked ? (
                              <BookmarkCheck className="w-4 h-4" />
                            ) : (
                              <Bookmark className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  </section>
                )}

                {/* Hot Unfolding Event Timelines Strip (Moved below Lead Story for clean above-the-fold layout) */}
                {selectedCategory === 'all' &&
                  selectedSource === 'all' &&
                  !activeWatchKeyword &&
                  !searchQuery &&
                  eventClusters.length > 0 && (
                    <section
                      aria-label={lang === 'vi' ? 'Dòng sự kiện đang diễn biến' : 'Active Event Timelines'}
                      className="rounded-xl border border-stone-200/90 dark:border-stone-800/80 bg-white dark:bg-[#161412] px-3.5 py-2.5"
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#B91C1C] dark:text-[#F87171]">
                          <GitCommitHorizontal className="w-3.5 h-3.5" />
                          <span>
                            {activeMarket === 'TH'
                              ? 'ไทม์ไลน์เหตุการณ์สำคัญหลายแหล่งข่าว'
                              : activeMarket === 'ID'
                                ? 'Linimasa Peristiwa Multi-Sumber'
                                : lang === 'vi'
                                  ? 'Dòng sự kiện nóng đa nguồn'
                                  : 'Unfolding Multi-Source Events'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedTimelineId(eventClusters[0]?.id || null);
                            setShowTimelineModal(true);
                          }}
                          className="text-[11px] font-semibold text-stone-600 dark:text-stone-300 hover:text-[#B91C1C] dark:hover:text-[#F87171]"
                        >
                          {activeMarket === 'TH'
                            ? `ดูทั้งหมด (${eventClusters.length})`
                            : activeMarket === 'ID'
                              ? `Lihat peta (${eventClusters.length})`
                              : lang === 'vi'
                                ? `Xem bản đồ (${eventClusters.length})`
                                : `Open map (${eventClusters.length})`} →
                        </button>
                      </div>
                      <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
                        {eventClusters.slice(0, 5).map((cl) => (
                          <button
                            key={cl.id}
                            type="button"
                            onClick={() => {
                              setSelectedTimelineId(cl.id);
                              setShowTimelineModal(true);
                            }}
                            className="w-[240px] sm:w-[265px] shrink-0 text-left rounded-lg border border-stone-200/80 dark:border-stone-800 bg-[#FAF8F4] dark:bg-stone-950/70 hover:border-[#B91C1C]/45 px-3 py-2 transition-colors"
                          >
                            <div className="flex items-center justify-between gap-2 text-[10px] text-stone-500 dark:text-stone-400">
                              <span className="font-semibold text-[#B91C1C] dark:text-[#F87171] truncate">
                                {cl.sources.slice(0, 2).join(' · ')}
                              </span>
                              <span className="font-mono shrink-0 tabular-nums">
                                {cl.articles.length}{' '}
                                {activeMarket === 'TH'
                                  ? 'อัปเดต'
                                  : activeMarket === 'ID'
                                    ? 'berita'
                                    : lang === 'vi'
                                      ? 'diễn biến'
                                      : 'updates'}
                              </span>
                            </div>
                            <p className="mt-1 font-serif text-xs font-semibold text-stone-900 dark:text-stone-100 line-clamp-2 leading-snug">
                              {lang === 'en' ? cl.titleEn : cl.titleVi}
                            </p>
                          </button>
                        ))}
                      </div>
                    </section>
                  )}

                {/* Approved VN Native Editorial Briefings ("VISTA24 biên tập") */}
                {activeMarket === 'VN' && selectedCategory === 'all' && !searchQuery.trim() && (
                  <VnNativeEditionStrip
                    onOpenOriginalArchive={() => {
                      setSelectedArticle(null);
                      setActiveView('original');
                      pushSeoPath('/original');
                    }}
                  />
                )}

                {/* TIER 2: SECONDARY FEATURED TRIO (crawlable SEO <a> + Quick Summary) */}
                {secondaryStories.length > 0 && (
                  <section className="grid grid-cols-1 md:grid-cols-3 gap-4 pb-5 border-b border-stone-200/90 dark:border-stone-800/80">
                    {secondaryStories.map((art, sIdx) => (
                      <article
                        key={art.id}
                        onMouseEnter={() => {
                          prefetchArticleReader();
                          void prefetchArticleContent(art.id, art.sourceUrl);
                        }}
                        onTouchStart={() => {
                          prefetchArticleReader();
                          void prefetchArticleContent(art.id, art.sourceUrl);
                        }}
                        className={`tm24-card tm24-stagger-${Math.min(3, sIdx + 1)} group flex flex-col rounded-xl bg-white dark:bg-[#161412] border border-stone-200/80 dark:border-stone-800/80 p-2.5`}
                      >
                        <a
                          href={buildArticleSeoPath(art)}
                          onClick={(e) => handleSeoHrefClick(e, () => handleOpenArticle(art))}
                          className="aspect-[16/9] w-full overflow-hidden rounded-lg bg-stone-200/80 dark:bg-stone-800/80 ring-1 ring-inset ring-black/5 dark:ring-white/10 block"
                        >
                          <EditorialImage
                            src={art.imageUrl}
                            alt={art.titleVi}
                            category={art.category}
                            allowStockFallback={activeMarket === 'VN'}
                            className="w-full h-full object-cover tm24-img-zoom"
                          />
                        </a>
                        <div className="mt-2.5 px-0.5 flex items-center gap-1.5 text-[11px] text-stone-500 dark:text-stone-400">
                          <a
                            href={activeMarket === 'VN' ? buildCategorySeoPath(art.category) : buildMarketPath(activeMarket)}
                            onClick={(e) => handleSeoHrefClick(e, () => handleSelectCategoryNav(art.category))}
                            className="font-semibold text-[#B91C1C] dark:text-[#F87171] hover:underline"
                          >
                            {getCategoryLabel(art.category)}
                          </a>
                          <span aria-hidden="true">·</span>
                          <span>{art.sourceName}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{formatRelativeTimeLocale(art.publishedAt, uiLocale)}</span>
                        </div>
                        <a
                          href={buildArticleSeoPath(art)}
                          onClick={(e) => handleSeoHrefClick(e, () => handleOpenArticle(art))}
                          className="mt-1 px-0.5 text-left block"
                        >
                          <h2 className="font-serif text-base sm:text-lg font-semibold leading-snug text-[#141210] dark:text-[#F6F4EF] group-hover:text-[#B91C1C] dark:group-hover:text-[#F87171] transition-colors line-clamp-2">
                            <AutoAiBadgeIcon article={art} lang={lang} />
                            {lang === 'en' ? art.titleEn || art.titleVi : art.titleVi}
                          </h2>
                        </a>
                        <p className="mt-1 px-0.5 text-xs text-stone-600 dark:text-stone-400 leading-relaxed line-clamp-2">
                          {lang === 'en' ? art.summaryEn || art.summaryVi : art.summaryVi}
                        </p>

                        <div className="mt-2 pt-1.5 px-0.5 flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => handleToggleQuickSummary(art)}
                            className={`inline-flex items-center gap-1 text-[11px] font-medium transition-colors ${
                              expandedQuickSummaries[art.id]
                                ? 'text-[#B91C1C] dark:text-[#F87171]'
                                : 'text-stone-500 hover:text-[#B91C1C] dark:hover:text-[#F87171]'
                            }`}
                          >
                            <Sparkles className="w-3 h-3" />
                            <span>
                              {expandedQuickSummaries[art.id]
                                ? homeTxt.hideBrief
                                : homeTxt.quickBrief}
                            </span>
                          </button>
                        </div>

                        {expandedQuickSummaries[art.id] && quickSummaryCache[art.id] && (
                          <ul className="mt-2 rounded-lg border border-stone-200/80 dark:border-stone-800 bg-[#FAF8F4] dark:bg-stone-950 p-2.5 space-y-1 text-[11px] text-stone-700 dark:text-stone-300 leading-relaxed">
                            {(lang === 'en'
                              ? quickSummaryCache[art.id].bulletsEn
                              : quickSummaryCache[art.id].bulletsVi
                            ).map((pt, i) => (
                              <li key={i} className="flex items-start gap-1.5">
                                <span className="font-mono text-[10px] font-semibold text-[#B91C1C] dark:text-[#F87171] mt-0.5 shrink-0">
                                  0{i + 1}
                                </span>
                                <span>{pt}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </article>
                    ))}
                  </section>
                )}

                {/* TIER 3: COMPACT NEWS STREAM (8 cols) + SMART AI & PODCAST SIDEBAR (4 cols) */}
                <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
                  {/* Left 8-col Chronological Feed with Editorial Tabs, Cap & Native In-Feed AdSense */}
                  <div className="lg:col-span-8">
                    {streamStories.length > 0 && (
                      <div className="flex items-center justify-between gap-3 border-b border-stone-200 dark:border-stone-800 mb-3.5">
                        <div
                          role="tablist"
                          aria-label={lang === 'vi' ? 'Lọc dòng tin' : 'Filter news stream'}
                          className="flex items-center gap-1 overflow-x-auto no-scrollbar min-w-0"
                        >
                          {streamTabs.map((tabItem) => {
                            const isActive = activeStreamTab === tabItem.id;
                            return (
                              <button
                                key={tabItem.id}
                                type="button"
                                role="tab"
                                aria-selected={isActive}
                                onClick={() => setStreamTab(tabItem.id)}
                                className={`whitespace-nowrap shrink-0 px-2.5 pb-2.5 pt-1 text-xs border-b-2 -mb-px transition-colors ${
                                  isActive
                                    ? 'border-[#B91C1C] dark:border-[#F87171] text-[#B91C1C] dark:text-[#F87171] font-semibold'
                                    : 'border-transparent text-stone-600 dark:text-stone-400 hover:text-stone-950 dark:hover:text-stone-100 font-medium'
                                }`}
                              >
                                {tabItem.label}
                                <span className="ml-1 text-[10px] font-mono tabular-nums opacity-70">
                                  {tabItem.count}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="divide-y divide-stone-200 dark:divide-stone-800">
                    {visibleStreamStories.map((art, index) => {
                      const adFreq = Math.max(2, adSenseConfig.inFeedFrequency || 4);
                      const showInFeedAd =
                        (adSenseConfig.enabled || showAdminAdPreview) &&
                        index > 0 &&
                        index % adFreq === 0;
                      const isSaved = Boolean(offlineVault[art.id]);

                      return (
                        <React.Fragment key={art.id}>
                          {showInFeedAd && (
                            <div className="py-3.5">
                              <AdSenseSlot
                                config={adSenseConfig}
                                placement={selectedCategory === 'all' ? 'homepage_infeed' : 'category_infeed'}
                                category={selectedCategory !== 'all' ? selectedCategory : undefined}
                                globalEnabled={monetizationPublic.globalEnabled}
                                disabledCategories={monetizationPublic.disabledCategories}
                                disabledDevices={monetizationPublic.disabledDevices}
                                directCampaign={
                                  monetizationPublic.activeCampaigns.find(
                                    (c) =>
                                      c.placementId === (selectedCategory === 'all' ? 'homepage_infeed' : 'category_infeed'),
                                  ) || null
                                }
                                previewInAdmin={showAdminAdPreview}
                                lang={lang}
                              />
                            </div>
                          )}
                          <article
                            onMouseEnter={() => {
                              prefetchArticleReader();
                              void prefetchArticleContent(art.id, art.sourceUrl);
                            }}
                            onTouchStart={() => {
                              prefetchArticleReader();
                              void prefetchArticleContent(art.id, art.sourceUrl);
                            }}
                            className="tm24-cv-auto py-3.5 first:pt-0 group flex gap-3 sm:gap-4 items-start transition-colors"
                          >
                            <a
                              href={buildArticleSeoPath(art)}
                              onClick={(e) => handleSeoHrefClick(e, () => handleOpenArticle(art))}
                              className="w-24 h-18 sm:w-40 sm:h-24 rounded-lg overflow-hidden bg-stone-200/80 dark:bg-stone-800/80 ring-1 ring-inset ring-black/5 dark:ring-white/10 shrink-0 block"
                            >
                              <EditorialImage
                                src={art.imageUrl}
                                alt={art.titleVi}
                                category={art.category}
                                allowStockFallback={activeMarket === 'VN'}
                                className="w-full h-full object-cover tm24-img-zoom"
                              />
                            </a>

                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                                <a
                                  href={activeMarket === 'VN' ? buildCategorySeoPath(art.category) : buildMarketPath(activeMarket)}
                                  onClick={(e) => handleSeoHrefClick(e, () => handleSelectCategoryNav(art.category))}
                                  className="font-semibold text-red-700 dark:text-red-400 hover:underline"
                                >
                                  {getCategoryLabel(art.category)}
                                </a>
                                <span aria-hidden="true">·</span>
                                <span className="font-medium text-stone-700 dark:text-stone-300">
                                  {art.sourceName}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums">{formatRelativeTimeLocale(art.publishedAt, uiLocale)}</span>
                                {(() => {
                                  const v = verificationByArticleId.get(art.id);
                                  if (!v || v.count < 2) return null;
                                  return (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span
                                        title={v.sources.join(', ')}
                                        className={`inline-flex items-center gap-0.5 font-medium tabular-nums ${
                                          v.level === 'verified'
                                            ? 'text-emerald-700 dark:text-emerald-400'
                                            : 'text-stone-600 dark:text-stone-300'
                                        }`}
                                      >
                                        <ShieldCheck className="w-3 h-3" />
                                        {homeTxt.sourcesCount(v.count)}
                                      </span>
                                    </>
                                  );
                                })()}
                                {art.origin === 'cms' && activeMarket === 'VN' && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-stone-600 dark:text-stone-300">
                                      {lang === 'vi' ? 'Bình luận mở' : 'Live Comments'}
                                    </span>
                                  </>
                                )}
                              </div>

                              <a
                                href={buildArticleSeoPath(art)}
                                onClick={(e) => handleSeoHrefClick(e, () => handleOpenArticle(art))}
                                className="mt-1.5 text-left block"
                              >
                                <h3 className="font-serif text-base sm:text-xl font-semibold text-stone-950 dark:text-stone-50 leading-snug group-hover:text-red-700 dark:group-hover:text-red-400 transition-colors line-clamp-2">
                                  <AutoAiBadgeIcon article={art} lang={lang} />
                                  {lang === 'en' ? art.titleEn || art.titleVi : art.titleVi}
                                </h3>
                              </a>

                              <p className="hidden sm:block mt-1.5 text-sm text-stone-600 dark:text-stone-400 line-clamp-2 leading-relaxed">
                                {lang === 'en' ? art.summaryEn || art.summaryVi : art.summaryVi}
                              </p>

                              <div className="mt-2.5 flex flex-wrap items-center gap-3.5 text-xs text-stone-500 dark:text-stone-400">
                                <button
                                  type="button"
                                  onClick={() => handleToggleQuickSummary(art)}
                                  className={`inline-flex items-center gap-1 transition-colors ${
                                    expandedQuickSummaries[art.id]
                                      ? 'text-[#B91C1C] dark:text-[#F87171] font-semibold'
                                      : 'hover:text-[#B91C1C] dark:hover:text-[#F87171]'
                                  }`}
                                >
                                  <Sparkles className="w-3.5 h-3.5" />
                                  <span>
                                    {expandedQuickSummaries[art.id]
                                      ? homeTxt.hideBrief
                                      : homeTxt.quickBrief}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleOffline(art)}
                                  className={`inline-flex items-center gap-1 hover:text-stone-900 dark:hover:text-stone-100 ${
                                    isSaved ? 'text-emerald-700 dark:text-emerald-400 font-medium' : ''
                                  }`}
                                >
                                  {isSaved ? <CloudOff className="w-3.5 h-3.5" /> : <CloudDownload className="w-3.5 h-3.5" />}
                                  <span>{isSaved ? tLocale(uiLocale, 'savedOffline') : tLocale(uiLocale, 'saveOffline')}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleBookmark(art)}
                                  className="inline-flex items-center gap-1 hover:text-stone-900 dark:hover:text-stone-100"
                                >
                                  <Bookmark className="w-3.5 h-3.5" />
                                  <span>{tLocale(uiLocale, 'bookmark')}</span>
                                </button>
                              </div>

                              {expandedQuickSummaries[art.id] && quickSummaryCache[art.id] && (
                                <ul className="mt-2.5 rounded-xl border border-stone-200/80 dark:border-stone-800 bg-white dark:bg-[#161412] p-3 space-y-1.5 text-xs text-stone-700 dark:text-stone-300 leading-relaxed">
                                  {(lang === 'en'
                                    ? quickSummaryCache[art.id].bulletsEn
                                    : quickSummaryCache[art.id].bulletsVi
                                  ).map((pt, i) => (
                                    <li key={i} className="flex items-start gap-2">
                                      <span className="font-mono text-[10px] font-semibold text-[#B91C1C] dark:text-[#F87171] mt-0.5 shrink-0">
                                        0{i + 1}
                                      </span>
                                      <span>{pt}</span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          </article>
                        </React.Fragment>
                      );
                    })}
                    </div>

                    {filteredStreamStories.length > 8 && (
                      <div className="pt-4 mt-2 border-t border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-center gap-2.5">
                        {remainingStreamCount > 0 && (
                          <button
                            type="button"
                            onClick={() => setStreamVisibleCount((prev) => prev + 8)}
                            className="px-4 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#161412] text-xs font-semibold text-stone-800 dark:text-stone-100 hover:border-[#B91C1C] hover:text-[#B91C1C] dark:hover:text-[#F87171] transition-colors tabular-nums"
                          >
                            {homeTxt.loadMore(remainingStreamCount)}
                          </button>
                        )}
                        {streamVisibleCount > 8 && (
                          <button
                            type="button"
                            onClick={() => setStreamVisibleCount(8)}
                            className="px-3.5 py-2 rounded-lg text-xs font-medium text-stone-600 dark:text-stone-400 hover:text-[#B91C1C] dark:hover:text-[#F87171] transition-colors"
                          >
                            {homeTxt.collapseTo8}
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Right 4-col Compact Editorial Sidebar: AI Picks + Podcast/Reels + Streak + Offline */}
                  <aside className="lg:col-span-4 space-y-3.5 lg:sticky lg:top-16">
                    {/* Smart AI Recommendations Rail (VN) / Top Featured Highlights Rail (TH & ID) */}
                    <div className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 rounded-xl p-4">
                      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-stone-200 dark:border-stone-800">
                        <div>
                          <h2 className="font-serif text-base font-semibold text-stone-950 dark:text-stone-50">
                            {activeMarket === 'VN' ? t(lang, 'recommendedTitle') : homeTxt.featured}
                          </h2>
                          <p className="text-[11px] text-stone-500 dark:text-stone-400">
                            {activeMarket === 'VN' ? t(lang, 'recommendedSubtitle') : MARKET_CONFIGS[activeMarket].label}
                          </p>
                        </div>
                        {activeMarket === 'VN' && (
                          <button
                            type="button"
                            onClick={fetchAiRecommendations}
                            disabled={loadingRecs}
                            aria-label={t(lang, 'refreshRecs')}
                            className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-50"
                          >
                            <RefreshCw className={`w-4 h-4 ${loadingRecs ? 'animate-spin' : ''}`} />
                          </button>
                        )}
                      </div>

                      <div className="mt-2 divide-y divide-stone-100 dark:divide-stone-800">
                        {activeMarket !== 'VN' ? (
                          mergedArticles.filter((a) => a.isFeatured).slice(0, 5).map((article, idx) => (
                            <button
                              key={article.id}
                              type="button"
                              onClick={() => handleOpenArticle(article)}
                              className="w-full py-2.5 text-left group flex items-start gap-2.5"
                            >
                              <span className="font-mono text-xs font-semibold text-red-700 dark:text-red-400 mt-0.5 tabular-nums">
                                0{idx + 1}
                              </span>
                              <div className="min-w-0">
                                <p className="font-serif text-sm font-semibold text-stone-900 dark:text-stone-100 group-hover:text-red-700 dark:group-hover:text-red-400 transition-colors line-clamp-2 leading-snug">
                                  {article.titleVi}
                                </p>
                                <p className="mt-0.5 text-[11px] text-stone-500 dark:text-stone-400 line-clamp-1">
                                  {getCategoryLabel(article.category)} · {article.sourceName}
                                </p>
                              </div>
                            </button>
                          ))
                        ) : loadingRecs ? (
                          <p className="py-4 text-xs text-stone-500 text-center">
                            {lang === 'vi' ? 'AI đang cá nhân hóa gợi ý...' : 'Personalizing picks...'}
                          </p>
                        ) : resolvedRecommendations.length === 0 ? (
                          <div className="py-4 text-center space-y-2">
                            <p className="text-xs text-stone-500 dark:text-stone-400">
                              {recsError ||
                                (lang === 'vi'
                                  ? 'Đọc một vài bài hoặc bấm làm mới để nhận gợi ý AI.'
                                  : 'Read a few stories or refresh to receive AI picks.')}
                            </p>
                            <button
                              type="button"
                              onClick={fetchAiRecommendations}
                              className="px-3 py-1.5 rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-xs font-medium"
                            >
                              {t(lang, 'refreshRecs')}
                            </button>
                          </div>
                        ) : (
                          resolvedRecommendations.slice(0, 4).map(({ article, reasonVi, reasonEn }, idx) => (
                            <button
                              key={article.id}
                              type="button"
                              onClick={() => handleOpenArticle(article)}
                              className="w-full py-2.5 text-left group flex items-start gap-2.5"
                            >
                              <span className="font-mono text-xs font-semibold text-red-700 dark:text-red-400 mt-0.5 tabular-nums">
                                0{idx + 1}
                              </span>
                              <div className="min-w-0">
                                <p className="font-serif text-sm font-semibold text-stone-900 dark:text-stone-100 group-hover:text-red-700 dark:group-hover:text-red-400 transition-colors line-clamp-2 leading-snug">
                                  {lang === 'en' ? article.titleEn || article.titleVi : article.titleVi}
                                </p>
                                <p className="mt-0.5 text-[11px] text-stone-500 dark:text-stone-400 line-clamp-1">
                                  {lang === 'en' ? reasonEn : reasonVi} · {article.sourceName}
                                </p>
                              </div>
                            </button>
                          ))
                        )}
                      </div>
                    </div>

                    {/* Desktop Sidebar Ad Slot */}
                    <AdSenseSlot
                      config={adSenseConfig}
                      placement="desktop_sidebar"
                      category={selectedCategory !== 'all' ? selectedCategory : undefined}
                      globalEnabled={monetizationPublic.globalEnabled}
                      disabledCategories={monetizationPublic.disabledCategories}
                      disabledDevices={monetizationPublic.disabledDevices}
                      directCampaign={
                        monetizationPublic.activeCampaigns.find((c) => c.placementId === 'desktop_sidebar') || null
                      }
                      previewInAdmin={showAdminAdPreview}
                      lang={lang}
                    />

                    {/* Daily Streak · Podcast 2 MC · Drive Audio Queue · Story Reels Compact Card */}
                    <div className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 rounded-xl p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-serif text-sm font-semibold text-stone-950 dark:text-stone-50">
                          {homeTxt.localHabitsTitle}
                        </h3>
                        <button
                          type="button"
                          onClick={() => setShowStreakModal(true)}
                          className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-red-700 dark:text-red-400 hover:underline tabular-nums"
                        >
                          <Flame className="w-3.5 h-3.5" />
                          {readingStreak.currentStreak} {activeMarket === 'TH' ? 'วัน' : activeMarket === 'ID' ? 'hr' : lang === 'vi' ? 'ngày' : 'd'}
                        </button>
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] text-stone-600 dark:text-stone-400 tabular-nums">
                          <span>
                            {lang === 'vi' && activeMarket === 'VN'
                              ? `Hôm nay: ${readingStreak.todayArticleIds.length}/${readingStreak.dailyGoal} bài`
                              : `${readingStreak.todayArticleIds.length}/${readingStreak.dailyGoal}`}
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowStreakModal(true)}
                            className="font-medium text-stone-700 dark:text-stone-300 hover:text-[#B91C1C] dark:hover:text-[#F87171]"
                          >
                            {activeMarket === 'TH' ? 'สถิติ →' : activeMarket === 'ID' ? 'Statistik →' : lang === 'vi' ? 'Phân tích chủ đề →' : 'Topic balance →'}
                          </button>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-stone-200 dark:bg-stone-800 overflow-hidden">
                          <div
                            className="h-full bg-red-700 dark:bg-red-500 transition-all duration-300"
                            style={{
                              width: `${Math.min(
                                100,
                                Math.round(
                                  (readingStreak.todayArticleIds.length / Math.max(1, readingStreak.dailyGoal)) * 100
                                )
                              )}%`,
                            }}
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => setPodcastMode('expanded')}
                          className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-red-700 text-white text-xs font-semibold hover:bg-red-800 transition-colors"
                        >
                          <Mic className="w-3.5 h-3.5" />
                          <span>Podcast 2 MC</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setAudioQueueMode('expanded')}
                          className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-950 text-xs font-semibold hover:opacity-90 transition-opacity"
                        >
                          <Car className="w-3.5 h-3.5" />
                          <span>{activeMarket === 'TH' ? 'ฟังข่าวเสียง' : activeMarket === 'ID' ? 'Audio Berita' : lang === 'vi' ? 'Radio Lái xe' : 'Drive Audio'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Offline Reading Pack & Flashcards Summary Card */}
                    <div className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 rounded-xl p-4 space-y-2.5">
                      <h3 className="font-serif text-sm font-semibold text-stone-950 dark:text-stone-50">
                        {homeTxt.offlinePackTitle}
                      </h3>
                      <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed tabular-nums">
                        {Object.keys(offlineVault).length} offline · {vocabCards.length} flashcards · {history.length}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          disabled={Boolean(offlinePackProgress)}
                          onClick={() => void handleDownloadOfflinePack()}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#B91C1C] text-white text-xs font-semibold hover:bg-[#991B1B] disabled:opacity-60"
                        >
                          {offlinePackProgress ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <CloudDownload className="w-3 h-3" />
                          )}
                          <span>
                            {offlinePackProgress
                              ? `${offlinePackProgress.done}/${offlinePackProgress.total}`
                              : activeMarket === 'TH'
                                ? 'บันทึกออฟไลน์ 20'
                                : activeMarket === 'ID'
                                  ? 'Simpan 20 Offline'
                                  : lang === 'vi'
                                    ? 'Tải 20 tin Offline'
                                    : 'Save 20 Offline'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowFlashcardsModal(true)}
                          className="px-2.5 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 text-xs font-medium text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800"
                        >
                          Flashcards
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowBriefingModal(true)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 text-xs font-medium text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800"
                        >
                          <Headphones className="w-3 h-3" />
                          <span>60s</span>
                        </button>
                      </div>
                    </div>

                    {/* Secondary Corner: Guides, Humor & Quiz */}
                    <div className="border border-stone-200 dark:border-stone-800 bg-[#FAF8F4] dark:bg-[#171412] rounded-xl p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-serif text-sm font-semibold text-stone-950 dark:text-stone-50">
                          {homeTxt.guidesRelaxTitle}
                        </h3>
                        <button
                          type="button"
                          onClick={() => {
                            setLifeRelaxTab('guides');
                            setShowLifeRelaxModal(true);
                          }}
                          className="text-[11px] font-semibold text-[#B91C1C] dark:text-[#F87171] hover:underline"
                        >
                          {activeMarket === 'TH' ? 'เปิดทั้งหมด →' : activeMarket === 'ID' ? 'Buka semua →' : lang === 'vi' ? 'Mở tất cả →' : 'Open all →'}
                        </button>
                      </div>
                      <p className="text-[11px] text-stone-600 dark:text-stone-400 leading-relaxed">
                        {activeMarket === 'TH'
                          ? 'มุมแยกจากแถบข่าวหลัก: เคล็ดลับชีวิต บทความอ่านเพลิน เรื่องตลก และควิซ'
                          : activeMarket === 'ID'
                            ? 'Pojok terpisah dari menu berita utama: tips hidup, bacaan santai, humor, dan kuis.'
                            : lang === 'vi'
                              ? 'Chuyên mục phụ tách riêng khỏi thanh tin chính: mẹo hay đời sống, đọc nhẹ nhàng, truyện cười và đố vui.'
                              : 'Tucked neatly outside the main news menu for life tips, humor, and daily trivia.'}
                      </p>
                      <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setLifeRelaxTab('guides');
                            setShowLifeRelaxModal(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-medium text-stone-800 dark:text-stone-200 hover:border-[#B91C1C] hover:text-[#B91C1C] dark:hover:text-[#F87171] transition-colors"
                        >
                          <BookOpen className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{activeMarket === 'TH' ? 'เคล็ดลับ' : activeMarket === 'ID' ? 'Tips' : lang === 'vi' ? 'Cẩm nang · Mẹo' : 'Tips'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setLifeRelaxTab('relax');
                            setShowLifeRelaxModal(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-medium text-stone-800 dark:text-stone-200 hover:border-[#B91C1C] hover:text-[#B91C1C] dark:hover:text-[#F87171] transition-colors"
                        >
                          <Coffee className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{activeMarket === 'TH' ? 'พักผ่อน' : activeMarket === 'ID' ? 'Santai' : lang === 'vi' ? 'Thư giãn' : 'Relax'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setLifeRelaxTab('jokes');
                            setShowLifeRelaxModal(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-medium text-stone-800 dark:text-stone-200 hover:border-[#B91C1C] hover:text-[#B91C1C] dark:hover:text-[#F87171] transition-colors"
                        >
                          <Smile className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{activeMarket === 'TH' ? 'เรื่องตลก' : activeMarket === 'ID' ? 'Humor' : lang === 'vi' ? 'Truyện cười' : 'Humor'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setLifeRelaxTab('quiz');
                            setShowLifeRelaxModal(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-medium text-stone-800 dark:text-stone-200 hover:border-[#B91C1C] hover:text-[#B91C1C] dark:hover:text-[#F87171] transition-colors"
                        >
                          <HelpCircle className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{activeMarket === 'TH' ? 'ควิซ' : activeMarket === 'ID' ? 'Kuis' : lang === 'vi' ? 'Đố vui' : 'Quiz'}</span>
                        </button>
                      </div>
                    </div>
                  </aside>
                </section>
              </>
            )}
          </div>
        )}
        </Suspense>
      </main>

      {/* Mobile Responsive & Footer Banner Ad Placements (hidden on CMS, Zen mode, or when no ad/preview active) */}
      {!(selectedArticle && readerZenMode) &&
        activeView !== 'cms' &&
        (showAdminAdPreview ||
          (monetizationPublic.globalEnabled && adSenseConfig.enabled) ||
          monetizationPublic.activeCampaigns.some(
            (c) => c.placementId === 'mobile_responsive' || c.placementId === 'footer_banner',
          )) && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 has-[aside]:pb-4 space-y-3">
            <div className="md:hidden">
              <AdSenseSlot
                config={adSenseConfig}
                placement="mobile_responsive"
                category={selectedCategory !== 'all' ? selectedCategory : undefined}
                globalEnabled={monetizationPublic.globalEnabled}
                disabledCategories={monetizationPublic.disabledCategories}
                disabledDevices={monetizationPublic.disabledDevices}
                directCampaign={
                  monetizationPublic.activeCampaigns.find((c) => c.placementId === 'mobile_responsive') || null
                }
                previewInAdmin={showAdminAdPreview}
                lang={lang}
              />
            </div>
            <AdSenseSlot
              config={adSenseConfig}
              placement="footer_banner"
              category={selectedCategory !== 'all' ? selectedCategory : undefined}
              globalEnabled={monetizationPublic.globalEnabled}
              disabledCategories={monetizationPublic.disabledCategories}
              disabledDevices={monetizationPublic.disabledDevices}
              directCampaign={
                monetizationPublic.activeCampaigns.find((c) => c.placementId === 'footer_banner') || null
              }
              previewInAdmin={showAdminAdPreview}
              lang={lang}
            />
          </div>
        )}

      {/* Quiet Editorial Footer (Desktop — hidden during Zen Focus Reading Mode) */}
      {!(selectedArticle && readerZenMode) && (
      <footer className="hidden md:block border-t border-stone-200/90 dark:border-stone-800/80 bg-white dark:bg-[#11100E] py-5">
        <div className="max-w-7xl mx-auto px-6 flex flex-wrap items-center justify-between gap-4 text-xs text-stone-500 dark:text-stone-400">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <BrandLogo size="sm" />
            <span>·</span>
            <span>
              {activeMarket === 'TH'
                ? 'ข่าวประเทศไทยคัดกรองจากแหล่งข่าวทางการที่ตรวจสอบแล้ว (ไม่มีข่าวเวียดนามปะปน)'
                : activeMarket === 'ID'
                ? 'Agregasi berita Indonesia dari sumber terverifikasi (tanpa campuran berita Vietnam)'
                : lang === 'vi'
                ? 'Tổng hợp tự động từ VnExpress, Tuổi Trẻ, Thanh Niên, Dân Trí, VietnamNet, CafeF, VnEconomy, CafeBiz, Vietstock, Sức khỏe & Đời sống'
                : 'Automated Vietnamese press aggregation (General, Business/Investing & Health)'}
            </span>
            <span>·</span>
            <span className="font-mono text-[11px] font-medium text-stone-600 dark:text-stone-300">
              {activeMarket === 'TH' ? 'เวอร์ชัน' : activeMarket === 'ID' ? 'Versi' : lang === 'vi' ? 'Phiên bản' : 'Version'} {APP_VERSION}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <button
              type="button"
              onClick={() => {
                setSuperAppTab('play');
                setSelectedArticle(null);
                setActiveView('superapp');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-stone-900 dark:hover:text-stone-100 font-semibold text-red-700 dark:text-red-400"
            >
              {activeMarket === 'TH' ? 'Super App (18 เกม · เรียนรู้)' : activeMarket === 'ID' ? 'Super App (18 Game · Belajar)' : 'Super App (18 Games · Learn)'}
            </button>
            {activeMarket === 'VN' && (
              <>
                <button type="button" onClick={() => setShowReelsModal(true)} className="hover:text-stone-900 dark:hover:text-stone-100">
                  {lang === 'vi' ? 'Tin Reels 60s' : 'Reels 60s'}
                </button>
                <button type="button" onClick={() => setPodcastMode('expanded')} className="hover:text-stone-900 dark:hover:text-stone-100">
                  {lang === 'vi' ? 'Podcast 2 MC' : '2-Host Podcast'}
                </button>
                <button type="button" onClick={() => setShowCompareModal(true)} className="hover:text-stone-900 dark:hover:text-stone-100">
                  {lang === 'vi' ? 'Đa góc nhìn' : 'Perspectives'}
                </button>
                <button type="button" onClick={() => setShowFlashcardsModal(true)} className="hover:text-stone-900 dark:hover:text-stone-100">
                  Flashcards EN
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLifeRelaxTab('guides');
                    setShowLifeRelaxModal(true);
                  }}
                  className="hover:text-stone-900 dark:hover:text-stone-100"
                >
                  {lang === 'vi' ? 'Cẩm nang & Thư giãn' : 'Guides & Relax'}
                </button>
                <button type="button" onClick={() => setActiveView('myday')} className="hover:text-stone-900 dark:hover:text-stone-100">
                  {lang === 'vi' ? 'Ngày của tôi' : 'My Day'}
                </button>
                <button type="button" onClick={() => setActiveView('events')} className="hover:text-stone-900 dark:hover:text-stone-100">
                  {lang === 'vi' ? 'Sự kiện & Thực thể' : 'Event Graph'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveView('original');
                    pushSeoPath('/original');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="hover:text-stone-900 dark:hover:text-stone-100"
                >
                  VISTA Original
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveView('intelligence');
                    pushSeoPath('/intelligence');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="hover:text-stone-900 dark:hover:text-stone-100"
                >
                  VISTA Intelligence
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveView('media_kit');
                    pushSeoPath('/media-kit');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="hover:text-stone-900 dark:hover:text-stone-100"
                >
                  {lang === 'vi' ? 'Quảng cáo & Hợp tác' : 'Media Kit'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveView('advertiser');
                    pushSeoPath('/advertiser');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="hover:text-stone-900 dark:hover:text-stone-100"
                >
                  {lang === 'vi' ? 'Cổng nhà QC' : 'Advertiser Portal'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveView('developers');
                    pushSeoPath('/developers');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="hover:text-stone-900 dark:hover:text-stone-100"
                >
                  {lang === 'vi' ? 'API & Membership' : 'API & Membership'}
                </button>
              </>
            )}
            <button type="button" onClick={() => setActiveView('policies')} className="hover:text-stone-900 dark:hover:text-stone-100">
              {activeMarket === 'TH' ? 'นโยบายและความเป็นส่วนตัว' : activeMarket === 'ID' ? 'Kebijakan & Privasi' : lang === 'vi' ? 'Quyền riêng tư & Chính sách' : 'Policies & Privacy'}
            </button>
            <button type="button" onClick={() => openConsentPreferences()} className="hover:text-stone-900 dark:hover:text-stone-100 cursor-pointer">
              {activeMarket === 'TH' ? 'ตั้งค่าคุกกี้' : activeMarket === 'ID' ? 'Preferensi Cookie' : lang === 'vi' ? 'Cài đặt Cookie' : 'Cookie Preferences'}
            </button>
            <button type="button" onClick={() => setActiveView('cms')} className="hover:text-stone-900 dark:hover:text-stone-100">
              {tLocale(resolveUiLocale(activeMarket, lang), 'navCMS')}
            </button>
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-6 mt-4 pt-3 border-t border-stone-200/70 dark:border-stone-800/70 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="text-stone-600 dark:text-stone-400">
            <strong className="text-stone-900 dark:text-stone-100">
              {activeMarket === 'TH' ? 'จดหมายข่าว VISTA24' : activeMarket === 'ID' ? 'Buletin VISTA24' : lang === 'vi' ? 'Bản tin VISTA24' : 'VISTA24 Briefing'}
            </strong>{' '}
            · {activeMarket === 'TH' ? 'สรุปข่าวคัดสรรยามเช้า (ตัวเลือก)' : activeMarket === 'ID' ? 'Ringkasan berita pagi pilihan (opsional).' : lang === 'vi' ? 'Điểm tin chọn lọc mỗi sáng (tùy chọn).' : 'Optional morning digest.'}
          </div>
          {newsletterSignupsEnabled ? (
            <form onSubmit={(e) => void handleNewsletterSubmit(e)} className="flex flex-wrap items-center gap-2">
              <input
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder={activeMarket === 'TH' || activeMarket === 'ID' ? 'you@example.com' : lang === 'vi' ? 'email@cuaban.com' : 'you@example.com'}
                className="px-2.5 py-1.5 rounded border border-stone-300 dark:border-stone-700 bg-transparent text-xs w-48"
              />
              <label className="inline-flex items-center gap-1.5 text-[11px] text-stone-600 dark:text-stone-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newsletterConsent}
                  onChange={(e) => setNewsletterConsent(e.target.checked)}
                  className="accent-[#B91C1C]"
                />
                {activeMarket === 'TH' ? 'ยินยอมรับข่าวสาร' : activeMarket === 'ID' ? 'Saya setuju' : lang === 'vi' ? 'Đồng ý nhận bản tin' : 'I consent'}
              </label>
              <button
                type="submit"
                disabled={newsletterSubmitting}
                className="px-3 py-1.5 rounded bg-[#141210] dark:bg-[#F4F2ED] text-white dark:text-[#141210] font-semibold text-xs disabled:opacity-50 cursor-pointer"
              >
                {activeMarket === 'TH' ? 'สมัคร' : activeMarket === 'ID' ? 'Daftar' : lang === 'vi' ? 'Đăng ký' : 'Subscribe'}
              </button>
              {newsletterStatus && (
                <span className="text-[11px] text-emerald-700 dark:text-emerald-400">{newsletterStatus}</span>
              )}
            </form>
          ) : (
            <span className="text-[11px] text-stone-500 dark:text-stone-400">
              {activeMarket === 'TH'
                ? 'ปิดรับสมัครชั่วคราวระหว่างยังไม่เปิดระบบส่งอีเมล'
                : activeMarket === 'ID'
                ? 'Pendaftaran baru dijeda selama pengiriman email dinonaktifkan.'
                : lang === 'vi'
                ? 'Đăng ký mới tạm đóng cho đến khi kích hoạt gửi email.'
                : 'New signups are paused while email delivery is disabled.'}
            </span>
          )}
        </div>
      </footer>
      )}

      {/* Compact Editorial Footer (Mobile — sits cleanly above bottom nav) */}
      {!selectedArticle && (
        <footer className="md:hidden border-t border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-950 px-4 pt-3.5 pb-20 text-center text-[11px] text-stone-500 dark:text-stone-400">
          <div className="flex flex-col items-center gap-1">
            <BrandLogo size="sm" />
            <p className="text-[11px] text-stone-500 dark:text-stone-400">
              {activeMarket === 'TH'
                ? 'ข่าวประเทศไทยคัดกรองจากแหล่งข่าวที่ตรวจสอบแล้ว'
                : activeMarket === 'ID'
                ? 'Berita Indonesia terverifikasi dari sumber tepercaya'
                : lang === 'vi'
                ? 'Tin tức 24h đa nguồn · Đọc báo AI song ngữ'
                : '24h Vietnamese Press · Bilingual AI News'}
            </p>
            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => setActiveView('policies')}
                className="underline hover:text-stone-900 dark:hover:text-stone-100"
              >
                {activeMarket === 'TH' ? 'นโยบาย' : activeMarket === 'ID' ? 'Kebijakan' : lang === 'vi' ? 'Chính sách' : 'Policies'}
              </button>
              <button
                type="button"
                onClick={() => openConsentPreferences()}
                className="underline hover:text-stone-900 dark:hover:text-stone-100"
              >
                {activeMarket === 'TH' ? 'ตั้งค่าคุกกี้' : activeMarket === 'ID' ? 'Cookie' : lang === 'vi' ? 'Cài đặt Cookie' : 'Cookie Preferences'}
              </button>
            </div>
            <p className="font-mono text-[10px] font-medium text-stone-600 dark:text-stone-300">
              {activeMarket === 'TH' ? 'เวอร์ชัน' : activeMarket === 'ID' ? 'Versi' : lang === 'vi' ? 'Phiên bản' : 'Version'} {APP_VERSION}
            </p>
          </div>
        </footer>
      )}

      {/* Lazy-Loaded Modals & Drawers */}
      <Suspense fallback={null}>
        {showBriefingModal && (
          <DailyBriefingModal
            articles={mergedArticles}
            lang={lang}
            myFeedPrefs={myFeedPrefs}
            onOpenMyFeed={() => {
              setShowBriefingModal(false);
              setShowMyFeedDrawer(true);
            }}
            onClose={() => setShowBriefingModal(false)}
            onOpenArticle={handleOpenArticle}
          />
        )}

        {showReelsModal && (
          <NewsReelsModal
            articles={mergedArticles}
            lang={lang}
            bookmarkedIds={bookmarkedIdSet}
            onToggleBookmark={handleToggleBookmark}
            onOpenArticle={handleOpenArticle}
            onClose={() => setShowReelsModal(false)}
          />
        )}

        {podcastMode !== 'closed' && (
          <PodcastShowModal
            articles={mergedArticles}
            lang={lang}
            minimized={podcastMode === 'minimized'}
            onMinimize={() => setPodcastMode('minimized')}
            onExpand={() => setPodcastMode('expanded')}
            onClose={() => setPodcastMode('closed')}
            onOpenArticle={handleOpenArticle}
          />
        )}

        {showTimelineModal && (
          <EventTimelineModal
            clusters={eventClusters}
            initialClusterId={selectedTimelineId}
            lang={lang}
            onClose={() => setShowTimelineModal(false)}
            onOpenArticle={handleOpenArticle}
          />
        )}

        {showCompareModal && (
          <MultiSourceCompareModal
            articles={mergedArticles}
            focusArticle={leadStory}
            lang={lang}
            onClose={() => setShowCompareModal(false)}
            onOpenArticle={handleOpenArticle}
          />
        )}

        {showMyFeedDrawer && (
          <MyFeedDrawer
            lang={lang}
            preferences={myFeedPrefs}
            availableSources={availableSources}
            matchingCount={myFeedArticles.length}
            onChange={handleUpdateMyFeed}
            onClose={() => {
              setShowMyFeedDrawer(false);
              setActiveView('home');
              setFeedMode('myfeed');
            }}
          />
        )}
        {showFlashcardsModal && (
          <VocabFlashcardsModal
            open={showFlashcardsModal}
            cards={vocabCards}
            lang={lang}
            onCardsChange={setVocabCards}
            onClose={() => setShowFlashcardsModal(false)}
          />
        )}

        {audioQueueMode !== 'closed' && (
          <AudioQueuePlayer
            mode={audioQueueMode}
            onModeChange={setAudioQueueMode}
            articles={filteredArticles.length > 0 ? filteredArticles : mergedArticles}
            lang={lang}
            onOpenArticle={handleOpenArticle}
          />
        )}

        {showStreakModal && (
          <ReadingStreakModal
            open={showStreakModal}
            onClose={() => setShowStreakModal(false)}
            lang={lang}
            streak={readingStreak}
            history={history}
            allArticles={mergedArticles}
            onSelectArticle={handleOpenArticle}
            onSelectCategory={(cat) => {
              handleSelectCategoryNav(cat);
            }}
          />
        )}

        {showDigestModal && (
          <DailyDigestModal
            open={showDigestModal}
            onClose={() => setShowDigestModal(false)}
            lang={lang}
            articles={mergedArticles}
            prefs={myFeedPrefs}
            utilities={liveUtilitiesData}
            settings={digestSettings}
            onChangeSettings={handleUpdateDigestSettings}
            onSendTestDigest={dispatchDigestNotification}
            onOpenArticle={handleOpenArticle}
          />
        )}

        {showMarketAlertsModal && (
          <MarketAlertsModal
            open={showMarketAlertsModal}
            onClose={() => setShowMarketAlertsModal(false)}
            lang={lang}
            utilities={liveUtilitiesData}
            rules={marketAlertRules}
            triggeredHits={activeThresholdHits}
            onChangeRules={handleUpdateMarketAlertRules}
          />
        )}

        {showNewsMapModal && (
          <NewsMapModal
            open={showNewsMapModal}
            onClose={() => setShowNewsMapModal(false)}
            articles={mergedArticles}
            utilities={liveUtilitiesData}
            lang={lang}
            activeMarket={activeMarket}
            onSelectArticle={handleOpenArticle}
          />
        )}

        {showMediaLensModal && (
          <MediaLensModal
            open={showMediaLensModal}
            onClose={() => setShowMediaLensModal(false)}
            articles={mergedArticles}
            lang={lang}
            onSelectArticle={handleOpenArticle}
          />
        )}

        {showLifeRelaxModal && (
          <LifeRelaxHubModal
            open={showLifeRelaxModal}
            initialTab={lifeRelaxTab}
            lang={lang}
            onClose={() => setShowLifeRelaxModal(false)}
            onOpenArticle={handleOpenArticle}
          />
        )}

        {showCommandPalette && (
          <VistaCommandPalette
            open={showCommandPalette}
            onClose={() => setShowCommandPalette(false)}
            lang={lang}
            darkMode={themePref === 'dark'}
            articles={mergedArticles}
            onSelectArticle={handleOpenArticle}
            onNavigate={(action) => {
              setSelectedArticle(null);
              if (action === 'toggle-lang') {
                setLang((prev) => {
                  const next = prev === 'vi' ? 'en' : 'vi';
                  try {
                    localStorage.setItem('tm24_lang', next);
                  } catch {
                    // ignore
                  }
                  return next;
                });
              } else if (action === 'toggle-theme') {
                cycleTheme();
              } else {
                setActiveView(action);
              }
            }}
          />
        )}

        {showVistaModulesNav && (
          <VistaModulesNav
            lang={lang}
            open={showVistaModulesNav}
            activeModule={
              activeView === 'radar'
                ? 'markets'
                : activeView === 'workspace'
                  ? 'workspace'
                  : activeView === 'assistant'
                    ? 'assistant'
                    : scanMode === 'scan'
                      ? 'intelligence'
                      : 'discover'
            }
            onClose={() => setShowVistaModulesNav(false)}
            onSelectModule={(mod) => {
              setSelectedArticle(null);
              if (mod.actionKey === 'home') {
                setScanMode('broadsheet');
                setActiveView('home');
              } else if (mod.actionKey === 'executive') {
                setScanMode('scan');
                setActiveView('home');
              } else if (mod.actionKey === 'radar') {
                setActiveView('radar');
              } else if (mod.actionKey === 'watchlist') {
                setShowStoryWatchModal(true);
              } else if (mod.actionKey === 'podcast') {
                setPodcastMode('expanded');
              } else if (mod.actionKey === 'flashcards') {
                setShowFlashcardsModal(true);
              } else if (mod.actionKey === 'lifestyle') {
                setLifeRelaxTab('guides');
                setShowLifeRelaxModal(true);
              } else if (mod.actionKey === 'workspace') {
                setActiveView('workspace');
              } else if (mod.actionKey === 'assistant') {
                setActiveView('assistant');
              }
            }}
          />
        )}

        {showStoryWatchModal && (
          <StoryWatchModal
            open={showStoryWatchModal}
            onClose={() => setShowStoryWatchModal(false)}
            watches={watchedStories}
            allArticles={mergedArticles}
            lang={lang}
            onRemoveWatch={(id) => {
              setWatchedStories(saveWatchedStories(watchedStories.filter((w) => w.id !== id)));
            }}
            onMarkAllSeen={() => {
              const now = new Date().toISOString();
              setWatchedStories(
                saveWatchedStories(watchedStories.map((w) => ({ ...w, lastCheckedAt: now })))
              );
              showToast(lang === 'vi' ? 'Đã đánh dấu đã xem tất cả.' : 'Marked all seen.');
            }}
            onSelectArticle={handleOpenArticle}
          />
        )}

        {showWeekendModal && (
          <WeekendEditionModal
            open={showWeekendModal}
            onClose={() => setShowWeekendModal(false)}
            articles={mergedArticles}
            history={history}
            doneIds={weekendDoneIds}
            lang={lang}
            onToggleDone={(articleId) => {
              setWeekendDoneIds((prev) => {
                const next = prev.includes(articleId)
                  ? prev.filter((id) => id !== articleId)
                  : [...prev, articleId];
                return saveWeekendDoneIds(next);
              });
            }}
            onSelectArticle={handleOpenArticle}
          />
        )}

        {showWrappedModal && (
          <ReadingWrappedModal
            open={showWrappedModal}
            onClose={() => setShowWrappedModal(false)}
            history={history}
            quotes={savedQuotes}
            streakDays={readingStreak.currentStreak}
            lang={lang}
          />
        )}
      </Suspense>

      {/* Mobile AI & Newsroom Utilities Bottom Sheet (keeps main Mobile feed ultra-compact) */}
      {!selectedArticle && showMobileToolsSheet && (
        <div className="md:hidden fixed inset-0 z-40">
          <button
            type="button"
            aria-label={lang === 'vi' ? 'Đóng tiện ích' : 'Close tools'}
            onClick={() => setShowMobileToolsSheet(false)}
            className="absolute inset-0 bg-stone-950/45 backdrop-blur-[2px]"
          />
          <div className="tm24-sheet-up absolute left-0 right-0 bottom-[58px] bg-white dark:bg-[#161412] border-t border-stone-200/90 dark:border-stone-800 rounded-t-2xl shadow-2xl p-4 space-y-3 pb-safe">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#B91C1C] dark:text-[#F87171]" />
                <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                  {lang === 'vi' ? 'Trung tâm AI & Tiện ích' : 'AI & Newsroom Tools'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMobileToolsSheet(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={classifyingAI}
                onClick={() => {
                  setShowMobileToolsSheet(false);
                  void handleRunAiClassification();
                }}
                className="col-span-2 flex items-center justify-center gap-2 h-11 rounded-xl bg-[#B91C1C] text-white text-xs font-semibold hover:bg-[#991B1B] disabled:opacity-50"
              >
                {classifyingAI ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>{classifyingAI ? t(lang, 'aiClassifying') : t(lang, 'aiClassify')}</span>
              </button>

              <button
                type="button"
                disabled={syncingFeed}
                onClick={() => {
                  setShowMobileToolsSheet(false);
                  void fetchLiveFeeds(true);
                }}
                className="flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-[#F8F6F2] dark:bg-stone-900 text-xs font-medium text-stone-800 dark:text-stone-100 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171] ${syncingFeed ? 'animate-spin' : ''}`} />
                <span>{lang === 'vi' ? 'Cập nhật tin' : 'Refresh Feed'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowMobileToolsSheet(false);
                  setScanMode((m) => (m === 'scan' ? 'broadsheet' : 'scan'));
                }}
                className={`flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl border text-xs font-medium ${
                  scanMode === 'scan'
                    ? 'border-[#141210] dark:border-stone-100 bg-[#141210] dark:bg-stone-100 text-white dark:text-stone-950 font-semibold'
                    : 'border-stone-200 dark:border-stone-800 bg-[#F8F6F2] dark:bg-stone-900 text-stone-800 dark:text-stone-100'
                }`}
              >
                <Zap className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                <span>{lang === 'vi' ? 'Đọc nhanh' : 'Scan Mode'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowMobileToolsSheet(false);
                  setShowDigestModal(true);
                }}
                className="flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-[#F8F6F2] dark:bg-stone-900 text-xs font-medium text-stone-800 dark:text-stone-100"
              >
                <Sun className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>{lang === 'vi' ? 'Bản tin 7h/21h' : 'Daily Digest'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowMobileToolsSheet(false);
                  setShowMarketAlertsModal(true);
                }}
                className="flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-[#F8F6F2] dark:bg-stone-900 text-xs font-medium text-stone-800 dark:text-stone-100"
              >
                <BellRing className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                <span>
                  {lang === 'vi'
                    ? `Cảnh báo giá${activeThresholdHits.length > 0 ? ` (${activeThresholdHits.length})` : ''}`
                    : `Alerts${activeThresholdHits.length > 0 ? ` (${activeThresholdHits.length})` : ''}`}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowMobileToolsSheet(false);
                  setShowNewsMapModal(true);
                }}
                className="flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-[#F8F6F2] dark:bg-stone-900 text-xs font-medium text-stone-800 dark:text-stone-100"
              >
                <MapPin className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                <span>{lang === 'vi' ? 'Bản đồ tin' : 'News Map'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowMobileToolsSheet(false);
                  setShowMediaLensModal(true);
                }}
                className="flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-[#F8F6F2] dark:bg-stone-900 text-xs font-medium text-stone-800 dark:text-stone-100"
              >
                <Radar className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                <span>{lang === 'vi' ? 'Ít báo đưa' : 'Blindspots'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowMobileToolsSheet(false);
                  setShowStoryWatchModal(true);
                }}
                className="flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-[#F8F6F2] dark:bg-stone-900 text-xs font-medium text-stone-800 dark:text-stone-100"
              >
                <Bell className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                <span>
                  {lang === 'vi'
                    ? `Bám sát${watchedStories.length > 0 ? ` (${watchedStories.length})` : ''}`
                    : `Watch${watchedStories.length > 0 ? ` (${watchedStories.length})` : ''}`}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowMobileToolsSheet(false);
                  setShowWeekendModal(true);
                }}
                className="flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-[#F8F6F2] dark:bg-stone-900 text-xs font-medium text-stone-800 dark:text-stone-100"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                <span>{lang === 'vi' ? 'Cuối tuần' : 'Weekend'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowMobileToolsSheet(false);
                  setShowWrappedModal(true);
                }}
                className="flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-[#F8F6F2] dark:bg-stone-900 text-xs font-medium text-stone-800 dark:text-stone-100"
              >
                <BarChart3 className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                <span>{lang === 'vi' ? 'Thống kê đọc' : 'Wrapped'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowMobileToolsSheet(false);
                  setShowBriefingModal(true);
                }}
                className="flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-[#F8F6F2] dark:bg-stone-900 text-xs font-medium text-stone-800 dark:text-stone-100"
              >
                <Headphones className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                <span>{lang === 'vi' ? 'Bản tin 60s' : '60s Briefing'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowMobileToolsSheet(false);
                  setShowFlashcardsModal(true);
                }}
                className="flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-[#F8F6F2] dark:bg-stone-900 text-xs font-medium text-stone-800 dark:text-stone-100"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                <span>Flashcards ({vocabCards.length})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowMobileToolsSheet(false);
                  setShowCompareModal(true);
                }}
                className="flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-[#F8F6F2] dark:bg-stone-900 text-xs font-medium text-stone-800 dark:text-stone-100"
              >
                <Scale className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                <span>{lang === 'vi' ? 'Đa góc nhìn' : 'Compare'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowMobileToolsSheet(false);
                  setAudioQueueMode('expanded');
                }}
                className="flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-[#F8F6F2] dark:bg-stone-900 text-xs font-medium text-stone-800 dark:text-stone-100"
              >
                <Car className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                <span>{lang === 'vi' ? 'Radio Lái xe' : 'Drive Audio'}</span>
              </button>

              <button
                type="button"
                disabled={Boolean(offlinePackProgress)}
                onClick={() => {
                  setShowMobileToolsSheet(false);
                  void handleDownloadOfflinePack();
                }}
                className="flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-[#F8F6F2] dark:bg-stone-900 text-xs font-medium text-stone-800 dark:text-stone-100 disabled:opacity-60"
              >
                <CloudDownload className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                <span>
                  {offlinePackProgress
                    ? `${offlinePackProgress.done}/${offlinePackProgress.total}`
                    : lang === 'vi'
                      ? 'Gói 20 tin Offline'
                      : '20 Offline Pack'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowMobileToolsSheet(false);
                  setShowStreakModal(true);
                }}
                className="flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-[#F8F6F2] dark:bg-stone-900 text-xs font-medium text-stone-800 dark:text-stone-100"
              >
                <Compass className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                <span>{lang === 'vi' ? `Chuỗi ${readingStreak.currentStreak} ngày` : `Streak ${readingStreak.currentStreak}d`}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowMobileToolsSheet(false);
                  setShowMyFeedDrawer(true);
                }}
                className="flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-[#F8F6F2] dark:bg-stone-900 text-xs font-medium text-stone-800 dark:text-stone-100"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                <span>{lang === 'vi' ? 'Chủ đề Theo dõi' : 'My Topics'}</span>
              </button>
            </div>

            <div className="pt-1 border-t border-stone-100 dark:border-stone-800 flex justify-center">
              <PWAInstallButton lang={lang} />
            </div>
          </div>
        </div>
      )}

      {/* Mobile 5th Hub Bottom Sheet: Account, Sign-In, Topics & Alerts */}
      {!selectedArticle && showMobileAccountSheet && (
        <div className="md:hidden fixed inset-0 z-40">
          <button
            type="button"
            aria-label={lang === 'vi' ? 'Đóng menu tài khoản' : 'Close account menu'}
            onClick={() => setShowMobileAccountSheet(false)}
            className="absolute inset-0 bg-stone-950/45 backdrop-blur-[2px]"
          />
          <div className="tm24-sheet-up absolute left-0 right-0 bottom-[58px] bg-white dark:bg-[#161412] border-t border-stone-200/90 dark:border-stone-800 rounded-t-2xl shadow-2xl p-4 space-y-3 pb-safe">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-full bg-red-700 text-white flex items-center justify-center overflow-hidden text-sm font-semibold shrink-0">
                  {userProfile?.photoURL ? (
                    <img
                      src={userProfile.photoURL}
                      alt={userProfile.displayName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : userProfile ? (
                    userProfile.displayName.charAt(0).toUpperCase()
                  ) : (
                    <UserIcon className="w-4 h-4" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">
                    {userProfile ? userProfile.displayName : lang === 'vi' ? 'Tài khoản độc giả' : 'Reader Account'}
                  </p>
                  <div className="flex items-center gap-2 text-[11px] text-stone-500 dark:text-stone-400">
                    <span className="font-mono text-[10px] font-medium text-stone-600 dark:text-stone-300">
                      {APP_VERSION}
                    </span>
                    {userProfile && (
                      <>
                        <span>·</span>
                        <span className="text-red-700 dark:text-red-400 font-medium truncate">
                          {lang === 'vi' ? ROLE_META[userProfile.role].labelVi : ROLE_META[userProfile.role].labelEn}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowMobileAccountSheet(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {userProfile ? (
              <p className="text-xs text-stone-500 dark:text-stone-400 truncate px-1">{userProfile.email}</p>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setShowMobileAccountSheet(false);
                  void handleSignIn();
                }}
                disabled={signingIn}
                className="w-full flex items-center justify-center gap-2 h-11 rounded-xl bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-950 text-xs font-semibold hover:opacity-90 disabled:opacity-70 transition-opacity"
              >
                {signingIn ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <UserIcon className="w-4 h-4" />
                )}
                <span>
                  {signingIn
                    ? lang === 'vi'
                      ? 'Đang đăng nhập...'
                      : 'Signing in...'
                    : lang === 'vi'
                      ? `Đăng nhập Google · ${APP_VERSION}`
                      : `Sign in with Google · ${APP_VERSION}`}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setShowMobileAccountSheet(false);
                setSuperAppTab('play');
                setSelectedArticle(null);
                setActiveView('superapp');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="w-full flex items-center justify-between gap-2 px-3.5 h-10 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-semibold transition-colors"
            >
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> VISTA24 Super App
              </span>
              <span className="text-[10px] opacity-90 font-normal">Play · Learn · Tools</span>
            </button>

            {/* Quick Reader Personalization Controls */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowMobileAccountSheet(false);
                  setShowMyFeedDrawer(true);
                }}
                className="flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-[#F9F8F6] dark:bg-stone-950 text-xs font-medium text-stone-700 dark:text-stone-200"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-red-700 dark:text-red-400" />
                <span>{lang === 'vi' ? 'Chủ đề Theo dõi' : 'My Topics'}</span>
              </button>

              <button
                type="button"
                onClick={() => void handlePushToggle()}
                className={`flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl border text-xs font-medium ${
                  pushPermission === 'granted'
                    ? 'border-emerald-600/30 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                    : 'border-stone-200 dark:border-stone-800 bg-[#F9F8F6] dark:bg-stone-950 text-stone-700 dark:text-stone-200'
                }`}
              >
                {pushPermission === 'granted' ? (
                  <BellRing className="w-3.5 h-3.5" />
                ) : (
                  <Bell className="w-3.5 h-3.5 text-red-700 dark:text-red-400" />
                )}
                <span>{lang === 'vi' ? 'Thông báo nóng' : 'Breaking Alerts'}</span>
              </button>
            </div>

            {userProfile && (
              <div className="pt-1 border-t border-stone-100 dark:border-stone-800 flex items-center gap-2">
                {ROLE_META[userProfile.role].canAccessCMS && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowMobileAccountSheet(false);
                      setSelectedArticle(null);
                      setActiveView('cms');
                    }}
                    className="flex-1 flex items-center justify-center gap-1.5 h-10 rounded-xl border border-stone-200 dark:border-stone-800 text-xs font-medium text-stone-700 dark:text-stone-200"
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span>{t(lang, 'navCMS')}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setShowMobileAccountSheet(false);
                    void handleSignOut();
                  }}
                  className="flex-1 flex items-center justify-center gap-1.5 h-10 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 text-xs font-semibold text-red-700 dark:text-red-400"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{t(lang, 'signOut')}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================
          MOBILE THUMB-ZONE BOTTOM NAVIGATION BAR (5 Tabs, <= 15% cap)
          Hidden inside ArticleReader where the dedicated Reader Bar takes over
      ========================================================= */}
      {!selectedArticle && (
        <nav
          aria-label="Mobile Navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white/95 dark:bg-stone-950/95 backdrop-blur-md border-t border-stone-200 dark:border-stone-800 pb-safe"
        >
          <div className="h-[58px] grid grid-cols-5 items-center">
            <button
              type="button"
              onClick={() => {
                setShowMobileAccountSheet(false);
                setSelectedArticle(null);
                setActiveView('home');
              }}
              className={`flex flex-col items-center justify-center min-h-[44px] ${
                activeView === 'home' && !selectedArticle && !showMobileAccountSheet
                  ? 'text-red-700 dark:text-red-400 font-semibold'
                  : 'text-stone-500 dark:text-stone-400'
              }`}
            >
              <Home className="w-5 h-5" />
              <span className="text-[10px] mt-0.5">{tLocale(resolveUiLocale(activeMarket, lang), 'navHome')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowMobileAccountSheet(false);
                setSelectedArticle(null);
                setActiveView('foryou');
              }}
              className={`flex flex-col items-center justify-center min-h-[44px] ${
                activeView === 'foryou' && !selectedArticle && !showMobileAccountSheet
                  ? 'text-red-700 dark:text-red-400 font-semibold'
                  : 'text-stone-500 dark:text-stone-400'
              }`}
            >
              <Sparkles className="w-5 h-5" />
              <span className="text-[10px] mt-0.5">{tLocale(resolveUiLocale(activeMarket, lang), 'navForYou')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowMobileAccountSheet(false);
                setSelectedArticle(null);
                setActiveView('library');
              }}
              className={`flex flex-col items-center justify-center min-h-[44px] ${
                activeView === 'library' && !selectedArticle && !showMobileAccountSheet
                  ? 'text-red-700 dark:text-red-400 font-semibold'
                  : 'text-stone-500 dark:text-stone-400'
              }`}
            >
              <Bookmark className="w-5 h-5" />
              <span className="text-[10px] mt-0.5">{lang === 'vi' ? 'Thư viện' : 'Library'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowMobileAccountSheet(false);
                setSelectedArticle(null);
                setActiveView('cms');
              }}
              className={`flex flex-col items-center justify-center min-h-[44px] ${
                activeView === 'cms' && !selectedArticle && !showMobileAccountSheet
                  ? 'text-red-700 dark:text-red-400 font-semibold'
                  : 'text-stone-500 dark:text-stone-400'
              }`}
            >
              <Shield className="w-5 h-5" />
              <span className="text-[10px] mt-0.5">CMS</span>
            </button>

            {/* 5th Tab: Account / Sign-In moved to Bottom Thumb-Zone */}
            <button
              type="button"
              onClick={() => setShowMobileAccountSheet((v) => !v)}
              className={`flex flex-col items-center justify-center min-h-[44px] px-1 ${
                showMobileAccountSheet
                  ? 'text-red-700 dark:text-red-400 font-semibold'
                  : 'text-stone-500 dark:text-stone-400'
              }`}
            >
              {userProfile ? (
                <span className="w-5 h-5 rounded-full bg-red-700 text-white flex items-center justify-center overflow-hidden text-[10px] font-bold">
                  {userProfile.photoURL ? (
                    <img
                      src={userProfile.photoURL}
                      alt={userProfile.displayName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    userProfile.displayName.charAt(0).toUpperCase()
                  )}
                </span>
              ) : (
                <UserIcon className="w-5 h-5" />
              )}
              <span className="text-[10px] mt-0.5 max-w-[60px] truncate">
                {userProfile
                  ? userProfile.displayName.split(' ').slice(-1)[0]
                  : lang === 'vi'
                    ? 'Tài khoản'
                    : 'Account'}
              </span>
            </button>
          </div>
        </nav>
      )}

      {/* Floating Smooth Scroll-to-Top on Home Feed */}
      {!selectedArticle && showBackToTop && !showMobileAccountSheet && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label={lang === 'vi' ? 'Lên đầu trang' : 'Back to top'}
          className="tm24-fade-in tm24-press fixed bottom-20 md:bottom-6 right-4 z-40 inline-flex items-center justify-center w-10 h-10 rounded-xl border border-stone-200/90 dark:border-stone-700/80 bg-white/95 dark:bg-[#161412]/95 text-[#B91C1C] dark:text-[#F87171] shadow-lg backdrop-blur-md hover:border-[#B91C1C]/40"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
      )}

      {/* Floating Admin-only Ad Placement Wireframe Bar */}
      {showAdminAdPreview && activeView !== 'cms' && !showMobileAccountSheet && (
        <div className="tm24-fade-in fixed bottom-20 md:bottom-6 left-4 z-40 max-w-[calc(100vw-5rem)] rounded-xl border border-stone-700/90 bg-[#141210]/95 text-[#F4F2ED] shadow-lg backdrop-blur-md px-3 py-2 flex items-center gap-2.5 text-xs">
          <Eye className="w-3.5 h-3.5 text-[#F87171] shrink-0" />
          <span className="font-medium truncate">
            {lang === 'vi' ? 'Xem thử vị trí QC (chỉ Admin)' : 'Ad Wireframe (Admin)'}
          </span>
          <button
            type="button"
            onClick={() => {
              setSelectedArticle(null);
              setActiveView('cms');
            }}
            className="shrink-0 px-2 py-1 rounded border border-stone-600 hover:border-stone-400 text-[11px] font-semibold transition-colors"
          >
            {lang === 'vi' ? 'Cài đặt' : 'Manage'}
          </button>
          <button
            type="button"
            onClick={() => handleToggleAdminAdPreview(false)}
            className="shrink-0 px-2 py-1 rounded bg-[#B91C1C] hover:bg-red-700 text-white text-[11px] font-semibold transition-colors"
          >
            {lang === 'vi' ? 'Tắt' : 'Off'}
          </button>
        </div>
      )}

      {/* CMP Consent Banner (localized VI/EN/TH/ID) */}
      <ConsentBanner
        lang={lang}
        locale={resolveUiLocale(activeMarket, lang)}
        cmpEnabled={monetizationPublic.cmpEnabled}
        onOpenPolicies={() => {
          setSelectedArticle(null);
          setActiveView('policies');
        }}
      />

      {/* Offline Connectivity Indicator */}
      <OfflineIndicator lang={lang} />
    </div>
  );
}

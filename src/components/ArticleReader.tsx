import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bell,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CloudDownload,
  CloudOff,
  ExternalLink,
  Eye,
  Flame,
  Gauge,
  HelpCircle,
  Image as ImageIcon,
  Languages,
  Lightbulb,
  Link2,
  Loader2,
  Maximize2,
  MessageSquare,
  Quote,
  Scale,
  Send,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Square,
  ThumbsUp,
  Trash2,
  Type,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  AdSenseSettings,
  AIDigest,
  ArticleComment,
  CATEGORIES,
  CategoryId,
  Lang,
  NewsArticle,
  ROLE_META,
  UserProfile,
} from '../types';
import { formatRelativeTime, t } from '../lib/i18n';
import { GoogleNewsVoicePlayer } from '../lib/googleTtsPlayer';
import { EditorialImage } from './EditorialImage';
import { AdSenseSlot } from './AdSenseSlot';
import { QuoteShareModal } from './QuoteShareModal';
import { ArticlePollCard } from './ArticlePollCard';
import { MultiSourceCompareModal } from './MultiSourceCompareModal';
import { BUILTIN_NEWS_DICT, upsertVocabFlashcard, VocabFlashcard } from '../lib/vocabFlashcards';
import {
  ArticleInlineImage,
  getCachedFullArticle,
  prefetchArticleContent,
  saveCachedFullArticle,
} from '../lib/articlePrefetch';
import {
  areDuplicateEditorialImages,
  buildArticleSeoPath,
  buildArticleSeoUrl,
  buildCategorySeoPath,
} from '../lib/seo';
import {
  HIGHLIGHT_COLOR_META,
  HighlightColor,
  makeQuoteFingerprint,
  SavedQuoteItem,
  toggleSavedQuote,
  upsertQuoteAnnotation,
} from '../lib/savedQuotes';
import { buildTenSecondTakeaways } from '../lib/readerIntelligence';
import { TenSecondTakeawayCard } from './TenSecondTakeawayCard';

import { RsvpSpeedReaderModal } from './RsvpSpeedReaderModal';
import { AskArticlePanel } from './AskArticlePanel';
import { TwoSidedDebateCard } from './TwoSidedDebateCard';
import { ArticleChangelogBar } from './ArticleChangelogBar';
import { LiveEditorialPinCard } from './LiveEditorialPinCard';
import {
  useVistaIntelligenceBrief,
  VistaIntelligenceBriefPanel,
} from './VistaIntelligenceBriefCard';
import { useVistaImpact, VistaImpactPanel } from './VistaImpactCard';
import { AutoAiBadgeIcon } from './AutoAiBadgeIcon';
import { ArticleMetricContextStrip } from './ArticleMetricContextStrip';
import { WalletImpactCalculator } from './WalletImpactCalculator';
import { ArticleEntityCards } from './ArticleEntityCards';
import type { DailyUtilitiesPayload } from './DailyLifeHubModal';
import {
  buildArticleChangelog,
  detectArticleMetricContexts,
  detectWalletImpactTopic,
  extractArticleEntities,
} from '../lib/editorialInsights';

interface ArticleReaderProps {
  article: NewsArticle;
  allArticles: NewsArticle[];
  lang: Lang;
  onToggleLang: () => void;
  user: UserProfile | null;
  authReady: boolean;
  onSignIn: () => void;
  onClose: () => void;
  onSelectArticle: (article: NewsArticle) => void;
  onSelectCategory: (category: CategoryId) => void;
  onSearchTag: (tag: string) => void;
  isBookmarked: boolean;
  isSavedOffline: boolean;
  onToggleBookmark: (article: NewsArticle) => void;
  onToggleOffline: (article: NewsArticle) => void;
  adSenseConfig: AdSenseSettings;
  onPublishRssToCms?: (article: NewsArticle) => Promise<NewsArticle | null>;
  onArticleEnriched?: (enriched: NewsArticle) => void;
  vocabCount?: number;
  onVocabCardsUpdated?: (next: VocabFlashcard[]) => void;
  onOpenFlashcards?: () => void;
  savedQuotes?: SavedQuoteItem[];
  onSavedQuotesUpdated?: (next: SavedQuoteItem[]) => void;
  onZenModeChange?: (active: boolean) => void;
  utilities?: DailyUtilitiesPayload | null;
  isWatchedStory?: boolean;
  onToggleWatchStory?: (article: NewsArticle) => void;
  previewAdsInAdmin?: boolean;
  globalAdsEnabled?: boolean;
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120) || `item-${Date.now()}`;
}

export const ArticleReader: React.FC<ArticleReaderProps> = ({
  article,
  allArticles,
  lang,
  onToggleLang,
  user,
  authReady,
  onSignIn,
  onClose,
  onSelectArticle,
  onSelectCategory,
  onSearchTag,
  isBookmarked,
  isSavedOffline,
  onToggleBookmark,
  onToggleOffline,
  adSenseConfig,
  onPublishRssToCms,
  onArticleEnriched,
  vocabCount = 0,
  onVocabCardsUpdated,
  onOpenFlashcards,
  savedQuotes = [],
  onSavedQuotesUpdated,
  onZenModeChange,
  utilities = null,
  isWatchedStory = false,
  onToggleWatchStory,
  previewAdsInAdmin = false,
  globalAdsEnabled = true,
}) => {
  const [editingNoteFp, setEditingNoteFp] = useState<string | null>(null);
  const [draftNoteText, setDraftNoteText] = useState<string>('');
  const [digest, setDigest] = useState<AIDigest | null>(null);
  const [loadingDigest, setLoadingDigest] = useState(false);
  const [digestError, setDigestError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showSharePanel, setShowSharePanel] = useState(false);
  const [showQuoteModal, setShowQuoteModal] = useState(false);
  const [quoteModalInitialText, setQuoteModalInitialText] = useState<string | undefined>(undefined);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const [vocabMode, setVocabMode] = useState(true);
  const [selectedVocab, setSelectedVocab] = useState<{
    word: string;
    partOfSpeech: string;
    ipa: string;
    meaningVi: string;
    newsNoteVi: string;
    exampleEn: string;
    loading: boolean;
    saved: boolean;
  } | null>(null);
  const [readProgress, setReadProgress] = useState(0);

  // Reader utility: Font size (persisted) + Audio News TTS + Quick Reactions
  const [fontScale, setFontScale] = useState<'sm' | 'md' | 'lg' | 'xl'>(() => {
    try {
      const saved = localStorage.getItem('tm24_font_scale');
      if (saved === 'sm' || saved === 'md' || saved === 'lg' || saved === 'xl') return saved;
    } catch {
      // ignore
    }
    return 'md';
  });
  const [voiceState, setVoiceState] = useState<'idle' | 'loading' | 'playing'>('idle');
  const [speechRate, setSpeechRate] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('tm24_speech_rate'));
      if ([0.9, 1.0, 1.25, 1.5, 1.75, 2.0].includes(saved)) return saved;
    } catch {
      // ignore
    }
    return 1.0;
  });
  const [speedReadMode, setSpeedReadMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('tm24_speed_read') === '1';
    } catch {
      return false;
    }
  });
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [showRsvpModal, setShowRsvpModal] = useState(false);
  const [showReaderToolsMenu, setShowReaderToolsMenu] = useState(false);
  const [failedInlineUrls, setFailedInlineUrls] = useState<Record<string, boolean>>({});
  const [directFallbackInlineUrls, setDirectFallbackInlineUrls] = useState<Record<string, boolean>>({});
  const onArticleEnrichedRef = useRef(onArticleEnriched);
  onArticleEnrichedRef.current = onArticleEnriched;
  const articleSnapshotRef = useRef(article);
  articleSnapshotRef.current = article;
  const toolsMenuRef = useRef<HTMLDivElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number; ignore: boolean } | null>(null);
  const lightboxTouchStartXRef = useRef<number | null>(null);
  const voicePlayerRef = useRef<GoogleNewsVoicePlayer | null>(null);
  const vistaBrief = useVistaIntelligenceBrief(article, lang);
  const vistaImpact = useVistaImpact(article, lang);
  const isSpeaking = voiceState === 'playing' || voiceState === 'loading';
  const [selectedReaction, setSelectedReaction] = useState<'useful' | 'insightful' | 'hot' | null>(() => {
    try {
      const v = localStorage.getItem(`tm24_react_${article.id}`);
      if (v === 'useful' || v === 'insightful' || v === 'hot') return v;
    } catch {
      // ignore
    }
    return null;
  });

  // Full Vietnamese article extraction + inline original photos + full English translation (0ms from prefetch!)
  const initialPrefetched = getCachedFullArticle(article.id);
  const [fullContentVi, setFullContentVi] = useState<string>(
    initialPrefetched?.contentVi || article.contentVi
  );
  const [fullImageUrl, setFullImageUrl] = useState<string>(
    initialPrefetched?.imageUrl || article.imageUrl
  );
  const [inlineImages, setInlineImages] = useState<ArticleInlineImage[]>(
    initialPrefetched?.images || []
  );
  const [loadingFullArticle, setLoadingFullArticle] = useState(false);
  const [fullExtracted, setFullExtracted] = useState<boolean>(Boolean(initialPrefetched));

  const [fullEn, setFullEn] = useState<{
    titleEn: string;
    summaryEn: string;
    contentEn: string;
    paragraphsEn: string[];
  } | null>(() => {
    const viParas = article.contentVi.split(/\n+/).map((p) => p.trim()).filter(Boolean);
    const enParas = (article.contentEn || '').split(/\n+/).map((p) => p.trim()).filter(Boolean);
    const hasFullEn =
      enParas.length > 0 &&
      enParas.length >= Math.max(1, viParas.length - 1) &&
      article.contentEn.length >= Math.max(220, Math.floor(article.contentVi.length * 0.55));
    return hasFullEn
      ? {
          titleEn: article.titleEn || article.titleVi,
          summaryEn: article.summaryEn || article.summaryVi,
          contentEn: article.contentEn,
          paragraphsEn: enParas,
        }
      : null;
  });
  const [loadingFullEn, setLoadingFullEn] = useState(false);
  const [enTranslateError, setEnTranslateError] = useState<string | null>(null);
  const [showParallelVi, setShowParallelVi] = useState(false);
  const [bilingualInline, setBilingualInline] = useState(false);
  const [showAskPanel, setShowAskPanel] = useState(false);
  const [askTerm, setAskTerm] = useState<string | null>(null);
  const [highlightedPhrase, setHighlightedPhrase] = useState<string>('');

  // Real-time comments state
  const [comments, setComments] = useState<ArticleComment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [promotingToCms, setPromotingToCms] = useState(false);
  const [activeOrigin, setActiveOrigin] = useState<'cms' | 'rss'>(article.origin);

  useEffect(() => {
    setActiveOrigin(article.origin);
    setDigestError(null);
    setCommentError(null);
    const prefetched = getCachedFullArticle(article.id);
    const resolvedVi = prefetched?.contentVi || article.contentVi;
    setFullContentVi(resolvedVi);
    setFullImageUrl(prefetched?.imageUrl || article.imageUrl);
    setInlineImages((prefetched?.images || []).slice(0, 4));
    setFailedInlineUrls({});
    setDirectFallbackInlineUrls({});
    setEnTranslateError(null);
    setLightboxIndex(null);
    setShowRsvpModal(false);
    setShowReaderToolsMenu(false);
    setQuoteModalInitialText(undefined);
    setShowAskPanel(false);
    setAskTerm(null);
    setHighlightedPhrase('');
    setBilingualInline(false);

    // Restore cached AI digest immediately if available
    try {
      const cachedDigestRaw = localStorage.getItem(`tm24_digest_${article.id}`);
      setDigest(cachedDigestRaw ? (JSON.parse(cachedDigestRaw) as AIDigest) : null);
    } catch {
      setDigest(null);
    }

    // Re-extract if not in v2 cache yet so original inline photos are loaded too
    const hasPrefetched = Boolean(prefetched);
    setFullExtracted(hasPrefetched || !article.sourceUrl);
    const viParas = resolvedVi.split(/\n+/).map((p) => p.trim()).filter(Boolean);
    const enParas = (article.contentEn || '').split(/\n+/).map((p) => p.trim()).filter(Boolean);
    const hasFullEn =
      enParas.length > 0 &&
      enParas.length >= Math.max(1, viParas.length - 1) &&
      article.contentEn.length >= Math.max(220, Math.floor(article.contentVi.length * 0.55));
    if (hasFullEn) {
      setFullEn({
        titleEn: article.titleEn || article.titleVi,
        summaryEn: article.summaryEn || article.summaryVi,
        contentEn: article.contentEn,
        paragraphsEn: enParas,
      });
    } else {
      try {
        const cachedEnRaw = localStorage.getItem(`tm24_en_${article.id}`);
        if (cachedEnRaw) {
          const parsedEn = JSON.parse(cachedEnRaw) as {
            titleEn: string;
            summaryEn: string;
            contentEn: string;
            paragraphsEn: string[];
          };
          setFullEn(parsedEn && Array.isArray(parsedEn.paragraphsEn) ? parsedEn : null);
        } else {
          setFullEn(null);
        }
      } catch {
        setFullEn(null);
      }
    }
    try {
      const savedReact = localStorage.getItem(`tm24_react_${article.id}`);
      setSelectedReaction(
        savedReact === 'useful' || savedReact === 'insightful' || savedReact === 'hot' ? savedReact : null
      );
    } catch {
      setSelectedReaction(null);
    }
    voicePlayerRef.current?.stop();
    setVoiceState('idle');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [article.id]);

  // Stop audio TTS & reset Zen mode cleanly on unmount
  useEffect(() => {
    return () => {
      voicePlayerRef.current?.stop();
    };
  }, [lang]);

  useEffect(() => {
    onZenModeChange?.(zenMode);
  }, [zenMode, onZenModeChange]);

  useEffect(() => {
    return () => {
      onZenModeChange?.(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 1. Automatically fetch full multi-paragraph Vietnamese article + original photos (stable deps so parent re-renders NEVER cancel!)
  useEffect(() => {
    const cachedHit = getCachedFullArticle(article.id);
    if (cachedHit && cachedHit.contentVi.length > 180) {
      setFullContentVi(cachedHit.contentVi);
      if (cachedHit.imageUrl) setFullImageUrl(cachedHit.imageUrl);
      setInlineImages((cachedHit.images || []).slice(0, 4));
      setFullExtracted(true);
      setLoadingFullArticle(false);
      return;
    }
    if (!article.sourceUrl) {
      setFullExtracted(true);
      return;
    }
    let cancelled = false;
    const loadFull = async () => {
      setLoadingFullArticle(true);
      try {
        const data = await prefetchArticleContent(article.id, article.sourceUrl);
        if (cancelled) return;
        const currentArt = articleSnapshotRef.current;
        if (data?.contentVi && data.contentVi.length > 180) {
          const cappedImgs = (data.images || []).slice(0, 4);
          saveCachedFullArticle(article.id, { ...data, images: cappedImgs });
          setFullContentVi(data.contentVi);
          setInlineImages(cappedImgs);
          setEnTranslateError(null);
          const nextImage = data.imageUrl || currentArt.imageUrl;
          if (data.imageUrl) setFullImageUrl(data.imageUrl);
          // Clear stale short EN translation so EN translates the newly fetched full Vietnamese article
          const nextViCount = data.contentVi.split(/\n+/).filter((p) => p.trim()).length;
          setFullEn((prev) =>
            prev &&
            prev.paragraphsEn.length >= Math.max(1, nextViCount - 1) &&
            prev.contentEn.length >= Math.floor(data.contentVi.length * 0.5)
              ? prev
              : null
          );
          onArticleEnrichedRef.current?.({
            ...currentArt,
            contentVi: data.contentVi,
            imageUrl: nextImage,
          });
        }
      } catch {
        // Keep RSS content gracefully if offline or source unreachable
      } finally {
        if (!cancelled) {
          setLoadingFullArticle(false);
          setFullExtracted(true);
        }
      }
    };
    void loadFull();
    return () => {
      cancelled = true;
    };
  }, [article.id, article.sourceUrl]);

  // 2. Automatically translate ENTIRE Vietnamese article paragraph-by-paragraph into English whenever lang === 'en'
  const translateFullToEnglish = async (sourceViContent: string) => {
    setLoadingFullEn(true);
    setEnTranslateError(null);
    try {
      const res = await fetch('/api/ai/translate-article', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: article.id,
          titleVi: article.titleVi,
          summaryVi: article.summaryVi,
          contentVi: sourceViContent,
          mode: 'turbo',
        }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error('Máy chủ API dịch thuật chưa phản hồi JSON. Vui lòng kiểm tra cấu hình triển khai.');
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not translate the full article to English.');
      }
      const parasEn: string[] =
        Array.isArray(data.paragraphsEn) && data.paragraphsEn.length > 0
          ? data.paragraphsEn.map((p: unknown) => String(p || '').trim()).filter(Boolean)
          : String(data.contentEn || sourceViContent)
              .split(/\n+/)
              .map((p) => p.trim())
              .filter(Boolean);
      const translated = {
        titleEn: String(data.titleEn || article.titleVi),
        summaryEn: String(data.summaryEn || article.summaryVi),
        paragraphsEn: parasEn,
        contentEn: parasEn.join('\n\n'),
      };
      setFullEn(translated);
      try {
        localStorage.setItem(`tm24_en_${article.id}`, JSON.stringify(translated));
      } catch {
        // ignore storage quota
      }
      onArticleEnriched?.({
        ...article,
        contentVi: sourceViContent,
        imageUrl: fullImageUrl,
        titleEn: translated.titleEn,
        summaryEn: translated.summaryEn,
        contentEn: translated.contentEn,
      });
    } catch (err) {
      setEnTranslateError(err instanceof Error ? err.message : 'Translation error');
    } finally {
      setLoadingFullEn(false);
    }
  };

  useEffect(() => {
    if (lang !== 'en') return;
    if (!fullExtracted || loadingFullArticle) return; // Wait until full Vietnamese extraction completes!
    if (fullEn || loadingFullEn || enTranslateError) return;
    void translateFullToEnglish(fullContentVi);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, fullExtracted, loadingFullArticle, fullContentVi, fullEn, loadingFullEn, enTranslateError]);

  // Reading depth progress bar
  useEffect(() => {
    const onScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight > 0) {
        setReadProgress(Math.min(100, Math.max(0, Math.round((scrollTop / docHeight) * 100))));
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Subscribe to real-time comments on Firestore CMS articles
  useEffect(() => {
    if (!authReady || activeOrigin !== 'cms') {
      setComments([]);
      return;
    }

    const path = `articles/${article.id}/comments`;
    const canModerate = user ? ROLE_META[user.role].canModerateAll : false;
    const q = canModerate
      ? query(collection(db, path), orderBy('createdAt', 'desc'), limit(50))
      : query(
          collection(db, path),
          where('status', '==', 'approved'),
          orderBy('createdAt', 'desc'),
          limit(50)
        );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: ArticleComment[] = snapshot.docs.map((d) => {
          const data = d.data();
          const ts = data.createdAt instanceof Timestamp ? data.createdAt.toDate().toISOString() : new Date().toISOString();
          return {
            id: d.id,
            articleId: String(data.articleId || article.id),
            authorId: String(data.authorId || ''),
            authorName: String(data.authorName || 'Độc giả'),
            authorPhoto: String(data.authorPhoto || ''),
            content: String(data.content || ''),
            status: data.status === 'hidden' ? 'hidden' : 'approved',
            createdAt: ts,
          };
        });
        setComments(list);
      },
      (error) => {
        // Surface permission error cleanly without crashing reader
        console.warn('Comments listener error:', error.message);
      }
    );

    return unsubscribe;
  }, [authReady, activeOrigin, article.id, user]);

  const categoryLabel = useMemo(() => {
    const cat = CATEGORIES.find((c) => c.id === article.category);
    return lang === 'vi' ? cat?.labelVi || article.category : cat?.labelEn || article.category;
  }, [article.category, lang]);

  const enrichedArticle: NewsArticle = useMemo(
    () => ({
      ...article,
      contentVi: fullContentVi,
      imageUrl: fullImageUrl,
      titleEn: fullEn?.titleEn || article.titleEn,
      summaryEn: fullEn?.summaryEn || article.summaryEn,
      contentEn: fullEn?.contentEn || article.contentEn,
    }),
    [article, fullContentVi, fullImageUrl, fullEn]
  );

  const displayTitle =
    lang === 'en' ? fullEn?.titleEn || digest?.titleEn || article.titleEn || article.titleVi : article.titleVi;

  const displaySummary =
    lang === 'en' ? fullEn?.summaryEn || article.summaryEn || article.summaryVi : article.summaryVi;

  const viParagraphs = useMemo(
    () =>
      fullContentVi
        .split(/\n+/)
        .map((p) => p.trim())
        .filter(Boolean),
    [fullContentVi]
  );

  const rawBody =
    lang === 'en'
      ? fullEn?.contentEn || article.contentEn || fullContentVi
      : fullContentVi;

  const paragraphs = useMemo(() => {
    if (lang === 'en' && fullEn?.paragraphsEn?.length) {
      return fullEn.paragraphsEn;
    }
    return rawBody
      .split(/\n+/)
      .map((p) => p.trim())
      .filter(Boolean);
  }, [lang, fullEn, rawBody]);

  const readMinutes = Math.max(2, Math.ceil(rawBody.split(/\s+/).length / 190));

  // Same-category related articles & in-article contextual interlinks
  const { sameCategoryRelated, inArticleInterlinks, deeperInArticleInterlinks, crossCategoryRelated } = useMemo(() => {
    const others = allArticles.filter((a) => a.id !== article.id);
    const currentTags = new Set(article.tags.map((tag) => tag.toLowerCase()));

    const scoreArticle = (a: NewsArticle) => {
      let score = a.category === article.category ? 10 : 0;
      for (const tag of a.tags) {
        if (currentTags.has(tag.toLowerCase())) score += 3;
      }
      return score;
    };

    const sameCat = others
      .filter((a) => a.category === article.category)
      .sort((a, b) => scoreArticle(b) - scoreArticle(a) || new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

    const crossCat = others
      .filter((a) => a.category !== article.category)
      .sort((a, b) => scoreArticle(b) - scoreArticle(a) || b.viewsCount - a.viewsCount);

    const interlinks = (sameCat.length >= 2 ? sameCat : [...sameCat, ...crossCat]).slice(0, 3);
    const deeperInterlinks = [...sameCat.slice(3, 5), ...crossCat.slice(0, 2)].slice(0, 2);
    const relatedGrid = sameCat.slice(0, 6);
    const discoverMore = crossCat.slice(0, 4);

    return {
      sameCategoryRelated: relatedGrid,
      inArticleInterlinks: interlinks,
      deeperInArticleInterlinks: deeperInterlinks,
      crossCategoryRelated: discoverMore,
    };
  }, [allArticles, article.id, article.category, article.tags]);

  // Sequential Previous / Next articles for swipe navigation & keyboard shortcuts
  const { prevArticle, nextArticle } = useMemo(() => {
    const sameCatStream = allArticles.filter((a) => a.category === article.category);
    const stream = sameCatStream.length >= 2 ? sameCatStream : allArticles;
    const currentIdx = stream.findIndex((a) => a.id === article.id);
    if (currentIdx === -1) {
      return {
        prevArticle: null,
        nextArticle: sameCategoryRelated[0] || crossCategoryRelated[0] || null,
      };
    }
    return {
      prevArticle: currentIdx > 0 ? stream[currentIdx - 1] : null,
      nextArticle: currentIdx < stream.length - 1 ? stream[currentIdx + 1] : stream[0] !== article ? stream[0] : null,
    };
  }, [allArticles, article, sameCategoryRelated, crossCategoryRelated]);

  // Real Multi-Source Coverage Meter (counts distinct Vietnamese newspapers covering the same unfolding event)
  const coverageMeta = useMemo(() => {
    const normTokens = (s: string) =>
      new Set(
        s
          .replace(/[đĐ]/g, 'd')
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase()
          .replace(/[^a-z0-9\s]/g, ' ')
          .split(/\s+/)
          .filter((w) => w.length >= 4)
      );
    const baseTokens = normTokens(article.titleVi);
    const sources = new Set<string>([article.sourceName]);
    let matchedCount = 1;
    for (const cand of allArticles) {
      if (cand.id === article.id) continue;
      const candTokens = normTokens(cand.titleVi);
      let shared = 0;
      for (const tk of baseTokens) {
        if (candTokens.has(tk)) shared += 1;
      }
      if (shared >= 3) {
        sources.add(cand.sourceName);
        matchedCount += 1;
      }
    }
    const sourceList = Array.from(sources);
    const level: 'high' | 'medium' | 'single' =
      sourceList.length >= 3 ? 'high' : sourceList.length === 2 ? 'medium' : 'single';
    return { sourceList, matchedCount, level };
  }, [allArticles, article.id, article.sourceName, article.titleVi]);

  const changelogEntries = useMemo(
    () => buildArticleChangelog(article, allArticles),
    [article, allArticles]
  );

  const metricContexts = useMemo(
    () => detectArticleMetricContexts(enrichedArticle, utilities),
    [enrichedArticle, utilities]
  );

  const walletCalcTopic = useMemo(
    () => detectWalletImpactTopic(enrichedArticle),
    [enrichedArticle]
  );

  const articleEntities = useMemo(
    () => extractArticleEntities(enrichedArticle, allArticles),
    [enrichedArticle, allArticles]
  );

  const tenSecondSummary = useMemo(
    () => buildTenSecondTakeaways(enrichedArticle, lang),
    [enrichedArticle, lang]
  );

  const handleToggleBilingualInline = () => {
    const next = !bilingualInline;
    setBilingualInline(next);
    if (next && !fullEn && !loadingFullEn) {
      void translateFullToEnglish(fullContentVi);
    }
  };

  const handleProseSelectionEnd = () => {
    if (typeof window === 'undefined') return;
    const sel = window.getSelection()?.toString().trim() || '';
    if (sel.length >= 3 && sel.length <= 90) {
      setHighlightedPhrase(sel);
    } else {
      setHighlightedPhrase('');
    }
  };

  // Background prefetch neighbor articles so swipe / next-article switching is instant (0ms!)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (nextArticle?.sourceUrl) {
        void prefetchArticleContent(nextArticle.id, nextArticle.sourceUrl);
      }
      if (prevArticle?.sourceUrl) {
        void prefetchArticleContent(prevArticle.id, prevArticle.sourceUrl);
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [nextArticle, prevArticle]);

  // Close Reader Tools dropdown on outside click
  useEffect(() => {
    if (!showReaderToolsMenu) return;
    const onPointerDown = (e: MouseEvent) => {
      if (toolsMenuRef.current && !toolsMenuRef.current.contains(e.target as Node)) {
        setShowReaderToolsMenu(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [showReaderToolsMenu]);

  // Strictly deduplicate inline photos against cover, against each other, AND by normalized caption
  const uniqueInlineImages = useMemo(() => {
    const result: ArticleInlineImage[] = [];
    const seenUrls: string[] = [];
    const seenCaptions = new Set<string>();
    if (fullImageUrl) seenUrls.push(fullImageUrl);
    if (article.imageUrl && !seenUrls.includes(article.imageUrl)) seenUrls.push(article.imageUrl);

    for (const img of inlineImages) {
      if (!img?.url || failedInlineUrls[img.url]) continue;
      if (seenUrls.some((existing) => areDuplicateEditorialImages(existing, img.url))) continue;
      const normCap = (img.caption || '')
        .toLowerCase()
        .replace(/[^a-z0-9àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]+/gi, ' ')
        .trim();
      if (normCap.length >= 20 && seenCaptions.has(normCap)) continue;
      if (normCap.length >= 20) seenCaptions.add(normCap);
      seenUrls.push(img.url);
      result.push(img);
      if (result.length >= 4) break;
    }
    return result;
  }, [inlineImages, fullImageUrl, article.imageUrl, failedInlineUrls]);

  // Unified ordered gallery list: [Cover Photo, ...Deduplicated Inline Photos]
  const galleryPhotos = useMemo(() => {
    const items: { rawUrl: string; displayUrl: string; caption: string }[] = [];
    if (fullImageUrl) {
      const isExt = /^https?:\/\//i.test(fullImageUrl);
      items.push({
        rawUrl: fullImageUrl,
        displayUrl: isExt ? `/api/news/image-proxy?url=${encodeURIComponent(fullImageUrl)}` : fullImageUrl,
        caption: `${displayTitle} · ${article.sourceName}`,
      });
    }
    for (const photo of uniqueInlineImages) {
      const isExt = /^https?:\/\//i.test(photo.url);
      const displayUrl =
        isExt && !directFallbackInlineUrls[photo.url]
          ? `/api/news/image-proxy?url=${encodeURIComponent(photo.url)}`
          : photo.url;
      items.push({
        rawUrl: photo.url,
        displayUrl,
        caption:
          photo.caption ||
          (lang === 'vi'
            ? `Ảnh từ bài viết gốc · ${article.sourceName}`
            : `Original article photo · ${article.sourceName}`),
      });
    }
    return items;
  }, [fullImageUrl, uniqueInlineImages, directFallbackInlineUrls, displayTitle, article.sourceName, lang]);

  // Desktop keyboard navigation: Lightbox gallery (← / → / Esc) OR Article Prev/Next
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (lightboxIndex !== null) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setLightboxIndex(null);
        } else if (e.key === 'ArrowRight' && galleryPhotos.length > 1) {
          e.preventDefault();
          setLightboxIndex((prev) => (prev === null ? null : (prev + 1) % galleryPhotos.length));
        } else if (e.key === 'ArrowLeft' && galleryPhotos.length > 1) {
          e.preventDefault();
          setLightboxIndex((prev) =>
            prev === null ? null : (prev - 1 + galleryPhotos.length) % galleryPhotos.length
          );
        }
        return;
      }
      if (e.key === 'Escape' && zenMode) {
        setZenMode(false);
        return;
      }
      if (showQuoteModal || showCompareModal || showRsvpModal) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'ArrowRight' && nextArticle) {
        e.preventDefault();
        onSelectArticle(nextArticle);
      } else if (e.key === 'ArrowLeft' && prevArticle) {
        e.preventDefault();
        onSelectArticle(prevArticle);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    lightboxIndex,
    galleryPhotos.length,
    zenMode,
    nextArticle,
    prevArticle,
    onSelectArticle,
    showQuoteModal,
    showCompareModal,
    showRsvpModal,
  ]);

  // Group deduplicated original inline photos by their target paragraph index
  const imagesByParagraph = useMemo(() => {
    const map = new Map<number, (ArticleInlineImage & { galleryIdx: number })[]>();
    if (!uniqueInlineImages.length || paragraphs.length === 0) return map;
    const baseOffset = fullImageUrl ? 1 : 0;
    uniqueInlineImages.forEach((img, idx) => {
      const clampedIdx = Math.min(Math.max(0, img.afterParagraph), paragraphs.length - 1);
      const list = map.get(clampedIdx) || [];
      list.push({ ...img, galleryIdx: baseOffset + idx });
      map.set(clampedIdx, list);
    });
    return map;
  }, [uniqueInlineImages, paragraphs.length, fullImageUrl]);

  const savedQuoteByFp = useMemo(() => {
    const map = new Map<string, SavedQuoteItem>();
    for (const q of savedQuotes) {
      if (q.articleId === article.id) {
        map.set(makeQuoteFingerprint(q.articleId, q.text), q);
      }
    }
    return map;
  }, [savedQuotes, article.id]);

  const savedQuoteSet = useMemo(
    () => new Set<string>(savedQuoteByFp.keys()),
    [savedQuoteByFp]
  );

  const handleToggleSaveParagraphQuote = (paraText: string, color?: HighlightColor) => {
    const result = toggleSavedQuote({
      articleId: article.id,
      articleTitle: displayTitle,
      articleCategory: article.category,
      sourceName: article.sourceName,
      articlePath: buildArticleSeoPath(article),
      text: paraText,
      color,
    });
    onSavedQuotesUpdated?.(result.quotes);
  };

  const handleAnnotateParagraph = (
    paraText: string,
    patch: { color?: HighlightColor; note?: string }
  ) => {
    const next = upsertQuoteAnnotation(
      {
        articleId: article.id,
        articleTitle: displayTitle,
        articleCategory: article.category,
        sourceName: article.sourceName,
        articlePath: buildArticleSeoPath(article),
        text: paraText,
      },
      patch
    );
    onSavedQuotesUpdated?.(next);
  };

  const setFontScaleDirect = (next: 'sm' | 'md' | 'lg' | 'xl') => {
    setFontScale(next);
    try {
      localStorage.setItem('tm24_font_scale', next);
    } catch {
      // ignore
    }
  };

  const handleTouchStartSwipe = (e: React.TouchEvent<HTMLElement>) => {
    if (showQuoteModal || showCompareModal || lightboxIndex !== null || showRsvpModal || selectedVocab) return;
    const touch = e.touches[0];
    if (!touch) return;
    const el = e.target as HTMLElement | null;
    const ignore = Boolean(
      el?.closest('input, textarea, select, button, a, [data-no-swipe="true"], .overflow-x-auto')
    );
    touchStartRef.current = { x: touch.clientX, y: touch.clientY, ignore };
  };

  const handleTouchEndSwipe = (e: React.TouchEvent<HTMLElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || start.ignore) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) >= 78 && Math.abs(dx) > Math.abs(dy) * 1.65) {
      if (dx < 0 && nextArticle) {
        onSelectArticle(nextArticle);
      } else if (dx > 0 && prevArticle) {
        onSelectArticle(prevArticle);
      }
    }
  };

  const proseSizeClass =
    fontScale === 'sm'
      ? 'text-[15px] leading-[1.66]'
      : fontScale === 'lg'
        ? 'text-[18.5px] leading-[1.78]'
        : fontScale === 'xl'
          ? 'text-[20px] leading-[1.82]'
          : 'text-[16.5px] leading-[1.72]';

  const handleToggleSpeech = () => {
    if (!voicePlayerRef.current) {
      voicePlayerRef.current = new GoogleNewsVoicePlayer();
    }
    if (voiceState !== 'idle') {
      voicePlayerRef.current.stop();
      setVoiceState('idle');
      return;
    }
    const spokenText = `${displayTitle}. ${displaySummary}. ${paragraphs.join('. ')}`.slice(0, 9000);
    void voicePlayerRef.current.speak(spokenText, lang, speechRate, {
      onStateChange: (nextState) => setVoiceState(nextState),
    });
  };

  const handleReaction = (key: 'useful' | 'insightful' | 'hot') => {
    const next = selectedReaction === key ? null : key;
    setSelectedReaction(next);
    try {
      if (next) localStorage.setItem(`tm24_react_${article.id}`, next);
      else localStorage.removeItem(`tm24_react_${article.id}`);
    } catch {
      // ignore
    }
  };

  // Bilingual English Newsroom Tap-to-Lookup Vocabulary Handler
  const handleLookupWord = async (rawToken: string, contextSentence: string) => {
    const clean = rawToken.replace(/[^a-zA-Z'-]/g, '').trim();
    if (clean.length < 2) return;
    const key = clean.toLowerCase();
    const localHit = BUILTIN_NEWS_DICT[key];

    if (localHit) {
      setSelectedVocab({
        word: clean,
        partOfSpeech: localHit.partOfSpeech,
        ipa: localHit.ipa,
        meaningVi: localHit.meaningVi,
        newsNoteVi: localHit.newsNoteVi,
        exampleEn: contextSentence.slice(0, 180),
        loading: false,
        saved: false,
      });
      return;
    }

    setSelectedVocab({
      word: clean,
      partOfSpeech: '...',
      ipa: '',
      meaningVi: 'Đang tra nghĩa theo ngữ cảnh báo chí...',
      newsNoteVi: '',
      exampleEn: contextSentence.slice(0, 180),
      loading: true,
      saved: false,
    });

    try {
      const res = await fetch('/api/ai/vocab', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ word: clean, contextSentence: contextSentence.slice(0, 240) }),
      });
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) {
        setSelectedVocab((prev) =>
          prev
            ? {
                ...prev,
                loading: false,
                meaningVi: 'Máy chủ API từ điển chưa phản hồi JSON hợp lệ.',
              }
            : null,
        );
        return;
      }
      const data = await res.json();
      const resolvedMeaning = String(data?.meaningVi || data?.meaning || '').trim();
      if (res.ok && resolvedMeaning) {
        setSelectedVocab({
          word: String(data.word || clean),
          partOfSpeech: String(data.partOfSpeech || 'term'),
          ipa: String(data.ipa || ''),
          meaningVi: resolvedMeaning,
          newsNoteVi: String(data.newsNoteVi || ''),
          exampleEn: String(data.exampleEn || data.example || contextSentence.slice(0, 180)),
          loading: false,
          saved: false,
        });
        return;
      }
      setSelectedVocab((prev) =>
        prev
          ? {
              ...prev,
              loading: false,
              meaningVi: String(data?.error || 'Không thể tra cứu nghĩa lúc này. Vui lòng thử lại sau.'),
            }
          : null,
      );
      return;
    } catch {
      // Fall through cleanly
    }

    setSelectedVocab((prev) =>
      prev
        ? {
            ...prev,
            loading: false,
            meaningVi: 'Không thể kết nối API tra cứu từ vựng lúc này.',
          }
        : null
    );
  };

  const handleSaveSelectedVocab = () => {
    if (!selectedVocab || selectedVocab.loading) return;
    const updated = upsertVocabFlashcard({
      word: selectedVocab.word,
      partOfSpeech: selectedVocab.partOfSpeech,
      ipa: selectedVocab.ipa,
      meaningVi: selectedVocab.meaningVi,
      newsNoteVi: selectedVocab.newsNoteVi,
      exampleEn: selectedVocab.exampleEn,
      articleTitle: displayTitle.slice(0, 100),
    });
    onVocabCardsUpdated?.(updated);
    setSelectedVocab((prev) => (prev ? { ...prev, saved: true } : null));
  };

  // Detect English terms embedded inside Vietnamese articles (acronyms, dictionary terms, or English orthography)
  const isEmbeddedEnglishTerm = (clean: string): boolean => {
    const lower = clean.toLowerCase();
    if (BUILTIN_NEWS_DICT[lower]) return true;
    if (/^[A-Z]{2,6}$/.test(clean) && !/^(TP|HCM|UBND|TAND|VKS|CSGT|PCCC|BGD|BYT|TT|THPT|THCS)$/.test(clean)) {
      return true;
    }
    if (clean.length >= 4 && /[fjwz]|(tion|ment|ness|ship|able|ible|ight|ck|sh|ee|oo|ll|ss)$/i.test(clean)) {
      return true;
    }
    return false;
  };

  // Render Bionic Speed-Reading emphasis (bolds opening ~44% of each word for 30-50% faster scanning)
  const renderBionicWord = (tok: string) => {
    if (!speedReadMode) return tok;
    const chars = Array.from(tok);
    if (chars.length <= 1) return tok;
    const leadLen = chars.length <= 3 ? 1 : Math.ceil(chars.length * 0.44);
    const lead = chars.slice(0, leadLen).join('');
    const tail = chars.slice(leadLen).join('');
    return (
      <>
        <strong className="font-semibold text-[#141210] dark:text-white">{lead}</strong>
        <span className="opacity-85">{tail}</span>
      </>
    );
  };

  // Render tappable words for instant Flashcard lookup + optional Bionic Speed-Reading on both Desktop & Mobile
  const renderTappableText = (
    text: string,
    contextSentence: string,
    enableAllEnglish: boolean,
    allowBionic = false
  ) => {
    const applyBionic = allowBionic && speedReadMode;
    if (!vocabMode && !applyBionic) return text;
    return text.split(/(\s+)/).map((tok, tIdx) => {
      if (!tok || /^\s+$/.test(tok)) {
        return <React.Fragment key={tIdx}>{tok}</React.Fragment>;
      }
      const clean = tok.replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g, '');
      const isValidLatin = /^[a-zA-Z][a-zA-Z'-]*$/.test(clean);
      const shouldMakeTappable =
        vocabMode &&
        isValidLatin &&
        (enableAllEnglish ? clean.length >= 2 : isEmbeddedEnglishTerm(clean));

      if (shouldMakeTappable) {
        const isActive = selectedVocab?.word.toLowerCase() === clean.toLowerCase();
        return (
          <button
            key={tIdx}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              void handleLookupWord(clean, contextSentence);
            }}
            className={`inline p-0 m-0 border-0 bg-transparent font-inherit text-inherit text-left align-baseline cursor-pointer touch-manipulation rounded px-0.5 -mx-0.5 underline decoration-dotted underline-offset-4 transition-colors ${
              isActive
                ? 'bg-red-100 dark:bg-red-900/50 text-red-800 dark:text-red-200 decoration-red-700'
                : 'decoration-stone-400/60 dark:decoration-stone-600 hover:bg-red-100/80 dark:hover:bg-red-900/40 hover:text-red-800 dark:hover:text-red-300 hover:decoration-red-700'
            }`}
          >
            {applyBionic ? renderBionicWord(tok) : tok}
          </button>
        );
      }
      return (
        <React.Fragment key={tIdx}>
          {applyBionic ? renderBionicWord(tok) : tok}
        </React.Fragment>
      );
    });
  };

  const handleGenerateDigest = async () => {
    setLoadingDigest(true);
    setDigestError(null);
    try {
      const res = await fetch('/api/ai/summarize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titleVi: article.titleVi,
          summaryVi: article.summaryVi,
          contentVi: fullContentVi,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Không thể tóm tắt bài viết bằng AI.');
      }
      const nextDigest = data as AIDigest;
      setDigest(nextDigest);
      try {
        localStorage.setItem(`tm24_digest_${article.id}`, JSON.stringify(nextDigest));
      } catch {
        // ignore storage quota
      }
    } catch (err) {
      setDigestError(err instanceof Error ? err.message : 'Lỗi kết nối AI');
    } finally {
      setLoadingDigest(false);
    }
  };

  const shareUrl = useMemo(() => {
    return buildArticleSeoUrl(article);
  }, [article]);

  // Helper for crawlable SEO <a> links that open SPA views on normal left-click (while preserving Cmd/Ctrl+click & right-click copy URL!)
  const handleSeoLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, action: () => void) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    action();
  };

  const handleShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: displayTitle,
          text: displaySummary,
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback to inline share panel
      }
    }
    setShowSharePanel((v) => !v);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setShowSharePanel(true);
    }
  };

  const handlePromoteAndEnableComments = async () => {
    if (!onPublishRssToCms) return;
    setPromotingToCms(true);
    setCommentError(null);
    try {
      const published = await onPublishRssToCms(enrichedArticle);
      if (published) {
        setActiveOrigin('cms');
      }
    } catch (err) {
      setCommentError(err instanceof Error ? err.message : 'Không thể lưu bài viết vào tòa soạn.');
    } finally {
      setPromotingToCms(false);
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = commentText.trim();
    if (!text || !user || activeOrigin !== 'cms') return;

    setSubmittingComment(true);
    setCommentError(null);
    const commentId = sanitizeId(`cmt_${Date.now()}_${user.uid.slice(0, 8)}`);
    const path = `articles/${article.id}/comments/${commentId}`;

    try {
      await setDoc(doc(db, 'articles', article.id, 'comments', commentId), {
        articleId: article.id,
        authorId: user.uid,
        authorName: user.displayName.slice(0, 100),
        authorPhoto: (user.photoURL || '').slice(0, 500),
        content: text.slice(0, 1000),
        status: 'approved',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setCommentText('');
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.CREATE, path);
      } catch (wrapped) {
        setCommentError(
          lang === 'vi'
            ? 'Không thể gửi bình luận. Vui lòng thử lại sau khi đăng nhập tài khoản Google đã xác minh.'
            : 'Unable to post comment. Please ensure you are signed in with a verified Google account.'
        );
        console.error(wrapped);
      }
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleModerateComment = async (comment: ArticleComment, nextStatus: 'approved' | 'hidden') => {
    const path = `articles/${article.id}/comments/${comment.id}`;
    try {
      await updateDoc(doc(db, 'articles', article.id, 'comments', comment.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    const path = `articles/${article.id}/comments/${commentId}`;
    try {
      await deleteDoc(doc(db, 'articles', article.id, 'comments', commentId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const canModerate = user ? ROLE_META[user.role].canModerateAll : false;
  const canPublish = user ? ROLE_META[user.role].canPublish : false;

  return (
    <article
      onTouchStart={handleTouchStartSwipe}
      onTouchEnd={handleTouchEndSwipe}
      className={`tm24-fade-opacity min-h-screen pb-20 md:pb-10 transition-colors duration-300 ${
        zenMode ? 'bg-[#F6F1E7] dark:bg-[#0B0A09] pt-3 sm:pt-5' : ''
      }`}
    >
      {/* Subtle editorial reading depth progress bar with crisp crimson glow */}
      <div className="fixed top-0 left-0 right-0 h-[3px] z-50 bg-transparent pointer-events-none">
        <div
          className="h-full bg-gradient-to-r from-[#991B1B] via-[#DC2626] to-[#EF4444] tm24-progress-glow transition-[width] duration-150 ease-out"
          style={{ width: `${readProgress}%` }}
        />
      </div>

      {/* Floating Minimal Zen Mode Exit Bar */}
      {zenMode && (
        <div className="fixed top-3 right-3 z-50 flex items-center gap-1.5 rounded-xl border border-stone-300/80 dark:border-stone-700/80 bg-[#F6F1E7]/95 dark:bg-[#161412]/95 px-2 py-1 shadow-lg backdrop-blur-md">
          <button
            type="button"
            onClick={() => {
              const order: ('sm' | 'md' | 'lg' | 'xl')[] = ['sm', 'md', 'lg', 'xl'];
              setFontScaleDirect(order[(order.indexOf(fontScale) + 1) % order.length]);
            }}
            className="h-7 px-2 rounded-lg text-xs font-mono font-semibold uppercase text-stone-700 dark:text-stone-200 hover:bg-stone-200/70 dark:hover:bg-stone-800 transition-colors"
            title={lang === 'vi' ? 'Đổi cỡ chữ' : 'Cycle font size'}
          >
            A± {fontScale}
          </button>
          <span className="h-4 w-px bg-stone-300 dark:bg-stone-700" aria-hidden="true" />
          <button
            type="button"
            onClick={() => setZenMode(false)}
            className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-[#B91C1C] text-white text-xs font-semibold hover:bg-[#991B1B] transition-colors"
          >
            <X className="w-3.5 h-3.5" />
            <span>{lang === 'vi' ? 'Thoát tập trung' : 'Exit Zen'}</span>
          </button>
        </div>
      )}

      {/* Compact Single-Row Reader Utility Bar aligned cleanly with editorial column */}
      {!zenMode && (
      <div className="max-w-[720px] mx-auto px-4 sm:px-5 py-2 flex items-center justify-between gap-2 border-b border-stone-200/80 dark:border-stone-800/80">
        <button
          type="button"
          onClick={onClose}
          className="tm24-press inline-flex items-center gap-1.5 h-8 px-2 -ml-2 rounded-lg text-xs sm:text-[13px] font-medium text-stone-600 dark:text-stone-300 hover:text-stone-950 dark:hover:text-white hover:bg-stone-200/60 dark:hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span className="hidden xs:inline sm:inline">{t(lang, 'back')}</span>
        </button>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {/* Joined Segmented Audio Control: Listen/Stop + Playback Speed */}
          <div className="inline-flex items-center rounded-lg border border-stone-200/90 dark:border-stone-800 bg-white dark:bg-[#161412] overflow-hidden">
            <button
              type="button"
              onClick={handleToggleSpeech}
              className={`tm24-press inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                isSpeaking
                  ? 'bg-red-50 dark:bg-red-950/50 text-[#B91C1C] dark:text-[#F87171]'
                  : 'text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800'
              }`}
            >
              {voiceState === 'loading' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#B91C1C] dark:text-[#F87171]" />
              ) : voiceState === 'playing' ? (
                <Square className="w-3 h-3 text-[#B91C1C] dark:text-[#F87171]" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
              )}
              <span>
                {voiceState === 'loading'
                  ? lang === 'vi'
                    ? 'Đang tải...'
                    : 'Loading...'
                  : voiceState === 'playing'
                    ? lang === 'vi'
                      ? 'Dừng'
                      : 'Stop'
                    : lang === 'vi'
                      ? 'Nghe'
                      : 'Listen'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                const rates = [0.9, 1.0, 1.25, 1.5, 1.75, 2.0];
                const next = rates[(rates.indexOf(speechRate) + 1) % rates.length];
                setSpeechRate(next);
                try {
                  localStorage.setItem('tm24_speech_rate', String(next));
                } catch {
                  // ignore
                }
                voicePlayerRef.current?.setRate(next);
              }}
              className={`h-8 px-2 border-l border-stone-200/90 dark:border-stone-800 font-mono text-[11px] font-semibold transition-colors tabular-nums ${
                speechRate !== 1.0
                  ? 'bg-red-50/70 dark:bg-red-950/40 text-[#B91C1C] dark:text-[#F87171]'
                  : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
              }`}
              title={lang === 'vi' ? 'Tốc độ đọc Audio (0.9x - 2.0x)' : 'Audio speed (0.9x - 2.0x)'}
            >
              {speechRate}×
            </button>
          </div>

          {/* VI / EN Quick Switch */}
          <button
            type="button"
            onClick={onToggleLang}
            className="tm24-press inline-flex items-center gap-1 h-8 px-2 rounded-lg border border-stone-200/90 dark:border-stone-800 bg-white dark:bg-[#161412] text-xs font-semibold text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors whitespace-nowrap"
          >
            <Languages className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
            <span>{lang === 'vi' ? 'EN' : 'VI'}</span>
          </button>

          {/* Compact Bookmark Toggle */}
          <button
            type="button"
            onClick={() => onToggleBookmark(enrichedArticle)}
            aria-label={isBookmarked ? t(lang, 'bookmarked') : t(lang, 'bookmark')}
            title={isBookmarked ? t(lang, 'bookmarked') : t(lang, 'bookmark')}
            className={`hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-lg border transition-colors ${
              isBookmarked
                ? 'border-red-700/40 bg-red-50 dark:bg-red-950/40 text-[#B91C1C] dark:text-[#F87171]'
                : 'border-stone-200/90 dark:border-stone-800 bg-white dark:bg-[#161412] text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            {isBookmarked ? <BookmarkCheck className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
          </button>

          {/* 1-Click Copy Clean SEO URL */}
          <button
            type="button"
            onClick={handleCopyLink}
            aria-label={copiedLink ? t(lang, 'copied') : lang === 'vi' ? 'Sao chép đường dẫn SEO' : 'Copy SEO Link'}
            title={copiedLink ? t(lang, 'copied') : lang === 'vi' ? 'Sao chép đường dẫn SEO chia sẻ' : 'Copy shareable SEO link'}
            className={`hidden sm:inline-flex items-center gap-1 h-8 px-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
              copiedLink
                ? 'border-emerald-600/50 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                : 'border-stone-200/90 dark:border-stone-800 bg-white dark:bg-[#161412] text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
            <span>{copiedLink ? (lang === 'vi' ? 'Đã copy' : 'Copied') : 'Link'}</span>
          </button>

          {/* Compact Share Trigger */}
          <button
            type="button"
            onClick={handleShare}
            aria-label={t(lang, 'share')}
            title={t(lang, 'share')}
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-stone-200/90 dark:border-stone-800 bg-white dark:bg-[#161412] text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>

          {/* Compact Reading Tools Popover */}
          <div className="relative" ref={toolsMenuRef}>
            <button
              type="button"
              onClick={() => setShowReaderToolsMenu((v) => !v)}
              aria-expanded={showReaderToolsMenu}
              className={`tm24-press inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                showReaderToolsMenu || speedReadMode
                  ? 'border-[#B91C1C]/45 bg-red-50/80 dark:bg-red-950/40 text-[#B91C1C] dark:text-[#F87171]'
                  : 'border-stone-200/90 dark:border-stone-800 bg-white dark:bg-[#161412] text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Tiện ích' : 'Tools'}</span>
              <ChevronDown className={`w-3 h-3 transition-transform ${showReaderToolsMenu ? 'rotate-180' : ''}`} />
            </button>

            {showReaderToolsMenu && (
              <div className="tm24-fade-in absolute right-0 top-11 z-50 w-72 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] shadow-2xl p-3 space-y-3 ring-1 ring-black/5">
                {/* Font Size 4-Step Segmented Selector */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400 px-1">
                    <span className="inline-flex items-center gap-1">
                      <Type className="w-3 h-3" />
                      {lang === 'vi' ? 'Cỡ chữ đọc' : 'Text Size'}
                    </span>
                    <span className="font-mono uppercase text-stone-700 dark:text-stone-200">{fontScale}</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-stone-100 dark:bg-stone-900">
                    {(['sm', 'md', 'lg', 'xl'] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setFontScaleDirect(sz)}
                        className={`h-8 rounded-lg font-mono text-xs font-semibold uppercase transition-colors ${
                          fontScale === sz
                            ? 'bg-white dark:bg-stone-800 text-[#B91C1C] dark:text-[#F87171] shadow-xs'
                            : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Speed Reading Modes: Bionic + RSVP */}
                <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-stone-100 dark:border-stone-800">
                  <button
                    type="button"
                    onClick={() => {
                      setSpeedReadMode((prev) => {
                        const next = !prev;
                        try {
                          localStorage.setItem('tm24_speed_read', next ? '1' : '0');
                        } catch {
                          // ignore
                        }
                        return next;
                      });
                    }}
                    className={`flex items-center justify-center gap-1.5 h-9 px-2.5 rounded-xl border text-xs font-semibold transition-colors ${
                      speedReadMode
                        ? 'border-[#B91C1C] bg-[#B91C1C] text-white'
                        : 'border-stone-200 dark:border-stone-800 bg-[#F8F6F2] dark:bg-stone-900 text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>{lang === 'vi' ? 'Đọc nhanh' : 'Bionic'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowReaderToolsMenu(false);
                      setShowRsvpModal(true);
                    }}
                    className="flex items-center justify-center gap-1.5 h-9 px-2.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-[#F8F6F2] dark:bg-stone-900 text-xs font-semibold text-stone-800 dark:text-stone-200 hover:border-[#B91C1C]/40 hover:text-[#B91C1C] dark:hover:text-[#F87171] transition-colors"
                  >
                    <Gauge className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                    <span>RSVP 600</span>
                  </button>
                </div>

                {/* Secondary Editorial Actions */}
                <div className="space-y-1 pt-2 border-t border-stone-100 dark:border-stone-800">
                  <button
                    type="button"
                    onClick={() => {
                      setShowReaderToolsMenu(false);
                      setZenMode((prev) => !prev);
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-medium transition-colors ${
                      zenMode
                        ? 'bg-red-50 dark:bg-red-950/40 text-[#B91C1C] dark:text-[#F87171]'
                        : 'text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Eye className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                      {lang === 'vi' ? 'Chế độ Đọc tập trung (Zen)' : 'Zen Focus Reading Mode'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowReaderToolsMenu(false);
                      setQuoteModalInitialText(undefined);
                      setShowQuoteModal(true);
                    }}
                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                  >
                    <span className="inline-flex items-center gap-2">
                      <ImageIcon className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                      {lang === 'vi' ? 'Tạo ảnh Quote chia sẻ' : 'Create Quote Card'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowReaderToolsMenu(false);
                      setShowCompareModal(true);
                    }}
                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Scale className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                      {lang === 'vi' ? 'So sánh Đa góc nhìn' : 'Multi-Source Compare'}
                    </span>
                  </button>

                  {onOpenFlashcards && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowReaderToolsMenu(false);
                        onOpenFlashcards();
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-medium text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                    >
                      <span className="inline-flex items-center gap-2">
                        <BookOpen className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
                        <span>Flashcards</span>
                      </span>
                      <span className="font-mono text-[11px] text-stone-500 tabular-nums">{vocabCount}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      onToggleOffline(enrichedArticle);
                      setShowReaderToolsMenu(false);
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-medium transition-colors ${
                      isSavedOffline
                        ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/30'
                        : 'text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      {isSavedOffline ? <CloudOff className="w-3.5 h-3.5" /> : <CloudDownload className="w-3.5 h-3.5 text-stone-500" />}
                      {isSavedOffline ? t(lang, 'savedOffline') : t(lang, 'saveOffline')}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      )}

      {/* Social Share Bar with Copyable SEO URL */}
      {!zenMode && showSharePanel && (
        <div className="max-w-[720px] mx-auto px-4 sm:px-5 pt-2">
          <div className="space-y-2 p-2.5 rounded-xl border border-stone-200/90 dark:border-stone-800 bg-white dark:bg-[#161412]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-medium text-stone-500 dark:text-stone-400 mr-1">
                {t(lang, 'share')}:
              </span>
              <a
                href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1 rounded-md text-xs font-medium bg-blue-50 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-800/70 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors"
              >
                Facebook
              </a>
              <a
                href={`https://zalo.me/share?url=${encodeURIComponent(shareUrl)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1 rounded-md text-xs font-medium bg-sky-50 dark:bg-sky-950/40 border border-sky-200/80 dark:border-sky-800/70 text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/50 transition-colors"
              >
                Zalo
              </a>
              <a
                href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(displayTitle)}&url=${encodeURIComponent(shareUrl)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1 rounded-md text-xs font-medium bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-200 hover:bg-stone-200 dark:hover:bg-stone-700 transition-colors"
              >
                X
              </a>
              <a
                href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1 rounded-md text-xs font-medium bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-800/60 text-blue-800 dark:text-blue-300 hover:bg-blue-100 transition-colors"
              >
                LinkedIn
              </a>
              <a
                href={`https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(displayTitle)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1 rounded-md text-xs font-medium bg-cyan-50 dark:bg-cyan-950/40 border border-cyan-200/80 dark:border-cyan-800/70 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-100 transition-colors"
              >
                Telegram
              </a>
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
              >
                {copiedLink ? <Check className="w-3 h-3 text-emerald-600" /> : <Link2 className="w-3 h-3" />}
                <span>{copiedLink ? t(lang, 'copied') : t(lang, 'copyLink')}</span>
              </button>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-stone-200/80 dark:border-stone-800 bg-stone-50 dark:bg-stone-950 px-2.5 py-1">
              <span className="font-mono text-[11px] text-stone-600 dark:text-stone-400 truncate flex-1 select-all">
                {shareUrl}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Editorial Article Column (Tight, Premium Broadsheet Rhythm) */}
      <div className={`${zenMode ? 'max-w-[660px]' : 'max-w-[720px]'} mx-auto px-4 sm:px-5 pt-2.5 sm:pt-3.5`}>
        {/* Crawlable SEO Breadcrumb Trail */}
        {!zenMode && (
          <nav
            aria-label="Breadcrumb"
            className="mb-1.5 flex items-center gap-1.5 text-[11px] text-stone-500 dark:text-stone-400"
          >
            <a
              href="/"
              onClick={(e) => handleSeoLinkClick(e, onClose)}
              className="hover:text-[#B91C1C] dark:hover:text-[#F87171] hover:underline transition-colors shrink-0"
            >
              {lang === 'vi' ? 'Trang chủ' : 'Home'}
            </a>
            <span aria-hidden="true">/</span>
            <a
              href={buildCategorySeoPath(article.category)}
              onClick={(e) => handleSeoLinkClick(e, () => onSelectCategory(article.category))}
              className="font-semibold text-[#B91C1C] dark:text-[#F87171] hover:underline transition-colors shrink-0"
            >
              {categoryLabel}
            </a>
            <span aria-hidden="true" className="hidden sm:inline">/</span>
            <span className="hidden sm:inline truncate text-stone-500 dark:text-stone-400">
              {article.sourceName}
            </span>
          </nav>
        )}

        {/* Headline */}
        <h1 className="font-serif text-[23px] sm:text-[31px] lg:text-[34px] font-semibold tracking-[-0.02em] leading-[1.16] text-stone-950 dark:text-stone-50 text-balance">
          <AutoAiBadgeIcon article={article} lang={lang} />
          {renderTappableText(displayTitle, displayTitle, lang === 'en')}
        </h1>

        {/* Editorial Lead Deck (Sapo) */}
        <p className="mt-2 text-[14.5px] sm:text-[16.5px] text-stone-600 dark:text-stone-300 leading-[1.52] font-normal">
          {renderTappableText(displaySummary, displaySummary, lang === 'en')}
        </p>

        {/* Clean Unboxed Byline & Metadata Strip with Hairline Divider */}
        <div className="mt-2.5 pb-2.5 border-b border-stone-200/80 dark:border-stone-800/80 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-stone-500 dark:text-stone-400">
          <span className="font-semibold text-stone-800 dark:text-stone-200">{article.sourceName}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{formatRelativeTime(article.publishedAt, lang)}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {readMinutes} {t(lang, 'minRead')}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {article.viewsCount.toLocaleString()} {t(lang, 'views')}
          </span>
          {galleryPhotos.length > 1 && (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setLightboxIndex(0)}
                className="font-medium text-stone-700 dark:text-stone-300 hover:text-[#B91C1C] dark:hover:text-[#F87171] transition-colors tabular-nums"
              >
                {galleryPhotos.length} {lang === 'vi' ? 'ảnh' : 'photos'}
              </button>
            </>
          )}
        </div>

        {/* Compact Editorial Context & AI Toolbar (Corroboration, Changelog, Pin, 3-Tier, Bilingual, Ask, Digest) */}
        {!zenMode && (
          <div className="mt-2 rounded-xl border border-stone-200/80 dark:border-stone-800/80 bg-[#FAF9F7]/85 dark:bg-[#161412] px-2.5 py-1.5 space-y-1">
            {/* Line 1: Multi-source corroboration + watch/compare */}
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px] leading-tight text-stone-600 dark:text-stone-400">
              <div
                className="inline-flex items-center gap-1.5 min-w-0"
                title={coverageMeta.sourceList.join(', ')}
              >
                <ShieldCheck
                  className={`w-3.5 h-3.5 shrink-0 ${
                    coverageMeta.level === 'high'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : coverageMeta.level === 'medium'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-stone-400'
                  }`}
                />
                <span className="truncate">
                  {coverageMeta.sourceList.length >= 2 ? (
                    <>
                      <strong className="text-stone-800 dark:text-stone-200 tabular-nums">
                        {coverageMeta.sourceList.length} {lang === 'vi' ? 'báo đưa tin' : 'outlets'}
                      </strong>
                      {' · '}
                      <span>{coverageMeta.sourceList.slice(0, 3).join(', ')}</span>
                      {coverageMeta.sourceList.length > 3 && (
                        <span> +{coverageMeta.sourceList.length - 3}</span>
                      )}
                      {' · '}
                      <span
                        className={
                          coverageMeta.level === 'high'
                            ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                            : 'text-amber-700 dark:text-amber-400 font-medium'
                        }
                      >
                        {coverageMeta.level === 'high'
                          ? lang === 'vi'
                            ? 'Tin cậy cao'
                            : 'High'
                          : lang === 'vi'
                            ? 'Đa góc nhìn'
                            : 'Multi-angle'}
                      </span>
                    </>
                  ) : lang === 'vi' ? (
                    `Nguồn ${article.sourceName} · Kiểm chứng AI`
                  ) : (
                    `Single-outlet report · ${article.sourceName}`
                  )}
                </span>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                {onToggleWatchStory && (
                  <button
                    type="button"
                    onClick={() => onToggleWatchStory(article)}
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                      isWatchedStory
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-stone-600 dark:text-stone-300 hover:text-[#B91C1C] dark:hover:text-[#F87171]'
                    }`}
                  >
                    <Bell className="w-3 h-3" />
                    <span>
                      {isWatchedStory
                        ? lang === 'vi'
                          ? 'Đang bám sát'
                          : 'Watching'
                        : lang === 'vi'
                          ? 'Bám sát'
                          : 'Watch'}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowCompareModal(true)}
                  className="text-[11px] font-semibold text-[#B91C1C] dark:text-[#F87171] hover:underline whitespace-nowrap shrink-0"
                >
                  {lang === 'vi' ? 'So sánh →' : 'Compare →'}
                </button>
              </div>
            </div>

            {/* Line 2: Compact Article Update Changelog (renders only if >= 2 entries) */}
            <ArticleChangelogBar
              entries={changelogEntries}
              currentArticleId={article.id}
              lang={lang}
              onSelectArticle={onSelectArticle}
            />

            {/* Line 3: Compact Live Editorial Pin Updates (slim single row when empty) */}
            <LiveEditorialPinCard
              articleId={article.id}
              user={user}
              lang={lang}
            />

            {/* Line 4: Unified Single-Row AI Tools Strip */}
            <div className="border-t border-stone-200/70 dark:border-stone-800/70 pt-1.5 flex flex-wrap items-center justify-between gap-1.5">
              <div className="min-w-0 inline-flex items-center gap-1.5 text-[11px]">
                <Sparkles className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171] shrink-0" />
                <span className="font-semibold text-stone-900 dark:text-stone-100 whitespace-nowrap">
                  VISTA AI
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void vistaBrief.runBrief()}
                  disabled={vistaBrief.loading}
                  className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap disabled:opacity-60 ${
                    vistaBrief.data
                      ? 'border-blue-600/50 bg-blue-50 dark:bg-blue-950/40 text-[#1D4ED8] dark:text-blue-300'
                      : 'border-blue-200 dark:border-blue-900/60 bg-white dark:bg-stone-900 text-[#1D4ED8] dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/30'
                  }`}
                >
                  {vistaBrief.loading && <Loader2 className="w-3 h-3 animate-spin" />}
                  <span>
                    {vistaBrief.data
                      ? lang === 'vi'
                        ? 'Phân tích lại'
                        : 'Refresh 3-tier'
                      : lang === 'vi'
                        ? 'Phân tích 3 tầng'
                        : '3-tier brief'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void vistaImpact.runImpact()}
                  disabled={vistaImpact.loading}
                  className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap disabled:opacity-60 ${
                    vistaImpact.data
                      ? 'border-emerald-600/50 bg-emerald-50 dark:bg-emerald-950/40 text-[#047857] dark:text-emerald-300'
                      : 'border-emerald-200 dark:border-emerald-900/60 bg-white dark:bg-stone-900 text-[#047857] dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30'
                  }`}
                >
                  {vistaImpact.loading && <Loader2 className="w-3 h-3 animate-spin" />}
                  <span>
                    {vistaImpact.data
                      ? lang === 'vi'
                        ? 'Làm mới tác động'
                        : 'Refresh impact'
                      : lang === 'vi'
                        ? 'Tác động'
                        : 'Impact'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleToggleBilingualInline}
                  className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    bilingualInline
                      ? 'border-[#B91C1C] bg-red-50 dark:bg-red-950/40 text-[#B91C1C] dark:text-[#F87171]'
                      : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-200 hover:border-stone-300'
                  }`}
                >
                  <Languages className="w-3 h-3" />
                  <span>{lang === 'vi' ? 'Song ngữ' : 'Bilingual'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAskTerm(null);
                    setShowAskPanel((v) => !v);
                  }}
                  className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    showAskPanel
                      ? 'border-[#B91C1C] bg-red-50 dark:bg-red-950/40 text-[#B91C1C] dark:text-[#F87171]'
                      : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-200 hover:border-stone-300'
                  }`}
                >
                  <HelpCircle className="w-3 h-3" />
                  <span>{lang === 'vi' ? 'Hỏi AI' : 'Ask AI'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleGenerateDigest}
                  disabled={loadingDigest}
                  className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-[11px] font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity whitespace-nowrap shrink-0"
                >
                  {loadingDigest ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Sparkles className="w-3 h-3" />
                  )}
                  <span>
                    {loadingDigest
                      ? t(lang, 'generatingDigest')
                      : digest
                        ? lang === 'vi'
                          ? 'Làm mới'
                          : 'Refresh'
                        : lang === 'vi'
                          ? 'Tóm tắt'
                          : 'Summary'}
                  </span>
                </button>
              </div>
            </div>

            {digestError && (
              <p className="pt-1 text-xs text-red-700 dark:text-red-400">{digestError}</p>
            )}

            {digest && (
              <ul className="mt-1.5 pt-1.5 border-t border-stone-200/75 dark:border-stone-800/75 space-y-1 text-[13px] text-stone-700 dark:text-stone-200 leading-snug">
                {(lang === 'en' ? digest.bulletsEn : digest.bulletsVi).map((point, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="font-mono text-[10.5px] font-semibold text-[#B91C1C] dark:text-[#F87171] mt-0.5 shrink-0 tabular-nums">
                      0{idx + 1}.
                    </span>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            )}

            <VistaIntelligenceBriefPanel
              lang={lang}
              data={vistaBrief.data}
              error={vistaBrief.error}
              saved={vistaBrief.saved}
              onSave={vistaBrief.saveBrief}
            />
            <VistaImpactPanel
              lang={lang}
              data={vistaImpact.data}
              error={vistaImpact.error}
              errorCode={vistaImpact.errorCode}
              saved={vistaImpact.saved}
              onSave={vistaImpact.saveImpact}
            />
          </div>
        )}

        {/* Ask This Article AI Panel (Q&A + Highlighted Term Explainer) */}
        {!zenMode && (
          <AskArticlePanel
            open={showAskPanel}
            onClose={() => setShowAskPanel(false)}
            articleTitle={displayTitle}
            articleContent={lang === 'en' && fullEn ? fullEn.contentEn : fullContentVi}
            lang={lang}
            initialTerm={askTerm}
          />
        )}

        {/* Quick Explain Action when reader highlights any phrase in the article */}
        {highlightedPhrase && (
          <div className="sticky top-12 z-20 mt-2 flex items-center justify-between gap-2 rounded-xl border border-[#B91C1C]/35 bg-white/95 dark:bg-stone-900/95 backdrop-blur-md px-3 py-1.5 shadow-sm">
            <span className="text-xs text-stone-700 dark:text-stone-200 truncate">
              {lang === 'vi' ? 'Đang chọn:' : 'Selected:'}{' '}
              <strong className="text-stone-950 dark:text-white">“{highlightedPhrase}”</strong>
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setAskTerm(highlightedPhrase);
                  setShowAskPanel(true);
                  setHighlightedPhrase('');
                }}
                className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-[#B91C1C] text-white text-[11px] font-semibold hover:bg-[#991B1B]"
              >
                <HelpCircle className="w-3 h-3" />
                <span>{lang === 'vi' ? 'Giải thích bằng AI' : 'Explain with AI'}</span>
              </button>
              <button
                type="button"
                onClick={() => setHighlightedPhrase('')}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-stone-400 hover:text-stone-700"
                aria-label="Dismiss"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Cover Photography with Priority LCP Loading & Interactive Multi-Photo Gallery Lightbox */}
        <figure className="mt-3">
          <button
            type="button"
            onClick={() => setLightboxIndex(0)}
            className="group relative block aspect-[16/9] max-h-[400px] w-full overflow-hidden rounded-xl bg-stone-200/80 dark:bg-stone-800/80 ring-1 ring-inset ring-black/5 dark:ring-white/10 text-left cursor-zoom-in"
            title={lang === 'vi' ? 'Nhấn để mở bộ sưu tập ảnh' : 'Click to open photo gallery'}
          >
            <EditorialImage
              src={fullImageUrl}
              alt={displayTitle}
              category={article.category}
              priority
              preferProxy
              className="w-full h-full object-cover tm24-img-zoom"
            />
            <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 h-7 px-2 rounded-lg bg-stone-950/70 text-white text-[11px] font-medium opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur-sm">
              <Maximize2 className="w-3 h-3" />
              {galleryPhotos.length > 1 && <span className="font-mono tabular-nums">1/{galleryPhotos.length}</span>}
            </span>
          </button>
          <figcaption className="mt-1 text-[11.5px] text-stone-500 dark:text-stone-400 italic">
            {lang === 'vi' ? `Ảnh minh họa · Nguồn: ${article.sourceName}` : `Editorial visual · Source: ${article.sourceName}`}
          </figcaption>
        </figure>

        {/* Full-article extraction / full VI->EN translation progress indicator */}
        {(loadingFullArticle || (lang === 'en' && loadingFullEn)) && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-stone-200/85 dark:border-stone-800 bg-white dark:bg-[#161412] px-3 py-2 text-xs text-stone-600 dark:text-stone-300">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#B91C1C] dark:text-[#F87171] shrink-0" />
            <span>
              {loadingFullArticle
                ? lang === 'vi'
                  ? `Đang tải toàn văn chi tiết từ ${article.sourceName}...`
                  : `Loading full Vietnamese article from ${article.sourceName}...`
                : 'Translating the entire Vietnamese article into English with AI...'}
            </span>
          </div>
        )}

        {lang === 'en' && enTranslateError && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-600/30 bg-red-50 dark:bg-red-950/30 px-3 py-2 text-xs text-red-800 dark:text-red-300">
            <span>{enTranslateError}</span>
            <button
              type="button"
              onClick={() => void translateFullToEnglish(fullContentVi)}
              className="font-semibold underline whitespace-nowrap"
            >
              Retry English Translation
            </button>
          </div>
        )}

        {lang === 'en' && fullEn && !loadingFullEn && (
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200/85 dark:border-stone-800 bg-white dark:bg-[#161412] px-3 py-1.5 text-xs text-stone-600 dark:text-stone-300">
            <div className="flex items-center gap-2 flex-wrap">
              <span>
                EN Edition ({paragraphs.length} paras · {article.sourceName})
              </span>
              <span aria-hidden="true" className="text-stone-400">·</span>
              <button
                type="button"
                onClick={() => setVocabMode((v) => !v)}
                className={`font-semibold transition-colors ${
                  vocabMode ? 'text-[#B91C1C] dark:text-[#F87171] underline' : 'text-stone-500'
                }`}
              >
                {vocabMode ? '✓ Chạm từ để học & lưu Flashcard' : 'Bật chạm từ học EN'}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowParallelVi((v) => !v)}
              className="font-medium text-[#B91C1C] dark:text-[#F87171] hover:underline whitespace-nowrap"
            >
              {showParallelVi ? 'Hide VI original' : 'Show VI/EN parallel'}
            </button>
          </div>
        )}

        {/* Inline Bilingual VI/EN Status Banner */}
        {bilingualInline && loadingFullEn && (
          <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-stone-200/85 dark:border-stone-800 bg-white dark:bg-[#161412] px-3 py-2 text-xs text-stone-600 dark:text-stone-300">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#B91C1C]" />
            <span>{lang === 'vi' ? 'Đang tạo bản dịch Song ngữ Việt – Anh từng đoạn (chạm từ tiếng Anh để lưu Flashcard)...' : 'Generating inline bilingual VI/EN translation...'}</span>
          </div>
        )}

        {/* #4 Ten-Second Extractive Takeaways */}
        {!zenMode && tenSecondSummary && (
          <TenSecondTakeawayCard summary={tenSecondSummary} lang={lang} />
        )}

        {/* #2 Live Metric Context & Sparklines */}
        {!zenMode && metricContexts.length > 0 && (
          <ArticleMetricContextStrip metrics={metricContexts} lang={lang} />
        )}

        {/* Main Editorial Prose — full column width (680px), zero dead gaps between paragraphs */}
        <div
          onMouseUp={handleProseSelectionEnd}
          onTouchEnd={handleProseSelectionEnd}
          className={`mt-3.5 space-y-3 ${proseSizeClass} text-stone-800 dark:text-stone-200`}
        >
          {paragraphs.map((para, idx) => {
            const fp = makeQuoteFingerprint(article.id, para);
            const savedItem = savedQuoteByFp.get(fp);
            const isQuoteSaved = Boolean(savedItem);
            const hlColor: HighlightColor = savedItem?.color || 'amber';
            const hlMeta = HIGHLIGHT_COLOR_META[hlColor];
            const isEditingNote = editingNoteFp === fp;
            const pairedEnPara = bilingualInline && lang === 'vi' ? fullEn?.paragraphsEn?.[idx] : null;
            const pairedViPara = (bilingualInline || showParallelVi) && lang === 'en' ? viParagraphs[idx] : null;
            return (
            <React.Fragment key={idx}>
              <div
                className={`group/para relative rounded-xl transition-colors ${
                  isQuoteSaved
                    ? `${hlMeta.bgClass} px-3 py-2 -mx-3 ring-1 ${hlMeta.ringClass}`
                    : ''
                } ${pairedEnPara || pairedViPara ? 'space-y-1.5 pb-2.5 border-b border-stone-200/70 dark:border-stone-800/70' : ''}`}
              >
                <p
                  className={
                    idx === 0 && !speedReadMode
                      ? 'first-letter:font-serif first-letter:text-[2.7rem] first-letter:font-semibold first-letter:float-left first-letter:mr-2 first-letter:mt-0.5 first-letter:leading-[0.84] first-letter:text-[#B91C1C] dark:first-letter:text-[#F87171]'
                      : ''
                  }
                >
                  {renderTappableText(para, para, lang === 'en', true)}
                </p>
                {pairedEnPara && (
                  <p className="text-[14.5px] leading-[1.62] text-stone-600 dark:text-stone-400 font-serif">
                    <span className="font-sans text-[10px] font-bold text-[#B91C1C] dark:text-[#F87171] mr-1.5">EN</span>
                    {renderTappableText(pairedEnPara, pairedEnPara, true, false)}
                  </p>
                )}
                {pairedViPara && (
                  <p className="text-[13.5px] leading-relaxed text-stone-500 dark:text-stone-400 italic">
                    {pairedViPara}
                  </p>
                )}

                {/* Zero-footprint Paragraph Highlight, Color Swatches & Personal Margin Notes */}
                {para.length >= 45 && (
                  <div className="space-y-1.5">
                    {savedItem?.note && !isEditingNote && (
                      <p className="mt-1.5 pt-1.5 border-t border-stone-300/60 dark:border-stone-700/60 text-[12px] leading-snug text-stone-700 dark:text-stone-300 font-sans">
                        <span className="font-semibold text-stone-900 dark:text-stone-100">
                          {lang === 'vi' ? 'Ghi chú: ' : 'Note: '}
                        </span>
                        {savedItem.note}
                      </p>
                    )}

                    <div
                      className={`${
                        isQuoteSaved || isEditingNote
                          ? 'mt-1 flex'
                          : 'hidden group-hover/para:flex focus-within:flex mt-1'
                      } flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-sans`}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleSaveParagraphQuote(para)}
                        className={`inline-flex items-center gap-1 font-medium transition-colors ${
                          isQuoteSaved
                            ? 'text-[#B91C1C] dark:text-[#F87171]'
                            : 'text-stone-400 hover:text-[#B91C1C] dark:hover:text-[#F87171]'
                        }`}
                      >
                        <Quote className="w-3 h-3" />
                        <span>
                          {isQuoteSaved
                            ? lang === 'vi'
                              ? 'Bỏ tô sáng'
                              : 'Remove'
                            : lang === 'vi'
                              ? 'Tô sáng'
                              : 'Highlight'}
                        </span>
                      </button>

                      {/* 4 Highlight color dots */}
                      <span className="inline-flex items-center gap-1" aria-label={lang === 'vi' ? 'Màu tô sáng' : 'Highlight color'}>
                        {(['amber', 'emerald', 'blue', 'rose'] as HighlightColor[]).map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => handleAnnotateParagraph(para, { color: c })}
                            aria-label={HIGHLIGHT_COLOR_META[c].labelVi}
                            className={`w-3 h-3 rounded-full ${HIGHLIGHT_COLOR_META[c].dotClass} transition-transform ${
                              isQuoteSaved && hlColor === c ? 'ring-2 ring-offset-1 ring-stone-700 dark:ring-stone-200 scale-110' : 'opacity-70 hover:opacity-100'
                            }`}
                          />
                        ))}
                      </span>

                      <button
                        type="button"
                        onClick={() => {
                          if (isEditingNote) {
                            setEditingNoteFp(null);
                          } else {
                            setEditingNoteFp(fp);
                            setDraftNoteText(savedItem?.note || '');
                          }
                        }}
                        className="inline-flex items-center gap-1 font-medium text-stone-400 hover:text-stone-800 dark:hover:text-stone-100 transition-colors"
                      >
                        <MessageSquare className="w-3 h-3" />
                        <span>
                          {savedItem?.note
                            ? lang === 'vi'
                              ? 'Sửa ghi chú'
                              : 'Edit note'
                            : lang === 'vi'
                              ? 'Ghi chú'
                              : 'Note'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setQuoteModalInitialText(para.slice(0, 220));
                          setShowQuoteModal(true);
                        }}
                        className="inline-flex items-center gap-1 font-medium text-stone-400 hover:text-stone-800 dark:hover:text-stone-100 transition-colors"
                      >
                        <ImageIcon className="w-3 h-3" />
                        <span>{lang === 'vi' ? 'Tạo ảnh Quote' : 'Quote card'}</span>
                      </button>
                    </div>

                    {isEditingNote && (
                      <div className="mt-1.5 flex items-center gap-1.5 font-sans">
                        <input
                          type="text"
                          value={draftNoteText}
                          onChange={(e) => setDraftNoteText(e.target.value)}
                          placeholder={lang === 'vi' ? 'Viết ghi chú cá nhân cho đoạn này...' : 'Add a personal margin note...'}
                          className="flex-1 h-8 px-2.5 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs text-stone-900 dark:text-stone-100"
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              handleAnnotateParagraph(para, { note: draftNoteText.trim() });
                              setEditingNoteFp(null);
                            } else if (e.key === 'Escape') {
                              setEditingNoteFp(null);
                            }
                          }}
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => {
                            handleAnnotateParagraph(para, { note: draftNoteText.trim() });
                            setEditingNoteFp(null);
                          }}
                          className="h-8 px-2.5 rounded-lg bg-[#141210] dark:bg-stone-100 text-white dark:text-stone-950 text-xs font-medium"
                        >
                          {lang === 'vi' ? 'Lưu' : 'Save'}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Deduplicated Original In-Article Photos Extracted From Source Newspaper */}
              {(imagesByParagraph.get(idx) || []).map((photo, pIdx) => {
                const isExternal = /^https?:\/\//i.test(photo.url);
                const resolvedPhotoUrl =
                  isExternal && !directFallbackInlineUrls[photo.url]
                    ? `/api/news/image-proxy?url=${encodeURIComponent(photo.url)}`
                    : photo.url;
                return (
                  <figure key={`${photo.url}-${pIdx}`} className="my-3.5">
                    <button
                      type="button"
                      onClick={() => setLightboxIndex(photo.galleryIdx)}
                      className="group relative block w-full overflow-hidden rounded-xl bg-stone-200/70 dark:bg-stone-800/70 ring-1 ring-inset ring-black/5 dark:ring-white/10 text-left cursor-zoom-in"
                      title={lang === 'vi' ? 'Nhấn để mở bộ sưu tập ảnh' : 'Click to open gallery'}
                    >
                      <img
                        src={resolvedPhotoUrl}
                        alt={photo.caption || displayTitle}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={() => {
                          if (isExternal && !directFallbackInlineUrls[photo.url]) {
                            setDirectFallbackInlineUrls((prev) => ({
                              ...prev,
                              [photo.url]: true,
                            }));
                          } else {
                            setFailedInlineUrls((prev) => ({
                              ...prev,
                              [photo.url]: true,
                            }));
                          }
                        }}
                        className="w-full max-h-[420px] object-cover tm24-img-zoom"
                      />
                      <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 h-7 px-2 rounded-lg bg-stone-950/70 text-white text-[11px] font-medium opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur-sm">
                        <Maximize2 className="w-3 h-3" />
                        <span className="font-mono tabular-nums">
                          {photo.galleryIdx + 1}/{galleryPhotos.length}
                        </span>
                      </span>
                    </button>
                    <figcaption className="mt-1 text-[11.5px] text-stone-500 dark:text-stone-400 italic leading-snug">
                      {photo.caption ||
                        (lang === 'vi'
                          ? `Ảnh từ bài viết gốc · ${article.sourceName}`
                          : `Original article photo · ${article.sourceName}`)}
                    </figcaption>
                  </figure>
                );
              })}

              {!zenMode && idx === 1 && (
                <AdSenseSlot
                  config={adSenseConfig}
                  placement="inArticle"
                  lang={lang}
                  globalEnabled={globalAdsEnabled}
                  previewInAdmin={previewAdsInAdmin}
                  className="my-3"
                />
              )}

              {/* Contextual In-Article SEO Interlink Callout #1 */}
              {!zenMode &&
                inArticleInterlinks.length > 0 &&
                idx === Math.min(3, Math.max(0, paragraphs.length - 2)) && (
                  <aside className="my-3.5 rounded-xl border border-stone-200/85 dark:border-stone-800/80 bg-white dark:bg-[#161412] px-3.5 py-2.5">
                    <p className="text-[11px] font-semibold text-[#B91C1C] dark:text-[#F87171]">
                      {lang === 'vi' ? 'Tin liên quan nên đọc' : 'Related Stories · Read Next'}
                    </p>
                    <ul className="mt-1.5 space-y-1.5">
                      {inArticleInterlinks.map((rel) => (
                        <li key={rel.id}>
                          <a
                            href={buildArticleSeoPath(rel)}
                            onMouseEnter={() => void prefetchArticleContent(rel.id, rel.sourceUrl)}
                            onTouchStart={() => void prefetchArticleContent(rel.id, rel.sourceUrl)}
                            onClick={(e) => handleSeoLinkClick(e, () => onSelectArticle(rel))}
                            className="group flex items-start gap-2 text-left text-[14px] font-medium leading-snug text-stone-900 dark:text-stone-100 hover:text-[#B91C1C] dark:hover:text-[#F87171] transition-colors"
                          >
                            <ArrowRight className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#B91C1C] dark:text-[#F87171] group-hover:translate-x-0.5 transition-transform" />
                            <span>{lang === 'en' ? rel.titleEn || rel.titleVi : rel.titleVi}</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  </aside>
                )}

              {/* Contextual In-Article SEO Interlink Callout #2 for longer articles */}
              {!zenMode &&
                deeperInArticleInterlinks.length > 0 &&
                paragraphs.length >= 8 &&
                idx === 6 && (
                  <aside className="my-3.5 rounded-xl border border-stone-200/85 dark:border-stone-800/80 bg-[#FAF8F4] dark:bg-[#161412] px-3.5 py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-semibold text-stone-600 dark:text-stone-300">
                        {lang === 'vi' ? `Đọc tiếp dòng sự kiện ${categoryLabel}` : `Continue in ${categoryLabel}`}
                      </p>
                      <a
                        href={buildCategorySeoPath(article.category)}
                        onClick={(e) => handleSeoLinkClick(e, () => onSelectCategory(article.category))}
                        className="text-[11px] font-semibold text-[#B91C1C] dark:text-[#F87171] hover:underline"
                      >
                        {lang === 'vi' ? 'Xem tất cả →' : 'View section →'}
                      </a>
                    </div>
                    <ul className="mt-1.5 space-y-1.5">
                      {deeperInArticleInterlinks.map((rel) => (
                        <li key={rel.id}>
                          <a
                            href={buildArticleSeoPath(rel)}
                            onMouseEnter={() => void prefetchArticleContent(rel.id, rel.sourceUrl)}
                            onClick={(e) => handleSeoLinkClick(e, () => onSelectArticle(rel))}
                            className="group flex items-start gap-2 text-left text-[13.5px] font-medium leading-snug text-stone-800 dark:text-stone-200 hover:text-[#B91C1C] dark:hover:text-[#F87171] transition-colors"
                          >
                            <ArrowRight className="w-3.5 h-3.5 mt-0.5 shrink-0 text-stone-400 group-hover:text-[#B91C1C] transition-colors" />
                            <span>{lang === 'en' ? rel.titleEn || rel.titleVi : rel.titleVi}</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  </aside>
                )}
            </React.Fragment>
            );
          })}
        </div>

        {/* Compact Social Share Icon Bar at End of Article */}
        {!zenMode && (
          <div className="mt-5 pt-3.5 border-t border-stone-200/80 dark:border-stone-800/80 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600 dark:text-stone-400">
              <Share2 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
              <span>{lang === 'vi' ? 'Chia sẻ:' : 'Share:'}</span>
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <a
                href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
                target="_blank"
                rel="noopener noreferrer"
                title="Facebook"
                aria-label="Share on Facebook"
                className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-blue-50 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-800/70 text-[#1877F2] dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors"
              >
                <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current" aria-hidden="true">
                  <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5z" />
                </svg>
              </a>
              <a
                href={`https://zalo.me/share?url=${encodeURIComponent(shareUrl)}`}
                target="_blank"
                rel="noopener noreferrer"
                title="Zalo"
                aria-label="Share on Zalo"
                className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-sky-50 dark:bg-sky-950/40 border border-sky-200/80 dark:border-sky-800/70 text-[#0068FF] dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/50 transition-colors text-[10px] font-extrabold leading-none tracking-tight"
              >
                Zalo
              </a>
              <a
                href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(displayTitle)}&url=${encodeURIComponent(shareUrl)}`}
                target="_blank"
                rel="noopener noreferrer"
                title="X (Twitter)"
                aria-label="Share on X"
                className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 hover:bg-stone-200 dark:hover:bg-stone-700 transition-colors"
              >
                <svg viewBox="0 0 24 24" className="w-3 h-3 fill-current" aria-hidden="true">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </a>
              <a
                href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`}
                target="_blank"
                rel="noopener noreferrer"
                title="LinkedIn"
                aria-label="Share on LinkedIn"
                className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-800/60 text-[#0A66C2] dark:text-blue-300 hover:bg-blue-100 transition-colors text-[11px] font-bold leading-none"
              >
                in
              </a>
              <a
                href={`https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(displayTitle)}`}
                target="_blank"
                rel="noopener noreferrer"
                title="Telegram"
                aria-label="Share on Telegram"
                className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-cyan-50 dark:bg-cyan-950/40 border border-cyan-200/80 dark:border-cyan-800/70 text-[#0088CC] dark:text-cyan-300 hover:bg-cyan-100 transition-colors"
              >
                <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current" aria-hidden="true">
                  <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
                </svg>
              </a>
              <button
                type="button"
                onClick={handleCopyLink}
                title={lang === 'vi' ? 'Sao chép liên kết' : 'Copy link'}
                aria-label={lang === 'vi' ? 'Sao chép liên kết' : 'Copy link'}
                className="inline-flex items-center justify-center w-7 h-7 rounded-md border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Link2 className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={handleShare}
                title={lang === 'vi' ? 'Chia sẻ nhanh' : 'Quick share'}
                aria-label={lang === 'vi' ? 'Chia sẻ nhanh' : 'Quick share'}
                className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-[#064E3B] dark:bg-emerald-700 text-white hover:opacity-90 transition-opacity"
              >
                <Share2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Previous / Next Article Editorial Switcher */}
        {!zenMode && (prevArticle || nextArticle) && (
          <nav
            aria-label={lang === 'vi' ? 'Chuyển bài viết' : 'Article navigation'}
            className="mt-5 pt-3.5 border-t border-stone-200/80 dark:border-stone-800/80 grid grid-cols-1 sm:grid-cols-2 gap-2.5"
          >
            {prevArticle ? (
              <a
                href={buildArticleSeoPath(prevArticle)}
                onClick={(e) => handleSeoLinkClick(e, () => onSelectArticle(prevArticle))}
                className="tm24-card-hover group flex flex-col items-start text-left px-3 py-2.5 rounded-xl border border-stone-200/85 dark:border-stone-800/80 bg-white dark:bg-[#161412]"
              >
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-500 dark:text-stone-400">
                  <ArrowLeft className="w-3 h-3 text-[#B91C1C] dark:text-[#F87171]" />
                  {lang === 'vi' ? 'Bài trước' : 'Previous'}
                </span>
                <span className="mt-0.5 font-serif text-[13.5px] font-semibold leading-snug text-stone-900 dark:text-stone-100 group-hover:text-[#B91C1C] dark:group-hover:text-[#F87171] line-clamp-2 transition-colors">
                  {lang === 'en' ? prevArticle.titleEn || prevArticle.titleVi : prevArticle.titleVi}
                </span>
              </a>
            ) : (
              <div className="hidden sm:block" />
            )}

            {nextArticle && (
              <a
                href={buildArticleSeoPath(nextArticle)}
                onClick={(e) => handleSeoLinkClick(e, () => onSelectArticle(nextArticle))}
                className="tm24-card-hover group flex flex-col items-end text-right px-3 py-2.5 rounded-xl border border-stone-200/85 dark:border-stone-800/80 bg-white dark:bg-[#161412]"
              >
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-500 dark:text-stone-400">
                  {lang === 'vi' ? 'Bài kế tiếp' : 'Next'}
                  <ArrowRight className="w-3 h-3 text-[#B91C1C] dark:text-[#F87171]" />
                </span>
                <span className="mt-0.5 font-serif text-[13.5px] font-semibold leading-snug text-stone-900 dark:text-stone-100 group-hover:text-[#B91C1C] dark:group-hover:text-[#F87171] line-clamp-2 transition-colors">
                  {lang === 'en' ? nextArticle.titleEn || nextArticle.titleVi : nextArticle.titleVi}
                </span>
              </a>
            )}
          </nav>
        )}

        {/* #5 Smart Entity Cards & #3 Personal Wallet Impact Calculator */}
        {!zenMode && articleEntities.length > 0 && (
          <ArticleEntityCards
            entities={articleEntities}
            lang={lang}
            onSelectArticle={onSelectArticle}
          />
        )}
        {!zenMode && walletCalcTopic && (
          <WalletImpactCalculator
            topic={walletCalcTopic}
            utilities={utilities}
            lang={lang}
          />
        )}

        {/* Live Reader Poll & Two-Sided Civil Debate */}
        {!zenMode && <ArticlePollCard article={enrichedArticle} lang={lang} />}
        {!zenMode && (
          <TwoSidedDebateCard
            articleId={article.id}
            lang={lang}
            userName={user?.displayName}
          />
        )}

        {/* Quick Reader Reactions + Clickable Topic Interlinks */}
        {!zenMode && (
        <div className="mt-5 pt-4 border-t border-stone-200/80 dark:border-stone-800/80 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-stone-600 dark:text-stone-300">
              {lang === 'vi' ? 'Cảm nhận của bạn:' : 'Your reaction:'}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'useful', icon: ThumbsUp, labelVi: 'Hữu ích', labelEn: 'Useful' },
                  { id: 'insightful', icon: Lightbulb, labelVi: 'Đáng suy ngẫm', labelEn: 'Insightful' },
                  { id: 'hot', icon: Flame, labelVi: 'Tin nóng', labelEn: 'Breaking' },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = selectedReaction === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleReaction(item.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium transition-colors ${
                      active
                        ? 'border-[#B91C1C] bg-red-50 dark:bg-red-950/40 text-[#B91C1C] dark:text-red-300'
                        : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    <span>{lang === 'vi' ? item.labelVi : item.labelEn}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400">
              <span className="font-medium text-stone-700 dark:text-stone-300">
                {lang === 'vi' ? 'Chủ đề:' : 'Topics:'}
              </span>
              <a
                href={buildCategorySeoPath(article.category)}
                onClick={(e) => handleSeoLinkClick(e, () => onSelectCategory(article.category))}
                className="font-semibold text-[#B91C1C] dark:text-[#F87171] hover:underline"
              >
                {categoryLabel}
              </a>
              {article.tags.map((tag) => (
                <React.Fragment key={tag}>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => onSearchTag(tag)}
                    className="hover:text-[#B91C1C] dark:hover:text-[#F87171] hover:underline"
                  >
                    #{tag}
                  </button>
                </React.Fragment>
              ))}
            </div>

            {article.sourceUrl && (
              <a
                href={article.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C1C] dark:text-[#F87171] hover:underline whitespace-nowrap"
              >
                <span>{t(lang, 'readOriginal')}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </div>
        )}

        {/* SAME-CATEGORY RELATED STORIES (Compact Editorial Grid) */}
        {!zenMode && (sameCategoryRelated.length > 0 || crossCategoryRelated.length > 0) && (
          <section className="mt-6 pt-5 border-t border-stone-200/80 dark:border-stone-800/80 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-serif text-lg sm:text-xl font-semibold text-stone-950 dark:text-stone-50">
                {lang === 'vi' ? `Tin cùng chuyên mục ${categoryLabel}` : `More in ${categoryLabel}`}
              </h2>
              <a
                href={buildCategorySeoPath(article.category)}
                onClick={(e) => handleSeoLinkClick(e, () => onSelectCategory(article.category))}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C1C] dark:text-[#F87171] hover:underline"
              >
                <span>{lang === 'vi' ? 'Xem toàn bộ' : 'View all'}</span>
                <ArrowRight className="w-3 h-3" />
              </a>
            </div>

            {sameCategoryRelated.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {sameCategoryRelated.map((rel) => (
                  <a
                    key={rel.id}
                    href={buildArticleSeoPath(rel)}
                    onMouseEnter={() => void prefetchArticleContent(rel.id, rel.sourceUrl)}
                    onClick={(e) => handleSeoLinkClick(e, () => onSelectArticle(rel))}
                    className="group flex flex-col text-left rounded-xl border border-stone-200/85 dark:border-stone-800 bg-white dark:bg-[#161412] overflow-hidden hover:border-[#B91C1C]/40 transition-colors"
                  >
                    <div className="aspect-[16/9] w-full overflow-hidden bg-stone-200 dark:bg-stone-800">
                      <EditorialImage
                        src={rel.imageUrl}
                        alt={rel.titleVi}
                        category={rel.category}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </div>
                    <div className="p-3 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center gap-1.5 text-[11px] text-stone-500 dark:text-stone-400">
                          <span className="font-medium text-stone-700 dark:text-stone-300">{rel.sourceName}</span>
                          <span>·</span>
                          <span className="tabular-nums">{formatRelativeTime(rel.publishedAt, lang)}</span>
                        </div>
                        <h3 className="mt-1 font-serif text-[14.5px] font-semibold leading-snug text-stone-950 dark:text-stone-50 group-hover:text-[#B91C1C] dark:group-hover:text-[#F87171] line-clamp-2 transition-colors">
                          {lang === 'en' ? rel.titleEn || rel.titleVi : rel.titleVi}
                        </h3>
                        <p className="mt-1 text-xs text-stone-600 dark:text-stone-400 line-clamp-2 leading-snug">
                          {lang === 'en' ? rel.summaryEn || rel.summaryVi : rel.summaryVi}
                        </p>
                      </div>
                    </div>
                  </a>
                ))}
              </div>
            )}

            {crossCategoryRelated.length > 0 && (
              <div className="pt-3 border-t border-stone-200/70 dark:border-stone-800/70">
                <h3 className="text-xs font-semibold text-stone-600 dark:text-stone-400 mb-2">
                  {lang === 'vi' ? 'Đáng chú ý từ chuyên mục khác' : 'Trending Across Other Sections'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {crossCategoryRelated.map((rel) => (
                    <a
                      key={rel.id}
                      href={buildArticleSeoPath(rel)}
                      onMouseEnter={() => void prefetchArticleContent(rel.id, rel.sourceUrl)}
                      onClick={(e) => handleSeoLinkClick(e, () => onSelectArticle(rel))}
                      className="group flex items-start gap-2.5 p-2.5 rounded-xl border border-stone-200/85 dark:border-stone-800 bg-white dark:bg-[#161412] text-left hover:border-stone-400 dark:hover:border-stone-600 transition-colors"
                    >
                      <div className="w-16 h-12 rounded-lg overflow-hidden bg-stone-200 dark:bg-stone-800 shrink-0">
                        <EditorialImage src={rel.imageUrl} alt={rel.titleVi} category={rel.category} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] text-[#B91C1C] dark:text-[#F87171] font-medium truncate">
                          {CATEGORIES.find((c) => c.id === rel.category)?.[lang === 'vi' ? 'labelVi' : 'labelEn'] ||
                            rel.category}{' '}
                          · {rel.sourceName}
                        </p>
                        <p className="mt-0.5 text-xs font-semibold leading-snug text-stone-900 dark:text-stone-100 group-hover:text-[#B91C1C] dark:group-hover:text-[#F87171] line-clamp-2">
                          {lang === 'en' ? rel.titleEn || rel.titleVi : rel.titleVi}
                        </p>
                      </div>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Article Bottom Monetization Placement (production/direct only, hidden in Zen mode) */}
        {!zenMode && (
          <AdSenseSlot
            config={adSenseConfig}
            placement="article_bottom"
            category={article.category}
            lang={lang}
            globalEnabled={globalAdsEnabled}
            previewInAdmin={previewAdsInAdmin}
            className="mt-5"
          />
        )}

        {/* Real-Time Discussion Section */}
        {!zenMode && (
        <section className="mt-6 pt-5 border-t border-stone-200/80 dark:border-stone-800/80">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-serif text-lg sm:text-xl font-semibold text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#B91C1C] dark:text-[#F87171]" />
              <span>{t(lang, 'commentsTitle')}</span>
              <span className="text-xs font-sans font-normal text-stone-500 dark:text-stone-400 tabular-nums">
                ({comments.length})
              </span>
            </h2>
          </div>

          {activeOrigin !== 'cms' ? (
            <div className="mt-3 rounded-xl border border-stone-200/85 dark:border-stone-800 bg-white dark:bg-[#161412] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs sm:text-[13px] text-stone-600 dark:text-stone-300 leading-relaxed">
                {lang === 'vi'
                  ? 'Đây là bản tin RSS trực tiếp từ báo ngoài. Lưu bài viết này vào Tòa soạn TinMới24 để kích hoạt phòng bình luận thời gian thực.'
                  : 'This is a live syndicated RSS dispatch. Publish it to the TinMới24 newsroom database to open real-time reader comments.'}
              </p>
              {canPublish && onPublishRssToCms ? (
                <button
                  type="button"
                  onClick={handlePromoteAndEnableComments}
                  disabled={promotingToCms}
                  className="px-3.5 py-2 rounded-lg bg-[#B91C1C] text-white text-xs font-semibold hover:bg-[#991B1B] disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  {promotingToCms
                    ? lang === 'vi'
                      ? 'Đang mở bình luận...'
                      : 'Publishing...'
                    : lang === 'vi'
                      ? 'Mở bình luận ngay'
                      : 'Publish & Enable Comments'}
                </button>
              ) : !user ? (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="px-3.5 py-2 rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  {t(lang, 'signIn')}
                </button>
              ) : null}
            </div>
          ) : (
            <>
              {user ? (
                <form onSubmit={handlePostComment} className="mt-3 space-y-2">
                  <textarea
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder={t(lang, 'commentPlaceholder')}
                    maxLength={1000}
                    rows={2}
                    className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#161412] px-3.5 py-2.5 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-red-700/40"
                  />
                  {commentError && (
                    <p className="text-xs text-red-700 dark:text-red-400">{commentError}</p>
                  )}
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                      {commentText.length}/1000
                    </span>
                    <button
                      type="submit"
                      disabled={submittingComment || !commentText.trim()}
                      className="inline-flex items-center gap-1.5 h-8 px-4 rounded-lg bg-[#B91C1C] text-white text-xs font-semibold hover:bg-[#991B1B] disabled:opacity-50 transition-colors"
                    >
                      {submittingComment ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                      <span>{t(lang, 'postComment')}</span>
                    </button>
                  </div>
                </form>
              ) : (
                <div className="mt-3 rounded-xl border border-stone-200/85 dark:border-stone-800 bg-white dark:bg-[#161412] p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs sm:text-[13px] text-stone-600 dark:text-stone-300">{t(lang, 'signInToComment')}</p>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="px-3.5 py-1.5 rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-xs font-semibold hover:opacity-90"
                  >
                    {t(lang, 'signIn')}
                  </button>
                </div>
              )}

              {/* Live Comments List */}
              <div className="mt-3 divide-y divide-stone-200/80 dark:divide-stone-800/80">
                {comments.length === 0 ? (
                  <p className="py-5 text-xs sm:text-sm text-stone-500 dark:text-stone-400 text-center">
                    {t(lang, 'noComments')}
                  </p>
                ) : (
                  comments.map((cmt) => {
                    const isMine = user?.uid === cmt.authorId;
                    return (
                      <div key={cmt.id} className="py-3 flex items-start gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-stone-200 dark:bg-stone-800 flex items-center justify-center text-xs font-semibold text-stone-700 dark:text-stone-200 overflow-hidden shrink-0">
                          {cmt.authorPhoto ? (
                            <img
                              src={cmt.authorPhoto}
                              alt={cmt.authorName}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            cmt.authorName.charAt(0).toUpperCase()
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-xs">
                              <span className="font-semibold text-stone-900 dark:text-stone-100">
                                {cmt.authorName}
                              </span>
                              <span className="text-stone-400">·</span>
                              <span className="text-stone-500 dark:text-stone-400 tabular-nums">
                                {formatRelativeTime(cmt.createdAt, lang)}
                              </span>
                              {cmt.status === 'hidden' && (
                                <span className="text-amber-700 dark:text-amber-400 font-medium">
                                  ({lang === 'vi' ? 'Đã ẩn' : 'Hidden'})
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2">
                              {canModerate && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleModerateComment(cmt, cmt.status === 'hidden' ? 'approved' : 'hidden')
                                  }
                                  className="text-xs text-stone-500 hover:text-stone-900 dark:hover:text-stone-100"
                                >
                                  {cmt.status === 'hidden'
                                    ? lang === 'vi'
                                      ? 'Hiện'
                                      : 'Restore'
                                    : lang === 'vi'
                                      ? 'Ẩn'
                                      : 'Hide'}
                                </button>
                              )}
                              {(isMine || canModerate) && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteComment(cmt.id)}
                                  aria-label="Delete comment"
                                  className="p-1 text-stone-400 hover:text-red-700 dark:hover:text-red-400"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                          <p className="mt-1 text-[13.5px] text-stone-700 dark:text-stone-300 leading-relaxed whitespace-pre-wrap break-words">
                            {cmt.content}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}
        </section>
        )}
      </div>

      {/* Mobile Thumb-Zone Floating Reader Bar (replaces global nav cleanly inside article view) */}
      {!zenMode && (
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-stone-950/95 backdrop-blur-md border-t border-stone-200 dark:border-stone-800 pb-safe">
        <div className="h-[58px] grid grid-cols-4 items-center px-1">
          <button
            type="button"
            onClick={handleToggleSpeech}
            className={`flex flex-col items-center justify-center min-h-[44px] ${
              isSpeaking
                ? 'text-red-700 dark:text-red-400 font-semibold'
                : 'text-stone-600 dark:text-stone-300'
            }`}
          >
            {isSpeaking ? <Square className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            <span className="text-[10px] mt-0.5">
              {isSpeaking ? (lang === 'vi' ? 'Dừng' : 'Stop') : lang === 'vi' ? 'Nghe báo' : 'Listen'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setQuoteModalInitialText(undefined);
              setShowQuoteModal(true);
            }}
            className="flex flex-col items-center justify-center min-h-[44px] text-red-700 dark:text-red-400 font-semibold"
          >
            <ImageIcon className="w-5 h-5" />
            <span className="text-[10px] mt-0.5">{lang === 'vi' ? 'Ảnh Quote' : 'Quote'}</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleBookmark(enrichedArticle)}
            className={`flex flex-col items-center justify-center min-h-[44px] ${
              isBookmarked
                ? 'text-red-700 dark:text-red-400 font-semibold'
                : 'text-stone-600 dark:text-stone-300'
            }`}
          >
            {isBookmarked ? <BookmarkCheck className="w-5 h-5" /> : <Bookmark className="w-5 h-5" />}
            <span className="text-[10px] mt-0.5">{lang === 'vi' ? 'Lưu tin' : 'Save'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const nextStory = nextArticle || sameCategoryRelated[0] || crossCategoryRelated[0];
              if (nextStory) onSelectArticle(nextStory);
              else onClose();
            }}
            className="flex flex-col items-center justify-center min-h-[44px] text-stone-700 dark:text-stone-200 font-medium"
          >
            <ArrowRight className="w-5 h-5" />
            <span className="text-[10px] mt-0.5">{lang === 'vi' ? 'Tin tiếp' : 'Next'}</span>
          </button>
        </div>
      </div>
      )}

      {/* Viral 4:5 Editorial Quote Share Card Generator Modal */}
      <QuoteShareModal
        open={showQuoteModal}
        onClose={() => {
          setShowQuoteModal(false);
          setQuoteModalInitialText(undefined);
        }}
        article={enrichedArticle}
        displayTitle={displayTitle}
        displaySummary={displaySummary}
        paragraphs={paragraphs}
        imageUrl={fullImageUrl}
        shareUrl={shareUrl}
        lang={lang}
        initialQuote={quoteModalInitialText}
      />

      {/* Floating Tap-to-Save English Vocabulary Lookup Popup (Portaled to document.body so it ALWAYS appears in viewport!) */}
      {selectedVocab &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-label="Tra từ vựng Flashcard"
            className="tm24-sheet-up fixed bottom-[68px] md:bottom-6 left-3 right-3 md:left-auto md:right-6 md:w-[410px] z-[90] rounded-2xl border border-red-700/35 bg-white dark:bg-[#161412] p-4 shadow-2xl space-y-2.5 ring-1 ring-stone-950/15"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-baseline gap-2 flex-wrap">
                <strong className="font-serif text-xl text-stone-950 dark:text-stone-50">
                  {selectedVocab.word}
                </strong>
                {selectedVocab.partOfSpeech && (
                  <span className="font-mono text-[11px] font-medium text-red-700 dark:text-red-400">
                    ({selectedVocab.partOfSpeech})
                  </span>
                )}
                {selectedVocab.ipa && (
                  <span className="font-mono text-xs text-stone-500">{selectedVocab.ipa}</span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedVocab(null)}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 hover:text-stone-700 dark:hover:text-stone-200 shrink-0"
                aria-label="Close vocabulary card"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm font-semibold text-stone-900 dark:text-stone-100 leading-snug">
              {selectedVocab.loading ? 'Đang tra nghĩa báo chí...' : selectedVocab.meaningVi}
            </p>

            {selectedVocab.newsNoteVi && (
              <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
                {selectedVocab.newsNoteVi}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                disabled={selectedVocab.loading || selectedVocab.saved}
                onClick={handleSaveSelectedVocab}
                className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-xs font-semibold transition-colors ${
                  selectedVocab.saved
                    ? 'bg-emerald-700 text-white'
                    : 'bg-red-700 hover:bg-red-800 text-white disabled:opacity-50'
                }`}
              >
                {selectedVocab.saved ? <Check className="w-3.5 h-3.5" /> : <BookOpen className="w-3.5 h-3.5" />}
                <span>{selectedVocab.saved ? 'Đã lưu Flashcard' : 'Lưu vào Flashcard'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const player = new GoogleNewsVoicePlayer();
                  void player.speak(selectedVocab.word, 'en', 0.95);
                }}
                className="inline-flex items-center gap-1 h-9 px-3 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Phát âm</span>
              </button>

              {onOpenFlashcards && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedVocab(null);
                    onOpenFlashcards();
                  }}
                  className="inline-flex items-center gap-1 h-9 px-3 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 ml-auto"
                >
                  <span>Mở thẻ ({vocabCount})</span>
                </button>
              )}
            </div>
          </div>,
          document.body
        )}

      {/* Multi-Source Perspective Comparison Modal */}
      {showCompareModal && (
        <MultiSourceCompareModal
          articles={allArticles}
          focusArticle={enrichedArticle}
          lang={lang}
          onClose={() => setShowCompareModal(false)}
          onOpenArticle={onSelectArticle}
        />
      )}

      {/* Interactive Multi-Photo Gallery Lightbox (Portaled to document.body · Prev/Next + Swipe + Thumbnails) */}
      {lightboxIndex !== null &&
        galleryPhotos[lightboxIndex] &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={lang === 'vi' ? 'Bộ sưu tập ảnh bài báo' : 'Article photo gallery'}
            onClick={() => setLightboxIndex(null)}
            onTouchStart={(e) => {
              lightboxTouchStartXRef.current = e.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              const startX = lightboxTouchStartXRef.current;
              lightboxTouchStartXRef.current = null;
              if (startX === null || galleryPhotos.length <= 1) return;
              const endX = e.changedTouches[0]?.clientX;
              if (typeof endX !== 'number') return;
              const dx = endX - startX;
              if (Math.abs(dx) >= 48) {
                if (dx < 0) {
                  setLightboxIndex((prev) => (prev === null ? null : (prev + 1) % galleryPhotos.length));
                } else {
                  setLightboxIndex((prev) =>
                    prev === null ? null : (prev - 1 + galleryPhotos.length) % galleryPhotos.length
                  );
                }
              }
            }}
            className="tm24-fade-opacity fixed inset-0 z-[90] bg-stone-950/92 backdrop-blur-md flex flex-col items-center justify-between p-4 sm:p-6"
          >
            {/* Lightbox Top Bar */}
            <div
              className="w-full max-w-5xl flex items-center justify-between text-xs text-stone-300"
              onClick={(e) => e.stopPropagation()}
            >
              <span className="font-mono font-semibold tabular-nums text-white">
                {lightboxIndex + 1} / {galleryPhotos.length}
              </span>
              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                aria-label={t(lang, 'close')}
                className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Center Photo + Prev/Next Controls */}
            <div
              className="relative w-full max-w-5xl flex-1 flex items-center justify-center my-3 min-h-0"
              onClick={(e) => e.stopPropagation()}
            >
              {galleryPhotos.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex((prev) =>
                      prev === null ? null : (prev - 1 + galleryPhotos.length) % galleryPhotos.length
                    )
                  }
                  aria-label={lang === 'vi' ? 'Ảnh trước' : 'Previous photo'}
                  className="absolute left-0 sm:left-2 z-10 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-stone-900/75 hover:bg-stone-800 border border-white/15 text-white flex items-center justify-center transition-colors"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}

              <img
                src={galleryPhotos[lightboxIndex].displayUrl}
                alt={galleryPhotos[lightboxIndex].caption || displayTitle}
                referrerPolicy="no-referrer"
                className="max-w-full max-h-[70vh] object-contain rounded-xl shadow-2xl select-none"
              />

              {galleryPhotos.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex((prev) => (prev === null ? null : (prev + 1) % galleryPhotos.length))
                  }
                  aria-label={lang === 'vi' ? 'Ảnh kế tiếp' : 'Next photo'}
                  className="absolute right-0 sm:right-2 z-10 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-stone-900/75 hover:bg-stone-800 border border-white/15 text-white flex items-center justify-center transition-colors"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}
            </div>

            {/* Caption + Thumbnail Jump Strip */}
            <div
              className="w-full max-w-4xl space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              {galleryPhotos[lightboxIndex].caption && (
                <p className="text-center text-xs sm:text-sm text-stone-200 font-serif leading-relaxed line-clamp-2">
                  {galleryPhotos[lightboxIndex].caption}
                </p>
              )}
              {galleryPhotos.length > 1 && (
                <div className="flex items-center justify-center gap-2 overflow-x-auto pb-1">
                  {galleryPhotos.map((item, idx) => (
                    <button
                      key={item.rawUrl}
                      type="button"
                      onClick={() => setLightboxIndex(idx)}
                      className={`relative w-14 h-10 sm:w-16 sm:h-11 rounded-lg overflow-hidden border-2 shrink-0 transition-all ${
                        idx === lightboxIndex
                          ? 'border-[#DC2626] opacity-100 scale-105'
                          : 'border-transparent opacity-55 hover:opacity-85'
                      }`}
                    >
                      <img
                        src={item.displayUrl}
                        alt={`${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>,
          document.body
        )}

      {/* Instant Portaled RSVP Speed Reader Modal (250-650 WPM) */}
      {showRsvpModal && (
        <RsvpSpeedReaderModal
          title={displayTitle}
          summary={displaySummary}
          paragraphs={paragraphs}
          lang={lang}
          onClose={() => setShowRsvpModal(false)}
        />
      )}

      {/* Floating Reading Depth & Smooth Scroll-to-Top Action */}
      {readProgress >= 18 && !selectedVocab && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label={lang === 'vi' ? 'Lên đầu bài viết' : 'Back to top'}
          className="tm24-fade-in tm24-press fixed bottom-20 md:bottom-6 right-4 z-40 inline-flex items-center gap-1.5 h-10 px-3 rounded-xl border border-stone-200/90 dark:border-stone-700/80 bg-white/95 dark:bg-[#161412]/95 text-stone-800 dark:text-stone-100 shadow-lg backdrop-blur-md hover:border-[#B91C1C]/40"
        >
          <ArrowUp className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
          <span className="font-mono text-[11px] font-semibold tabular-nums">{readProgress}%</span>
        </button>
      )}
    </article>
  );
};

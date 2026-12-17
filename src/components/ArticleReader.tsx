import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Check,
  CloudDownload,
  CloudOff,
  ExternalLink,
  Flame,
  Image as ImageIcon,
  Languages,
  Lightbulb,
  Link2,
  Loader2,
  MessageSquare,
  Scale,
  Send,
  Share2,
  Sparkles,
  Square,
  ThumbsUp,
  Trash2,
  Type,
  Volume2,
  X,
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
}) => {
  const [digest, setDigest] = useState<AIDigest | null>(null);
  const [loadingDigest, setLoadingDigest] = useState(false);
  const [digestError, setDigestError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showSharePanel, setShowSharePanel] = useState(false);
  const [showQuoteModal, setShowQuoteModal] = useState(false);
  const [showCompareModal, setShowCompareModal] = useState(false);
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
  const [speechRate, setSpeechRate] = useState<number>(1.0);
  const voicePlayerRef = useRef<GoogleNewsVoicePlayer | null>(null);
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

  // Full Vietnamese article extraction + full English translation state
  const [fullContentVi, setFullContentVi] = useState<string>(article.contentVi);
  const [fullImageUrl, setFullImageUrl] = useState<string>(article.imageUrl);
  const [loadingFullArticle, setLoadingFullArticle] = useState(false);
  const [fullExtracted, setFullExtracted] = useState(false);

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
    setFullContentVi(article.contentVi);
    setFullImageUrl(article.imageUrl);
    setEnTranslateError(null);

    // Restore cached AI digest immediately if available
    try {
      const cachedDigestRaw = localStorage.getItem(`tm24_digest_${article.id}`);
      setDigest(cachedDigestRaw ? (JSON.parse(cachedDigestRaw) as AIDigest) : null);
    } catch {
      setDigest(null);
    }

    const alreadyLong =
      article.contentVi.length > 750 && !article.contentVi.includes('tổng hợp tự động từ nguồn chính thức');
    setFullExtracted(alreadyLong || !article.sourceUrl);
    const viParas = article.contentVi.split(/\n+/).map((p) => p.trim()).filter(Boolean);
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

  // Stop audio TTS cleanly on unmount or language switch
  useEffect(() => {
    return () => {
      voicePlayerRef.current?.stop();
    };
  }, [lang]);

  // 1. Automatically fetch full multi-paragraph Vietnamese article from source newspaper
  useEffect(() => {
    if (fullExtracted || !article.sourceUrl) return;
    let cancelled = false;
    const loadFull = async () => {
      setLoadingFullArticle(true);
      try {
        const res = await fetch('/api/news/extract', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sourceUrl: article.sourceUrl }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as { contentVi?: string; imageUrl?: string };
        if (cancelled) return;
        if (data.contentVi && data.contentVi.length > 180) {
          setFullContentVi(data.contentVi);
          setEnTranslateError(null);
          const nextImage = data.imageUrl || article.imageUrl;
          if (data.imageUrl) setFullImageUrl(data.imageUrl);
          // Clear stale short EN translation so EN translates the newly fetched full Vietnamese article
          const nextViCount = data.contentVi.split(/\n+/).filter((p) => p.trim()).length;
          setFullEn((prev) =>
            prev &&
            prev.paragraphsEn.length >= Math.max(1, nextViCount - 1) &&
            prev.contentEn.length >= Math.floor(data.contentVi!.length * 0.5)
              ? prev
              : null
          );
          onArticleEnriched?.({
            ...article,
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
  }, [article, fullExtracted, onArticleEnriched]);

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
  const { sameCategoryRelated, inArticleInterlinks, crossCategoryRelated } = useMemo(() => {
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
    const relatedGrid = sameCat.slice(0, 6);
    const discoverMore = crossCat.slice(0, 4);

    return {
      sameCategoryRelated: relatedGrid,
      inArticleInterlinks: interlinks,
      crossCategoryRelated: discoverMore,
    };
  }, [allArticles, article.id, article.category, article.tags]);

  const cycleFontScale = () => {
    const order: ('sm' | 'md' | 'lg' | 'xl')[] = ['sm', 'md', 'lg', 'xl'];
    const next = order[(order.indexOf(fontScale) + 1) % order.length];
    setFontScale(next);
    try {
      localStorage.setItem('tm24_font_scale', next);
    } catch {
      // ignore
    }
  };

  const proseSizeClass =
    fontScale === 'sm'
      ? 'text-[15px] leading-[1.75]'
      : fontScale === 'lg'
        ? 'text-[19px] leading-[1.85]'
        : fontScale === 'xl'
          ? 'text-[21px] leading-[1.9]'
          : 'text-[17px] leading-[1.82]';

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
    if (clean.length < 3) return;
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
      const data = await res.json();
      if (res.ok && data.meaningVi) {
        setSelectedVocab({
          word: String(data.word || clean),
          partOfSpeech: String(data.partOfSpeech || 'term'),
          ipa: String(data.ipa || ''),
          meaningVi: String(data.meaningVi),
          newsNoteVi: String(data.newsNoteVi || ''),
          exampleEn: String(data.exampleEn || contextSentence.slice(0, 180)),
          loading: false,
          saved: false,
        });
        return;
      }
    } catch {
      // Fall through cleanly
    }

    setSelectedVocab((prev) =>
      prev
        ? {
            ...prev,
            loading: false,
            meaningVi: `Từ tiếng Anh "${clean}" — nhấn Lưu Flashcard để ôn tập cùng ngữ cảnh câu báo.`,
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
    if (typeof window === 'undefined') return article.sourceUrl;
    const url = new URL(window.location.href);
    url.searchParams.set('article', article.id);
    return url.toString();
  }, [article.id, article.sourceUrl]);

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
    <article className="min-h-screen pb-24 md:pb-16">
      {/* Subtle editorial reading depth progress bar */}
      <div className="fixed top-0 left-0 right-0 h-[3px] z-50 bg-transparent pointer-events-none">
        <div
          className="h-full bg-red-700 dark:bg-red-500 transition-[width] duration-150"
          style={{ width: `${readProgress}%` }}
        />
      </div>

      {/* Reader top utility bar (single-row swipeable controls on mobile) */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-3 sm:pt-6 pb-3 sm:pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 border-b border-stone-200 dark:border-stone-800">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 min-h-[42px] px-2.5 -ml-2.5 rounded-lg text-sm font-medium text-stone-700 dark:text-stone-300 hover:bg-stone-200/60 dark:hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t(lang, 'back')}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowQuoteModal(true)}
            className="sm:hidden inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg bg-red-700 text-white text-xs font-semibold hover:bg-red-800 transition-colors whitespace-nowrap shrink-0"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>{lang === 'vi' ? 'Ảnh Quote' : 'Quote Card'}</span>
          </button>
        </div>

        <div className="flex items-center flex-nowrap sm:flex-wrap gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0">
          <button
            type="button"
            onClick={handleToggleSpeech}
            className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              isSpeaking
                ? 'border-red-700/40 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300'
                : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            {isSpeaking ? <Square className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            <span>
              {voiceState === 'loading'
                ? lang === 'vi'
                  ? 'Đang tạo giọng...'
                  : 'Loading voice...'
                : voiceState === 'playing'
                  ? lang === 'vi'
                    ? 'Dừng nghe'
                    : 'Stop'
                  : lang === 'vi'
                    ? 'Nghe báo'
                    : 'Listen'}
            </span>
          </button>

          {isSpeaking && (
            <button
              type="button"
              onClick={() => {
                const rates = [1.0, 1.25, 1.5];
                const next = rates[(rates.indexOf(speechRate) + 1) % rates.length];
                setSpeechRate(next);
                voicePlayerRef.current?.setRate(next);
              }}
              className="min-h-[40px] px-2.5 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 font-mono text-xs text-stone-700 dark:text-stone-200 whitespace-nowrap shrink-0"
              title="Speech speed"
            >
              {speechRate}x
            </button>
          )}

          <button
            type="button"
            onClick={cycleFontScale}
            title={lang === 'vi' ? 'Đổi cỡ chữ đọc báo' : 'Adjust reading font size'}
            className="inline-flex items-center gap-1 min-h-[40px] px-3 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Type className="w-3.5 h-3.5" />
            <span className="uppercase">{fontScale}</span>
          </button>

          <button
            type="button"
            onClick={onToggleLang}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Languages className="w-3.5 h-3.5" />
            <span>{lang === 'vi' ? 'Bản EN' : 'Read VI'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCompareModal(true)}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Scale className="w-3.5 h-3.5 text-red-700 dark:text-red-400" />
            <span>{lang === 'vi' ? 'Đa góc nhìn' : 'Compare'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowQuoteModal(true)}
            className="hidden sm:inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg border border-red-700/30 bg-red-50/70 dark:bg-red-950/30 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-100/70 dark:hover:bg-red-950/60 transition-colors whitespace-nowrap shrink-0"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>{lang === 'vi' ? 'Ảnh Quote' : 'Quote Card'}</span>
          </button>

          {onOpenFlashcards && (
            <button
              type="button"
              onClick={onOpenFlashcards}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-3.5 h-3.5 text-red-700 dark:text-red-400" />
              <span>Flashcards ({vocabCount})</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onToggleOffline(enrichedArticle)}
            className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              isSavedOffline
                ? 'border-emerald-600/40 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            {isSavedOffline ? <CloudOff className="w-3.5 h-3.5" /> : <CloudDownload className="w-3.5 h-3.5" />}
            <span>{isSavedOffline ? t(lang, 'savedOffline') : t(lang, 'saveOffline')}</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleBookmark(enrichedArticle)}
            className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              isBookmarked
                ? 'border-red-700/40 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300'
                : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            {isBookmarked ? <BookmarkCheck className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{isBookmarked ? t(lang, 'bookmarked') : t(lang, 'bookmark')}</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t(lang, 'share')}</span>
          </button>
        </div>
      </div>

      {/* Social Share Bar */}
      {showSharePanel && (
        <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-3">
          <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900">
            <span className="text-xs font-medium text-stone-500 dark:text-stone-400 mr-2">
              {t(lang, 'share')}:
            </span>
            <a
              href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-stone-100 dark:bg-stone-800 text-stone-800 dark:text-stone-200 hover:bg-stone-200 dark:hover:bg-stone-700 transition-colors"
            >
              Facebook
            </a>
            <a
              href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(displayTitle)}&url=${encodeURIComponent(shareUrl)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-stone-100 dark:bg-stone-800 text-stone-800 dark:text-stone-200 hover:bg-stone-200 dark:hover:bg-stone-700 transition-colors"
            >
              X / Twitter
            </a>
            <a
              href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-stone-100 dark:bg-stone-800 text-stone-800 dark:text-stone-200 hover:bg-stone-200 dark:hover:bg-stone-700 transition-colors"
            >
              LinkedIn
            </a>
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-red-700 text-white hover:bg-red-800 transition-colors"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
              <span>{copiedLink ? t(lang, 'copied') : t(lang, 'copyLink')}</span>
            </button>
          </div>
        </div>
      )}

      {/* Editorial Article Header & Body (compact vertical rhythm) */}
      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-3.5 sm:pt-5">
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400">
          <span className="font-semibold text-red-700 dark:text-red-400">{categoryLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="font-medium text-stone-700 dark:text-stone-300">{article.sourceName}</span>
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
        </div>

        <h1 className="mt-2 sm:mt-3 font-serif text-[25px] sm:text-4xl lg:text-[40px] font-semibold tracking-tight leading-[1.18] text-stone-950 dark:text-stone-50">
          {displayTitle}
        </h1>

        <p className="mt-2.5 sm:mt-3.5 text-[15px] sm:text-lg text-stone-600 dark:text-stone-300 leading-relaxed font-normal">
          {displaySummary}
        </p>

        {/* AI Executive Digest Trigger & Output */}
        <div className="mt-4 border border-stone-200 dark:border-stone-800 rounded-2xl bg-white dark:bg-stone-900 p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div>
              <h2 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                {t(lang, 'aiDigest')}
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                {lang === 'vi'
                  ? 'Tóm tắt 3 ý chính và dịch song ngữ Việt - Anh tức thì'
                  : 'Instant 3-bullet executive digest and full VI/EN translation'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleGenerateDigest}
              disabled={loadingDigest}
              className="inline-flex items-center gap-2 min-h-[38px] px-3.5 py-1.5 rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-xs font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity whitespace-nowrap shrink-0"
            >
              {loadingDigest ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>{loadingDigest ? t(lang, 'generatingDigest') : t(lang, 'aiDigest')}</span>
            </button>
          </div>

          {digestError && (
            <p className="mt-2.5 text-xs text-red-700 dark:text-red-400">{digestError}</p>
          )}

          {digest && (
            <ul className="mt-3 pt-3 border-t border-stone-200 dark:border-stone-800 space-y-2 text-sm text-stone-700 dark:text-stone-200 leading-relaxed">
              {(lang === 'en' ? digest.bulletsEn : digest.bulletsVi).map((point, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="font-mono text-xs text-red-700 dark:text-red-400 mt-0.5 shrink-0 tabular-nums">
                    0{idx + 1}.
                  </span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Cover Photography */}
        <figure className="mt-5">
          <div className="aspect-[16/9] w-full overflow-hidden rounded-2xl bg-stone-200 dark:bg-stone-800">
            <EditorialImage src={fullImageUrl} alt={displayTitle} category={article.category} />
          </div>
          <figcaption className="mt-1.5 text-xs text-stone-500 dark:text-stone-400 italic">
            {lang === 'vi' ? `Ảnh minh họa · Nguồn: ${article.sourceName}` : `Editorial visual · Source: ${article.sourceName}`}
          </figcaption>
        </figure>

        {/* Full-article extraction / full VI->EN translation progress indicator */}
        {(loadingFullArticle || (lang === 'en' && loadingFullEn)) && (
          <div className="mt-6 flex items-center gap-2.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 px-4 py-3 text-xs text-stone-600 dark:text-stone-300">
            <Loader2 className="w-4 h-4 animate-spin text-red-700 dark:text-red-400 shrink-0" />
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
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-600/30 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-xs text-red-800 dark:text-red-300">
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
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 px-3.5 py-2 text-xs text-stone-600 dark:text-stone-300">
            <div className="flex items-center gap-2 flex-wrap">
              <span>
                EN Edition ({paragraphs.length} paras · {article.sourceName})
              </span>
              <span aria-hidden="true" className="text-stone-400">·</span>
              <button
                type="button"
                onClick={() => setVocabMode((v) => !v)}
                className={`font-semibold transition-colors ${
                  vocabMode ? 'text-red-700 dark:text-red-400 underline' : 'text-stone-500'
                }`}
              >
                {vocabMode ? '✓ Chạm từ để học & lưu Flashcard' : 'Bật chạm từ học EN'}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowParallelVi((v) => !v)}
              className="font-medium text-red-700 dark:text-red-400 hover:underline whitespace-nowrap"
            >
              {showParallelVi ? 'Hide VI original' : 'Show VI/EN parallel'}
            </button>
          </div>
        )}

        {/* Tap-to-Save English Vocabulary Lookup Card */}
        {selectedVocab && (
          <div className="mt-3 rounded-xl border border-red-700/30 bg-white dark:bg-stone-900 p-3.5 shadow-sm space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-baseline gap-2 flex-wrap">
                <strong className="font-serif text-lg text-stone-950 dark:text-stone-50">
                  {selectedVocab.word}
                </strong>
                {selectedVocab.partOfSpeech && (
                  <span className="font-mono text-[11px] text-red-700 dark:text-red-400">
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
                className="p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
                aria-label="Close vocabulary card"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm font-semibold text-stone-800 dark:text-stone-100">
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
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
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
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 text-xs font-medium text-stone-700 dark:text-stone-200"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Phát âm</span>
              </button>
            </div>
          </div>
        )}

        {/* Main Editorial Prose with In-Article Contextual Interlinks */}
        <div className={`mt-4 space-y-3.5 ${proseSizeClass} text-stone-800 dark:text-stone-200 max-w-prose`}>
          {paragraphs.map((para, idx) => (
            <React.Fragment key={idx}>
              <div className={lang === 'en' && showParallelVi ? 'space-y-1.5 pb-2.5 border-b border-stone-200/70 dark:border-stone-800/70' : ''}>
                <p className={idx === 0 ? 'first-letter:font-serif first-letter:text-4xl first-letter:font-semibold first-letter:float-left first-letter:mr-2.5 first-letter:leading-none first-letter:text-red-800 dark:first-letter:text-red-400' : ''}>
                  {lang === 'en' && vocabMode
                    ? para.split(/(\s+)/).map((tok, tIdx) => {
                        const clean = tok.replace(/[^a-zA-Z'-]/g, '');
                        if (clean.length >= 4 && /^[a-zA-Z]/.test(clean)) {
                          return (
                            <span
                              key={tIdx}
                              role="button"
                              tabIndex={0}
                              onClick={() => void handleLookupWord(clean, para)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') void handleLookupWord(clean, para);
                              }}
                              className="cursor-pointer rounded hover:bg-red-100/80 dark:hover:bg-red-900/40 hover:text-red-800 dark:hover:text-red-300 transition-colors"
                            >
                              {tok}
                            </span>
                          );
                        }
                        return <React.Fragment key={tIdx}>{tok}</React.Fragment>;
                      })
                    : para}
                </p>
                {lang === 'en' && showParallelVi && viParagraphs[idx] && (
                  <p className="text-sm leading-relaxed text-stone-500 dark:text-stone-400 italic">
                    {viParagraphs[idx]}
                  </p>
                )}
              </div>

              {idx === 1 && (
                <AdSenseSlot
                  config={adSenseConfig}
                  placement="inArticle"
                  lang={lang}
                  className="my-4"
                />
              )}

              {/* Contextual In-Article Interlink Callout (after paragraph 3 or 2nd-to-last if short) */}
              {inArticleInterlinks.length > 0 &&
                idx === Math.min(3, Math.max(0, paragraphs.length - 2)) && (
                  <aside className="my-5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 px-4 py-3.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-red-700 dark:text-red-400">
                      {lang === 'vi' ? 'Tin liên quan nên đọc' : 'Related Stories · Read Next'}
                    </p>
                    <ul className="mt-2 space-y-2">
                      {inArticleInterlinks.map((rel) => (
                        <li key={rel.id}>
                          <button
                            type="button"
                            onClick={() => onSelectArticle(rel)}
                            className="group flex items-start gap-2 text-left text-[15px] font-medium leading-snug text-stone-900 dark:text-stone-100 hover:text-red-700 dark:hover:text-red-400 transition-colors"
                          >
                            <ArrowRight className="w-4 h-4 mt-0.5 shrink-0 text-red-700 dark:text-red-400 group-hover:translate-x-0.5 transition-transform" />
                            <span>{lang === 'en' ? rel.titleEn || rel.titleVi : rel.titleVi}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </aside>
                )}
            </React.Fragment>
          ))}
        </div>

        {/* Live Reader Poll & Shareable Poll Results Card */}
        <ArticlePollCard article={enrichedArticle} lang={lang} />

        {/* Quick Reader Reactions + Clickable Topic Interlinks */}
        <div className="mt-10 pt-6 border-t border-stone-200 dark:border-stone-800 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-medium text-stone-600 dark:text-stone-300">
              {lang === 'vi' ? 'Cảm nhận của bạn về bài viết:' : 'How did you find this story?'}
            </span>
            <div className="flex flex-wrap items-center gap-2">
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
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                      active
                        ? 'border-red-700 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
                        : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{lang === 'vi' ? item.labelVi : item.labelEn}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
              <span className="font-medium text-stone-700 dark:text-stone-300">
                {lang === 'vi' ? 'Chủ đề:' : 'Topics:'}
              </span>
              <button
                type="button"
                onClick={() => onSelectCategory(article.category)}
                className="font-semibold text-red-700 dark:text-red-400 hover:underline"
              >
                {categoryLabel}
              </button>
              {article.tags.map((tag) => (
                <React.Fragment key={tag}>
                  <span aria-hidden="true">/</span>
                  <button
                    type="button"
                    onClick={() => onSearchTag(tag)}
                    className="hover:text-red-700 dark:hover:text-red-400 hover:underline"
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
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 dark:text-red-400 hover:underline whitespace-nowrap"
              >
                <span>{t(lang, 'readOriginal')}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>

        {/* SAME-CATEGORY RELATED STORIES (Read continuously without clicking Back!) */}
        {(sameCategoryRelated.length > 0 || crossCategoryRelated.length > 0) && (
          <section className="mt-12 pt-8 border-t border-stone-200 dark:border-stone-800 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-red-700 dark:text-red-400">
                  {categoryLabel}
                </p>
                <h2 className="font-serif text-2xl font-semibold text-stone-950 dark:text-stone-50 mt-0.5">
                  {lang === 'vi' ? `Tin liên quan cùng chuyên mục ${categoryLabel}` : `More in ${categoryLabel}`}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onSelectCategory(article.category)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 dark:text-red-400 hover:underline"
              >
                <span>{lang === 'vi' ? 'Xem toàn bộ chuyên mục' : 'View all in section'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {sameCategoryRelated.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {sameCategoryRelated.map((rel) => (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => onSelectArticle(rel)}
                    className="group flex flex-col text-left rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 overflow-hidden hover:border-red-700/40 transition-colors"
                  >
                    <div className="aspect-[16/9] w-full overflow-hidden bg-stone-200 dark:bg-stone-800">
                      <EditorialImage
                        src={rel.imageUrl}
                        alt={rel.titleVi}
                        category={rel.category}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </div>
                    <div className="p-4 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center gap-1.5 text-[11px] text-stone-500 dark:text-stone-400">
                          <span className="font-medium text-stone-700 dark:text-stone-300">{rel.sourceName}</span>
                          <span>·</span>
                          <span className="tabular-nums">{formatRelativeTime(rel.publishedAt, lang)}</span>
                        </div>
                        <h3 className="mt-1.5 font-serif text-base font-semibold leading-snug text-stone-950 dark:text-stone-50 group-hover:text-red-700 dark:group-hover:text-red-400 line-clamp-2 transition-colors">
                          {lang === 'en' ? rel.titleEn || rel.titleVi : rel.titleVi}
                        </h3>
                        <p className="mt-1.5 text-xs text-stone-600 dark:text-stone-400 line-clamp-2 leading-relaxed">
                          {lang === 'en' ? rel.summaryEn || rel.summaryVi : rel.summaryVi}
                        </p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {crossCategoryRelated.length > 0 && (
              <div className="pt-4 border-t border-stone-200/70 dark:border-stone-800/70">
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-3">
                  {lang === 'vi' ? 'Đáng chú ý từ chuyên mục khác' : 'Trending Across Other Sections'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {crossCategoryRelated.map((rel) => (
                    <button
                      key={rel.id}
                      type="button"
                      onClick={() => onSelectArticle(rel)}
                      className="group flex items-start gap-3 p-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-left hover:border-stone-400 dark:hover:border-stone-600 transition-colors"
                    >
                      <div className="w-20 h-16 rounded-lg overflow-hidden bg-stone-200 dark:bg-stone-800 shrink-0">
                        <EditorialImage src={rel.imageUrl} alt={rel.titleVi} category={rel.category} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] text-red-700 dark:text-red-400 font-medium">
                          {CATEGORIES.find((c) => c.id === rel.category)?.[lang === 'vi' ? 'labelVi' : 'labelEn'] ||
                            rel.category}{' '}
                          · {rel.sourceName}
                        </p>
                        <p className="mt-0.5 text-xs font-semibold text-stone-900 dark:text-stone-100 group-hover:text-red-700 dark:group-hover:text-red-400 line-clamp-2">
                          {lang === 'en' ? rel.titleEn || rel.titleVi : rel.titleVi}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Real-Time Discussion Section */}
        <section className="mt-12 pt-8 border-t border-stone-200 dark:border-stone-800">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-serif text-2xl font-semibold text-stone-900 dark:text-stone-100 flex items-center gap-2.5">
              <MessageSquare className="w-5 h-5 text-red-700 dark:text-red-400" />
              <span>{t(lang, 'commentsTitle')}</span>
              <span className="text-sm font-sans font-normal text-stone-500 dark:text-stone-400 tabular-nums">
                ({comments.length})
              </span>
            </h2>
          </div>

          {activeOrigin !== 'cms' ? (
            <div className="mt-5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-sm text-stone-600 dark:text-stone-300">
                {lang === 'vi'
                  ? 'Đây là bản tin RSS trực tiếp từ báo ngoài. Lưu bài viết này vào Tòa soạn TinMới24 để kích hoạt phòng bình luận thời gian thực.'
                  : 'This is a live syndicated RSS dispatch. Publish it to the TinMới24 newsroom database to open real-time reader comments.'}
              </p>
              {canPublish && onPublishRssToCms ? (
                <button
                  type="button"
                  onClick={handlePromoteAndEnableComments}
                  disabled={promotingToCms}
                  className="px-4 py-2.5 rounded-lg bg-red-700 text-white text-xs font-semibold hover:bg-red-800 disabled:opacity-50 whitespace-nowrap shrink-0"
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
                  className="px-4 py-2.5 rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  {t(lang, 'signIn')}
                </button>
              ) : null}
            </div>
          ) : (
            <>
              {user ? (
                <form onSubmit={handlePostComment} className="mt-5 space-y-3">
                  <textarea
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder={t(lang, 'commentPlaceholder')}
                    maxLength={1000}
                    rows={3}
                    className="w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-4 py-3 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-red-700/40"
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
                      className="inline-flex items-center gap-2 min-h-[42px] px-5 py-2 rounded-lg bg-red-700 text-white text-xs font-semibold hover:bg-red-800 disabled:opacity-50 transition-colors"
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
                <div className="mt-5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 flex flex-wrap items-center justify-between gap-4">
                  <p className="text-sm text-stone-600 dark:text-stone-300">{t(lang, 'signInToComment')}</p>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="px-4 py-2 rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-xs font-semibold hover:opacity-90"
                  >
                    {t(lang, 'signIn')}
                  </button>
                </div>
              )}

              {/* Live Comments List */}
              <div className="mt-6 divide-y divide-stone-200 dark:divide-stone-800">
                {comments.length === 0 ? (
                  <p className="py-8 text-sm text-stone-500 dark:text-stone-400 text-center">
                    {t(lang, 'noComments')}
                  </p>
                ) : (
                  comments.map((cmt) => {
                    const isMine = user?.uid === cmt.authorId;
                    return (
                      <div key={cmt.id} className="py-4 flex items-start gap-3">
                        <div className="w-9 h-9 rounded-full bg-stone-200 dark:bg-stone-800 flex items-center justify-center text-xs font-semibold text-stone-700 dark:text-stone-200 overflow-hidden shrink-0">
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
                            <div className="flex items-center gap-2 text-xs">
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
                          <p className="mt-1.5 text-sm text-stone-700 dark:text-stone-300 leading-relaxed whitespace-pre-wrap break-words">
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
      </div>

      {/* Mobile Thumb-Zone Floating Reader Bar (replaces global nav cleanly inside article view) */}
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
            onClick={() => setShowQuoteModal(true)}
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
              const nextStory = sameCategoryRelated[0] || crossCategoryRelated[0];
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

      {/* Viral 4:5 Editorial Quote Share Card Generator Modal */}
      <QuoteShareModal
        open={showQuoteModal}
        onClose={() => setShowQuoteModal(false)}
        article={enrichedArticle}
        displayTitle={displayTitle}
        displaySummary={displaySummary}
        paragraphs={paragraphs}
        imageUrl={fullImageUrl}
        shareUrl={shareUrl}
        lang={lang}
      />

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
    </article>
  );
};

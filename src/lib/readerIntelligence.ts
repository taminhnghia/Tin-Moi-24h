import { CategoryId, NewsArticle, ReadingHistoryRecord } from '../types';
import type { SavedQuoteItem } from './savedQuotes';

/* -------------------------------------------------------------------------- */
/*  Shared normalization helpers                                              */
/* -------------------------------------------------------------------------- */

const STOPWORDS = new Set([
  'cua', 'va', 'cac', 'nhung', 'nguoi', 'trong', 'voi', 'cho', 'khi', 'tai', 'den',
  'tu', 'tren', 'duoi', 'mot', 'hai', 'ba', 'la', 'co', 'khong', 'da', 'dang', 'se',
  'duoc', 'bi', 'nay', 'do', 'sau', 'truoc', 'moi', 'nhat', 'nhieu', 'it', 'hon',
  've', 'theo', 'viet', 'nam', 'tin', 'nong', 'hom', 'ngay', 'thang', 'vua', 'can',
  'phai', 'cung', 'chi', 'lai', 'van', 'ra', 'vao', 'len', 'xuong', 'qua', 'giua',
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'are', 'was', 'were', 'has',
  'have', 'had', 'will', 'into', 'over', 'after', 'before', 'about', 'more', 'new',
]);

function normalizeTokens(text: string): string[] {
  const cleaned = (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const out: string[] = [];
  const seen = new Set<string>();
  for (const part of cleaned.split(' ')) {
    if (part.length < 3 || STOPWORDS.has(part) || seen.has(part)) continue;
    seen.add(part);
    out.push(part);
  }
  return out;
}

/* -------------------------------------------------------------------------- */
/*  #1 Story Watch ("Bám sát vụ việc")                                        */
/* -------------------------------------------------------------------------- */

export interface WatchedStory {
  id: string;
  sourceArticleId: string;
  titleVi: string;
  titleEn: string;
  category: CategoryId;
  tokens: string[];
  tags: string[];
  createdAt: string;
  lastCheckedAt: string;
}

const STORY_WATCH_KEY = 'tm24_story_watches_v1';
const MAX_WATCHES = 20;

export function loadWatchedStories(): WatchedStory[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORY_WATCH_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => x && typeof x.id === 'string') : [];
  } catch {
    return [];
  }
}

export function saveWatchedStories(items: WatchedStory[]): WatchedStory[] {
  const trimmed = items.slice(0, MAX_WATCHES);
  try {
    localStorage.setItem(STORY_WATCH_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore quota
  }
  return trimmed;
}

export function isArticleWatched(watches: WatchedStory[], articleId: string): boolean {
  return watches.some((w) => w.sourceArticleId === articleId || w.id === articleId);
}

export function toggleWatchStory(
  article: NewsArticle,
  current: WatchedStory[]
): { watches: WatchedStory[]; added: boolean } {
  const exists = current.some((w) => w.sourceArticleId === article.id || w.id === article.id);
  if (exists) {
    const next = saveWatchedStories(
      current.filter((w) => w.sourceArticleId !== article.id && w.id !== article.id)
    );
    return { watches: next, added: false };
  }

  const now = new Date().toISOString();
  const next = saveWatchedStories([
    {
      id: article.id,
      sourceArticleId: article.id,
      titleVi: article.titleVi,
      titleEn: article.titleEn || article.titleVi,
      category: article.category,
      tokens: normalizeTokens(`${article.titleVi} ${article.tags.join(' ')}`).slice(0, 12),
      tags: article.tags.slice(0, 5),
      createdAt: now,
      lastCheckedAt: now,
    },
    ...current,
  ]);
  return { watches: next, added: true };
}

export interface WatchedStoryMatch {
  watch: WatchedStory;
  matches: NewsArticle[];
  newCount: number;
}

export function computeWatchedStoryMatches(
  watches: WatchedStory[],
  allArticles: NewsArticle[]
): WatchedStoryMatch[] {
  return watches.map((watch) => {
    const wTokens = new Set(watch.tokens);
    const wTags = new Set(watch.tags.map((t) => t.toLowerCase()));
    const checkedMs = new Date(watch.lastCheckedAt).getTime() || 0;

    const matches = allArticles
      .filter((art) => {
        if (art.id === watch.sourceArticleId) return true;
        const artTokens = normalizeTokens(art.titleVi || art.titleEn || '');
        let shared = 0;
        for (const t of artTokens) if (wTokens.has(t)) shared += 1;
        const sharedTag = art.tags.some((t) => wTags.has(t.toLowerCase()));
        return shared >= 3 || (shared >= 2 && sharedTag);
      })
      .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
      .slice(0, 8);

    const newCount = matches.filter(
      (m) =>
        m.id !== watch.sourceArticleId &&
        (new Date(m.publishedAt).getTime() || 0) > checkedMs
    ).length;

    return { watch, matches, newCount };
  });
}

/* -------------------------------------------------------------------------- */
/*  #3 Weekend Edition ("Số Báo Cuối Tuần")                                   */
/* -------------------------------------------------------------------------- */

const WEEKEND_DONE_KEY = 'tm24_weekend_done_v1';

export function loadWeekendDoneIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(WEEKEND_DONE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveWeekendDoneIds(ids: string[]): string[] {
  const unique = Array.from(new Set(ids)).slice(-60);
  try {
    localStorage.setItem(WEEKEND_DONE_KEY, JSON.stringify(unique));
  } catch {
    // ignore quota
  }
  return unique;
}

export function buildWeekendEdition(
  articles: NewsArticle[],
  history: ReadingHistoryRecord[]
): {
  issueLabelVi: string;
  issueLabelEn: string;
  items: { article: NewsArticle; reasonVi: string; reasonEn: string }[];
} {
  const now = new Date();
  const weekNum = Math.ceil(
    ((now.getTime() - new Date(now.getFullYear(), 0, 1).getTime()) / 86400000 + 1) / 7
  );
  const readSet = new Set(history.map((h) => h.articleId));
  const bookmarkedIds = new Set(history.filter((h) => h.isBookmarked).map((h) => h.articleId));

  const picked: { article: NewsArticle; reasonVi: string; reasonEn: string }[] = [];
  const usedIds = new Set<string>();
  const usedCats = new Map<CategoryId, number>();

  // 1) Up to 2 bookmarked stories user saved earlier
  for (const art of articles) {
    if (picked.length >= 2) break;
    if (bookmarkedIds.has(art.id) && !usedIds.has(art.id)) {
      usedIds.add(art.id);
      usedCats.set(art.category, (usedCats.get(art.category) || 0) + 1);
      picked.push({
        article: art,
        reasonVi: 'Bạn đã lưu để đọc sau',
        reasonEn: 'Saved in your library',
      });
    }
  }

  // 2) Best long-form / diverse editorial reads
  const ranked = [...articles]
    .filter((a) => !usedIds.has(a.id))
    .sort((a, b) => {
      const score = (x: NewsArticle) =>
        (x.origin === 'cms' ? 120 : 0) +
        (x.isFeatured ? 80 : 0) +
        (x.imageUrl ? 40 : 0) +
        (!readSet.has(x.id) ? 35 : 0) +
        Math.min(100, Math.floor((x.contentVi || x.summaryVi || '').length / 20));
      return score(b) - score(a);
    });

  for (const art of ranked) {
    if (picked.length >= 6) break;
    const catCount = usedCats.get(art.category) || 0;
    if (catCount >= 2 && picked.length < 5) continue;
    usedIds.add(art.id);
    usedCats.set(art.category, catCount + 1);
    picked.push({
      article: art,
      reasonVi:
        (art.contentVi || '').length > 1600
          ? 'Bài phân tích sâu cuối tuần'
          : 'Tiêu điểm đáng đọc chậm',
      reasonEn:
        (art.contentVi || '').length > 1600
          ? 'Weekend deep dive'
          : 'Editor’s slow read',
    });
  }

  return {
    issueLabelVi: `Số ${weekNum} · Tuần ${now.toLocaleDateString('vi-VN', { month: '2-digit', year: 'numeric' })}`,
    issueLabelEn: `Issue #${weekNum} · ${now.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}`,
    items: picked,
  };
}

/* -------------------------------------------------------------------------- */
/*  #4 "Nắm nhanh 10 giây" (Extractive Key Takeaways)                         */
/* -------------------------------------------------------------------------- */

export interface TenSecondSummary {
  bullets: string[];
  keyFigure: string | null;
}

const KEY_FIG_RE =
  /(\d{1,3}(?:[.,]\d{3})*(?:[.,]\d+)?\s*(?:%|tỉ|tỷ|triệu|nghìn|ngàn|USD|đồng|lượng|điểm|tấn|ha|MW|GW|km|ngày|tháng|năm\s+\d{4}))/i;

export function buildTenSecondTakeaways(
  article: NewsArticle,
  lang: 'vi' | 'en'
): TenSecondSummary | null {
  const title = (lang === 'en' ? article.titleEn || article.titleVi : article.titleVi).trim();
  const body = (
    lang === 'en'
      ? article.contentEn || article.summaryEn || article.contentVi || article.summaryVi
      : article.contentVi || article.summaryVi
  )
    .replace(/\s+/g, ' ')
    .trim();

  if (body.length < 220) return null;

  const rawSentences = body
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 38 && s.length <= 210);

  if (rawSentences.length < 2) return null;

  const titleLower = title.toLowerCase();
  const scored = rawSentences
    .filter((s) => s.toLowerCase() !== titleLower)
    .map((text, idx) => {
      let score = idx === 0 ? 18 : idx === 1 ? 10 : 0;
      if (/\d/.test(text)) score += 22;
      if (KEY_FIG_RE.test(text)) score += 16;
      if (
        /tăng|giảm|công bố|quyết định|phê duyệt|đề xuất|cảnh báo|dự kiến|chính thức|bắt đầu|mới nhất|kỷ lục|impact|announced|approved|record|surge|drop/i.test(
          text
        )
      ) {
        score += 12;
      }
      if (text.length >= 60 && text.length <= 155) score += 8;
      return { text, idx, score };
    });

  const picked = scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .sort((a, b) => a.idx - b.idx)
    .map((x) => x.text);

  if (picked.length < 2) return null;

  const figMatch = `${title} ${body}`.match(KEY_FIG_RE);
  return {
    bullets: picked,
    keyFigure: figMatch ? figMatch[1].trim().slice(0, 26) : null,
  };
}

/* -------------------------------------------------------------------------- */
/*  #5 Reading Wrapped ("Báo cáo thói quen đọc")                              */
/* -------------------------------------------------------------------------- */

export interface ReadingWrappedStats {
  totalRead: number;
  totalBookmarks: number;
  totalQuotes: number;
  totalNotes: number;
  diversityScore: number; // 0-100 based on unique sources/categories
  uniqueSourcesCount: number;
  uniqueCategoriesCount: number;
  topCategories: { category: string; count: number; pct: number }[];
  topSources: { source: string; count: number; pct: number }[];
  peakPeriodVi: string;
  peakPeriodEn: string;
  archetypeVi: string;
  archetypeEn: string;
  estimatedMinutes: number;
}

export function computeReadingWrapped(
  history: ReadingHistoryRecord[],
  quotes: SavedQuoteItem[]
): ReadingWrappedStats {
  const catCounts = new Map<string, number>();
  const srcCounts = new Map<string, number>();
  const periodCounts = { morning: 0, afternoon: 0, evening: 0, night: 0 };

  for (const h of history) {
    catCounts.set(h.category, (catCounts.get(h.category) || 0) + 1);
    const src = (h.sourceName || 'TinMới24').trim();
    srcCounts.set(src, (srcCounts.get(src) || 0) + 1);

    const d = new Date(h.readAt);
    if (!Number.isNaN(d.getTime())) {
      const hr = d.getHours();
      if (hr >= 5 && hr < 12) periodCounts.morning += 1;
      else if (hr >= 12 && hr < 17) periodCounts.afternoon += 1;
      else if (hr >= 17 && hr < 22) periodCounts.evening += 1;
      else periodCounts.night += 1;
    }
  }

  const totalRead = history.length;
  const denom = Math.max(1, totalRead);

  const topCategories = Array.from(catCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([category, count]) => ({
      category,
      count,
      pct: Math.round((count / denom) * 100),
    }));

  const topSources = Array.from(srcCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([source, count]) => ({
      source,
      count,
      pct: Math.round((count / denom) * 100),
    }));

  const uniqueSourcesCount = srcCounts.size;
  const uniqueCategoriesCount = catCounts.size;
  const diversityScore = Math.min(
    100,
    Math.round(uniqueSourcesCount * 11 + uniqueCategoriesCount * 8)
  );

  const bestPeriod = Object.entries(periodCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'morning';
  const periodLabels: Record<string, { vi: string; en: string }> = {
    morning: { vi: 'Buổi sáng (05:00–12:00)', en: 'Morning (05:00–12:00)' },
    afternoon: { vi: 'Buổi chiều (12:00–17:00)', en: 'Afternoon (12:00–17:00)' },
    evening: { vi: 'Buổi tối (17:00–22:00)', en: 'Evening (17:00–22:00)' },
    night: { vi: 'Đêm muộn (22:00–05:00)', en: 'Late night (22:00–05:00)' },
  };

  const totalNotes = quotes.filter((q) => (q.note || '').trim().length > 0).length;

  let archetypeVi = 'Độc giả thời sự năng động';
  let archetypeEn = 'Active News Reader';
  if (totalNotes >= 3 || quotes.length >= 5) {
    archetypeVi = 'Nhà nghiên cứu & lưu trữ sâu';
    archetypeEn = 'Deep Note-Taker';
  } else if (diversityScore >= 75) {
    archetypeVi = 'Nhà phân tích đa góc nhìn';
    archetypeEn = 'Cross-Source Analyst';
  } else if (topCategories[0]?.category === 'kinh-doanh') {
    archetypeVi = 'Độc giả thị trường sắc bén';
    archetypeEn = 'Market Tracker';
  } else if (topCategories[0]?.category === 'cong-nghe') {
    archetypeVi = 'Tiên phong công nghệ';
    archetypeEn = 'Tech Explorer';
  }

  return {
    totalRead,
    totalBookmarks: history.filter((h) => h.isBookmarked).length,
    totalQuotes: quotes.length,
    totalNotes,
    diversityScore,
    uniqueSourcesCount,
    uniqueCategoriesCount,
    topCategories,
    topSources,
    peakPeriodVi: periodLabels[bestPeriod].vi,
    peakPeriodEn: periodLabels[bestPeriod].en,
    archetypeVi,
    archetypeEn,
    estimatedMinutes: totalRead * 3,
  };
}

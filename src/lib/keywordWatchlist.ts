import { NewsArticle } from '../types';

const WATCHLIST_STORAGE_KEY = 'tm24_keyword_watchlist_v1';
const MAX_WATCHLIST_KEYWORDS = 16;

export const SUGGESTED_VN_KEYWORDS: string[] = [
  'Giá vàng',
  'VinFast',
  'Lãi suất',
  'Chung cư',
  'AI',
  'Bóng đá',
  'Xăng dầu',
  'Tuyển sinh',
  'Chứng khoán',
  'Cao tốc',
];

function normalizeForMatch(raw: string): string {
  return String(raw || '')
    .replace(/[đĐ]/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function loadWatchlistKeywords(): string[] {
  if (typeof window === 'undefined') return ['Giá vàng', 'AI', 'Lãi suất'];
  try {
    const raw = localStorage.getItem(WATCHLIST_STORAGE_KEY);
    if (!raw) return ['Giá vàng', 'AI', 'Lãi suất'];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return ['Giá vàng', 'AI', 'Lãi suất'];
    return parsed
      .map((s) => String(s || '').trim())
      .filter((s) => s.length >= 2 && s.length <= 40)
      .slice(0, MAX_WATCHLIST_KEYWORDS);
  } catch {
    return ['Giá vàng', 'AI', 'Lãi suất'];
  }
}

export function saveWatchlistKeywords(keywords: string[]): string[] {
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const kw of keywords) {
    const clean = kw.trim().slice(0, 40);
    const norm = normalizeForMatch(clean);
    if (clean.length >= 2 && !seen.has(norm)) {
      seen.add(norm);
      unique.push(clean);
    }
    if (unique.length >= MAX_WATCHLIST_KEYWORDS) break;
  }
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(unique));
    } catch {
      // ignore
    }
  }
  return unique;
}

export function articleMatchesKeyword(article: NewsArticle, keyword: string): boolean {
  const needle = normalizeForMatch(keyword);
  if (!needle) return false;
  const hay = normalizeForMatch(
    `${article.titleVi} ${article.titleEn || ''} ${article.summaryVi} ${article.tags.join(' ')}`
  );
  // Short 2-letter keywords like "AI" require word boundary matching so they don't match "lái", "tài", "mai"
  if (needle.length <= 2) {
    const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i').test(hay);
  }
  return hay.includes(needle);
}

export function findArticleWatchlistMatches(article: NewsArticle, keywords: string[]): string[] {
  if (!keywords || keywords.length === 0) return [];
  return keywords.filter((kw) => articleMatchesKeyword(article, kw));
}

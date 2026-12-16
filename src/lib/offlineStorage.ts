import { NewsArticle, ReadingHistoryRecord } from '../types';

const OFFLINE_ARTICLES_KEY = 'tm24_offline_articles_v1';
const FEED_CACHE_KEY = 'tm24_feed_cache_v1';
const LOCAL_HISTORY_KEY = 'tm24_local_history_v1';

export function loadOfflineVault(): Record<string, NewsArticle> {
  try {
    const raw = localStorage.getItem(OFFLINE_ARTICLES_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, NewsArticle>;
  } catch {
    return {};
  }
}

export function saveArticleOffline(article: NewsArticle): Record<string, NewsArticle> {
  const current = loadOfflineVault();
  current[article.id] = article;
  // Cap at 40 offline articles to respect storage quota
  const keys = Object.keys(current);
  if (keys.length > 40) {
    delete current[keys[0]];
  }
  try {
    localStorage.setItem(OFFLINE_ARTICLES_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage quota exceeded gracefully
  }
  return current;
}

export function removeArticleOffline(articleId: string): Record<string, NewsArticle> {
  const current = loadOfflineVault();
  delete current[articleId];
  try {
    localStorage.setItem(OFFLINE_ARTICLES_KEY, JSON.stringify(current));
  } catch {
    // Ignore
  }
  return current;
}

export function cacheFeedLocally(articles: NewsArticle[]): void {
  try {
    localStorage.setItem(FEED_CACHE_KEY, JSON.stringify(articles.slice(0, 30)));
  } catch {
    // Ignore
  }
}

export function loadCachedFeedLocally(): NewsArticle[] {
  try {
    const raw = localStorage.getItem(FEED_CACHE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as NewsArticle[];
  } catch {
    return [];
  }
}

export function loadLocalHistory(): ReadingHistoryRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_HISTORY_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as ReadingHistoryRecord[];
  } catch {
    return [];
  }
}

export function saveLocalHistory(records: ReadingHistoryRecord[]): void {
  try {
    localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(records.slice(0, 60)));
  } catch {
    // Ignore
  }
}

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

/**
 * Downloads a 1-tap Offline Reading Pack (up to 20 complete articles with extracted full text
 * + cached cover images) for smooth airplane/train reading without an Internet connection.
 */
export async function downloadOfflineReadingPack(
  articles: NewsArticle[],
  onProgress?: (done: number, total: number) => void
): Promise<{ vault: Record<string, NewsArticle>; savedCount: number }> {
  const targets = articles.slice(0, 20);
  const total = targets.length;
  let done = 0;
  let vault = loadOfflineVault();
  const BATCH_SIZE = 4;

  for (let i = 0; i < targets.length; i += BATCH_SIZE) {
    const batch = targets.slice(i, i + BATCH_SIZE);
    await Promise.allSettled(
      batch.map(async (art) => {
        let enriched = art;
        if (art.sourceUrl && art.contentVi.length < 700) {
          try {
            const resp = await fetch('/api/news/extract', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ url: art.sourceUrl }),
            });
            if (resp.ok) {
              const json = (await resp.json()) as {
                contentVi?: string;
                summaryVi?: string;
                imageUrl?: string;
              };
              if (json.contentVi && json.contentVi.length > art.contentVi.length) {
                enriched = {
                  ...art,
                  contentVi: json.contentVi,
                  summaryVi: json.summaryVi || art.summaryVi,
                  imageUrl: json.imageUrl || art.imageUrl,
                };
              }
            }
          } catch {
            // Keep existing summary/body if source times out
          }
        }
        // Best-effort warm browser cache for the cover image
        if (enriched.imageUrl && typeof caches !== 'undefined') {
          try {
            const imgUrl = /^https?:\/\//i.test(enriched.imageUrl)
              ? `/api/news/image-proxy?url=${encodeURIComponent(enriched.imageUrl)}`
              : enriched.imageUrl;
            const cache = await caches.open('tm24-offline-pack-v1');
            await cache.add(imgUrl);
          } catch {
            // Non-blocking image cache warm
          }
        }
        vault = saveArticleOffline(enriched);
        done += 1;
        onProgress?.(done, total);
      })
    );
  }

  return { vault, savedCount: done };
}


export interface ArticleInlineImage {
  url: string;
  caption?: string;
  afterParagraph: number;
}

export interface PrefetchedArticlePayload {
  contentVi: string;
  imageUrl?: string;
  images?: ArticleInlineImage[];
  savedAt: number;
}

// Bumped to v3 so previously cached articles immediately re-fetch with balanced multi-photo extraction
const STORAGE_KEY = 'tm24_full_vi_cache_v3';
const MAX_CACHED_ARTICLES = 35;

const memoryCache = new Map<string, PrefetchedArticlePayload>();
const inflightRequests = new Map<string, Promise<PrefetchedArticlePayload | null>>();
let hydratedFromStorage = false;

function hydrateCacheOnce() {
  if (hydratedFromStorage || typeof window === 'undefined') return;
  hydratedFromStorage = true;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, PrefetchedArticlePayload>;
    if (!parsed || typeof parsed !== 'object') return;
    for (const [id, entry] of Object.entries(parsed)) {
      if (entry && typeof entry.contentVi === 'string' && entry.contentVi.length > 180) {
        memoryCache.set(id, entry);
      }
    }
  } catch {
    // Ignore storage read errors
  }
}

function persistCache() {
  if (typeof window === 'undefined') return;
  try {
    const sorted = Array.from(memoryCache.entries())
      .sort((a, b) => b[1].savedAt - a[1].savedAt)
      .slice(0, MAX_CACHED_ARTICLES);
    memoryCache.clear();
    const obj: Record<string, PrefetchedArticlePayload> = {};
    for (const [id, val] of sorted) {
      memoryCache.set(id, val);
      obj[id] = val;
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(obj));
  } catch {
    // Ignore storage quota errors
  }
}

export function getCachedFullArticle(articleId: string): PrefetchedArticlePayload | null {
  if (!articleId) return null;
  hydrateCacheOnce();
  return memoryCache.get(articleId) || null;
}

export function saveCachedFullArticle(
  articleId: string,
  payload: { contentVi: string; imageUrl?: string; images?: ArticleInlineImage[] }
): void {
  if (!articleId || !payload.contentVi || payload.contentVi.length <= 180) return;
  hydrateCacheOnce();
  memoryCache.set(articleId, {
    contentVi: payload.contentVi,
    imageUrl: payload.imageUrl,
    images: Array.isArray(payload.images) ? payload.images.slice(0, 8) : [],
    savedAt: Date.now(),
  });
  persistCache();
}

export async function prefetchArticleContent(
  articleId: string,
  sourceUrl?: string
): Promise<PrefetchedArticlePayload | null> {
  if (!articleId || !sourceUrl) return null;
  const existing = getCachedFullArticle(articleId);
  if (existing) return existing;

  const inflight = inflightRequests.get(articleId);
  if (inflight) return inflight;

  const promise = (async () => {
    try {
      const res = await fetch('/api/news/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sourceUrl }),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as {
        contentVi?: string;
        imageUrl?: string;
        images?: ArticleInlineImage[];
      };
      if (data.contentVi && data.contentVi.length > 180) {
        const entry: PrefetchedArticlePayload = {
          contentVi: data.contentVi,
          imageUrl: data.imageUrl,
          images: Array.isArray(data.images) ? data.images.slice(0, 8) : [],
          savedAt: Date.now(),
        };
        saveCachedFullArticle(articleId, entry);
        return entry;
      }
      return null;
    } catch {
      return null;
    } finally {
      inflightRequests.delete(articleId);
    }
  })();

  inflightRequests.set(articleId, promise);
  return promise;
}

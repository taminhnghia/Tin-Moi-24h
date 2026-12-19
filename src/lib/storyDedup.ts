import { NewsArticle } from '../types';

export interface DedupedArticleGroup {
  primary: NewsArticle;
  siblings: NewsArticle[];
  sources: string[];
  sourceCount: number;
  verificationLevel: 'verified' | 'corroborated' | 'single';
}

const VN_STOPWORDS = new Set([
  'cua', 'va', 'cac', 'nhung', 'nguoi', 'trong', 'voi', 'cho', 'khi', 'tai', 'den',
  'tu', 'tren', 'duoi', 'mot', 'hai', 'ba', 'la', 'co', 'khong', 'da', 'dang', 'se',
  'duoc', 'bi', 'nay', 'do', 'sau', 'truoc', 'moi', 'nhat', 'nhieu', 'it', 'hon',
  've', 'theo', 'tuoi', 'tre', 'viet', 'nam', 'tp', 'hcm', 'ha', 'noi', 'tin', 'moi',
  'nong', 'hom', 'nay', 'ngay', 'thang', 'nam', 'vua', 'can', 'phai', 'se', 'nhung',
  'cung', 'chi', 'lai', 'van', 'ra', 'vao', 'len', 'xuong', 'qua', 'giua', 'nhu',
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'are', 'was', 'were', 'has',
  'have', 'had', 'will', 'into', 'over', 'after', 'before', 'about', 'more', 'new',
]);

function normalizeTextTokens(text: string): Set<string> {
  const cleaned = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const tokens = new Set<string>();
  for (const part of cleaned.split(' ')) {
    if (part.length < 3 || VN_STOPWORDS.has(part)) continue;
    tokens.add(part);
  }
  return tokens;
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size < 3 || b.size < 3) return 0;
  let intersect = 0;
  const [small, big] = a.size <= b.size ? [a, b] : [b, a];
  for (const tok of small) {
    if (big.has(tok)) intersect += 1;
  }
  if (intersect < 3) return 0;
  const union = a.size + b.size - intersect;
  return union > 0 ? intersect / union : 0;
}

function pickBestPrimary(group: NewsArticle[]): NewsArticle {
  return [...group].sort((a, b) => {
    const score = (art: NewsArticle) =>
      (art.imageUrl ? 100 : 0) +
      (art.origin === 'cms' ? 80 : 0) +
      (art.isBreaking ? 40 : 0) +
      Math.min(60, Math.floor((art.summaryVi || '').length / 4)) +
      Math.min(60, Math.floor((art.contentVi || '').length / 100));
    return score(b) - score(a);
  })[0];
}

/**
 * Groups near-duplicate Vietnamese/English news stories across different outlets
 * into a single representative card with multi-source verification metadata.
 */
export function deduplicateAndVerifyArticles(articles: NewsArticle[]): DedupedArticleGroup[] {
  if (articles.length === 0) return [];

  const buckets: { tokens: Set<string>; items: NewsArticle[]; firstTime: number }[] = [];
  const MAX_TIME_WINDOW_MS = 36 * 60 * 60 * 1000;

  for (const art of articles) {
    const tokens = normalizeTextTokens(art.titleVi || art.titleEn || '');
    const pubMs = new Date(art.publishedAt).getTime() || Date.now();
    let matchedBucket: (typeof buckets)[number] | null = null;

    for (const bucket of buckets) {
      if (Math.abs(pubMs - bucket.firstTime) > MAX_TIME_WINDOW_MS) continue;
      // Avoid merging two different stories from the exact same newspaper with low overlap
      const sameSourceOnly =
        bucket.items.length === 1 && bucket.items[0].sourceName === art.sourceName;
      const threshold = sameSourceOnly ? 0.72 : 0.44;
      if (jaccardSimilarity(tokens, bucket.tokens) >= threshold) {
        matchedBucket = bucket;
        break;
      }
    }

    if (matchedBucket) {
      matchedBucket.items.push(art);
    } else {
      buckets.push({ tokens, items: [art], firstTime: pubMs });
    }
  }

  return buckets.map((b) => {
    const primary = pickBestPrimary(b.items);
    const siblings = b.items.filter((x) => x.id !== primary.id);
    const sources = Array.from(
      new Set(b.items.map((x) => x.sourceName).filter(Boolean))
    );
    const sourceCount = sources.length;
    const verificationLevel: DedupedArticleGroup['verificationLevel'] =
      sourceCount >= 3 ? 'verified' : sourceCount === 2 ? 'corroborated' : 'single';

    return {
      primary,
      siblings,
      sources,
      sourceCount,
      verificationLevel,
    };
  });
}

const KEY_METRIC_RE =
  /([+-]?\d{1,3}(?:[.,]\d{3})*(?:[.,]\d+)?\s*(?:%|tỉ|tỷ|triệu|nghìn|ngàn|USD|đồng|tấn|lượng|điểm|m2|ha|km\/h|°C|MW|GW)(?:\s*(?:đồng|USD))?)/i;

/**
 * Extracts a crisp headline number (e.g., "1.400 tỉ đồng", "-0.32%", "123,4 triệu")
 * for Bloomberg-style Executive Scan rows.
 */
export function extractHeadlineMetric(article: NewsArticle): string | null {
  const hay = `${article.titleVi || ''} ${article.summaryVi || ''}`;
  const match = hay.match(KEY_METRIC_RE);
  if (!match) return null;
  return match[1].trim().slice(0, 22);
}

/**
 * Picks a concise 1-line core takeaway for Executive Scan Mode.
 */
export function buildExecutiveTakeaway(article: NewsArticle, lang: 'vi' | 'en'): string {
  const title = (lang === 'en' ? article.titleEn || article.titleVi : article.titleVi).trim();
  const summary = (lang === 'en' ? article.summaryEn || article.summaryVi : article.summaryVi)
    .replace(/\s+/g, ' ')
    .trim();
  if (!summary) return '';
  const firstSentence = summary.split(/(?<=[.!?])\s+/)[0]?.trim() || summary;
  if (firstSentence.toLowerCase() === title.toLowerCase()) {
    const second = summary.split(/(?<=[.!?])\s+/)[1]?.trim();
    return second ? (second.length > 140 ? `${second.slice(0, 137)}…` : second) : '';
  }
  return firstSentence.length > 140 ? `${firstSentence.slice(0, 137)}…` : firstSentence;
}

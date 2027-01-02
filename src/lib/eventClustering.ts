import { CATEGORIES, CategoryId, NewsArticle } from '../types';
import { getLocalizedCategoryLabel, type UiLocale } from './i18n';

export interface EventCluster {
  id: string;
  titleVi: string;
  titleEn: string;
  category: CategoryId;
  sources: string[];
  latestAt: string;
  articles: NewsArticle[];
}

const VI_STOPWORDS = new Set([
  'cua', 'cho', 'voi', 'trong', 'nhung', 'cac', 'duoc', 'mot', 'nhieu', 'nguoi', 'khi',
  'sau', 'truoc', 'nay', 'khong', 'dang', 'phai', 'tu', 'den', 'tai', 've', 'va', 'la',
  'co', 'bi', 'se', 'da', 'nhu', 'tren', 'duoi', 'theo', 'tuoi', 'tre', 'viet', 'nam',
  'moi', 'nhat', 'hom', 'tin', 'bai', 'bao', 'anh', 'video', 'xem', 'chi', 'tiet',
  'giai', 'phap', 'thang', 'ngay', 'nam', 'qua', 'ra', 'vao', 'len', 'xuong', 'lam',
  'can', 'hon', 'nua', 'van', 'con', 'the', 'nao', 'sao', 'vi', 'do', 'hay', 'hoac',
]);

function normalizeText(raw: string): string {
  return String(raw || '')
    .replace(/[đĐ]/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function extractTokens(title: string): string[] {
  const words = normalizeText(title)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !VI_STOPWORDS.has(w) && !/^\d+$/.test(w));
  const set = new Set<string>(words);
  // Add adjacent bigrams for much sharper Vietnamese entity clustering (e.g. "gia vang", "lai suat", "cao toc")
  for (let i = 0; i < words.length - 1; i++) {
    set.add(`${words[i]}_${words[i + 1]}`);
  }
  return Array.from(set);
}

function computeOverlapScore(tokensA: Set<string>, tokensB: Set<string>): number {
  let sharedUnigrams = 0;
  let sharedBigrams = 0;
  for (const tk of tokensA) {
    if (tokensB.has(tk)) {
      if (tk.includes('_')) sharedBigrams += 1;
      else sharedUnigrams += 1;
    }
  }
  if (sharedBigrams >= 1 && sharedUnigrams >= 2) {
    return sharedBigrams * 2 + sharedUnigrams;
  }
  if (sharedUnigrams >= 3) {
    return sharedUnigrams;
  }
  return 0;
}

/**
 * Automatically clusters live Vietnamese news articles into unfolding Event Timelines
 * (multi-source storylines ordered chronologically so readers can track an event start-to-finish).
 */
export function buildEventClusters(
  articles: NewsArticle[],
  maxClusters = 7,
  locale: UiLocale = 'vi',
): EventCluster[] {
  if (!articles || articles.length === 0) return [];

  const pool = articles.slice(0, 120);
  const tokenSets = pool.map((a) => new Set(extractTokens(`${a.titleVi} ${a.summaryVi.slice(0, 80)}`)));
  const used = new Set<number>();
  const clusters: EventCluster[] = [];

  for (let i = 0; i < pool.length; i++) {
    if (used.has(i)) continue;
    const seed = pool[i];
    const members: NewsArticle[] = [seed];
    const seedTokens = tokenSets[i];

    for (let j = i + 1; j < pool.length; j++) {
      if (used.has(j)) continue;
      if (members.length >= 6) break;
      const score = computeOverlapScore(seedTokens, tokenSets[j]);
      if (score >= 4) {
        members.push(pool[j]);
        used.add(j);
      }
    }

    if (members.length >= 2) {
      used.add(i);
      const chronological = [...members].sort(
        (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
      );
      const sources = Array.from(new Set(chronological.map((m) => m.sourceName)));
      clusters.push({
        id: `evt-${seed.id}`,
        titleVi: chronological[0].titleVi,
        titleEn: chronological[0].titleEn || chronological[0].titleVi,
        category: chronological[0].category,
        sources,
        latestAt: chronological[0].publishedAt,
        articles: chronological,
      });
    }
  }

  // Sort multi-source unfolding storylines highest first
  clusters.sort((a, b) => {
    const scoreA = a.sources.length * 3 + a.articles.length;
    const scoreB = b.sources.length * 3 + b.articles.length;
    if (scoreB !== scoreA) return scoreB - scoreA;
    return new Date(b.latestAt).getTime() - new Date(a.latestAt).getTime();
  });

  // Ensure at least 5 vibrant topical timelines even on quiet news hours by grouping top category beats
  if (clusters.length < 5) {
    const existingIds = new Set(clusters.flatMap((c) => c.articles.map((a) => a.id)));
    const priorityCats: CategoryId[] = ['thoi-su', 'kinh-doanh', 'xe', 'cong-nghe', 'giai-tri', 'the-gioi', 'the-thao'];
    for (const cat of priorityCats) {
      if (clusters.length >= maxClusters) break;
      const catArticles = pool.filter((a) => a.category === cat && !existingIds.has(a.id)).slice(0, 4);
      if (catArticles.length >= 2) {
        const catMeta = CATEGORIES.find((c) => c.id === cat);
        const sources = Array.from(new Set(catArticles.map((m) => m.sourceName)));
        const localizedCat = getLocalizedCategoryLabel(cat, locale);
        const prefixVi =
          locale === 'th'
            ? `เจาะลึก${localizedCat}: `
            : locale === 'id'
              ? `Sorotan ${localizedCat}: `
              : locale === 'en'
                ? `${localizedCat} Briefing: `
                : `Tuyến sự kiện ${catMeta?.labelVi || cat}: `;
        clusters.push({
          id: `cat-timeline-${cat}`,
          titleVi: `${prefixVi}${catArticles[0].titleVi}`,
          titleEn: `${catMeta?.labelEn || cat} Briefing: ${catArticles[0].titleEn || catArticles[0].titleVi}`,
          category: cat,
          sources,
          latestAt: catArticles[0].publishedAt,
          articles: catArticles,
        });
      }
    }
  }

  return clusters.slice(0, maxClusters);
}

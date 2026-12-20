import { CategoryId, NewsArticle } from '../types';

function foldText(s: string): string {
  return (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface ArticleQualityReport {
  score: number; // 0..100
  grade: 'good' | 'fair' | 'warn';
  issues: string[];
  isDuplicate: boolean;
}

export function evaluateArticleQuality(
  article: Pick<
    NewsArticle,
    'id' | 'titleVi' | 'titleEn' | 'summaryVi' | 'contentVi' | 'sourceName' | 'imageUrl' | 'tags'
  >,
  otherArticles: NewsArticle[]
): ArticleQualityReport {
  let score = 0;
  const issues: string[] = [];

  const title = (article.titleVi || '').trim();
  if (title.length >= 35 && title.length <= 120) score += 20;
  else if (title.length >= 18) score += 12;
  else issues.push('Tiêu đề quá ngắn');

  const summary = (article.summaryVi || '').trim();
  if (summary.length >= 80 && summary.length <= 320) score += 15;
  else if (summary.length >= 30) score += 8;
  else issues.push('Sapo ngắn');

  const words = (article.contentVi || '').trim().split(/\s+/).filter(Boolean).length;
  if (words >= 180) score += 25;
  else if (words >= 90) score += 15;
  else issues.push('Nội dung còn mỏng');

  const hasSource =
    (article.sourceName || '').trim().length >= 3 &&
    /nguồn|source|th:|vnexpress|tuổi trẻ|dân trí|thanh niên|vietnamnet|cafef|vtv|vtc/i.test(
      `${article.sourceName} ${article.contentVi}`
    );
  if (hasSource) score += 15;
  else issues.push('Thiếu ghi nguồn');

  if ((article.imageUrl || '').trim().length > 5) score += 10;
  else issues.push('Thiếu ảnh bìa');

  if ((article.titleEn || '').trim().length >= 10) score += 10;
  else issues.push('Thiếu tiêu đề EN');

  if (Array.isArray(article.tags) && article.tags.length >= 2) score += 5;

  // Duplicate headline detection against other CMS articles
  const myTokens = new Set(foldText(title).split(' ').filter((w) => w.length >= 4));
  let isDuplicate = false;
  if (myTokens.size >= 3) {
    for (const other of otherArticles) {
      if (other.id === article.id) continue;
      const otherTokens = foldText(other.titleVi || '').split(' ').filter((w) => w.length >= 4);
      let shared = 0;
      for (const tok of otherTokens) if (myTokens.has(tok)) shared += 1;
      const ratio = shared / Math.max(myTokens.size, otherTokens.length, 1);
      if (shared >= 4 && ratio >= 0.58) {
        isDuplicate = true;
        break;
      }
    }
  }
  if (isDuplicate) {
    score = Math.max(0, score - 25);
    issues.unshift('Nghi trùng bài');
  }

  score = Math.max(0, Math.min(100, score));
  return {
    score,
    grade: score >= 78 && !isDuplicate ? 'good' : score >= 55 ? 'fair' : 'warn',
    issues,
    isDuplicate,
  };
}

export interface SeoChecklistResult {
  score: number;
  checks: { label: string; ok: boolean; hint: string }[];
}

export function evaluateSeoDraft(input: {
  titleVi: string;
  summaryVi: string;
  titleEn: string;
  tags: string;
  imageUrl: string;
}): SeoChecklistResult {
  const tLen = input.titleVi.trim().length;
  const sLen = input.summaryVi.trim().length;
  const hasNum = /\d/.test(input.titleVi);
  const tagList = input.tags
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);

  const checks = [
    {
      label: 'Độ dài tiêu đề (40–95 ký tự)',
      ok: tLen >= 40 && tLen <= 95,
      hint: `${tLen} ký tự`,
    },
    {
      label: 'Mô tả SEO / Sapo (90–220 ký tự)',
      ok: sLen >= 90 && sLen <= 220,
      hint: `${sLen} ký tự`,
    },
    {
      label: 'Có số liệu hoặc từ nhấn trong tiêu đề',
      ok: hasNum || /mới nhất|chính thức|cảnh báo|dự kiến|toàn cảnh|tác động/i.test(input.titleVi),
      hint: hasNum ? 'Có số liệu' : 'Nên thêm số/từ nhấn',
    },
    {
      label: 'Song ngữ tiêu đề tiếng Anh',
      ok: input.titleEn.trim().length >= 12,
      hint: input.titleEn.trim() ? 'Đã có EN' : 'Chưa có EN',
    },
    {
      label: 'Từ khóa (2–5 thẻ) & Ảnh bìa',
      ok: tagList.length >= 2 && input.imageUrl.trim().length > 5,
      hint: `${tagList.length} thẻ`,
    },
  ];

  const passed = checks.filter((c) => c.ok).length;
  return { score: Math.round((passed / checks.length) * 100), checks };
}

export const GOLDEN_HOURS = [
  { hour: 7, minute: 30, label: '07:30' },
  { hour: 11, minute: 30, label: '11:30' },
  { hour: 17, minute: 30, label: '17:30' },
  { hour: 20, minute: 30, label: '20:30' },
] as const;

export function buildGoldenHourDate(slotIndex: number): Date {
  const slot = GOLDEN_HOURS[slotIndex % GOLDEN_HOURS.length];
  const d = new Date();
  d.setHours(slot.hour, slot.minute, 0, 0);
  return d;
}

export function buildEditorialCoverUrl(params: {
  titleVi: string;
  category: CategoryId;
  sourceName: string;
}): string {
  const q = new URLSearchParams({
    title: params.titleVi.trim().slice(0, 96),
    cat: params.category,
    src: params.sourceName.trim().slice(0, 42),
  });
  return `/api/cms/cover.svg?${q.toString()}`.slice(0, 580);
}

export const AUTO_APPROVE_MS = 3 * 60 * 60 * 1000; // 3 hours

export function formatPendingCountdown(createdOrPublishedIso: string): {
  isDue: boolean;
  label: string;
} {
  const ts = new Date(createdOrPublishedIso).getTime();
  if (!ts || Number.isNaN(ts)) return { isDue: false, label: '' };
  const remaining = AUTO_APPROVE_MS - (Date.now() - ts);
  if (remaining <= 0) return { isDue: true, label: 'Đến hạn tự duyệt' };
  const mins = Math.ceil(remaining / 60000);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return {
    isDue: false,
    label: h > 0 ? `Tự duyệt sau ${h}g${m > 0 ? ` ${m}p` : ''}` : `Tự duyệt sau ${m}p`,
  };
}

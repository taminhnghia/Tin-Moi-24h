import { NewsArticle } from '../types';
import { MyFeedPreferences } from './readerPreferences';

const DIGEST_SETTINGS_KEY = 'tm24_daily_digest_settings_v1';

export interface DailyDigestSettings {
  enabled: boolean;
  morningEnabled: boolean;
  morningTime: string; // "HH:MM"
  eveningEnabled: boolean;
  eveningTime: string; // "HH:MM"
  lastMorningSentDate: string; // YYYY-MM-DD
  lastEveningSentDate: string; // YYYY-MM-DD
}

export const DEFAULT_DIGEST_SETTINGS: DailyDigestSettings = {
  enabled: false,
  morningEnabled: true,
  morningTime: '07:00',
  eveningEnabled: true,
  eveningTime: '21:00',
  lastMorningSentDate: '',
  lastEveningSentDate: '',
};

export function loadDigestSettings(): DailyDigestSettings {
  try {
    const raw = localStorage.getItem(DIGEST_SETTINGS_KEY);
    if (!raw) return DEFAULT_DIGEST_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<DailyDigestSettings>;
    return { ...DEFAULT_DIGEST_SETTINGS, ...parsed };
  } catch {
    return DEFAULT_DIGEST_SETTINGS;
  }
}

export function saveDigestSettings(next: DailyDigestSettings): DailyDigestSettings {
  try {
    localStorage.setItem(DIGEST_SETTINGS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function getLocalDateKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Checks whether a scheduled morning or evening digest window has arrived today
 * and hasn't already been dispatched.
 */
export function checkDueDigestWindow(
  settings: DailyDigestSettings,
  now: Date = new Date()
): 'morning' | 'evening' | null {
  if (!settings.enabled) return null;
  const dateKey = getLocalDateKey(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const parseMin = (hhmm: string) => {
    const [h, m] = hhmm.split(':').map((n) => parseInt(n, 10));
    return (Number.isFinite(h) ? h : 7) * 60 + (Number.isFinite(m) ? m : 0);
  };

  if (settings.morningEnabled && settings.lastMorningSentDate !== dateKey) {
    const target = parseMin(settings.morningTime);
    if (nowMinutes >= target && nowMinutes <= target + 90) {
      return 'morning';
    }
  }

  if (settings.eveningEnabled && settings.lastEveningSentDate !== dateKey) {
    const target = parseMin(settings.eveningTime);
    if (nowMinutes >= target && nowMinutes <= target + 90) {
      return 'evening';
    }
  }

  return null;
}

/**
 * Selects the top 5 personalized stories for the Morning/Evening Daily Digest
 * favoring the user's followed categories, sources, keywords, and breaking news.
 */
export function pickPersonalizedDigestStories(
  articles: NewsArticle[],
  prefs: MyFeedPreferences,
  count = 5
): NewsArticle[] {
  const scored = articles.map((art) => {
    let score = 0;
    if (prefs.categories.includes(art.category)) score += 30;
    if (prefs.sources.includes(art.sourceName)) score += 20;
    const hay = `${art.titleVi} ${art.summaryVi} ${art.tags.join(' ')}`.toLowerCase();
    for (const kw of prefs.keywords) {
      if (kw.trim() && hay.includes(kw.toLowerCase())) score += 25;
    }
    if (art.isBreaking) score += 18;
    if (art.isFeatured) score += 10;
    if (art.imageUrl) score += 6;
    const ageHours = (Date.now() - new Date(art.publishedAt).getTime()) / (1000 * 60 * 60);
    if (ageHours <= 6) score += 16;
    else if (ageHours <= 12) score += 10;
    else if (ageHours <= 24) score += 4;
    return { art, score };
  });

  scored.sort((a, b) => b.score - a.score);

  // Diversify so a single outlet doesn't monopolize all 5 digest slots
  const picked: NewsArticle[] = [];
  const sourceUse = new Map<string, number>();
  for (const { art } of scored) {
    const used = sourceUse.get(art.sourceName) || 0;
    if (used >= 2 && picked.length < count) continue;
    picked.push(art);
    sourceUse.set(art.sourceName, used + 1);
    if (picked.length >= count) break;
  }

  if (picked.length < count) {
    for (const { art } of scored) {
      if (picked.some((p) => p.id === art.id)) continue;
      picked.push(art);
      if (picked.length >= count) break;
    }
  }

  return picked;
}

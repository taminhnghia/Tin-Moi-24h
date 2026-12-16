import { CategoryId } from '../types';

const MY_FEED_KEY = 'tm24_my_feed_v1';
const STREAK_KEY = 'tm24_reading_streak_v1';
const COLLECTIONS_KEY = 'tm24_saved_collections_v1';

export interface MyFeedPreferences {
  categories: CategoryId[];
  sources: string[];
  keywords: string[];
}

export interface ReadingStreakState {
  currentStreak: number;
  longestStreak: number;
  lastReadDate: string; // YYYY-MM-DD in local time
  todayDate: string;
  todayArticleIds: string[];
  dailyGoal: number;
}

export interface SavedFolder {
  id: string;
  nameVi: string;
  nameEn: string;
}

export interface SavedCollectionsState {
  folders: SavedFolder[];
  articleFolderMap: Record<string, string>; // articleId -> folderId
}

export const DEFAULT_MY_FEED: MyFeedPreferences = {
  categories: ['thoi-su', 'kinh-doanh', 'cong-nghe'],
  sources: [],
  keywords: [],
};

export const DEFAULT_SAVED_FOLDERS: SavedFolder[] = [
  { id: 'read-later', nameVi: 'Đọc sau', nameEn: 'Read Later' },
  { id: 'business', nameVi: 'Kinh doanh', nameEn: 'Business' },
  { id: 'english', nameVi: 'Học tiếng Anh', nameEn: 'English Study' },
  { id: 'health', nameVi: 'Sức khỏe', nameEn: 'Health & Life' },
];

function getTodayKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getYesterdayKey(date: Date = new Date()): string {
  const prev = new Date(date.getTime() - 24 * 60 * 60 * 1000);
  return getTodayKey(prev);
}

export function loadMyFeedPreferences(): MyFeedPreferences {
  try {
    const raw = localStorage.getItem(MY_FEED_KEY);
    if (!raw) return DEFAULT_MY_FEED;
    const parsed = JSON.parse(raw) as Partial<MyFeedPreferences>;
    return {
      categories: Array.isArray(parsed.categories) ? (parsed.categories as CategoryId[]) : DEFAULT_MY_FEED.categories,
      sources: Array.isArray(parsed.sources) ? parsed.sources.map(String) : [],
      keywords: Array.isArray(parsed.keywords) ? parsed.keywords.map(String) : [],
    };
  } catch {
    return DEFAULT_MY_FEED;
  }
}

export function saveMyFeedPreferences(prefs: MyFeedPreferences): void {
  try {
    localStorage.setItem(MY_FEED_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore quota errors
  }
}

export function loadReadingStreak(): ReadingStreakState {
  const today = getTodayKey();
  const yesterday = getYesterdayKey();
  const fallback: ReadingStreakState = {
    currentStreak: 0,
    longestStreak: 0,
    lastReadDate: '',
    todayDate: today,
    todayArticleIds: [],
    dailyGoal: 5,
  };
  try {
    const raw = localStorage.getItem(STREAK_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<ReadingStreakState>;
    const lastRead = String(parsed.lastReadDate || '');
    const isAlive = lastRead === today || lastRead === yesterday;
    return {
      currentStreak: isAlive ? Number(parsed.currentStreak) || 0 : 0,
      longestStreak: Number(parsed.longestStreak) || 0,
      lastReadDate: lastRead,
      todayDate: today,
      todayArticleIds: parsed.todayDate === today && Array.isArray(parsed.todayArticleIds) ? parsed.todayArticleIds : [],
      dailyGoal: Number(parsed.dailyGoal) || 5,
    };
  } catch {
    return fallback;
  }
}

export function recordArticleReadForStreak(articleId: string): ReadingStreakState {
  const current = loadReadingStreak();
  const today = getTodayKey();
  const yesterday = getYesterdayKey();

  const alreadyCountedToday = current.todayArticleIds.includes(articleId);
  const nextTodayIds = alreadyCountedToday
    ? current.todayArticleIds
    : [...current.todayArticleIds, articleId].slice(-50);

  let nextStreak = current.currentStreak;
  if (current.lastReadDate !== today) {
    nextStreak = current.lastReadDate === yesterday ? current.currentStreak + 1 : 1;
  } else if (nextStreak === 0) {
    nextStreak = 1;
  }

  const nextState: ReadingStreakState = {
    currentStreak: nextStreak,
    longestStreak: Math.max(current.longestStreak, nextStreak),
    lastReadDate: today,
    todayDate: today,
    todayArticleIds: nextTodayIds,
    dailyGoal: current.dailyGoal || 5,
  };

  try {
    localStorage.setItem(STREAK_KEY, JSON.stringify(nextState));
  } catch {
    // Ignore storage errors
  }
  return nextState;
}

export function loadSavedCollections(): SavedCollectionsState {
  try {
    const raw = localStorage.getItem(COLLECTIONS_KEY);
    if (!raw) {
      return { folders: DEFAULT_SAVED_FOLDERS, articleFolderMap: {} };
    }
    const parsed = JSON.parse(raw) as Partial<SavedCollectionsState>;
    const folders =
      Array.isArray(parsed.folders) && parsed.folders.length > 0 ? parsed.folders : DEFAULT_SAVED_FOLDERS;
    const articleFolderMap =
      parsed.articleFolderMap && typeof parsed.articleFolderMap === 'object' ? parsed.articleFolderMap : {};
    return { folders, articleFolderMap };
  } catch {
    return { folders: DEFAULT_SAVED_FOLDERS, articleFolderMap: {} };
  }
}

export function saveSavedCollections(state: SavedCollectionsState): void {
  try {
    localStorage.setItem(COLLECTIONS_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

export interface NotebookNote {
  id: string;
  title: string;
  content: string;
  createdAt: string;
}

export interface TodoItem {
  id: string;
  text: string;
  done: boolean;
}

export interface GoalItem {
  id: string;
  title: string;
  progress: number; // 0..100
}

export interface ExpenseEntry {
  id: string;
  label: string;
  amount: number;
  category: string;
  date: string;
}

export interface MindMapNode {
  id: string;
  label: string;
  children: string[];
}

export interface VistaXpState {
  xp: number;
  completedLessons: string[];
  gameStats: Record<string, { plays: number; bestScore: number }>;
  dailyCompleted: Record<string, string[]>; // dateKey -> challenge ids
  notebook: NotebookNote[];
  todos: TodoItem[];
  goals: GoalItem[];
  expenses: ExpenseEntry[];
  mindMap: MindMapNode[];
  updatedAt: string;
}

const STORAGE_KEY_PREFIX = 'vista24_superapp_xp_v2:';

export function resolveXpStorageScope(userId?: string | null): string {
  const clean = String(userId || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return clean ? `uid_${clean}` : 'guest';
}

export function getXpStorageKey(scope?: string | null): string {
  return `${STORAGE_KEY_PREFIX}${resolveXpStorageScope(scope)}`;
}

const DEFAULT_STATE: VistaXpState = {
  xp: 0,
  completedLessons: [],
  gameStats: {},
  dailyCompleted: {},
  notebook: [],
  todos: [],
  goals: [],
  expenses: [],
  mindMap: [
    { id: 'root', label: 'Mục tiêu học tập tuần này', children: ['Đọc 1 bản tin nguồn thật', 'Học 1 bài VISTA Learn', 'Ôn 5 thẻ Flashcards'] },
  ],
  updatedAt: new Date(0).toISOString(),
};

export function createEmptyVistaXpState(): VistaXpState {
  return {
    ...DEFAULT_STATE,
    completedLessons: [],
    gameStats: {},
    dailyCompleted: {},
    notebook: [],
    todos: [],
    goals: [],
    expenses: [],
    mindMap: DEFAULT_STATE.mindMap.map((n) => ({ ...n, children: [...n.children] })),
  };
}

export function loadVistaXp(scope?: string | null): VistaXpState {
  try {
    const raw = localStorage.getItem(getXpStorageKey(scope));
    if (!raw) return createEmptyVistaXpState();
    const parsed = JSON.parse(raw) as Partial<VistaXpState>;
    return {
      xp: Number.isFinite(parsed.xp) ? Math.max(0, Number(parsed.xp)) : 0,
      completedLessons: Array.isArray(parsed.completedLessons) ? parsed.completedLessons : [],
      gameStats: parsed.gameStats && typeof parsed.gameStats === 'object' ? parsed.gameStats : {},
      dailyCompleted: parsed.dailyCompleted && typeof parsed.dailyCompleted === 'object' ? parsed.dailyCompleted : {},
      notebook: Array.isArray(parsed.notebook) ? parsed.notebook : [],
      todos: Array.isArray(parsed.todos) ? parsed.todos : [],
      goals: Array.isArray(parsed.goals) ? parsed.goals : [],
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
      mindMap: Array.isArray(parsed.mindMap) && parsed.mindMap.length > 0 ? parsed.mindMap : DEFAULT_STATE.mindMap,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : DEFAULT_STATE.updatedAt,
    };
  } catch {
    return createEmptyVistaXpState();
  }
}

export function saveVistaXp(next: VistaXpState, scope?: string | null): VistaXpState {
  const stamped: VistaXpState = { ...next, updatedAt: new Date().toISOString() };
  try {
    localStorage.setItem(getXpStorageKey(scope), JSON.stringify(stamped));
  } catch {
    // ignore storage quota errors
  }
  return stamped;
}

export function getXpLevel(xp: number): { level: number; current: number; needed: number; titleVi: string } {
  const level = Math.floor(xp / 100) + 1;
  const current = xp % 100;
  const titles = [
    'Độc giả mới',
    'Người khám phá',
    'Nhà phân tích trẻ',
    'Học giả thông tin',
    'Công dân toàn cầu',
    'Biên tập viên tri thức',
  ];
  return {
    level,
    current,
    needed: 100,
    titleVi: titles[Math.min(titles.length - 1, level - 1)],
  };
}

export interface XpBadge {
  id: string;
  labelVi: string;
  descVi: string;
  unlocked: boolean;
}

export function computeBadges(state: VistaXpState): XpBadge[] {
  const totalGames = Object.values(state.gameStats).reduce((s, g) => s + (g.plays || 0), 0);
  const distinctGames = Object.keys(state.gameStats).length;
  return [
    { id: 'first_lesson', labelVi: 'Bước đầu tri thức', descVi: 'Hoàn thành 1 bài học VISTA Learn.', unlocked: state.completedLessons.length >= 1 },
    { id: 'scholar_5', labelVi: 'Học viên bền bỉ', descVi: 'Hoàn thành 5 bài học ngắn.', unlocked: state.completedLessons.length >= 5 },
    { id: 'first_play', labelVi: 'Khởi động trí tuệ', descVi: 'Chơi 1 trò chơi trong VISTA Play.', unlocked: totalGames >= 1 },
    { id: 'explorer_5', labelVi: 'Đa tài 5 môn', descVi: 'Thử sức ít nhất 5 trò chơi khác nhau.', unlocked: distinctGames >= 5 },
    { id: 'notekeeper', labelVi: 'Người giữ tri thức', descVi: 'Lưu ít nhất 1 ghi chú trong Sổ tay.', unlocked: state.notebook.length >= 1 },
    { id: 'xp_200', labelVi: 'Cột mốc 200 XP', descVi: 'Đạt 200 điểm kinh nghiệm học tập.', unlocked: state.xp >= 200 },
  ];
}

export function awardGameXp(
  state: VistaXpState,
  gameId: string,
  score: number,
  xpReward: number,
  scope?: string | null,
): VistaXpState {
  const prev = state.gameStats[gameId] || { plays: 0, bestScore: 0 };
  const today = new Date().toISOString().slice(0, 10);
  const todayList = new Set(state.dailyCompleted[today] || []);
  todayList.add(`play:${gameId}`);
  return saveVistaXp(
    {
      ...state,
      xp: state.xp + Math.max(0, xpReward),
      gameStats: {
        ...state.gameStats,
        [gameId]: { plays: prev.plays + 1, bestScore: Math.max(prev.bestScore, score) },
      },
      dailyCompleted: {
        ...state.dailyCompleted,
        [today]: Array.from(todayList),
      },
    },
    scope,
  );
}

export function awardLessonXp(
  state: VistaXpState,
  lessonId: string,
  xpReward = 20,
  scope?: string | null,
): VistaXpState {
  if (state.completedLessons.includes(lessonId)) return state;
  const today = new Date().toISOString().slice(0, 10);
  const todayList = new Set(state.dailyCompleted[today] || []);
  todayList.add(`learn:${lessonId}`);
  return saveVistaXp(
    {
      ...state,
      xp: state.xp + xpReward,
      completedLessons: [...state.completedLessons, lessonId],
      dailyCompleted: {
        ...state.dailyCompleted,
        [today]: Array.from(todayList),
      },
    },
    scope,
  );
}

/**
 * VISTA24 V3.0 — Unified Platform Registry
 * Defines:
 *  - 9 Unified Modules (Discover, Intelligence, Markets, Monitor, Media, Learning, Lifestyle, Workspace, AI Assistant)
 *  - Provenance indicators (source, ai_summary, editorial, demo)
 *  - Commercial entitlements metadata (billing disabled until configured)
 *  - Guest-first localStorage persistence helpers (backward compatible with tm24_* keys)
 *  - Client-side audit log & privacy data export/clear utilities
 */

export type VistaModuleId =
  | 'discover'
  | 'intelligence'
  | 'markets'
  | 'monitor'
  | 'media'
  | 'learning'
  | 'lifestyle'
  | 'workspace'
  | 'assistant';

export interface VistaModuleDefinition {
  id: VistaModuleId;
  labelVi: string;
  labelEn: string;
  summaryVi: string;
  summaryEn: string;
  routePath: string;
  features: { vi: string; en: string }[];
  actionKey:
    | 'home'
    | 'executive'
    | 'radar'
    | 'watchlist'
    | 'podcast'
    | 'flashcards'
    | 'lifestyle'
    | 'workspace'
    | 'assistant';
}

export const VISTA_MODULES: VistaModuleDefinition[] = [
  {
    id: 'discover',
    labelVi: 'Discover',
    labelEn: 'Discover',
    summaryVi: 'Dòng tin thời gian thực, chuyên mục & cá nhân hóa',
    summaryEn: 'Real-time feed, sections & personalized discovery',
    routePath: '/',
    actionKey: 'home',
    features: [
      { vi: 'Tin nóng 24h đa nguồn', en: 'Multi-source breaking feed' },
      { vi: 'Theo dõi & Feed của tôi', en: 'My Feed & custom topics' },
      { vi: 'Đọc nhanh & lọc trùng', en: 'Fast scan & deduplication' },
    ],
  },
  {
    id: 'intelligence',
    labelVi: 'Intelligence',
    labelEn: 'Intelligence',
    summaryVi: 'Điểm tin 60s, so sánh đa nguồn & giải thích AI',
    summaryEn: '60s briefing, multi-source compare & AI explainers',
    routePath: '/intelligence',
    actionKey: 'executive',
    features: [
      { vi: 'Bản tin điều hành 60s', en: 'Executive 60s briefing' },
      { vi: 'So sánh nhiều nguồn', en: 'Multi-source comparison' },
      { vi: 'Chuỗi diễn biến & thực thể', en: 'Timeline & entity signals' },
    ],
  },
  {
    id: 'markets',
    labelVi: 'Markets',
    labelEn: 'Markets',
    summaryVi: 'Business Radar: thị trường, hàng hóa, chính sách & rủi ro',
    summaryEn: 'Business Radar: markets, commodities, policy & risk',
    routePath: '/radar',
    actionKey: 'radar',
    features: [
      { vi: 'Chỉ số VN-Index, FX & vàng (ghi rõ độ trễ)', en: 'VN-Index, FX & gold (delay labeled)' },
      { vi: 'Theo dõi ngành & doanh nghiệp', en: 'Industry & company watch' },
      { vi: 'Cảnh báo rủi ro & cơ hội', en: 'Risk & opportunity alerts' },
    ],
  },
  {
    id: 'monitor',
    labelVi: 'Monitor',
    labelEn: 'Monitor',
    summaryVi: 'Theo dõi từ khóa, câu chuyện & cảnh báo chủ đề',
    summaryEn: 'Keyword watchlist, story tracking & alerts',
    routePath: '/monitor',
    actionKey: 'watchlist',
    features: [
      { vi: 'Từ khóa theo dõi riêng', en: 'Personal keyword watchlist' },
      { vi: 'Điểm tin sáng/tối', en: 'Daily digest schedule' },
      { vi: 'Kiểm soát thông báo minh bạch', en: 'Transparent alert controls' },
    ],
  },
  {
    id: 'media',
    labelVi: 'Media',
    labelEn: 'Media',
    summaryVi: 'Podcast 2 MC, nghe báo nhanh & News Reels',
    summaryEn: '2-Host podcast, audio reader & News Reels',
    routePath: '/media',
    actionKey: 'podcast',
    features: [
      { vi: 'Podcast điểm tin 2 MC', en: '2-Host briefing podcast' },
      { vi: 'Hàng đợi nghe báo audio', en: 'Audio playback queue' },
      { vi: 'Tin lướt nhanh Reels', en: 'News Reels cards' },
    ],
  },
  {
    id: 'learning',
    labelVi: 'Learning',
    labelEn: 'Learning',
    summaryVi: 'Song ngữ VI/EN, Flashcards từ vựng & chuỗi đọc',
    summaryEn: 'Bilingual VI/EN, vocabulary flashcards & streak',
    routePath: '/learning',
    actionKey: 'flashcards',
    features: [
      { vi: 'Dịch song ngữ VI/EN', en: 'VI/EN parallel reading' },
      { vi: 'Bộ thẻ Flashcards', en: 'Vocabulary flashcards' },
      { vi: 'Chuỗi ngày đọc & thống kê', en: 'Reading streak & wrapped' },
    ],
  },
  {
    id: 'lifestyle',
    labelVi: 'Lifestyle',
    labelEn: 'Lifestyle',
    summaryVi: 'Cẩm nang, mẹo vặt, thư giãn, cười & đố vui',
    summaryEn: 'Guides, tips, relaxation, humor & quizzes',
    routePath: '/lifestyle',
    actionKey: 'lifestyle',
    features: [
      { vi: 'Cẩm nang & mẹo hữu ích', en: 'Practical tips & guides' },
      { vi: 'Góc thư giãn & truyện cười', en: 'Relax & humor corner' },
      { vi: 'Đố vui kiến thức nhanh', en: 'Quick knowledge quiz' },
    ],
  },
  {
    id: 'workspace',
    labelVi: 'Workspace',
    labelEn: 'Workspace',
    summaryVi: 'Thư mục nghiên cứu, nguồn đã lưu, ghi chú & xuất báo cáo',
    summaryEn: 'Research folders, saved sources, notes & report export',
    routePath: '/workspace',
    actionKey: 'workspace',
    features: [
      { vi: 'Thư mục chủ đề nghiên cứu', en: 'Research topic folders' },
      { vi: 'Ghi chú & trích dẫn nguồn', en: 'Notes & source citations' },
      { vi: 'Xuất báo cáo Markdown/JSON', en: 'Markdown/JSON report export' },
    ],
  },
  {
    id: 'assistant',
    labelVi: 'VISTA Ask',
    labelEn: 'VISTA Ask',
    summaryVi: 'Hỏi đáp bám sát nguồn, giải thích & tác động doanh nghiệp',
    summaryEn: 'Source-grounded Q&A, explainers & business impact',
    routePath: '/assistant',
    actionKey: 'assistant',
    features: [
      { vi: 'Hỏi đáp dựa trên nguồn thật', en: 'Source-grounded answers' },
      { vi: 'Chỉ báo độ tin cậy & giới hạn', en: 'Evidence & uncertainty labels' },
      { vi: 'Phòng vệ chèn lệnh độc hại', en: 'Prompt boundary protection' },
    ],
  },
];

export type DataProvenance = 'source' | 'ai_summary' | 'editorial' | 'demo';

export const PROVENANCE_LABELS: Record<DataProvenance, { vi: string; en: string; tone: string }> = {
  source: {
    vi: 'Nguồn báo gốc',
    en: 'Original Source',
    tone: 'text-[#047857] border-[#047857]/30 bg-[#047857]/8',
  },
  ai_summary: {
    vi: 'Tóm tắt / Phân tích AI',
    en: 'AI Summary / Analysis',
    tone: 'text-[#1D4ED8] border-[#1D4ED8]/30 bg-[#1D4ED8]/8',
  },
  editorial: {
    vi: 'Biên tập nội bộ',
    en: 'Editorial Note',
    tone: 'text-[#B91C1C] border-[#B91C1C]/30 bg-[#B91C1C]/8',
  },
  demo: {
    vi: 'Dữ liệu minh họa',
    en: 'Demo Data',
    tone: 'text-[#B45309] border-[#B45309]/30 bg-[#B45309]/8',
  },
};

/* -------------------------------------------------------------------------- */
/* Research Workspace Local Storage Store (guest-first, zero friction)        */
/* -------------------------------------------------------------------------- */

export const WORKSPACE_STORAGE_KEY = 'tm24_vista_workspace_v1';
export const AUDIT_LOG_STORAGE_KEY = 'tm24_audit_log_v1';

export interface ResearchFolder {
  id: string;
  name: string;
  description: string;
  createdAt: string;
}

export interface ResearchNote {
  id: string;
  folderId: string;
  title: string;
  body: string;
  sourceName?: string;
  sourceUrl?: string;
  provenance: DataProvenance;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceState {
  folders: ResearchFolder[];
  notes: ResearchNote[];
  watchCompanies: string[];
  watchIndustries: string[];
}

const DEFAULT_WORKSPACE: WorkspaceState = {
  folders: [
    {
      id: 'default-macro',
      name: 'Kinh tế & Chính sách',
      description: 'Tổng hợp tín hiệu vĩ mô, lãi suất, tỷ giá và chính sách mới.',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'default-tech',
      name: 'Công nghệ & AI',
      description: 'Theo dõi xu hướng AI, bán dẫn, chuyển đổi số và an toàn thông tin.',
      createdAt: new Date().toISOString(),
    },
  ],
  notes: [],
  watchCompanies: ['Vingroup', 'FPT', 'Vietcombank', 'Hòa Phát'],
  watchIndustries: ['Ngân hàng', 'Bán lẻ', 'Bất động sản', 'Công nghệ'],
};

export function loadWorkspaceState(): WorkspaceState {
  if (typeof window === 'undefined') return DEFAULT_WORKSPACE;
  try {
    const raw = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (!raw) return DEFAULT_WORKSPACE;
    const parsed = JSON.parse(raw) as Partial<WorkspaceState>;
    return {
      folders: Array.isArray(parsed.folders) && parsed.folders.length > 0 ? parsed.folders : DEFAULT_WORKSPACE.folders,
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
      watchCompanies: Array.isArray(parsed.watchCompanies) ? parsed.watchCompanies : DEFAULT_WORKSPACE.watchCompanies,
      watchIndustries: Array.isArray(parsed.watchIndustries) ? parsed.watchIndustries : DEFAULT_WORKSPACE.watchIndustries,
    };
  } catch {
    return DEFAULT_WORKSPACE;
  }
}

export function saveWorkspaceState(state: WorkspaceState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function addNoteToWorkspace(note: Omit<ResearchNote, 'id' | 'createdAt' | 'updatedAt'>): WorkspaceState {
  const current = loadWorkspaceState();
  const now = new Date().toISOString();
  const targetFolderId = current.folders.some((f) => f.id === note.folderId)
    ? note.folderId
    : current.folders[0]?.id || 'default-macro';
  const entry: ResearchNote = {
    ...note,
    folderId: targetFolderId,
    id: `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: now,
    updatedAt: now,
  };
  const next: WorkspaceState = { ...current, notes: [entry, ...current.notes].slice(0, 200) };
  saveWorkspaceState(next);
  return next;
}

/* -------------------------------------------------------------------------- */
/* Control Center Audit Log (local session history)                           */
/* -------------------------------------------------------------------------- */

export interface AuditLogEntry {
  id: string;
  action: string;
  actor: string;
  detail: string;
  timestamp: string;
}

export function loadAuditLogs(): AuditLogEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(AUDIT_LOG_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 120) : [];
  } catch {
    return [];
  }
}

export function appendAuditLog(action: string, actor: string, detail: string): AuditLogEntry[] {
  const existing = loadAuditLogs();
  const next: AuditLogEntry[] = [
    {
      id: `log-${Date.now().toString(36)}`,
      action: String(action || '').slice(0, 80),
      actor: String(actor || 'system').slice(0, 80),
      detail: String(detail || '').slice(0, 240),
      timestamp: new Date().toISOString(),
    },
    ...existing,
  ].slice(0, 120);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(AUDIT_LOG_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}

/* -------------------------------------------------------------------------- */
/* Privacy Controls: Export & Clear Local Personal Data (tm24_* compatible)   */
/* -------------------------------------------------------------------------- */

export function exportLocalUserDataJson(): string {
  if (typeof window === 'undefined') return '{}';
  const payload: Record<string, unknown> = {
    exportedAt: new Date().toISOString(),
    brand: 'VISTA24',
    storageNamespace: 'tm24_* (backward-compatible legacy keys preserved)',
    data: {},
  };
  const dataBag: Record<string, unknown> = {};
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith('tm24_')) {
        const raw = window.localStorage.getItem(k);
        try {
          dataBag[k] = raw ? JSON.parse(raw) : raw;
        } catch {
          dataBag[k] = raw;
        }
      }
    }
  } catch {
    // ignore
  }
  payload.data = dataBag;
  return JSON.stringify(payload, null, 2);
}

export function clearLocalUserData(): number {
  if (typeof window === 'undefined') return 0;
  const keysToRemove: string[] = [];
  for (let i = 0; i < window.localStorage.length; i++) {
    const k = window.localStorage.key(i);
    if (k && k.startsWith('tm24_') && k !== 'tm24_theme' && k !== 'tm24_lang') {
      keysToRemove.push(k);
    }
  }
  keysToRemove.forEach((k) => window.localStorage.removeItem(k));
  return keysToRemove.length;
}

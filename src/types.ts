export type Lang = 'vi' | 'en';
export type ThemePreference = 'auto' | 'light' | 'dark';

export type CategoryId =
  | 'thoi-su'
  | 'the-gioi'
  | 'kinh-doanh'
  | 'bat-dong-san'
  | 'cong-nghe'
  | 'xe'
  | 'the-thao'
  | 'giai-tri'
  | 'phap-luat'
  | 'giao-duc'
  | 'suc-khoe'
  | 'du-lich';

export type UserRole =
  | 'super_admin'
  | 'administrator'
  | 'editor'
  | 'author'
  | 'contributor'
  | 'subscriber';

export type ArticleStatus = 'draft' | 'pending' | 'published' | 'archived';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  role: UserRole;
  preferredLang: Lang;
  pushEnabled: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NewsArticle {
  id: string;
  titleVi: string;
  titleEn: string;
  summaryVi: string;
  summaryEn: string;
  contentVi: string;
  contentEn: string;
  category: CategoryId;
  sourceName: string;
  sourceUrl: string;
  imageUrl: string;
  tags: string[];
  status: ArticleStatus;
  isBreaking: boolean;
  isFeatured: boolean;
  aiClassified: boolean;
  authorId: string;
  authorName: string;
  viewsCount: number;
  publishedAt: string;
  origin: 'cms' | 'rss';
}

export interface ArticleComment {
  id: string;
  articleId: string;
  authorId: string;
  authorName: string;
  authorPhoto: string;
  content: string;
  status: 'approved' | 'hidden';
  createdAt: string;
}

export interface ReadingHistoryRecord {
  articleId: string;
  titleVi: string;
  titleEn: string;
  category: CategoryId;
  sourceName: string;
  imageUrl: string;
  isBookmarked: boolean;
  savedOffline: boolean;
  readAt: string;
}

export interface NewsSourceConfig {
  id: string;
  name: string;
  domain: string;
  rssUrl: string;
  defaultCategory: CategoryId;
  enabled: boolean;
  autoSyncMinutes: number;
}

export interface AdSenseSettings {
  enabled: boolean;
  publisherId: string;
  testMode: boolean;
  topBannerSlot: string;
  inFeedSlot: string;
  sidebarSlot: string;
  inArticleSlot: string;
  inFeedFrequency: number;
  updatedBy?: string;
}

export interface AIRecommendation {
  articleId: string;
  reasonVi: string;
  reasonEn: string;
}

export interface AIDigest {
  titleEn: string;
  contentEn: string;
  bulletsVi: string[];
  bulletsEn: string[];
}

export const CATEGORIES: {
  id: CategoryId | 'all';
  labelVi: string;
  labelEn: string;
  accent: string;
}[] = [
  { id: 'all', labelVi: 'Nóng 24h', labelEn: 'Top Stories', accent: 'text-red-700 dark:text-red-400' },
  { id: 'thoi-su', labelVi: 'Thời sự', labelEn: 'Current Affairs', accent: 'text-red-700 dark:text-red-400' },
  { id: 'the-gioi', labelVi: 'Thế giới', labelEn: 'World', accent: 'text-emerald-700 dark:text-emerald-400' },
  { id: 'kinh-doanh', labelVi: 'Kinh doanh', labelEn: 'Business', accent: 'text-amber-700 dark:text-amber-400' },
  { id: 'bat-dong-san', labelVi: 'Bất động sản', labelEn: 'Real Estate', accent: 'text-yellow-700 dark:text-yellow-400' },
  { id: 'cong-nghe', labelVi: 'Công nghệ & AI', labelEn: 'Tech & AI', accent: 'text-blue-700 dark:text-blue-400' },
  { id: 'xe', labelVi: 'Xe & Giao thông', labelEn: 'Auto & Mobility', accent: 'text-slate-700 dark:text-slate-300' },
  { id: 'the-thao', labelVi: 'Thể thao', labelEn: 'Sports', accent: 'text-orange-700 dark:text-orange-400' },
  { id: 'giai-tri', labelVi: 'Giải trí', labelEn: 'Entertainment', accent: 'text-rose-700 dark:text-rose-400' },
  { id: 'phap-luat', labelVi: 'Pháp luật', labelEn: 'Law', accent: 'text-stone-700 dark:text-stone-300' },
  { id: 'giao-duc', labelVi: 'Giáo dục', labelEn: 'Education', accent: 'text-indigo-700 dark:text-indigo-400' },
  { id: 'suc-khoe', labelVi: 'Sức khỏe', labelEn: 'Health', accent: 'text-teal-700 dark:text-teal-400' },
  { id: 'du-lich', labelVi: 'Du lịch & Đời sống', labelEn: 'Travel & Life', accent: 'text-cyan-700 dark:text-cyan-400' },
];

export const ROLE_META: Record<
  UserRole,
  {
    labelVi: string;
    labelEn: string;
    descVi: string;
    descEn: string;
    canAccessCMS: boolean;
    canPublish: boolean;
    canModerateAll: boolean;
    canManageUsersAndAds: boolean;
    isSuperAdmin: boolean;
  }
> = {
  super_admin: {
    labelVi: 'Quản trị cấp cao (Super Admin)',
    labelEn: 'Super Admin',
    descVi: 'Quyền tối cao toàn hệ thống: bổ nhiệm Quản trị viên, quản lý mọi người dùng, AdSense, nguồn RSS & tòa soạn.',
    descEn: 'Highest authority: appoint Administrators, manage all roles, AdSense, RSS feeds, and editorial operations.',
    canAccessCMS: true,
    canPublish: true,
    canModerateAll: true,
    canManageUsersAndAds: true,
    isSuperAdmin: true,
  },
  administrator: {
    labelVi: 'Quản trị viên (Admin)',
    labelEn: 'Administrator',
    descVi: 'Quản trị tòa soạn, phân quyền Biên tập/Tác giả, cấu hình AdSense & nguồn báo RSS.',
    descEn: 'Manage newsroom, assign editorial roles, AdSense monetization, and RSS sources.',
    canAccessCMS: true,
    canPublish: true,
    canModerateAll: true,
    canManageUsersAndAds: true,
    isSuperAdmin: false,
  },
  editor: {
    labelVi: 'Biên tập viên (Editor)',
    labelEn: 'Editor',
    descVi: 'Duyệt, xuất bản, chỉnh sửa mọi bài viết, nguồn RSS và kiểm duyệt bình luận.',
    descEn: 'Publish and edit all articles, manage RSS feeds, and moderate comments.',
    canAccessCMS: true,
    canPublish: true,
    canModerateAll: true,
    canManageUsersAndAds: false,
    isSuperAdmin: false,
  },
  author: {
    labelVi: 'Tác giả (Author)',
    labelEn: 'Author',
    descVi: 'Tự viết, chỉnh sửa và xuất bản các bài viết do mình phụ trách.',
    descEn: 'Write, edit, and publish their own articles.',
    canAccessCMS: true,
    canPublish: true,
    canModerateAll: false,
    canManageUsersAndAds: false,
    isSuperAdmin: false,
  },
  contributor: {
    labelVi: 'Cộng tác viên (Contributor)',
    labelEn: 'Contributor',
    descVi: 'Gửi bản nháp và bài chờ duyệt lên tòa soạn (không tự xuất bản).',
    descEn: 'Draft and submit articles for editorial review without publishing.',
    canAccessCMS: true,
    canPublish: false,
    canModerateAll: false,
    canManageUsersAndAds: false,
    isSuperAdmin: false,
  },
  subscriber: {
    labelVi: 'Độc giả (Subscriber)',
    labelEn: 'Subscriber',
    descVi: 'Đọc tin, bình luận thời gian thực, lưu lịch sử đọc và đọc ngoại tuyến.',
    descEn: 'Read, comment in real time, save reading history, and read offline.',
    canAccessCMS: false,
    canPublish: false,
    canModerateAll: false,
    canManageUsersAndAds: false,
    isSuperAdmin: false,
  },
};

export const DEFAULT_ADSENSE_SETTINGS: AdSenseSettings = {
  enabled: true,
  publisherId: 'ca-pub-0000000000000000',
  testMode: true,
  topBannerSlot: '1049283741',
  inFeedSlot: '2938475610',
  sidebarSlot: '3847561920',
  inArticleSlot: '4756192830',
  inFeedFrequency: 4,
};

export const SUPER_ADMIN_EMAILS = [
  'taminhnghia.com@gmail.com',
  'keita2610.vn@gmail.com',
];

export type RoyaltyTier =
  | 'quick_news'
  | 'feature_analysis'
  | 'bilingual_translation'
  | 'exclusive_report';

export type PayoutStatus = 'pending' | 'approved' | 'paid' | 'rejected';

export interface ContributorBankProfile {
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  momoPhone: string;
  taxCode: string;
  updatedAt?: string;
}

export interface ContributorPayout {
  id: string;
  articleId: string;
  articleTitle: string;
  contributorId: string;
  contributorName: string;
  contributorEmail: string;
  tier: RoyaltyTier;
  wordCount: number;
  baseAmountVnd: number;
  bonusAmountVnd: number;
  totalAmountVnd: number;
  status: PayoutStatus;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  paymentNote: string;
  approvedBy: string;
  paidBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface RoyaltySettings {
  enabled: boolean;
  quickNewsRateVnd: number;
  featureAnalysisRateVnd: number;
  bilingualBonusVnd: number;
  exclusiveReportRateVnd: number;
  minWordsForBonus: number;
  updatedBy?: string;
}

export const DEFAULT_ROYALTY_SETTINGS: RoyaltySettings = {
  enabled: true,
  quickNewsRateVnd: 150000,
  featureAnalysisRateVnd: 450000,
  bilingualBonusVnd: 150000,
  exclusiveReportRateVnd: 800000,
  minWordsForBonus: 600,
};

export const ROYALTY_TIER_META: Record<
  RoyaltyTier,
  { labelVi: string; labelEn: string; descVi: string; descEn: string }
> = {
  quick_news: {
    labelVi: 'Tin nhanh thời sự',
    labelEn: 'Quick News Dispatch',
    descVi: 'Tin cập nhật ngắn gọn 250–500 chữ',
    descEn: 'Concise breaking dispatch (250–500 words)',
  },
  feature_analysis: {
    labelVi: 'Bài phân tích chuyên sâu',
    labelEn: 'In-Depth Analysis',
    descVi: 'Bài biên tập phân tích đa chiều >= 600 chữ',
    descEn: 'Multi-angle editorial feature (>= 600 words)',
  },
  bilingual_translation: {
    labelVi: 'Bài biên dịch song ngữ VI/EN',
    labelEn: 'Bilingual VI/EN Edition',
    descVi: 'Bài viết đầy đủ kèm bản dịch tiếng Anh chuẩn báo chí',
    descEn: 'Full article with editorial-grade English translation',
  },
  exclusive_report: {
    labelVi: 'Phóng sự / Tin độc quyền',
    labelEn: 'Exclusive Reportage',
    descVi: 'Tuyến bài điều tra, phỏng vấn độc quyền tòa soạn',
    descEn: 'Original investigative or exclusive interview piece',
  },
};


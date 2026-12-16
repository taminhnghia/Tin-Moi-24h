export type Lang = 'vi' | 'en';
export type ThemePreference = 'auto' | 'light' | 'dark';

export type CategoryId =
  | 'thoi-su'
  | 'kinh-doanh'
  | 'cong-nghe'
  | 'the-gioi'
  | 'the-thao'
  | 'van-hoa'
  | 'giao-duc';

export type UserRole =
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
  publishedAt: string; // ISO string normalized for UI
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
  { id: 'kinh-doanh', labelVi: 'Kinh doanh', labelEn: 'Business', accent: 'text-amber-700 dark:text-amber-400' },
  { id: 'cong-nghe', labelVi: 'Công nghệ', labelEn: 'Tech & AI', accent: 'text-blue-700 dark:text-blue-400' },
  { id: 'the-gioi', labelVi: 'Thế giới', labelEn: 'World', accent: 'text-emerald-700 dark:text-emerald-400' },
  { id: 'the-thao', labelVi: 'Thể thao', labelEn: 'Sports', accent: 'text-orange-700 dark:text-orange-400' },
  { id: 'van-hoa', labelVi: 'Văn hóa', labelEn: 'Culture', accent: 'text-rose-700 dark:text-rose-400' },
  { id: 'giao-duc', labelVi: 'Giáo dục & Y tế', labelEn: 'Health & Edu', accent: 'text-teal-700 dark:text-teal-400' },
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
  }
> = {
  administrator: {
    labelVi: 'Quản trị viên (Admin)',
    labelEn: 'Administrator',
    descVi: 'Toàn quyền hệ thống, phân quyền người dùng, cấu hình AdSense & nguồn báo.',
    descEn: 'Full control over CMS, user roles, AdSense monetization, and RSS sources.',
    canAccessCMS: true,
    canPublish: true,
    canModerateAll: true,
    canManageUsersAndAds: true,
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

export const BOOTSTRAPPED_ADMIN_EMAIL = 'keita2610.vn@gmail.com';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Banknote,
  BarChart3,
  BookOpenCheck,
  Briefcase,
  CheckCircle2,
  Clock,
  DollarSign,
  Edit3,
  FileText,
  Image as ImageIcon,
  Loader2,
  Mail,
  Plus,
  SearchCheck,
  RefreshCw,
  Rss,
  Save,
  Shield,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  AdSenseSettings,
  ArticleStatus,
  CATEGORIES,
  CategoryId,
  Lang,
  NewsArticle,
  NewsSourceConfig,
  ROLE_META,
  UserProfile,
  UserRole,
} from '../types';
import { t } from '../lib/i18n';
import { AdSenseSlot } from './AdSenseSlot';
import { ContributorRoyaltyPanel } from './ContributorRoyaltyPanel';
import { AutoEditorialPanel } from './AutoEditorialPanel';
import { AutoAiBadgeIcon } from './AutoAiBadgeIcon';
import { VistaControlCenterPanel } from './VistaControlCenterPanel';
import { MonetizationCenter } from './MonetizationCenter';
import { CommercialHubView } from './CommercialHubView';
import { ContentStudioView } from './ContentStudioView';
import { VistaAnalyticsDashboard } from './VistaAnalyticsDashboard';
import { VistaOperationsSuite } from './VistaOperationsSuite';
import { appendAuditLog } from '../lib/vistaPlatform';
import {
  buildEditorialCoverUrl,
  evaluateArticleQuality,
  evaluateSeoDraft,
  formatPendingCountdown,
} from '../lib/editorialQuality';

interface AdminCMSProps {
  lang: Lang;
  user: UserProfile | null;
  onSignIn: () => void;
  cmsArticles: NewsArticle[];
  liveRssArticles: NewsArticle[];
  adSenseConfig: AdSenseSettings;
  onAdSenseSaved: (cfg: AdSenseSettings) => void;
  onRefreshCmsArticles: () => Promise<void>;
  onSyncLiveRss: () => Promise<void>;
  adminAdPreview?: boolean;
  onToggleAdminAdPreview?: (next?: boolean) => void;
  onPreviewPlacementsOnSite?: () => void;
}

type CmsTab =
  | 'posts'
  | 'content_studio'
  | 'auto_editorial'
  | 'royalties'
  | 'sources'
  | 'users'
  | 'newsletter'
  | 'analytics'
  | 'seo'
  | 'adsense'
  | 'commercial'
  | 'operations'
  | 'system';

const ALL_ROLES: UserRole[] = ['super_admin', 'administrator', 'editor', 'author', 'contributor', 'subscriber'];

const DEFAULT_SEED_SOURCES: Omit<NewsSourceConfig, 'id'>[] = [
  {
    name: 'VnExpress',
    domain: 'vnexpress.net',
    rssUrl: 'https://vnexpress.net/rss/tin-moi-nhat.rss',
    defaultCategory: 'thoi-su',
    enabled: true,
    autoSyncMinutes: 10,
  },
  {
    name: 'Tuổi Trẻ',
    domain: 'tuoitre.vn',
    rssUrl: 'https://tuoitre.vn/rss/tin-moi-nhat.rss',
    defaultCategory: 'thoi-su',
    enabled: true,
    autoSyncMinutes: 15,
  },
  {
    name: 'Thanh Niên',
    domain: 'thanhnien.vn',
    rssUrl: 'https://thanhnien.vn/rss/home.rss',
    defaultCategory: 'du-lich',
    enabled: true,
    autoSyncMinutes: 15,
  },
  {
    name: 'Dân Trí',
    domain: 'dantri.com.vn',
    rssUrl: 'https://dantri.com.vn/rss/home.rss',
    defaultCategory: 'giao-duc',
    enabled: true,
    autoSyncMinutes: 15,
  },
  {
    name: 'VietnamNet',
    domain: 'vietnamnet.vn',
    rssUrl: 'https://vietnamnet.vn/rss/the-thao.rss',
    defaultCategory: 'the-thao',
    enabled: true,
    autoSyncMinutes: 15,
  },
  {
    name: 'CafeF',
    domain: 'cafef.vn',
    rssUrl: 'https://cafef.vn/thi-truong-chung-khoan.rss',
    defaultCategory: 'kinh-doanh',
    enabled: true,
    autoSyncMinutes: 10,
  },
  {
    name: 'VnEconomy',
    domain: 'vneconomy.vn',
    rssUrl: 'https://vneconomy.vn/dau-tu.rss',
    defaultCategory: 'kinh-doanh',
    enabled: true,
    autoSyncMinutes: 15,
  },
  {
    name: 'CafeBiz',
    domain: 'cafebiz.vn',
    rssUrl: 'https://cafebiz.vn/rss/home.rss',
    defaultCategory: 'kinh-doanh',
    enabled: true,
    autoSyncMinutes: 15,
  },
  {
    name: 'Vietstock',
    domain: 'vietstock.vn',
    rssUrl: 'https://vietstock.vn/830/chung-khoan/co-phieu.rss',
    defaultCategory: 'kinh-doanh',
    enabled: true,
    autoSyncMinutes: 15,
  },
  {
    name: 'Sức khỏe & Đời sống',
    domain: 'suckhoedoisong.vn',
    rssUrl: 'https://suckhoedoisong.vn/rss/home.rss',
    defaultCategory: 'suc-khoe',
    enabled: true,
    autoSyncMinutes: 15,
  },
];

function makeSafeDocId(prefix: string, raw: string): string {
  const slug = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()
    .slice(0, 48);
  return `${prefix}-${slug || 'doc'}-${Date.now().toString(36)}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export const AdminCMS: React.FC<AdminCMSProps> = ({
  lang,
  user,
  onSignIn,
  cmsArticles,
  liveRssArticles,
  adSenseConfig,
  onAdSenseSaved,
  onRefreshCmsArticles,
  onSyncLiveRss,
  adminAdPreview = false,
  onToggleAdminAdPreview,
  onPreviewPlacementsOnSite,
}) => {
  const [activeTab, setActiveTab] = useState<CmsTab>('posts');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Posts Editor State
  const [editingArticle, setEditingArticle] = useState<NewsArticle | null>(null);
  const [showEditorModal, setShowEditorModal] = useState(false);
  const [postFilter, setPostFilter] = useState<ArticleStatus | 'all'>('all');
  const [savingPost, setSavingPost] = useState(false);
  const [importingRss, setImportingRss] = useState(false);
  const [aiTranslatingDraft, setAiTranslatingDraft] = useState(false);

  const [formTitleVi, setFormTitleVi] = useState('');
  const [formTitleEn, setFormTitleEn] = useState('');
  const [formSummaryVi, setFormSummaryVi] = useState('');
  const [formSummaryEn, setFormSummaryEn] = useState('');
  const [formContentVi, setFormContentVi] = useState('');
  const [formContentEn, setFormContentEn] = useState('');
  const [formCategory, setFormCategory] = useState<CategoryId>('thoi-su');
  const [formSourceName, setFormSourceName] = useState('VISTA24');
  const [formSourceUrl, setFormSourceUrl] = useState('');
  const [formImageUrl, setFormImageUrl] = useState('/src/assets/images/hero_hcmc_skyline_1797437850604.jpg');
  const [formTags, setFormTags] = useState('Việt Nam, Thời sự');
  const [formStatus, setFormStatus] = useState<ArticleStatus>('draft');
  const [formBreaking, setFormBreaking] = useState(false);
  const [formFeatured, setFormFeatured] = useState(false);

  // Auto-approve stays OFF by default until explicit editorial & legal approval
  const [autoApprove3h, setAutoApprove3h] = useState<boolean>(() => {
    try {
      return localStorage.getItem('tm24_auto_approve_3h') === 'true';
    } catch {
      return false;
    }
  });
  const autoApprovedIdsRef = useRef<Set<string>>(new Set());
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [seoSuggestions, setSeoSuggestions] = useState<string[]>([]);
  const [loadingSeoTitles, setLoadingSeoTitles] = useState(false);

  // RSS Sources State
  const [sources, setSources] = useState<NewsSourceConfig[]>([]);
  const [loadingSources, setLoadingSources] = useState(false);
  const [newSourceName, setNewSourceName] = useState('');
  const [newSourceUrl, setNewSourceUrl] = useState('');
  const [newSourceCat, setNewSourceCat] = useState<CategoryId>('thoi-su');

  // Users RBAC State
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);

  // AdSense Form State
  const [adsForm, setAdsForm] = useState<AdSenseSettings>(adSenseConfig);
  const [savingAds, setSavingAds] = useState(false);

  useEffect(() => {
    setAdsForm(adSenseConfig);
  }, [adSenseConfig]);

  const roleMeta = user ? ROLE_META[user.role] : null;

  const notify = (msg: string) => {
    setErrorMessage(null);
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 4000);
  };

  const toggleAutoApprove3h = (enabled: boolean) => {
    setAutoApprove3h(enabled);
    try {
      localStorage.setItem('tm24_auto_approve_3h', enabled ? 'true' : 'false');
    } catch {
      // ignore storage error
    }
    appendAuditLog(
      'AUTO_APPROVE_TOGGLE',
      user?.email || user?.displayName || 'editor',
      `Set 3h auto-approve to ${enabled ? 'ENABLED' : 'DISABLED'}`,
    );
  };

  // Refresh countdown clock every 60s
  useEffect(() => {
    const timer = window.setInterval(() => setNowTick(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  // Auto-approve pending articles older than 3 hours
  useEffect(() => {
    if (!autoApprove3h || !user || !roleMeta?.canModerateAll || cmsArticles.length === 0) return;
    const dueArticles = cmsArticles.filter((art) => {
      if (art.status !== 'pending') return false;
      if (autoApprovedIdsRef.current.has(art.id)) return false;
      return formatPendingCountdown(art.publishedAt).isDue;
    });
    if (dueArticles.length === 0) return;

    let cancelled = false;
    const runAutoApprove = async () => {
      let approved = 0;
      for (const art of dueArticles) {
        if (cancelled) break;
        autoApprovedIdsRef.current.add(art.id);
        try {
          await updateDoc(doc(db, 'articles', art.id), {
            status: 'published',
            updatedAt: serverTimestamp(),
          });
          approved += 1;
        } catch (err) {
          console.warn('Auto-approve skipped:', art.id, err);
        }
      }
      if (approved > 0 && !cancelled) {
        await onRefreshCmsArticles();
        notify(
          lang === 'vi'
            ? `Đã tự động duyệt đăng ${approved} bài chờ quá 3 giờ.`
            : `Auto-approved ${approved} pending article(s) past 3 hours.`
        );
      }
    };
    void runAutoApprove();
    return () => {
      cancelled = true;
    };
  }, [autoApprove3h, cmsArticles, lang, nowTick, onRefreshCmsArticles, roleMeta?.canModerateAll, user]);

  const seoReport = useMemo(
    () =>
      evaluateSeoDraft({
        titleVi: formTitleVi,
        summaryVi: formSummaryVi,
        titleEn: formTitleEn,
        tags: formTags,
        imageUrl: formImageUrl,
      }),
    [formTitleVi, formSummaryVi, formTitleEn, formTags, formImageUrl]
  );

  const handleSuggestSeoTitles = async () => {
    if (!formTitleVi.trim() || loadingSeoTitles) return;
    setLoadingSeoTitles(true);
    setSeoSuggestions([]);
    try {
      const res = await fetch('/api/cms/seo-titles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titleVi: formTitleVi.trim(),
          summaryVi: formSummaryVi.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Không thể gợi ý tiêu đề.');
      if (Array.isArray(data.titles)) {
        setSeoSuggestions(data.titles.map(String));
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Lỗi gợi ý tiêu đề A/B.');
    } finally {
      setLoadingSeoTitles(false);
    }
  };

  const handleGenerateEditorialCover = () => {
    const url = buildEditorialCoverUrl({
      titleVi: formTitleVi.trim() || 'TinMới24 · Bản tin tổng hợp',
      category: formCategory,
      sourceName: formSourceName.trim() || 'TinMới24',
    });
    setFormImageUrl(url);
    notify(
      lang === 'vi'
        ? 'Đã tạo ảnh bìa chuẩn tòa soạn tự động (miễn phí).'
        : 'Generated editorial SVG cover.'
    );
  };

  // Load RSS Sources when tab opens
  useEffect(() => {
    if (!user || !roleMeta?.canModerateAll || activeTab !== 'sources') return;
    let active = true;
    const loadSources = async () => {
      setLoadingSources(true);
      try {
        const snap = await getDocs(query(collection(db, 'sources'), orderBy('name'), limit(30)));
        if (!active) return;
        setSources(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              name: String(data.name || ''),
              domain: String(data.domain || ''),
              rssUrl: String(data.rssUrl || ''),
              defaultCategory: (data.defaultCategory as CategoryId) || 'thoi-su',
              enabled: Boolean(data.enabled),
              autoSyncMinutes: Number(data.autoSyncMinutes) || 15,
            };
          })
        );
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Failed to load sources');
      } finally {
        if (active) setLoadingSources(false);
      }
    };
    loadSources();
    return () => {
      active = false;
    };
  }, [user, roleMeta?.canModerateAll, activeTab]);

  // Load Users when Admin opens Users tab
  useEffect(() => {
    if (!user || !roleMeta?.canManageUsersAndAds || activeTab !== 'users') return;
    let active = true;
    const loadUsers = async () => {
      setLoadingUsers(true);
      try {
        const snap = await getDocs(query(collection(db, 'users'), limit(60)));
        if (!active) return;
        setUsersList(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              uid: d.id,
              email: String(data.email || ''),
              displayName: String(data.displayName || ''),
              photoURL: String(data.photoURL || ''),
              role: (data.role as UserRole) || 'subscriber',
              preferredLang: data.preferredLang === 'en' ? 'en' : 'vi',
              pushEnabled: Boolean(data.pushEnabled),
            };
          })
        );
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Failed to load users');
      } finally {
        if (active) setLoadingUsers(false);
      }
    };
    loadUsers();
    return () => {
      active = false;
    };
  }, [user, roleMeta?.canManageUsersAndAds, activeTab]);

  if (!user) {
    return (
      <section className="max-w-3xl mx-auto px-4 py-16 text-center">
        <Shield className="w-10 h-10 mx-auto text-red-700 dark:text-red-400" />
        <h1 className="mt-4 font-serif text-3xl font-semibold text-stone-950 dark:text-stone-50">
          {t(lang, 'cmsTitle')}
        </h1>
        <p className="mt-2 text-sm text-stone-600 dark:text-stone-300">
          {lang === 'vi'
            ? 'Đăng nhập bằng tài khoản Google để truy cập hệ thống quản trị CMS phân quyền theo chuẩn WordPress.'
            : 'Sign in with Google to access the WordPress-style role-based editorial CMS.'}
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="mt-6 px-6 py-2.5 rounded-lg bg-red-700 text-white text-sm font-semibold hover:bg-red-800 transition-colors"
        >
          {t(lang, 'signIn')}
        </button>
      </section>
    );
  }

  if (!roleMeta?.canAccessCMS) {
    return (
      <section className="max-w-3xl mx-auto px-4 py-16">
        <div className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 rounded-2xl p-8 space-y-4">
          <div className="flex items-center gap-3 text-amber-700 dark:text-amber-400">
            <Shield className="w-6 h-6" />
            <h1 className="font-serif text-2xl font-semibold text-stone-950 dark:text-stone-50">
              {t(lang, 'cmsTitle')}
            </h1>
          </div>
          <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
            {t(lang, 'accessDeniedCms')}
          </p>
          <div className="pt-4 border-t border-stone-200 dark:border-stone-800 text-xs text-stone-500 dark:text-stone-400">
            {user.displayName} · {user.email} · {ROLE_META[user.role].labelVi}
          </div>
        </div>
      </section>
    );
  }

  const openNewPostModal = () => {
    setEditingArticle(null);
    setFormTitleVi('');
    setFormTitleEn('');
    setFormSummaryVi('');
    setFormSummaryEn('');
    setFormContentVi('');
    setFormContentEn('');
    setFormCategory('thoi-su');
    setFormSourceName('TinMới24');
    setFormSourceUrl('');
    setFormImageUrl('/src/assets/images/hero_hcmc_skyline_1797437850604.jpg');
    setFormTags('Việt Nam, Tin mới');
    setFormStatus(roleMeta.canPublish ? 'published' : 'pending');
    setFormBreaking(false);
    setFormFeatured(false);
    setShowEditorModal(true);
  };

  const openEditPostModal = (art: NewsArticle) => {
    setEditingArticle(art);
    setFormTitleVi(art.titleVi);
    setFormTitleEn(art.titleEn);
    setFormSummaryVi(art.summaryVi);
    setFormSummaryEn(art.summaryEn);
    setFormContentVi(art.contentVi);
    setFormContentEn(art.contentEn);
    setFormCategory(art.category);
    setFormSourceName(art.sourceName);
    setFormSourceUrl(art.sourceUrl);
    setFormImageUrl(art.imageUrl);
    setFormTags(art.tags.join(', '));
    setFormStatus(art.status);
    setFormBreaking(art.isBreaking);
    setFormFeatured(art.isFeatured);
    setShowEditorModal(true);
  };

  const handleAiAssistDraft = async () => {
    if (!formTitleVi.trim()) {
      setErrorMessage('Vui lòng nhập tiêu đề tiếng Việt trước khi nhờ AI phân loại và dịch.');
      return;
    }
    setAiTranslatingDraft(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/ai/classify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          articles: [
            {
              id: 'draft-preview',
              titleVi: formTitleVi,
              summaryVi: formSummaryVi || formContentVi.slice(0, 300),
              sourceName: formSourceName,
            },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'AI classification failed');
      const item = data.classified?.[0];
      if (item) {
        setFormCategory(item.category);
        setFormTitleEn(item.titleEn || '');
        setFormSummaryEn(item.summaryEn || '');
        if (Array.isArray(item.tags) && item.tags.length > 0) {
          setFormTags(item.tags.slice(0, 5).join(', '));
        }
        if (roleMeta.canModerateAll && typeof item.isBreaking === 'boolean') {
          setFormBreaking(item.isBreaking);
        }
        notify('AI đã phân loại chuyên mục, gắn thẻ và dịch song ngữ EN thành công.');
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Lỗi AI');
    } finally {
      setAiTranslatingDraft(false);
    }
  };

  const handleSaveArticle = async (targetStatus: ArticleStatus) => {
    if (formTitleVi.trim().length < 3 || formSummaryVi.trim().length < 3 || formContentVi.trim().length < 10) {
      setErrorMessage('Vui lòng nhập đầy đủ tiêu đề (>=3 ký tự), tóm tắt (>=3 ký tự) và nội dung (>=10 ký tự).');
      return;
    }

    // Enforce contributor status guard on client as well as Firestore rules
    const finalStatus: ArticleStatus =
      !roleMeta.canPublish && (targetStatus === 'published' || targetStatus === 'archived')
        ? 'pending'
        : targetStatus;

    const tagsArray = formTags
      .split(',')
      .map((s) => s.trim().slice(0, 40))
      .filter(Boolean)
      .slice(0, 6);

    setSavingPost(true);
    setErrorMessage(null);
    try {
      if (editingArticle) {
        const path = `articles/${editingArticle.id}`;
        const payload: Record<string, unknown> = {
          titleVi: formTitleVi.trim().slice(0, 240),
          titleEn: formTitleEn.trim().slice(0, 240),
          summaryVi: formSummaryVi.trim().slice(0, 1200),
          summaryEn: formSummaryEn.trim().slice(0, 1200),
          contentVi: formContentVi.trim().slice(0, 30000),
          contentEn: formContentEn.trim().slice(0, 30000),
          category: formCategory,
          sourceName: formSourceName.trim().slice(0, 80) || 'TinMới24',
          sourceUrl: formSourceUrl.trim().slice(0, 600),
          imageUrl: formImageUrl.trim().slice(0, 600),
          tags: tagsArray,
          status: finalStatus,
          updatedAt: serverTimestamp(),
        };
        if (roleMeta.canModerateAll) {
          payload.isBreaking = formBreaking;
          payload.isFeatured = formFeatured;
          payload.aiClassified = true;
          payload.publishedAt = Timestamp.fromDate(new Date(editingArticle.publishedAt));
        } else if (roleMeta.canPublish) {
          payload.aiClassified = editingArticle.aiClassified;
          payload.publishedAt = Timestamp.fromDate(new Date(editingArticle.publishedAt));
        }

        try {
          await updateDoc(doc(db, 'articles', editingArticle.id), payload);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
        notify('Đã cập nhật bài viết thành công.');
      } else {
        const docId = makeSafeDocId('post', formTitleVi);
        const path = `articles/${docId}`;
        try {
          await setDoc(doc(db, 'articles', docId), {
            titleVi: formTitleVi.trim().slice(0, 240),
            titleEn: formTitleEn.trim().slice(0, 240),
            summaryVi: formSummaryVi.trim().slice(0, 1200),
            summaryEn: formSummaryEn.trim().slice(0, 1200),
            contentVi: formContentVi.trim().slice(0, 30000),
            contentEn: formContentEn.trim().slice(0, 30000),
            category: formCategory,
            sourceName: formSourceName.trim().slice(0, 80) || 'TinMới24',
            sourceUrl: formSourceUrl.trim().slice(0, 600),
            imageUrl: formImageUrl.trim().slice(0, 600),
            tags: tagsArray,
            status: finalStatus,
            isBreaking: roleMeta.canModerateAll ? formBreaking : false,
            isFeatured: roleMeta.canModerateAll ? formFeatured : false,
            aiClassified: Boolean(formTitleEn.trim()),
            authorId: user.uid,
            authorName: user.displayName.slice(0, 100),
            viewsCount: 0,
            publishedAt: serverTimestamp(),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
        notify(
          finalStatus === 'published'
            ? 'Đã xuất bản bài viết mới lên trang chủ.'
            : 'Đã lưu bài viết vào hàng chờ biên tập.'
        );
      }

      setShowEditorModal(false);
      await onRefreshCmsArticles();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Không thể lưu bài viết.');
    } finally {
      setSavingPost(false);
    }
  };

  const handleDeleteArticle = async (art: NewsArticle) => {
    const path = `articles/${art.id}`;
    try {
      await deleteDoc(doc(db, 'articles', art.id));
      await onRefreshCmsArticles();
      notify('Đã xóa bài viết khỏi CMS.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleQuickApproveArticle = async (art: NewsArticle) => {
    if (!roleMeta.canModerateAll) return;
    const path = `articles/${art.id}`;
    try {
      await updateDoc(doc(db, 'articles', art.id), {
        status: 'published',
        publishedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await onRefreshCmsArticles();
      notify(`Đã duyệt và xuất bản bài "${art.titleVi.slice(0, 48)}..." — bạn có thể tính nhuận bút trong mục CTV & Nhuận bút.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleImportLiveRssToCms = async () => {
    if (!roleMeta.canPublish || liveRssArticles.length === 0) return;
    setImportingRss(true);
    setErrorMessage(null);
    try {
      const existingIds = new Set(cmsArticles.map((a) => a.id));
      const candidates = liveRssArticles.filter((a) => !existingIds.has(a.id)).slice(0, 5);
      if (candidates.length === 0) {
        notify('Các bài RSS mới nhất đã có sẵn trong CMS.');
        setImportingRss(false);
        return;
      }

      // Run Gemini AI classify & translate batch before saving
      let aiMap = new Map<string, { category: CategoryId; tags: string[]; titleEn: string; summaryEn: string; isBreaking: boolean }>();
      try {
        const res = await fetch('/api/ai/classify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ articles: candidates }),
        });
        if (res.ok) {
          const data = await res.json();
          for (const item of data.classified || []) {
            aiMap.set(item.id, item);
          }
        }
      } catch {
        // Proceed with RSS baseline if AI batch unavailable
      }

      for (const item of candidates) {
        const ai = aiMap.get(item.id);
        const safeId = item.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
        await setDoc(doc(db, 'articles', safeId), {
          titleVi: item.titleVi.slice(0, 240),
          titleEn: (ai?.titleEn || item.titleEn || '').slice(0, 240),
          summaryVi: item.summaryVi.slice(0, 1200),
          summaryEn: (ai?.summaryEn || item.summaryEn || '').slice(0, 1200),
          contentVi: item.contentVi.slice(0, 30000),
          contentEn: (ai?.summaryEn || item.contentEn || '').slice(0, 30000),
          category: ai?.category || item.category,
          sourceName: item.sourceName.slice(0, 80),
          sourceUrl: item.sourceUrl.slice(0, 600),
          imageUrl: item.imageUrl.slice(0, 600),
          tags: (ai?.tags?.length ? ai.tags : item.tags).slice(0, 6),
          status: 'published',
          isBreaking: roleMeta.canModerateAll ? Boolean(ai?.isBreaking || item.isBreaking) : false,
          isFeatured: roleMeta.canModerateAll ? item.isFeatured : false,
          aiClassified: Boolean(ai),
          authorId: user.uid,
          authorName: user.displayName.slice(0, 100),
          viewsCount: 0,
          publishedAt: Timestamp.fromDate(new Date(item.publishedAt)),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await onRefreshCmsArticles();
      notify(`Đã nhập & phân loại AI ${candidates.length} bài RSS vào Tòa soạn (đã mở bình luận trực tiếp).`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Lỗi nhập tin RSS');
    } finally {
      setImportingRss(false);
    }
  };

  const handleSeedDefaultSources = async () => {
    try {
      for (const s of DEFAULT_SEED_SOURCES) {
        const id = makeSafeDocId('src', s.name);
        await setDoc(doc(db, 'sources', id), {
          ...s,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      const snap = await getDocs(query(collection(db, 'sources'), orderBy('name'), limit(30)));
      setSources(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<NewsSourceConfig, 'id'>),
        }))
      );
      notify('Đã khởi tạo 5 nguồn báo lớn tại Việt Nam.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Không thể khởi tạo nguồn báo.');
    }
  };

  const handleAddSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSourceName.trim() || !newSourceUrl.trim()) return;
    try {
      const parsed = new URL(newSourceUrl.trim());
      const id = makeSafeDocId('src', newSourceName);
      await setDoc(doc(db, 'sources', id), {
        name: newSourceName.trim().slice(0, 80),
        domain: parsed.hostname.slice(0, 120),
        rssUrl: newSourceUrl.trim().slice(0, 500),
        defaultCategory: newSourceCat,
        enabled: true,
        autoSyncMinutes: 15,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSources((prev) => [
        ...prev,
        {
          id,
          name: newSourceName.trim(),
          domain: parsed.hostname,
          rssUrl: newSourceUrl.trim(),
          defaultCategory: newSourceCat,
          enabled: true,
          autoSyncMinutes: 15,
        },
      ]);
      setNewSourceName('');
      setNewSourceUrl('');
      notify('Đã thêm nguồn RSS mới.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'URL RSS không hợp lệ.');
    }
  };

  const handleToggleSource = async (src: NewsSourceConfig) => {
    const path = `sources/${src.id}`;
    try {
      await updateDoc(doc(db, 'sources', src.id), {
        enabled: !src.enabled,
        updatedAt: serverTimestamp(),
      });
      setSources((prev) => prev.map((s) => (s.id === src.id ? { ...s, enabled: !s.enabled } : s)));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleChangeUserRole = async (targetUser: UserProfile, nextRole: UserRole) => {
    const path = `users/${targetUser.uid}`;
    try {
      await updateDoc(doc(db, 'users', targetUser.uid), {
        role: nextRole,
        updatedAt: serverTimestamp(),
      });
      setUsersList((prev) => prev.map((u) => (u.uid === targetUser.uid ? { ...u, role: nextRole } : u)));
      notify(`Đã cập nhật quyền ${targetUser.displayName} thành ${ROLE_META[nextRole].labelVi}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleSaveAdSense = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAds(true);
    setErrorMessage(null);
    const path = 'settings/adsense';
    try {
      const payload = {
        enabled: Boolean(adsForm.enabled),
        publisherId: adsForm.publisherId.trim().slice(0, 40),
        testMode: Boolean(adsForm.testMode),
        topBannerSlot: adsForm.topBannerSlot.trim().slice(0, 40),
        inFeedSlot: adsForm.inFeedSlot.trim().slice(0, 40),
        sidebarSlot: adsForm.sidebarSlot.trim().slice(0, 40),
        inArticleSlot: adsForm.inArticleSlot.trim().slice(0, 40),
        inFeedFrequency: Math.min(20, Math.max(2, Number(adsForm.inFeedFrequency) || 4)),
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'settings', 'adsense'), payload);
      onAdSenseSaved({ ...adsForm, inFeedFrequency: payload.inFeedFrequency, updatedBy: user.uid });
      notify('Đã lưu cấu hình Google AdSense thành công.');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, path);
      } catch (wrapped) {
        setErrorMessage(wrapped instanceof Error ? wrapped.message : 'Không thể lưu AdSense.');
      }
    } finally {
      setSavingAds(false);
    }
  };

  const filteredPosts = cmsArticles.filter((a) => {
    if (!roleMeta.canModerateAll && a.authorId !== user.uid) return false;
    if (postFilter !== 'all' && a.status !== postFilter) return false;
    return true;
  });

  const publishedCount = cmsArticles.filter((a) => a.status === 'published').length;
  const pendingCount = cmsArticles.filter((a) => a.status === 'pending').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* WordPress-style CMS Left Sidebar */}
        <aside className="lg:col-span-3 border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 rounded-2xl p-4 space-y-4">
          <div className="px-2 pb-3 border-b border-stone-200 dark:border-stone-800">
            <h1 className="font-serif text-lg font-semibold text-stone-950 dark:text-stone-50">
              {t(lang, 'cmsTitle')}
            </h1>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
              {user.displayName} · <span className="font-medium text-red-700 dark:text-red-400">{lang === 'vi' ? roleMeta.labelVi : roleMeta.labelEn}</span>
            </p>
          </div>

          <nav className="flex lg:flex-col gap-1 overflow-x-auto no-scrollbar">
            <div className="hidden lg:block px-3 pt-1 pb-0.5 text-[10px] font-semibold uppercase tracking-wider text-stone-400">
              {lang === 'vi' ? 'Tin tức & Nguồn' : 'News & Sources'}
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('posts')}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                activeTab === 'posts'
                  ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                  : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
              }`}
            >
              <FileText className="w-4 h-4 shrink-0" />
              <span>{t(lang, 'cmsPosts')}</span>
              <span className="ml-auto font-mono text-xs opacity-75 tabular-nums">{filteredPosts.length}</span>
            </button>

            {roleMeta.canModerateAll && (
              <button
                type="button"
                onClick={() => setActiveTab('sources')}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                  activeTab === 'sources'
                    ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                    : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
              >
                <Rss className="w-4 h-4 shrink-0" />
                <span>{t(lang, 'cmsSources')}</span>
              </button>
            )}

            <div className="hidden lg:block px-3 pt-3 pb-0.5 text-[10px] font-semibold uppercase tracking-wider text-stone-400">
              {lang === 'vi' ? 'Tòa soạn & Biên tập' : 'Editorial Studio'}
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('content_studio')}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                activeTab === 'content_studio'
                  ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                  : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
              }`}
            >
              <BookOpenCheck className="w-4 h-4 shrink-0 text-[#047857]" />
              <span>{lang === 'vi' ? 'Content Studio' : 'Content Studio'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('auto_editorial')}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                activeTab === 'auto_editorial'
                  ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                  : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
              }`}
            >
              <Sparkles className="w-4 h-4 shrink-0 text-[#B91C1C] dark:text-[#F87171]" />
              <span>{lang === 'vi' ? 'Biên tập tự động' : 'Auto-Editorial'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('royalties')}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                activeTab === 'royalties'
                  ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                  : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
              }`}
            >
              <Banknote className="w-4 h-4 shrink-0" />
              <span>{lang === 'vi' ? 'CTV & Nhuận bút' : 'Paid Contributors'}</span>
            </button>

            {roleMeta.canManageUsersAndAds && (
              <>
                <div className="hidden lg:block px-3 pt-3 pb-0.5 text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                  {lang === 'vi' ? 'Độc giả & Thành viên' : 'Audience & Newsletter'}
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('users')}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                    activeTab === 'users'
                      ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                      : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                  }`}
                >
                  <Users className="w-4 h-4 shrink-0" />
                  <span>{t(lang, 'cmsUsers')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('newsletter')}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                    activeTab === 'newsletter'
                      ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                      : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                  }`}
                >
                  <Mail className="w-4 h-4 shrink-0" />
                  <span>{lang === 'vi' ? 'Bản tin & Độc giả' : 'Newsletter'}</span>
                </button>

                <div className="hidden lg:block px-3 pt-3 pb-0.5 text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                  {lang === 'vi' ? 'Quảng cáo & Thương mại' : 'Commercial & Ads'}
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('commercial')}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                    activeTab === 'commercial'
                      ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                      : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                  }`}
                >
                  <Briefcase className="w-4 h-4 shrink-0 text-[#B91C1C] dark:text-[#F87171]" />
                  <span>{lang === 'vi' ? 'Commercial Hub' : 'Commercial Hub'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('adsense')}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                    activeTab === 'adsense'
                      ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                      : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                  }`}
                >
                  <DollarSign className="w-4 h-4 shrink-0" />
                  <span>{lang === 'vi' ? 'Kiếm tiền & AdSense' : 'Monetization'}</span>
                </button>

                <div className="hidden lg:block px-3 pt-3 pb-0.5 text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                  {lang === 'vi' ? 'Phân tích & SEO' : 'Intelligence & SEO'}
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('analytics')}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                    activeTab === 'analytics'
                      ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                      : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                  }`}
                >
                  <BarChart3 className="w-4 h-4 shrink-0" />
                  <span>{lang === 'vi' ? 'Phân tích & Độc giả' : 'Analytics'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('seo')}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                    activeTab === 'seo'
                      ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                      : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                  }`}
                >
                  <SearchCheck className="w-4 h-4 shrink-0" />
                  <span>{lang === 'vi' ? 'Chẩn đoán SEO' : 'SEO'}</span>
                </button>
              </>
            )}

            <div className="hidden lg:block px-3 pt-3 pb-0.5 text-[10px] font-semibold uppercase tracking-wider text-stone-400">
              {lang === 'vi' ? 'Hệ thống & Cài đặt' : 'System & Health'}
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('operations')}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                activeTab === 'operations'
                  ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                  : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
              }`}
            >
              <Sparkles className="w-4 h-4 shrink-0 text-[#B91C1C]" />
              <span>{lang === 'vi' ? 'Vận hành V5.3–V5.5' : 'Operations V5.3–V5.5'}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('system')}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                activeTab === 'system'
                  ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                  : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
              }`}
            >
              <Activity className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>{lang === 'vi' ? 'Hệ thống & V5' : 'System & V5'}</span>
            </button>
          </nav>

          {/* Role capability overview */}
          <div className="hidden lg:block pt-3 border-t border-stone-200 dark:border-stone-800 px-2">
            <p className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
              {lang === 'vi' ? 'Phạm vi quyền hiện tại' : 'Current Role Scope'}
            </p>
            <p className="mt-1 text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
              {lang === 'vi' ? roleMeta.descVi : roleMeta.descEn}
            </p>
          </div>
        </aside>

        {/* Main CMS Workspace */}
        <div className="lg:col-span-9 space-y-6">
          {/* Status / Error feedback */}
          {statusMessage && (
            <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl border border-emerald-600/30 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-sm">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}
          {errorMessage && (
            <div className="px-4 py-3 rounded-xl border border-red-600/30 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300 text-sm">
              {errorMessage}
            </div>
          )}

          {/* Compact CMS KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 rounded-xl p-4">
              <p className="text-xs text-stone-500 dark:text-stone-400">{lang === 'vi' ? 'Đã xuất bản' : 'Published'}</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-stone-950 dark:text-stone-50 tabular-nums">
                {publishedCount}
              </p>
            </div>
            <div className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 rounded-xl p-4">
              <p className="text-xs text-stone-500 dark:text-stone-400">{lang === 'vi' ? 'Chờ duyệt' : 'Pending Review'}</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                {pendingCount}
              </p>
            </div>
            <div className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 rounded-xl p-4">
              <p className="text-xs text-stone-500 dark:text-stone-400">{lang === 'vi' ? 'Tin RSS trực tiếp' : 'Live RSS Pool'}</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-stone-950 dark:text-stone-50 tabular-nums">
                {liveRssArticles.length}
              </p>
            </div>
            <div className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 rounded-xl p-4">
              <p className="text-xs text-stone-500 dark:text-stone-400">Google AdSense</p>
              <p className="mt-1 text-sm font-semibold text-stone-900 dark:text-stone-100">
                {adSenseConfig.enabled
                  ? adSenseConfig.testMode
                    ? lang === 'vi'
                      ? 'Đang bật (Thử nghiệm)'
                      : 'Active (Preview)'
                    : lang === 'vi'
                      ? 'Đang chạy trực tiếp'
                      : 'Live Monetizing'
                  : lang === 'vi'
                    ? 'Đang tắt'
                    : 'Paused'}
              </p>
            </div>
          </div>

          {/* TAB 1: POSTS MANAGEMENT */}
          {activeTab === 'posts' && (
            <div className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 rounded-2xl overflow-hidden">
              <div className="p-5 border-b border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1 p-1 rounded-lg bg-stone-100 dark:bg-stone-800">
                  {(['all', 'published', 'pending', 'draft', 'archived'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setPostFilter(st)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                        postFilter === st
                          ? 'bg-white dark:bg-stone-900 text-stone-950 dark:text-stone-50 shadow-sm'
                          : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                      }`}
                    >
                      {st === 'all'
                        ? lang === 'vi'
                          ? 'Tất cả'
                          : 'All'
                        : st === 'published'
                          ? lang === 'vi'
                            ? 'Xuất bản'
                            : 'Published'
                          : st === 'pending'
                            ? lang === 'vi'
                              ? 'Chờ duyệt'
                              : 'Pending'
                            : st === 'draft'
                              ? lang === 'vi'
                                ? 'Nháp'
                                : 'Draft'
                              : lang === 'vi'
                                ? 'Lưu trữ'
                                : 'Archived'}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {roleMeta.canModerateAll && (
                    <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-[#FAF8F4] dark:bg-stone-950/60 text-[11px] font-medium text-stone-700 dark:text-stone-300 cursor-pointer whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={autoApprove3h}
                        onChange={(e) => toggleAutoApprove3h(e.target.checked)}
                        className="accent-red-700"
                      />
                      <Clock className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                      <span>{lang === 'vi' ? 'Tự duyệt sau 3 giờ' : 'Auto-approve 3h'}</span>
                    </label>
                  )}
                  {roleMeta.canPublish && (
                    <button
                      type="button"
                      onClick={handleImportLiveRssToCms}
                      disabled={importingRss}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-stone-300 dark:border-stone-700 text-xs font-medium text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-50 whitespace-nowrap"
                    >
                      {importingRss ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                      <span>{t(lang, 'importLiveRss')}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={openNewPostModal}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-700 text-white text-xs font-semibold hover:bg-red-800 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t(lang, 'newPost')}</span>
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-stone-200 dark:border-stone-800 text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                      <th className="py-3 px-4">{lang === 'vi' ? 'Tiêu đề bài viết' : 'Headline'}</th>
                      <th className="py-3 px-4">{lang === 'vi' ? 'Chuyên mục' : 'Category'}</th>
                      <th className="py-3 px-4">{lang === 'vi' ? 'Trạng thái' : 'Status'}</th>
                      <th className="py-3 px-4 text-right">{lang === 'vi' ? 'Lượt xem' : 'Views'}</th>
                      <th className="py-3 px-4 text-right">{lang === 'vi' ? 'Thao tác' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 dark:divide-stone-800 text-sm">
                    {filteredPosts.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-10 text-center text-stone-500 dark:text-stone-400 text-sm">
                          {lang === 'vi'
                            ? 'Chưa có bài viết trong CMS. Hãy bấm "Nhập tin RSS vào CMS" hoặc "Viết bài mới".'
                            : 'No CMS articles yet. Click "Import RSS to CMS" or "New Article".'}
                        </td>
                      </tr>
                    ) : (
                      filteredPosts.map((art) => {
                        const q = evaluateArticleQuality(art, cmsArticles);
                        const pendingInfo =
                          art.status === 'pending' ? formatPendingCountdown(art.publishedAt) : null;
                        return (
                        <tr key={art.id} className="hover:bg-stone-50 dark:hover:bg-stone-800/40">
                          <td className="py-3 px-4 max-w-md">
                            <p className="font-medium text-stone-900 dark:text-stone-100 line-clamp-1">
                              <AutoAiBadgeIcon article={art} lang={lang} />
                              {art.titleVi}
                            </p>
                            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 font-mono tabular-nums">
                              {art.sourceName} · {art.authorName}
                              {art.aiClassified ? ' · AI VI/EN' : ''}
                              {' · '}
                              <span
                                className={
                                  q.isDuplicate
                                    ? 'text-red-700 dark:text-red-400 font-semibold'
                                    : q.grade === 'good'
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : q.grade === 'fair'
                                        ? 'text-amber-700 dark:text-amber-400'
                                        : 'text-red-700 dark:text-red-400'
                                }
                              >
                                {q.isDuplicate ? 'Nghi trùng bài' : `${q.score}/100`}
                              </span>
                            </p>
                          </td>
                          <td className="py-3 px-4 text-xs text-stone-600 dark:text-stone-300 whitespace-nowrap">
                            {CATEGORIES.find((c) => c.id === art.category)?.labelVi || art.category}
                          </td>
                          <td className="py-3 px-4 text-xs whitespace-nowrap">
                            <span
                              className={
                                art.status === 'published'
                                  ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                                  : art.status === 'pending'
                                    ? 'text-amber-700 dark:text-amber-400 font-medium'
                                    : 'text-stone-500 dark:text-stone-400'
                              }
                            >
                              {art.status === 'published'
                                ? lang === 'vi'
                                  ? 'Đã xuất bản'
                                  : 'Published'
                                : art.status === 'pending'
                                  ? lang === 'vi'
                                    ? 'Chờ duyệt'
                                    : 'Pending'
                                  : art.status === 'draft'
                                    ? lang === 'vi'
                                      ? 'Bản nháp'
                                      : 'Draft'
                                    : lang === 'vi'
                                      ? 'Lưu trữ'
                                      : 'Archived'}
                            </span>
                            {pendingInfo && pendingInfo.label && (
                              <div className="font-mono text-[10.5px] text-stone-500 dark:text-stone-400 tabular-nums mt-0.5">
                                {pendingInfo.label}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-xs text-stone-600 dark:text-stone-300 tabular-nums">
                            {art.viewsCount.toLocaleString()}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {roleMeta.canModerateAll && art.status === 'pending' && (
                                <button
                                  type="button"
                                  onClick={() => handleQuickApproveArticle(art)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>{lang === 'vi' ? 'Duyệt đăng' : 'Approve'}</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openEditPostModal(art)}
                                className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800"
                                aria-label="Edit article"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              {(roleMeta.canModerateAll || (roleMeta.canPublish && art.authorId === user.uid)) && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteArticle(art)}
                                  className="p-1.5 rounded-lg text-stone-500 hover:text-red-700 dark:hover:text-red-400 hover:bg-stone-100 dark:hover:bg-stone-800"
                                  aria-label="Delete article"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 1.1: ORIGINAL CONTENT STUDIO V4.7 */}
          {activeTab === 'content_studio' && <ContentStudioView lang={lang} user={user} />}

          {/* TAB 1.2: AUTO-EDITORIAL SYNTHESIS (2-3 articles/category/day) */}
          {activeTab === 'auto_editorial' && (
            <AutoEditorialPanel
              lang={lang}
              user={user}
              cmsArticles={cmsArticles}
              canPublish={roleMeta.canPublish}
              onRefreshCmsArticles={onRefreshCmsArticles}
              onJumpToPosts={() => setActiveTab('posts')}
              onNotify={notify}
              onError={(msg) => setErrorMessage(msg)}
            />
          )}

          {/* TAB 1.5: PAID EDITORIAL CONTRIBUTORS & ROYALTIES */}
          {activeTab === 'royalties' && (
            <ContributorRoyaltyPanel
              lang={lang}
              user={user}
              cmsArticles={cmsArticles}
              onNotify={notify}
              onError={(msg) => setErrorMessage(msg)}
            />
          )}

          {/* TAB 1.6: NEWSLETTER, ANALYTICS & SEO V4.7 */}
          {activeTab === 'newsletter' && roleMeta.canManageUsersAndAds && (
            <VistaAnalyticsDashboard lang={lang} mode="newsletter" />
          )}
          {activeTab === 'analytics' && roleMeta.canManageUsersAndAds && (
            <VistaAnalyticsDashboard lang={lang} mode="analytics" />
          )}
          {activeTab === 'seo' && roleMeta.canManageUsersAndAds && (
            <VistaAnalyticsDashboard lang={lang} mode="seo" />
          )}

          {/* TAB 1.8: VISTA CONTROL CENTER V3 SYSTEM HEALTH, FLAGS, SOURCES & AUDIT LOG */}
          {activeTab === 'system' && <VistaControlCenterPanel lang={lang} />}

          {/* TAB 2: RSS SOURCES MANAGER */}
          {activeTab === 'sources' && roleMeta.canModerateAll && (
            <div className="space-y-6">
              <div className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 rounded-2xl p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-stone-200 dark:border-stone-800">
                  <div>
                    <h2 className="font-serif text-xl font-semibold text-stone-950 dark:text-stone-50">
                      {lang === 'vi' ? 'Nguồn báo tổng hợp tự động (RSS)' : 'Automated Vietnamese Press Feeds'}
                    </h2>
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                      {lang === 'vi'
                        ? 'Hỗ trợ 16+ báo lớn VN: VnExpress, Tuổi Trẻ, Dân Trí, Thanh Niên, VietnamNet, VTC News, VTV News, Người Lao Động, SGGP, CafeF, VnEconomy, CafeBiz, Vietstock, Kênh 14, GenK, Sức khỏe & Đời sống...'
                        : 'Supports 16+ allowlisted Vietnamese press domains (VnExpress, Tuổi Trẻ, Dân Trí, Thanh Niên, VietnamNet, VTC News, VTV, Người Lao Động, SGGP, CafeF, GenK, Kênh 14...).'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {sources.length === 0 && (
                      <button
                        type="button"
                        onClick={handleSeedDefaultSources}
                        className="px-3.5 py-2 rounded-lg border border-stone-300 dark:border-stone-700 text-xs font-medium hover:bg-stone-100 dark:hover:bg-stone-800"
                      >
                        {lang === 'vi' ? 'Khởi tạo 5 báo lớn VN' : 'Seed 5 Major VN Feeds'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onSyncLiveRss}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-xs font-semibold"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{t(lang, 'syncNow')}</span>
                    </button>
                  </div>
                </div>

                {/* Add new source form */}
                <form onSubmit={handleAddSource} className="mt-4 grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <input
                    type="text"
                    value={newSourceName}
                    onChange={(e) => setNewSourceName(e.target.value)}
                    placeholder={lang === 'vi' ? 'Tên báo (vd: CafeF)' : 'Newspaper name'}
                    className="sm:col-span-3 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent px-3 py-2 text-sm"
                  />
                  <input
                    type="url"
                    value={newSourceUrl}
                    onChange={(e) => setNewSourceUrl(e.target.value)}
                    placeholder="https://vnexpress.net/rss/kinh-doanh.rss"
                    className="sm:col-span-5 rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent px-3 py-2 text-sm"
                  />
                  <select
                    value={newSourceCat}
                    onChange={(e) => setNewSourceCat(e.target.value as CategoryId)}
                    className="sm:col-span-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-sm"
                  >
                    {CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.labelVi}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="sm:col-span-2 rounded-lg bg-red-700 text-white text-xs font-semibold px-3 py-2 hover:bg-red-800"
                  >
                    {lang === 'vi' ? 'Thêm nguồn' : 'Add Source'}
                  </button>
                </form>

                {/* Sources list */}
                <div className="mt-5 divide-y divide-stone-100 dark:divide-stone-800">
                  {loadingSources ? (
                    <p className="py-6 text-center text-sm text-stone-500">Đang tải nguồn báo...</p>
                  ) : sources.length === 0 ? (
                    <p className="py-6 text-center text-sm text-stone-500">
                      Hệ thống đang dùng bộ nguồn mặc định từ VnExpress, Tuổi Trẻ, Thanh Niên, Dân Trí, VietnamNet. Bấm "Khởi tạo 5 báo lớn VN" để lưu vào Firestore quản lý riêng.
                    </p>
                  ) : (
                    sources.map((src) => (
                      <div key={src.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                            {src.name} <span className="font-normal text-stone-400">· {src.domain}</span>
                          </p>
                          <p className="text-xs font-mono text-stone-500 dark:text-stone-400 truncate max-w-lg">
                            {src.rssUrl}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleSource(src)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                            src.enabled
                              ? 'border-emerald-600/30 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                              : 'border-stone-300 dark:border-stone-700 text-stone-500'
                          }`}
                        >
                          {src.enabled ? (lang === 'vi' ? 'Đang bật' : 'Active') : lang === 'vi' ? 'Tạm dừng' : 'Paused'}
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: WORDPRESS-STYLE USERS & RBAC ROLES */}
          {activeTab === 'users' && roleMeta.canManageUsersAndAds && (
            <div className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 rounded-2xl overflow-hidden">
              <div className="p-5 border-b border-stone-200 dark:border-stone-800">
                <h2 className="font-serif text-xl font-semibold text-stone-950 dark:text-stone-50">
                  {lang === 'vi' ? 'Phân quyền thành viên (Chuẩn WordPress RBAC)' : 'User Role Management (WordPress RBAC)'}
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                  {lang === 'vi'
                    ? 'Cấp quyền trực tiếp từ Quản trị viên, Biên tập viên, Tác giả, Cộng tác viên đến Độc giả — được bảo vệ đồng bộ bởi Firestore Security Rules.'
                    : 'Assign Administrator, Editor, Author, Contributor, or Subscriber roles enforced natively in Firestore Security Rules.'}
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-stone-200 dark:border-stone-800 text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                      <th className="py-3 px-4">{lang === 'vi' ? 'Thành viên' : 'Member'}</th>
                      <th className="py-3 px-4">Email</th>
                      <th className="py-3 px-4">{lang === 'vi' ? 'Vai trò CMS' : 'Role'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 dark:divide-stone-800 text-sm">
                    {loadingUsers ? (
                      <tr>
                        <td colSpan={3} className="py-8 text-center text-stone-500">
                          Đang tải danh sách thành viên...
                        </td>
                      </tr>
                    ) : (
                      usersList.map((u) => (
                        <tr key={u.uid}>
                          <td className="py-3 px-4 font-medium text-stone-900 dark:text-stone-100">
                            {u.displayName}
                          </td>
                          <td className="py-3 px-4 text-xs font-mono text-stone-500 dark:text-stone-400">
                            {u.email}
                          </td>
                          <td className="py-3 px-4">
                            <select
                              value={u.role}
                              disabled={!roleMeta.isSuperAdmin && u.role === 'super_admin'}
                              onChange={(e) => handleChangeUserRole(u, e.target.value as UserRole)}
                              className="rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-1.5 text-xs font-medium text-stone-900 dark:text-stone-100 disabled:opacity-50"
                            >
                              {ALL_ROLES.filter((r) => roleMeta.isSuperAdmin || r !== 'super_admin' || u.role === 'super_admin').map((r) => (
                                <option key={r} value={r}>
                                  {lang === 'vi' ? ROLE_META[r].labelVi : ROLE_META[r].labelEn}
                                </option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3.9: VISTA COMMERCIAL HUB V4.8 */}
          {activeTab === 'commercial' && roleMeta.canManageUsersAndAds && (
            <CommercialHubView
              lang={lang}
              user={user}
              onOpenAdSenseCenter={() => setActiveTab('adsense')}
            />
          )}

          {/* TAB 3.95: VISTA OPERATIONS SUITE V5.3–V5.5 */}
          {activeTab === 'operations' && roleMeta.canModerateAll && (
            <VistaOperationsSuite lang={lang} />
          )}

          {/* TAB 4: MONETIZATION & GOOGLE ADSENSE CENTER V1.0 */}
          {activeTab === 'adsense' && roleMeta.canManageUsersAndAds && (
            <MonetizationCenter
              lang={lang}
              user={user}
              legacyAdSense={adsForm}
              adminAdPreview={adminAdPreview}
              onToggleAdminAdPreview={onToggleAdminAdPreview}
              onPreviewPlacementsOnSite={onPreviewPlacementsOnSite}
              onLegacyAdSenseChange={(next) => {
                setAdsForm(next);
                onAdSenseSaved(next);
              }}
              onSaveLegacyFirestore={async (cfg) => {
                const payload = {
                  enabled: Boolean(cfg.enabled),
                  publisherId: cfg.publisherId.trim().slice(0, 40),
                  testMode: Boolean(cfg.testMode),
                  topBannerSlot: cfg.topBannerSlot.trim().slice(0, 40),
                  inFeedSlot: cfg.inFeedSlot.trim().slice(0, 40),
                  sidebarSlot: cfg.sidebarSlot.trim().slice(0, 40),
                  inArticleSlot: cfg.inArticleSlot.trim().slice(0, 40),
                  inFeedFrequency: Math.min(20, Math.max(2, Number(cfg.inFeedFrequency) || 4)),
                  updatedBy: user.uid,
                  updatedAt: serverTimestamp(),
                };
                await setDoc(doc(db, 'settings', 'adsense'), payload);
                appendAuditLog('MONETIZATION_SYNC', `Synced settings/adsense (${payload.publisherId})`, user.email || user.uid);
              }}
            />
          )}
        </div>
      </div>

      {/* Article Editor Modal */}
      {showEditorModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl shadow-2xl my-8 overflow-hidden">
            <div className="px-6 py-4 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between">
              <h2 className="font-serif text-xl font-semibold text-stone-950 dark:text-stone-50">
                {editingArticle
                  ? lang === 'vi'
                    ? 'Chỉnh sửa bài viết'
                    : 'Edit Article'
                  : t(lang, 'newPost')}
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAiAssistDraft}
                  disabled={aiTranslatingDraft}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-xs font-medium disabled:opacity-50"
                >
                  {aiTranslatingDraft ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  <span>{lang === 'vi' ? 'AI phân loại & dịch EN' : 'AI Classify & Translate'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowEditorModal(false)}
                  className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-4 max-h-[72vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
                    Tiêu đề (Tiếng Việt) *
                  </label>
                  <input
                    type="text"
                    value={formTitleVi}
                    onChange={(e) => setFormTitleVi(e.target.value)}
                    maxLength={240}
                    className="w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
                    Headline (English)
                  </label>
                  <input
                    type="text"
                    value={formTitleEn}
                    onChange={(e) => setFormTitleEn(e.target.value)}
                    maxLength={240}
                    className="w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {/* SEO Score Checklist & 3 A/B Title Suggestions */}
              <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-[#FAF8F4] dark:bg-stone-950/60 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-stone-900 dark:text-stone-100">
                      {lang === 'vi' ? 'Điểm SEO bài viết' : 'SEO Score'}
                    </span>
                    <span
                      className={`font-mono font-bold tabular-nums ${
                        seoReport.score >= 80
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : seoReport.score >= 60
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-red-700 dark:text-red-400'
                      }`}
                    >
                      {seoReport.score}/100
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={loadingSeoTitles || !formTitleVi.trim()}
                    onClick={() => void handleSuggestSeoTitles()}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-[11px] font-semibold text-stone-800 dark:text-stone-200 hover:border-[#B91C1C] disabled:opacity-50"
                  >
                    {loadingSeoTitles ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Sparkles className="w-3 h-3 text-[#B91C1C] dark:text-[#F87171]" />
                    )}
                    <span>{lang === 'vi' ? 'Gợi ý 3 tiêu đề A/B' : 'Suggest 3 A/B titles'}</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
                  {seoReport.checks.map((c) => (
                    <span
                      key={c.label}
                      className={
                        c.ok
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-stone-500 dark:text-stone-400'
                      }
                    >
                      {c.ok ? '✓ ' : '○ '}
                      {c.label} ({c.hint})
                    </span>
                  ))}
                </div>

                {seoSuggestions.length > 0 && (
                  <div className="pt-2 border-t border-stone-200 dark:border-stone-800 space-y-1.5">
                    <p className="text-[11px] text-stone-500 dark:text-stone-400">
                      {lang === 'vi'
                        ? 'Bấm chọn 1 phương án để thay tiêu đề tiếng Việt:'
                        : 'Click to apply as Vietnamese headline:'}
                    </p>
                    {seoSuggestions.map((s, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setFormTitleVi(s.slice(0, 240))}
                        className="w-full text-left px-2.5 py-1.5 rounded-md border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 hover:border-[#B91C1C] text-xs text-stone-900 dark:text-stone-100"
                      >
                        <span className="font-mono text-[10px] text-stone-400 mr-1.5">
                          #{idx + 1}
                        </span>
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
                    Chuyên mục
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as CategoryId)}
                    className="w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-sm"
                  >
                    {CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.labelVi} ({c.labelEn})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
                    Báo nguồn
                  </label>
                  <input
                    type="text"
                    value={formSourceName}
                    onChange={(e) => setFormSourceName(e.target.value)}
                    maxLength={80}
                    className="w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
                    Từ khóa (cách nhau dấu phẩy)
                  </label>
                  <input
                    type="text"
                    value={formTags}
                    onChange={(e) => setFormTags(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
                    Tóm tắt (Tiếng Việt) *
                  </label>
                  <textarea
                    rows={2}
                    value={formSummaryVi}
                    onChange={(e) => setFormSummaryVi(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
                    Summary (English)
                  </label>
                  <textarea
                    rows={2}
                    value={formSummaryEn}
                    onChange={(e) => setFormSummaryEn(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
                  Nội dung chi tiết (Tiếng Việt) *
                </label>
                <textarea
                  rows={5}
                  value={formContentVi}
                  onChange={(e) => setFormContentVi(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
                  Full Content (English)
                </label>
                <textarea
                  rows={4}
                  value={formContentEn}
                  onChange={(e) => setFormContentEn(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block text-xs font-medium text-stone-600 dark:text-stone-300">
                      URL Ảnh bìa
                    </label>
                    <button
                      type="button"
                      onClick={handleGenerateEditorialCover}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B91C1C] dark:text-[#F87171] hover:underline"
                    >
                      <ImageIcon className="w-3 h-3" />
                      <span>{lang === 'vi' ? 'Tạo ảnh bìa tự động' : 'Auto cover'}</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    value={formImageUrl}
                    onChange={(e) => setFormImageUrl(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
                    URL Bài gốc (tùy chọn)
                  </label>
                  <input
                    type="url"
                    value={formSourceUrl}
                    onChange={(e) => setFormSourceUrl(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-transparent px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {roleMeta.canModerateAll && (
                <div className="flex flex-wrap items-center gap-6 pt-2">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-stone-700 dark:text-stone-300">
                    <input
                      type="checkbox"
                      checked={formBreaking}
                      onChange={(e) => setFormBreaking(e.target.checked)}
                      className="accent-red-700"
                    />
                    <span>Tin nóng nổi bật (Breaking)</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-stone-700 dark:text-stone-300">
                    <input
                      type="checkbox"
                      checked={formFeatured}
                      onChange={(e) => setFormFeatured(e.target.checked)}
                      className="accent-red-700"
                    />
                    <span>Tiêu điểm trang nhất (Featured)</span>
                  </label>
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-end gap-2 bg-stone-50 dark:bg-stone-950/60">
              <button
                type="button"
                onClick={() => handleSaveArticle('draft')}
                disabled={savingPost}
                className="px-4 py-2 rounded-lg border border-stone-300 dark:border-stone-700 text-xs font-medium hover:bg-stone-100 dark:hover:bg-stone-800"
              >
                {t(lang, 'saveDraft')}
              </button>
              <button
                type="button"
                onClick={() => handleSaveArticle('pending')}
                disabled={savingPost}
                className="px-4 py-2 rounded-lg border border-amber-600/40 text-amber-800 dark:text-amber-300 text-xs font-medium hover:bg-amber-50 dark:hover:bg-amber-950/40"
              >
                {t(lang, 'submitReview')}
              </button>
              {roleMeta.canPublish && (
                <button
                  type="button"
                  onClick={() => handleSaveArticle('published')}
                  disabled={savingPost}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-red-700 text-white text-xs font-semibold hover:bg-red-800 disabled:opacity-50"
                >
                  {savingPost && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{t(lang, 'publish')}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

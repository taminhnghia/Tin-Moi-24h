import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Image as ImageIcon,
  Loader2,
  Play,
  Sparkles,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc, Timestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  buildEditorialCoverUrl,
  buildGoldenHourDate,
  evaluateArticleQuality,
  GOLDEN_HOURS,
} from '../lib/editorialQuality';
import {
  ArticleStatus,
  CATEGORIES,
  CategoryId,
  Lang,
  NewsArticle,
  UserProfile,
} from '../types';

interface AutoEditorialPanelProps {
  lang: Lang;
  user: UserProfile;
  cmsArticles: NewsArticle[];
  canPublish: boolean;
  onRefreshCmsArticles: () => Promise<void>;
  onJumpToPosts: () => void;
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
}

const SETTINGS_KEY = 'tm24_auto_editorial_cfg_v1';
const AUTO_RAN_DATE_KEY = 'tm24_auto_editorial_ran_date_v1';

const EDITORIAL_CATEGORIES = CATEGORIES.filter(
  (c): c is { id: CategoryId; labelVi: string; labelEn: string; accent: string } =>
    c.id !== 'all'
);

interface AutoEditorialConfig {
  enabled: boolean;
  perCategory: 2 | 3;
  defaultStatus: 'pending' | 'published';
  selectedCategories: CategoryId[];
  goldenHourSchedule: boolean;
  autoCoverFallback: boolean;
}

function loadConfig(): AutoEditorialConfig {
  const allCatIds = EDITORIAL_CATEGORIES.map((c) => c.id);
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) {
      return {
        enabled: false,
        perCategory: 2,
        defaultStatus: 'pending',
        selectedCategories: allCatIds,
        goldenHourSchedule: true,
        autoCoverFallback: true,
      };
    }
    const parsed = JSON.parse(raw) as Partial<AutoEditorialConfig>;
    return {
      enabled: Boolean(parsed.enabled),
      perCategory: parsed.perCategory === 3 ? 3 : 2,
      defaultStatus: parsed.defaultStatus === 'published' ? 'published' : 'pending',
      selectedCategories:
        Array.isArray(parsed.selectedCategories) && parsed.selectedCategories.length > 0
          ? parsed.selectedCategories.filter((id): id is CategoryId =>
              allCatIds.includes(id as CategoryId)
            )
          : allCatIds,
      goldenHourSchedule: parsed.goldenHourSchedule !== false,
      autoCoverFallback: parsed.autoCoverFallback !== false,
    };
  } catch {
    return {
      enabled: false,
      perCategory: 2,
      defaultStatus: 'pending',
      selectedCategories: allCatIds,
      goldenHourSchedule: true,
      autoCoverFallback: true,
    };
  }
}

function saveConfig(cfg: AutoEditorialConfig) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(cfg));
  } catch {
    // ignore quota
  }
}

function getTodayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function isSameLocalDay(iso: string): boolean {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

function makeEditorialDocId(category: CategoryId, title: string): string {
  const slug = title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 42);
  return `auto-${category}-${slug || 'news'}-${Date.now().toString(36)}`
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 120);
}

export const AutoEditorialPanel: React.FC<AutoEditorialPanelProps> = ({
  lang,
  user,
  cmsArticles,
  canPublish,
  onRefreshCmsArticles,
  onJumpToPosts,
  onNotify,
  onError,
}) => {
  const [cfg, setCfg] = useState<AutoEditorialConfig>(() => loadConfig());
  const [runningCat, setRunningCat] = useState<CategoryId | null>(null);
  const [runningAll, setRunningAll] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number; created: number } | null>(null);
  const [recentLogs, setRecentLogs] = useState<
    {
      id: string;
      category: CategoryId;
      titleVi: string;
      sourceName: string;
      status: ArticleStatus;
      qualityScore: number;
      isDuplicate: boolean;
      slotLabel?: string;
    }[]
  >([]);
  const autoTriggeredRef = useRef(false);

  const updateCfg = (patch: Partial<AutoEditorialConfig>) => {
    setCfg((prev) => {
      const next = { ...prev, ...patch };
      saveConfig(next);
      return next;
    });
  };

  // Count how many auto-edited AI articles exist today per category in CMS
  const todayCountByCat = useMemo(() => {
    const map = new Map<CategoryId, number>();
    for (const art of cmsArticles) {
      if (!isSameLocalDay(art.publishedAt)) continue;
      const isAuto =
        art.id.startsWith('auto-') ||
        (Array.isArray(art.tags) && art.tags.some((t) => /biên tập ai/i.test(t)));
      if (!isAuto) continue;
      map.set(art.category, (map.get(art.category) || 0) + 1);
    }
    return map;
  }, [cmsArticles]);

  const totalToday = useMemo(
    () => Array.from(todayCountByCat.values()).reduce((s, n) => s + n, 0),
    [todayCountByCat]
  );

  const runSingleCategory = useCallback(
    async (category: CategoryId, neededCount: number): Promise<number> => {
      const existingTitles = cmsArticles
        .filter((a) => a.category === category)
        .slice(0, 60)
        .map((a) => a.titleVi);

      const res = await fetch('/api/cms/auto-editorial', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          count: neededCount,
          existingTitles,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Không thể biên tập chuyên mục ${category}.`);
      }

      const items = Array.isArray(data.articles) ? data.articles : [];
      const targetStatus: ArticleStatus =
        canPublish && cfg.defaultStatus === 'published' ? 'published' : 'pending';

      let savedCount = 0;
      const baseSlot = todayCountByCat.get(category) || 0;
      const logsToAdd: {
        id: string;
        category: CategoryId;
        titleVi: string;
        sourceName: string;
        status: ArticleStatus;
        qualityScore: number;
        isDuplicate: boolean;
        slotLabel?: string;
      }[] = [];

      for (let idx = 0; idx < items.length; idx++) {
        const item = items[idx];
        const titleVi = String(item.titleVi || '').slice(0, 240);
        const titleEn = String(item.titleEn || '').slice(0, 240);
        const summaryVi = String(item.summaryVi || '').slice(0, 1200);
        const contentVi = String(item.contentVi || '').slice(0, 30000);
        const sourceName = String(item.sourceName || 'TH: TinMới24').slice(0, 80);
        const rawImage = String(item.imageUrl || '').trim();
        const imageUrl =
          rawImage && rawImage.length > 5
            ? rawImage.slice(0, 600)
            : cfg.autoCoverFallback
              ? buildEditorialCoverUrl({ titleVi, category, sourceName })
              : '';
        const docId = makeEditorialDocId(category, titleVi || 'tin');
        const safeTags = Array.isArray(item.tags) && item.tags.length > 0
          ? item.tags.slice(0, 6).map((t: unknown) => String(t).slice(0, 38))
          : ['Biên tập AI'];

        const quality = evaluateArticleQuality(
          {
            id: docId,
            titleVi,
            titleEn,
            summaryVi,
            contentVi,
            sourceName,
            imageUrl,
            tags: safeTags,
          },
          cmsArticles
        );

        const slotIdx = baseSlot + idx;
        const slotDate = cfg.goldenHourSchedule ? buildGoldenHourDate(slotIdx) : null;
        const slotLabel = cfg.goldenHourSchedule
          ? GOLDEN_HOURS[slotIdx % GOLDEN_HOURS.length].label
          : undefined;

        try {
          await setDoc(doc(db, 'articles', docId), {
            titleVi,
            titleEn,
            summaryVi,
            summaryEn: String(item.summaryEn || '').slice(0, 1200),
            contentVi,
            contentEn: String(item.contentEn || '').slice(0, 30000),
            category,
            sourceName,
            sourceUrl: String(item.sourceUrl || '').slice(0, 600),
            imageUrl,
            tags: safeTags,
            status: targetStatus,
            isBreaking: false,
            isFeatured: false,
            aiClassified: true,
            authorId: user.uid,
            authorName: user.displayName.slice(0, 100),
            viewsCount: 0,
            publishedAt: slotDate ? Timestamp.fromDate(slotDate) : serverTimestamp(),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          savedCount += 1;
          logsToAdd.push({
            id: docId,
            category,
            titleVi,
            sourceName,
            status: targetStatus,
            qualityScore: quality.score,
            isDuplicate: quality.isDuplicate,
            slotLabel,
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `articles/${docId}`);
        }
      }

      if (logsToAdd.length > 0) {
        setRecentLogs((prev) => [...logsToAdd, ...prev].slice(0, 18));
      }
      return savedCount;
    },
    [
      canPublish,
      cfg.autoCoverFallback,
      cfg.defaultStatus,
      cfg.goldenHourSchedule,
      cmsArticles,
      todayCountByCat,
      user.displayName,
      user.uid,
    ]
  );

  const handleRunCategory = async (category: CategoryId) => {
    if (runningAll || runningCat) return;
    setRunningCat(category);
    try {
      const doneToday = todayCountByCat.get(category) || 0;
      const needed = Math.max(1, cfg.perCategory - doneToday);
      const count = await runSingleCategory(category, Math.min(3, needed));
      await onRefreshCmsArticles();
      onNotify(
        count > 0
          ? `Đã biên tập & lưu ${count} bài mới vào CMS (${cfg.defaultStatus === 'published' && canPublish ? 'Đã xuất bản' : 'Chờ duyệt'}).`
          : 'Không có bài nguồn mới cho chuyên mục này.'
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Lỗi biên tập tự động.');
    } finally {
      setRunningCat(null);
    }
  };

  const handleRunAllSelected = useCallback(async () => {
    if (runningAll || runningCat) return;
    const targets = cfg.selectedCategories
      .map((cat) => ({
        cat,
        needed: Math.max(0, cfg.perCategory - (todayCountByCat.get(cat) || 0)),
      }))
      .filter((t) => t.needed > 0);

    if (targets.length === 0) {
      onNotify('Các chuyên mục đã chọn đều đã đủ định mức bài biên tập hôm nay.');
      return;
    }

    setRunningAll(true);
    let totalCreated = 0;
    setProgress({ done: 0, total: targets.length, created: 0 });
    try {
      for (let i = 0; i < targets.length; i++) {
        const t = targets[i];
        setRunningCat(t.cat);
        try {
          const saved = await runSingleCategory(t.cat, t.needed);
          totalCreated += saved;
        } catch (err) {
          console.warn(`Auto-editorial skipped ${t.cat}:`, err);
        }
        setProgress({ done: i + 1, total: targets.length, created: totalCreated });
      }
      try {
        localStorage.setItem(AUTO_RAN_DATE_KEY, getTodayKey());
      } catch {
        // ignore
      }
      await onRefreshCmsArticles();
      onNotify(`Hoàn tất biên tập tự động: đã lưu ${totalCreated} bài mới vào CMS.`);
    } finally {
      setRunningCat(null);
      setRunningAll(false);
    }
  }, [
    cfg.perCategory,
    cfg.selectedCategories,
    onNotify,
    onRefreshCmsArticles,
    runSingleCategory,
    runningAll,
    runningCat,
    todayCountByCat,
  ]);

  // Optional daily auto-run when CMS opens
  useEffect(() => {
    if (!cfg.enabled || autoTriggeredRef.current || runningAll || runningCat) return;
    try {
      if (localStorage.getItem(AUTO_RAN_DATE_KEY) === getTodayKey()) return;
    } catch {
      return;
    }
    autoTriggeredRef.current = true;
    void handleRunAllSelected();
  }, [cfg.enabled, handleRunAllSelected, runningAll, runningCat]);

  const toggleCatSelection = (id: CategoryId) => {
    const next = cfg.selectedCategories.includes(id)
      ? cfg.selectedCategories.filter((x) => x !== id)
      : [...cfg.selectedCategories, id];
    if (next.length === 0) return;
    updateCfg({ selectedCategories: next });
  };

  return (
    <div className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="p-5 border-b border-stone-200 dark:border-stone-800 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#B91C1C] dark:text-[#F87171]" />
            <h2 className="font-serif text-lg font-semibold text-stone-950 dark:text-stone-50">
              {lang === 'vi'
                ? 'Biên tập tự động từ nguồn báo (2–3 bài/chuyên mục/ngày)'
                : 'Daily Auto-Editorial Synthesis'}
            </h2>
          </div>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400 max-w-2xl">
            {lang === 'vi'
              ? 'Hệ thống tự tổng hợp tin nóng từ RSS các báo uy tín, biên tập lại thành bài viết mới kèm đầy đủ nguồn trích dẫn, rồi lưu thẳng vào kho Bài viết CMS để bạn chỉnh sửa, duyệt hoặc xuất bản như bài tự viết.'
              : 'Synthesizes fresh newsroom articles from live RSS outlets with full source attribution and saves them directly into CMS Posts for editing, review, or publishing.'}
          </p>
        </div>

        <button
          type="button"
          disabled={runningAll || Boolean(runningCat)}
          onClick={() => void handleRunAllSelected()}
          className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#B91C1C] text-white text-xs font-semibold hover:bg-[#991B1B] disabled:opacity-50 whitespace-nowrap"
        >
          {runningAll ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
          <span>
            {runningAll
              ? `Đang chạy ${progress?.done || 0}/${progress?.total || 0}...`
              : lang === 'vi'
                ? 'Biên tập tự động ngay'
                : 'Run Auto-Editorial'}
          </span>
        </button>
      </div>

      {/* Controls Strip */}
      <div className="px-5 py-3.5 bg-[#FAF8F4] dark:bg-stone-950/60 border-b border-stone-200 dark:border-stone-800 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs">
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={cfg.enabled}
            onChange={(e) => updateCfg({ enabled: e.target.checked })}
            className="rounded border-stone-300 text-[#B91C1C]"
          />
          <span className="font-medium text-stone-800 dark:text-stone-200">
            {lang === 'vi' ? 'Tự chạy mỗi ngày khi mở CMS' : 'Auto-run daily on CMS open'}
          </span>
        </label>

        <div className="inline-flex items-center gap-2">
          <span className="text-stone-500 dark:text-stone-400">
            {lang === 'vi' ? 'Định mức:' : 'Per section:'}
          </span>
          {([2, 3] as const).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => updateCfg({ perCategory: n })}
              className={`px-2.5 py-1 rounded-md border font-medium tabular-nums ${
                cfg.perCategory === n
                  ? 'border-[#141210] dark:border-stone-100 bg-[#141210] dark:bg-stone-100 text-white dark:text-stone-950'
                  : 'border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300'
              }`}
            >
              {n} {lang === 'vi' ? 'bài/ngày' : '/day'}
            </button>
          ))}
        </div>

        <div className="inline-flex items-center gap-2">
          <span className="text-stone-500 dark:text-stone-400">
            {lang === 'vi' ? 'Trạng thái lưu:' : 'Save as:'}
          </span>
          <select
            value={canPublish ? cfg.defaultStatus : 'pending'}
            disabled={!canPublish}
            onChange={(e) =>
              updateCfg({
                defaultStatus: e.target.value === 'published' ? 'published' : 'pending',
              })
            }
            className="h-7 px-2 rounded-md border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs text-stone-800 dark:text-stone-200"
          >
            <option value="pending">{lang === 'vi' ? 'Chờ duyệt (khuyên dùng)' : 'Pending review'}</option>
            {canPublish && <option value="published">{lang === 'vi' ? 'Xuất bản ngay' : 'Publish immediately'}</option>}
          </select>
        </div>

        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={cfg.goldenHourSchedule}
            onChange={(e) => updateCfg({ goldenHourSchedule: e.target.checked })}
            className="rounded border-stone-300 text-[#B91C1C]"
          />
          <Clock className="w-3.5 h-3.5 text-stone-500" />
          <span className="font-medium text-stone-800 dark:text-stone-200">
            {lang === 'vi'
              ? 'Rải khung giờ vàng (07:30 · 11:30 · 17:30 · 20:30)'
              : 'Golden-hour slots (07:30 · 11:30 · 17:30 · 20:30)'}
          </span>
        </label>

        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={cfg.autoCoverFallback}
            onChange={(e) => updateCfg({ autoCoverFallback: e.target.checked })}
            className="rounded border-stone-300 text-[#B91C1C]"
          />
          <ImageIcon className="w-3.5 h-3.5 text-stone-500" />
          <span className="font-medium text-stone-800 dark:text-stone-200">
            {lang === 'vi' ? 'Tự tạo ảnh bìa chuẩn tòa soạn khi thiếu ảnh' : 'Auto editorial cover fallback'}
          </span>
        </label>

        <span className="ml-auto font-mono text-[11px] text-stone-600 dark:text-stone-400 tabular-nums">
          {lang === 'vi' ? `Hôm nay: ${totalToday} bài AI` : `Today: ${totalToday} drafted`}
        </span>
      </div>

      {/* Category Quota Grid */}
      <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {EDITORIAL_CATEGORIES.map((cat) => {
          const count = todayCountByCat.get(cat.id) || 0;
          const met = count >= cfg.perCategory;
          const selected = cfg.selectedCategories.includes(cat.id);
          const isRunning = runningCat === cat.id;

          return (
            <div
              key={cat.id}
              className={`rounded-xl border p-3 flex items-center justify-between gap-2 transition-colors ${
                selected
                  ? 'border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900'
                  : 'border-stone-200/60 dark:border-stone-800/60 bg-stone-50/60 dark:bg-stone-950/40 opacity-65'
              }`}
            >
              <label className="flex items-center gap-2.5 min-w-0 cursor-pointer flex-1">
                <input
                  type="checkbox"
                  checked={selected}
                  onChange={() => toggleCatSelection(cat.id)}
                  className="rounded border-stone-300 text-[#B91C1C]"
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate">
                    {lang === 'vi' ? cat.labelVi : cat.labelEn}
                  </div>
                  <div
                    className={`font-mono text-[10.5px] tabular-nums ${
                      met
                        ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                        : 'text-stone-500 dark:text-stone-400'
                    }`}
                  >
                    {met ? '✓ ' : ''}
                    {count}/{cfg.perCategory} {lang === 'vi' ? 'bài hôm nay' : 'today'}
                  </div>
                </div>
              </label>

              <button
                type="button"
                disabled={runningAll || Boolean(runningCat)}
                onClick={() => void handleRunCategory(cat.id)}
                className="px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 text-[11px] font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {isRunning ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#B91C1C]" />
                ) : lang === 'vi' ? (
                  'Biên tập'
                ) : (
                  'Draft'
                )}
              </button>
            </div>
          );
        })}
      </div>

      {/* Recent Logs */}
      {recentLogs.length > 0 && (
        <div className="px-5 pb-5 border-t border-stone-200 dark:border-stone-800 pt-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{lang === 'vi' ? 'Bài vừa biên tập xong' : 'Recently drafted'}</span>
            </h3>
            <button
              type="button"
              onClick={onJumpToPosts}
              className="text-xs font-semibold text-[#B91C1C] dark:text-[#F87171] hover:underline"
            >
              {lang === 'vi' ? 'Mở danh sách Bài viết để duyệt →' : 'Open Posts to review →'}
            </button>
          </div>
          <div className="divide-y divide-stone-200/70 dark:divide-stone-800/70">
            {recentLogs.slice(0, 8).map((log) => (
              <div key={log.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <div className="font-medium text-stone-900 dark:text-stone-100 truncate">
                    {log.titleVi}
                  </div>
                  <div className="text-[11px] text-stone-500 dark:text-stone-400 font-mono tabular-nums">
                    {log.sourceName}
                    {log.slotLabel ? ` · Khung ${log.slotLabel}` : ''}
                    {` · Chất lượng ${log.qualityScore}/100`}
                    {log.isDuplicate ? ' · Nghi trùng bài' : ''}
                  </div>
                </div>
                <span
                  className={`text-[10.5px] font-semibold whitespace-nowrap ${
                    log.isDuplicate
                      ? 'text-red-700 dark:text-red-400'
                      : log.status === 'published'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {log.isDuplicate
                    ? 'Cần kiểm tra'
                    : log.status === 'published'
                      ? 'Đã đăng'
                      : 'Chờ duyệt'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

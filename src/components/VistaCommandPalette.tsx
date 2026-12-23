import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Compass,
  FileText,
  GitBranch,
  Globe,
  Moon,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  Sunrise,
  TrendingUp,
  X,
} from 'lucide-react';
import type { Lang, NewsArticle } from '../types';

export type VistaCommandAction =
  | 'home'
  | 'myday'
  | 'events'
  | 'radar'
  | 'workspace'
  | 'assistant'
  | 'policies'
  | 'cms'
  | 'library'
  | 'toggle-lang'
  | 'toggle-theme';

interface VistaCommandPaletteProps {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  darkMode: boolean;
  articles: NewsArticle[];
  onNavigate: (action: VistaCommandAction) => void;
  onSelectArticle: (article: NewsArticle) => void;
}

export const VistaCommandPalette: React.FC<VistaCommandPaletteProps> = ({
  open,
  onClose,
  lang,
  darkMode,
  articles,
  onNavigate,
  onSelectArticle,
}) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const commands = useMemo(
    () => [
      { id: 'myday' as const, vi: 'Ngày của tôi (My Day)', en: 'My Day Briefing', icon: Sunrise },
      { id: 'events' as const, vi: 'Đồ thị sự kiện (Event Graph)', en: 'Event Intelligence Graph', icon: GitBranch },
      { id: 'radar' as const, vi: 'Business Radar (10 mẫu ngành)', en: 'Business Radar (10 templates)', icon: TrendingUp },
      { id: 'assistant' as const, vi: 'VISTA Ask & Trust Lens', en: 'VISTA Ask & Trust Lens', icon: Sparkles },
      { id: 'workspace' as const, vi: 'Research Studio (Ghi chú & Xuất CSV/MD)', en: 'Research Studio (Notes & Export)', icon: FileText },
      { id: 'home' as const, vi: 'Discover — Trang chủ tin tức', en: 'Discover — News Feed', icon: Compass },
      { id: 'policies' as const, vi: 'Chính sách, Quyền riêng tư & Khiếu nại', en: 'Policies, Privacy & Complaints', icon: ShieldCheck },
      { id: 'cms' as const, vi: 'Control Center / CMS', en: 'Control Center / CMS', icon: ShieldCheck },
      {
        id: 'toggle-lang' as const,
        vi: 'Chuyển ngôn ngữ VI / EN',
        en: 'Switch Language VI / EN',
        icon: Globe,
      },
      {
        id: 'toggle-theme' as const,
        vi: darkMode ? 'Chuyển giao diện Sáng' : 'Chuyển giao diện Tối',
        en: darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode',
        icon: darkMode ? Sun : Moon,
      },
    ],
    [darkMode],
  );

  const normalized = query.trim().toLowerCase();
  const filteredCommands = useMemo(() => {
    if (!normalized) return commands;
    return commands.filter((c) => `${c.vi} ${c.en} ${c.id}`.toLowerCase().includes(normalized));
  }, [commands, normalized]);

  const matchingArticles = useMemo(() => {
    if (normalized.length < 2) return [];
    return articles
      .filter((a) => `${a.titleVi} ${a.titleEn} ${a.sourceName}`.toLowerCase().includes(normalized))
      .slice(0, 6);
  }, [articles, normalized]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-start justify-center pt-16 sm:pt-24 px-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'en' ? 'Command Palette' : 'Bảng điều hướng nhanh'}
    >
      <div
        className="w-full max-w-xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl shadow-2xl overflow-hidden tm24-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-stone-200 dark:border-stone-800">
          <Search className="w-4 h-4 text-stone-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              lang === 'en'
                ? 'Jump to module or search headlines...'
                : 'Chuyển nhanh tính năng hoặc tìm bài viết...'
            }
            className="flex-1 text-sm bg-transparent text-stone-900 dark:text-stone-100 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-2 space-y-3">
          {filteredCommands.length > 0 && (
            <div>
              <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-widest text-stone-400">
                {lang === 'en' ? 'Quick Navigation' : 'Điều hướng nhanh'}
              </div>
              {filteredCommands.map((cmd) => {
                const Icon = cmd.icon;
                return (
                  <button
                    key={cmd.id}
                    type="button"
                    onClick={() => {
                      onNavigate(cmd.id);
                      onClose();
                    }}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 text-sm text-left text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-md cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 text-[#B91C1C] shrink-0" />
                      <span className="truncate">{lang === 'en' ? cmd.en : cmd.vi}</span>
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                  </button>
                );
              })}
            </div>
          )}

          {matchingArticles.length > 0 && (
            <div>
              <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-widest text-stone-400">
                {lang === 'en' ? 'Matching Stories' : 'Bài viết liên quan'}
              </div>
              {matchingArticles.map((art) => (
                <button
                  key={art.id}
                  type="button"
                  onClick={() => {
                    onSelectArticle(art);
                    onClose();
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-md cursor-pointer"
                >
                  <div className="text-[11px] text-stone-500 dark:text-stone-400">{art.sourceName}</div>
                  <div className="text-sm text-stone-900 dark:text-stone-100 line-clamp-1">
                    {lang === 'en' && art.titleEn ? art.titleEn : art.titleVi}
                  </div>
                </button>
              ))}
            </div>
          )}

          {filteredCommands.length === 0 && matchingArticles.length === 0 && (
            <div className="px-3 py-6 text-center text-xs text-stone-500">
              {lang === 'en' ? 'No matching commands or articles.' : 'Không tìm thấy lệnh hoặc bài viết phù hợp.'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

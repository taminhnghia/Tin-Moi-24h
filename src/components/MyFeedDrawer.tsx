import React, { useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { CATEGORIES, CategoryId, Lang } from '../types';
import { MyFeedPreferences } from '../lib/readerPreferences';

interface MyFeedDrawerProps {
  lang: Lang;
  preferences: MyFeedPreferences;
  availableSources: string[];
  matchingCount: number;
  onChange: (next: MyFeedPreferences) => void;
  onClose: () => void;
}

const SUGGESTED_KEYWORDS_VI = ['AI', 'Giá vàng', 'Bóng đá', 'Bất động sản', 'Chứng khoán', 'Xe điện'];
const SUGGESTED_KEYWORDS_EN = ['AI', 'Gold', 'Football', 'Real Estate', 'Stock Market', 'EV'];

export const MyFeedDrawer: React.FC<MyFeedDrawerProps> = ({
  lang,
  preferences,
  availableSources,
  matchingCount,
  onChange,
  onClose,
}) => {
  const [keywordInput, setKeywordInput] = useState('');

  const toggleCategory = (catId: CategoryId) => {
    const exists = preferences.categories.includes(catId);
    const nextCats = exists
      ? preferences.categories.filter((c) => c !== catId)
      : [...preferences.categories, catId];
    onChange({ ...preferences, categories: nextCats });
  };

  const toggleSource = (src: string) => {
    const exists = preferences.sources.includes(src);
    const nextSources = exists
      ? preferences.sources.filter((s) => s !== src)
      : [...preferences.sources, src];
    onChange({ ...preferences, sources: nextSources });
  };

  const addKeyword = (raw: string) => {
    const cleaned = raw.trim().slice(0, 32);
    if (!cleaned) return;
    if (preferences.keywords.some((k) => k.toLowerCase() === cleaned.toLowerCase())) {
      setKeywordInput('');
      return;
    }
    onChange({ ...preferences, keywords: [...preferences.keywords, cleaned].slice(0, 12) });
    setKeywordInput('');
  };

  const removeKeyword = (kw: string) => {
    onChange({
      ...preferences,
      keywords: preferences.keywords.filter((k) => k !== kw),
    });
  };

  const suggested = lang === 'vi' ? SUGGESTED_KEYWORDS_VI : SUGGESTED_KEYWORDS_EN;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'vi' ? 'Tùy chỉnh Trang nhất của tôi' : 'Customize My Feed'}
      className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="w-full max-w-xl rounded-2xl border border-stone-200 dark:border-stone-800 bg-[#F9F8F6] dark:bg-stone-950 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="px-6 py-4 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between gap-4 bg-white dark:bg-stone-900">
          <div>
            <h2 className="font-serif text-xl font-semibold text-stone-950 dark:text-stone-50">
              {lang === 'vi' ? 'Theo dõi chủ đề & báo yêu thích' : 'Customize My Feed'}
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              {lang === 'vi'
                ? 'Chọn chuyên mục, tờ báo hoặc từ khóa để tạo dòng tin cá nhân hóa.'
                : 'Follow categories, newspapers, or keywords for your personalized front page.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'vi' ? 'Đóng' : 'Close'}
            className="p-2 rounded-lg text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          {/* 1. Categories */}
          <div>
            <h3 className="text-xs font-semibold text-stone-800 dark:text-stone-200 mb-2.5">
              {lang === 'vi' ? 'Chuyên mục quan tâm' : 'Followed Categories'}
            </h3>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.filter((c) => c.id !== 'all').map((cat) => {
                const catId = cat.id as CategoryId;
                const active = preferences.categories.includes(catId);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => toggleCategory(catId)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'border-red-700 bg-red-700 text-white'
                        : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 hover:border-stone-400'
                    }`}
                  >
                    {active && <Check className="w-3 h-3" />}
                    <span>{lang === 'vi' ? cat.labelVi : cat.labelEn}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Newspaper Sources */}
          {availableSources.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-stone-800 dark:text-stone-200 mb-2.5">
                {lang === 'vi' ? 'Đầu báo yêu thích' : 'Favorite Newspapers'}
              </h3>
              <div className="flex flex-wrap gap-2">
                {availableSources.map((src) => {
                  const active = preferences.sources.includes(src);
                  return (
                    <button
                      key={src}
                      type="button"
                      onClick={() => toggleSource(src)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'border-stone-900 dark:border-stone-100 bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                          : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 hover:border-stone-400'
                      }`}
                    >
                      {active && <Check className="w-3 h-3" />}
                      <span>{src}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3. Custom Keywords */}
          <div>
            <h3 className="text-xs font-semibold text-stone-800 dark:text-stone-200 mb-2.5">
              {lang === 'vi' ? 'Từ khóa theo dõi riêng' : 'Custom Keywords'}
            </h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                addKeyword(keywordInput);
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={keywordInput}
                onChange={(e) => setKeywordInput(e.target.value)}
                placeholder={lang === 'vi' ? 'VD: giá vàng, AI, bóng đá...' : 'e.g. AI, gold, Vietnam...'}
                className="flex-1 h-10 px-3 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-red-700/30"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 h-10 px-3.5 rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-xs font-semibold hover:opacity-90 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{lang === 'vi' ? 'Thêm' : 'Add'}</span>
              </button>
            </form>

            {preferences.keywords.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {preferences.keywords.map((kw) => (
                  <button
                    key={kw}
                    type="button"
                    onClick={() => removeKeyword(kw)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-red-700/30 bg-red-50 dark:bg-red-950/40 text-xs font-medium text-red-800 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/70"
                  >
                    <span>#{kw}</span>
                    <X className="w-3 h-3" />
                  </button>
                ))}
              </div>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
              <span>{lang === 'vi' ? 'Gợi ý nhanh:' : 'Quick add:'}</span>
              {suggested.map((kw) => (
                <button
                  key={kw}
                  type="button"
                  onClick={() => addKeyword(kw)}
                  className="underline hover:text-red-700 dark:hover:text-red-400"
                >
                  +{kw}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 flex items-center justify-between gap-4">
          <span className="text-xs text-stone-600 dark:text-stone-400 tabular-nums">
            {lang === 'vi'
              ? `Đang khớp ${matchingCount} bài viết mới nhất`
              : `${matchingCount} matching stories available`}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-5 rounded-lg bg-red-700 text-white text-xs font-semibold hover:bg-red-800 transition-colors"
          >
            {lang === 'vi' ? 'Áp dụng & Xem tin' : 'Apply & View Feed'}
          </button>
        </div>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { Bookmark, Clock, CloudOff, Trash2 } from 'lucide-react';
import { CATEGORIES, Lang, NewsArticle, ReadingHistoryRecord } from '../types';
import { formatRelativeTime, t } from '../lib/i18n';
import { EditorialImage } from './EditorialImage';

interface LibraryViewProps {
  lang: Lang;
  history: ReadingHistoryRecord[];
  offlineArticles: Record<string, NewsArticle>;
  allArticles: NewsArticle[];
  onOpenArticle: (article: NewsArticle) => void;
  onRemoveOffline: (articleId: string) => void;
  onClearLocalHistory: () => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  lang,
  history,
  offlineArticles,
  allArticles,
  onOpenArticle,
  onRemoveOffline,
  onClearLocalHistory,
}) => {
  const [activeTab, setActiveTab] = useState<'history' | 'bookmarks' | 'offline'>('history');

  const offlineList = Object.values(offlineArticles);
  const bookmarkedList = history.filter((h) => h.isBookmarked);

  const openFromRecord = (record: ReadingHistoryRecord) => {
    const found =
      offlineArticles[record.articleId] ||
      allArticles.find((a) => a.id === record.articleId);
    if (found) {
      onOpenArticle(found);
      return;
    }
    onOpenArticle({
      id: record.articleId,
      titleVi: record.titleVi,
      titleEn: record.titleEn,
      summaryVi: record.titleVi,
      summaryEn: record.titleEn || record.titleVi,
      contentVi: record.titleVi,
      contentEn: record.titleEn || record.titleVi,
      category: record.category,
      sourceName: record.sourceName,
      sourceUrl: '',
      imageUrl: record.imageUrl,
      tags: [record.sourceName],
      status: 'published',
      isBreaking: false,
      isFeatured: false,
      aiClassified: false,
      authorId: 'system',
      authorName: record.sourceName,
      viewsCount: 1,
      publishedAt: record.readAt,
      origin: 'rss',
    });
  };

  const getCatName = (catId: string) => {
    const c = CATEGORIES.find((x) => x.id === catId);
    return lang === 'vi' ? c?.labelVi || catId : c?.labelEn || catId;
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 pb-24 md:pb-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-stone-200 dark:border-stone-800">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-stone-950 dark:text-stone-50">
            {t(lang, 'navLibrary')}
          </h1>
          <p className="mt-1.5 text-sm text-stone-500 dark:text-stone-400">
            {lang === 'vi'
              ? 'Đồng bộ lịch sử đọc trên tài khoản Google và lưu trữ bài báo đọc ngay cả khi không có mạng.'
              : 'Synced reading history across devices and full offline articles stored on your device.'}
          </p>
        </div>

        {activeTab === 'history' && history.length > 0 && (
          <button
            type="button"
            onClick={onClearLocalHistory}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-500 hover:text-red-700 dark:hover:text-red-400 whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t(lang, 'clearHistory')}</span>
          </button>
        )}
      </div>

      {/* Segmented filter control */}
      <div className="mt-6 inline-flex items-center gap-1 p-1 rounded-xl bg-stone-200/70 dark:bg-stone-900 border border-stone-200 dark:border-stone-800">
        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
            activeTab === 'history'
              ? 'bg-white dark:bg-stone-800 text-stone-950 dark:text-stone-50 shadow-sm'
              : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>{t(lang, 'historyTab')}</span>
          <span className="font-mono tabular-nums opacity-70">{history.length}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('bookmarks')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
            activeTab === 'bookmarks'
              ? 'bg-white dark:bg-stone-800 text-stone-950 dark:text-stone-50 shadow-sm'
              : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
          }`}
        >
          <Bookmark className="w-3.5 h-3.5" />
          <span>{t(lang, 'bookmarksTab')}</span>
          <span className="font-mono tabular-nums opacity-70">{bookmarkedList.length}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('offline')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
            activeTab === 'offline'
              ? 'bg-white dark:bg-stone-800 text-stone-950 dark:text-stone-50 shadow-sm'
              : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
          }`}
        >
          <CloudOff className="w-3.5 h-3.5" />
          <span>{t(lang, 'offlineTab')}</span>
          <span className="font-mono tabular-nums opacity-70">{offlineList.length}</span>
        </button>
      </div>

      {/* Tab Content */}
      <div className="mt-8">
        {activeTab === 'offline' ? (
          offlineList.length === 0 ? (
            <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-10 text-center">
              <p className="text-sm text-stone-500 dark:text-stone-400">{t(lang, 'emptyLibrary')}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {offlineList.map((art) => (
                <div
                  key={art.id}
                  className="group border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 rounded-2xl overflow-hidden flex flex-col justify-between"
                >
                  <button
                    type="button"
                    onClick={() => onOpenArticle(art)}
                    className="text-left flex-1 flex flex-col"
                  >
                    <div className="aspect-[16/10] w-full overflow-hidden bg-stone-100 dark:bg-stone-800">
                      <EditorialImage
                        src={art.imageUrl}
                        alt={art.titleVi}
                        category={art.category}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </div>
                    <div className="p-5 flex-1 flex flex-col">
                      <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                          {lang === 'vi' ? 'Ngoại tuyến' : 'Offline Ready'}
                        </span>
                        <span>·</span>
                        <span>{art.sourceName}</span>
                        <span>·</span>
                        <span>{getCatName(art.category)}</span>
                      </div>
                      <h3 className="mt-2 font-serif text-lg font-semibold text-stone-950 dark:text-stone-50 leading-snug group-hover:text-red-700 dark:group-hover:text-red-400 transition-colors line-clamp-2">
                        {lang === 'en' ? art.titleEn || art.titleVi : art.titleVi}
                      </h3>
                      <p className="mt-2 text-xs text-stone-600 dark:text-stone-400 line-clamp-2">
                        {lang === 'en' ? art.summaryEn || art.summaryVi : art.summaryVi}
                      </p>
                    </div>
                  </button>
                  <div className="px-5 py-3 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between text-xs">
                    <span className="text-stone-400 tabular-nums">
                      {formatRelativeTime(art.publishedAt, lang)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRemoveOffline(art.id)}
                      className="text-stone-500 hover:text-red-700 dark:hover:text-red-400 font-medium"
                    >
                      {lang === 'vi' ? 'Gỡ khỏi máy' : 'Remove'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : (
          (() => {
            const list = activeTab === 'bookmarks' ? bookmarkedList : history;
            if (list.length === 0) {
              return (
                <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-10 text-center">
                  <p className="text-sm text-stone-500 dark:text-stone-400">{t(lang, 'emptyLibrary')}</p>
                </div>
              );
            }
            return (
              <div className="divide-y divide-stone-200 dark:divide-stone-800 border-t border-b border-stone-200 dark:border-stone-800">
                {list.map((rec) => (
                  <button
                    key={rec.articleId}
                    type="button"
                    onClick={() => openFromRecord(rec)}
                    className="w-full py-4 flex items-center gap-4 text-left hover:bg-stone-100/70 dark:hover:bg-stone-900/60 px-2 rounded-xl transition-colors"
                  >
                    <div className="w-24 h-16 sm:w-32 sm:h-20 rounded-xl overflow-hidden bg-stone-200 dark:bg-stone-800 shrink-0">
                      <EditorialImage src={rec.imageUrl} alt={rec.titleVi} category={rec.category} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                        <span className="font-medium text-red-700 dark:text-red-400">
                          {getCatName(rec.category)}
                        </span>
                        <span>·</span>
                        <span>{rec.sourceName}</span>
                        <span>·</span>
                        <span className="tabular-nums">{formatRelativeTime(rec.readAt, lang)}</span>
                        {rec.savedOffline && (
                          <>
                            <span>·</span>
                            <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                              {lang === 'vi' ? 'Có ngoại tuyến' : 'Offline'}
                            </span>
                          </>
                        )}
                      </div>
                      <h3 className="mt-1.5 font-serif text-base sm:text-lg font-semibold text-stone-900 dark:text-stone-100 line-clamp-2">
                        {lang === 'en' ? rec.titleEn || rec.titleVi : rec.titleVi}
                      </h3>
                    </div>
                  </button>
                ))}
              </div>
            );
          })()
        )}
      </div>
    </section>
  );
};

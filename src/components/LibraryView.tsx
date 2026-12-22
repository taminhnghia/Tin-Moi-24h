import React, { useState } from 'react';
import { Bookmark, BookOpen, Check, Clock, CloudOff, Copy, Download, Flame, FolderPlus, Quote, ShieldCheck, Trash2 } from 'lucide-react';
import { CATEGORIES, CategoryId, Lang, NewsArticle, ReadingHistoryRecord } from '../types';
import { formatRelativeTime, t } from '../lib/i18n';
import { ReadingStreakState, SavedCollectionsState } from '../lib/readerPreferences';
import {
  HIGHLIGHT_COLOR_META,
  HighlightColor,
  SavedQuoteItem,
} from '../lib/savedQuotes';
import { clearLocalUserData, exportLocalUserDataJson } from '../lib/vistaPlatform';
import { EditorialImage } from './EditorialImage';

interface LibraryViewProps {
  lang: Lang;
  history: ReadingHistoryRecord[];
  offlineArticles: Record<string, NewsArticle>;
  allArticles: NewsArticle[];
  streak: ReadingStreakState;
  collections: SavedCollectionsState;
  vocabCount?: number;
  onOpenFlashcards?: () => void;
  savedQuotes?: SavedQuoteItem[];
  onRemoveSavedQuote?: (id: string) => void;
  onUpdateSavedQuote?: (id: string, patch: { color?: HighlightColor; note?: string }) => void;
  onAssignFolder: (articleId: string, folderId: string) => void;
  onCreateFolder: (name: string) => void;
  onOpenArticle: (article: NewsArticle) => void;
  onRemoveOffline: (articleId: string) => void;
  onClearLocalHistory: () => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  lang,
  history,
  offlineArticles,
  allArticles,
  streak,
  collections,
  vocabCount = 0,
  onOpenFlashcards,
  savedQuotes = [],
  onRemoveSavedQuote,
  onUpdateSavedQuote,
  onAssignFolder,
  onCreateFolder,
  onOpenArticle,
  onRemoveOffline,
  onClearLocalHistory,
}) => {
  const [activeTab, setActiveTab] = useState<'history' | 'bookmarks' | 'offline' | 'quotes'>('history');
  const [copiedQuoteId, setCopiedQuoteId] = useState<string | null>(null);
  const [editingQuoteId, setEditingQuoteId] = useState<string | null>(null);
  const [draftQuoteNote, setDraftQuoteNote] = useState<string>('');
  const [selectedFolderId, setSelectedFolderId] = useState<string>('all');
  const [newFolderName, setNewFolderName] = useState('');
  const [showNewFolderForm, setShowNewFolderForm] = useState(false);

  const offlineList = Object.values(offlineArticles);
  const bookmarkedList = history.filter((h) => h.isBookmarked);
  const filteredBookmarks =
    selectedFolderId === 'all'
      ? bookmarkedList
      : bookmarkedList.filter((b) => (collections.articleFolderMap[b.articleId] || 'read-later') === selectedFolderId);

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

  const todayCount = streak.todayArticleIds.length;
  const goalPct = Math.min(100, Math.round((todayCount / Math.max(1, streak.dailyGoal)) * 100));

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-4 sm:py-6 pb-24 md:pb-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-stone-200 dark:border-stone-800">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-stone-950 dark:text-stone-50">
            {t(lang, 'navLibrary')}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-stone-500 dark:text-stone-400">
            {lang === 'vi'
              ? 'Chuỗi đọc mỗi ngày, tủ bài lưu theo thư mục, thẻ từ vựng EN và kho ngoại tuyến.'
              : 'Daily reading streak, organized bookmark folders, EN flashcards, and offline vault.'}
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

      {/* Compact Streak + Goal + Bilingual Flashcards Strip */}
      <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4">
          <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
            <span>{lang === 'vi' ? 'Chuỗi đọc liên tiếp' : 'Current Streak'}</span>
            <Flame className="w-4 h-4 text-red-700 dark:text-red-400" />
          </div>
          <p className="mt-1.5 font-serif text-2xl font-semibold text-stone-950 dark:text-stone-50 tabular-nums">
            {streak.currentStreak}{' '}
            <span className="text-sm font-sans font-normal text-stone-500 dark:text-stone-400">
              {lang === 'vi' ? 'ngày' : streak.currentStreak === 1 ? 'day' : 'days'}
            </span>
          </p>
          <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400 tabular-nums">
            {lang === 'vi'
              ? `Kỷ lục cao nhất: ${streak.longestStreak} ngày`
              : `Best record: ${streak.longestStreak} days`}
          </p>
        </div>

        <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {lang === 'vi' ? 'Mục tiêu hôm nay' : "Today's Goal"}
              </p>
              <p className="mt-1 font-serif text-xl font-semibold text-stone-950 dark:text-stone-50 tabular-nums">
                {todayCount} / {streak.dailyGoal}{' '}
                <span className="text-xs font-sans font-normal text-stone-500 dark:text-stone-400">
                  {lang === 'vi' ? 'bài' : 'stories'}
                </span>
              </p>
            </div>
            <span className="font-mono text-sm font-semibold text-red-700 dark:text-red-400 tabular-nums">
              {goalPct}%
            </span>
          </div>
          <div className="mt-2.5 h-1.5 w-full rounded-full bg-stone-200 dark:bg-stone-800 overflow-hidden">
            <div
              className="h-full bg-red-700 dark:bg-red-500 transition-all duration-300"
              style={{ width: `${goalPct}%` }}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenFlashcards}
          className="text-left rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 hover:border-red-700/50 p-4 flex flex-col justify-between transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
            <span>{lang === 'vi' ? 'Từ vựng Báo Song ngữ' : 'News Vocab Deck'}</span>
            <BookOpen className="w-4 h-4 text-red-700 dark:text-red-400" />
          </div>
          <p className="mt-1.5 font-serif text-2xl font-semibold text-stone-950 dark:text-stone-50 tabular-nums">
            {vocabCount}{' '}
            <span className="text-sm font-sans font-normal text-stone-500 dark:text-stone-400">
              {lang === 'vi' ? 'thẻ Flashcard' : 'cards'}
            </span>
          </p>
          <p className="mt-0.5 text-xs font-medium text-red-700 dark:text-red-400">
            {lang === 'vi' ? 'Mở bộ thẻ ôn tập →' : 'Study flashcards →'}
          </p>
        </button>
      </div>

      {/* Segmented filter control */}
      <div className="mt-4 inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-stone-200/70 dark:bg-stone-900 border border-stone-200 dark:border-stone-800">
        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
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
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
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
          onClick={() => setActiveTab('quotes')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
            activeTab === 'quotes'
              ? 'bg-white dark:bg-stone-800 text-stone-950 dark:text-stone-50 shadow-sm'
              : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
          }`}
        >
          <Quote className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171]" />
          <span>{lang === 'vi' ? 'Trích dẫn' : 'Quotes'}</span>
          <span className="font-mono tabular-nums opacity-70">{savedQuotes.length}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('offline')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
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

      {/* Saved Collection Folders Bar (Bookmarks Tab) */}
      {activeTab === 'bookmarks' && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedFolderId('all')}
              className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                selectedFolderId === 'all'
                  ? 'border-stone-900 dark:border-stone-100 bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                  : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300'
              }`}
            >
              {lang === 'vi' ? 'Tất cả thư mục' : 'All Folders'} ({bookmarkedList.length})
            </button>
            {collections.folders.map((folder) => {
              const count = bookmarkedList.filter(
                (b) => (collections.articleFolderMap[b.articleId] || 'read-later') === folder.id
              ).length;
              const active = selectedFolderId === folder.id;
              return (
                <button
                  key={folder.id}
                  type="button"
                  onClick={() => setSelectedFolderId(folder.id)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'border-red-700 bg-red-700 text-white'
                      : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 hover:border-stone-400'
                  }`}
                >
                  {lang === 'vi' ? folder.nameVi : folder.nameEn} ({count})
                </button>
              );
            })}
          </div>

          {showNewFolderForm ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (newFolderName.trim()) {
                  onCreateFolder(newFolderName.trim());
                  setNewFolderName('');
                  setShowNewFolderForm(false);
                }
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder={lang === 'vi' ? 'Tên thư mục mới...' : 'New folder name...'}
                className="h-9 px-3 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-red-700/30"
              />
              <button
                type="submit"
                className="h-9 px-3 rounded-lg bg-red-700 text-white text-xs font-semibold hover:bg-red-800 whitespace-nowrap"
              >
                {lang === 'vi' ? 'Tạo' : 'Create'}
              </button>
              <button
                type="button"
                onClick={() => setShowNewFolderForm(false)}
                className="h-9 px-2.5 text-xs text-stone-500 hover:text-stone-900 dark:hover:text-stone-100"
              >
                {lang === 'vi' ? 'Hủy' : 'Cancel'}
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setShowNewFolderForm(true)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-400 hover:underline whitespace-nowrap"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Thêm thư mục mới' : 'New Folder'}</span>
            </button>
          )}
        </div>
      )}

      {/* Tab Content */}
      <div className="mt-6">
        {activeTab === 'quotes' ? (
          savedQuotes.length === 0 ? (
            <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-10 text-center space-y-2">
              <Quote className="w-6 h-6 mx-auto text-stone-400" />
              <p className="text-sm text-stone-600 dark:text-stone-300 font-medium">
                {lang === 'vi' ? 'Chưa có câu trích dẫn nào được lưu.' : 'No saved quotes yet.'}
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {lang === 'vi'
                  ? 'Khi đọc bài viết, rê chuột hoặc chạm vào đoạn hay và bấm "Lưu trích dẫn" để cất vào sổ tay.'
                  : 'While reading any article, click "Save highlight" under a paragraph to keep it here.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {savedQuotes.map((q) => {
                const matchedArticle =
                  offlineArticles[q.articleId] || allArticles.find((a) => a.id === q.articleId);
                const colorMeta = HIGHLIGHT_COLOR_META[q.color || 'amber'];
                const isEditing = editingQuoteId === q.id;
                return (
                  <div
                    key={q.id}
                    className={`rounded-2xl border border-stone-200 dark:border-stone-800 p-5 flex flex-col justify-between gap-4 ${colorMeta.bgClass}`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11px] text-stone-500 dark:text-stone-400">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#B91C1C] dark:text-[#F87171]">
                          <span className={`w-2 h-2 rounded-full ${colorMeta.dotClass}`} />
                          {getCatName(q.articleCategory)} · {q.sourceName}
                        </span>
                        <span className="tabular-nums">{formatRelativeTime(q.savedAt, lang)}</span>
                      </div>
                      <blockquote className="mt-2.5 font-serif text-base leading-relaxed text-stone-900 dark:text-stone-100">
                        “{q.text}”
                      </blockquote>

                      {isEditing ? (
                        <div className="mt-3 flex items-center gap-1.5">
                          <input
                            type="text"
                            value={draftQuoteNote}
                            onChange={(e) => setDraftQuoteNote(e.target.value)}
                            placeholder={lang === 'vi' ? 'Ghi chú cá nhân...' : 'Personal note...'}
                            className="flex-1 h-8 px-2.5 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs text-stone-900 dark:text-stone-100"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateSavedQuote?.(q.id, { note: draftQuoteNote.trim() });
                              setEditingQuoteId(null);
                            }}
                            className="h-8 px-2.5 rounded-lg bg-[#141210] dark:bg-stone-100 text-white dark:text-stone-950 text-xs font-medium"
                          >
                            {lang === 'vi' ? 'Lưu' : 'Save'}
                          </button>
                        </div>
                      ) : q.note ? (
                        <p className="mt-2.5 pt-2 border-t border-stone-300/60 dark:border-stone-700/60 text-xs text-stone-700 dark:text-stone-300">
                          <span className="font-semibold text-stone-900 dark:text-stone-100">
                            {lang === 'vi' ? 'Ghi chú: ' : 'Note: '}
                          </span>
                          {q.note}
                        </p>
                      ) : null}

                      {onUpdateSavedQuote && !isEditing && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingQuoteId(q.id);
                            setDraftQuoteNote(q.note || '');
                          }}
                          className="mt-2 text-[11px] font-medium text-stone-500 dark:text-stone-400 hover:text-[#B91C1C] dark:hover:text-[#F87171]"
                        >
                          {q.note
                            ? lang === 'vi'
                              ? 'Sửa ghi chú'
                              : 'Edit note'
                            : lang === 'vi'
                              ? '+ Thêm ghi chú'
                              : '+ Add note'}
                        </button>
                      )}
                    </div>
                    <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (matchedArticle) {
                            onOpenArticle(matchedArticle);
                          } else {
                            openFromRecord({
                              articleId: q.articleId,
                              titleVi: q.articleTitle,
                              titleEn: q.articleTitle,
                              category: (CATEGORIES.some((c) => c.id === q.articleCategory)
                                ? q.articleCategory
                                : 'thoi-su') as CategoryId,
                              sourceName: q.sourceName,
                              imageUrl: '',
                              readAt: q.savedAt,
                              isBookmarked: false,
                              savedOffline: false,
                            });
                          }
                        }}
                        className="text-xs font-medium text-stone-600 dark:text-stone-300 hover:text-[#B91C1C] dark:hover:text-[#F87171] truncate text-left"
                      >
                        — {q.articleTitle}
                      </button>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(`"${q.text}" — ${q.articleTitle} (${q.sourceName})`);
                              setCopiedQuoteId(q.id);
                              window.setTimeout(() => setCopiedQuoteId(null), 1800);
                            } catch {
                              // ignore
                            }
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-stone-200 dark:border-stone-800 text-[11px] font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800"
                        >
                          {copiedQuoteId === q.id ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>{copiedQuoteId === q.id ? (lang === 'vi' ? 'Đã copy' : 'Copied') : 'Copy'}</span>
                        </button>
                        {onRemoveSavedQuote && (
                          <button
                            type="button"
                            onClick={() => onRemoveSavedQuote(q.id)}
                            aria-label="Remove quote"
                            className="p-1.5 rounded-lg text-stone-400 hover:text-red-700 dark:hover:text-red-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : activeTab === 'offline' ? (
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
            const list = activeTab === 'bookmarks' ? filteredBookmarks : history;
            if (list.length === 0) {
              return (
                <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-10 text-center">
                  <p className="text-sm text-stone-500 dark:text-stone-400">{t(lang, 'emptyLibrary')}</p>
                </div>
              );
            }
            return (
              <div className="divide-y divide-stone-200 dark:divide-stone-800 border-t border-b border-stone-200 dark:border-stone-800">
                {list.map((rec) => {
                  const assignedFolder = collections.articleFolderMap[rec.articleId] || 'read-later';
                  return (
                    <div
                      key={rec.articleId}
                      className="py-4 flex flex-col sm:flex-row sm:items-center gap-4 hover:bg-stone-100/70 dark:hover:bg-stone-900/60 px-2 rounded-xl transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => openFromRecord(rec)}
                        className="flex items-center gap-4 text-left flex-1 min-w-0"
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

                      {activeTab === 'bookmarks' && (
                        <div className="sm:shrink-0 flex items-center gap-2 pl-0 sm:pl-2">
                          <label className="sr-only" htmlFor={`folder-${rec.articleId}`}>
                            {lang === 'vi' ? 'Chọn thư mục' : 'Choose folder'}
                          </label>
                          <select
                            id={`folder-${rec.articleId}`}
                            value={assignedFolder}
                            onChange={(e) => onAssignFolder(rec.articleId, e.target.value)}
                            className="h-9 px-2.5 rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-xs text-stone-700 dark:text-stone-200"
                          >
                            {collections.folders.map((f) => (
                              <option key={f.id} value={f.id}>
                                {lang === 'vi' ? f.nameVi : f.nameEn}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })()
        )}
      </div>

      {/* Privacy & Data Controls */}
      <div className="mt-10 pt-6 border-t border-stone-200 dark:border-stone-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#047857] mt-0.5 shrink-0" />
            <div>
              <h2 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                {lang === 'vi' ? 'Quyền riêng tư & Kiểm soát dữ liệu cục bộ' : 'Privacy & Local Data Controls'}
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed max-w-2xl">
                {lang === 'vi'
                  ? 'Dữ liệu cá nhân ở chế độ khách được lưu trực tiếp trên trình duyệt (tương thích khóa tm24_*). Lưu ý: thông báo điểm tin hiện hoạt động khi tab ứng dụng đang mở; chưa kích hoạt máy chủ push nền.'
                  : 'Guest reading preferences and workspace data stay locally in your browser (backward-compatible tm24_* keys). Digest alerts currently trigger while the app tab is open; background server push is not enabled.'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const json = exportLocalUserDataJson();
                const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `vista24-my-data-${new Date().toISOString().slice(0, 10)}.json`;
                a.click();
                URL.revokeObjectURL(url);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-stone-300 dark:border-stone-700 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              {lang === 'vi' ? 'Tải dữ liệu JSON' : 'Export My Data'}
            </button>
            <button
              type="button"
              onClick={() => {
                clearLocalUserData();
                onClearLocalHistory();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {lang === 'vi' ? 'Xóa dữ liệu cục bộ' : 'Clear Local Data'}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

import React, { useEffect, useState } from 'react';
import { Loader2, Pin, Plus, Trash2 } from 'lucide-react';
import { Lang, ROLE_META, UserProfile } from '../types';

interface EditorialPinItem {
  id: string;
  text: string;
  authorName: string;
  createdAt: string;
}

interface LiveEditorialPinCardProps {
  articleId: string;
  user: UserProfile | null;
  lang: Lang;
}

function formatPinTime(iso: string, lang: Lang): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString(lang === 'vi' ? 'vi-VN' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export const LiveEditorialPinCard: React.FC<LiveEditorialPinCardProps> = ({
  articleId,
  user,
  lang,
}) => {
  const [pins, setPins] = useState<EditorialPinItem[]>([]);
  const [draft, setDraft] = useState('');
  const [openComposer, setOpenComposer] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const canPin = Boolean(
    user && (ROLE_META[user.role]?.canModerateAll || ROLE_META[user.role]?.canPublish)
  );

  useEffect(() => {
    let cancelled = false;
    const loadPins = async () => {
      try {
        const res = await fetch(`/api/editorial-pins/${encodeURIComponent(articleId)}`);
        if (!res.ok) return;
        const data = (await res.json()) as { pins?: EditorialPinItem[] };
        if (!cancelled && Array.isArray(data.pins)) {
          setPins(data.pins);
        }
      } catch {
        // silent fail for optional live pin strip
      }
    };
    void loadPins();
    return () => {
      cancelled = true;
    };
  }, [articleId]);

  const handleAddPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || submitting) return;
    setSubmitting(true);
    setErrMsg(null);
    try {
      const res = await fetch(`/api/editorial-pins/${encodeURIComponent(articleId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: draft.trim(),
          authorName: user?.displayName || (lang === 'vi' ? 'Ban biên tập' : 'Newsroom Desk'),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Không thể ghim cập nhật.');
      }
      if (Array.isArray(data.pins)) {
        setPins(data.pins);
      }
      setDraft('');
      setOpenComposer(false);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Lỗi gửi cập nhật ghim.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeletePin = async (pinId: string) => {
    if (deletingId) return;
    setDeletingId(pinId);
    try {
      const res = await fetch(
        `/api/editorial-pins/${encodeURIComponent(articleId)}/${encodeURIComponent(pinId)}`,
        { method: 'DELETE' }
      );
      if (res.ok) {
        const data = (await res.json()) as { pins?: EditorialPinItem[] };
        if (Array.isArray(data.pins)) {
          setPins(data.pins);
        }
      }
    } finally {
      setDeletingId(null);
    }
  };

  if (pins.length === 0 && !canPin) {
    return null;
  }

  const hasContent = pins.length > 0 || (canPin && openComposer);

  return (
    <section className="border-t border-stone-200/70 dark:border-stone-800/70 pt-1">
      <div className="flex items-center justify-between gap-2 min-h-[24px]">
        <div className="flex items-center gap-1.5 min-w-0 text-[11px] leading-tight">
          <Pin className="w-3 h-3 text-[#B91C1C] dark:text-[#F87171] shrink-0" />
          <span className="font-semibold text-stone-800 dark:text-stone-200 whitespace-nowrap">
            {lang === 'vi' ? 'Ghim Ban biên tập' : 'Newsroom pin'}
          </span>
          {pins.length > 0 ? (
            <span className="font-mono text-[10.5px] font-normal text-stone-500 dark:text-stone-400 tabular-nums">
              · {pins.length}
            </span>
          ) : (
            <span className="text-stone-400 dark:text-stone-500 truncate">
              · {lang === 'vi' ? 'Chưa có cập nhật' : 'None yet'}
            </span>
          )}
        </div>
        {canPin && (
          <button
            type="button"
            onClick={() => setOpenComposer((v) => !v)}
            className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#B91C1C] dark:text-[#F87171] hover:underline whitespace-nowrap shrink-0"
          >
            <Plus className="w-3 h-3" />
            <span>
              {openComposer
                ? lang === 'vi'
                  ? 'Đóng'
                  : 'Close'
                : lang === 'vi'
                  ? 'Ghim'
                  : 'Pin'}
            </span>
          </button>
        )}
      </div>

      {hasContent && (
        <div className="mt-1.5 rounded-lg border border-stone-200/80 dark:border-stone-800/80 bg-[#FAF8F4] dark:bg-[#171412] overflow-hidden">
          {canPin && openComposer && (
            <form
              onSubmit={handleAddPin}
              className="px-3 py-2 border-b border-stone-200/70 dark:border-stone-800/70 space-y-1.5 bg-white/70 dark:bg-stone-900/40"
            >
              <textarea
                rows={2}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={420}
                placeholder={
                  lang === 'vi'
                    ? 'Nhập diễn biến mới nhất để ghim dưới bài viết (tối đa 420 ký tự)...'
                    : 'Short verified newsroom update to pin beneath this story...'
                }
                className="w-full rounded-md border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-950 px-2.5 py-1.5 text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:border-[#B91C1C]"
              />
              {errMsg && <p className="text-[11px] text-red-700 dark:text-red-400">{errMsg}</p>}
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setOpenComposer(false);
                    setDraft('');
                    setErrMsg(null);
                  }}
                  className="px-2 py-0.5 text-[11px] text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100"
                >
                  {lang === 'vi' ? 'Hủy' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={submitting || !draft.trim()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#B91C1C] text-white text-[11px] font-semibold hover:bg-[#991B1B] disabled:opacity-50"
                >
                  {submitting && <Loader2 className="w-3 h-3 animate-spin" />}
                  <span>{lang === 'vi' ? 'Đăng ghim' : 'Publish pin'}</span>
                </button>
              </div>
            </form>
          )}

          {pins.length > 0 && (
            <div className="divide-y divide-stone-200/70 dark:divide-stone-800/70">
              {pins.map((pin) => (
                <div
                  key={pin.id}
                  className="px-3 py-2 flex items-start justify-between gap-2.5 text-xs"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-stone-900 dark:text-stone-100 leading-snug whitespace-pre-wrap">
                      {pin.text}
                    </p>
                    <p className="font-mono text-[10px] text-stone-500 dark:text-stone-400 tabular-nums">
                      {formatPinTime(pin.createdAt, lang)} · {pin.authorName}
                    </p>
                  </div>
                  {canPin && (
                    <button
                      type="button"
                      disabled={deletingId === pin.id}
                      onClick={() => void handleDeletePin(pin.id)}
                      className="p-1 rounded text-stone-400 hover:text-red-700 dark:hover:text-red-400 shrink-0 disabled:opacity-40"
                      aria-label="Delete pinned update"
                    >
                      {deletingId === pin.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
};

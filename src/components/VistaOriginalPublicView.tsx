import React, { useEffect, useState } from 'react';
import { BookOpenCheck, ExternalLink } from 'lucide-react';
import type { Lang } from '../types';

interface OriginalPiece {
  id: string;
  slug: string;
  contentType: string;
  originKind: 'original' | 'aggregated_synthesis' | 'sponsored';
  titleVi: string;
  titleEn: string;
  summaryVi: string;
  summaryEn: string;
  authorName: string;
  category: string;
  aiAssisted: boolean;
  aiDisclosureVi?: string;
  sponsorName?: string;
  sponsorDisclosureText?: string;
  publishedAt: string | null;
  citations?: { title: string; publisher: string; url: string }[];
}

interface VistaOriginalPublicViewProps {
  lang: Lang;
  onBackHome: () => void;
}

export const VistaOriginalPublicView: React.FC<VistaOriginalPublicViewProps> = ({ lang, onBackHome }) => {
  const isVi = lang === 'vi';
  const [items, setItems] = useState<OriginalPiece[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/content-studio?publishedOnly=true')
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((json) => setItems(json.items || []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="border-b border-stone-200 dark:border-stone-800 pb-5">
        <button type="button" onClick={onBackHome} className="text-xs font-semibold text-stone-500 hover:text-[#B91C1C]">
          ← {isVi ? 'Trang chủ' : 'Home'}
        </button>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#B91C1C] mt-1">VISTA ORIGINAL</p>
        <h1 className="font-serif text-3xl font-bold">
          {isVi ? 'Phân tích, Báo cáo & Nghiên cứu Chuyên sâu' : 'Original Analysis, Reports & Research'}
        </h1>
        <p className="text-sm text-stone-600 dark:text-stone-400 mt-2">
          {isVi
            ? 'Mọi bài viết xuất bản đều trải qua kiểm duyệt biên tập con người, có dẫn nguồn xác thực và công bố rõ ràng nếu có hỗ trợ AI hoặc tài trợ.'
            : 'Every published piece passes human editorial review, cites verified sources, and discloses AI assistance or sponsorship.'}
        </p>
      </div>

      {loading ? (
        <div className="h-32 rounded-xl bg-stone-200/70 dark:bg-stone-800/50 animate-pulse" />
      ) : items.length === 0 ? (
        <div className="p-10 text-center rounded-xl border border-dashed border-stone-300 dark:border-stone-700 space-y-2">
          <BookOpenCheck className="w-8 h-8 text-stone-400 mx-auto" />
          <p className="font-serif font-bold text-lg">
            {isVi ? 'Chưa có bài viết VISTA Original nào được xuất bản' : 'No published VISTA Original pieces yet'}
          </p>
          <p className="text-xs text-stone-500 max-w-md mx-auto">
            {isVi
              ? 'Biên tập viên có thể soạn thảo, kiểm chứng nguồn và xuất bản tại Admin Command Center → Editorial Studio. Nền tảng không tự tạo bài viết giả.'
              : 'Editors can draft, fact-check, and publish inside Admin Command Center → Editorial Studio. No synthetic placeholder articles are published.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <article key={item.id} className="p-5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412] space-y-2">
              <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold uppercase tracking-wider">
                <span className="text-[#B91C1C]">{item.contentType.replace(/_/g, ' ')}</span>
                {item.originKind === 'sponsored' && (
                  <span className="text-amber-700 dark:text-amber-400">{isVi ? 'Nội dung tài trợ' : 'Sponsored Content'}</span>
                )}
                <span className="text-stone-500">{item.authorName}</span>
              </div>
              <h2 className="font-serif text-xl font-bold">{isVi ? item.titleVi : item.titleEn || item.titleVi}</h2>
              <p className="text-sm text-stone-600 dark:text-stone-300">{isVi ? item.summaryVi : item.summaryEn || item.summaryVi}</p>
              {item.citations && item.citations.length > 0 && (
                <div className="flex flex-wrap gap-3 pt-2 text-xs">
                  {item.citations.map((c, idx) => (
                    <a key={idx} href={c.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[#B91C1C] hover:underline">
                      {c.publisher} <ExternalLink className="w-3 h-3" />
                    </a>
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

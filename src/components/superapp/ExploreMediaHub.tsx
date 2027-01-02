import React, { useMemo, useState } from 'react';
import { Compass, ExternalLink, Film, Headphones, MapPin, Mic, Radio, Sparkles } from 'lucide-react';
import { EXPLORE_ATLAS_ITEMS, type ExploreAtlasItem } from '../../lib/superAppConfig';

interface ExploreHubProps {
  onOpenNewsMap: () => void;
}

export const ExploreHub: React.FC<ExploreHubProps> = ({ onOpenNewsMap }) => {
  const [cat, setCat] = useState<'all' | ExploreAtlasItem['category']>('all');
  const items = useMemo(
    () => (cat === 'all' ? EXPLORE_ATLAS_ITEMS : EXPLORE_ATLAS_ITEMS.filter((i) => i.category === cat)),
    [cat],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-stone-900 flex items-center gap-2">
            <Compass className="w-5 h-5 text-red-700" /> VISTA Explore — Atlas Địa Lý, Di Sản & Khoa Học
          </h2>
          <p className="text-xs text-stone-600 mt-0.5">
            Tái sử dụng Smart News Map hiện hữu kết hợp hồ sơ khám phá ASEAN, không gian, tự nhiên và bảo tàng.
          </p>
        </div>
        <button
          onClick={onOpenNewsMap}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-semibold cursor-pointer shrink-0"
        >
          <MapPin className="w-4 h-4" /> Mở Smart News Map
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {[
          { id: 'all' as const, label: 'Tất cả' },
          { id: 'country' as const, label: 'Quốc gia (6)' },
          { id: 'space' as const, label: 'Không gian' },
          { id: 'nature' as const, label: 'Tự nhiên' },
          { id: 'museum' as const, label: 'Bảo tàng' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setCat(t.id)}
            className={`px-3 py-1 rounded-full text-xs font-medium border cursor-pointer ${
              cat === t.id ? 'bg-red-700 text-white border-red-700' : 'bg-white text-stone-700 border-stone-200 hover:border-stone-400'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {items.map((item) => (
          <article key={item.id} className="bg-white border border-stone-200 rounded-xl p-4 flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-red-700">{item.countryOrTopic} · {item.category}</span>
              <h3 className="text-sm font-bold text-stone-900 leading-snug">{item.titleVi}</h3>
              <p className="text-xs text-stone-700 leading-relaxed">{item.summaryVi}</p>
              <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded px-2.5 py-1.5">
                {item.factVi}
              </p>
            </div>
            <div className="pt-2 border-t border-stone-100 flex items-center justify-between text-[11px] text-stone-500">
              <span>{item.sourceLabel}</span>
              <a
                href={item.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-red-700 hover:underline font-medium"
              >
                Nguồn <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};

interface MediaHubProps {
  onOpenPodcast: () => void;
  onOpenReels: () => void;
  onOpenLifeRelax: () => void;
  onOpenFlashcards: () => void;
}

export const MediaHub: React.FC<MediaHubProps> = ({
  onOpenPodcast,
  onOpenReels,
  onOpenLifeRelax,
  onOpenFlashcards,
}) => {
  const cards = [
    {
      title: 'Podcast 2 MC (AI Audio)',
      desc: 'Tóm tắt tin tức dạng đối thoại 2 biên tập viên — tái sử dụng PodcastShowModal hiện hữu.',
      icon: Mic,
      action: 'Mở Podcast',
      onClick: onOpenPodcast,
    },
    {
      title: 'News Reels 60s',
      desc: 'Điểm tin nhanh dạng thẻ dọc cho thiết bị di động — tái sử dụng NewsReelsModal.',
      icon: Film,
      action: 'Xem Reels',
      onClick: onOpenReels,
    },
    {
      title: 'Thư giãn & Radio',
      desc: 'Góc nghe âm thanh thư giãn, nghỉ mắt và nội dung nhẹ nhàng — tái sử dụng LifeRelaxHubModal.',
      icon: Radio,
      action: 'Mở Hub Thư giãn',
      onClick: onOpenLifeRelax,
    },
    {
      title: 'Audio Flashcards (Đọc + Dịch)',
      desc: 'Nghe phát âm tốc độ thường / 0.65× và dịch nghĩa tiếng Việt ngay trong thẻ từ vựng.',
      icon: Headphones,
      action: 'Luyện nghe',
      onClick: onOpenFlashcards,
    },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-stone-900 flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-red-700" /> VISTA Media — Audio, Podcast & Reels
        </h2>
        <p className="text-xs text-stone-600 mt-0.5">
          Kết nối trực tiếp các module Media hiện hữu của VISTA24 — không nhân bản code, không chèn luồng phát giả.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.title} className="bg-white border border-stone-200 rounded-xl p-5 flex flex-col justify-between gap-3">
              <div className="space-y-2">
                <div className="w-9 h-9 rounded-lg bg-red-50 text-red-700 flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-bold text-stone-900">{c.title}</h3>
                <p className="text-xs text-stone-600 leading-relaxed">{c.desc}</p>
              </div>
              <button
                onClick={c.onClick}
                className="w-fit px-3.5 py-1.5 rounded-lg bg-stone-900 hover:bg-red-700 text-white text-xs font-medium transition-colors cursor-pointer"
              >
                {c.action}
              </button>
            </div>
          );
        })}
      </div>

      <div className="text-[11px] text-stone-500 bg-stone-50 border border-stone-200 rounded-lg px-3.5 py-2.5">
        Lưu ý minh bạch: Thị trường TH/ID hiện ở mức <strong>partial</strong> cho Media (chờ bản địa hóa thêm nguồn âm thanh được cấp phép).
      </div>
    </div>
  );
};

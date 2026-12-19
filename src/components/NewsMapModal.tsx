import React, { useMemo, useState } from 'react';
import { ChevronRight, Globe2, MapPin, X } from 'lucide-react';
import type { DailyUtilitiesPayload } from './DailyLifeHubModal';
import { buildNewsMapBuckets, NewsMapScope } from '../lib/editorialInsights';
import type { Lang, NewsArticle } from '../types';

interface NewsMapModalProps {
  open: boolean;
  onClose: () => void;
  articles: NewsArticle[];
  utilities: DailyUtilitiesPayload | null;
  lang: Lang;
  onSelectArticle: (article: NewsArticle) => void;
}

export const NewsMapModal: React.FC<NewsMapModalProps> = ({
  open,
  onClose,
  articles,
  utilities,
  lang,
  onSelectArticle,
}) => {
  const [scope, setScope] = useState<NewsMapScope>('vn');
  const [selectedNodeId, setSelectedNodeId] = useState<string>('hcm');

  const buckets = useMemo(() => buildNewsMapBuckets(articles, scope), [articles, scope]);

  const activeBucket = useMemo(() => {
    const exact = buckets.find((b) => b.node.id === selectedNodeId);
    if (exact) return exact;
    return [...buckets].sort((a, b) => b.articles.length - a.articles.length)[0] || null;
  }, [buckets, selectedNodeId]);

  const maxCount = useMemo(
    () => Math.max(1, ...buckets.map((b) => b.articles.length)),
    [buckets]
  );

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5">
      <button
        type="button"
        onClick={onClose}
        aria-label={lang === 'vi' ? 'Đóng bản đồ' : 'Close map'}
        className="absolute inset-0 bg-stone-950/55 backdrop-blur-[2px]"
      />
      <div className="relative z-10 w-full max-w-4xl max-h-[88vh] flex flex-col rounded-2xl border border-stone-200 dark:border-stone-800 bg-[#FAF8F4] dark:bg-[#12100E] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-stone-200 dark:border-stone-800 bg-white dark:bg-[#161412]">
          <div className="flex items-center gap-2 min-w-0">
            <MapPin className="w-4 h-4 text-[#B91C1C] dark:text-[#F87171] shrink-0" />
            <h2 className="font-serif text-base sm:text-lg font-semibold text-stone-950 dark:text-stone-50 truncate">
              {lang === 'vi' ? 'Bản đồ tin nóng theo địa danh' : 'Live News Map'}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex p-0.5 rounded-lg bg-stone-100 dark:bg-stone-800/80 text-xs">
              <button
                type="button"
                onClick={() => {
                  setScope('vn');
                  setSelectedNodeId('hcm');
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium transition-colors ${
                  scope === 'vn'
                    ? 'bg-white dark:bg-stone-900 text-stone-950 dark:text-stone-50 shadow-sm'
                    : 'text-stone-600 dark:text-stone-400'
                }`}
              >
                <MapPin className="w-3 h-3" />
                <span>{lang === 'vi' ? 'Việt Nam' : 'Vietnam'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setScope('world');
                  setSelectedNodeId('north_america');
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium transition-colors ${
                  scope === 'world'
                    ? 'bg-white dark:bg-stone-900 text-stone-950 dark:text-stone-50 shadow-sm'
                    : 'text-stone-600 dark:text-stone-400'
                }`}
              >
                <Globe2 className="w-3 h-3" />
                <span>{lang === 'vi' ? 'Thế giới' : 'World'}</span>
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={lang === 'vi' ? 'Đóng' : 'Close'}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-1 md:grid-cols-[1.05fr_1fr] divide-y md:divide-y-0 md:divide-x divide-stone-200 dark:divide-stone-800">
          {/* Interactive Vector Map */}
          <div className="p-4 flex flex-col items-center justify-center bg-[#F4F0E8]/70 dark:bg-[#161412]/60">
            {scope === 'vn' ? (
              <svg
                viewBox="0 0 360 440"
                className="w-full max-w-[300px] h-auto select-none"
                role="img"
                aria-label={lang === 'vi' ? 'Bản đồ vùng tin tức Việt Nam' : 'Vietnam news map'}
              >
                {/* Stylized Vietnam outline + islands */}
                <path
                  d="M112,38 L156,30 L182,56 L220,76 L216,110 L186,126 L178,158 L194,188 L222,216 L240,256 L248,302 L222,334 L196,356 L176,372 L152,394 L126,416 L104,400 L118,370 L146,348 L170,322 L196,294 L198,256 L178,220 L156,184 L136,144 L122,110 L102,74 Z"
                  className="fill-white dark:fill-stone-900 stroke-stone-300 dark:stroke-stone-700"
                  strokeWidth="1.75"
                  strokeLinejoin="round"
                />
                {/* Hoang Sa */}
                <g className="fill-stone-300 dark:fill-stone-600">
                  <circle cx="292" cy="196" r="2.2" />
                  <circle cx="300" cy="202" r="1.8" />
                  <circle cx="290" cy="208" r="1.8" />
                  <text x="272" y="224" className="fill-stone-500 dark:fill-stone-400 text-[9px]">
                    Hoàng Sa
                  </text>
                </g>
                {/* Truong Sa */}
                <g className="fill-stone-300 dark:fill-stone-600">
                  <circle cx="308" cy="348" r="2.2" />
                  <circle cx="318" cy="356" r="1.8" />
                  <circle cx="302" cy="362" r="1.8" />
                  <text x="284" y="378" className="fill-stone-500 dark:fill-stone-400 text-[9px]">
                    Trường Sa
                  </text>
                </g>

                {buckets.map(({ node, articles: list }) => {
                  const isActive = activeBucket?.node.id === node.id;
                  const radius = 8 + Math.round((list.length / maxCount) * 14);
                  const labelX = node.id === 'cantho' ? node.x - 10 : node.x + radius + 6;
                  const anchor = node.id === 'cantho' ? 'end' : 'start';
                  return (
                    <g
                      key={node.id}
                      onClick={() => setSelectedNodeId(node.id)}
                      className="cursor-pointer group"
                    >
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={radius + 4}
                        className={
                          isActive
                            ? 'fill-[#B91C1C]/20 dark:fill-[#F87171]/20'
                            : 'fill-transparent group-hover:fill-stone-400/15'
                        }
                      />
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={radius}
                        className={
                          isActive
                            ? 'fill-[#B91C1C] dark:fill-[#EF4444]'
                            : list.length > 0
                              ? 'fill-stone-800 dark:fill-stone-200'
                              : 'fill-stone-300 dark:fill-stone-700'
                        }
                      />
                      <text
                        x={node.x}
                        y={node.y + 3.5}
                        textAnchor="middle"
                        className={`text-[10px] font-mono font-bold pointer-events-none ${
                          isActive
                            ? 'fill-white'
                            : list.length > 0
                              ? 'fill-white dark:fill-stone-950'
                              : 'fill-stone-600 dark:fill-stone-300'
                        }`}
                      >
                        {list.length}
                      </text>
                      <text
                        x={labelX}
                        y={node.y + 3.5}
                        textAnchor={anchor}
                        className={`text-[10.5px] pointer-events-none ${
                          isActive
                            ? 'fill-[#B91C1C] dark:fill-[#F87171] font-semibold'
                            : 'fill-stone-700 dark:fill-stone-300 font-medium'
                        }`}
                      >
                        {lang === 'vi' ? node.nameVi.split('/')[0].trim() : node.nameEn.split('/')[0].trim()}
                      </text>
                    </g>
                  );
                })}
              </svg>
            ) : (
              <svg
                viewBox="0 0 640 300"
                className="w-full h-auto select-none"
                role="img"
                aria-label={lang === 'vi' ? 'Bản đồ tin tức thế giới' : 'World news map'}
              >
                {/* Stylized World Continents */}
                <g className="fill-white dark:fill-stone-900 stroke-stone-300 dark:stroke-stone-700" strokeWidth="1.25">
                  {/* North America */}
                  <path d="M40,56 L175,44 L214,82 L182,130 L152,154 L124,148 L96,120 L58,108 Z" />
                  {/* South America */}
                  <path d="M168,162 L212,172 L228,214 L198,266 L172,256 L160,206 Z" />
                  {/* Europe */}
                  <path d="M292,52 L366,46 L388,78 L368,106 L316,112 L292,90 Z" />
                  {/* Africa */}
                  <path d="M294,124 L374,124 L402,164 L376,238 L334,244 L306,198 L286,156 Z" />
                  {/* Middle East & Asia */}
                  <path d="M378,66 L562,56 L584,118 L536,162 L494,186 L456,174 L416,144 L376,132 Z" />
                  {/* Oceania */}
                  <path d="M498,212 L572,208 L586,248 L528,258 L496,238 Z" />
                </g>

                {buckets.map(({ node, articles: list }) => {
                  const isActive = activeBucket?.node.id === node.id;
                  const radius = 10 + Math.round((list.length / maxCount) * 14);
                  return (
                    <g
                      key={node.id}
                      onClick={() => setSelectedNodeId(node.id)}
                      className="cursor-pointer group"
                    >
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={radius + 4}
                        className={
                          isActive
                            ? 'fill-[#B91C1C]/20 dark:fill-[#F87171]/20'
                            : 'fill-transparent group-hover:fill-stone-400/15'
                        }
                      />
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={radius}
                        className={
                          isActive
                            ? 'fill-[#B91C1C] dark:fill-[#EF4444]'
                            : list.length > 0
                              ? 'fill-stone-800 dark:fill-stone-200'
                              : 'fill-stone-300 dark:fill-stone-700'
                        }
                      />
                      <text
                        x={node.x}
                        y={node.y + 3.5}
                        textAnchor="middle"
                        className={`text-[10px] font-mono font-bold pointer-events-none ${
                          isActive
                            ? 'fill-white'
                            : list.length > 0
                              ? 'fill-white dark:fill-stone-950'
                              : 'fill-stone-600 dark:fill-stone-300'
                        }`}
                      >
                        {list.length}
                      </text>
                      <text
                        x={node.x}
                        y={node.y + radius + 12}
                        textAnchor="middle"
                        className={`text-[10px] pointer-events-none ${
                          isActive
                            ? 'fill-[#B91C1C] dark:fill-[#F87171] font-semibold'
                            : 'fill-stone-700 dark:fill-stone-300 font-medium'
                        }`}
                      >
                        {lang === 'vi' ? node.nameVi : node.nameEn}
                      </text>
                    </g>
                  );
                })}
              </svg>
            )}

            {/* Quick region switcher pills */}
            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              {buckets.map(({ node, articles: list }) => {
                const isActive = activeBucket?.node.id === node.id;
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => setSelectedNodeId(node.id)}
                    className={`px-2 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                      isActive
                        ? 'border-[#141210] dark:border-stone-100 bg-[#141210] dark:bg-stone-100 text-white dark:text-stone-950'
                        : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 hover:border-stone-400'
                    }`}
                  >
                    {lang === 'vi' ? node.nameVi.split('/')[0].trim() : node.nameEn.split('/')[0].trim()}{' '}
                    <span className="font-mono text-[10px] opacity-75 tabular-nums">({list.length})</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Feed Panel */}
          <div className="p-4 flex flex-col min-h-0">
            <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-stone-200/80 dark:border-stone-800/80">
              <div>
                <h3 className="font-serif text-base font-semibold text-stone-950 dark:text-stone-50">
                  {activeBucket
                    ? lang === 'vi'
                      ? activeBucket.node.nameVi
                      : activeBucket.node.nameEn
                    : ''}
                </h3>
                <p className="text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
                  {activeBucket?.articles.length || 0}{' '}
                  {lang === 'vi' ? 'bài viết liên quan' : 'matching stories'}
                  {activeBucket?.node.cityKey &&
                  utilities?.city?.id === activeBucket.node.cityKey &&
                  utilities?.weather
                    ? ` · ${Math.round(utilities.weather.tempC)}°C${utilities.aqi ? ` · AQI ${Math.round(utilities.aqi.usAqi)}` : ''}`
                    : ''}
                </p>
              </div>
            </div>

            <div className="mt-2 divide-y divide-stone-200/70 dark:divide-stone-800/70 overflow-y-auto flex-1">
              {activeBucket && activeBucket.articles.length > 0 ? (
                activeBucket.articles.slice(0, 12).map((art) => (
                  <button
                    key={art.id}
                    type="button"
                    onClick={() => {
                      onSelectArticle(art);
                      onClose();
                    }}
                    className="w-full py-2.5 flex items-start justify-between gap-2.5 text-left group"
                  >
                    <div className="min-w-0">
                      <div className="text-[10.5px] text-stone-500 dark:text-stone-400">
                        <span className="font-semibold text-stone-700 dark:text-stone-300">
                          {art.sourceName}
                        </span>
                      </div>
                      <p className="mt-0.5 font-serif text-[13.5px] font-semibold leading-snug text-stone-900 dark:text-stone-100 group-hover:text-[#B91C1C] dark:group-hover:text-[#F87171] line-clamp-2 transition-colors">
                        {lang === 'en' ? art.titleEn || art.titleVi : art.titleVi}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 shrink-0 mt-3 text-stone-400 group-hover:text-[#B91C1C] transition-colors" />
                  </button>
                ))
              ) : (
                <div className="py-10 text-center text-xs text-stone-500 dark:text-stone-400">
                  {lang === 'vi'
                    ? 'Chưa có bài viết nổi bật khớp khu vực này trong đợt tải hiện tại.'
                    : 'No matching stories for this region in the current feed.'}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

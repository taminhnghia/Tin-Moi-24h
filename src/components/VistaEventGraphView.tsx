import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Download,
  ExternalLink,
  GitBranch,
  List,
  RefreshCw,
} from 'lucide-react';
import type { Lang } from '../types';
import type { ClusteredEventClient, InfoEntityRefClient } from '../lib/vistaEntities';

interface VistaEventGraphViewProps {
  lang: Lang;
  onBack: () => void;
}

const FOLLOWED_EVENTS_KEY = 'tm24_followed_events_v1';
const EVENT_NOTES_KEY = 'tm24_event_notes_v1';

export const VistaEventGraphView: React.FC<VistaEventGraphViewProps> = ({ lang, onBack }) => {
  const [events, setEvents] = useState<ClusteredEventClient[]>([]);
  const [topEntities, setTopEntities] = useState<InfoEntityRefClient[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'graph' | 'list'>('graph');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const [lastFetchedAt, setLastFetchedAt] = useState<string | null>(null);

  const [followedIds, setFollowedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(FOLLOWED_EVENTS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [notes, setNotes] = useState<Record<string, string>>(() => {
    try {
      const raw = localStorage.getItem(EVENT_NOTES_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  const fetchGraph = async () => {
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch('/api/vista/events');
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = (await resp.json()) as {
        events?: ClusteredEventClient[];
        topEntities?: InfoEntityRefClient[];
        stale?: boolean;
        lastFetchedAt?: string | null;
      };
      const nextEvents = Array.isArray(data.events) ? data.events : [];
      setEvents(nextEvents);
      setTopEntities(Array.isArray(data.topEntities) ? data.topEntities : []);
      setStale(Boolean(data.stale));
      setLastFetchedAt(data.lastFetchedAt || null);
      if (nextEvents.length > 0 && !selectedId) {
        setSelectedId(nextEvents[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Event Graph');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchGraph();
  }, []);

  const selectedEvent = useMemo(
    () => events.find((e) => e.id === selectedId) || events[0] || null,
    [events, selectedId],
  );

  const toggleFollow = (id: string) => {
    setFollowedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev].slice(0, 60);
      try {
        localStorage.setItem(FOLLOWED_EVENTS_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const updateNote = (id: string, value: string) => {
    setNotes((prev) => {
      const next = { ...prev, [id]: value.slice(0, 2000) };
      try {
        localStorage.setItem(EVENT_NOTES_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const exportBriefingMarkdown = (evt: ClusteredEventClient) => {
    const md = [
      `# ${evt.title}`,
      ``,
      `- Category: ${evt.category}`,
      `- Sources: ${evt.sourceCount} (${evt.articleCount} articles)`,
      `- Timeline: ${evt.firstSeenAt} → ${evt.latestAt}`,
      `- Permission mode: ${evt.permissionMode}`,
      ``,
      `## Summary`,
      evt.summary,
      ``,
      `## Entities`,
      ...evt.entities.map((en) => `- ${en.name} (${en.type}, ${en.mentions} mentions)`),
      ``,
      `## Supporting Citations`,
      ...evt.citations.map((c) => `- [${c.sourceName} — ${c.titleVi}](${c.sourceUrl}) (${c.publishedAt})`),
      ``,
      `## Personal Notes`,
      notes[evt.id] || '_None_',
      ``,
      `_Exported from VISTA24 V4.0 Event Graph_`,
    ].join('\n');

    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vista24-event-${evt.id.slice(0, 24)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Compute deterministic radial SVG nodes around the selected event
  const graphNodes = useMemo(() => {
    if (!selectedEvent) return [];
    const targets: { id: string; label: string; kind: 'source' | 'entity'; x: number; y: number }[] = [];
    const rawItems = [
      ...selectedEvent.sources.slice(0, 5).map((s) => ({
        id: `src:${s.name}`,
        label: s.name,
        kind: 'source' as const,
      })),
      ...selectedEvent.entities.slice(0, 6).map((en) => ({
        id: en.id,
        label: en.name,
        kind: 'entity' as const,
      })),
    ];
    const cx = 240;
    const cy = 150;
    const rx = 165;
    const ry = 105;
    rawItems.forEach((item, idx) => {
      const angle = (Math.PI * 2 * idx) / Math.max(1, rawItems.length) - Math.PI / 2;
      targets.push({
        ...item,
        x: Math.round(cx + Math.cos(angle) * rx),
        y: Math.round(cy + Math.sin(angle) * ry),
      });
    });
    return targets;
  }, [selectedEvent]);

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 tm24-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-stone-200 dark:border-stone-800">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100 mb-3 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {lang === 'en' ? 'Back to Discover' : 'Quay lại Trang chủ'}
          </button>
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#B91C1C] dark:text-red-400 font-semibold">
            VISTA24 · {lang === 'en' ? 'Source-Cited Event Graph' : 'Đồ thị sự kiện có trích dẫn nguồn'}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-stone-900 dark:text-stone-100 mt-1">
            {lang === 'en' ? 'Event Intelligence Graph' : 'Liên kết sự kiện & thực thể'}
          </h1>
          <p className="text-sm text-stone-600 dark:text-stone-400 mt-1">
            {lang === 'en'
              ? 'Every relationship links directly to source articles and publication timestamps.'
              : 'Mọi mối liên kết đều bám sát nguồn bài báo gốc và mốc thời gian xuất bản.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex border border-stone-200 dark:border-stone-700 rounded-md overflow-hidden bg-white dark:bg-stone-900">
            <button
              type="button"
              onClick={() => setViewMode('graph')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium cursor-pointer ${
                viewMode === 'graph'
                  ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900'
                  : 'text-stone-600 dark:text-stone-300'
              }`}
            >
              <GitBranch className="w-3.5 h-3.5" />
              {lang === 'en' ? 'Graph' : 'Đồ thị'}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900'
                  : 'text-stone-600 dark:text-stone-300'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              {lang === 'en' ? 'List view' : 'Danh sách'}
            </button>
          </div>
          <button
            type="button"
            onClick={() => void fetchGraph()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-stone-200 dark:border-stone-700 rounded-md bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            {lang === 'en' ? 'Refresh' : 'Làm mới'}
          </button>
        </div>
      </div>

      {lastFetchedAt && (
        <div className="py-2.5 text-xs text-stone-500 dark:text-stone-400 border-b border-stone-200/80 dark:border-stone-800 tabular-nums">
          {lang === 'en' ? 'Clustered from live snapshot at' : 'Phân cụm từ dữ liệu lúc'}{' '}
          {new Date(lastFetchedAt).toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN')}
          {stale ? (lang === 'en' ? ' · Stale snapshot' : ' · Dữ liệu tạm cũ') : ''}
        </div>
      )}

      {error && (
        <div className="my-4 p-4 border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-sm text-red-800 dark:text-red-300">
          {error}
        </div>
      )}

      {loading && events.length === 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-6">
          <div className="lg:col-span-4 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-20 tm24-shimmer border border-stone-200 dark:border-stone-800" />
            ))}
          </div>
          <div className="lg:col-span-8 h-80 tm24-shimmer border border-stone-200 dark:border-stone-800" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-6">
          {/* Left Event Cluster Selector */}
          <div className="lg:col-span-4 space-y-2">
            <h2 className="text-xs uppercase tracking-[0.14em] font-semibold text-stone-500 dark:text-stone-400 mb-3">
              {lang === 'en' ? `Active Event Clusters (${events.length})` : `Cụm sự kiện (${events.length})`}
            </h2>
            <div className="divide-y divide-stone-200 dark:divide-stone-800 border-t border-b border-stone-200 dark:border-stone-800 max-h-[600px] overflow-y-auto">
              {events.map((evt) => {
                const active = selectedEvent?.id === evt.id;
                const followed = followedIds.includes(evt.id);
                return (
                  <button
                    key={evt.id}
                    type="button"
                    onClick={() => setSelectedId(evt.id)}
                    className={`w-full text-left py-3 px-2.5 transition-colors cursor-pointer ${
                      active
                        ? 'bg-stone-100 dark:bg-stone-800/80'
                        : 'hover:bg-stone-50 dark:hover:bg-stone-900/60'
                    }`}
                  >
                    <div className="text-[11px] text-stone-500 dark:text-stone-400 tabular-nums flex items-center justify-between gap-2">
                      <span>
                        {evt.sourceCount} {lang === 'en' ? 'src' : 'nguồn'} · {evt.articleCount}{' '}
                        {lang === 'en' ? 'art' : 'bài'} · {evt.category}
                      </span>
                      {followed && <BookmarkCheck className="w-3.5 h-3.5 text-[#B91C1C]" />}
                    </div>
                    <div className="text-sm font-medium text-stone-900 dark:text-stone-100 mt-1 line-clamp-2 leading-snug">
                      {evt.title}
                    </div>
                  </button>
                );
              })}
            </div>

            {topEntities.length > 0 && (
              <div className="pt-4">
                <h3 className="text-xs uppercase tracking-[0.14em] font-semibold text-stone-500 dark:text-stone-400 mb-2">
                  {lang === 'en' ? 'Top Entities in Feed' : 'Thực thể nổi bật'}
                </h3>
                <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed tabular-nums">
                  {topEntities
                    .slice(0, 12)
                    .map((en) => `${en.name} (${en.mentions})`)
                    .join(' · ')}
                </p>
              </div>
            )}
          </div>

          {/* Right Event Detail & Graph/List Visualization */}
          <div className="lg:col-span-8 space-y-6">
            {selectedEvent && (
              <>
                <div className="border-b border-stone-200 dark:border-stone-800 pb-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
                    <span className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                      {selectedEvent.category} · {selectedEvent.sourceCount}{' '}
                      {lang === 'en' ? 'sources' : 'nguồn'} · {selectedEvent.permissionMode}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleFollow(selectedEvent.id)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium border border-stone-200 dark:border-stone-700 rounded-md bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 cursor-pointer"
                      >
                        {followedIds.includes(selectedEvent.id) ? (
                          <BookmarkCheck className="w-3.5 h-3.5 text-[#B91C1C]" />
                        ) : (
                          <Bookmark className="w-3.5 h-3.5" />
                        )}
                        {followedIds.includes(selectedEvent.id)
                          ? lang === 'en'
                            ? 'Following'
                            : 'Đang theo dõi'
                          : lang === 'en'
                            ? 'Follow event'
                            : 'Theo dõi'}
                      </button>
                      <button
                        type="button"
                        onClick={() => exportBriefingMarkdown(selectedEvent)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium border border-stone-200 dark:border-stone-700 rounded-md bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        {lang === 'en' ? 'Export MD' : 'Xuất MD'}
                      </button>
                    </div>
                  </div>
                  <h2 className="font-serif text-2xl font-semibold text-stone-900 dark:text-stone-100 leading-snug">
                    {selectedEvent.title}
                  </h2>
                  <p className="text-sm text-stone-600 dark:text-stone-400 mt-2">
                    {selectedEvent.summary}
                  </p>
                </div>

                {viewMode === 'graph' ? (
                  <div className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900/60 p-4">
                    <div className="text-xs text-stone-500 dark:text-stone-400 mb-2">
                      {lang === 'en'
                        ? 'Relationship Diagram (sources & detected entities backed by citations below)'
                        : 'Sơ đồ liên kết (nguồn & thực thể có dẫn chứng ở danh sách bên dưới)'}
                    </div>
                    <svg
                      viewBox="0 0 480 300"
                      className="w-full h-64 sm:h-72 select-none"
                      role="img"
                      aria-label={selectedEvent.title}
                    >
                      {graphNodes.map((n) => (
                        <line
                          key={`edge-${n.id}`}
                          x1={240}
                          y1={150}
                          x2={n.x}
                          y2={n.y}
                          stroke="currentColor"
                          className="text-stone-300 dark:text-stone-700"
                          strokeWidth={1.2}
                        />
                      ))}
                      <circle cx={240} cy={150} r={24} className="fill-[#B91C1C]" />
                      <text
                        x={240}
                        y={154}
                        textAnchor="middle"
                        className="fill-white text-[10px] font-semibold"
                      >
                        EVENT
                      </text>
                      {graphNodes.map((n) => (
                        <g key={n.id}>
                          <circle
                            cx={n.x}
                            cy={n.y}
                            r={10}
                            className={
                              n.kind === 'source'
                                ? 'fill-stone-800 dark:fill-stone-200'
                                : 'fill-emerald-700 dark:fill-emerald-500'
                            }
                          />
                          <text
                            x={n.x}
                            y={n.y + 22}
                            textAnchor="middle"
                            className="fill-stone-700 dark:fill-stone-300 text-[10px] font-medium"
                          >
                            {n.label.slice(0, 18)}
                          </text>
                        </g>
                      ))}
                    </svg>
                  </div>
                ) : (
                  <div className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900/60 p-4">
                    <h3 className="text-xs uppercase tracking-[0.14em] font-semibold text-stone-500 dark:text-stone-400 mb-3">
                      {lang === 'en' ? 'Accessible Relationship List' : 'Bảng liên kết dạng danh sách'}
                    </h3>
                    <table className="w-full text-xs text-left">
                      <thead className="border-b border-stone-200 dark:border-stone-800 text-stone-500 dark:text-stone-400">
                        <tr>
                          <th className="py-2 pr-3">{lang === 'en' ? 'Relation' : 'Quan hệ'}</th>
                          <th className="py-2 pr-3">{lang === 'en' ? 'Entity / Source' : 'Thực thể / Nguồn'}</th>
                          <th className="py-2">{lang === 'en' ? 'Evidence' : 'Nguồn dẫn chứng'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100 dark:divide-stone-800/80">
                        {selectedEvent.edges.slice(0, 20).map((edge, idx) => (
                          <tr key={`${edge.toId}-${idx}`}>
                            <td className="py-2 pr-3 font-mono text-stone-500 dark:text-stone-400">
                              {edge.relation}
                            </td>
                            <td className="py-2 pr-3 text-stone-800 dark:text-stone-200">
                              {edge.toId}
                            </td>
                            <td className="py-2 text-stone-600 dark:text-stone-400">
                              {edge.evidence[0]?.sourceName || '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Supporting Citations Timeline */}
                <div>
                  <h3 className="text-xs uppercase tracking-[0.14em] font-semibold text-stone-500 dark:text-stone-400 mb-3">
                    {lang === 'en'
                      ? 'Supporting Source Timeline & Citations'
                      : 'Chuỗi bài nguồn & trích dẫn đối chứng'}
                  </h3>
                  <ul className="divide-y divide-stone-200 dark:divide-stone-800 border-t border-b border-stone-200 dark:border-stone-800">
                    {selectedEvent.citations.map((cit) => (
                      <li key={cit.articleId} className="py-3 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
                            {cit.sourceName} ·{' '}
                            {new Date(cit.publishedAt).toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN')}
                          </div>
                          <div className="text-sm font-medium text-stone-900 dark:text-stone-100 mt-0.5">
                            {cit.titleVi}
                          </div>
                        </div>
                        <a
                          href={cit.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-[#B91C1C] dark:text-red-400 hover:underline shrink-0 whitespace-nowrap pt-1"
                        >
                          {lang === 'en' ? 'Source' : 'Bài gốc'}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Event Notes */}
                <div>
                  <label
                    htmlFor="vista-event-note"
                    className="block text-xs uppercase tracking-[0.14em] font-semibold text-stone-500 dark:text-stone-400 mb-2"
                  >
                    {lang === 'en' ? 'Personal Event Notes (Saved locally)' : 'Ghi chú sự kiện (lưu trên trình duyệt)'}
                  </label>
                  <textarea
                    id="vista-event-note"
                    rows={3}
                    value={notes[selectedEvent.id] || ''}
                    onChange={(e) => updateNote(selectedEvent.id, e.target.value)}
                    placeholder={
                      lang === 'en'
                        ? 'Write tracking notes, follow-up questions, or decision context...'
                        : 'Ghi chú diễn biến cần theo dõi, câu hỏi đối chứng hoặc tác động công việc...'
                    }
                    className="w-full p-3 text-sm border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 rounded-md focus:outline-none focus:ring-2 focus:ring-stone-400 dark:focus:ring-stone-600"
                  />
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
};

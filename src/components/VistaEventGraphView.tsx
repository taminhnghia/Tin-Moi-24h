import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Clock,
  Download,
  ExternalLink,
  GitBranch,
  List,
  RefreshCw,
} from 'lucide-react';
import type { Lang } from '../types';
import type {
  ClusteredEventClient,
  InfoEntityRefClient,
  PulseSnapshotClient,
} from '../lib/vistaEntities';

interface VistaEventGraphViewProps {
  lang: Lang;
  onBack: () => void;
}

const FOLLOWED_EVENTS_KEY = 'tm24_followed_events_v1';
const EVENT_NOTES_KEY = 'tm24_event_notes_v1';

export const VistaEventGraphView: React.FC<VistaEventGraphViewProps> = ({ lang, onBack }) => {
  const [events, setEvents] = useState<ClusteredEventClient[]>([]);
  const [topEntities, setTopEntities] = useState<InfoEntityRefClient[]>([]);
  const [pulse, setPulse] = useState<PulseSnapshotClient | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'graph' | 'timeline' | 'list'>('graph');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const [lastFetchedAt, setLastFetchedAt] = useState<string | null>(null);
  const [showPulseMethodology, setShowPulseMethodology] = useState(false);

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
      const [evtResp, pulseResp] = await Promise.all([
        fetch('/api/vista/events'),
        fetch('/api/vista/pulse'),
      ]);
      if (!evtResp.ok) throw new Error(`HTTP ${evtResp.status}`);
      const data = (await evtResp.json()) as {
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
      if (pulseResp.ok) {
        setPulse((await pulseResp.json()) as PulseSnapshotClient);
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
      `- Industries: ${(evt.industries || []).join(', ') || 'General'}`,
      `- Sources: ${evt.sourceCount} (${evt.articleCount} articles)`,
      `- Timeline: ${evt.firstSeenAt} → ${evt.latestAt}`,
      `- Permission mode: ${evt.permissionMode}`,
      `- Epistemic note: ${evt.epistemicNote || 'Cross-check cited original sources.'}`,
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
      `_Exported from VISTA24 V4.5.0 Event Graph 2.0_`,
    ].join('\n');

    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vista24-event-${evt.id.slice(0, 24)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const graphNodes = useMemo(() => {
    if (!selectedEvent) return [];
    const targets: { id: string; label: string; kind: 'source' | 'entity' | 'industry'; x: number; y: number }[] = [];
    const rawItems = [
      ...selectedEvent.sources.slice(0, 4).map((s) => ({
        id: `src:${s.name}`,
        label: s.name,
        kind: 'source' as const,
      })),
      ...selectedEvent.entities.slice(0, 5).map((en) => ({
        id: en.id,
        label: en.name,
        kind: 'entity' as const,
      })),
      ...(selectedEvent.industries || []).slice(0, 2).map((ind) => ({
        id: `ind:${ind}`,
        label: ind,
        kind: 'industry' as const,
      })),
    ];
    const cx = 240;
    const cy = 150;
    const rx = 168;
    const ry = 108;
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

  const sortedTimelineCitations = useMemo(() => {
    if (!selectedEvent) return [];
    return [...selectedEvent.citations].sort(
      (a, b) => new Date(a.publishedAt).getTime() - new Date(b.publishedAt).getTime(),
    );
  }, [selectedEvent]);

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 tm24-fade-in space-y-6">
      {/* Header */}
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
          <p className="text-[11px] font-semibold text-[#B91C1C] dark:text-red-400 tracking-wide">
            VISTA24 · {lang === 'en' ? 'Pulse & Event Graph 2.0' : 'VISTA Pulse & Đồ thị sự kiện 2.0'}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-stone-900 dark:text-stone-100 mt-1">
            {lang === 'en' ? 'Event Intelligence Graph' : 'Liên kết sự kiện & thực thể'}
          </h1>
          <p className="text-sm text-stone-600 dark:text-stone-400 mt-1">
            {lang === 'en'
              ? 'Every relationship links directly to source articles and timestamps. Coverage volume is distinct from verified importance.'
              : 'Mọi liên kết đều gắn dẫn chứng bài gốc và mốc thời gian. Tần suất đưa tin được tách bạch khỏi mức độ quan trọng đã kiểm chứng.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex border border-stone-200 dark:border-stone-700 rounded-md overflow-hidden bg-white dark:bg-stone-900">
            {(
              [
                { id: 'graph', icon: <GitBranch className="w-3.5 h-3.5" />, vi: 'Đồ thị', en: 'Graph' },
                { id: 'timeline', icon: <Clock className="w-3.5 h-3.5" />, vi: 'Dòng thời gian', en: 'Timeline' },
                { id: 'list', icon: <List className="w-3.5 h-3.5" />, vi: 'Bảng', en: 'Table' },
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setViewMode(mode.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                  viewMode === mode.id
                    ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900'
                    : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
              >
                {mode.icon}
                {lang === 'en' ? mode.en : mode.vi}
              </button>
            ))}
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

      {/* VISTA Pulse Trending Topics Strip */}
      {pulse && pulse.topics.length > 0 && (
        <section className="border-b border-stone-200 dark:border-stone-800 pb-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-stone-900 dark:text-stone-100">
              <Activity className="w-4 h-4 text-[#B91C1C] dark:text-red-400" />
              <span>{lang === 'en' ? 'VISTA Pulse — Emerging Coverage' : 'VISTA Pulse — Chủ đề nổi lên'}</span>
              <span className="text-xs font-normal text-stone-500 dark:text-stone-400 tabular-nums">
                · {pulse.articlePoolCount} {lang === 'en' ? 'articles scanned' : 'bài đã quét'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowPulseMethodology((v) => !v)}
              className="text-xs font-medium text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 underline cursor-pointer"
            >
              {showPulseMethodology
                ? lang === 'en' ? 'Hide formula' : 'Ẩn cách tính'
                : lang === 'en' ? 'How Pulse scores' : 'Cách tính điểm Pulse'}
            </button>
          </div>
          {showPulseMethodology && (
            <p className="text-xs text-stone-600 dark:text-stone-400 bg-stone-50 dark:bg-stone-900/70 border border-stone-200 dark:border-stone-800 rounded-md px-3 py-2 leading-relaxed">
              {pulse.methodologyNote}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {pulse.topics.slice(0, 4).map((topic) => (
              <button
                key={topic.id}
                type="button"
                onClick={() => setSelectedId(topic.id)}
                title={topic.scoringExplanation}
                className={`text-left p-3 border rounded-md transition-colors cursor-pointer ${
                  selectedEvent?.id === topic.id
                    ? 'border-[#B91C1C] bg-red-50/40 dark:bg-red-950/20'
                    : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900/60 hover:border-stone-400 dark:hover:border-stone-600'
                }`}
              >
                <div className="text-[11px] text-stone-500 dark:text-stone-400 tabular-nums flex items-center justify-between gap-2">
                  <span>
                    {topic.momentumLabel === 'rising'
                      ? lang === 'en' ? 'Rising coverage' : 'Tăng nhanh'
                      : topic.momentumLabel === 'emerging'
                        ? lang === 'en' ? 'Emerging' : 'Mới nổi'
                        : lang === 'en' ? 'Steady' : 'Ổn định'}
                  </span>
                  <span className="font-mono">
                    {topic.sourceCount} src · idx {topic.momentumScore}
                  </span>
                </div>
                <div className="text-sm font-medium text-stone-900 dark:text-stone-100 mt-1 line-clamp-2 leading-snug">
                  {topic.label}
                </div>
                {(topic.regions.length > 0 || topic.industries.length > 0) && (
                  <div className="text-[11px] text-stone-500 dark:text-stone-400 mt-1.5 truncate">
                    {[...topic.industries.slice(0, 1), ...topic.regions.slice(0, 2)].join(' · ')}
                  </div>
                )}
              </button>
            ))}
          </div>
        </section>
      )}

      {lastFetchedAt && (
        <div className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
          {lang === 'en' ? 'Clustered from live snapshot at' : 'Phân cụm từ dữ liệu lúc'}{' '}
          {new Date(lastFetchedAt).toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN')}
          {stale ? (lang === 'en' ? ' · Stale snapshot' : ' · Dữ liệu tạm cũ') : ''}
        </div>
      )}

      {error && (
        <div className="p-4 border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-sm text-red-800 dark:text-red-300">
          {error}
        </div>
      )}

      {loading && events.length === 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-20 tm24-shimmer border border-stone-200 dark:border-stone-800" />
            ))}
          </div>
          <div className="lg:col-span-8 h-80 tm24-shimmer border border-stone-200 dark:border-stone-800" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Event Cluster Selector */}
          <div className="lg:col-span-4 space-y-2">
            <h2 className="text-xs font-semibold text-stone-500 dark:text-stone-400 mb-3">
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
                <h3 className="text-xs font-semibold text-stone-500 dark:text-stone-400 mb-2">
                  {lang === 'en' ? 'Frequently Mentioned Entities' : 'Thực thể xuất hiện nhiều'}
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

          {/* Right Event Detail & Graph/Timeline/Table Visualization */}
          <div className="lg:col-span-8 space-y-6">
            {selectedEvent && (
              <>
                <div className="border-b border-stone-200 dark:border-stone-800 pb-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
                    <span className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                      {[
                        selectedEvent.category,
                        ...(selectedEvent.industries || []).slice(0, 2),
                        `${selectedEvent.sourceCount} ${lang === 'en' ? 'sources' : 'nguồn'}`,
                        selectedEvent.permissionMode,
                      ].join(' · ')}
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
                          ? lang === 'en' ? 'Following' : 'Đang theo dõi'
                          : lang === 'en' ? 'Follow' : 'Theo dõi'}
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
                  {selectedEvent.epistemicNote && (
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-2 italic">
                      {selectedEvent.epistemicNote}
                    </p>
                  )}
                </div>

                {viewMode === 'graph' && (
                  <div className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900/60 p-4 rounded-md">
                    <div className="text-xs text-stone-500 dark:text-stone-400 mb-2">
                      {lang === 'en'
                        ? 'Dark nodes: sources · Green nodes: organizations/locations · Blue nodes: industries'
                        : 'Chấm tối: nguồn báo · Chấm xanh lá: tổ chức/địa điểm · Chấm xanh dương: ngành nghề'}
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
                                : n.kind === 'industry'
                                  ? 'fill-blue-700 dark:fill-blue-400'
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
                )}

                {viewMode === 'timeline' && (
                  <div className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900/60 p-4 rounded-md space-y-3">
                    <h3 className="text-xs font-semibold text-stone-500 dark:text-stone-400">
                      {lang === 'en' ? 'Chronological Development Timeline' : 'Diễn biến theo thứ tự thời gian'}
                    </h3>
                    <ol className="space-y-3 divide-y divide-stone-100 dark:divide-stone-800">
                      {sortedTimelineCitations.map((cit, idx) => (
                        <li key={cit.articleId} className={idx > 0 ? 'pt-3 flex items-start justify-between gap-3' : 'flex items-start justify-between gap-3'}>
                          <div className="min-w-0">
                            <div className="font-mono text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
                              {new Date(cit.publishedAt).toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN')} · {cit.sourceName} ·{' '}
                              {idx === 0
                                ? lang === 'en' ? 'First detected' : 'Ghi nhận sớm nhất'
                                : lang === 'en' ? 'Follow-up' : 'Diễn biến tiếp'}
                            </div>
                            <p className="text-sm font-medium text-stone-900 dark:text-stone-100 mt-0.5">
                              {cit.titleVi}
                            </p>
                          </div>
                          <a
                            href={cit.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-[#B91C1C] dark:text-red-400 hover:underline shrink-0 whitespace-nowrap"
                          >
                            {lang === 'en' ? 'Source' : 'Bài gốc'}
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                {viewMode === 'list' && (
                  <div className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900/60 p-4 rounded-md overflow-x-auto">
                    <h3 className="text-xs font-semibold text-stone-500 dark:text-stone-400 mb-3">
                      {lang === 'en' ? 'Accessible Relationship Table' : 'Bảng liên kết có trích dẫn'}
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
                              {edge.evidence[0]?.sourceUrl ? (
                                <a
                                  href={edge.evidence[0].sourceUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[#B91C1C] dark:text-red-400 hover:underline"
                                >
                                  {edge.evidence[0].sourceName}
                                </a>
                              ) : (
                                edge.evidence[0]?.sourceName || '—'
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Supporting Citations */}
                <div>
                  <h3 className="text-xs font-semibold text-stone-500 dark:text-stone-400 mb-3">
                    {lang === 'en'
                      ? 'Supporting Source Citations (Reported Claims)'
                      : 'Trích dẫn bài nguồn (tuyên bố được báo chí đưa tin)'}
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
                    className="block text-xs font-semibold text-stone-500 dark:text-stone-400 mb-2"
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

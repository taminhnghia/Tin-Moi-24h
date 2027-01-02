import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  Compass,
  Gamepad2,
  Headphones,
  Sparkles,
  Wrench,
} from 'lucide-react';
import {
  DEFAULT_SUPER_APP_FLAGS,
  type GameId,
  type SuperAppTab,
} from '../../lib/superAppConfig';
import type { UiLocale } from '../../lib/i18n';
import type { MarketCode } from '../../lib/market';
import { SUPER_APP_LOCALE } from '../../lib/superAppI18n';
import {
  awardGameXp,
  awardLessonXp,
  getXpLevel,
  loadVistaXp,
  resolveXpStorageScope,
  saveVistaXp,
  type VistaXpState,
} from '../../lib/vistaXp';
import type { NewsArticle } from '../../types';
import { PlayHub } from './PlayHub';
import { LearnHub } from './LearnHub';
import { ExploreHub, MediaHub } from './ExploreMediaHub';
import { ToolsHub } from './ToolsHub';
import { XpProfilePanel } from './XpProfilePanel';

interface SuperAppViewProps {
  initialTab?: SuperAppTab;
  market?: MarketCode;
  locale?: UiLocale;
  userId?: string | null;
  articles: NewsArticle[];
  userEmail?: string | null;
  onBackToNews: () => void;
  onOpenNewsMap: () => void;
  onOpenPodcast: () => void;
  onOpenReels: () => void;
  onOpenLifeRelax: () => void;
  onOpenFlashcards: () => void;
}

const TAB_ICONS: Record<SuperAppTab, React.ComponentType<{ className?: string }>> = {
  play: Gamepad2,
  learn: BookOpen,
  explore: Compass,
  media: Headphones,
  tools: Wrench,
  xp: Award,
};

const TAB_IDS: SuperAppTab[] = ['play', 'learn', 'explore', 'media', 'tools', 'xp'];

export const SuperAppView: React.FC<SuperAppViewProps> = ({
  initialTab = 'play',
  market = 'VN',
  locale = 'vi',
  userId = null,
  articles,
  userEmail,
  onBackToNews,
  onOpenNewsMap,
  onOpenPodcast,
  onOpenReels,
  onOpenLifeRelax,
  onOpenFlashcards,
}) => {
  const txt = SUPER_APP_LOCALE[locale];
  const xpScope = resolveXpStorageScope(userId);
  const marketArticles = useMemo(() => (market === 'VN' ? articles : []), [market, articles]);
  const [tab, setTab] = useState<SuperAppTab>(initialTab);
  const [xpState, setXpState] = useState<VistaXpState>(() => loadVistaXp(xpScope));

  // Reload isolated XP/notebook/todos whenever account or guest scope changes (prevents cross-account leakage).
  useEffect(() => {
    setXpState(loadVistaXp(xpScope));
  }, [xpScope]);

  const enabledTabs = useMemo(() => {
    const flagMap = new Map(DEFAULT_SUPER_APP_FLAGS.map((f) => [f.key, f.enabled]));
    return TAB_IDS.filter((id) => flagMap.get(id) !== false).map((id) => ({
      id,
      label: txt.tabs[id],
      icon: TAB_ICONS[id],
    }));
  }, [txt]);

  const lvl = getXpLevel(xpState.xp);

  const handleUpdateXp = (next: VistaXpState) => {
    setXpState(saveVistaXp(next, xpScope));
  };

  const handleAwardGame = (gameId: GameId, score: number, xpReward: number) => {
    setXpState((prev) => awardGameXp(prev, gameId, score, xpReward, xpScope));
  };

  const handleAwardLesson = (lessonId: string, xpReward = 20) => {
    setXpState((prev) => awardLessonXp(prev, lessonId, xpReward, xpScope));
  };

  const handleAddNote = (title: string, content: string) => {
    setXpState((prev) =>
      saveVistaXp(
        {
          ...prev,
          notebook: [
            { id: `${Date.now()}`, title, content, createdAt: new Date().toISOString() },
            ...prev.notebook,
          ],
        },
        xpScope,
      ),
    );
  };

  const handleDeleteNote = (id: string) => {
    setXpState((prev) =>
      saveVistaXp({ ...prev, notebook: prev.notebook.filter((n) => n.id !== id) }, xpScope),
    );
  };

  return (
    <div
      lang={locale}
      data-superapp-market={market}
      data-xp-scope={xpScope}
      className="max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-stone-200">
        <div className="flex items-center gap-3">
          <button
            onClick={onBackToNews}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 text-xs font-medium text-stone-800 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> {txt.backToNews}
          </button>
          <div>
            <h1 className="text-base sm:text-lg font-bold text-stone-900 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-red-700" /> VISTA24 Super App
            </h1>
            <p className="text-[11px] text-stone-500 hidden sm:block">{txt.tagline}</p>
          </div>
        </div>
        <button
          onClick={() => setTab('xp')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold cursor-pointer"
        >
          <Award className="w-3.5 h-3.5 text-amber-600" /> {txt.levelPrefix} {lvl.level} · {xpState.xp} XP
        </button>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {enabledTabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap border transition-colors cursor-pointer ${
                active
                  ? 'bg-red-700 text-white border-red-700 shadow-xs'
                  : 'bg-white text-stone-700 border-stone-200 hover:border-stone-400'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'play' && (
        <PlayHub locale={locale} xpState={xpState} articles={marketArticles} onAwardGame={handleAwardGame} />
      )}
      {tab === 'learn' && (
        <LearnHub
          locale={locale}
          xpState={xpState}
          articles={marketArticles}
          onAwardLesson={handleAwardLesson}
          onAddNote={handleAddNote}
          onDeleteNote={handleDeleteNote}
          onOpenFlashcards={onOpenFlashcards}
        />
      )}
      {tab === 'explore' && <ExploreHub locale={locale} onOpenNewsMap={onOpenNewsMap} />}
      {tab === 'media' && (
        <MediaHub
          locale={locale}
          onOpenPodcast={onOpenPodcast}
          onOpenReels={onOpenReels}
          onOpenLifeRelax={onOpenLifeRelax}
          onOpenFlashcards={onOpenFlashcards}
        />
      )}
      {tab === 'tools' && <ToolsHub locale={locale} xpState={xpState} onUpdateXpState={handleUpdateXp} />}
      {tab === 'xp' && <XpProfilePanel locale={locale} xpState={xpState} userEmail={userEmail} />}
    </div>
  );
};

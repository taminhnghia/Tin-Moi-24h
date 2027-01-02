import React, { useMemo, useState } from 'react';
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
import {
  awardGameXp,
  awardLessonXp,
  getXpLevel,
  loadVistaXp,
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
  articles: NewsArticle[];
  userEmail?: string | null;
  onBackToNews: () => void;
  onOpenNewsMap: () => void;
  onOpenPodcast: () => void;
  onOpenReels: () => void;
  onOpenLifeRelax: () => void;
  onOpenFlashcards: () => void;
}

const TAB_DEFS: { id: SuperAppTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'play', label: 'Play (18)', icon: Gamepad2 },
  { id: 'learn', label: 'Learn (15)', icon: BookOpen },
  { id: 'explore', label: 'Explore', icon: Compass },
  { id: 'media', label: 'Media', icon: Headphones },
  { id: 'tools', label: 'Tools', icon: Wrench },
  { id: 'xp', label: 'VISTA XP', icon: Award },
];

export const SuperAppView: React.FC<SuperAppViewProps> = ({
  initialTab = 'play',
  articles,
  userEmail,
  onBackToNews,
  onOpenNewsMap,
  onOpenPodcast,
  onOpenReels,
  onOpenLifeRelax,
  onOpenFlashcards,
}) => {
  const [tab, setTab] = useState<SuperAppTab>(initialTab);
  const [xpState, setXpState] = useState<VistaXpState>(() => loadVistaXp());

  const enabledTabs = useMemo(() => {
    const flagMap = new Map(DEFAULT_SUPER_APP_FLAGS.map((f) => [f.key, f.enabled]));
    return TAB_DEFS.filter((t) => flagMap.get(t.id) !== false);
  }, []);

  const lvl = getXpLevel(xpState.xp);

  const handleUpdateXp = (next: VistaXpState) => {
    setXpState(saveVistaXp(next));
  };

  const handleAwardGame = (gameId: GameId, score: number, xpReward: number) => {
    setXpState((prev) => awardGameXp(prev, gameId, score, xpReward));
  };

  const handleAwardLesson = (lessonId: string, xpReward = 20) => {
    setXpState((prev) => awardLessonXp(prev, lessonId, xpReward));
  };

  const handleAddNote = (title: string, content: string) => {
    setXpState((prev) =>
      saveVistaXp({
        ...prev,
        notebook: [
          { id: `${Date.now()}`, title, content, createdAt: new Date().toISOString() },
          ...prev.notebook,
        ],
      }),
    );
  };

  const handleDeleteNote = (id: string) => {
    setXpState((prev) => saveVistaXp({ ...prev, notebook: prev.notebook.filter((n) => n.id !== id) }));
  };

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-stone-200">
        <div className="flex items-center gap-3">
          <button
            onClick={onBackToNews}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 text-xs font-medium text-stone-800 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Về trang tin
          </button>
          <div>
            <h1 className="text-base sm:text-lg font-bold text-stone-900 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-red-700" /> VISTA24 Super App
            </h1>
            <p className="text-[11px] text-stone-500 hidden sm:block">Đọc để hiểu · Học để biết · Chơi để khám phá</p>
          </div>
        </div>
        <button
          onClick={() => setTab('xp')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold cursor-pointer"
        >
          <Award className="w-3.5 h-3.5 text-amber-600" /> Cấp {lvl.level} · {xpState.xp} XP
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
        <PlayHub xpState={xpState} articles={articles} onAwardGame={handleAwardGame} />
      )}
      {tab === 'learn' && (
        <LearnHub
          xpState={xpState}
          articles={articles}
          onAwardLesson={handleAwardLesson}
          onAddNote={handleAddNote}
          onDeleteNote={handleDeleteNote}
          onOpenFlashcards={onOpenFlashcards}
        />
      )}
      {tab === 'explore' && <ExploreHub onOpenNewsMap={onOpenNewsMap} />}
      {tab === 'media' && (
        <MediaHub
          onOpenPodcast={onOpenPodcast}
          onOpenReels={onOpenReels}
          onOpenLifeRelax={onOpenLifeRelax}
          onOpenFlashcards={onOpenFlashcards}
        />
      )}
      {tab === 'tools' && <ToolsHub xpState={xpState} onUpdateXpState={handleUpdateXp} />}
      {tab === 'xp' && <XpProfilePanel xpState={xpState} userEmail={userEmail} />}
    </div>
  );
};

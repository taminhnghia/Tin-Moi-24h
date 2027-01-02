import React, { useMemo, useState } from 'react';
import { ArrowLeft, Award, Gamepad2, Play, Sparkles, Trophy } from 'lucide-react';
import { VISTA_GAMES_CATALOG, type GameCatalogItem, type GameId } from '../../lib/superAppConfig';
import type { UiLocale } from '../../lib/i18n';
import { NATIVE_GAME_META_ID, NATIVE_GAME_META_TH, SUPER_APP_LOCALE, difficultyLabel } from '../../lib/superAppI18n';
import type { VistaXpState } from '../../lib/vistaXp';
import type { NewsArticle } from '../../types';
import {
  DailyMysteryGame,
  DailyQuizGame,
  FlagMasterGame,
  GeoMasterGame,
  HistoryTimelineGame,
  NewsChallengeGame,
} from './games/QuizGames';
import {
  CrosswordMiniGame,
  Game2048,
  LogicMasterGame,
  MathRushGame,
  MemoryGame,
  Puzzle15Game,
  SpotDiffGame,
  SudokuGame,
  WordMasterGame,
} from './games/PuzzleGames';
import { ChessGame, ChineseChessGame, GomokuGame } from './games/BoardGames';

interface PlayHubProps {
  locale?: UiLocale;
  xpState: VistaXpState;
  articles: NewsArticle[];
  onAwardGame: (gameId: GameId, score: number, xpReward: number) => void;
}

export const PlayHub: React.FC<PlayHubProps> = ({ locale = 'vi', xpState, articles, onAwardGame }) => {
  const txt = SUPER_APP_LOCALE[locale];
  const gameMeta = locale === 'th' ? NATIVE_GAME_META_TH : locale === 'id' ? NATIVE_GAME_META_ID : null;
  const localizedCategories: { id: 'all' | GameCatalogItem['category']; label: string }[] = [
    { id: 'all', label: txt.playAll },
    { id: 'quiz', label: txt.cats.quiz },
    { id: 'word', label: txt.cats.word },
    { id: 'logic', label: txt.cats.logic },
    { id: 'board', label: txt.cats.board },
    { id: 'visual', label: txt.cats.visual },
  ];
  const getTitle = (g: GameCatalogItem) => gameMeta?.[g.id]?.title || (locale === 'en' ? g.titleEn : g.titleVi);
  const getDesc = (g: GameCatalogItem) => gameMeta?.[g.id]?.desc || g.descVi;

  const [cat, setCat] = useState<'all' | GameCatalogItem['category']>('all');
  const [activeId, setActiveId] = useState<GameId | null>(null);
  const [lastEarned, setLastEarned] = useState<{ title: string; score: number; xp: number } | null>(null);

  const activeGame = useMemo(
    () => VISTA_GAMES_CATALOG.find((g) => g.id === activeId) || null,
    [activeId],
  );

  const filtered = useMemo(
    () => (cat === 'all' ? VISTA_GAMES_CATALOG : VISTA_GAMES_CATALOG.filter((g) => g.category === cat)),
    [cat],
  );

  const handleComplete = (game: GameCatalogItem, score: number) => {
    onAwardGame(game.id, score, game.xpReward);
    setLastEarned({ title: getTitle(game), score, xp: game.xpReward });
  };

  const renderEngine = (game: GameCatalogItem) => {
    const done = (score: number) => handleComplete(game, score);
    switch (game.id) {
      case 'daily_quiz': return <DailyQuizGame onComplete={done} />;
      case 'news_challenge': return <NewsChallengeGame onComplete={done} articles={articles} />;
      case 'word_master': return <WordMasterGame onComplete={done} />;
      case 'crossword': return <CrosswordMiniGame onComplete={done} />;
      case 'sudoku': return <SudokuGame onComplete={done} />;
      case 'logic_master': return <LogicMasterGame onComplete={done} />;
      case 'memory': return <MemoryGame onComplete={done} />;
      case 'geo_master': return <GeoMasterGame onComplete={done} />;
      case 'flag_master': return <FlagMasterGame onComplete={done} />;
      case 'history_timeline': return <HistoryTimelineGame onComplete={done} />;
      case 'math_rush': return <MathRushGame onComplete={done} />;
      case 'spot_diff': return <SpotDiffGame onComplete={done} />;
      case 'chess': return <ChessGame onComplete={done} />;
      case 'chinese_chess': return <ChineseChessGame onComplete={done} />;
      case 'gomoku': return <GomokuGame onComplete={done} />;
      case 'puzzle_15': return <Puzzle15Game onComplete={done} />;
      case 'game_2048': return <Game2048 onComplete={done} />;
      case 'daily_mystery': return <DailyMysteryGame onComplete={done} />;
    }
  };

  if (activeGame) {
    const stat = xpState.gameStats[activeGame.id];
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-stone-200">
          <button
            onClick={() => { setActiveId(null); setLastEarned(null); }}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-700 hover:text-red-700 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> {txt.backToGames}
          </button>
          <div className="flex items-center gap-3 text-xs text-stone-600">
            {stat && (
              <span className="inline-flex items-center gap-1 font-medium">
                <Trophy className="w-3.5 h-3.5 text-amber-600" /> Best: {stat.bestScore} ({stat.plays})
              </span>
            )}
            <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
              +{activeGame.xpReward} XP
            </span>
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-4">
          <div>
            <h3 className="text-lg font-bold text-stone-900">{getTitle(activeGame)}</h3>
            <p className="text-xs text-stone-500 mt-0.5">{getDesc(activeGame)}</p>
          </div>

          {lastEarned && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs">
              <Sparkles className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>
                <strong>{lastEarned.title}</strong> · <strong>{lastEarned.score}</strong> · +{lastEarned.xp} XP
              </span>
            </div>
          )}

          <div className="pt-1">{renderEngine(activeGame)}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-stone-900 flex items-center gap-2">
            <Gamepad2 className="w-5 h-5 text-red-700" /> {txt.playTitle}
          </h2>
          <p className="text-xs text-stone-600 mt-0.5">{txt.playSubtitle}</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {localizedCategories.map((c) => (
            <button
              key={c.id}
              onClick={() => setCat(c.id)}
              className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                cat === c.id
                  ? 'bg-red-700 text-white border-red-700'
                  : 'bg-white text-stone-700 border-stone-200 hover:border-stone-400'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {filtered.map((game) => {
          const stat = xpState.gameStats[game.id];
          return (
            <div
              key={game.id}
              className="bg-white border border-stone-200 rounded-xl p-4 flex flex-col justify-between gap-3 hover:border-red-300 transition-colors"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-bold text-stone-900">{getTitle(game)}</h3>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-stone-100 text-stone-700 shrink-0">
                    +{game.xpReward} XP
                  </span>
                </div>
                <p className="text-xs text-stone-600 mt-1 leading-relaxed">{getDesc(game)}</p>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-stone-100">
                <div className="text-[11px] text-stone-500 flex items-center gap-1">
                  <Award className="w-3.5 h-3.5 text-amber-600" />
                  {stat ? `Best: ${stat.bestScore} · ${stat.plays}` : difficultyLabel(game.difficulty, locale)}
                </div>
                <button
                  onClick={() => { setLastEarned(null); setActiveId(game.id); }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-red-700 text-white text-xs font-medium transition-colors cursor-pointer"
                >
                  <Play className="w-3 h-3" /> {txt.playBtn}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

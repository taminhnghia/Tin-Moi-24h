import React from 'react';
import { Award, CheckCircle2, Lock, ShieldCheck, Sparkles, Trophy } from 'lucide-react';
import { computeBadges, getXpLevel, type VistaXpState } from '../../lib/vistaXp';
import { VISTA_GAMES_CATALOG, VISTA_LEARN_LESSONS } from '../../lib/superAppConfig';
import type { UiLocale } from '../../lib/i18n';
import { SUPER_APP_LOCALE } from '../../lib/superAppI18n';

interface XpProfilePanelProps {
  locale?: UiLocale;
  xpState: VistaXpState;
  userEmail?: string | null;
}

const BADGE_LOCALE: Record<string, Record<string, { label: string; desc: string }>> = {
  en: {
    first_lesson: { label: 'First Step', desc: 'Complete 1 VISTA Learn lesson.' },
    scholar_5: { label: 'Dedicated Learner', desc: 'Complete 5 micro-lessons.' },
    first_play: { label: 'Brain Warm-up', desc: 'Play 1 VISTA Play game.' },
    explorer_5: { label: 'All-Rounder', desc: 'Try at least 5 different games.' },
    notekeeper: { label: 'Notekeeper', desc: 'Save at least 1 notebook entry.' },
    xp_200: { label: '200 XP Milestone', desc: 'Reach 200 learning XP.' },
  },
  th: {
    first_lesson: { label: 'ก้าวแรกแห่งความรู้', desc: 'เรียนจบ 1 บทเรียนใน VISTA Learn' },
    scholar_5: { label: 'ผู้เรียนสม่ำเสมอ', desc: 'เรียนจบ 5 บทเรียนสั้น' },
    first_play: { label: 'อุ่นเครื่องสมอง', desc: 'เล่น 1 เกมใน VISTA Play' },
    explorer_5: { label: 'รอบด้าน 5 เกม', desc: 'ลองเล่นอย่างน้อย 5 เกมที่ต่างกัน' },
    notekeeper: { label: 'นักจดบันทึก', desc: 'บันทึกโน้ตอย่างน้อย 1 รายการ' },
    xp_200: { label: 'หมุดหมาย 200 XP', desc: 'สะสมคะแนนการเรียนรู้ครบ 200 XP' },
  },
  id: {
    first_lesson: { label: 'Langkah Pertama', desc: 'Selesaikan 1 pelajaran VISTA Learn.' },
    scholar_5: { label: 'Pelajar Tekun', desc: 'Selesaikan 5 pelajaran singkat.' },
    first_play: { label: 'Pemanasan Otak', desc: 'Mainkan 1 game di VISTA Play.' },
    explorer_5: { label: 'Serba Bisa', desc: 'Coba minimal 5 game berbeda.' },
    notekeeper: { label: 'Pencatat Andal', desc: 'Simpan minimal 1 catatan.' },
    xp_200: { label: 'Tonggak 200 XP', desc: 'Capai 200 XP pembelajaran.' },
  },
};

export const XpProfilePanel: React.FC<XpProfilePanelProps> = ({ locale = 'vi', xpState, userEmail }) => {
  const txt = SUPER_APP_LOCALE[locale];
  const lvl = getXpLevel(xpState.xp);
  const badges = computeBadges(xpState);
  const todayKey = new Date().toISOString().slice(0, 10);
  const todayDone = xpState.dailyCompleted[todayKey] || [];
  const totalPlays = Object.values(xpState.gameStats).reduce((s, g) => s + (g.plays || 0), 0);

  return (
    <div className="space-y-4">
      <div className="bg-white border border-stone-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-red-700">{txt.xpTitle}</p>
          <h2 className="text-2xl font-bold text-stone-900">
            {txt.levelPrefix} {lvl.level}: {locale === 'vi' ? lvl.titleVi : `Level ${lvl.level}`}
          </h2>
          <p className="text-xs text-stone-600">
            <strong>{xpState.xp} XP</strong> · {txt.xpNonMonetary}
          </p>
        </div>
        <div className="w-full sm:w-56 space-y-1.5">
          <div className="flex justify-between text-[11px] font-medium text-stone-600">
            <span>{txt.levelPrefix} {lvl.level + 1}</span>
            <span>{lvl.current}/{lvl.needed} XP</span>
          </div>
          <div className="h-2.5 rounded-full bg-stone-200 overflow-hidden">
            <div className="h-full bg-red-700 transition-all" style={{ width: `${Math.min(100, (lvl.current / lvl.needed) * 100)}%` }} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-stone-200 rounded-xl p-4">
          <p className="text-[11px] text-stone-500">{txt.xpLessons}</p>
          <p className="text-2xl font-bold text-stone-900 mt-1">{xpState.completedLessons.length}/{VISTA_LEARN_LESSONS.length}</p>
        </div>
        <div className="bg-white border border-stone-200 rounded-xl p-4">
          <p className="text-[11px] text-stone-500">{txt.xpPlays}</p>
          <p className="text-2xl font-bold text-stone-900 mt-1">{totalPlays}</p>
        </div>
        <div className="bg-white border border-stone-200 rounded-xl p-4">
          <p className="text-[11px] text-stone-500">{txt.xpDistinct}</p>
          <p className="text-2xl font-bold text-stone-900 mt-1">{Object.keys(xpState.gameStats).length}/{VISTA_GAMES_CATALOG.length}</p>
        </div>
        <div className="bg-white border border-stone-200 rounded-xl p-4">
          <p className="text-[11px] text-stone-500">{txt.xpToday}</p>
          <p className="text-2xl font-bold text-emerald-700 mt-1">{todayDone.length}</p>
        </div>
      </div>

      <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-bold text-stone-900 flex items-center gap-1.5">
          <Trophy className="w-4 h-4 text-amber-600" /> {txt.xpBadges} ({badges.filter((b) => b.unlocked).length}/{badges.length})
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {badges.map((b) => {
            const ov = BADGE_LOCALE[locale]?.[b.id];
            return (
              <div
                key={b.id}
                className={`p-3 rounded-lg border flex items-start gap-2.5 ${
                  b.unlocked ? 'bg-amber-50/60 border-amber-300' : 'bg-stone-50 border-stone-200 opacity-75'
                }`}
              >
                {b.unlocked ? (
                  <Award className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                ) : (
                  <Lock className="w-4 h-4 text-stone-400 shrink-0 mt-0.5" />
                )}
                <div>
                  <p className="text-xs font-bold text-stone-900">{ov ? ov.label : b.labelVi}</p>
                  <p className="text-[11px] text-stone-600 mt-0.5">{ov ? ov.desc : b.descVi}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-stone-50 border border-stone-200 rounded-xl p-4 space-y-1.5">
        <div className="flex items-center gap-2 text-xs font-bold text-stone-900">
          <ShieldCheck className="w-4 h-4 text-emerald-700" /> {txt.xpOneIdTitle}
        </div>
        <p className="text-xs text-stone-600">
          {txt.xpOneIdNote}
          {userEmail ? ` (${userEmail})` : ''}
        </p>
        <div className="inline-flex items-center gap-1 text-[11px] text-stone-500 pt-0.5">
          <Sparkles className="w-3.5 h-3.5 text-amber-600" />
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> {txt.xpNonMonetary}
        </div>
      </div>
    </div>
  );
};

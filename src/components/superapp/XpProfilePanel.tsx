import React from 'react';
import { Award, CheckCircle2, Lock, ShieldCheck, Sparkles, Trophy } from 'lucide-react';
import { computeBadges, getXpLevel, type VistaXpState } from '../../lib/vistaXp';
import { VISTA_GAMES_CATALOG, VISTA_LEARN_LESSONS } from '../../lib/superAppConfig';

interface XpProfilePanelProps {
  xpState: VistaXpState;
  userEmail?: string | null;
}

export const XpProfilePanel: React.FC<XpProfilePanelProps> = ({ xpState, userEmail }) => {
  const lvl = getXpLevel(xpState.xp);
  const badges = computeBadges(xpState);
  const todayKey = new Date().toISOString().slice(0, 10);
  const todayDone = xpState.dailyCompleted[todayKey] || [];
  const totalPlays = Object.values(xpState.gameStats).reduce((s, g) => s + (g.plays || 0), 0);

  return (
    <div className="space-y-4">
      <div className="bg-white border border-stone-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-red-700">VISTA XP · Phi tiền tệ</p>
          <h2 className="text-2xl font-bold text-stone-900">
            Cấp {lvl.level}: {lvl.titleVi}
          </h2>
          <p className="text-xs text-stone-600">
            Tổng <strong>{xpState.xp} XP</strong> · Lưu cục bộ trên thiết bị, không quy đổi tiền mặt hay đặt cược.
          </p>
        </div>
        <div className="w-full sm:w-56 space-y-1.5">
          <div className="flex justify-between text-[11px] font-medium text-stone-600">
            <span>Tiến độ lên cấp {lvl.level + 1}</span>
            <span>{lvl.current}/{lvl.needed} XP</span>
          </div>
          <div className="h-2.5 rounded-full bg-stone-200 overflow-hidden">
            <div className="h-full bg-red-700 transition-all" style={{ width: `${Math.min(100, (lvl.current / lvl.needed) * 100)}%` }} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-stone-200 rounded-xl p-4">
          <p className="text-[11px] text-stone-500">Bài học hoàn thành</p>
          <p className="text-2xl font-bold text-stone-900 mt-1">{xpState.completedLessons.length}/{VISTA_LEARN_LESSONS.length}</p>
        </div>
        <div className="bg-white border border-stone-200 rounded-xl p-4">
          <p className="text-[11px] text-stone-500">Lượt chơi trí tuệ</p>
          <p className="text-2xl font-bold text-stone-900 mt-1">{totalPlays}</p>
        </div>
        <div className="bg-white border border-stone-200 rounded-xl p-4">
          <p className="text-[11px] text-stone-500">Trò đã khám phá</p>
          <p className="text-2xl font-bold text-stone-900 mt-1">{Object.keys(xpState.gameStats).length}/{VISTA_GAMES_CATALOG.length}</p>
        </div>
        <div className="bg-white border border-stone-200 rounded-xl p-4">
          <p className="text-[11px] text-stone-500">Thử thách hôm nay</p>
          <p className="text-2xl font-bold text-emerald-700 mt-1">{todayDone.length}</p>
        </div>
      </div>

      <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-bold text-stone-900 flex items-center gap-1.5">
          <Trophy className="w-4 h-4 text-amber-600" /> Huy hiệu ({badges.filter((b) => b.unlocked).length}/{badges.length})
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {badges.map((b) => (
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
                <p className="text-xs font-bold text-stone-900">{b.labelVi}</p>
                <p className="text-[11px] text-stone-600 mt-0.5">{b.descVi}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-stone-50 border border-stone-200 rounded-xl p-4 space-y-1.5">
        <div className="flex items-center gap-2 text-xs font-bold text-stone-900">
          <ShieldCheck className="w-4 h-4 text-emerald-700" /> VISTA One ID (Chế độ sẵn sàng — Read-only)
        </div>
        <p className="text-xs text-stone-600">
          Hệ thống giữ nguyên dự án Firebase Auth &amp; RBAC hiện hữu, không tự động gộp chéo tài khoản giữa các dự án.
          {userEmail ? ` Đang đăng nhập: ${userEmail}.` : ' Bạn đang dùng ở chế độ khách — tiến độ XP lưu riêng trên thiết bị này.'}
        </p>
        <div className="inline-flex items-center gap-1 text-[11px] text-stone-500 pt-0.5">
          <Sparkles className="w-3.5 h-3.5 text-amber-600" />
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Không có cơ chế ép quay lại hay thanh toán trong bản này.
        </div>
      </div>
    </div>
  );
};

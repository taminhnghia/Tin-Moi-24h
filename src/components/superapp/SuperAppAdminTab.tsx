import React, { useState } from 'react';
import { Download, Lock, ShieldCheck, ToggleLeft, ToggleRight } from 'lucide-react';
import {
  COUNTRY_PARITY_MATRIX,
  DEFAULT_SUPER_APP_FLAGS,
  EXTENDED_COUNTRY_CATALOG,
  VISTA_GAMES_CATALOG,
  VISTA_LEARN_LESSONS,
  type SuperAppFeatureFlag,
} from '../../lib/superAppConfig';
import { loadVistaXp } from '../../lib/vistaXp';

const STATUS_BADGE: Record<'live' | 'partial' | 'planned', string> = {
  live: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  partial: 'bg-amber-50 text-amber-800 border-amber-200',
  planned: 'bg-stone-100 text-stone-600 border-stone-200',
};

export const SuperAppAdminTab: React.FC = () => {
  const [flags, setFlags] = useState<SuperAppFeatureFlag[]>(DEFAULT_SUPER_APP_FLAGS);

  const togglePreviewFlag = (key: SuperAppFeatureFlag['key']) => {
    setFlags((prev) =>
      prev.map((f) => (f.key === key && !f.lockedOff ? { ...f, enabled: !f.enabled } : f)),
    );
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      flags,
      countries: EXTENDED_COUNTRY_CATALOG,
      parityMatrix: COUNTRY_PARITY_MATRIX,
      counts: { games: VISTA_GAMES_CATALOG.length, lessons: VISTA_LEARN_LESSONS.length },
      localXpSnapshot: loadVistaXp(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vista24-superapp-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-red-700" /> Super App Control — Flags &amp; Parity Matrix
          </h3>
          <p className="text-xs text-stone-600 mt-0.5">
            {VISTA_GAMES_CATALOG.length} trò chơi · {VISTA_LEARN_LESSONS.length} lộ trình học · 6 thị trường ({EXTENDED_COUNTRY_CATALOG.filter((c) => c.status === 'active').length} active, {EXTENDED_COUNTRY_CATALOG.filter((c) => c.status === 'planned').length} planned).
          </p>
        </div>
        <button
          onClick={handleExportJson}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-red-700 text-white text-xs font-medium cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" /> Sao lưu JSON
        </button>
      </div>

      {/* Feature flags */}
      <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
        <div className="px-4 py-2.5 bg-stone-50 border-b border-stone-200 text-xs font-bold text-stone-800">
          Cờ tính năng phát hành (4 cổng rủi ro bị khóa TẮT cứng)
        </div>
        <div className="divide-y divide-stone-100">
          {flags.map((f) => (
            <div key={f.key} className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-semibold text-stone-900 flex items-center gap-1.5">
                  {f.labelVi}
                  {f.lockedOff && (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-red-50 border border-red-200 text-red-700 text-[10px] font-bold">
                      <Lock className="w-2.5 h-2.5" /> LOCKED OFF
                    </span>
                  )}
                </p>
                <p className="text-[11px] text-stone-500">{f.noteVi}</p>
              </div>
              <button
                type="button"
                disabled={f.lockedOff}
                onClick={() => togglePreviewFlag(f.key)}
                className="inline-flex items-center gap-1 font-semibold disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
              >
                {f.enabled ? (
                  <>
                    <ToggleRight className="w-5 h-5 text-emerald-600" />
                    <span className="text-emerald-700">BẬT</span>
                  </>
                ) : (
                  <>
                    <ToggleLeft className="w-5 h-5 text-stone-400" />
                    <span className="text-stone-500">TẮT</span>
                  </>
                )}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Parity matrix */}
      <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
        <div className="px-4 py-2.5 bg-stone-50 border-b border-stone-200 text-xs font-bold text-stone-800">
          Country Feature Parity Matrix (VN · TH · ID · PH · MY · KH)
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50/50 text-[11px] text-stone-600">
                <th className="py-2 px-3 font-semibold">Tính năng</th>
                <th className="py-2 px-2 font-semibold">Module</th>
                {(['VN', 'TH', 'ID', 'PH', 'MY', 'KH'] as const).map((code) => (
                  <th key={code} className="py-2 px-2 font-semibold text-center">{code}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {COUNTRY_PARITY_MATRIX.map((row) => (
                <tr key={row.featureEn}>
                  <td className="py-2 px-3 font-medium text-stone-800">{row.featureVi}</td>
                  <td className="py-2 px-2 text-[10px] font-bold text-stone-500">{row.module}</td>
                  {(['VN', 'TH', 'ID', 'PH', 'MY', 'KH'] as const).map((code) => (
                    <td key={code} className="py-2 px-2 text-center">
                      <span className={`inline-block px-2 py-0.5 rounded border text-[10px] font-semibold uppercase ${STATUS_BADGE[row[code]]}`}>
                        {row[code]}
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

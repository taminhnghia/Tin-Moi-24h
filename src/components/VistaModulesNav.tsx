import React from 'react';
import {
  BellRing,
  BookOpen,
  Briefcase,
  Coffee,
  Compass,
  FolderKanban,
  Headphones,
  Layers,
  MessageSquareText,
  X,
} from 'lucide-react';
import { Lang } from '../types';
import { VISTA_MODULES, type VistaModuleDefinition, type VistaModuleId } from '../lib/vistaPlatform';

interface VistaModulesNavProps {
  lang: Lang;
  open: boolean;
  activeModule: VistaModuleId;
  onClose: () => void;
  onSelectModule: (mod: VistaModuleDefinition) => void;
}

const MODULE_ICONS: Record<VistaModuleId, React.ComponentType<{ className?: string }>> = {
  discover: Compass,
  intelligence: Layers,
  markets: Briefcase,
  monitor: BellRing,
  media: Headphones,
  learning: BookOpen,
  lifestyle: Coffee,
  workspace: FolderKanban,
  assistant: MessageSquareText,
};

export const VistaModulesNav: React.FC<VistaModulesNavProps> = ({
  lang,
  open,
  activeModule,
  onClose,
  onSelectModule,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-start justify-center p-4 pt-14 sm:pt-20 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'vi' ? 'Không gian 9 phân hệ VISTA24' : 'VISTA24 9-Module Workspace'}
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-[#F8F6F2] dark:bg-[#141210] border border-stone-200 dark:border-stone-800 rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-200 dark:border-stone-800">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B91C1C]">
              VISTA24 · V3.0
            </p>
            <h2 className="font-serif text-lg sm:text-xl font-bold text-[#141210] dark:text-[#F4F2ED]">
              {lang === 'vi' ? '9 Phân hệ Thông tin & Phân tích' : '9 Unified Intelligence Modules'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-200/60 dark:hover:bg-stone-800 transition-colors"
            aria-label={lang === 'vi' ? 'Đóng' : 'Close'}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 sm:gap-px bg-stone-200 dark:bg-stone-800">
          {VISTA_MODULES.map((mod) => {
            const Icon = MODULE_ICONS[mod.id];
            const isActive = activeModule === mod.id;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => {
                  onSelectModule(mod);
                  onClose();
                }}
                className={`text-left p-4 bg-[#F8F6F2] dark:bg-[#141210] hover:bg-white dark:hover:bg-[#1B1815] transition-colors flex flex-col gap-2 ${
                  isActive ? 'ring-1 ring-inset ring-[#B91C1C]/60 bg-white dark:bg-[#1B1815]' : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2">
                    <Icon
                      className={`w-4 h-4 ${
                        isActive ? 'text-[#B91C1C]' : 'text-stone-600 dark:text-stone-300'
                      }`}
                    />
                    <span className="text-sm font-bold text-[#141210] dark:text-[#F4F2ED]">
                      {lang === 'vi' ? mod.labelVi : mod.labelEn}
                    </span>
                  </span>
                  {isActive && (
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#B91C1C]">
                      {lang === 'vi' ? 'Đang mở' : 'Active'}
                    </span>
                  )}
                </div>
                <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                  {lang === 'vi' ? mod.summaryVi : mod.summaryEn}
                </p>
                <ul className="mt-1 space-y-1 text-[11px] text-stone-500 dark:text-stone-400">
                  {mod.features.map((f, idx) => (
                    <li key={idx} className="truncate">
                      · {lang === 'vi' ? f.vi : f.en}
                    </li>
                  ))}
                </ul>
              </button>
            );
          })}
        </div>

        <div className="px-5 py-3 border-t border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-500 dark:text-stone-400">
          <span>
            {lang === 'vi'
              ? 'VISTA24 là nền tảng tổng hợp & phân tích AI — luôn dẫn nguồn gốc, không phải cơ quan báo chí được cấp phép.'
              : 'VISTA24 is an AI information & intelligence aggregator — always attributes original publishers.'}
          </span>
          <span className="font-mono">vista24.asia</span>
        </div>
      </div>
    </div>
  );
};

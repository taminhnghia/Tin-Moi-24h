import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { BellRing, Plus, Trash2, X } from 'lucide-react';
import { Lang } from '../types';
import {
  ALERT_METRICS,
  AlertComparator,
  AlertMetricKey,
  extractMetricValue,
  getMetricMeta,
  ThresholdAlertRule,
  TriggeredThresholdAlert,
} from '../lib/marketAlerts';
import type { DailyUtilitiesPayload } from './DailyLifeHubModal';

interface MarketAlertsModalProps {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  utilities: DailyUtilitiesPayload | null;
  rules: ThresholdAlertRule[];
  triggeredHits: TriggeredThresholdAlert[];
  onChangeRules: (next: ThresholdAlertRule[]) => void;
}

export const MarketAlertsModal: React.FC<MarketAlertsModalProps> = ({
  open,
  onClose,
  lang,
  utilities,
  rules,
  triggeredHits,
  onChangeRules,
}) => {
  const [metric, setMetric] = useState<AlertMetricKey>('goldSjc');
  const [operator, setOperator] = useState<AlertComparator>('gte');
  const [thresholdInput, setThresholdInput] = useState<string>('125');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleSelectMetric = (next: AlertMetricKey) => {
    setMetric(next);
    const meta = getMetricMeta(next);
    setOperator(meta.defaultOp);
    const live = extractMetricValue(utilities, next);
    if (live !== null && Number.isFinite(live)) {
      const suggested = next === 'aqi' ? Math.max(100, Math.round(live / 10) * 10) : live;
      setThresholdInput(
        next === 'goldSjc' || next === 'vnIndexAbsPct'
          ? suggested.toFixed(1)
          : String(Math.round(suggested))
      );
    } else {
      setThresholdInput(String(meta.defaultThreshold));
    }
  };

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(thresholdInput.replace(',', '.'));
    if (!Number.isFinite(num) || num <= 0) return;
    const nextRule: ThresholdAlertRule = {
      id: `rule-${Date.now().toString(36)}`,
      metric,
      operator,
      threshold: num,
      enabled: true,
    };
    onChangeRules([nextRule, ...rules]);
  };

  if (!open) return null;

  const formatVal = (key: AlertMetricKey, val: number | null) => {
    if (val === null || !Number.isFinite(val)) return '—';
    const meta = getMetricMeta(key);
    if (key === 'usdVnd' || key === 'ron95' || key === 'btcUsd') {
      return `${Math.round(val).toLocaleString('vi-VN')}${meta.unit}`;
    }
    if (key === 'goldSjc' || key === 'vnIndexAbsPct') {
      return `${val.toFixed(1)}${meta.unit}`;
    }
    return `${Math.round(val)}${meta.unit}`;
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 bg-stone-950/60 backdrop-blur-[2px]"
      />
      <div className="relative z-10 w-full max-w-xl max-h-[86vh] overflow-y-auto rounded-2xl border border-stone-200 dark:border-stone-800 bg-[#FDFCFA] dark:bg-[#141210] shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 z-10 px-5 py-3.5 border-b border-stone-200 dark:border-stone-800 bg-[#FDFCFA]/95 dark:bg-[#141210]/95 backdrop-blur-md flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BellRing className="w-4 h-4 text-[#B91C1C] dark:text-[#F87171]" />
            <h2 className="font-serif text-lg font-semibold text-stone-950 dark:text-stone-50">
              {lang === 'vi'
                ? 'Cảnh báo biến động thực tế'
                : 'Real-World Threshold Alerts'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Currently Triggered Alerts */}
          {triggeredHits.length > 0 && (
            <div className="rounded-xl border border-red-700/35 bg-red-50/75 dark:bg-red-950/35 p-3.5 space-y-1.5">
              <p className="text-xs font-semibold text-[#B91C1C] dark:text-[#F87171]">
                {lang === 'vi'
                  ? `Đang chạm ngưỡng (${triggeredHits.length})`
                  : `Active Threshold Hits (${triggeredHits.length})`}
              </p>
              {triggeredHits.map((hit) => (
                <p key={hit.rule.id} className="text-xs text-stone-800 dark:text-stone-200 tabular-nums">
                  · {lang === 'vi' ? hit.messageVi : hit.messageEn}
                </p>
              ))}
            </div>
          )}

          {/* Add New Alert Rule */}
          <form
            onSubmit={handleAddRule}
            className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3"
          >
            <p className="text-xs font-semibold text-stone-800 dark:text-stone-100">
              {lang === 'vi' ? 'Đặt ngưỡng cảnh báo mới' : 'Create new threshold alert'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <select
                value={metric}
                onChange={(e) => handleSelectMetric(e.target.value as AlertMetricKey)}
                className="sm:col-span-5 h-9 px-2.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-[#F9F8F6] dark:bg-stone-950 text-xs text-stone-900 dark:text-stone-100"
              >
                {ALERT_METRICS.map((m) => (
                  <option key={m.key} value={m.key}>
                    {lang === 'vi' ? m.labelVi : m.labelEn}
                  </option>
                ))}
              </select>

              <select
                value={operator}
                onChange={(e) => setOperator(e.target.value as AlertComparator)}
                className="sm:col-span-3 h-9 px-2 rounded-lg border border-stone-200 dark:border-stone-700 bg-[#F9F8F6] dark:bg-stone-950 text-xs text-stone-900 dark:text-stone-100"
              >
                <option value="gte">{lang === 'vi' ? 'Lớn hơn ≥' : 'Above ≥'}</option>
                <option value="lte">{lang === 'vi' ? 'Nhỏ hơn ≤' : 'Below ≤'}</option>
              </select>

              <input
                type="number"
                step={getMetricMeta(metric).step}
                value={thresholdInput}
                onChange={(e) => setThresholdInput(e.target.value)}
                className="sm:col-span-2 h-9 px-2.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-[#F9F8F6] dark:bg-stone-950 font-mono text-xs tabular-nums text-stone-900 dark:text-stone-100"
              />

              <button
                type="submit"
                className="sm:col-span-2 h-9 rounded-lg bg-[#B91C1C] text-white text-xs font-semibold hover:bg-[#991B1B] inline-flex items-center justify-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{lang === 'vi' ? 'Thêm' : 'Add'}</span>
              </button>
            </div>
            <p className="text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
              {lang === 'vi' ? 'Giá trị hiện tại:' : 'Current live value:'}{' '}
              <strong className="font-mono text-stone-800 dark:text-stone-200">
                {formatVal(metric, extractMetricValue(utilities, metric))}
              </strong>
            </p>
          </form>

          {/* Existing Rules List */}
          <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 divide-y divide-stone-100 dark:divide-stone-800">
            {rules.length === 0 ? (
              <p className="p-4 text-xs text-stone-500 text-center">
                {lang === 'vi'
                  ? 'Chưa có ngưỡng cảnh báo nào.'
                  : 'No alert rules configured yet.'}
              </p>
            ) : (
              rules.map((r) => {
                const meta = getMetricMeta(r.metric);
                const liveVal = extractMetricValue(utilities, r.metric);
                const isHit =
                  r.enabled &&
                  liveVal !== null &&
                  (r.operator === 'gte' ? liveVal >= r.threshold : liveVal <= r.threshold);
                return (
                  <div
                    key={r.id}
                    className="px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <label className="flex items-start gap-2.5 cursor-pointer min-w-0">
                      <input
                        type="checkbox"
                        checked={r.enabled}
                        onChange={(e) =>
                          onChangeRules(
                            rules.map((x) =>
                              x.id === r.id ? { ...x, enabled: e.target.checked } : x
                            )
                          )
                        }
                        className="mt-1 accent-[#B91C1C]"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-stone-900 dark:text-stone-100 tabular-nums">
                          {lang === 'vi' ? meta.labelVi : meta.labelEn}{' '}
                          {r.operator === 'gte' ? '≥' : '≤'}{' '}
                          <span className="font-mono">{formatVal(r.metric, r.threshold)}</span>
                        </p>
                        <p className="text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
                          {lang === 'vi' ? 'Hiện tại' : 'Now'}:{' '}
                          <span className="font-mono">{formatVal(r.metric, liveVal)}</span>
                          {isHit && (
                            <>
                              {' · '}
                              <span className="font-semibold text-[#B91C1C] dark:text-[#F87171]">
                                {lang === 'vi' ? 'Đã chạm ngưỡng' : 'Triggered'}
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                    </label>
                    <button
                      type="button"
                      onClick={() => onChangeRules(rules.filter((x) => x.id !== r.id))}
                      aria-label="Delete rule"
                      className="p-1.5 rounded-lg text-stone-400 hover:text-[#B91C1C] hover:bg-red-50 dark:hover:bg-red-950/35"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

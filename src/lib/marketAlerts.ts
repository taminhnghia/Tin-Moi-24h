import type { DailyUtilitiesPayload } from '../components/DailyLifeHubModal';

const ALERTS_STORAGE_KEY = 'tm24_market_alerts_v1';

export type AlertMetricKey =
  | 'aqi'
  | 'goldSjc'
  | 'usdVnd'
  | 'ron95'
  | 'vnIndexAbsPct'
  | 'btcUsd';

export type AlertComparator = 'gte' | 'lte';

export interface ThresholdAlertRule {
  id: string;
  metric: AlertMetricKey;
  operator: AlertComparator;
  threshold: number;
  enabled: boolean;
  lastTriggeredAt?: number; // epoch ms cooldown
}

export interface AlertMetricMeta {
  key: AlertMetricKey;
  labelVi: string;
  labelEn: string;
  unit: string;
  defaultOp: AlertComparator;
  defaultThreshold: number;
  step: number;
}

export const ALERT_METRICS: AlertMetricMeta[] = [
  {
    key: 'aqi',
    labelVi: 'Chỉ số AQI',
    labelEn: 'US AQI',
    unit: '',
    defaultOp: 'gte',
    defaultThreshold: 150,
    step: 5,
  },
  {
    key: 'goldSjc',
    labelVi: 'Vàng SJC (triệu/lượng)',
    labelEn: 'SJC Gold (M VND/tael)',
    unit: 'tr',
    defaultOp: 'gte',
    defaultThreshold: 125,
    step: 0.5,
  },
  {
    key: 'usdVnd',
    labelVi: 'Tỷ giá USD/VND',
    labelEn: 'USD/VND Rate',
    unit: '₫',
    defaultOp: 'gte',
    defaultThreshold: 26000,
    step: 50,
  },
  {
    key: 'ron95',
    labelVi: 'Xăng RON95-III',
    labelEn: 'RON95 Fuel',
    unit: '₫',
    defaultOp: 'gte',
    defaultThreshold: 22000,
    step: 100,
  },
  {
    key: 'vnIndexAbsPct',
    labelVi: 'Biến động VN-Index (|%|)',
    labelEn: 'VN-Index Move (|%|)',
    unit: '%',
    defaultOp: 'gte',
    defaultThreshold: 1.5,
    step: 0.1,
  },
  {
    key: 'btcUsd',
    labelVi: 'Bitcoin (BTC/USD)',
    labelEn: 'Bitcoin (USD)',
    unit: '$',
    defaultOp: 'gte',
    defaultThreshold: 100000,
    step: 500,
  },
];

export function getMetricMeta(key: AlertMetricKey): AlertMetricMeta {
  return ALERT_METRICS.find((m) => m.key === key) || ALERT_METRICS[0];
}

export function extractMetricValue(
  data: DailyUtilitiesPayload | null,
  metric: AlertMetricKey
): number | null {
  if (!data) return null;
  switch (metric) {
    case 'aqi':
      return data.aqi?.usAqi ?? null;
    case 'goldSjc':
      return data.gold?.sjcSellMil ?? data.gold?.vndPerTaelMil ?? null;
    case 'usdVnd':
      return data.fx?.usdVnd ?? null;
    case 'ron95':
      return data.fuel?.ron95Vnd ?? null;
    case 'vnIndexAbsPct':
      return data.vnIndex ? Math.abs(data.vnIndex.changePercent) : null;
    case 'btcUsd':
      return data.crypto?.btcUsd ?? null;
    default:
      return null;
  }
}

export function loadThresholdAlertRules(): ThresholdAlertRule[] {
  try {
    const raw = localStorage.getItem(ALERTS_STORAGE_KEY);
    if (!raw) {
      return [
        {
          id: 'preset-aqi-150',
          metric: 'aqi',
          operator: 'gte',
          threshold: 150,
          enabled: true,
        },
        {
          id: 'preset-vnindex-move',
          metric: 'vnIndexAbsPct',
          operator: 'gte',
          threshold: 1.5,
          enabled: true,
        },
      ];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveThresholdAlertRules(rules: ThresholdAlertRule[]): ThresholdAlertRule[] {
  try {
    localStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(rules));
  } catch {
    // ignore quota
  }
  return rules;
}

export interface TriggeredThresholdAlert {
  rule: ThresholdAlertRule;
  currentValue: number;
  messageVi: string;
  messageEn: string;
}

const COOLDOWN_MS = 6 * 60 * 60 * 1000; // 6 hours per rule

export function evaluateThresholdAlerts(
  rules: ThresholdAlertRule[],
  data: DailyUtilitiesPayload | null,
  respectCooldown = true
): TriggeredThresholdAlert[] {
  if (!data) return [];
  const now = Date.now();
  const hits: TriggeredThresholdAlert[] = [];

  for (const rule of rules) {
    if (!rule.enabled) continue;
    if (respectCooldown && rule.lastTriggeredAt && now - rule.lastTriggeredAt < COOLDOWN_MS) {
      continue;
    }
    const current = extractMetricValue(data, rule.metric);
    if (current === null || !Number.isFinite(current)) continue;
    const triggered =
      rule.operator === 'gte' ? current >= rule.threshold : current <= rule.threshold;
    if (!triggered) continue;

    const meta = getMetricMeta(rule.metric);
    const fmt = (v: number) =>
      rule.metric === 'usdVnd' || rule.metric === 'ron95' || rule.metric === 'btcUsd'
        ? Math.round(v).toLocaleString('vi-VN')
        : rule.metric === 'goldSjc' || rule.metric === 'vnIndexAbsPct'
          ? v.toFixed(1)
          : Math.round(v).toString();
    const opVi = rule.operator === 'gte' ? 'vượt ngưỡng' : 'giảm dưới';
    const opEn = rule.operator === 'gte' ? 'crossed above' : 'dropped below';

    hits.push({
      rule,
      currentValue: current,
      messageVi: `${meta.labelVi} hiện ở mức ${fmt(current)}${meta.unit} (${opVi} ${fmt(rule.threshold)}${meta.unit}).`,
      messageEn: `${meta.labelEn} is now ${fmt(current)}${meta.unit} (${opEn} ${fmt(rule.threshold)}${meta.unit}).`,
    });
  }

  return hits;
}

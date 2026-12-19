import React, { useMemo, useState } from 'react';
import { Calculator } from 'lucide-react';
import type { DailyUtilitiesPayload } from './DailyLifeHubModal';
import type { WalletCalcTopic } from '../lib/editorialInsights';
import type { Lang } from '../types';

interface WalletImpactCalculatorProps {
  topic: WalletCalcTopic;
  utilities: DailyUtilitiesPayload | null;
  lang: Lang;
}

const fmtVnd = (n: number) => `${Math.round(n).toLocaleString('vi-VN')} ₫`;

// EVN 6-tier residential retail electricity tariff (reference VND/kWh ex-VAT)
const EVN_TIERS = [
  { limit: 50, price: 1893 },
  { limit: 50, price: 1956 },
  { limit: 100, price: 2271 },
  { limit: 100, price: 2860 },
  { limit: 100, price: 3197 },
  { limit: Infinity, price: 3302 },
];

function calcElectricityBill(kwh: number): number {
  let remaining = Math.max(0, kwh);
  let total = 0;
  for (const tier of EVN_TIERS) {
    if (remaining <= 0) break;
    const used = Math.min(remaining, tier.limit);
    total += used * tier.price;
    remaining -= used;
  }
  return total * 1.08; // 8% VAT
}

// Vietnam Personal Income Tax (progressive 7 brackets, VND/month)
function calcVietnamPit(grossIncomeMil: number, dependents: number): {
  insurance: number;
  taxable: number;
  tax: number;
  net: number;
} {
  const gross = Math.max(0, grossIncomeMil) * 1_000_000;
  const insurance = Math.min(gross, 46_800_000) * 0.105; // BHXH 8% + BHYT 1.5% + BHTN 1%
  const personalDed = 11_000_000;
  const depDed = Math.max(0, dependents) * 4_400_000;
  const taxable = Math.max(0, gross - insurance - personalDed - depDed);

  const brackets = [
    { cap: 5_000_000, rate: 0.05 },
    { cap: 5_000_000, rate: 0.1 },
    { cap: 8_000_000, rate: 0.15 },
    { cap: 14_000_000, rate: 0.2 },
    { cap: 20_000_000, rate: 0.25 },
    { cap: 28_000_000, rate: 0.3 },
    { cap: Infinity, rate: 0.35 },
  ];

  let rem = taxable;
  let tax = 0;
  for (const b of brackets) {
    if (rem <= 0) break;
    const slice = Math.min(rem, b.cap);
    tax += slice * b.rate;
    rem -= slice;
  }

  return { insurance, taxable, tax, net: gross - insurance - tax };
}

export const WalletImpactCalculator: React.FC<WalletImpactCalculatorProps> = ({
  topic,
  utilities,
  lang,
}) => {
  const [fuelLiters, setFuelLiters] = useState('40');
  const [fuelDelta, setFuelDelta] = useState('1000');

  const [kwh, setKwh] = useState('250');
  const [elecPctDelta, setElecPctDelta] = useState('4.8');

  const [grossMil, setGrossMil] = useState('25');
  const [dependents, setDependents] = useState('1');

  const [loanBil, setLoanBil] = useState('1.5');
  const [ratePct, setRatePct] = useState('8.5');
  const [rateDelta, setRateDelta] = useState('1.0');

  const [usdAmt, setUsdAmt] = useState('1000');
  const [goldTaels, setGoldTaels] = useState('2');

  const liveRon95 = utilities?.fuel?.ron95Vnd || 21500;
  const liveUsdVnd = utilities?.fx?.usdVnd || 25450;
  const liveGoldMil = utilities?.gold?.sjcSellMil ?? utilities?.gold?.vndPerTaelMil ?? 120;

  const heading = useMemo(() => {
    const map: Record<WalletCalcTopic, { vi: string; en: string }> = {
      fuel: { vi: 'Ước tính tác động chi phí xăng xe', en: 'Personal fuel cost impact' },
      electricity: { vi: 'Ước tính hóa đơn điện hộ gia đình', en: 'Monthly electricity impact' },
      tax: { vi: 'Tính nhanh thuế TNCN & lương thực nhận', en: 'Quick Vietnam PIT & net pay' },
      loan: { vi: 'Ước tính chênh lệch lãi vay mỗi tháng', en: 'Loan rate impact estimator' },
      fx: { vi: 'Quy đổi nhanh tỷ giá USD/VND', en: 'Quick USD/VND impact' },
      gold: { vi: 'Ước tính giá trị vàng SJC hiện tại', en: 'Quick SJC gold valuation' },
    };
    return lang === 'vi' ? map[topic].vi : map[topic].en;
  }, [topic, lang]);

  return (
    <section className="mt-4 rounded-xl border border-stone-200/85 dark:border-stone-800/85 bg-[#FAF8F4] dark:bg-[#161412] p-3.5">
      <div className="flex items-center justify-between gap-2 pb-2 mb-3 border-b border-stone-200/70 dark:border-stone-800/70">
        <div className="flex items-center gap-1.5 min-w-0">
          <Calculator className="w-3.5 h-3.5 text-[#B91C1C] dark:text-[#F87171] shrink-0" />
          <h3 className="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate">
            {lang === 'vi' ? `Ví tiền của bạn · ${heading}` : `Wallet impact · ${heading}`}
          </h3>
        </div>
        <span className="text-[10px] text-stone-500 dark:text-stone-400 whitespace-nowrap">
          {lang === 'vi' ? 'Tham khảo nhanh' : 'Quick estimate'}
        </span>
      </div>

      {topic === 'fuel' && (() => {
        const liters = Math.max(0, Number(fuelLiters) || 0);
        const delta = Number(fuelDelta) || 0;
        const monthly = liters * liveRon95;
        const diff = liters * delta;
        return (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end text-xs">
            <label className="space-y-1">
              <span className="text-[11px] text-stone-500 dark:text-stone-400">
                {lang === 'vi' ? 'Số lít xăng / tháng' : 'Liters / month'}
              </span>
              <input
                type="number"
                value={fuelLiters}
                onChange={(e) => setFuelLiters(e.target.value)}
                className="w-full h-8 px-2.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-stone-500 dark:text-stone-400">
                {lang === 'vi' ? 'Biến động giả định (₫/L)' : 'Price change (VND/L)'}
              </span>
              <input
                type="number"
                step="100"
                value={fuelDelta}
                onChange={(e) => setFuelDelta(e.target.value)}
                className="w-full h-8 px-2.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 tabular-nums"
              />
            </label>
            <div className="rounded-lg bg-white dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800 px-3 py-1.5">
              <div className="text-[10.5px] text-stone-500 dark:text-stone-400">
                {lang === 'vi' ? `Chi/tháng (${Math.round(liveRon95).toLocaleString('vi-VN')}₫/L)` : 'Est. monthly'}
              </div>
              <div className="text-sm font-semibold text-stone-950 dark:text-stone-50 tabular-nums">
                {fmtVnd(monthly)}
              </div>
              <div className={`text-[10.5px] font-medium tabular-nums ${diff > 0 ? 'text-[#B91C1C] dark:text-[#F87171]' : diff < 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-stone-500'}`}>
                {diff >= 0 ? `+${fmtVnd(diff)}` : fmtVnd(diff)} / {lang === 'vi' ? 'tháng' : 'mo'}
              </div>
            </div>
          </div>
        );
      })()}

      {topic === 'electricity' && (() => {
        const usage = Math.max(0, Number(kwh) || 0);
        const pct = Number(elecPctDelta) || 0;
        const baseBill = calcElectricityBill(usage);
        const diff = baseBill * (pct / 100);
        return (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end text-xs">
            <label className="space-y-1">
              <span className="text-[11px] text-stone-500 dark:text-stone-400">
                {lang === 'vi' ? 'Sản lượng điện (kWh/tháng)' : 'Usage (kWh/month)'}
              </span>
              <input
                type="number"
                value={kwh}
                onChange={(e) => setKwh(e.target.value)}
                className="w-full h-8 px-2.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-stone-500 dark:text-stone-400">
                {lang === 'vi' ? 'Điều chỉnh giả định (%)' : 'Rate change (%)'}
              </span>
              <input
                type="number"
                step="0.5"
                value={elecPctDelta}
                onChange={(e) => setElecPctDelta(e.target.value)}
                className="w-full h-8 px-2.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 tabular-nums"
              />
            </label>
            <div className="rounded-lg bg-white dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800 px-3 py-1.5">
              <div className="text-[10.5px] text-stone-500 dark:text-stone-400">
                {lang === 'vi' ? 'Hóa đơn ước tính (gồm VAT 8%)' : 'Est. bill (incl. 8% VAT)'}
              </div>
              <div className="text-sm font-semibold text-stone-950 dark:text-stone-50 tabular-nums">
                {fmtVnd(baseBill)}
              </div>
              <div className={`text-[10.5px] font-medium tabular-nums ${diff > 0 ? 'text-[#B91C1C] dark:text-[#F87171]' : diff < 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-stone-500'}`}>
                {diff >= 0 ? `+${fmtVnd(diff)}` : fmtVnd(diff)} / {lang === 'vi' ? 'tháng' : 'mo'}
              </div>
            </div>
          </div>
        );
      })()}

      {topic === 'tax' && (() => {
        const res = calcVietnamPit(Number(grossMil) || 0, Number(dependents) || 0);
        return (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end text-xs">
            <label className="space-y-1">
              <span className="text-[11px] text-stone-500 dark:text-stone-400">
                {lang === 'vi' ? 'Lương Gross (triệu ₫)' : 'Gross salary (M VND)'}
              </span>
              <input
                type="number"
                value={grossMil}
                onChange={(e) => setGrossMil(e.target.value)}
                className="w-full h-8 px-2.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-stone-500 dark:text-stone-400">
                {lang === 'vi' ? 'Số người phụ thuộc' : 'Dependents'}
              </span>
              <input
                type="number"
                min="0"
                value={dependents}
                onChange={(e) => setDependents(e.target.value)}
                className="w-full h-8 px-2.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 tabular-nums"
              />
            </label>
            <div className="rounded-lg bg-white dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800 px-3 py-1.5">
              <div className="text-[10.5px] text-stone-500 dark:text-stone-400">
                {lang === 'vi' ? 'Lương Net ước tính' : 'Est. net pay'}
              </div>
              <div className="text-sm font-semibold text-stone-950 dark:text-stone-50 tabular-nums">
                {fmtVnd(res.net)}
              </div>
              <div className="text-[10.5px] text-stone-500 dark:text-stone-400 tabular-nums">
                {lang === 'vi' ? `Thuế TNCN: ${fmtVnd(res.tax)}` : `PIT: ${fmtVnd(res.tax)}`}
              </div>
            </div>
          </div>
        );
      })()}

      {topic === 'loan' && (() => {
        const principal = Math.max(0, Number(loanBil) || 0) * 1_000_000_000;
        const rate = Math.max(0, Number(ratePct) || 0);
        const dRate = Number(rateDelta) || 0;
        const monthlyInterest = (principal * (rate / 100)) / 12;
        const monthlyDiff = (principal * (dRate / 100)) / 12;
        return (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end text-xs">
            <label className="space-y-1">
              <span className="text-[11px] text-stone-500 dark:text-stone-400">
                {lang === 'vi' ? 'Dư nợ (tỷ ₫)' : 'Loan balance (B VND)'}
              </span>
              <input
                type="number"
                step="0.1"
                value={loanBil}
                onChange={(e) => setLoanBil(e.target.value)}
                className="w-full h-8 px-2.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-stone-500 dark:text-stone-400">
                {lang === 'vi' ? 'Lãi suất / Biên độ (±%)' : 'Rate / Delta (±%)'}
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="number"
                  step="0.1"
                  value={ratePct}
                  onChange={(e) => setRatePct(e.target.value)}
                  className="w-full h-8 px-2 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 tabular-nums"
                />
                <input
                  type="number"
                  step="0.25"
                  value={rateDelta}
                  onChange={(e) => setRateDelta(e.target.value)}
                  className="w-full h-8 px-2 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 tabular-nums"
                />
              </div>
            </label>
            <div className="rounded-lg bg-white dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800 px-3 py-1.5">
              <div className="text-[10.5px] text-stone-500 dark:text-stone-400">
                {lang === 'vi' ? 'Tiền lãi tháng đầu' : 'Monthly interest'}
              </div>
              <div className="text-sm font-semibold text-stone-950 dark:text-stone-50 tabular-nums">
                {fmtVnd(monthlyInterest)}
              </div>
              <div className={`text-[10.5px] font-medium tabular-nums ${monthlyDiff > 0 ? 'text-[#B91C1C] dark:text-[#F87171]' : 'text-emerald-700 dark:text-emerald-400'}`}>
                {monthlyDiff >= 0 ? `+${fmtVnd(monthlyDiff)}` : fmtVnd(monthlyDiff)} / {lang === 'vi' ? 'tháng' : 'mo'}
              </div>
            </div>
          </div>
        );
      })()}

      {topic === 'fx' && (() => {
        const amt = Math.max(0, Number(usdAmt) || 0);
        const total = amt * liveUsdVnd;
        const delta200 = amt * 200;
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-end text-xs">
            <label className="space-y-1">
              <span className="text-[11px] text-stone-500 dark:text-stone-400">
                {lang === 'vi' ? 'Số tiền USD' : 'Amount in USD'}
              </span>
              <input
                type="number"
                value={usdAmt}
                onChange={(e) => setUsdAmt(e.target.value)}
                className="w-full h-8 px-2.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 tabular-nums"
              />
            </label>
            <div className="rounded-lg bg-white dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800 px-3 py-1.5">
              <div className="text-[10.5px] text-stone-500 dark:text-stone-400">
                {lang === 'vi' ? `Quy đổi (~${Math.round(liveUsdVnd).toLocaleString('vi-VN')} ₫/USD)` : 'Converted VND'}
              </div>
              <div className="text-sm font-semibold text-stone-950 dark:text-stone-50 tabular-nums">
                {fmtVnd(total)}
              </div>
              <div className="text-[10.5px] text-stone-500 dark:text-stone-400 tabular-nums">
                {lang === 'vi' ? `Mỗi ±200₫ tỷ giá: ±${fmtVnd(delta200)}` : `Per ±200₫ move: ±${fmtVnd(delta200)}`}
              </div>
            </div>
          </div>
        );
      })()}

      {topic === 'gold' && (() => {
        const qty = Math.max(0, Number(goldTaels) || 0);
        const total = qty * liveGoldMil * 1_000_000;
        const move1Mil = qty * 1_000_000;
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-end text-xs">
            <label className="space-y-1">
              <span className="text-[11px] text-stone-500 dark:text-stone-400">
                {lang === 'vi' ? 'Số lượng vàng (lượng)' : 'Gold quantity (taels)'}
              </span>
              <input
                type="number"
                step="0.5"
                value={goldTaels}
                onChange={(e) => setGoldTaels(e.target.value)}
                className="w-full h-8 px-2.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 tabular-nums"
              />
            </label>
            <div className="rounded-lg bg-white dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800 px-3 py-1.5">
              <div className="text-[10.5px] text-stone-500 dark:text-stone-400">
                {lang === 'vi' ? `Giá trị ước tính (~${liveGoldMil.toFixed(1)} tr/lượng)` : 'Estimated value'}
              </div>
              <div className="text-sm font-semibold text-stone-950 dark:text-stone-50 tabular-nums">
                {fmtVnd(total)}
              </div>
              <div className="text-[10.5px] text-stone-500 dark:text-stone-400 tabular-nums">
                {lang === 'vi' ? `Mỗi ±1 tr/lượng: ±${fmtVnd(move1Mil)}` : `Per ±1M move: ±${fmtVnd(move1Mil)}`}
              </div>
            </div>
          </div>
        );
      })()}
    </section>
  );
};

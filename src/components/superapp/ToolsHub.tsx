import React, { useEffect, useState } from 'react';
import {
  Calculator,
  CheckSquare,
  Clock,
  Coins,
  Copy,
  Download,
  GitBranch,
  Globe,
  Languages,
  Plus,
  QrCode,
  Ruler,
  Target,
  Trash2,
  Wrench,
} from 'lucide-react';
import type { VistaXpState } from '../../lib/vistaXp';
import type { UiLocale } from '../../lib/i18n';
import { SUPER_APP_LOCALE, TOOL_LABELS } from '../../lib/superAppI18n';

interface ToolsHubProps {
  locale?: UiLocale;
  xpState: VistaXpState;
  onUpdateXpState: (next: VistaXpState) => void;
}

type ToolId = 'calc' | 'unit' | 'currency' | 'clock' | 'timer' | 'translate' | 'dict' | 'qr' | 'todo' | 'goals' | 'expense' | 'mindmap';

const TOOLS: { id: ToolId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'calc', label: 'Máy tính', icon: Calculator },
  { id: 'unit', label: 'Đơn vị', icon: Ruler },
  { id: 'currency', label: 'Tiền tệ', icon: Coins },
  { id: 'clock', label: 'Giờ TG', icon: Globe },
  { id: 'timer', label: 'Bấm giờ', icon: Clock },
  { id: 'translate', label: 'Dịch', icon: Languages },
  { id: 'dict', label: 'Từ điển', icon: Languages },
  { id: 'qr', label: 'Mã QR', icon: QrCode },
  { id: 'todo', label: 'To-Do', icon: CheckSquare },
  { id: 'goals', label: 'Mục tiêu', icon: Target },
  { id: 'expense', label: 'Chi tiêu', icon: Coins },
  { id: 'mindmap', label: 'Mind Map', icon: GitBranch },
];

/** Safe arithmetic parser supporting + - * / ( ) and decimals without eval(). */
function safeEvaluateMath(expr: string): number | null {
  const tokens = expr.replace(/\s+/g, '').match(/(\d+(?:\.\d+)?|[+\-*/()])/g);
  if (!tokens || tokens.join('') !== expr.replace(/\s+/g, '')) return null;
  let pos = 0;
  const parseExpr = (): number => {
    let val = parseTerm();
    while (tokens[pos] === '+' || tokens[pos] === '-') {
      const op = tokens[pos++];
      const rhs = parseTerm();
      val = op === '+' ? val + rhs : val - rhs;
    }
    return val;
  };
  const parseTerm = (): number => {
    let val = parseFactor();
    while (tokens[pos] === '*' || tokens[pos] === '/') {
      const op = tokens[pos++];
      const rhs = parseFactor();
      val = op === '*' ? val * rhs : val / rhs;
    }
    return val;
  };
  const parseFactor = (): number => {
    const t = tokens[pos];
    if (t === '+') {
      pos++;
      return parseFactor();
    }
    if (t === '-') {
      pos++;
      return -parseFactor();
    }
    if (t === '(') {
      pos++;
      const val = parseExpr();
      if (tokens[pos++] !== ')') throw new Error('paren');
      return val;
    }
    const n = Number(t);
    if (!Number.isFinite(n)) throw new Error('num');
    pos++;
    return n;
  };
  try {
    const res = parseExpr();
    if (pos !== tokens.length || !Number.isFinite(res)) return null;
    return res;
  } catch {
    return null;
  }
}

const REFERENCE_RATES_TO_USD: Record<'USD' | 'VND' | 'THB' | 'IDR', number> = {
  USD: 1,
  VND: 25400,
  THB: 34.5,
  IDR: 15800,
};

const WORLD_ZONES = [
  { label: 'Hà Nội / TP.HCM (VN)', tz: 'Asia/Ho_Chi_Minh' },
  { label: 'Bangkok (TH)', tz: 'Asia/Bangkok' },
  { label: 'Jakarta (ID)', tz: 'Asia/Jakarta' },
  { label: 'Singapore (SG)', tz: 'Asia/Singapore' },
  { label: 'Tokyo (JP)', tz: 'Asia/Tokyo' },
  { label: 'London (UK)', tz: 'Europe/London' },
  { label: 'New York (US)', tz: 'America/New_York' },
];

export const ToolsHub: React.FC<ToolsHubProps> = ({ locale = 'vi', xpState, onUpdateXpState }) => {
  const txt = SUPER_APP_LOCALE[locale];
  const [tool, setTool] = useState<ToolId>('calc');

  // Calculator
  const [calcExpr, setCalcExpr] = useState('(125 + 75) * 2');
  const [calcOut, setCalcOut] = useState<string>('400');

  // Unit
  const [unitKind, setUnitKind] = useState<'km_mi' | 'kg_lb' | 'c_f' | 'mb_gb'>('km_mi');
  const [unitVal, setUnitVal] = useState('10');

  // Currency
  const [curAmt, setCurAmt] = useState('100000');
  const [curFrom, setCurFrom] = useState<'USD' | 'VND' | 'THB' | 'IDR'>('VND');
  const [curTo, setCurTo] = useState<'USD' | 'VND' | 'THB' | 'IDR'>('THB');

  // Clock
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (tool !== 'clock') return;
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, [tool]);

  // Stopwatch
  const [running, setRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [running]);

  // Translator
  const [trText, setTrText] = useState('');
  const [trTo, setTrTo] = useState<'vi' | 'en' | 'th' | 'id'>('vi');
  const [trResult, setTrResult] = useState('');
  const [trLoading, setTrLoading] = useState(false);

  // Dictionary
  const [dictWord, setDictWord] = useState('');
  const [dictRes, setDictRes] = useState<{ word?: string; meaningVi?: string; pronunciation?: string; example?: string; error?: string } | null>(null);
  const [dictLoading, setDictLoading] = useState(false);

  // QR Matrix (deterministic visual share badge + copyable link — zero external tracking APIs)
  const [qrInput, setQrInput] = useState('https://vista24.asia');
  const [qrCopied, setQrCopied] = useState(false);

  // Todos / Goals / Expenses / Mind map
  const [todoInput, setTodoInput] = useState('');
  const [goalInput, setGoalInput] = useState('');
  const [expLabel, setExpLabel] = useState('');
  const [expAmt, setExpAmt] = useState('');
  const [expCat, setExpCat] = useState('Ăn uống');
  const [mmInput, setMmInput] = useState('');

  const handleCalc = (e: React.FormEvent) => {
    e.preventDefault();
    const val = safeEvaluateMath(calcExpr);
    setCalcOut(val === null ? 'Biểu thức chưa hợp lệ' : String(Number(val.toFixed(8))));
  };

  const computeUnit = () => {
    const v = Number(unitVal);
    if (!Number.isFinite(v)) return 'Nhập số hợp lệ';
    if (unitKind === 'km_mi') return `${v} km = ${(v * 0.621371).toFixed(3)} mi · ${v} mi = ${(v / 0.621371).toFixed(3)} km`;
    if (unitKind === 'kg_lb') return `${v} kg = ${(v * 2.20462).toFixed(3)} lb · ${v} lb = ${(v / 2.20462).toFixed(3)} kg`;
    if (unitKind === 'c_f') return `${v}°C = ${((v * 9) / 5 + 32).toFixed(2)}°F · ${v}°F = ${(((v - 32) * 5) / 9).toFixed(2)}°C`;
    return `${v} MB = ${(v / 1024).toFixed(4)} GB · ${v} GB = ${(v * 1024).toFixed(1)} MB`;
  };

  const computeCurrency = () => {
    const amt = Number(curAmt);
    if (!Number.isFinite(amt)) return '—';
    const usd = amt / REFERENCE_RATES_TO_USD[curFrom];
    const out = usd * REFERENCE_RATES_TO_USD[curTo];
    return `${out.toLocaleString('vi-VN', { maximumFractionDigits: curTo === 'USD' ? 2 : 0 })} ${curTo}`;
  };

  const handleTranslate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trText.trim()) return;
    setTrLoading(true);
    setTrResult('');
    try {
      const res = await fetch('/api/ai/translate-text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: trText.trim(), from: 'auto', to: trTo }),
      });
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) {
        setTrResult('Máy chủ API dịch thuật chưa phản hồi JSON hợp lệ.');
        return;
      }
      const data = await res.json();
      setTrResult(data.translation || data.error || 'Không dịch được lúc này.');
    } catch {
      setTrResult('Lỗi kết nối dịch vụ dịch.');
    } finally {
      setTrLoading(false);
    }
  };

  const handleDict = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dictWord.trim()) return;
    setDictLoading(true);
    setDictRes(null);
    try {
      const res = await fetch('/api/ai/vocab', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ word: dictWord.trim(), sentence: '' }),
      });
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) {
        setDictRes({ error: 'Máy chủ API từ điển chưa phản hồi JSON hợp lệ.' });
        return;
      }
      const data = await res.json();
      if (!res.ok) setDictRes({ error: data.error || 'Không tra được từ.' });
      else setDictRes({ word: data.word || dictWord.trim(), meaningVi: data.meaning || data.meaningVi || data.definitionVi, pronunciation: data.ipa || data.pronunciation, example: data.example || data.exampleEn });
    } catch {
      setDictRes({ error: 'Lỗi kết nối từ điển.' });
    } finally {
      setDictLoading(false);
    }
  };

  const exportExpensesCsv = () => {
    const header = 'Ngay,Noi dung,Danh muc,So tien (VND)\n';
    const rows = xpState.expenses
      .map((x) => `${x.date},"${x.label.replace(/"/g, '""')}","${x.category}",${x.amount}`)
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vista24-chi-tieu-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Build deterministic 11x11 pattern for quick visual code preview (link copy is primary action)
  const hashBits = (str: string): boolean[] => {
    const bits: boolean[] = [];
    let h = 2166136261;
    for (let i = 0; i < 121; i++) {
      const ch = str.charCodeAt(i % Math.max(1, str.length)) || 42;
      h ^= ch + i;
      h = Math.imul(h, 16777619);
      bits.push((h & 1) === 1);
    }
    return bits;
  };
  const qrBits = hashBits(qrInput.trim() || 'vista24.asia');

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-stone-900 flex items-center gap-2">
          <Wrench className="w-5 h-5 text-red-700" /> {txt.toolsTitle}
        </h2>
        <p className="text-xs text-stone-600 mt-0.5">{txt.toolsSubtitle}</p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {TOOLS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTool(t.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition-colors ${
                tool === t.id ? 'bg-red-700 text-white border-red-700' : 'bg-white text-stone-700 border-stone-200 hover:border-stone-400'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {TOOL_LABELS[locale][t.id] || t.label}
            </button>
          );
        })}
      </div>

      <div className="bg-white border border-stone-200 rounded-xl p-5">
        {tool === 'calc' && (
          <form onSubmit={handleCalc} className="space-y-3 max-w-md">
            <label className="text-xs font-semibold text-stone-700 block">Biểu thức (+ − * / và dấu ngoặc)</label>
            <div className="flex gap-2">
              <input value={calcExpr} onChange={(e) => setCalcExpr(e.target.value)} className="flex-1 text-sm border border-stone-300 rounded-lg px-3 py-2 font-mono" />
              <button type="submit" className="px-4 py-2 rounded-lg bg-red-700 text-white text-xs font-semibold cursor-pointer">Tính</button>
            </div>
            <div className="p-3 rounded-lg bg-stone-50 border border-stone-200 font-mono text-lg font-bold text-stone-900">= {calcOut}</div>
          </form>
        )}

        {tool === 'unit' && (
          <div className="space-y-3 max-w-md">
            <div className="flex flex-wrap gap-1.5">
              {([['km_mi', 'km ↔ mi'], ['kg_lb', 'kg ↔ lb'], ['c_f', '°C ↔ °F'], ['mb_gb', 'MB ↔ GB']] as const).map(([id, lbl]) => (
                <button key={id} onClick={() => setUnitKind(id)} className={`px-2.5 py-1 rounded-full text-xs border cursor-pointer ${unitKind === id ? 'bg-stone-900 text-white border-stone-900' : 'bg-white border-stone-300 text-stone-700'}`}>{lbl}</button>
              ))}
            </div>
            <input type="number" value={unitVal} onChange={(e) => setUnitVal(e.target.value)} className="w-full text-sm border border-stone-300 rounded-lg px-3 py-2" />
            <div className="p-3 rounded-lg bg-stone-50 border border-stone-200 text-sm font-semibold text-stone-800">{computeUnit()}</div>
          </div>
        )}

        {tool === 'currency' && (
          <div className="space-y-3 max-w-md">
            <div className="grid grid-cols-3 gap-2">
              <input type="number" value={curAmt} onChange={(e) => setCurAmt(e.target.value)} className="col-span-3 sm:col-span-1 text-sm border border-stone-300 rounded-lg px-3 py-2" />
              <select value={curFrom} onChange={(e) => setCurFrom(e.target.value as 'USD' | 'VND' | 'THB' | 'IDR')} className="text-sm border border-stone-300 rounded-lg px-2 py-2 bg-white">
                {(['VND', 'THB', 'IDR', 'USD'] as const).map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <select value={curTo} onChange={(e) => setCurTo(e.target.value as 'USD' | 'VND' | 'THB' | 'IDR')} className="text-sm border border-stone-300 rounded-lg px-2 py-2 bg-white">
                {(['THB', 'IDR', 'VND', 'USD'] as const).map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="p-3 rounded-lg bg-stone-50 border border-stone-200 text-lg font-bold text-stone-900">≈ {computeCurrency()}</div>
            <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-2.5 py-1.5">
              Tỷ giá tham khảo tĩnh (mốc 1 USD ≈ 25.400 VND · 34,5 THB · 15.800 IDR) — kiểm tra ngân hàng khi giao dịch thực tế.
            </p>
          </div>
        )}

        {tool === 'clock' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {WORLD_ZONES.map((z) => (
              <div key={z.tz} className="p-3 rounded-lg bg-stone-50 border border-stone-200">
                <p className="text-xs font-semibold text-stone-600">{z.label}</p>
                <p className="text-xl font-bold font-mono text-stone-900 mt-0.5">
                  {now.toLocaleTimeString('vi-VN', { timeZone: z.tz, hour12: false })}
                </p>
                <p className="text-[11px] text-stone-500">{now.toLocaleDateString('vi-VN', { timeZone: z.tz })}</p>
              </div>
            ))}
          </div>
        )}

        {tool === 'timer' && (
          <div className="space-y-3 max-w-sm text-center">
            <div className="text-4xl font-mono font-bold text-stone-900 py-4 bg-stone-50 border border-stone-200 rounded-xl">
              {String(Math.floor(elapsedSec / 60)).padStart(2, '0')}:{String(elapsedSec % 60).padStart(2, '0')}
            </div>
            <div className="flex justify-center gap-2">
              <button onClick={() => setRunning((r) => !r)} className="px-4 py-2 rounded-lg bg-red-700 text-white text-xs font-semibold cursor-pointer">
                {running ? 'Tạm dừng' : 'Bắt đầu'}
              </button>
              <button onClick={() => { setRunning(false); setElapsedSec(0); }} className="px-4 py-2 rounded-lg border border-stone-300 bg-white text-xs font-semibold cursor-pointer">
                Đặt lại
              </button>
            </div>
          </div>
        )}

        {tool === 'translate' && (
          <form onSubmit={handleTranslate} className="space-y-3 max-w-xl">
            <textarea rows={3} value={trText} onChange={(e) => setTrText(e.target.value)} placeholder="Dán câu tiếng Thái, Indonesia, Anh hoặc Việt cần dịch..." className="w-full text-sm border border-stone-300 rounded-lg px-3 py-2" />
            <div className="flex items-center gap-2">
              <select value={trTo} onChange={(e) => setTrTo(e.target.value as 'vi' | 'en' | 'th' | 'id')} className="text-xs border border-stone-300 rounded-lg px-2.5 py-2 bg-white">
                <option value="vi">Sang Tiếng Việt</option>
                <option value="en">Sang Tiếng Anh</option>
                <option value="th">Sang Tiếng Thái</option>
                <option value="id">Sang Tiếng Indonesia</option>
              </select>
              <button type="submit" disabled={trLoading} className="px-4 py-2 rounded-lg bg-red-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60">
                {trLoading ? 'Đang dịch…' : 'Dịch ngay'}
              </button>
            </div>
            {trResult && <div className="p-3 rounded-lg bg-stone-50 border border-stone-200 text-sm text-stone-800 whitespace-pre-wrap">{trResult}</div>}
          </form>
        )}

        {tool === 'dict' && (
          <form onSubmit={handleDict} className="space-y-3 max-w-md">
            <div className="flex gap-2">
              <input value={dictWord} onChange={(e) => setDictWord(e.target.value)} placeholder="Nhập từ tiếng Anh báo chí (vd: inflation)..." className="flex-1 text-sm border border-stone-300 rounded-lg px-3 py-2" />
              <button type="submit" disabled={dictLoading} className="px-4 py-2 rounded-lg bg-red-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60">
                {dictLoading ? 'Tra…' : 'Tra từ'}
              </button>
            </div>
            {dictRes?.error && <p className="text-xs text-red-700">{dictRes.error}</p>}
            {dictRes && !dictRes.error && (
              <div className="p-3 rounded-lg bg-stone-50 border border-stone-200 text-xs space-y-1">
                <p className="text-sm font-bold text-stone-900">{dictRes.word} {dictRes.pronunciation && <span className="font-normal text-stone-500">{dictRes.pronunciation}</span>}</p>
                {dictRes.meaningVi && <p className="text-stone-800"><strong>Nghĩa:</strong> {dictRes.meaningVi}</p>}
                {dictRes.example && <p className="text-stone-600 italic">{dictRes.example}</p>}
              </div>
            )}
          </form>
        )}

        {tool === 'qr' && (
          <div className="space-y-3 max-w-md">
            <input value={qrInput} onChange={(e) => setQrInput(e.target.value)} placeholder="https://vista24.asia" className="w-full text-sm border border-stone-300 rounded-lg px-3 py-2" />
            <div className="flex items-center gap-4">
              <div className="grid grid-cols-11 gap-0.5 p-2 bg-white border-2 border-stone-900 rounded w-28 h-28 shrink-0">
                {qrBits.map((on, i) => (
                  <span key={i} className={on ? 'bg-stone-900' : 'bg-white'} />
                ))}
              </div>
              <div className="space-y-2 text-xs text-stone-600">
                <p>Mã chia sẻ nhanh cục bộ (không gửi URL sang dịch vụ QR bên thứ ba).</p>
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText(qrInput).catch(() => {});
                    setQrCopied(true);
                    setTimeout(() => setQrCopied(false), 1800);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-stone-900 text-white font-medium cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" /> {qrCopied ? 'Đã sao chép!' : 'Sao chép liên kết'}
                </button>
              </div>
            </div>
          </div>
        )}

        {tool === 'todo' && (
          <div className="space-y-3 max-w-lg">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!todoInput.trim()) return;
                onUpdateXpState({ ...xpState, todos: [{ id: Date.now().toString(), text: todoInput.trim(), done: false }, ...xpState.todos] });
                setTodoInput('');
              }}
              className="flex gap-2"
            >
              <input value={todoInput} onChange={(e) => setTodoInput(e.target.value)} placeholder="Thêm việc cần làm..." className="flex-1 text-xs border border-stone-300 rounded-lg px-3 py-2" />
              <button type="submit" className="px-3 py-2 rounded-lg bg-red-700 text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1"><Plus className="w-3.5 h-3.5" /> Thêm</button>
            </form>
            <div className="space-y-1.5">
              {xpState.todos.length === 0 && <p className="text-xs text-stone-500">Chưa có công việc nào.</p>}
              {xpState.todos.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-stone-200 bg-stone-50/70">
                  <label className="flex items-center gap-2 text-xs text-stone-800 cursor-pointer flex-1">
                    <input
                      type="checkbox"
                      checked={item.done}
                      onChange={() => onUpdateXpState({ ...xpState, todos: xpState.todos.map((x) => (x.id === item.id ? { ...x, done: !x.done } : x)) })}
                    />
                    <span className={item.done ? 'line-through text-stone-400' : ''}>{item.text}</span>
                  </label>
                  <button onClick={() => onUpdateXpState({ ...xpState, todos: xpState.todos.filter((x) => x.id !== item.id) })} className="text-stone-400 hover:text-red-700 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              ))}
            </div>
          </div>
        )}

        {tool === 'goals' && (
          <div className="space-y-3 max-w-lg">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!goalInput.trim()) return;
                onUpdateXpState({ ...xpState, goals: [{ id: Date.now().toString(), title: goalInput.trim(), progress: 0 }, ...xpState.goals] });
                setGoalInput('');
              }}
              className="flex gap-2"
            >
              <input value={goalInput} onChange={(e) => setGoalInput(e.target.value)} placeholder="Mục tiêu mới (vd: Đọc 5 bài Learn tuần này)..." className="flex-1 text-xs border border-stone-300 rounded-lg px-3 py-2" />
              <button type="submit" className="px-3 py-2 rounded-lg bg-red-700 text-white text-xs font-semibold cursor-pointer">Thêm</button>
            </form>
            <div className="space-y-2.5">
              {xpState.goals.length === 0 && <p className="text-xs text-stone-500">Chưa có mục tiêu cá nhân nào.</p>}
              {xpState.goals.map((g) => (
                <div key={g.id} className="p-3 rounded-lg border border-stone-200 bg-stone-50/70 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-stone-900">{g.title}</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-red-700 font-bold">{g.progress}%</span>
                      <button onClick={() => onUpdateXpState({ ...xpState, goals: xpState.goals.filter((x) => x.id !== g.id) })} className="text-stone-400 hover:text-red-700 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={g.progress}
                    onChange={(e) => onUpdateXpState({ ...xpState, goals: xpState.goals.map((x) => (x.id === g.id ? { ...x, progress: Number(e.target.value) } : x)) })}
                    className="w-full accent-red-700"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {tool === 'expense' && (
          <div className="space-y-3 max-w-xl">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const amt = Number(expAmt);
                if (!expLabel.trim() || !Number.isFinite(amt) || amt <= 0) return;
                onUpdateXpState({
                  ...xpState,
                  expenses: [{ id: Date.now().toString(), label: expLabel.trim(), amount: amt, category: expCat, date: new Date().toISOString().slice(0, 10) }, ...xpState.expenses],
                });
                setExpLabel('');
                setExpAmt('');
              }}
              className="grid grid-cols-1 sm:grid-cols-4 gap-2"
            >
              <input value={expLabel} onChange={(e) => setExpLabel(e.target.value)} placeholder="Nội dung..." className="text-xs border border-stone-300 rounded-lg px-2.5 py-2 sm:col-span-2" />
              <input type="number" value={expAmt} onChange={(e) => setExpAmt(e.target.value)} placeholder="VND" className="text-xs border border-stone-300 rounded-lg px-2.5 py-2" />
              <select value={expCat} onChange={(e) => setExpCat(e.target.value)} className="text-xs border border-stone-300 rounded-lg px-2 py-2 bg-white">
                {['Ăn uống', 'Đi lại', 'Học tập', 'Khác'].map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <div className="sm:col-span-4 flex items-center justify-between pt-1">
                <span className="text-xs font-semibold text-stone-800">
                  Tổng: {xpState.expenses.reduce((s, x) => s + x.amount, 0).toLocaleString('vi-VN')} VND
                </span>
                <div className="flex gap-2">
                  <button type="button" onClick={exportExpensesCsv} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-stone-300 bg-white text-xs font-medium cursor-pointer">
                    <Download className="w-3.5 h-3.5" /> Xuất CSV
                  </button>
                  <button type="submit" className="px-3 py-1.5 rounded-lg bg-red-700 text-white text-xs font-semibold cursor-pointer">Ghi chi tiêu</button>
                </div>
              </div>
            </form>
            <div className="space-y-1.5">
              {xpState.expenses.map((x) => (
                <div key={x.id} className="flex items-center justify-between text-xs p-2.5 rounded-lg border border-stone-200 bg-stone-50">
                  <span><strong>{x.label}</strong> · {x.category} · {x.date}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-stone-900">{x.amount.toLocaleString('vi-VN')} đ</span>
                    <button onClick={() => onUpdateXpState({ ...xpState, expenses: xpState.expenses.filter((i) => i.id !== x.id) })} className="text-stone-400 hover:text-red-700 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tool === 'mindmap' && (
          <div className="space-y-3 max-w-xl">
            <div className="p-4 rounded-xl bg-stone-50 border border-stone-200 space-y-3">
              <div className="w-fit px-3 py-1.5 rounded-lg bg-red-700 text-white text-xs font-bold">
                {xpState.mindMap[0]?.label || 'Ý tưởng chính'}
              </div>
              <div className="pl-5 border-l-2 border-red-300 space-y-2">
                {(xpState.mindMap[0]?.children || []).map((child, idx) => (
                  <div key={`${child}-${idx}`} className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-white border border-stone-200 text-xs text-stone-800">
                    <span>{child}</span>
                    <button
                      onClick={() => {
                        const root = xpState.mindMap[0];
                        if (!root) return;
                        onUpdateXpState({
                          ...xpState,
                          mindMap: [{ ...root, children: root.children.filter((_, i) => i !== idx) }],
                        });
                      }}
                      className="text-stone-400 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!mmInput.trim()) return;
                const root = xpState.mindMap[0] || { id: 'root', label: 'Mục tiêu học tập tuần này', children: [] };
                onUpdateXpState({
                  ...xpState,
                  mindMap: [{ ...root, children: [...root.children, mmInput.trim()] }],
                });
                setMmInput('');
              }}
              className="flex gap-2"
            >
              <input value={mmInput} onChange={(e) => setMmInput(e.target.value)} placeholder="Thêm nhánh ý tưởng..." className="flex-1 text-xs border border-stone-300 rounded-lg px-3 py-2" />
              <button type="submit" className="px-3 py-2 rounded-lg bg-stone-900 text-white text-xs font-semibold cursor-pointer">Thêm nhánh</button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};

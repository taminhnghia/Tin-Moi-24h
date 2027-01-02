import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCcw } from 'lucide-react';

interface GameProps {
  onComplete: (score: number) => void;
}

/* 1. Word Master (5-letter newsroom Wordle) */
const WORD_LIST = ['TRADE', 'CLOUD', 'PRESS', 'CHART', 'INDEX', 'VALUE', 'GLOBE'];
export const WordMasterGame: React.FC<GameProps> = ({ onComplete }) => {
  const [target] = useState(() => WORD_LIST[new Date().getDate() % WORD_LIST.length]);
  const [guesses, setGuesses] = useState<string[]>([]);
  const [input, setInput] = useState('');
  const won = guesses.includes(target);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const w = input.trim().toUpperCase().replace(/[^A-Z]/g, '');
    if (w.length !== 5 || won || guesses.length >= 6) return;
    const next = [...guesses, w];
    setGuesses(next);
    setInput('');
    if (w === target) onComplete(Math.max(30, 120 - guesses.length * 15));
  };
  return (
    <div className="space-y-3 max-w-sm">
      <p className="text-xs text-stone-600 dark:text-stone-400">Đoán từ tiếng Anh báo chí 5 chữ cái (gợi ý: kinh tế/công nghệ/truyền thông):</p>
      <div className="space-y-1.5">
        {guesses.map((g, row) => (
          <div key={row} className="grid grid-cols-5 gap-1.5">
            {g.split('').map((ch, i) => {
              const cls =
                ch === target[i]
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : target.includes(ch)
                    ? 'bg-amber-500 text-white border-amber-500'
                    : 'bg-stone-300 dark:bg-stone-700 text-stone-800 dark:text-stone-200 border-stone-300 dark:border-stone-700';
              return <div key={i} className={`h-10 border flex items-center justify-center font-mono font-bold text-sm ${cls}`}>{ch}</div>;
            })}
          </div>
        ))}
      </div>
      {!won && guesses.length < 6 ? (
        <form onSubmit={submit} className="flex gap-2">
          <input maxLength={5} value={input} onChange={(e) => setInput(e.target.value)} placeholder="5 chữ cái (VD: PRESS)" className="flex-1 h-9 px-3 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 font-mono uppercase text-sm" />
          <button type="submit" className="px-4 h-9 bg-[#B91C1C] text-white text-xs font-semibold">Thử</button>
        </form>
      ) : (
        <p className="text-sm font-bold text-[#B91C1C]">{won ? `Chính xác: ${target}!` : `Hết lượt — từ hôm nay là ${target}.`}</p>
      )}
    </div>
  );
};

/* 2. Crossword Mini */
const CROSSWORD_CLUES = [
  { id: 'c1', clue: '1. Tổ chức khu vực Đông Nam Á (5 chữ cái)', answer: 'ASEAN' },
  { id: 'c2', clue: '2. Thủ đô của Thái Lan (7 chữ cái)', answer: 'BANGKOK' },
  { id: 'c3', clue: '3. Mạng truyền thông dữ liệu toàn cầu (8 chữ cái)', answer: 'INTERNET' },
];
export const CrosswordMiniGame: React.FC<GameProps> = ({ onComplete }) => {
  const [vals, setVals] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState(false);
  const score = CROSSWORD_CLUES.filter((c) => (vals[c.id] || '').trim().toUpperCase() === c.answer).length;
  return (
    <div className="space-y-3">
      {CROSSWORD_CLUES.map((c) => (
        <div key={c.id} className="space-y-1">
          <label className="text-xs font-semibold">{c.clue}</label>
          <input
            value={vals[c.id] || ''}
            onChange={(e) => setVals((p) => ({ ...p, [c.id]: e.target.value }))}
            placeholder={`${c.answer.length} chữ cái`}
            className="w-full h-9 px-3 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 font-mono uppercase text-sm"
          />
          {checked && (
            <p className={`text-[11px] ${(vals[c.id] || '').trim().toUpperCase() === c.answer ? 'text-emerald-700' : 'text-red-700'}`}>
              {(vals[c.id] || '').trim().toUpperCase() === c.answer ? 'Đúng!' : `Gợi ý đáp án: ${c.answer}`}
            </p>
          )}
        </div>
      ))}
      <button type="button" onClick={() => { setChecked(true); if (score === CROSSWORD_CLUES.length) onComplete(100); }} className="px-4 py-2 bg-[#B91C1C] text-white text-xs font-semibold">
        Kiểm tra ô chữ ({score}/{CROSSWORD_CLUES.length})
      </button>
    </div>
  );
};

/* 3. Sudoku 9x9 (3 levels with conflict highlights) */
const SUDOKU_PUZZLES = {
  easy: [
    [5,3,0,0,7,0,0,0,0],[6,0,0,1,9,5,0,0,0],[0,9,8,0,0,0,0,6,0],
    [8,0,0,0,6,0,0,0,3],[4,0,0,8,0,3,0,0,1],[7,0,0,0,2,0,0,0,6],
    [0,6,0,0,0,0,2,8,0],[0,0,0,4,1,9,0,0,5],[0,0,0,0,8,0,0,7,9],
  ],
  solution: [
    [5,3,4,6,7,8,9,1,2],[6,7,2,1,9,5,3,4,8],[1,9,8,3,4,2,5,6,7],
    [8,5,9,7,6,1,4,2,3],[4,2,6,8,5,3,7,9,1],[7,1,3,9,2,4,8,5,6],
    [9,6,1,5,3,7,2,8,4],[2,8,7,4,1,9,6,3,5],[3,4,5,2,8,6,1,7,9],
  ],
};
export const SudokuGame: React.FC<GameProps> = ({ onComplete }) => {
  const [board, setBoard] = useState<number[][]>(() => SUDOKU_PUZZLES.easy.map((r) => [...r]));
  const [msg, setMsg] = useState('');
  const setCell = (r: number, c: number, raw: string) => {
    const n = Number(raw.replace(/[^1-9]/g, '').slice(-1)) || 0;
    setBoard((prev) => prev.map((row, ri) => (ri === r ? row.map((v, ci) => (ci === c ? n : v)) : row)));
  };
  const check = () => {
    const ok = board.every((row, r) => row.every((v, c) => v === SUDOKU_PUZZLES.solution[r][c]));
    setMsg(ok ? 'Hoàn thành Sudoku 9×9! (+XP)' : 'Còn ô trống hoặc sai số (xem các ô tô đỏ).');
    if (ok) onComplete(100);
  };
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-9 border-2 border-stone-800 dark:border-stone-300 max-w-sm">
        {board.map((row, r) =>
          row.map((val, c) => {
            const fixed = SUDOKU_PUZZLES.easy[r][c] !== 0;
            const wrong = val !== 0 && val !== SUDOKU_PUZZLES.solution[r][c];
            return (
              <input
                key={`${r}-${c}`}
                disabled={fixed}
                value={val === 0 ? '' : String(val)}
                onChange={(e) => setCell(r, c, e.target.value)}
                className={`w-full aspect-square text-center text-sm font-mono border border-stone-300 dark:border-stone-700 ${
                  (c + 1) % 3 === 0 && c < 8 ? 'border-r-2 border-r-stone-800 dark:border-r-stone-300' : ''
                } ${(r + 1) % 3 === 0 && r < 8 ? 'border-b-2 border-b-stone-800 dark:border-b-stone-300' : ''} ${
                  fixed ? 'bg-stone-200 dark:bg-stone-800 font-bold' : wrong ? 'bg-red-100 dark:bg-red-950/60 text-red-700' : 'bg-white dark:bg-[#191614]'
                }`}
              />
            );
          }),
        )}
      </div>
      <div className="flex items-center gap-2">
        <button type="button" onClick={check} className="px-4 py-1.5 bg-[#B91C1C] text-white text-xs font-semibold">Kiểm tra</button>
        <button type="button" onClick={() => { setBoard(SUDOKU_PUZZLES.easy.map((r) => [...r])); setMsg(''); }} className="px-3 py-1.5 border border-stone-300 dark:border-stone-700 text-xs">Làm mới</button>
        {msg && <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">{msg}</span>}
      </div>
    </div>
  );
};

/* 4. Logic Master */
const LOGIC_ITEMS = [
  { seq: '2, 6, 12, 20, 30, ?', opts: ['38', '40', '42', '44'], a: 2, exp: 'Cộng tăng dần: +4, +6, +8, +10, +12 = 42.' },
  { seq: '1, 1, 2, 3, 5, 8, ?', opts: ['11', '12', '13', '15'], a: 2, exp: 'Dãy Fibonacci: 5 + 8 = 13.' },
  { seq: '81, 27, 9, 3, ?', opts: ['0', '1', '2', '3'], a: 1, exp: 'Mỗi số chia cho 3: 3 / 3 = 1.' },
];
export const LogicMasterGame: React.FC<GameProps> = ({ onComplete }) => {
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  if (idx >= LOGIC_ITEMS.length) {
    return (
      <div className="p-4 border border-stone-200 dark:border-stone-800 space-y-2 text-center">
        <p className="font-serif text-xl font-bold">Logic Master: {score}/90</p>
        <button type="button" onClick={() => { setIdx(0); setScore(0); setPicked(null); }} className="px-3 py-1.5 bg-[#B91C1C] text-white text-xs font-semibold">Chơi lại</button>
      </div>
    );
  }
  const cur = LOGIC_ITEMS[idx];
  return (
    <div className="space-y-3">
      <p className="font-mono text-xl font-bold tracking-wider">{cur.seq}</p>
      <div className="grid grid-cols-4 gap-2 max-w-xs">
        {cur.opts.map((o, i) => (
          <button key={o} type="button" onClick={() => {
            if (picked !== null) return;
            setPicked(i);
            const ns = i === cur.a ? score + 30 : score;
            setScore(ns);
            setTimeout(() => { if (idx + 1 >= LOGIC_ITEMS.length) onComplete(ns); setIdx((v) => v + 1); setPicked(null); }, 800);
          }} className={`p-2 border font-mono font-bold text-sm ${picked === null ? 'border-stone-300 dark:border-stone-700 hover:border-[#B91C1C]' : i === cur.a ? 'bg-emerald-100 border-emerald-600' : 'opacity-60 border-stone-200'}`}>
            {o}
          </button>
        ))}
      </div>
      {picked !== null && <p className="text-xs text-stone-600 dark:text-stone-400">{cur.exp}</p>}
    </div>
  );
};

/* 5. Memory Challenge */
const MEM_TOKENS = ['VN', 'TH', 'ID', 'PH', 'MY', 'KH'];
export const MemoryGame: React.FC<GameProps> = ({ onComplete }) => {
  const [deck, setDeck] = useState(() => [...MEM_TOKENS, ...MEM_TOKENS].sort(() => Math.random() - 0.5));
  const [open, setOpen] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const flip = (i: number) => {
    if (open.length === 2 || open.includes(i) || matched.includes(i)) return;
    const next = [...open, i];
    setOpen(next);
    if (next.length === 2) {
      setMoves((m) => m + 1);
      if (deck[next[0]] === deck[next[1]]) {
        const nm = [...matched, next[0], next[1]];
        setMatched(nm);
        setOpen([]);
        if (nm.length === deck.length) onComplete(Math.max(40, 120 - moves * 5));
      } else {
        setTimeout(() => setOpen([]), 600);
      }
    }
  };
  return (
    <div className="space-y-3 max-w-xs">
      <div className="flex justify-between text-xs font-mono text-stone-500">
        <span>Lượt: {moves}</span>
        <span>Cặp: {matched.length / 2}/{MEM_TOKENS.length}</span>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {deck.map((tok, i) => {
          const vis = open.includes(i) || matched.includes(i);
          return (
            <button key={i} type="button" onClick={() => flip(i)} className={`h-14 border font-mono font-bold text-sm transition-colors ${vis ? 'bg-[#B91C1C] text-white border-[#B91C1C]' : 'bg-stone-200 dark:bg-stone-800 border-stone-300 dark:border-stone-700'}`}>
              {vis ? tok : '?'}
            </button>
          );
        })}
      </div>
      <button type="button" onClick={() => { setDeck([...MEM_TOKENS, ...MEM_TOKENS].sort(() => Math.random() - 0.5)); setOpen([]); setMatched([]); setMoves(0); }} className="inline-flex items-center gap-1 text-xs underline text-stone-500">
        <RotateCcw className="w-3 h-3" /> Trộn lại
      </button>
    </div>
  );
};

/* 6. Math Rush (60s sprint) */
export const MathRushGame: React.FC<GameProps> = ({ onComplete }) => {
  const mk = () => {
    const a = Math.floor(Math.random() * 18) + 2;
    const b = Math.floor(Math.random() * 12) + 2;
    return { a, b, ans: a + b };
  };
  const [q, setQ] = useState(mk);
  const [val, setVal] = useState('');
  const [score, setScore] = useState(0);
  const [left, setLeft] = useState(30);
  useEffect(() => {
    if (left <= 0) { onComplete(score); return; }
    const t = setTimeout(() => setLeft((l) => l - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (left <= 0) return;
    if (Number(val) === q.ans) setScore((s) => s + 10);
    setQ(mk());
    setVal('');
  };
  return (
    <div className="space-y-3 max-w-xs">
      <div className="flex justify-between text-xs font-mono text-stone-500">
        <span>Còn {left}s</span><span>Điểm: {score}</span>
      </div>
      {left > 0 ? (
        <form onSubmit={submit} className="flex items-center gap-2">
          <span className="font-mono text-xl font-bold w-24">{q.a} + {q.b} =</span>
          <input autoFocus value={val} onChange={(e) => setVal(e.target.value)} className="w-20 h-9 px-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 font-mono text-sm" />
          <button type="submit" className="px-3 h-9 bg-[#B91C1C] text-white text-xs font-semibold">OK</button>
        </form>
      ) : (
        <div className="space-y-2">
          <p className="font-bold text-sm">Hết giờ! Tổng điểm: {score}</p>
          <button type="button" onClick={() => { setScore(0); setLeft(30); setQ(mk()); }} className="px-3 py-1.5 bg-[#B91C1C] text-white text-xs font-semibold">Chơi lại</button>
        </div>
      )}
    </div>
  );
};

/* 7. Spot the Difference */
export const SpotDiffGame: React.FC<GameProps> = ({ onComplete }) => {
  const [round, setRound] = useState(1);
  const [oddIdx, setOddIdx] = useState(Math.floor(Math.random() * 16));
  const [score, setScore] = useState(0);
  const pairs = [['O', 'Q'], ['M', 'N'], ['E', 'F'], ['B', 'R'], ['8', 'B']];
  const [base, odd] = pairs[(round - 1) % pairs.length];
  return (
    <div className="space-y-3 max-w-xs">
      <p className="text-xs font-mono text-stone-500">Vòng {round}/5 · Điểm {score} — Tìm ký tự khác biệt:</p>
      <div className="grid grid-cols-4 gap-1.5">
        {Array.from({ length: 16 }).map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => {
              const ns = i === oddIdx ? score + 20 : score;
              setScore(ns);
              if (round >= 5) { onComplete(ns); setRound(1); setScore(0); }
              else setRound((r) => r + 1);
              setOddIdx(Math.floor(Math.random() * 16));
            }}
            className="h-11 border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#191614] font-mono font-bold text-base hover:border-[#B91C1C]"
          >
            {i === oddIdx ? odd : base}
          </button>
        ))}
      </div>
    </div>
  );
};

/* 8. Puzzle 15 (solvable sliding tiles) */
const SOLVED_15 = [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,0];
function makeSolvableShuffle(): number[] {
  const arr = [...SOLVED_15];
  let blank = 15;
  for (let i = 0; i < 40; i++) {
    const r = Math.floor(blank / 4), c = blank % 4;
    const nbs: number[] = [];
    if (r > 0) nbs.push(blank - 4);
    if (r < 3) nbs.push(blank + 4);
    if (c > 0) nbs.push(blank - 1);
    if (c < 3) nbs.push(blank + 1);
    const pick = nbs[Math.floor(Math.random() * nbs.length)];
    [arr[blank], arr[pick]] = [arr[pick], arr[blank]];
    blank = pick;
  }
  return arr;
}
export const Puzzle15Game: React.FC<GameProps> = ({ onComplete }) => {
  const [tiles, setTiles] = useState<number[]>(makeSolvableShuffle);
  const [moves, setMoves] = useState(0);
  const click = (idx: number) => {
    const b = tiles.indexOf(0);
    const dist = Math.abs(Math.floor(idx / 4) - Math.floor(b / 4)) + Math.abs((idx % 4) - (b % 4));
    if (dist !== 1) return;
    const next = [...tiles];
    [next[idx], next[b]] = [next[b], next[idx]];
    setTiles(next);
    setMoves((m) => m + 1);
    if (next.every((v, i) => v === SOLVED_15[i])) onComplete(100);
  };
  return (
    <div className="space-y-3 max-w-xs">
      <div className="flex justify-between text-xs font-mono text-stone-500"><span>Bước: {moves}</span><button type="button" onClick={() => { setTiles(makeSolvableShuffle()); setMoves(0); }} className="underline">Xáo lại</button></div>
      <div className="grid grid-cols-4 gap-1.5">
        {tiles.map((t, i) => (
          <button key={i} type="button" onClick={() => click(i)} className={`h-12 font-mono font-bold text-sm border ${t === 0 ? 'bg-stone-100 dark:bg-stone-900 border-dashed border-stone-300 dark:border-stone-700' : 'bg-white dark:bg-[#191614] border-stone-300 dark:border-stone-700 hover:border-[#B91C1C]'}`}>
            {t === 0 ? '' : t}
          </button>
        ))}
      </div>
    </div>
  );
};

/* 9. 2048 */
function addTile(g: number[]): number[] {
  const empty = g.map((v, i) => (v === 0 ? i : -1)).filter((i) => i >= 0);
  if (!empty.length) return g;
  const next = [...g];
  next[empty[Math.floor(Math.random() * empty.length)]] = Math.random() < 0.9 ? 2 : 4;
  return next;
}
function slideRow(row: number[]): { out: number[]; gained: number } {
  const nz = row.filter((v) => v > 0);
  const out: number[] = [];
  let gained = 0;
  for (let i = 0; i < nz.length; i++) {
    if (nz[i] === nz[i + 1]) { const v = nz[i] * 2; out.push(v); gained += v; i++; }
    else out.push(nz[i]);
  }
  while (out.length < 4) out.push(0);
  return { out, gained };
}
export const Game2048: React.FC<GameProps> = ({ onComplete }) => {
  const [grid, setGrid] = useState<number[]>(() => addTile(addTile(Array(16).fill(0))));
  const [score, setScore] = useState(0);
  const move = (dir: 'L' | 'R' | 'U' | 'D') => {
    let next = Array(16).fill(0);
    let gain = 0;
    for (let i = 0; i < 4; i++) {
      let line = [0,1,2,3].map((j) => (dir === 'L' || dir === 'R' ? grid[i * 4 + j] : grid[j * 4 + i]));
      if (dir === 'R' || dir === 'D') line.reverse();
      const res = slideRow(line);
      gain += res.gained;
      const out = dir === 'R' || dir === 'D' ? res.out.reverse() : res.out;
      for (let j = 0; j < 4; j++) {
        if (dir === 'L' || dir === 'R') next[i * 4 + j] = out[j];
        else next[j * 4 + i] = out[j];
      }
    }
    if (next.some((v, i) => v !== grid[i])) {
      const filled = addTile(next);
      setGrid(filled);
      const ns = score + gain;
      setScore(ns);
      if (filled.includes(128)) onComplete(ns);
    }
  };
  return (
    <div className="space-y-3 max-w-xs">
      <div className="flex justify-between text-xs font-mono text-stone-500">
        <span>Điểm: {score}</span>
        <button type="button" onClick={() => { setGrid(addTile(addTile(Array(16).fill(0)))); setScore(0); }} className="underline">Chơi lại</button>
      </div>
      <div className="grid grid-cols-4 gap-1.5 p-1.5 bg-stone-300 dark:bg-stone-800">
        {grid.map((v, i) => (
          <div key={i} className={`h-12 flex items-center justify-center font-mono font-bold text-sm ${v === 0 ? 'bg-stone-100/70 dark:bg-stone-900' : v >= 64 ? 'bg-[#B91C1C] text-white' : 'bg-amber-100 dark:bg-amber-900/60 text-stone-900 dark:text-amber-100'}`}>
            {v || ''}
          </div>
        ))}
      </div>
      <div className="flex items-center justify-center gap-2">
        <button type="button" onClick={() => move('L')} className="p-2 border border-stone-300 dark:border-stone-700" aria-label="Trái"><ArrowLeft className="w-4 h-4" /></button>
        <button type="button" onClick={() => move('U')} className="p-2 border border-stone-300 dark:border-stone-700" aria-label="Lên"><ArrowUp className="w-4 h-4" /></button>
        <button type="button" onClick={() => move('D')} className="p-2 border border-stone-300 dark:border-stone-700" aria-label="Xuống"><ArrowDown className="w-4 h-4" /></button>
        <button type="button" onClick={() => move('R')} className="p-2 border border-stone-300 dark:border-stone-700" aria-label="Phải"><ArrowRight className="w-4 h-4" /></button>
      </div>
    </div>
  );
};

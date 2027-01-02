import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, CheckCircle2, RotateCcw, Sparkles } from 'lucide-react';
import type { NewsArticle } from '../../../types';

interface GameProps {
  onComplete: (score: number) => void;
  articles?: NewsArticle[];
}

const DAILY_QUESTIONS = [
  { q: 'Thủ đô của Indonesia là gì?', opts: ['Surabaya', 'Jakarta', 'Bali', 'Bandung'], a: 1, exp: 'Jakarta là thủ đô hành chính hiện tại của Indonesia.' },
  { q: 'Quốc gia nào KHÔNG tiếp giáp Biển Đông?', opts: ['Việt Nam', 'Philippines', 'Lào', 'Malaysia'], a: 2, exp: 'Lào là quốc gia không giáp biển duy nhất ở Đông Nam Á.' },
  { q: 'ASEAN được thành lập năm nào?', opts: ['1955', '1967', '1975', '1995'], a: 1, exp: 'ASEAN thành lập ngày 8/8/1967 tại Bangkok.' },
  { q: 'Thành phố Chiang Mai nằm ở miền nào của Thái Lan?', opts: ['Miền Bắc', 'Miền Nam', 'Miền Đông', 'Miền Tây'], a: 0, exp: 'Chiang Mai là trung tâm văn hóa lớn nhất miền Bắc Thái Lan.' },
  { q: 'Đơn vị tiền tệ của Indonesia là gì?', opts: ['Baht', 'Ringgit', 'Rupiah', 'Peso'], a: 2, exp: 'Đồng tiền của Indonesia là Rupiah (IDR).' },
];

export const DailyQuizGame: React.FC<GameProps> = ({ onComplete }) => {
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);

  const cur = DAILY_QUESTIONS[idx];
  const handlePick = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    const nextScore = i === cur.a ? score + 20 : score;
    setScore(nextScore);
  };
  const next = () => {
    if (idx + 1 >= DAILY_QUESTIONS.length) {
      setDone(true);
      onComplete(score);
    } else {
      setIdx(idx + 1);
      setPicked(null);
    }
  };
  const restart = () => {
    setIdx(0);
    setPicked(null);
    setScore(0);
    setDone(false);
  };

  if (done) {
    return (
      <div className="p-6 border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#191614] text-center space-y-3">
        <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
        <p className="font-serif text-2xl font-bold">Điểm: {score}/100</p>
        <button type="button" onClick={restart} className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#B91C1C] text-white text-xs font-semibold">
          <RotateCcw className="w-3.5 h-3.5" /> Chơi lại
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs font-mono text-stone-500">
        <span>Câu {idx + 1}/{DAILY_QUESTIONS.length}</span>
        <span>Điểm: {score}</span>
      </div>
      <h3 className="font-serif text-lg font-bold text-[#141210] dark:text-[#F4F2ED]">{cur.q}</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {cur.opts.map((opt, i) => {
          const isCorrect = i === cur.a;
          const cls =
            picked === null
              ? 'border-stone-300 dark:border-stone-700 hover:border-[#B91C1C]'
              : isCorrect
                ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 font-semibold'
                : picked === i
                  ? 'border-red-600 bg-red-50 dark:bg-red-950/40 text-red-900 dark:text-red-200'
                  : 'border-stone-200 dark:border-stone-800 opacity-60';
          return (
            <button key={i} type="button" onClick={() => handlePick(i)} className={`p-3 border text-left text-sm transition-colors ${cls}`}>
              {opt}
            </button>
          );
        })}
      </div>
      {picked !== null && (
        <div className="p-3 bg-stone-100 dark:bg-stone-900 text-xs text-stone-700 dark:text-stone-300 flex flex-wrap items-center justify-between gap-2">
          <span>{cur.exp}</span>
          <button type="button" onClick={next} className="px-3 py-1.5 bg-[#141210] dark:bg-[#F4F2ED] text-white dark:text-[#141210] font-semibold">
            {idx + 1 >= DAILY_QUESTIONS.length ? 'Hoàn tất' : 'Câu tiếp →'}
          </button>
        </div>
      )}
    </div>
  );
};

export const NewsChallengeGame: React.FC<GameProps> = ({ onComplete, articles = [] }) => {
  const questions = useMemo(() => {
    const valid = articles.filter((a) => a.titleVi && a.sourceName).slice(0, 6);
    const allSources = Array.from(new Set(valid.map((a) => a.sourceName)));
    if (allSources.length < 2) return DAILY_QUESTIONS;
    return valid.slice(0, 5).map((art, i) => {
      const distractors = allSources.filter((s) => s !== art.sourceName).slice(0, 3);
      while (distractors.length < 3) distractors.push(['VnExpress', 'Tuổi Trẻ', 'VietnamPlus', 'Dân Trí'][distractors.length] || 'Nguồn khác');
      const opts = [art.sourceName, ...distractors].sort((a, b) => a.localeCompare(b));
      return {
        q: `Bản tin "${art.titleVi.slice(0, 90)}" do nguồn nào đăng tải?`,
        opts,
        a: opts.indexOf(art.sourceName),
        exp: `Bài gốc đăng trên ${art.sourceName} (${art.category || 'tin mới'})${i >= 0 ? '.' : ''}`,
      };
    });
  }, [articles]);

  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);

  const cur = questions[idx];
  if (done) {
    return (
      <div className="p-6 border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#191614] text-center space-y-3">
        <Sparkles className="w-7 h-7 text-[#B91C1C] mx-auto" />
        <p className="font-serif text-2xl font-bold">Hoàn thành: {score}/{questions.length * 20}</p>
        <button type="button" onClick={() => { setIdx(0); setPicked(null); setScore(0); setDone(false); }} className="px-4 py-2 bg-[#B91C1C] text-white text-xs font-semibold">
          Thử lại
        </button>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <p className="text-[11px] font-mono text-stone-500">Câu {idx + 1}/{questions.length} · Điểm {score} · Lấy từ nguồn tin thật đang tải</p>
      <h3 className="font-serif text-base sm:text-lg font-bold">{cur.q}</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {cur.opts.map((o, i) => (
          <button
            key={o}
            type="button"
            onClick={() => {
              if (picked !== null) return;
              setPicked(i);
              if (i === cur.a) setScore((s) => s + 20);
            }}
            className={`p-3 border text-left text-sm ${
              picked === null
                ? 'border-stone-300 dark:border-stone-700 hover:border-[#B91C1C]'
                : i === cur.a
                  ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 font-semibold'
                  : picked === i
                    ? 'border-red-600 bg-red-50 dark:bg-red-950/40'
                    : 'opacity-60 border-stone-200 dark:border-stone-800'
            }`}
          >
            {o}
          </button>
        ))}
      </div>
      {picked !== null && (
        <div className="p-3 bg-stone-100 dark:bg-stone-900 text-xs flex justify-between items-center gap-2">
          <span>{cur.exp}</span>
          <button type="button" onClick={() => { if (idx + 1 >= questions.length) { setDone(true); onComplete(score); } else { setIdx(idx + 1); setPicked(null); } }} className="px-3 py-1 bg-[#141210] dark:bg-[#F4F2ED] text-white dark:text-[#141210] font-semibold">
            Tiếp →
          </button>
        </div>
      )}
    </div>
  );
};

const GEO_QUESTIONS = [
  { q: 'Tỉnh/thành nào ở miền Trung nổi tiếng với cầu Rồng & bán đảo Sơn Trà?', opts: ['Huế', 'Đà Nẵng', 'Nha Trang', 'Quy Nhơn'], a: 1 },
  { q: 'Quần đảo Bali thuộc quốc gia nào?', opts: ['Malaysia', 'Thái Lan', 'Indonesia', 'Philippines'], a: 2 },
  { q: 'Thủ đô của Malaysia là:', opts: ['Singapore', 'Kuala Lumpur', 'Manila', 'Jakarta'], a: 1 },
  { q: 'Con sông chảy qua thủ đô Bangkok là:', opts: ['Mekong', 'Chao Phraya', 'Sông Hồng', 'Irrawaddy'], a: 1 },
  { q: 'Thành phố Surabaya nằm trên hòn đảo nào của Indonesia?', opts: ['Bali', 'Java', 'Sumatra', 'Borneo'], a: 1 },
];

export const GeoMasterGame: React.FC<GameProps> = ({ onComplete }) => {
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const cur = GEO_QUESTIONS[idx];
  const finished = idx >= GEO_QUESTIONS.length;
  if (finished) {
    return (
      <div className="p-6 border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#191614] text-center space-y-3">
        <p className="font-serif text-2xl font-bold">Geo Master: {score}/100</p>
        <button type="button" onClick={() => { setIdx(0); setScore(0); setPicked(null); }} className="px-4 py-2 bg-[#B91C1C] text-white text-xs font-semibold">Chơi lại</button>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <p className="text-xs font-mono text-stone-500">Câu {idx + 1}/{GEO_QUESTIONS.length} · Điểm {score}</p>
      <h3 className="font-serif text-lg font-bold">{cur.q}</h3>
      <div className="grid grid-cols-2 gap-2">
        {cur.opts.map((o, i) => (
          <button
            key={o}
            type="button"
            onClick={() => {
              if (picked !== null) return;
              setPicked(i);
              const nextS = i === cur.a ? score + 20 : score;
              setScore(nextS);
              setTimeout(() => {
                if (idx + 1 >= GEO_QUESTIONS.length) onComplete(nextS);
                setIdx((v) => v + 1);
                setPicked(null);
              }, 600);
            }}
            className={`p-3 border text-sm ${picked === null ? 'border-stone-300 dark:border-stone-700 hover:border-[#B91C1C]' : i === cur.a ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 font-semibold' : picked === i ? 'border-red-600 bg-red-50 dark:bg-red-950/40' : 'border-stone-200 opacity-60'}`}
          >
            {o}
          </button>
        ))}
      </div>
    </div>
  );
};

const FLAGS = [
  { code: 'VN', name: 'Việt Nam', render: () => <svg viewBox="0 0 24 16" className="w-28 h-20 border border-stone-300"><rect width="24" height="16" fill="#DA251D" /><polygon fill="#FFDE00" points="12,3.1 13.25,6.95 17.3,6.95 14.02,9.33 15.27,13.18 12,10.8 8.73,13.18 9.98,9.33 6.7,6.95 10.75,6.95" /></svg> },
  { code: 'TH', name: 'Thái Lan', render: () => <svg viewBox="0 0 24 16" className="w-28 h-20 border border-stone-300"><rect width="24" height="16" fill="#A51931" /><rect y="2.67" width="24" height="10.66" fill="#F4F5F8" /><rect y="5.33" width="24" height="5.34" fill="#2D2A4A" /></svg> },
  { code: 'ID', name: 'Indonesia', render: () => <svg viewBox="0 0 24 16" className="w-28 h-20 border border-stone-300"><rect width="24" height="8" fill="#CE1126" /><rect y="8" width="24" height="8" fill="#FFFFFF" /></svg> },
  { code: 'JP', name: 'Nhật Bản', render: () => <svg viewBox="0 0 24 16" className="w-28 h-20 border border-stone-300"><rect width="24" height="16" fill="#FFFFFF" /><circle cx="12" cy="8" r="4.5" fill="#BC002D" /></svg> },
  { code: 'FR', name: 'Pháp', render: () => <svg viewBox="0 0 24 16" className="w-28 h-20 border border-stone-300"><rect width="8" height="16" fill="#002395" /><rect x="8" width="8" height="16" fill="#FFFFFF" /><rect x="16" width="8" height="16" fill="#ED2939" /></svg> },
  { code: 'DE', name: 'Đức', render: () => <svg viewBox="0 0 24 16" className="w-28 h-20 border border-stone-300"><rect width="24" height="5.34" fill="#000000" /><rect y="5.34" width="24" height="5.34" fill="#DD0000" /><rect y="10.68" width="24" height="5.32" fill="#FFCE00" /></svg> },
];

export const FlagMasterGame: React.FC<GameProps> = ({ onComplete }) => {
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  if (round >= FLAGS.length) {
    return (
      <div className="p-6 border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#191614] text-center space-y-3">
        <p className="font-serif text-2xl font-bold">Flag Master: {score}/{FLAGS.length * 20}</p>
        <button type="button" onClick={() => { setRound(0); setScore(0); setFeedback(null); }} className="px-4 py-2 bg-[#B91C1C] text-white text-xs font-semibold">Chơi lại</button>
      </div>
    );
  }
  const target = FLAGS[round];
  const opts = [target.name, ...FLAGS.filter((f) => f.code !== target.code).slice(0, 3).map((f) => f.name)].sort();
  return (
    <div className="space-y-4 text-center">
      <p className="text-xs font-mono text-stone-500">Cờ {round + 1}/{FLAGS.length} · Điểm {score}</p>
      <div className="flex justify-center py-2">{target.render()}</div>
      <div className="grid grid-cols-2 gap-2 max-w-md mx-auto">
        {opts.map((name) => (
          <button
            key={name}
            type="button"
            disabled={Boolean(feedback)}
            onClick={() => {
              const ok = name === target.name;
              const nextS = ok ? score + 20 : score;
              setScore(nextS);
              setFeedback(ok ? 'Chính xác!' : `Đáp án đúng: ${target.name}`);
              setTimeout(() => {
                if (round + 1 >= FLAGS.length) onComplete(nextS);
                setRound((r) => r + 1);
                setFeedback(null);
              }, 700);
            }}
            className="p-2.5 border border-stone-300 dark:border-stone-700 hover:border-[#B91C1C] text-sm font-medium"
          >
            {name}
          </button>
        ))}
      </div>
      {feedback && <p className="text-xs font-semibold text-[#B91C1C]">{feedback}</p>}
    </div>
  );
};

const TIMELINE_EVENTS = [
  { id: 'e1', year: 1945, label: 'Cách mạng Tháng Tám & Quốc khánh Việt Nam' },
  { id: 'e2', year: 1967, label: 'Thành lập Hiệp hội ASEAN tại Bangkok' },
  { id: 'e3', year: 1995, label: 'Việt Nam chính thức gia nhập ASEAN' },
  { id: 'e4', year: 2022, label: 'Hiệp định RCEP có hiệu lực khu vực' },
];

export const HistoryTimelineGame: React.FC<GameProps> = ({ onComplete }) => {
  const [order, setOrder] = useState([TIMELINE_EVENTS[2], TIMELINE_EVENTS[0], TIMELINE_EVENTS[3], TIMELINE_EVENTS[1]]);
  const [checked, setChecked] = useState(false);
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= order.length) return;
    const copy = [...order];
    [copy[i], copy[j]] = [copy[j], copy[i]];
    setOrder(copy);
    setChecked(false);
  };
  const isRight = order.every((e, i) => i === 0 || order[i - 1].year <= e.year);
  return (
    <div className="space-y-3">
      <p className="text-xs text-stone-600 dark:text-stone-400">Sắp xếp các mốc lịch sử theo thứ tự từ <strong>sớm nhất → muộn nhất</strong>:</p>
      <div className="space-y-2">
        {order.map((ev, i) => (
          <div key={ev.id} className="p-3 border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#191614] flex items-center justify-between gap-2 text-sm">
            <span>{checked ? `${ev.year} — ` : ''}{ev.label}</span>
            <div className="flex gap-1 shrink-0">
              <button type="button" onClick={() => move(i, -1)} className="p-1 border border-stone-300 dark:border-stone-700" aria-label="Lên"><ArrowUp className="w-3.5 h-3.5" /></button>
              <button type="button" onClick={() => move(i, 1)} className="p-1 border border-stone-300 dark:border-stone-700" aria-label="Xuống"><ArrowDown className="w-3.5 h-3.5" /></button>
            </div>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            setChecked(true);
            if (isRight) onComplete(100);
          }}
          className="px-4 py-2 bg-[#B91C1C] text-white text-xs font-semibold"
        >
          Kiểm tra thứ tự
        </button>
        {checked && (
          <span className={`text-xs font-semibold ${isRight ? 'text-emerald-700' : 'text-red-700'}`}>
            {isRight ? 'Chính xác tuyệt đối! (+XP)' : 'Chưa đúng — hãy điều chỉnh lại năm.'}
          </span>
        )}
      </div>
    </div>
  );
};

export const DailyMysteryGame: React.FC<GameProps> = ({ onComplete }) => {
  const [revealed, setRevealed] = useState(1);
  const [guess, setGuess] = useState('');
  const [status, setStatus] = useState<'playing' | 'won' | 'lost'>('playing');
  const clues = [
    'Đây là một quốc gia thành viên sáng lập ASEAN năm 1967.',
    'Quốc kỳ gồm hai dải ngang đỏ trên, trắng dưới.',
    'Có hơn 17.000 hòn đảo và nổi tiếng với đền Borobudur.',
  ];
  const check = () => {
    const g = guess.trim().toLowerCase();
    if (g.includes('indonesia') || g === 'id') {
      setStatus('won');
      onComplete(Math.max(40, 100 - (revealed - 1) * 20));
    } else if (revealed < clues.length) {
      setRevealed((r) => r + 1);
    } else {
      setStatus('lost');
    }
  };
  return (
    <div className="space-y-3">
      <p className="text-xs text-stone-600 dark:text-stone-400">Đoán quốc gia qua các manh mối (càng ít manh mối càng nhiều điểm):</p>
      <ul className="space-y-2">
        {clues.slice(0, revealed).map((c, i) => (
          <li key={i} className="p-2.5 border-l-2 border-[#B91C1C] bg-stone-50 dark:bg-stone-900 text-sm">
            Manh mối #{i + 1}: {c}
          </li>
        ))}
      </ul>
      {status === 'playing' ? (
        <div className="flex gap-2">
          <input value={guess} onChange={(e) => setGuess(e.target.value)} placeholder="Nhập tên quốc gia..." className="flex-1 h-9 px-3 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-sm" />
          <button type="button" onClick={check} className="px-4 h-9 bg-[#B91C1C] text-white text-xs font-semibold">Đoán</button>
          {revealed < clues.length && (
            <button type="button" onClick={() => setRevealed((r) => r + 1)} className="px-3 h-9 border border-stone-300 dark:border-stone-700 text-xs font-semibold">Gợi ý +</button>
          )}
        </div>
      ) : (
        <p className={`text-sm font-bold ${status === 'won' ? 'text-emerald-700' : 'text-red-700'}`}>
          {status === 'won' ? 'Phá án thành công: Indonesia!' : 'Đáp án đúng: Indonesia.'}
        </p>
      )}
    </div>
  );
};

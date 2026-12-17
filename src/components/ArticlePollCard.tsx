import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, Check, Download, Share2 } from 'lucide-react';
import { CategoryId, Lang, NewsArticle } from '../types';

interface ArticlePollCardProps {
  article: NewsArticle;
  lang: Lang;
}

interface PollTemplate {
  questionVi: string;
  questionEn: string;
  optionsVi: [string, string, string];
  optionsEn: [string, string, string];
}

function buildEditorialPoll(category: CategoryId): PollTemplate {
  switch (category) {
    case 'kinh-doanh':
    case 'bat-dong-san':
      return {
        questionVi: 'Bạn đánh giá tác động của diễn biến kinh tế này trong 6 tháng tới thế nào?',
        questionEn: 'How do you expect this economic development to play out over the next 6 months?',
        optionsVi: ['Tích cực, mở ra cơ hội tăng trưởng', 'Cần thận trọng, còn nhiều biến số', 'Chưa tác động ngay tới người dân'],
        optionsEn: ['Positive — creates real momentum', 'Cautious — too many variables', 'Minimal immediate impact'],
      };
    case 'cong-nghe':
    case 'xe':
      return {
        questionVi: 'Xu hướng công nghệ/sản phẩm này có khiến bạn cân nhắc trải nghiệm sớm không?',
        questionEn: 'Does this tech or mobility shift make you consider adopting it early?',
        optionsVi: ['Rất đáng thử, sẽ theo dõi sát', 'Chờ giá & độ ổn định tốt hơn', 'Chưa thực sự cần thiết lúc này'],
        optionsEn: ['Yes, excited to adopt early', 'Wait for better pricing & maturity', 'Not essential for me right now'],
      };
    case 'the-thao':
      return {
        questionVi: 'Góc nhìn của bạn về diễn biến thể thao này?',
        questionEn: 'What is your take on this sports development?',
        optionsVi: ['Hoàn toàn xứng đáng & thuyết phục', 'Còn nhiều điểm đáng tranh luận', 'Chờ kết quả ở trận đấu tiếp theo'],
        optionsEn: ['Well deserved & convincing', 'Still room for debate', 'Let us wait for the next match'],
      };
    case 'giao-duc':
    case 'suc-khoe':
    case 'phap-luat':
      return {
        questionVi: 'Bạn có đồng tình với giải pháp / quy định được đề cập trong bài viết?',
        questionEn: 'Do you support the policy or approach discussed in this story?',
        optionsVi: ['Đồng tình, nên triển khai sớm', 'Cần điều chỉnh thêm cho sát thực tế', 'Chưa đồng tình, cần lấy thêm ý kiến'],
        optionsEn: ['Strongly agree, roll it out soon', 'Needs practical adjustments', 'Disagree, needs more consultation'],
      };
    default:
      return {
        questionVi: 'Bạn quan tâm khía cạnh nào nhất từ câu chuyện này?',
        questionEn: 'Which aspect of this story matters most to you?',
        optionsVi: ['Ảnh hưởng trực tiếp tới đời sống', 'Giải pháp xử lý từ cơ quan chức năng', 'Diễn biến tiếp theo trong những ngày tới'],
        optionsEn: ['Direct impact on daily life', 'Official response & solutions', 'Follow-up developments ahead'],
      };
  }
}

export const ArticlePollCard: React.FC<ArticlePollCardProps> = ({ article, lang }) => {
  const poll = useMemo(() => buildEditorialPoll(article.category), [article.category]);
  const storageKey = `tm24_poll_vote_${article.id}`;

  const [votedIndex, setVotedIndex] = useState<number | null>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved === '0' || saved === '1' || saved === '2') return Number(saved);
    } catch {
      // ignore
    }
    return null;
  });
  const [counts, setCounts] = useState<[number, number, number]>([42, 31, 18]);
  const [submitting, setSubmitting] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      setVotedIndex(saved === '0' || saved === '1' || saved === '2' ? Number(saved) : null);
    } catch {
      setVotedIndex(null);
    }
    let active = true;
    fetch(`/api/polls/${encodeURIComponent(article.id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data && Array.isArray(data.counts) && data.counts.length === 3) {
          setCounts(data.counts as [number, number, number]);
        }
      })
      .catch(() => {
        // Keep seeded defaults cleanly
      });
    return () => {
      active = false;
    };
  }, [article.id, storageKey]);

  const totalVotes = counts[0] + counts[1] + counts[2];

  const handleVote = async (idx: number) => {
    if (votedIndex !== null || submitting) return;
    setSubmitting(true);
    setVotedIndex(idx);
    setCounts((prev) => {
      const next = [...prev] as [number, number, number];
      next[idx] += 1;
      return next;
    });
    try {
      localStorage.setItem(storageKey, String(idx));
    } catch {
      // ignore
    }
    try {
      const res = await fetch(`/api/polls/${encodeURIComponent(article.id)}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ optionIndex: idx }),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.counts) && data.counts.length === 3) {
          setCounts(data.counts as [number, number, number]);
        }
      }
    } catch {
      // Keep optimistic count
    } finally {
      setSubmitting(false);
    }
  };

  // Export crisp 1080x1080 Poll Results PNG Card for instant social virality
  const handleExportPollCard = async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Editorial dark obsidian background
    const grad = ctx.createLinearGradient(0, 0, 1080, 1080);
    grad.addColorStop(0, '#141212');
    grad.addColorStop(1, '#2B0D10');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1080);
    ctx.fillStyle = '#B91C1C';
    ctx.fillRect(0, 0, 1080, 14);

    // Kicker
    ctx.fillStyle = '#F87171';
    ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('KHẢO SÁT NHANH ĐỘC GIẢ · TINMỚI24', 84, 120);

    // Question wrapped
    ctx.fillStyle = '#FAF8F5';
    ctx.font = '600 46px Fraunces, Georgia, serif';
    const qText = lang === 'en' ? poll.questionEn : poll.questionVi;
    const words = qText.split(' ');
    const lines: string[] = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(test).width <= 912) cur = test;
      else {
        lines.push(cur);
        cur = w;
      }
    }
    if (cur) lines.push(cur);
    let y = 210;
    lines.slice(0, 3).forEach((ln) => {
      ctx.fillText(ln, 84, y);
      y += 62;
    });

    // Option bars
    const opts = lang === 'en' ? poll.optionsEn : poll.optionsVi;
    let barY = 450;
    opts.forEach((label, i) => {
      const pct = totalVotes > 0 ? Math.round((counts[i] / totalVotes) * 100) : 0;
      const isWinner = counts[i] === Math.max(...counts);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(84, barY, 912, 104);
      ctx.fillStyle = isWinner ? 'rgba(185, 28, 28, 0.85)' : 'rgba(255, 255, 255, 0.16)';
      ctx.fillRect(84, barY, Math.max(12, Math.round((912 * pct) / 100)), 104);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '600 30px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(label.slice(0, 44), 112, barY + 62);

      ctx.font = '700 34px "JetBrains Mono", monospace';
      const pctText = `${pct}%`;
      const tw = ctx.measureText(pctText).width;
      ctx.fillText(pctText, 970 - tw, barY + 64);
      barY += 134;
    });

    // Footer
    ctx.fillStyle = '#A8A29E';
    ctx.font = '500 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`${totalVotes.toLocaleString('vi-VN')} lượt bình chọn · tin-moi-24h.vercel.app`, 84, 960);

    try {
      const blob: Blob | null = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png', 1.0));
      if (blob && navigator.share && navigator.canShare) {
        const file = new File([blob], `tinmoi24-poll-${article.id.slice(0, 16)}.png`, { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: qText });
          return;
        }
      }
      const link = document.createElement('a');
      link.download = `tinmoi24-poll-${article.id.slice(0, 16)}.png`;
      link.href = canvas.toDataURL('image/png', 1.0);
      link.click();
      setShareNote(lang === 'vi' ? 'Đã tải ảnh kết quả khảo sát (1080×1080)!' : 'Downloaded Poll Result PNG!');
      window.setTimeout(() => setShareNote(null), 2400);
    } catch {
      // Ignore cancel
    }
  };

  const options = lang === 'en' ? poll.optionsEn : poll.optionsVi;

  return (
    <section className="mt-7 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 sm:p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-red-700 dark:text-red-400">
          <BarChart3 className="w-3.5 h-3.5" />
          <span>{lang === 'vi' ? 'Bình chọn nhanh độc giả' : 'Live Reader Poll'}</span>
        </div>
        <span className="font-mono text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
          {totalVotes.toLocaleString('vi-VN')} {lang === 'vi' ? 'phiếu' : 'votes'}
        </span>
      </div>

      <h3 className="font-serif text-base sm:text-lg font-semibold text-stone-950 dark:text-stone-50 leading-snug">
        {lang === 'en' ? poll.questionEn : poll.questionVi}
      </h3>

      <div className="space-y-2">
        {options.map((opt, idx) => {
          const pct = totalVotes > 0 ? Math.round((counts[idx] / totalVotes) * 100) : 0;
          const isSelected = votedIndex === idx;
          const showResults = votedIndex !== null;

          return (
            <button
              key={idx}
              type="button"
              disabled={showResults || submitting}
              onClick={() => void handleVote(idx)}
              className={`relative w-full text-left overflow-hidden rounded-xl border px-3.5 py-2.5 transition-colors ${
                isSelected
                  ? 'border-red-700 dark:border-red-500 bg-red-50/40 dark:bg-red-950/20'
                  : 'border-stone-200 dark:border-stone-800 bg-[#F9F8F6] dark:bg-stone-950 hover:border-red-700/50'
              }`}
            >
              {showResults && (
                <div
                  className={`absolute inset-y-0 left-0 transition-all duration-500 ${
                    isSelected
                      ? 'bg-red-700/15 dark:bg-red-500/25'
                      : 'bg-stone-300/35 dark:bg-stone-700/35'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              )}
              <div className="relative flex items-center justify-between gap-3 text-xs sm:text-sm">
                <span className="font-medium text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                  {isSelected && <Check className="w-3.5 h-3.5 text-red-700 dark:text-red-400 shrink-0" />}
                  <span>{opt}</span>
                </span>
                {showResults && (
                  <span className="font-mono text-xs font-bold text-stone-800 dark:text-stone-200 tabular-nums shrink-0">
                    {pct}%
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {votedIndex !== null && (
        <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-stone-500 dark:text-stone-400">
            {shareNote ||
              (lang === 'vi'
                ? 'Cảm ơn bạn đã bình chọn! Chia sẻ kết quả để rủ bạn bè tranh luận.'
                : 'Thanks for voting! Share the poll chart to spark debate.')}
          </span>
          <button
            type="button"
            onClick={() => void handleExportPollCard()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-950 text-xs font-semibold hover:opacity-90 transition-opacity"
          >
            {typeof navigator !== 'undefined' && 'share' in navigator ? (
              <Share2 className="w-3.5 h-3.5" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span>{lang === 'vi' ? 'Chia sẻ ảnh kết quả' : 'Share Poll Card'}</span>
          </button>
        </div>
      )}
    </section>
  );
};

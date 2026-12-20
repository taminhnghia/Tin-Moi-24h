import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Coffee,
  ExternalLink,
  HelpCircle,
  Loader2,
  RefreshCw,
  RotateCcw,
  Smile,
  X,
} from 'lucide-react';
import { Lang, NewsArticle } from '../types';
import { formatRelativeTime } from '../lib/i18n';

export type LifeRelaxTab = 'guides' | 'relax' | 'jokes' | 'quiz';

interface LifestyleFeedItem {
  id: string;
  section: 'guides' | 'relax' | 'jokes';
  title: string;
  summary: string;
  sourceName: string;
  sourceUrl: string;
  imageUrl: string;
  publishedAt: string;
}

interface LifestylePayload {
  fetchedAt: number;
  guides: LifestyleFeedItem[];
  relax: LifestyleFeedItem[];
  jokes: LifestyleFeedItem[];
}

interface LifeRelaxHubModalProps {
  open: boolean;
  initialTab?: LifeRelaxTab;
  lang: Lang;
  onClose: () => void;
  onOpenArticle: (article: NewsArticle) => void;
}

const DAILY_QUIZ_ITEMS: {
  q: string;
  options: string[];
  answer: number;
  explain: string;
}[] = [
  {
    q: 'Đường phố nào ở Hà Nội nổi tiếng được mệnh danh là "con đường lá sấu"?',
    options: ['Phan Đình Phùng', 'Nguyễn Trãi', 'Láng', 'Phạm Hùng'],
    answer: 0,
    explain: 'Phố Phan Đình Phùng (Ba Đình) nổi bật với hàng cây sấu cổ thụ tán rộng xanh mát quanh năm.',
  },
  {
    q: 'Cái gì càng rửa càng bẩn?',
    options: ['Quần áo', 'Bát đĩa', 'Nước', 'Khăn mặt'],
    answer: 2,
    explain: 'Đố vui dân gian kinh điển: nước dùng để rửa mọi thứ nên càng rửa lại càng bẩn!',
  },
  {
    q: 'Trong ẩm thực Việt Nam, nước mắm truyền thống Phú Quốc được ủ chủ yếu từ loại cá nào?',
    options: ['Cá lóc', 'Cá cơm', 'Cá thu', 'Cá ngừ'],
    answer: 1,
    explain: 'Cá cơm tươi trộn muối biển theo tỷ lệ chuẩn trong thùng gỗ bời lời tạo nên hương vị đặc trưng.',
  },
  {
    q: 'Cứ 1 giờ đồng hồ trôi qua, kim phút và kim giờ của đồng hồ quay chồng lên nhau khoảng mấy lần trong 12 giờ?',
    options: ['10 lần', '11 lần', '12 lần', '13 lần'],
    answer: 1,
    explain: 'Trong 12 giờ hai kim chỉ trùng nhau đúng 11 lần vì vị trí 12 giờ tính chung cho cả hai vòng.',
  },
  {
    q: 'Mẹo vặt nhà bếp: Muốn khử mùi tanh trên tay sau khi làm cá hiệu quả nhất bằng đồ có sẵn?',
    options: ['Xả nước lạnh mạnh', 'Chà chanh tươi hoặc bã cà phê', 'Thoa dầu ăn', 'Lau bằng khăn khô'],
    answer: 1,
    explain: 'Axit nhẹ trong chanh hoặc hạt bã cà phê trung hòa nhanh hợp chất amin gây mùi tanh.',
  },
  {
    q: 'Tỉnh/thành nào ở Việt Nam có diện tích tự nhiên lớn nhất?',
    options: ['Thanh Hóa', 'Gia Lai', 'Nghệ An', 'Đắk Lắk'],
    answer: 2,
    explain: 'Nghệ An có diện tích tự nhiên hơn 16.400 km², lớn nhất cả nước.',
  },
  {
    q: 'Cái gì tay trái cầm được nhưng tay phải không bao giờ cầm được?',
    options: ['Đôi đũa', 'Cây bút', 'Khuỷu tay phải', 'Cái cốc'],
    answer: 2,
    explain: 'Đáp án vui: tay trái chạm và cầm được khuỷu tay phải, còn tay phải thì không tự cầm được chính nó!',
  },
  {
    q: 'Uống một cốc nước ấm vào thời điểm nào buổi sáng giúp đánh thức hệ tiêu hóa nhẹ nhàng?',
    options: ['Ngay khi vừa thức dậy', 'Sau khi chạy bộ 2 tiếng', 'Trước bữa trưa', 'Ngay trước khi đi ngủ'],
    answer: 0,
    explain: 'Một cốc nước ấm khoảng 200–250ml ngay khi thức dậy giúp bù nước sau đêm dài ngủ.',
  },
  {
    q: 'Bãi biển nào sau đây thuộc tỉnh Khánh Hòa?',
    options: ['Mỹ Khê', 'Bãi Dài', 'Sầm Sơn', 'Cửa Lò'],
    answer: 1,
    explain: 'Bãi Dài (Cam Lâm, Khánh Hòa) nổi tiếng với bờ cát mịn và làn nước trong xanh.',
  },
  {
    q: 'Trên một cái cây có 10 con chim, thợ săn bắn trúng 1 con. Hỏi trên cây còn lại mấy con chim?',
    options: ['9 con', '1 con', '0 con', '8 con'],
    answer: 2,
    explain: 'Mẹo logic quen thuộc: tiếng súng nổ khiến các con còn lại bay đi hết!',
  },
];

const SHORT_JOKES = [
  {
    title: 'Chiếc đồng hồ thông minh',
    body: 'Chồng khoe: "Em ơi, đồng hồ mới báo anh cần vận động thêm 5.000 bước nữa." Vợ cười: "Tiện quá, anh cầm luôn danh sách đi chợ hộ em nhé!"',
  },
  {
    title: 'Bí quyết tiết kiệm',
    body: 'Bạn thân hỏi: "Sao tháng này cậu dư được tiền thế?" — "Đơn giản lắm, cứ định bấm đặt đồ ăn đêm là mình nhìn lại số dư tài khoản đúng 3 giây."',
  },
  {
    title: 'Bác sĩ khuyên',
    body: 'Bác sĩ bảo: "Anh nên giảm thức khuya và bớt căng thẳng đi." Bệnh nhân đáp: "Dạ, thế bác sĩ cho em hỏi sáng mai có nên mở email công việc không ạ?"',
  },
  {
    title: 'Cuộc họp ngắn gọn',
    body: 'Sếp mở đầu: "Hôm nay họp nhanh 5 phút thôi nhé." Mọi người gật gù đồng ý... cho đến khi đồng hồ báo giờ ăn trưa.',
  },
];

const QUICK_LIFE_TIPS = [
  {
    tag: 'Nhà bếp',
    title: 'Khử mùi tủ lạnh nhanh trong 1 đêm',
    body: 'Đặt 1 bát nhỏ bã cà phê khô hoặc baking soda mở nắp ở ngăn mát, tủ lạnh sẽ hết mùi thực phẩm chỉ sau 8 tiếng.',
  },
  {
    tag: 'Bảo quản',
    title: 'Giữ rau xanh tươi gấp đôi ngày thường',
    body: 'Lót 1 tờ khăn giấy khô dưới đáy hộp đựng rau rồi đậy kín, khăn sẽ hút ẩm thừa giúp rau không bị úng nát.',
  },
  {
    tag: 'Công nghệ',
    title: 'Kéo dài tuổi thọ pin điện thoại',
    body: 'Tránh vừa sạc vừa chơi game nặng và cố gắng giữ mức pin thường xuyên trong khoảng 20%–85% thay vì cạn 0%.',
  },
  {
    tag: 'Giặt giũ',
    title: 'Tẩy cổ áo trắng ố vàng nhẹ',
    body: 'Thoa ít nước cốt chanh trộn baking soda lên cổ áo 10 phút trước khi giặt máy, vết ố mờ rõ rệt mà không hại vải.',
  },
  {
    tag: 'Sức khỏe',
    title: 'Xử trí bỏng nhẹ đúng cách tại nhà',
    body: 'Xả ngay dưới vòi nước mát sạch 10–15 phút để hạ nhiệt; tuyệt đối không bôi kem đánh răng hay nước mắm lên vết bỏng.',
  },
  {
    tag: 'Mẹo vặt',
    title: 'Hết mùi tanh tay sau khi sơ chế cá',
    body: 'Chà tay nhẹ với lát chanh tươi hoặc bã cà phê rồi rửa lại bằng xà phòng giúp đánh bay mùi tanh tức thì.',
  },
];

export const LifeRelaxHubModal: React.FC<LifeRelaxHubModalProps> = ({
  open,
  initialTab = 'guides',
  lang,
  onClose,
  onOpenArticle,
}) => {
  const [activeTab, setActiveTab] = useState<LifeRelaxTab>(initialTab);
  const [data, setData] = useState<LifestylePayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Quiz state
  const [quizIdx, setQuizIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  const fetchLifestyle = async (force = false) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/news/lifestyle${force ? '?force=1' : ''}`);
      if (!res.ok) throw new Error('Không thể tải dữ liệu Cẩm nang & Thư giãn.');
      const json = (await res.json()) as LifestylePayload;
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi tải dữ liệu.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open || data) return;
    void fetchLifestyle(false);
  }, [open, data]);

  if (!open) return null;

  const openLifestyleItem = (item: LifestyleFeedItem) => {
    onOpenArticle({
      id: item.id,
      titleVi: item.title,
      titleEn: item.title,
      summaryVi: item.summary,
      summaryEn: item.summary,
      contentVi: `${item.summary}\n\nBài viết từ chuyên mục ${
        item.section === 'jokes'
          ? 'Thư giãn · Cười'
          : item.section === 'relax'
            ? 'Thư giãn'
            : 'Cẩm nang & Mẹo vặt'
      } (${item.sourceName}).`,
      contentEn: '',
      category: 'du-lich',
      sourceName: item.sourceName,
      sourceUrl: item.sourceUrl,
      imageUrl: item.imageUrl || '/src/assets/images/news_culture_hanoi_1797437852541.jpg',
      tags: [item.sourceName],
      status: 'published',
      isBreaking: false,
      isFeatured: false,
      aiClassified: false,
      authorId: 'lifestyle-rss',
      authorName: item.sourceName,
      viewsCount: 150,
      publishedAt: item.publishedAt,
      origin: 'rss',
    });
    onClose();
  };

  const currentQuiz = DAILY_QUIZ_ITEMS[quizIdx];
  const handlePickOption = (idx: number) => {
    if (picked !== null) return;
    setPicked(idx);
    if (idx === currentQuiz.answer) {
      setScore((s) => s + 1);
    }
  };

  const handleNextQuiz = () => {
    if (quizIdx + 1 >= DAILY_QUIZ_ITEMS.length) {
      setQuizDone(true);
    } else {
      setQuizIdx((i) => i + 1);
      setPicked(null);
    }
  };

  const handleRestartQuiz = () => {
    setQuizIdx(0);
    setPicked(null);
    setScore(0);
    setQuizDone(false);
  };

  const tabs: { id: LifeRelaxTab; labelVi: string; labelEn: string; icon: React.ReactNode }[] = [
    { id: 'guides', labelVi: 'Cẩm nang & Mẹo vặt', labelEn: 'Guides & Tips', icon: <BookOpen className="w-3.5 h-3.5" /> },
    { id: 'relax', labelVi: 'Thư giãn', labelEn: 'Relax', icon: <Coffee className="w-3.5 h-3.5" /> },
    { id: 'jokes', labelVi: 'Cười', labelEn: 'Humor', icon: <Smile className="w-3.5 h-3.5" /> },
    { id: 'quiz', labelVi: 'Đố vui', labelEn: 'Daily Quiz', icon: <HelpCircle className="w-3.5 h-3.5" /> },
  ];

  const activeFeedList =
    activeTab === 'guides'
      ? data?.guides || []
      : activeTab === 'relax'
        ? data?.relax || []
        : activeTab === 'jokes'
          ? data?.jokes || []
          : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'vi' ? 'Góc Cẩm nang & Thư giãn' : 'Guides & Relax Corner'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl border border-stone-200 dark:border-stone-800 bg-[#FDFCFA] dark:bg-[#141210] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-lg sm:text-xl font-semibold text-stone-950 dark:text-stone-50">
              {lang === 'vi' ? 'Góc Cẩm nang & Thư giãn' : 'Life Guides, Tips & Relax'}
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {lang === 'vi'
                ? 'Chuyên mục phụ: mẹo hay đời sống, đọc nhẹ nhàng, truyện cười & đố vui mỗi ngày.'
                : 'Secondary corner for daily tips, light reads, humor, and brain-teasers.'}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void fetchLifestyle(true)}
              disabled={loading}
              aria-label="Refresh"
              className="p-2 rounded-lg text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-40"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="p-2 rounded-lg text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="px-5 pt-2.5 border-b border-stone-200 dark:border-stone-800 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors ${
                  isActive
                    ? 'border-[#B91C1C] dark:border-[#F87171] text-[#B91C1C] dark:text-[#F87171]'
                    : 'border-transparent text-stone-600 dark:text-stone-400 hover:text-stone-950 dark:hover:text-stone-100'
                }`}
              >
                {tab.icon}
                <span>{lang === 'vi' ? tab.labelVi : tab.labelEn}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {activeTab === 'quiz' ? (
            quizDone ? (
              <div className="py-10 text-center space-y-4">
                <p className="font-mono text-4xl font-bold text-[#B91C1C] dark:text-[#F87171] tabular-nums">
                  {score}/{DAILY_QUIZ_ITEMS.length}
                </p>
                <p className="font-serif text-lg font-semibold text-stone-950 dark:text-stone-50">
                  {score >= 8
                    ? 'Xuất sắc! Bạn rất nhanh trí và am hiểu.'
                    : score >= 5
                      ? 'Khá tốt! Thêm chút thư giãn là lên tay ngay.'
                      : 'Chơi lại để phá kỷ lục hôm nay nhé!'}
                </p>
                <button
                  type="button"
                  onClick={handleRestartQuiz}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#B91C1C] text-white text-xs font-semibold hover:bg-[#991B1B]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{lang === 'vi' ? 'Chơi lại từ đầu' : 'Play again'}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-4 max-w-xl mx-auto">
                <div className="flex items-center justify-between text-xs font-mono text-stone-500 dark:text-stone-400 tabular-nums">
                  <span>
                    Câu {quizIdx + 1}/{DAILY_QUIZ_ITEMS.length}
                  </span>
                  <span>Điểm: {score}</span>
                </div>
                <h3 className="font-serif text-lg sm:text-xl font-semibold text-stone-950 dark:text-stone-50 leading-snug">
                  {currentQuiz.q}
                </h3>
                <div className="grid grid-cols-1 gap-2">
                  {currentQuiz.options.map((opt, idx) => {
                    const isPicked = picked === idx;
                    const isCorrect = idx === currentQuiz.answer;
                    let cls =
                      'border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 hover:border-[#B91C1C] text-stone-900 dark:text-stone-100';
                    if (picked !== null) {
                      if (isCorrect) {
                        cls =
                          'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 font-semibold';
                      } else if (isPicked) {
                        cls =
                          'border-red-600 bg-red-50 dark:bg-red-950/40 text-red-900 dark:text-red-200';
                      } else {
                        cls = 'border-stone-200 dark:border-stone-800 opacity-55';
                      }
                    }
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={picked !== null}
                        onClick={() => handlePickOption(idx)}
                        className={`w-full text-left px-4 py-3 rounded-xl border text-sm transition-colors ${cls}`}
                      >
                        <span className="font-mono text-xs mr-2 opacity-65">
                          {String.fromCharCode(65 + idx)}.
                        </span>
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {picked !== null && (
                  <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-[#FAF8F4] dark:bg-stone-900/70 p-3.5 space-y-2.5">
                    <p className="text-xs text-stone-700 dark:text-stone-300 leading-relaxed">
                      <strong className={picked === currentQuiz.answer ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}>
                        {picked === currentQuiz.answer ? 'Chính xác! ' : 'Chưa đúng rồi. '}
                      </strong>
                      {currentQuiz.explain}
                    </p>
                    <button
                      type="button"
                      onClick={handleNextQuiz}
                      className="px-4 py-1.5 rounded-lg bg-[#141210] dark:bg-stone-100 text-white dark:text-stone-950 text-xs font-semibold hover:opacity-90"
                    >
                      {quizIdx + 1 >= DAILY_QUIZ_ITEMS.length ? 'Xem điểm tổng kết →' : 'Câu tiếp theo →'}
                    </button>
                  </div>
                )}
              </div>
            )
          ) : (
            <>
              {/* Quick practical tips cards at top of Guides & Tips tab */}
              {activeTab === 'guides' && (
                <div className="space-y-2 pb-3 border-b border-stone-200 dark:border-stone-800">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400">
                    {lang === 'vi' ? 'Mẹo hay dùng ngay' : 'Quick Practical Tips'}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {QUICK_LIFE_TIPS.map((tip, i) => (
                      <div
                        key={i}
                        className="rounded-xl border border-stone-200/80 dark:border-stone-800 bg-[#FAF8F4] dark:bg-stone-900/60 p-3"
                      >
                        <div className="flex items-center gap-1.5 text-[10.5px] font-semibold text-[#B91C1C] dark:text-[#F87171]">
                          <span>{tip.tag}</span>
                        </div>
                        <p className="mt-0.5 text-xs font-semibold text-stone-900 dark:text-stone-100">
                          {tip.title}
                        </p>
                        <p className="mt-0.5 text-[11.5px] text-stone-600 dark:text-stone-400 leading-relaxed">
                          {tip.body}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Quick curated short jokes strip at top of Humor tab */}
              {activeTab === 'jokes' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-3 border-b border-stone-200 dark:border-stone-800">
                  {SHORT_JOKES.map((jk, i) => (
                    <div
                      key={i}
                      className="rounded-xl border border-stone-200/80 dark:border-stone-800 bg-[#FAF8F4] dark:bg-stone-900/60 p-3.5"
                    >
                      <p className="text-xs font-semibold text-[#B91C1C] dark:text-[#F87171]">
                        {jk.title}
                      </p>
                      <p className="mt-1 text-xs text-stone-700 dark:text-stone-300 leading-relaxed">
                        {jk.body}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {loading && activeFeedList.length === 0 ? (
                <div className="py-10 flex items-center justify-center gap-2 text-xs text-stone-500">
                  <Loader2 className="w-4 h-4 animate-spin text-[#B91C1C]" />
                  <span>{lang === 'vi' ? 'Đang tải bài viết mới...' : 'Loading fresh items...'}</span>
                </div>
              ) : error && activeFeedList.length === 0 ? (
                <p className="py-8 text-center text-xs text-red-700 dark:text-red-400">{error}</p>
              ) : (
                <div className="divide-y divide-stone-200/80 dark:divide-stone-800/80">
                  {activeFeedList.map((item) => (
                    <div
                      key={item.id}
                      className="py-3 first:pt-0 flex items-start justify-between gap-3 group"
                    >
                      <button
                        type="button"
                        onClick={() => openLifestyleItem(item)}
                        className="text-left min-w-0 flex-1"
                      >
                        <div className="text-[11px] text-stone-500 dark:text-stone-400 flex items-center gap-1.5">
                          <span className="font-semibold text-[#B91C1C] dark:text-[#F87171]">
                            {item.sourceName}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{formatRelativeTime(item.publishedAt, lang)}</span>
                        </div>
                        <h3 className="mt-0.5 font-serif text-[15px] font-semibold text-stone-950 dark:text-stone-50 group-hover:text-[#B91C1C] dark:group-hover:text-[#F87171] leading-snug line-clamp-2">
                          {item.title}
                        </h3>
                        <p className="mt-0.5 text-xs text-stone-600 dark:text-stone-400 line-clamp-2 leading-relaxed">
                          {item.summary}
                        </p>
                      </button>
                      <a
                        href={item.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Open original source"
                        className="p-1.5 rounded-lg text-stone-400 hover:text-stone-800 dark:hover:text-stone-200 shrink-0"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

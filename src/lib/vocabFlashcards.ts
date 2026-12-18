export interface VocabFlashcard {
  id: string;
  word: string;
  partOfSpeech: string;
  ipa: string;
  meaningVi: string;
  newsNoteVi: string;
  exampleEn: string;
  articleTitle: string;
  mastered: boolean;
  savedAt: string;
}

export interface PodcastStreakState {
  currentStreak: number;
  longestStreak: number;
  lastListenedDate: string | null;
  totalEpisodes: number;
}

const FLASHCARDS_KEY = 'tm24_vocab_flashcards_v1';
const PODCAST_STREAK_KEY = 'tm24_podcast_streak_v1';

// Built-in instant Vietnamese journalism dictionary for 0ms local lookup before hitting network
export const BUILTIN_NEWS_DICT: Record<
  string,
  { partOfSpeech: string; ipa: string; meaningVi: string; newsNoteVi: string }
> = {
  inflation: {
    partOfSpeech: 'n',
    ipa: '/ɪnˈfleɪ.ʃən/',
    meaningVi: 'Lạm phát',
    newsNoteVi: 'Thuật ngữ kinh tế vĩ mô chỉ mức tăng giá chung của hàng hóa và dịch vụ.',
  },
  surge: {
    partOfSpeech: 'v/n',
    ipa: '/sɜːdʒ/',
    meaningVi: 'Tăng vọt, tăng mạnh đột biến',
    newsNoteVi: 'Rất hay gặp trên tiêu đề báo tài chính/chứng khoán khi giá hoặc doanh số bật tăng.',
  },
  tariffs: {
    partOfSpeech: 'n',
    ipa: '/ˈtær.ɪfs/',
    meaningVi: 'Thuế quan (thuế xuất nhập khẩu)',
    newsNoteVi: 'Thường dùng trong tin tức thương mại quốc tế và chuỗi cung ứng.',
  },
  tariff: {
    partOfSpeech: 'n',
    ipa: '/ˈtær.ɪf/',
    meaningVi: 'Thuế quan',
    newsNoteVi: 'Thuế đánh vào hàng hóa nhập khẩu hoặc xuất khẩu giữa các quốc gia.',
  },
  semiconductor: {
    partOfSpeech: 'n',
    ipa: '/ˌsem.i.kənˈdʌk.tər/',
    meaningVi: 'Chất bán dẫn, chip bán dẫn',
    newsNoteVi: 'Từ khóa cốt lõi trong các bài công nghệ cao và đầu tư FDI vào Việt Nam.',
  },
  infrastructure: {
    partOfSpeech: 'n',
    ipa: '/ˈɪn.frə.strʌk.tʃər/',
    meaningVi: 'Cơ sở hạ tầng',
    newsNoteVi: 'Chỉ đường cao tốc, sân bay, cảng biển, lưới điện và hạ tầng số.',
  },
  disbursement: {
    partOfSpeech: 'n',
    ipa: '/dɪsˈbɜːs.mənt/',
    meaningVi: 'Giải ngân (vốn đầu tư công)',
    newsNoteVi: 'Rất phổ biến trong bản tin kinh tế Việt Nam về tiến độ giải ngân dự án.',
  },
  forecast: {
    partOfSpeech: 'n/v',
    ipa: '/ˈfɔː.kɑːst/',
    meaningVi: 'Dự báo',
    newsNoteVi: 'Dùng cho dự báo kinh tế, tăng trưởng GDP hoặc dự báo thời tiết.',
  },
  regulation: {
    partOfSpeech: 'n',
    ipa: '/ˌreɡ.jəˈleɪ.ʃən/',
    meaningVi: 'Quy định, nghị định quản lý',
    newsNoteVi: 'Chỉ văn bản pháp quy của cơ quan nhà nước hoặc ngân hàng trung ương.',
  },
  investigate: {
    partOfSpeech: 'v',
    ipa: '/ɪnˈves.tɪ.ɡeɪt/',
    meaningVi: 'Điều tra, xác minh',
    newsNoteVi: 'Thường xuất hiện trong chuyên mục Pháp luật và Thời sự.',
  },
  revenue: {
    partOfSpeech: 'n',
    ipa: '/ˈrev.ə.njuː/',
    meaningVi: 'Doanh thu / Thu ngân sách',
    newsNoteVi: 'Tổng số tiền thu về của doanh nghiệp hoặc ngân sách nhà nước.',
  },
  export: {
    partOfSpeech: 'n/v',
    ipa: '/ˈek.spɔːt/',
    meaningVi: 'Xuất khẩu',
    newsNoteVi: 'Động lực tăng trưởng quan trọng của nền kinh tế Việt Nam.',
  },
  exports: {
    partOfSpeech: 'n',
    ipa: '/ˈek.spɔːts/',
    meaningVi: 'Kim ngạch xuất khẩu / Hàng xuất khẩu',
    newsNoteVi: 'Thường đi cùng các động từ rise, surge, rebound trong báo kinh doanh.',
  },
  diplomatic: {
    partOfSpeech: 'adj',
    ipa: '/ˌdɪp.ləˈmæt.ɪk/',
    meaningVi: 'Thuộc về ngoại giao',
    newsNoteVi: 'Hay đi với relations (quan hệ ngoại giao), summit (hội nghị thượng đỉnh).',
  },
  renewable: {
    partOfSpeech: 'adj',
    ipa: '/rɪˈnjuː.ə.bəl/',
    meaningVi: 'Tái tạo (năng lượng tái tạo)',
    newsNoteVi: 'Thường gặp trong cụm renewable energy (điện gió, điện mặt trời).',
  },
  breakthrough: {
    partOfSpeech: 'n',
    ipa: '/ˈbreɪk.θruː/',
    meaningVi: 'Bước đột phá',
    newsNoteVi: 'Thường dùng trong tin Khoa học, Công nghệ AI và Y tế.',
  },
  volatility: {
    partOfSpeech: 'n',
    ipa: '/ˌvɒl.əˈtɪl.ə.ti/',
    meaningVi: 'Sự biến động mạnh',
    newsNoteVi: 'Chỉ mức độ lên xuống thất thường của giá vàng, tỷ giá hoặc chứng khoán.',
  },
  policy: {
    partOfSpeech: 'n',
    ipa: '/ˈpɒl.ə.si/',
    meaningVi: 'Chính sách',
    newsNoteVi: 'Ví dụ: monetary policy (chính sách tiền tệ), fiscal policy (chính sách tài khóa).',
  },
  economy: {
    partOfSpeech: 'n',
    ipa: '/iˈkɒn.ə.mi/',
    meaningVi: 'Nền kinh tế',
    newsNoteVi: 'Danh từ nền tảng trong mọi bản tin vĩ mô.',
  },
  growth: {
    partOfSpeech: 'n',
    ipa: '/ɡrəʊθ/',
    meaningVi: 'Tăng trưởng',
    newsNoteVi: 'Hay đi cùng economic growth (tăng trưởng kinh tế), double-digit growth (tăng trưởng hai chữ số).',
  },
  investment: {
    partOfSpeech: 'n',
    ipa: '/ɪnˈvest.mənt/',
    meaningVi: 'Đầu tư / Nguồn vốn đầu tư',
    newsNoteVi: 'Thường gặp trong cụm foreign direct investment (FDI).',
  },
  market: {
    partOfSpeech: 'n',
    ipa: '/ˈmɑː.kɪt/',
    meaningVi: 'Thị trường',
    newsNoteVi: 'Dùng cho thị trường chứng khoán, bất động sản hoặc thị trường lao động.',
  },
  authorities: {
    partOfSpeech: 'n',
    ipa: '/ɔːˈθɒr.ə.tiz/',
    meaningVi: 'Cơ quan chức năng, nhà chức trách',
    newsNoteVi: 'Cách gọi trang trọng trong báo chí tiếng Anh thay cho "chính quyền/cơ quan chức năng".',
  },
  sustainable: {
    partOfSpeech: 'adj',
    ipa: '/səˈsteɪ.nə.bəl/',
    meaningVi: 'Bền vững',
    newsNoteVi: 'Phổ biến trong các bài về tăng trưởng xanh, ESG và quy hoạch đô thị.',
  },
  dividend: {
    partOfSpeech: 'n',
    ipa: '/ˈdɪv.ɪ.dend/',
    meaningVi: 'Cổ tức',
    newsNoteVi: 'Khoản lợi nhuận doanh nghiệp chia cho cổ đông bằng tiền mặt hoặc cổ phiếu.',
  },
  benchmark: {
    partOfSpeech: 'n',
    ipa: '/ˈbentʃ.mɑːk/',
    meaningVi: 'Chỉ số chuẩn, mức tham chiếu',
    newsNoteVi: 'Hay dùng trong tài chính như benchmark index (chỉ số chuẩn) hay benchmark interest rate (lãi suất điều hành).',
  },
  fintech: {
    partOfSpeech: 'n',
    ipa: '/ˈfɪn.tek/',
    meaningVi: 'Công nghệ tài chính',
    newsNoteVi: 'Ví điện tử, thanh toán số, ngân hàng số và nền tảng đầu tư ứng dụng công nghệ.',
  },
  startup: {
    partOfSpeech: 'n',
    ipa: '/ˈstɑːt.ʌp/',
    meaningVi: 'Doanh nghiệp khởi nghiệp',
    newsNoteVi: 'Công ty công nghệ hoặc mô hình kinh doanh mới đang gọi vốn tăng trưởng nhanh.',
  },
  ai: {
    partOfSpeech: 'n',
    ipa: '/ˌeɪˈaɪ/',
    meaningVi: 'Trí tuệ nhân tạo (Artificial Intelligence)',
    newsNoteVi: 'Từ khóa xuất hiện dày đặc trong báo công nghệ, kinh tế và y tế hiện đại.',
  },
  gdp: {
    partOfSpeech: 'n',
    ipa: '/ˌdʒiː.diːˈpiː/',
    meaningVi: 'Tổng sản phẩm quốc nội',
    newsNoteVi: 'Thước đo quy mô và tốc độ tăng trưởng của một nền kinh tế.',
  },
  ipo: {
    partOfSpeech: 'n',
    ipa: '/ˌaɪ.piːˈəʊ/',
    meaningVi: 'Phát hành cổ phiếu lần đầu ra công chúng',
    newsNoteVi: 'Cột mốc doanh nghiệp chính thức lên sàn chứng khoán huy động vốn đại chúng.',
  },
  fed: {
    partOfSpeech: 'n',
    ipa: '/fed/',
    meaningVi: 'Cục Dự trữ Liên bang Mỹ (Federal Reserve)',
    newsNoteVi: 'Quyết định lãi suất của Fed ảnh hưởng trực tiếp tới tỷ giá, giá vàng và chứng khoán toàn cầu.',
  },
  vaccine: {
    partOfSpeech: 'n',
    ipa: '/ˈvæk.siːn/',
    meaningVi: 'Vắc-xin phòng bệnh',
    newsNoteVi: 'Thuật ngữ cốt lõi trong các bài báo Y tế và Sức khỏe cộng đồng.',
  },
  immunity: {
    partOfSpeech: 'n',
    ipa: '/ɪˈmjuː.nə.ti/',
    meaningVi: 'Hệ miễn dịch / Khả năng miễn dịch',
    newsNoteVi: 'Thường gặp trong các bài tư vấn dinh dưỡng, phòng bệnh và nghiên cứu y khoa.',
  },
  cholesterol: {
    partOfSpeech: 'n',
    ipa: '/kəˈles.tər.ɒl/',
    meaningVi: 'Mỡ máu (Cholesterol)',
    newsNoteVi: 'Chỉ số quan trọng liên quan đến sức khỏe tim mạch và chế độ ăn uống.',
  },
};

export function loadVocabFlashcards(): VocabFlashcard[] {
  try {
    const raw = localStorage.getItem(FLASHCARDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as VocabFlashcard[]) : [];
  } catch {
    return [];
  }
}

export function saveVocabFlashcards(cards: VocabFlashcard[]): void {
  try {
    localStorage.setItem(FLASHCARDS_KEY, JSON.stringify(cards.slice(0, 200)));
  } catch {
    // ignore quota
  }
}

export function upsertVocabFlashcard(card: Omit<VocabFlashcard, 'id' | 'mastered' | 'savedAt'>): VocabFlashcard[] {
  const current = loadVocabFlashcards();
  const normalized = card.word.toLowerCase();
  const existing = current.find((c) => c.word.toLowerCase() === normalized);
  let next: VocabFlashcard[];
  if (existing) {
    next = [
      { ...existing, ...card, savedAt: new Date().toISOString() },
      ...current.filter((c) => c.id !== existing.id),
    ];
  } else {
    const newCard: VocabFlashcard = {
      ...card,
      id: `vc_${Date.now().toString(36)}_${normalized.slice(0, 12)}`,
      mastered: false,
      savedAt: new Date().toISOString(),
    };
    next = [newCard, ...current];
  }
  saveVocabFlashcards(next);
  return next;
}

export function loadPodcastStreak(): PodcastStreakState {
  try {
    const raw = localStorage.getItem(PODCAST_STREAK_KEY);
    if (raw) return JSON.parse(raw) as PodcastStreakState;
  } catch {
    // ignore
  }
  return { currentStreak: 0, longestStreak: 0, lastListenedDate: null, totalEpisodes: 0 };
}

export function recordPodcastListening(): PodcastStreakState {
  const cur = loadPodcastStreak();
  const today = new Date().toISOString().slice(0, 10);
  if (cur.lastListenedDate === today) {
    return cur;
  }
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const nextStreak = cur.lastListenedDate === yesterday ? cur.currentStreak + 1 : 1;
  const next: PodcastStreakState = {
    currentStreak: nextStreak,
    longestStreak: Math.max(cur.longestStreak, nextStreak),
    lastListenedDate: today,
    totalEpisodes: cur.totalEpisodes + 1,
  };
  try {
    localStorage.setItem(PODCAST_STREAK_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

import type { MarketCode } from './market';

export type ExtendedCountryCode = MarketCode | 'PH' | 'MY' | 'KH';
export type SuperAppTab = 'play' | 'learn' | 'explore' | 'media' | 'tools' | 'xp';
export type SuperAppFeatureFlagKey =
  | 'news'
  | 'play'
  | 'learn'
  | 'newsToKnowledge'
  | 'explore'
  | 'media'
  | 'tools'
  | 'xp'
  | 'oneIdPreview'
  | 'adminSuperCms'
  | 'payments'
  | 'newsletterDispatch'
  | 'autoPublish'
  | 'pushNotifications';

export interface SuperAppFeatureFlag {
  key: SuperAppFeatureFlagKey;
  labelVi: string;
  labelEn: string;
  enabled: boolean;
  lockedOff: boolean;
  noteVi: string;
}

/**
 * Release-controlled feature flags.
 * Payment, newsletter dispatch, auto-publish, and push notifications are strictly LOCKED OFF
 * until explicitly approved for GA.
 */
export const DEFAULT_SUPER_APP_FLAGS: SuperAppFeatureFlag[] = [
  { key: 'news', labelVi: 'VISTA News', labelEn: 'VISTA News', enabled: true, lockedOff: false, noteVi: 'Đang chạy thật cho VN, TH, ID.' },
  { key: 'play', labelVi: 'VISTA Play (18 trò chơi)', labelEn: 'VISTA Play (18 Games)', enabled: true, lockedOff: false, noteVi: 'Chạy 100% client-side, không cá cược/tiền mặt.' },
  { key: 'learn', labelVi: 'VISTA Learn (15 lộ trình)', labelEn: 'VISTA Learn (15 Tracks)', enabled: true, lockedOff: false, noteVi: 'Bài học ngắn có mục tiêu, câu hỏi và nguồn.' },
  { key: 'newsToKnowledge', labelVi: 'News-to-Knowledge Engine', labelEn: 'News-to-Knowledge', enabled: true, lockedOff: false, noteVi: 'Chuyển bài thật thành tóm tắt, quiz & flashcards.' },
  { key: 'explore', labelVi: 'VISTA Explore', labelEn: 'VISTA Explore', enabled: true, lockedOff: false, noteVi: 'Tái sử dụng Smart News Map + atlas địa lý/di sản.' },
  { key: 'media', labelVi: 'VISTA Media', labelEn: 'VISTA Media', enabled: true, lockedOff: false, noteVi: 'Kết nối Podcast 2 MC, Radio, Reels 60s, Thư giãn.' },
  { key: 'tools', labelVi: 'VISTA Tools', labelEn: 'VISTA Tools', enabled: true, lockedOff: false, noteVi: 'Tiện ích client-side miễn phí.' },
  { key: 'xp', labelVi: 'VISTA XP (không quy đổi tiền)', labelEn: 'VISTA XP', enabled: true, lockedOff: false, noteVi: 'Điểm học tập/trò chơi lưu cục bộ trên thiết bị.' },
  { key: 'oneIdPreview', labelVi: 'VISTA One ID (Sẵn sàng)', labelEn: 'VISTA One ID (Readiness)', enabled: false, lockedOff: false, noteVi: 'Giữ nguyên Firebase Auth + RBAC, không gộp chéo.' },
  { key: 'adminSuperCms', labelVi: 'Admin Super App Control', labelEn: 'Super App Admin', enabled: true, lockedOff: false, noteVi: 'Quản trị flag, parity matrix, sao lưu JSON.' },
  { key: 'payments', labelVi: 'Thanh toán / Membership', labelEn: 'Payments', enabled: false, lockedOff: true, noteVi: 'Khóa TẮT theo chính sách phát hành.' },
  { key: 'newsletterDispatch', labelVi: 'Gửi Newsletter hàng loạt', labelEn: 'Newsletter Dispatch', enabled: false, lockedOff: true, noteVi: 'Khóa TẮT theo chính sách phát hành.' },
  { key: 'autoPublish', labelVi: 'Tự động xuất bản AI', labelEn: 'AI Auto-Publish', enabled: false, lockedOff: true, noteVi: 'Khóa TẮT — bắt buộc duyệt người.' },
  { key: 'pushNotifications', labelVi: 'Thông báo đẩy (Push)', labelEn: 'Push Notifications', enabled: false, lockedOff: true, noteVi: 'Khóa TẮT theo chính sách phát hành.' },
];

export interface ExtendedCountryEntry {
  code: ExtendedCountryCode;
  nameNative: string;
  nameVi: string;
  language: string;
  capital: string;
  timeZone: string;
  currency: string;
  status: 'active' | 'planned';
  routePath: string;
}

export const EXTENDED_COUNTRY_CATALOG: ExtendedCountryEntry[] = [
  { code: 'VN', nameNative: 'Việt Nam', nameVi: 'Việt Nam', language: 'vi', capital: 'Hà Nội', timeZone: 'Asia/Ho_Chi_Minh', currency: 'VND', status: 'active', routePath: '/vi' },
  { code: 'TH', nameNative: 'ประเทศไทย', nameVi: 'Thái Lan', language: 'th', capital: 'กรุงเทพมหานคร', timeZone: 'Asia/Bangkok', currency: 'THB', status: 'active', routePath: '/th' },
  { code: 'ID', nameNative: 'Indonesia', nameVi: 'Indonesia', language: 'id', capital: 'Jakarta', timeZone: 'Asia/Jakarta', currency: 'IDR', status: 'active', routePath: '/id' },
  { code: 'PH', nameNative: 'Pilipinas', nameVi: 'Philippines', language: 'en', capital: 'Manila', timeZone: 'Asia/Manila', currency: 'PHP', status: 'planned', routePath: '/ph' },
  { code: 'MY', nameNative: 'Malaysia', nameVi: 'Malaysia', language: 'ms', capital: 'Kuala Lumpur', timeZone: 'Asia/Kuala_Lumpur', currency: 'MYR', status: 'planned', routePath: '/my' },
  { code: 'KH', nameNative: 'កម្ពុជា', nameVi: 'Campuchia', language: 'km', capital: 'Phnom Penh', timeZone: 'Asia/Phnom_Penh', currency: 'KHR', status: 'planned', routePath: '/kh' },
];

export interface ParityMatrixRow {
  featureVi: string;
  featureEn: string;
  module: 'NEWS' | 'LEARN' | 'PLAY' | 'EXPLORE' | 'MEDIA' | 'AI' | 'TOOLS' | 'CONNECT' | 'LIFE';
  VN: 'live' | 'partial' | 'planned';
  TH: 'live' | 'partial' | 'planned';
  ID: 'live' | 'partial' | 'planned';
  PH: 'planned';
  MY: 'planned';
  KH: 'planned';
}

export const COUNTRY_PARITY_MATRIX: ParityMatrixRow[] = [
  { featureVi: 'Tin tức nguồn thật & phân loại địa phương', featureEn: 'Verified News & Local Filter', module: 'NEWS', VN: 'live', TH: 'live', ID: 'live', PH: 'planned', MY: 'planned', KH: 'planned' },
  { featureVi: 'Bản tin VISTA24 biên tập riêng + QC', featureEn: 'Native Editorial Briefs + QC', module: 'NEWS', VN: 'live', TH: 'live', ID: 'live', PH: 'planned', MY: 'planned', KH: 'planned' },
  { featureVi: 'Tách biệt quốc gia & dịch đọc đa ngữ', featureEn: 'Country/Language Separation + Translate', module: 'AI', VN: 'live', TH: 'live', ID: 'live', PH: 'planned', MY: 'planned', KH: 'planned' },
  { featureVi: '18 Trò chơi trí tuệ client-side', featureEn: '18 Client-Side Brain Games', module: 'PLAY', VN: 'live', TH: 'live', ID: 'live', PH: 'planned', MY: 'planned', KH: 'planned' },
  { featureVi: '15 Lộ trình VISTA Learn + Sổ tay', featureEn: '15 VISTA Learn Tracks + Notebook', module: 'LEARN', VN: 'live', TH: 'live', ID: 'live', PH: 'planned', MY: 'planned', KH: 'planned' },
  { featureVi: 'News-to-Knowledge Engine', featureEn: 'News-to-Knowledge Converter', module: 'LEARN', VN: 'live', TH: 'live', ID: 'live', PH: 'planned', MY: 'planned', KH: 'planned' },
  { featureVi: 'Bản đồ thông minh & Atlas khám phá', featureEn: 'Smart News Map & Explore Atlas', module: 'EXPLORE', VN: 'live', TH: 'live', ID: 'live', PH: 'planned', MY: 'planned', KH: 'planned' },
  { featureVi: 'Podcast, Radio, Reels 60s, Thư giãn', featureEn: 'Podcast, Radio, Reels, Relax', module: 'MEDIA', VN: 'live', TH: 'partial', ID: 'partial', PH: 'planned', MY: 'planned', KH: 'planned' },
  { featureVi: 'Bộ tiện ích Tools & Thời tiết/Tỷ giá', featureEn: 'Client Tools & Rates', module: 'TOOLS', VN: 'live', TH: 'live', ID: 'live', PH: 'planned', MY: 'planned', KH: 'planned' },
  { featureVi: 'VISTA XP & Thành tích cá nhân', featureEn: 'VISTA XP & Achievements', module: 'LIFE', VN: 'live', TH: 'live', ID: 'live', PH: 'planned', MY: 'planned', KH: 'planned' },
  { featureVi: 'Firebase Auth + RBAC (One ID ready)', featureEn: 'Auth & RBAC (One ID ready)', module: 'CONNECT', VN: 'live', TH: 'live', ID: 'live', PH: 'planned', MY: 'planned', KH: 'planned' },
];

export type GameId =
  | 'daily_quiz'
  | 'news_challenge'
  | 'word_master'
  | 'crossword'
  | 'sudoku'
  | 'logic_master'
  | 'memory'
  | 'geo_master'
  | 'flag_master'
  | 'history_timeline'
  | 'math_rush'
  | 'spot_diff'
  | 'chess'
  | 'chinese_chess'
  | 'gomoku'
  | 'puzzle_15'
  | 'game_2048'
  | 'daily_mystery';

export interface GameCatalogItem {
  id: GameId;
  titleVi: string;
  titleEn: string;
  category: 'quiz' | 'word' | 'logic' | 'board' | 'visual';
  xpReward: number;
  descVi: string;
  descEn: string;
  difficulty: 'Dễ – Khó' | 'Trung bình' | 'Mọi cấp độ';
}

export const VISTA_GAMES_CATALOG: GameCatalogItem[] = [
  { id: 'daily_quiz', titleVi: 'Daily Quiz', titleEn: 'Daily Quiz', category: 'quiz', xpReward: 25, descVi: 'Câu hỏi kiến thức tổng hợp mỗi ngày có giải thích.', descEn: 'Daily general-knowledge quiz with explanations.', difficulty: 'Mọi cấp độ' },
  { id: 'news_challenge', titleVi: 'News Challenge', titleEn: 'News Challenge', category: 'quiz', xpReward: 30, descVi: 'Thử thách nhận diện nguồn & bối cảnh từ tin thật đang tải.', descEn: 'Quiz built live from loaded verified news headlines.', difficulty: 'Trung bình' },
  { id: 'word_master', titleVi: 'Word Master', titleEn: 'Word Master', category: 'word', xpReward: 30, descVi: 'Đoán từ tiếng Anh báo chí 5 chữ cái trong 6 lượt.', descEn: 'Guess the 5-letter newsroom English word in 6 tries.', difficulty: 'Dễ – Khó' },
  { id: 'crossword', titleVi: 'Crossword Mini', titleEn: 'Crossword Mini', category: 'word', xpReward: 30, descVi: 'Ô chữ mini theo chủ đề báo chí, địa lý và công nghệ.', descEn: 'Mini crossword across journalism, geo & tech.', difficulty: 'Trung bình' },
  { id: 'sudoku', titleVi: 'Sudoku 9×9', titleEn: 'Sudoku 9×9', category: 'logic', xpReward: 40, descVi: '3 cấp độ có kiểm tra trùng hàng/cột/khối tức thì.', descEn: '3 levels with live conflict validation.', difficulty: 'Dễ – Khó' },
  { id: 'logic_master', titleVi: 'Logic Master', titleEn: 'Logic Master', category: 'logic', xpReward: 25, descVi: 'Quy luật dãy số & suy luận logic nhanh.', descEn: 'Number pattern & quick deductive logic.', difficulty: 'Dễ – Khó' },
  { id: 'memory', titleVi: 'Memory Challenge', titleEn: 'Memory Challenge', category: 'visual', xpReward: 25, descVi: 'Lật cặp thẻ cờ & địa danh Đông Nam Á.', descEn: 'Pair-match ASEAN flags & landmark icons.', difficulty: 'Mọi cấp độ' },
  { id: 'geo_master', titleVi: 'Geo Master', titleEn: 'Geo Master', category: 'quiz', xpReward: 25, descVi: 'Thủ đô, tỉnh/thành & khu vực VN, TH, ID và thế giới.', descEn: 'Capitals & provinces across VN, TH, ID & world.', difficulty: 'Dễ – Khó' },
  { id: 'flag_master', titleVi: 'Flag Master', titleEn: 'Flag Master', category: 'visual', xpReward: 25, descVi: 'Nhận diện quốc kỳ SVG sắc nét 12 quốc gia.', descEn: 'Identify crisp SVG national flags.', difficulty: 'Mọi cấp độ' },
  { id: 'history_timeline', titleVi: 'History Timeline', titleEn: 'History Timeline', category: 'quiz', xpReward: 30, descVi: 'Sắp xếp các mốc lịch sử theo đúng trình tự thời gian.', descEn: 'Order historical milestones chronologically.', difficulty: 'Trung bình' },
  { id: 'math_rush', titleVi: 'Math Rush', titleEn: 'Math Rush', category: 'logic', xpReward: 25, descVi: 'Tính nhẩm 60 giây với 3 cấp độ tốc độ.', descEn: '60-second mental arithmetic sprint.', difficulty: 'Dễ – Khó' },
  { id: 'spot_diff', titleVi: 'Spot the Difference', titleEn: 'Spot the Difference', category: 'visual', xpReward: 20, descVi: 'Tìm ký tự khác biệt trong ma trận tốc độ cao.', descEn: 'Find the odd symbol in a visual grid.', difficulty: 'Mọi cấp độ' },
  { id: 'chess', titleVi: 'Cờ Vua (Chess)', titleEn: 'Chess', category: 'board', xpReward: 35, descVi: 'Bàn 8×8 chơi 2 người tại chỗ hoặc đấu AI nhẹ.', descEn: 'Interactive 8×8 board vs local AI or 2P.', difficulty: 'Dễ – Khó' },
  { id: 'chinese_chess', titleVi: 'Cờ Tướng (Xiangqi)', titleEn: 'Chinese Chess', category: 'board', xpReward: 35, descVi: 'Bàn 9×10 truyền thống chuẩn nước đi cơ bản.', descEn: 'Traditional 9×10 Xiangqi board.', difficulty: 'Dễ – Khó' },
  { id: 'gomoku', titleVi: 'Cờ Caro (Gomoku)', titleEn: 'Gomoku', category: 'board', xpReward: 30, descVi: 'Bàn 13×13 nối 5 quân liên tiếp đấu AI cục bộ.', descEn: '13×13 five-in-a-row vs local AI.', difficulty: 'Dễ – Khó' },
  { id: 'puzzle_15', titleVi: 'Puzzle 15 Ô', titleEn: '15-Puzzle', category: 'logic', xpReward: 30, descVi: 'Xếp trượt số 1→15 luôn có lời giải hợp lệ.', descEn: 'Solvable sliding 15-tile puzzle.', difficulty: 'Trung bình' },
  { id: 'game_2048', titleVi: '2048', titleEn: '2048', category: 'logic', xpReward: 30, descVi: 'Ghép ô số bàn phím hoặc nút điều hướng trên mobile.', descEn: 'Classic 4×4 merge game with mobile controls.', difficulty: 'Mọi cấp độ' },
  { id: 'daily_mystery', titleVi: 'Daily Mystery', titleEn: 'Daily Mystery', category: 'quiz', xpReward: 35, descVi: 'Suy luận manh mối vụ án/địa danh hằng ngày.', descEn: 'Clue-by-clue daily deduction mystery.', difficulty: 'Trung bình' },
];

export interface LearnLesson {
  id: string;
  trackId: string;
  trackLabelVi: string;
  trackLabelEn: string;
  titleVi: string;
  goalVi: string;
  bodyVi: string;
  exampleVi: string;
  questionVi: string;
  options: string[];
  correctIdx: number;
  explanationVi: string;
  sourceLabel: string;
  sourceUrl: string;
  durationMin: number;
}

export const VISTA_LEARN_LESSONS: LearnLesson[] = [
  {
    id: 'daily-1',
    trackId: 'daily_knowledge',
    trackLabelVi: 'Daily Knowledge',
    trackLabelEn: 'Daily Knowledge',
    titleVi: 'Vì sao lạm phát lõi (Core CPI) được ngân hàng trung ương theo dõi sát?',
    goalVi: 'Phân biệt CPI toàn phần và CPI lõi trong bản tin kinh tế.',
    bodyVi: 'CPI lõi loại bỏ thực phẩm tươi sống và năng lượng — hai nhóm biến động mạnh theo thời tiết và địa chính trị. Nhờ đó nhà hoạch định chính sách nhìn rõ xu hướng giá cả bền vững trong nền kinh tế.',
    exampleVi: 'Khi giá xăng tăng đột ngột 15% nhưng CPI lõi đi ngang ở mức 2,4%, áp lực lạm phát lan rộng vẫn còn hạn chế.',
    questionVi: 'CPI lõi thường loại trừ hai nhóm hàng nào?',
    options: ['Thực phẩm tươi & năng lượng', 'Giáo dục & y tế', 'Nhà ở & viễn thông', 'Dệt may & sắt thép'],
    correctIdx: 0,
    explanationVi: 'Thực phẩm và năng lượng có biến động ngắn hạn lớn nên được tách khỏi CPI lõi để đánh giá xu hướng nền.',
    sourceLabel: 'World Bank / IMF Glossary',
    sourceUrl: 'https://www.imf.org/en/Publications/fandd/issues/Series/Back-to-Basics/Inflation',
    durationMin: 3,
  },
  {
    id: 'lang-1',
    trackId: 'language_lab',
    trackLabelVi: 'Language Lab',
    trackLabelEn: 'Language Lab',
    titleVi: '3 cụm từ tiếng Anh báo chí hay gặp nhất: surge, curb, bolster',
    goalVi: 'Hiểu nhanh tiêu đề kinh tế và công nghệ quốc tế.',
    bodyVi: 'Báo chí tiếng Anh chuộng động từ ngắn giàu hình ảnh: "surge" (tăng vọt), "curb" (kiềm chế/hạn chế) và "bolster" (củng cố/hỗ trợ).',
    exampleVi: '"Central banks act to curb inflation" = Các ngân hàng trung ương hành động để kiềm chế lạm phát.',
    questionVi: 'Từ "bolster" trong tiêu đề báo chí gần nghĩa nhất với:',
    options: ['Cắt giảm', 'Củng cố / thúc đẩy', 'Trì hoãn', 'Phản đối'],
    correctIdx: 1,
    explanationVi: '"Bolster" mang nghĩa gia tăng sức mạnh, hỗ trợ hoặc củng cố niềm tin/kinh tế.',
    sourceLabel: 'Reuters Handbook / Oxford Learner',
    sourceUrl: 'https://www.oxfordlearnersdictionaries.com/definition/english/bolster_2',
    durationMin: 2,
  },
  {
    id: 'news-1',
    trackId: 'learn_with_news',
    trackLabelVi: 'Learn with News',
    trackLabelEn: 'Learn with News',
    titleVi: 'Cách đọc một bản tin số liệu không bị đánh lừa bởi biểu đồ',
    goalVi: 'Kiểm tra trục tung, mốc thời gian và đơn vị trước khi chia sẻ.',
    bodyVi: 'Một biểu đồ cắt mất gốc 0 trên trục tung hoặc chỉ chọn khung thời gian ngắn có thể phóng đại mức tăng nhỏ thành cú nhảy vọt. Luôn đối chiếu con số tuyệt đối lẫn phần trăm.',
    exampleVi: 'Tăng từ 1 lên 2 là "tăng 100%" nhưng thực tế chỉ tăng thêm 1 đơn vị.',
    questionVi: 'Điều đầu tiên cần xem khi đọc biểu đồ thống kê trong tin tức?',
    options: ['Màu sắc đẹp mắt', 'Trục tọa độ, đơn vị & khung thời gian', 'Số lượt thích bài viết', 'Độ dài tiêu đề'],
    correctIdx: 1,
    explanationVi: 'Kiểm tra trục, đơn vị và mốc thời gian giúp tránh hiểu sai tỷ lệ biến động.',
    sourceLabel: 'Poynter MediaWise',
    sourceUrl: 'https://www.poynter.org/mediawise/',
    durationMin: 3,
  },
  {
    id: 'sci-1',
    trackId: 'science_lab',
    trackLabelVi: 'Science Lab',
    trackLabelEn: 'Science Lab',
    titleVi: 'Hiện tượng El Niño ảnh hưởng thế nào đến Đông Nam Á?',
    goalVi: 'Hiểu cơ chế nhiệt độ mặt biển Thái Bình Dương tác động thời tiết.',
    bodyVi: 'El Niño xảy ra khi vùng nước xích đạo Trung–Đông Thái Bình Dương ấm hơn trung bình, làm suy yếu gió tín phong. Hệ quả thường gặp tại Đông Nam Á là mùa khô kéo dài, nắng nóng sớm và lượng mưa giảm.',
    exampleVi: 'Nông nghiệp Đồng bằng sông Cửu Long và miền Trung Thái Lan cần theo dõi sát dự báo xâm nhập mặn khi El Niño mạnh.',
    questionVi: 'El Niño thường gây xu hướng thời tiết nào tại Đông Nam Á?',
    options: ['Mưa bão dày hơn quanh năm', 'Nóng hơn & lượng mưa giảm', 'Băng giá toàn khu vực', 'Không ảnh hưởng'],
    correctIdx: 1,
    explanationVi: 'El Niño thường kéo nền nhiệt tăng và giảm mưa ở nhiều nước Đông Nam Á.',
    sourceLabel: 'WMO El Niño Updates',
    sourceUrl: 'https://wmo.int/topics/el-nino-and-la-nina',
    durationMin: 3,
  },
  {
    id: 'hist-1',
    trackId: 'history_lab',
    trackLabelVi: 'History Lab',
    trackLabelEn: 'History Lab',
    titleVi: 'Từ ASEAN-5 (1967) đến cộng đồng 10 quốc gia Đông Nam Á',
    goalVi: 'Nắm mốc hình thành khối hợp tác khu vực.',
    bodyVi: 'ASEAN thành lập ngày 8/8/1967 tại Bangkok bởi 5 quốc gia sáng lập: Indonesia, Malaysia, Philippines, Singapore và Thái Lan. Việt Nam gia nhập ngày 28/7/1995.',
    exampleVi: 'Ba thị trường đầu tiên của VISTA24 (VN, TH, ID) đều gắn bó sâu sắc trong không gian kinh tế ASEAN.',
    questionVi: 'Quốc gia nào KHÔNG nằm trong 5 nước sáng lập ASEAN năm 1967?',
    options: ['Thái Lan', 'Indonesia', 'Việt Nam', 'Malaysia'],
    correctIdx: 2,
    explanationVi: 'Việt Nam gia nhập ASEAN vào ngày 28/7/1995.',
    sourceLabel: 'ASEAN Secretariat',
    sourceUrl: 'https://asean.org/about-asean/',
    durationMin: 2,
  },
  {
    id: 'geo-1',
    trackId: 'geography_lab',
    trackLabelVi: 'Geography Lab',
    trackLabelEn: 'Geography Lab',
    titleVi: 'Eo biển Malacca và vì sao đây là tuyến hàng hải huyết mạch',
    goalVi: 'Nhận diện vị trí địa chiến lược của Đông Nam Á.',
    bodyVi: 'Nằm giữa bán đảo Malaysia và đảo Sumatra (Indonesia), eo biển Malacca nối Ấn Độ Dương với Biển Đông và Thái Bình Dương, gánh một phần lớn lưu lượng thương mại hàng hải toàn cầu.',
    exampleVi: 'Tuyến vận chuyển năng lượng từ Trung Đông sang Đông Á phụ thuộc chặt chẽ vào an ninh hàng hải eo biển này.',
    questionVi: 'Eo biển Malacca nằm giữa Malaysia và hòn đảo nào của Indonesia?',
    options: ['Bali', 'Sumatra', 'Sulawesi', 'Flores'],
    correctIdx: 1,
    explanationVi: 'Sumatra nằm đối diện bán đảo Malaysia qua eo biển Malacca.',
    sourceLabel: 'UNCTAD Maritime Review',
    sourceUrl: 'https://unctad.org/',
    durationMin: 2,
  },
  {
    id: 'biz-1',
    trackId: 'business_lab',
    trackLabelVi: 'Business Lab',
    trackLabelEn: 'Business Lab',
    titleVi: 'Biên lợi nhuận gộp khác biên lợi nhuận ròng ra sao?',
    goalVi: 'Đọc nhanh báo cáo tài chính doanh nghiệp niêm yết.',
    bodyVi: 'Biên gộp = (Doanh thu − Giá vốn) / Doanh thu, đo hiệu quả sản xuất cốt lõi. Biên ròng = Lợi nhuận sau thuế / Doanh thu, phản ánh phần tiền thực giữ lại sau toàn bộ chi phí bán hàng, lãi vay và thuế.',
    exampleVi: 'Một công ty có biên gộp 40% nhưng biên ròng chỉ 2% cần rà soát chi phí marketing hoặc gánh nặng lãi vay.',
    questionVi: 'Chỉ số nào phản ánh phần lợi nhuận thực sau mọi chi phí và thuế?',
    options: ['Doanh thu thuần', 'Biên lợi nhuận gộp', 'Biên lợi nhuận ròng', 'Giá vốn hàng bán'],
    correctIdx: 2,
    explanationVi: 'Biên lợi nhuận ròng được tính trên lợi nhuận sau thuế.',
    sourceLabel: 'Investopedia Financial Literacy',
    sourceUrl: 'https://www.investopedia.com/terms/n/net_margin.asp',
    durationMin: 3,
  },
  {
    id: 'fin-1',
    trackId: 'financial_literacy',
    trackLabelVi: 'Financial Literacy',
    trackLabelEn: 'Financial Literacy',
    titleVi: 'Quy tắc 50/30/20 cho quản lý chi tiêu cá nhân',
    goalVi: 'Xây dựng quỹ dự phòng bền vững thay vì chạy theo lợi suất cao.',
    bodyVi: 'Phân bổ thu nhập ròng tham khảo: 50% cho nhu cầu thiết yếu (nhà ở, ăn uống, đi lại), 30% cho mong muốn cá nhân, và 20% cho tiết kiệm/quỹ khẩn cấp/trả nợ.',
    exampleVi: 'Quỹ khẩn cấp nên tương đương 3–6 tháng chi phí thiết yếu, để ở kênh thanh khoản cao và an toàn.',
    questionVi: 'Theo quy tắc 50/30/20, tỷ lệ khuyến nghị cho tiết kiệm & quỹ dự phòng là:',
    options: ['5%', '10%', '20%', '50%'],
    correctIdx: 2,
    explanationVi: '20% là mức tham khảo cân bằng để tích lũy an toàn dài hạn.',
    sourceLabel: 'CFPB / OECD Financial Education',
    sourceUrl: 'https://www.oecd.org/financial/education/',
    durationMin: 2,
  },
  {
    id: 'ai-1',
    trackId: 'ai_academy',
    trackLabelVi: 'AI Academy',
    trackLabelEn: 'AI Academy',
    titleVi: 'Ảo giác AI (Hallucination) và vì sao cần nguồn gốc kiểm chứng',
    goalVi: 'Sử dụng AI an toàn, không tin tuyệt đối khi thiếu dẫn nguồn.',
    bodyVi: 'Mô hình ngôn ngữ lớn dự đoán từ tiếp theo dựa trên xác suất nên có thể tạo câu văn nghe rất thuyết phục nhưng sai số liệu hoặc bịa nguồn. Tại VISTA24, mọi bản tin AI đều phải gắn nguồn thật và duyệt qua người biên tập.',
    exampleVi: 'Luôn bấm mở URL nguồn gốc để đối chiếu số liệu, ngày đăng và bối cảnh phát ngôn.',
    questionVi: 'Cách tốt nhất để giảm rủi ro "ảo giác AI" khi đọc thông tin?',
    options: ['Chia sẻ thật nhanh', 'Kiểm tra nguồn gốc & đối chiếu nhiều báo uy tín', 'Chỉ đọc tiêu đề in đậm', 'Tắt trình duyệt'],
    correctIdx: 1,
    explanationVi: 'Đối chiếu nguồn sơ cấp và nhiều nguồn uy tín là nguyên tắc cốt lõi kiểm chứng thông tin.',
    sourceLabel: 'Stanford HAI / Google AI Principles',
    sourceUrl: 'https://ai.google/principles/',
    durationMin: 3,
  },
  {
    id: 'life-1',
    trackId: 'life_skills',
    trackLabelVi: 'Life Skills',
    trackLabelEn: 'Life Skills',
    titleVi: 'Kỹ thuật Pomodoro 25–5 giữ tập trung sâu không kiệt sức',
    goalVi: 'Chia khối công việc rõ ràng, nghỉ chủ động.',
    bodyVi: 'Làm việc tập trung trọn vẹn 25 phút không thông báo, sau đó nghỉ ngắn 5 phút rời màn hình. Sau 4 chu kỳ, nghỉ dài 15–20 phút để não phục hồi.',
    exampleVi: 'Trong lúc học với VISTA Learn, tắt tab mạng xã hội và đặt mục tiêu hoàn thành 2 bài ngắn mỗi phiên.',
    questionVi: 'Thời lượng nghỉ ngắn chuẩn giữa hai phiên Pomodoro 25 phút là:',
    options: ['1 phút', '5 phút', '30 phút', '60 phút'],
    correctIdx: 1,
    explanationVi: '5 phút giúp mắt và não nghỉ nhanh mà không làm mất đà tập trung.',
    sourceLabel: 'Cognitive Science Focus Basics',
    sourceUrl: 'https://en.wikipedia.org/wiki/Pomodoro_Technique',
    durationMin: 2,
  },
  {
    id: 'media-1',
    trackId: 'media_literacy',
    trackLabelVi: 'Media Literacy',
    trackLabelEn: 'Media Literacy',
    titleVi: '5 bước kiểm tra tin nóng trước khi bấm chia sẻ',
    goalVi: 'Tránh lan truyền tin giả, ảnh cắt ghép hoặc tin cũ đăng lại.',
    bodyVi: 'Kiểm tra: (1) Ai là cơ quan phát ngôn/tòa soạn? (2) Ngày xuất bản gốc là khi nào? (3) Có nguồn chính thống thứ hai xác nhận không? (4) Ảnh/video có bị cắt bối cảnh cũ? (5) Tiêu đề có cố tình kích động cảm xúc?',
    exampleVi: 'Một bức ảnh bão lũ từ 3 năm trước thường bị gắn lại vào đợt mưa mới gây hoang mang.',
    questionVi: 'Dấu hiệu nào sau đây cảnh báo tin dễ gây hiểu lầm?',
    options: ['Ghi rõ ngày đăng & tên phóng viên', 'Dẫn 2 nguồn báo chính thống', 'Tiêu đề giật gân, không có nguồn xác thực', 'Có liên kết bài gốc'],
    correctIdx: 2,
    explanationVi: 'Tin thiếu nguồn xác thực kèm ngôn từ kích động cần được kiểm chứng kỹ.',
    sourceLabel: 'IFCN Fact-Checking Principles',
    sourceUrl: 'https://ifcncodeofprinciples.poynter.org/',
    durationMin: 2,
  },
  {
    id: 'flashcards-track',
    trackId: 'flashcards',
    trackLabelVi: 'Flashcards',
    trackLabelEn: 'Flashcards',
    titleVi: 'Ôn lặp lại ngắt quãng với Flashcards song ngữ có phát âm',
    goalVi: 'Nhớ lâu từ vựng báo chí bằng âm thanh và ngữ cảnh.',
    bodyVi: 'Mở bộ thẻ Flashcards ngay trên VISTA24 để nghe phát âm tốc độ thường, chậm 0.65×, đọc cả câu ví dụ và xem bản dịch tiếng Việt ngay dưới thẻ.',
    exampleVi: 'Ôn 5 thẻ mỗi sáng mất dưới 3 phút nhưng tăng nhanh vốn từ đọc báo quốc tế.',
    questionVi: 'Kỹ thuật nào giúp ghi nhớ từ vựng bền vững hơn đọc lại thụ động?',
    options: ['Đọc lướt 1 lần duy nhất', 'Lặp lại ngắt quãng & tự nhớ lại (active recall)', 'Chỉ chép chính tả', 'Học thuộc không xem nghĩa'],
    correctIdx: 1,
    explanationVi: 'Active recall và spaced repetition kích hoạt truy xuất trí nhớ hiệu quả hơn.',
    sourceLabel: 'VISTA Learn Methodology',
    sourceUrl: 'https://en.wikipedia.org/wiki/Spaced_repetition',
    durationMin: 2,
  },
  {
    id: 'tutor-track',
    trackId: 'ai_tutor',
    trackLabelVi: 'AI Tutor',
    trackLabelEn: 'AI Tutor',
    titleVi: 'Cách đặt câu hỏi rõ cho AI Tutor để học sâu hơn',
    goalVi: 'Viết prompt học tập ngắn gọn, yêu cầu ví dụ và giải thích từng bước.',
    bodyVi: 'Thay vì hỏi chung chung "lạm phát là gì", hãy nêu rõ trình độ & ngữ cảnh: "Giải thích CPI lõi trong 3 gạch đầu dòng dễ hiểu kèm ví dụ giá xăng tại Việt Nam."',
    exampleVi: 'Bạn có thể dùng công cụ Dịch/Từ điển ngay trong VISTA Tools hoặc hỏi trực tiếp trên từng bài báo.',
    questionVi: 'Yếu tố nào giúp AI Tutor trả lời sát nhu cầu nhất?',
    options: ['Chỉ gõ 1 từ khóa', 'Nêu rõ mục tiêu, độ dài & yêu cầu ví dụ', 'Viết hoa toàn bộ', 'Lặp lại câu hỏi 10 lần'],
    correctIdx: 1,
    explanationVi: 'Càng rõ mục tiêu và ngữ cảnh, câu trả lời càng ngắn gọn và chính xác.',
    sourceLabel: 'VISTA AI Literacy Guide',
    sourceUrl: 'https://ai.google/principles/',
    durationMin: 2,
  },
  {
    id: 'roadmap-track',
    trackId: 'learning_roadmap',
    trackLabelVi: 'Learning Roadmap',
    trackLabelEn: 'Learning Roadmap',
    titleVi: 'Lộ trình 4 tuần: Từ đọc tin nhanh đến hiểu sâu kinh tế – công nghệ',
    goalVi: 'Kế hoạch học nhẹ nhàng 10 phút/ngày.',
    bodyVi: 'Tuần 1: Kiểm chứng nguồn (Media Literacy). Tuần 2: Thuật ngữ kinh tế & tài chính cá nhân. Tuần 3: Địa lý & lịch sử ASEAN. Tuần 4: AI ứng dụng & thực hành News-to-Knowledge.',
    exampleVi: 'Hoàn thành 1 bài học + 1 quiz mỗi ngày để tích lũy VISTA XP mà không bị áp lực.',
    questionVi: 'Điểm XP của VISTA24 được dùng để làm gì?',
    options: ['Quy đổi tiền mặt', 'Đặt cược giải thưởng', 'Theo dõi tiến độ học tập & huy hiệu cá nhân', 'Mua bán giữa người dùng'],
    correctIdx: 2,
    explanationVi: 'VISTA XP hoàn toàn phi tiền tệ, chỉ đo hành trình học và khám phá cá nhân.',
    sourceLabel: 'VISTA24 Ecosystem Principles',
    sourceUrl: 'https://vista24.asia',
    durationMin: 2,
  },
  {
    id: 'notebook-track',
    trackId: 'my_notebook',
    trackLabelVi: 'My Notebook',
    trackLabelEn: 'My Notebook',
    titleVi: 'Phương pháp ghi chú Zettelkasten rút gọn cho người đọc tin',
    goalVi: 'Ghi ý chính bằng lời của bạn để biến tin tức thành tri thức lâu dài.',
    bodyVi: 'Mỗi ghi chú chỉ cần 3 phần: (1) Sự kiện/ý tưởng cốt lõi, (2) Vì sao quan trọng với bạn, (3) Liên kết tới chủ đề đã lưu trước đó.',
    exampleVi: 'Lưu ngay ghi chú cá nhân ở mục Sổ tay (My Notebook) bên dưới — dữ liệu lưu ngay trên thiết bị của bạn.',
    questionVi: 'Cách ghi chú nào giúp nhớ lâu hơn chép nguyên văn bài báo?',
    options: ['Copy-paste toàn bộ bài', 'Tóm tắt lại bằng 2–3 câu lời của bạn', 'Chụp ảnh màn hình không xem lại', 'Chỉ lưu tiêu đề'],
    correctIdx: 1,
    explanationVi: 'Diễn đạt lại bằng lời riêng buộc não xử lý và hiểu sâu nội dung.',
    sourceLabel: 'VISTA Learn Study Guide',
    sourceUrl: 'https://en.wikipedia.org/wiki/Zettelkasten',
    durationMin: 2,
  },
];

export interface ExploreAtlasItem {
  id: string;
  countryOrTopic: string;
  category: 'country' | 'heritage' | 'science' | 'space' | 'nature' | 'museum' | 'history';
  titleVi: string;
  summaryVi: string;
  factVi: string;
  sourceLabel: string;
  sourceUrl: string;
}

export const EXPLORE_ATLAS_ITEMS: ExploreAtlasItem[] = [
  { id: 'exp-vn', countryOrTopic: 'VN', category: 'country', titleVi: 'Việt Nam — Hành trình đổi mới & đô thị sáng tạo', summaryVi: 'Dải đất hình chữ S dài hơn 1.650 km với 63 tỉnh/thành trước sáp nhập và nền văn hóa ẩm thực đa vùng miền.', factVi: 'Vịnh Hạ Long và Phố cổ Hội An là hai trong số các Di sản Thế giới UNESCO nổi bật.', sourceLabel: 'UNESCO World Heritage', sourceUrl: 'https://whc.unesco.org/en/statesparties/vn' },
  { id: 'exp-th', countryOrTopic: 'TH', category: 'country', titleVi: 'Thái Lan (ประเทศไทย) — Giao thoa truyền thống & hiện đại', summaryVi: 'Trung tâm du lịch, logistics và sáng tạo của Đông Nam Á đại lục với Bangkok và cố đô Chiang Mai.', factVi: 'Ayutthaya và Sukhothai là các di sản lịch sử được UNESCO công nhận.', sourceLabel: 'UNESCO World Heritage', sourceUrl: 'https://whc.unesco.org/en/statesparties/th' },
  { id: 'exp-id', countryOrTopic: 'ID', category: 'country', titleVi: 'Indonesia — Quần đảo vạn đảo giữa hai đại dương', summaryVi: 'Hơn 17.000 hòn đảo trải dài từ Sumatra đến Papua, giàu đa dạng sinh học và kinh tế số năng động.', factVi: 'Quần thể đền Borobudur là di sản Phật giáo lớn nhất thế giới.', sourceLabel: 'UNESCO World Heritage', sourceUrl: 'https://whc.unesco.org/en/statesparties/id' },
  { id: 'exp-ph', countryOrTopic: 'PH', category: 'country', titleVi: 'Philippines (Kế hoạch mở rộng)', summaryVi: 'Quốc đảo hơn 7.600 hòn đảo nối Biển Đông và Thái Bình Dương; dự kiến mở bản địa hóa sau VN/TH/ID.', factVi: 'Ruộng bậc thang Cordilleras là kỳ quan nông nghiệp vùng cao hơn 2.000 năm tuổi.', sourceLabel: 'UNESCO World Heritage', sourceUrl: 'https://whc.unesco.org/en/statesparties/ph' },
  { id: 'exp-my', countryOrTopic: 'MY', category: 'country', titleVi: 'Malaysia (Kế hoạch mở rộng)', summaryVi: 'Hai phần Tây Malaysia và Borneo giàu công nghệ bán dẫn và hệ sinh thái rừng nhiệt đới.', factVi: 'George Town và Melaka lưu giữ dấu ấn giao thương eo biển Malacca nhiều thế kỷ.', sourceLabel: 'UNESCO World Heritage', sourceUrl: 'https://whc.unesco.org/en/statesparties/my' },
  { id: 'exp-kh', countryOrTopic: 'KH', category: 'country', titleVi: 'Campuchia (Kế hoạch mở rộng)', summaryVi: 'Vương quốc bên dòng Mekong nổi tiếng với quần thể di sản Angkor.', factVi: 'Angkor Wat là tổ hợp tôn giáo lớn nhất thế giới.', sourceLabel: 'UNESCO World Heritage', sourceUrl: 'https://whc.unesco.org/en/statesparties/kh' },
  { id: 'exp-space', countryOrTopic: 'Space', category: 'space', titleVi: 'Kính viễn vọng không gian James Webb (JWST)', summaryVi: 'Quan sát vũ trụ bằng ánh sáng hồng ngoại ở điểm Lagrange L2 cách Trái Đất khoảng 1,5 triệu km.', factVi: 'Gương chính phủ vàng gồm 18 tấm lục giác berili có đường kính 6,5 m.', sourceLabel: 'NASA JWST', sourceUrl: 'https://science.nasa.gov/mission/webb/' },
  { id: 'exp-nature', countryOrTopic: 'Nature', category: 'nature', titleVi: 'Lưu vực sông Mekong — Mạch sống của 6 quốc gia', summaryVi: 'Dòng sông dài gần 4.350 km nuôi dưỡng hệ sinh thái nước ngọt và nông nghiệp của Đông Nam Á.', factVi: 'Là nơi sinh sống của hàng trăm loài cá nước ngọt đặc hữu.', sourceLabel: 'Mekong River Commission', sourceUrl: 'https://www.mrcmekong.org/' },
  { id: 'exp-museum', countryOrTopic: 'Museum', category: 'museum', titleVi: 'Bảo tàng Lịch sử Quốc gia & Di sản khu vực', summaryVi: 'Lưu giữ tư liệu khảo cổ, văn hóa Đông Sơn, Óc Eo, Champa và giao lưu biển châu Á.', factVi: 'Nhiều bảo tàng lớn đã số hóa kho hiện vật 3D cho công chúng học trực tuyến.', sourceLabel: 'UNESCO Museums', sourceUrl: 'https://www.unesco.org/en/museums' },
];

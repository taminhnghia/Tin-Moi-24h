import type { UiLocale } from './i18n';
import type { GameId } from './superAppConfig';

export interface SuperAppLocaleText {
  backToNews: string;
  tagline: string;
  levelPrefix: string;
  tabs: { play: string; learn: string; explore: string; media: string; tools: string; xp: string };
  playTitle: string;
  playSubtitle: string;
  playAll: string;
  playBtn: string;
  backToGames: string;
  cats: { quiz: string; word: string; logic: string; board: string; visual: string };
  learnTitle: string;
  learnSubtitlePrefix: string;
  learnTracksBtn: string;
  learnN2kBtn: string;
  learnNotebookBtn: string;
  learnFlashcardsBtn: string;
  learnDone: string;
  learnSource: string;
  learnOpenSource: string;
  learnCorrect: string;
  learnWrong: string;
  learnGoal: string;
  learnExample: string;
  learnBack: string;
  n2kEmpty: string;
  n2kSummary: string;
  n2kSaveNote: string;
  n2kSaved: string;
  noteTitlePlaceholder: string;
  noteBodyPlaceholder: string;
  noteSaveBtn: string;
  noteEmpty: string;
  exploreTitle: string;
  exploreSubtitle: string;
  exploreOpenMap: string;
  mediaTitle: string;
  mediaSubtitle: string;
  mediaPartialNote: string;
  toolsTitle: string;
  toolsSubtitle: string;
  xpTitle: string;
  xpNonMonetary: string;
  xpLessons: string;
  xpPlays: string;
  xpDistinct: string;
  xpToday: string;
  xpBadges: string;
  xpOneIdTitle: string;
  xpOneIdNote: string;
  marketScopeNote: string;
  ttsUnavailableNote: string;
}

export const SUPER_APP_LOCALE: Record<UiLocale, SuperAppLocaleText> = {
  vi: {
    backToNews: 'Về trang tin',
    tagline: 'Đọc để hiểu · Học để biết · Chơi để khám phá',
    levelPrefix: 'Cấp',
    tabs: { play: 'Play (18)', learn: 'Learn (15)', explore: 'Explore', media: 'Media', tools: 'Tools', xp: 'VISTA XP' },
    playTitle: 'VISTA Play — 18 Trò Chơi Trí Tuệ',
    playSubtitle: 'Chạy 100% trên thiết bị, lưu kỷ lục riêng theo tài khoản. Không cá cược, không phần thưởng tiền mặt.',
    playAll: 'Tất cả (18)',
    playBtn: 'Chơi',
    backToGames: 'Danh sách 18 trò chơi',
    cats: { quiz: 'Quiz', word: 'Từ vựng', logic: 'Logic', board: 'Cờ bàn', visual: 'Quan sát' },
    learnTitle: 'VISTA Learn — 15 Lộ Trình Ngắn',
    learnSubtitlePrefix: 'Đã hoàn thành',
    learnTracksBtn: '15 Lộ trình',
    learnN2kBtn: 'News-to-Knowledge',
    learnNotebookBtn: 'Sổ tay',
    learnFlashcardsBtn: 'Flashcards (Đọc + Dịch)',
    learnDone: 'Đã học',
    learnSource: 'Nguồn tham chiếu',
    learnOpenSource: 'Mở nguồn',
    learnCorrect: 'Chính xác! +20 XP (lần đầu hoàn thành).',
    learnWrong: 'Chưa đúng — xem giải thích bên dưới.',
    learnGoal: 'Mục tiêu',
    learnExample: 'Ví dụ thực tế',
    learnBack: 'Quay lại 15 lộ trình',
    n2kEmpty: 'Chưa có bài báo nào trong thị trường hiện tại. Hãy quay lại trang tin để nạp nguồn thật.',
    n2kSummary: 'Tóm tắt cốt lõi',
    n2kSaveNote: 'Lưu vào Sổ tay',
    n2kSaved: 'Đã lưu vào Sổ tay',
    noteTitlePlaceholder: 'Tiêu đề ghi chú...',
    noteBodyPlaceholder: 'Tóm tắt bằng lời của bạn (2–3 câu)...',
    noteSaveBtn: 'Lưu ghi chú',
    noteEmpty: 'Chưa có ghi chú nào trong sổ tay của tài khoản này.',
    exploreTitle: 'VISTA Explore — Atlas Địa Lý, Di Sản & Khoa Học',
    exploreSubtitle: 'Tái sử dụng Smart News Map hiện hữu kết hợp hồ sơ khám phá ASEAN, không gian, tự nhiên và bảo tàng.',
    exploreOpenMap: 'Mở Smart News Map',
    mediaTitle: 'VISTA Media — Audio, Podcast & Reels',
    mediaSubtitle: 'Kết nối trực tiếp các module Media hiện hữu của VISTA24 — không nhân bản code, không luồng phát giả.',
    mediaPartialNote: 'Lưu ý minh bạch: nội dung âm thanh/podcast hiện ưu tiên Tiếng Việt; TH/ID ở trạng thái partial.',
    toolsTitle: 'VISTA Tools — Tiện Ích Hằng Ngày',
    toolsSubtitle: 'Chạy trực tiếp trên trình duyệt (trừ Dịch/Từ điển gọi API sẵn có). Dữ liệu tách biệt theo tài khoản.',
    xpTitle: 'VISTA XP · Phi tiền tệ',
    xpNonMonetary: 'Lưu cục bộ riêng theo từng tài khoản/khách, không quy đổi tiền mặt hay đặt cược.',
    xpLessons: 'Bài học hoàn thành',
    xpPlays: 'Lượt chơi trí tuệ',
    xpDistinct: 'Trò đã khám phá',
    xpToday: 'Thử thách hôm nay',
    xpBadges: 'Huy hiệu',
    xpOneIdTitle: 'VISTA One ID (Sẵn sàng — Read-only)',
    xpOneIdNote: 'Giữ nguyên Firebase Auth & RBAC hiện hữu; chưa tự động đồng bộ đám mây giữa các thiết bị.',
    marketScopeNote: 'Dữ liệu học tập và tin thử thách được cô lập theo đúng thị trường Việt Nam.',
    ttsUnavailableNote: 'Giọng đọc hỗ trợ tốt nhất cho Tiếng Việt / Tiếng Anh trên trình duyệt tương thích.',
  },
  en: {
    backToNews: 'Back to news',
    tagline: 'Read to understand · Learn to know · Play to explore',
    levelPrefix: 'Lv',
    tabs: { play: 'Play (18)', learn: 'Learn (15)', explore: 'Explore', media: 'Media', tools: 'Tools', xp: 'VISTA XP' },
    playTitle: 'VISTA Play — 18 Brain Games',
    playSubtitle: '100% browser-local gameplay with per-account records. Zero gambling, zero cash rewards.',
    playAll: 'All (18)',
    playBtn: 'Play',
    backToGames: 'All 18 games',
    cats: { quiz: 'Quiz', word: 'Word', logic: 'Logic', board: 'Board', visual: 'Visual' },
    learnTitle: 'VISTA Learn — 15 Micro-Tracks',
    learnSubtitlePrefix: 'Completed',
    learnTracksBtn: '15 Tracks',
    learnN2kBtn: 'News-to-Knowledge',
    learnNotebookBtn: 'Notebook',
    learnFlashcardsBtn: 'Flashcards (Audio + Translate)',
    learnDone: 'Done',
    learnSource: 'Reference source',
    learnOpenSource: 'Open source',
    learnCorrect: 'Correct! +20 XP (first completion).',
    learnWrong: 'Not quite — see explanation below.',
    learnGoal: 'Goal',
    learnExample: 'Example',
    learnBack: 'Back to 15 tracks',
    n2kEmpty: 'No articles loaded for this market yet. Return to the news feed to load verified sources.',
    n2kSummary: 'Key summary',
    n2kSaveNote: 'Save to Notebook',
    n2kSaved: 'Saved to Notebook',
    noteTitlePlaceholder: 'Note title...',
    noteBodyPlaceholder: 'Summarize in your own words (2–3 sentences)...',
    noteSaveBtn: 'Save note',
    noteEmpty: 'No notes in this account notebook yet.',
    exploreTitle: 'VISTA Explore — Geography, Heritage & Science Atlas',
    exploreSubtitle: 'Reuses the Smart News Map alongside verified ASEAN, space, nature, and museum profiles.',
    exploreOpenMap: 'Open Smart News Map',
    mediaTitle: 'VISTA Media — Audio, Podcast & Reels',
    mediaSubtitle: 'Connects existing VISTA24 media modules without duplicating code or fake streams.',
    mediaPartialNote: 'Transparency: audio/podcast voices are currently strongest for VN/EN; TH/ID media remains partial.',
    toolsTitle: 'VISTA Tools — Daily Utilities',
    toolsSubtitle: 'Client-side utilities (Translate/Dictionary call existing APIs). Data isolated per account.',
    xpTitle: 'VISTA XP · Non-monetary',
    xpNonMonetary: 'Stored locally per guest or account. Not redeemable for money or wagering.',
    xpLessons: 'Lessons completed',
    xpPlays: 'Game plays',
    xpDistinct: 'Games explored',
    xpToday: 'Today’s challenges',
    xpBadges: 'Badges',
    xpOneIdTitle: 'VISTA One ID (Readiness — Read-only)',
    xpOneIdNote: 'Preserves existing Firebase Auth & RBAC; cloud cross-device sync is not claimed yet.',
    marketScopeNote: 'Learning and news-challenge data are strictly scoped to the active market.',
    ttsUnavailableNote: 'Browser speech synthesis availability varies by language and OS.',
  },
  th: {
    backToNews: 'กลับหน้าข่าว',
    tagline: 'อ่านเพื่อเข้าใจ · เรียนรู้เพื่อรู้จริง · เล่นเพื่อค้นพบ',
    levelPrefix: 'ระดับ',
    tabs: { play: 'เกม (18)', learn: 'เรียนรู้ (15)', explore: 'สำรวจ', media: 'มีเดีย', tools: 'เครื่องมือ', xp: 'VISTA XP' },
    playTitle: 'VISTA Play — 18 เกมฝึกสมอง',
    playSubtitle: 'เล่นบนอุปกรณ์ของคุณ 100% แยกสถิติตามบัญชี ไม่มีการพนันหรือรางวัลเงินสด',
    playAll: 'ทั้งหมด (18)',
    playBtn: 'เล่น',
    backToGames: 'รายการเกมทั้งหมด 18 เกม',
    cats: { quiz: 'ควิซ', word: 'คำศัพท์', logic: 'ตรรกะ', board: 'หมากกระดาน', visual: 'สังเกต' },
    learnTitle: 'VISTA Learn — 15 บทเรียนสั้น',
    learnSubtitlePrefix: 'เรียนจบแล้ว',
    learnTracksBtn: '15 บทเรียน',
    learnN2kBtn: 'News-to-Knowledge',
    learnNotebookBtn: 'สมุดโน้ต',
    learnFlashcardsBtn: 'บัตรคำ (เสียง + แปล)',
    learnDone: 'เรียนแล้ว',
    learnSource: 'แหล่งอ้างอิง',
    learnOpenSource: 'เปิดแหล่งอ้างอิง',
    learnCorrect: 'ถูกต้อง! +20 XP (ครั้งแรกที่เรียนจบ)',
    learnWrong: 'ยังไม่ถูกต้อง — ดูคำอธิบายด้านล่าง',
    learnGoal: 'เป้าหมาย',
    learnExample: 'ตัวอย่าง',
    learnBack: 'กลับไปหน้า 15 บทเรียน',
    n2kEmpty: 'ยังไม่มีข่าวประเทศไทยที่โหลดสำหรับโมดูลนี้ โปรดกลับไปหน้าข่าวประเทศไทย',
    n2kSummary: 'สรุปสาระสำคัญ',
    n2kSaveNote: 'บันทึกลงสมุดโน้ต',
    n2kSaved: 'บันทึกแล้ว',
    noteTitlePlaceholder: 'หัวข้อบันทึก...',
    noteBodyPlaceholder: 'สรุปด้วยคำพูดของคุณเอง...',
    noteSaveBtn: 'บันทึกโน้ต',
    noteEmpty: 'ยังไม่มีบันทึกในสมุดโน้ตของบัญชีนี้',
    exploreTitle: 'VISTA Explore — แผนที่ภูมิศาสตร์ มรดก และวิทยาศาสตร์',
    exploreSubtitle: 'เชื่อมต่อ Smart News Map เดิมพร้อมข้อมูลอาเซียน อวกาศ และธรรมชาติ',
    exploreOpenMap: 'เปิด Smart News Map',
    mediaTitle: 'VISTA Media — เสียง พอดแคสต์ และ Reels',
    mediaSubtitle: 'เชื่อมต่อโมดูลมีเดียของ VISTA24 โดยไม่สร้างสตรีมปลอม',
    mediaPartialNote: 'หมายเหตุ: ระบบเสียงภาษาไทยและพอดแคสต์ยังอยู่ในสถานะ partial — ไม่ดึงข่าวเวียดนามมาแทน',
    toolsTitle: 'VISTA Tools — เครื่องมือประจำวัน',
    toolsSubtitle: 'ทำงานบนเบราว์เซอร์โดยตรง แยกข้อมูลตามบัญชีผู้ใช้',
    xpTitle: 'VISTA XP · ไม่ใช่เงินสด',
    xpNonMonetary: 'เก็บเฉพาะบนอุปกรณ์และแยกตามบัญชี ไม่สามารถแลกเป็นเงินสดได้',
    xpLessons: 'บทเรียนที่จบ',
    xpPlays: 'จำนวนครั้งที่เล่น',
    xpDistinct: 'เกมที่ลองเล่น',
    xpToday: 'ภารกิจวันนี้',
    xpBadges: 'เหรียญรางวัล',
    xpOneIdTitle: 'VISTA One ID (พร้อมเชื่อมต่อ — อ่านอย่างเดียว)',
    xpOneIdNote: 'คงระบบ Firebase Auth & RBAC เดิมไว้ ยังไม่มีการซิงก์คลาวด์ข้ามอุปกรณ์',
    marketScopeNote: 'ข้อมูลข่าวและแบบฝึกหัดถูกแยกเฉพาะประเทศไทย (TH) ไม่มีข่าวเวียดนามปะปน',
    ttsUnavailableNote: 'เสียงอ่านภาษาไทยขึ้นอยู่กับเสียงที่เบราว์เซอร์และอุปกรณ์รองรับ',
  },
  id: {
    backToNews: 'Kembali ke berita',
    tagline: 'Baca untuk paham · Belajar untuk tahu · Main untuk menjelajah',
    levelPrefix: 'Lv',
    tabs: { play: 'Game (18)', learn: 'Belajar (15)', explore: 'Jelajah', media: 'Media', tools: 'Alat', xp: 'VISTA XP' },
    playTitle: 'VISTA Play — 18 Game Asah Otak',
    playSubtitle: 'Berjalan 100% di perangkat dengan progres terpisah per akun. Tanpa judi atau hadiah uang tunai.',
    playAll: 'Semua (18)',
    playBtn: 'Main',
    backToGames: 'Daftar 18 game',
    cats: { quiz: 'Kuis', word: 'Kata', logic: 'Logika', board: 'Papan', visual: 'Visual' },
    learnTitle: 'VISTA Learn — 15 Jalur Singkat',
    learnSubtitlePrefix: 'Selesai',
    learnTracksBtn: '15 Jalur',
    learnN2kBtn: 'News-to-Knowledge',
    learnNotebookBtn: 'Buku Catatan',
    learnFlashcardsBtn: 'Kartu Kosakata (Audio)',
    learnDone: 'Selesai',
    learnSource: 'Sumber referensi',
    learnOpenSource: 'Buka sumber',
    learnCorrect: 'Benar! +20 XP (penyelesaian pertama).',
    learnWrong: 'Belum tepat — lihat penjelasan di bawah.',
    learnGoal: 'Tujuan',
    learnExample: 'Contoh',
    learnBack: 'Kembali ke 15 jalur',
    n2kEmpty: 'Belum ada berita Indonesia yang dimuat untuk fitur ini. Kembali ke beranda berita Indonesia.',
    n2kSummary: 'Ringkasan inti',
    n2kSaveNote: 'Simpan ke Catatan',
    n2kSaved: 'Tersimpan',
    noteTitlePlaceholder: 'Judul catatan...',
    noteBodyPlaceholder: 'Ringkas dengan bahasa Anda sendiri...',
    noteSaveBtn: 'Simpan catatan',
    noteEmpty: 'Belum ada catatan pada akun ini.',
    exploreTitle: 'VISTA Explore — Atlas Geografi, Warisan & Sains',
    exploreSubtitle: 'Menggunakan Smart News Map yang ada bersama profil ASEAN, antariksa, alam, dan museum.',
    exploreOpenMap: 'Buka Smart News Map',
    mediaTitle: 'VISTA Media — Audio, Podcast & Reels',
    mediaSubtitle: 'Terhubung langsung ke modul media VISTA24 tanpa aliran palsu.',
    mediaPartialNote: 'Transparansi: audio/podcast Bahasa Indonesia masih berstatus partial — tanpa mencampur berita Vietnam.',
    toolsTitle: 'VISTA Tools — Utilitas Harian',
    toolsSubtitle: 'Berjalan di peramban dengan data terpisah per akun.',
    xpTitle: 'VISTA XP · Non-moneter',
    xpNonMonetary: 'Disimpan secara lokal per tamu atau akun. Tidak dapat ditukar uang tunai.',
    xpLessons: 'Pelajaran selesai',
    xpPlays: 'Total bermain',
    xpDistinct: 'Game dijelajahi',
    xpToday: 'Tantangan hari ini',
    xpBadges: 'Lencana',
    xpOneIdTitle: 'VISTA One ID (Siap — Hanya baca)',
    xpOneIdNote: 'Mempertahankan Firebase Auth & RBAC yang ada; sinkronisasi cloud lintas perangkat belum diaktifkan.',
    marketScopeNote: 'Data berita dan kuis diisolasi khusus pasar Indonesia (ID), tanpa campuran berita Vietnam.',
    ttsUnavailableNote: 'Ketersediaan suara Bahasa Indonesia bergantung pada dukungan TTS perangkat Anda.',
  },
};

export interface NativeGameLocalization {
  title: string;
  desc: string;
}

export const NATIVE_GAME_META_TH: Partial<Record<GameId, NativeGameLocalization>> = {
  daily_quiz: { title: 'ควิซประจำวัน', desc: 'คำถามความรู้รอบตัวพร้อมคำอธิบาย' },
  news_challenge: { title: 'ท้าทายข่าวจริง', desc: 'แบบทดสอบจากพาดหัวข่าวประเทศไทยที่โหลดจริง' },
  word_master: { title: 'Word Master', desc: 'ทายคำศัพท์ข่าวภาษาอังกฤษ 5 ตัวอักษรใน 6 ครั้ง' },
  crossword: { title: 'อักษรไขว้มินิ', desc: 'เกมอักษรไขว้ด้านข่าว ภูมิศาสตร์ และเทคโนโลยี' },
  sudoku: { title: 'ซูโดกุ 9×9', desc: 'ตรวจสอบเลขซ้ำแถว/คอลัมน์/กล่องทันที' },
  logic_master: { title: 'ตรรกะตัวเลข', desc: 'จับรูปแบบลำดับตัวเลขและการให้เหตุผล' },
  memory: { title: 'เกมจับคู่ความจำ', desc: 'จับคู่ธงและสัญลักษณ์ภูมิภาคอาเซียน' },
  geo_master: { title: 'เซียนภูมิศาสตร์', desc: 'เมืองหลวงและจังหวัดสำคัญในอาเซียนและโลก' },
  flag_master: { title: 'ทายธงชาติ', desc: 'รู้จักธงชาติ 12 ประเทศด้วยภาพ SVG คมชัด' },
  history_timeline: { title: 'ไทม์ไลน์ประวัติศาสตร์', desc: 'เรียงลำดับเหตุการณ์สำคัญตามเวลา' },
  math_rush: { title: 'คิดเลขเร็ว 60 วิ', desc: 'ฝึกคิดเลขในใจจับเวลา 60 วินาที' },
  spot_diff: { title: 'จับผิดสัญลักษณ์', desc: 'หาสัญลักษณ์ที่แตกต่างในตารางให้เร็วที่สุด' },
  chess: { title: 'หมากรุกสากล', desc: 'กระดาน 8×8 เล่นกับ AI หรือ 2 คน' },
  chinese_chess: { title: 'หมากรุกจีน', desc: 'กระดานมาตรฐาน 9×10 เล่นได้ทันที' },
  gomoku: { title: 'โกโมกุ (เรียง 5)', desc: 'กระดาน 13×13 ต่อหมาก 5 ตัวเรียงกัน' },
  puzzle_15: { title: 'ตัวต่อเลื่อน 15 ช่อง', desc: 'เรียงเลข 1→15 แบบมีคำตอบแน่นอน' },
  game_2048: { title: '2048', desc: 'รวมตัวเลขบนตาราง 4×4 รองรับมือถือ' },
  daily_mystery: { title: 'ปริศนาประจำวัน', desc: 'ไขคำใบ้ทีละข้อเพื่อทายคำตอบที่ถูกต้อง' },
};

export const NATIVE_GAME_META_ID: Partial<Record<GameId, NativeGameLocalization>> = {
  daily_quiz: { title: 'Kuis Harian', desc: 'Pertanyaan wawasan harian lengkap dengan penjelasan.' },
  news_challenge: { title: 'Tantangan Berita', desc: 'Kuis langsung dari berita Indonesia terverifikasi.' },
  word_master: { title: 'Word Master', desc: 'Tebak kata berita Inggris 5 huruf dalam 6 percobaan.' },
  crossword: { title: 'Teka-teki Silang Mini', desc: 'TTS bertema jurnalisme, geografi, dan teknologi.' },
  sudoku: { title: 'Sudoku 9×9', desc: 'Validasi duplikat baris, kolom, dan kotak seketika.' },
  logic_master: { title: 'Master Logika', desc: 'Pola deret angka dan penalaran cepat.' },
  memory: { title: 'Tantangan Memori', desc: 'Cocokkan pasangan bendera dan ikon ASEAN.' },
  geo_master: { title: 'Master Geografi', desc: 'Ibu kota dan provinsi di ASEAN serta dunia.' },
  flag_master: { title: 'Master Bendera', desc: 'Kenali 12 bendera negara dengan SVG tajam.' },
  history_timeline: { title: 'Linimasa Sejarah', desc: 'Urutkan peristiwa bersejarah secara kronologis.' },
  math_rush: { title: 'Hitung Cepat 60 Detik', desc: 'Latihan berhitung cepat dalam 60 detik.' },
  spot_diff: { title: 'Cari Perbedaan', desc: 'Temukan simbol berbeda di dalam grid.' },
  chess: { title: 'Catur', desc: 'Papan 8×8 lawan AI lokal atau 2 pemain.' },
  chinese_chess: { title: 'Catur Xiangqi', desc: 'Papan tradisional 9×10 siap dimainkan.' },
  gomoku: { title: 'Gomoku (5 Beruntun)', desc: 'Papan 13×13 hubungkan 5 bidak berurutan.' },
  puzzle_15: { title: 'Puzzle 15 Kotak', desc: 'Susun angka 1→15 yang pasti dapat diselesaikan.' },
  game_2048: { title: '2048', desc: 'Gabungkan angka di papan 4×4 ramah ponsel.' },
  daily_mystery: { title: 'Misteri Harian', desc: 'Pecahkan petunjuk satu per satu setiap hari.' },
};

export interface NativeLessonCard {
  id: string;
  trackLabel: string;
  title: string;
  goal: string;
  body: string;
  example: string;
  question: string;
  options: string[];
  correctIdx: number;
  explanation: string;
  sourceLabel: string;
  sourceUrl: string;
  durationMin: number;
}

export const NATIVE_TH_LESSONS: Record<string, Partial<NativeLessonCard>> = {
  'daily-1': {
    title: 'เงินเฟ้อพื้นฐาน (Core CPI) ต่างจากเงินเฟ้อทั่วไปอย่างไร?',
    goal: 'อ่านข่าวเศรษฐกิจและดอกเบี้ยของธนาคารแห่งประเทศไทยได้เข้าใจขึ้น',
    body: 'Core CPI ตัดหมวดอาหารสดและพลังงานซึ่งผันผวนตามฤดูกาลและราคาน้ำมันโลกออก ช่วยให้เห็นแนวโน้มราคาสินค้าและบริการระยะยาวได้ชัดเจนขึ้น',
    example: 'แม้น้ำมันปรับขึ้นระยะสั้น แต่หาก Core CPI ทรงตัว แรงกดดันเงินเฟ้อในวงกว้างอาจยังอยู่ในกรอบ',
    question: 'Core CPI ตัดกลุ่มสินค้าใดออกจากการคำนวณ?',
    options: ['อาหารสดและพลังงาน', 'การศึกษาและสาธารณสุข', 'ที่อยู่อาศัยและคมนาคม', 'โทรคมนาคม'],
    correctIdx: 0,
    explanation: 'อาหารสดและพลังงานผันผวนสูง จึงถูกแยกออกเพื่อติดตามแนวโน้มเงินเฟ้อพื้นฐาน',
  },
  'lang-1': {
    title: '3 กริยาข่าวเศรษฐกิจอังกฤษที่พบบ่อย: surge, curb, bolster',
    goal: 'เข้าใจพาดหัวข่าวเศรษฐกิจและเทคโนโลยีต่างประเทศได้อย่างรวดเร็ว',
    body: 'สื่อภาษาอังกฤษนิยมใช้คำกริยาสั้นกระชับ: "surge" (พุ่งสูงขึ้น), "curb" (ควบคุม/ชะลอ) และ "bolster" (เสริมความแข็งแกร่ง/สนับสนุน)',
    example: '"Central banks act to curb inflation" = ธนาคารกลางดำเนินการเพื่อควบคุมเงินเฟ้อ',
    question: 'คำว่า "bolster" ในพาดหัวข่าวมีความหมายใกล้เคียงกับข้อใด?',
    options: ['ลดลงอย่างรวดเร็ว', 'เสริมความแข็งแกร่ง / สนับสนุน', 'เลื่อนออกไป', 'คัดค้าน'],
    correctIdx: 1,
    explanation: '"Bolster" หมายถึงการช่วยเสริมพลัง ความเชื่อมั่น หรือสนับสนุนการเติบโต',
  },
  'news-1': {
    title: 'อ่านกราฟและตัวเลขในข่าวอย่างไรไม่ให้ถูกทำให้เข้าใจผิด',
    goal: 'ตรวจสอบแกนตั้ง ช่วงเวลา และหน่วยวัดก่อนแชร์ข่าวสถิติ',
    body: 'กราฟที่ตัดจุดเริ่มต้น 0 บนแกนตั้งหรือเลือกช่วงเวลาสั้นเกินไปอาจทำให้การเพิ่มเล็กน้อยดูพุ่งแรงเกินจริง ควรดูทั้งตัวเลขจริงและเปอร์เซ็นต์',
    example: 'การเพิ่มจาก 1 เป็น 2 คือ "เพิ่มขึ้น 100%" แต่ในความจริงเพิ่มขึ้นเพียง 1 หน่วย',
    question: 'สิ่งแรกที่ควรตรวจเมื่อเห็นกราฟในข่าวสถิติคืออะไร?',
    options: ['สีสันของกราฟ', 'แกนตัวเลข หน่วย และช่วงเวลา', 'จำนวนยอดไลก์', 'ความยาวพาดหัว'],
    correctIdx: 1,
    explanation: 'การตรวจแกน หน่วย และช่วงเวลาช่วยป้องกันความเข้าใจคลาดเคลื่อนจากสัดส่วน',
  },
  'sci-1': {
    title: 'ปรากฏการณ์เอลนีโญส่งผลต่อเอเชียตะวันออกเฉียงใต้อย่างไร?',
    goal: 'เข้าใจความสัมพันธ์ระหว่างอุณหภูมิน้ำทะเลแปซิฟิกกับฤดูแล้ง',
    body: 'เอลนีโญเกิดขึ้นเมื่อผิวน้ำทะเลแถบศูนย์สูตรในแปซิฟิกกลาง–ตะวันออกอุ่นกว่าปกติ ส่งผลให้ลมค้าอ่อนกำลังและหลายพื้นที่ในอาเซียนฝนลดลงและร้อนขึ้น',
    example: 'ภาคเกษตรในไทยและภูมิภาคควรติดตามพยากรณ์อากาศและปริมาณน้ำกักเก็บอย่างใกล้ชิด',
    question: 'เอลนีโญมักทำให้สภาพอากาศในอาเซียนมีแนวโน้มอย่างไร?',
    options: ['ฝนตกหนักตลอดทั้งปี', 'อากาศร้อนขึ้นและปริมาณฝนลดลง', 'หนาวจัดทั่วทั้งภูมิภาค', 'ไม่มีผลกระทบ'],
    correctIdx: 1,
    explanation: 'เอลนีโญมักทำให้อุณหภูมิสูงขึ้นและฝนน้อยลงในหลายพื้นที่ของเอเชียตะวันออกเฉียงใต้',
  },
  'hist-1': {
    title: 'บทบาทของกรุงเทพมหานครในการก่อตั้งอาเซียน พ.ศ. 2510',
    goal: 'รู้ประวัติความร่วมมือภูมิภาคเอเชียตะวันออกเฉียงใต้',
    body: 'ปฏิญญากรุงเทพฯ ลงนามเมื่อวันที่ 8 สิงหาคม 2510 โดย 5 ประเทศผู้ก่อตั้ง ได้แก่ ไทย อินโดนีเซีย มาเลเซีย ฟิลิปปินส์ และสิงคโปร์',
    example: 'ไทยและอินโดนีเซียเป็นสมาชิกผู้ก่อตั้งอาเซียนตั้งแต่ปีแรก',
    question: 'อาเซียนก่อตั้งขึ้นในปี ค.ศ. ใด?',
    options: ['1955', '1967', '1975', '1995'],
    correctIdx: 1,
    explanation: 'ปฏิญญากรุงเทพฯ ลงนามวันที่ 8 สิงหาคม 1967 (พ.ศ. 2510)',
  },
  'geo-1': {
    title: 'ภาคเหนือและแม่น้ำเจ้าพระยา: ภูมิศาสตร์เศรษฐกิจไทย',
    goal: 'เข้าใจเส้นทางน้ำสำคัญและศูนย์กลางภูมิภาคของประเทศไทย',
    body: 'แม่น้ำปิง วัง ยม และน่าน จากภาคเหนือไหลรวมกันที่นครสวรรค์กลายเป็นแม่น้ำเจ้าพระยา หล่อเลี้ยงพื้นที่เกษตรกรรมและกรุงเทพมหานคร',
    example: 'การบริหารจัดการน้ำในลุ่มน้ำเจ้าพระยาเชื่อมโยงโดยตรงกับภาคเกษตรและเมืองหลวง',
    question: 'แม่น้ำเจ้าพระยาเกิดจากการรวมตัวของแม่น้ำสายหลักที่จังหวัดใด?',
    options: ['เชียงใหม่', 'นครสวรรค์', 'ขอนแก่น', 'สุราษฎร์ธานี'],
    correctIdx: 1,
    explanation: 'แม่น้ำปิง วัง ยม และน่าน ไหลมาบรรจบกันที่ปากน้ำโพ จังหวัดนครสวรรค์',
  },
  'biz-1': {
    title: 'อัตรากำไรขั้นต้นต่างจากอัตรากำไรสุทธิอย่างไร?',
    goal: 'อ่านงบการเงินบริษัทจดทะเบียนเบื้องต้นได้อย่างเข้าใจ',
    body: 'อัตรากำไรขั้นต้น = (รายได้ − ต้นทุนขาย) / รายได้ ส่วนอัตรากำไรสุทธิ = กำไรหลังภาษี / รายได้ สะท้อนเงินที่เหลือจริงหลังหักค่าใช้จ่ายและดอกเบี้ยทั้งหมด',
    example: 'บริษัทที่กำไรขั้นต้น 40% แต่กำไรสุทธิเพียง 2% ควรทบทวนต้นทุนขาย ดอกเบี้ย หรือค่าการตลาด',
    question: 'ตัวชี้วัดใดสะท้อนกำไรที่เหลือจริงหลังหักค่าใช้จ่ายและภาษีทั้งหมด?',
    options: ['รายได้รวม', 'อัตรากำไรขั้นต้น', 'อัตรากำไรสุทธิ', 'ต้นทุนขาย'],
    correctIdx: 2,
    explanation: 'อัตรากำไรสุทธิคำนวณจากกำไรหลังหักต้นทุน ค่าใช้จ่าย ดอกเบี้ย และภาษีทั้งหมด',
  },
  'fin-1': {
    title: 'กฎการออม 50/30/20 สำหรับจัดการการเงินส่วนบุคคล',
    goal: 'สร้างเงินสำรองฉุกเฉินอย่างยั่งยืนแทนการเสี่ยงเกินตัว',
    body: 'แบ่งรายได้สุทธิเป็น 50% สำหรับค่าใช้จ่ายจำเป็น 30% สำหรับความต้องการส่วนตัว และ 20% สำหรับเงินออม เงินฉุกเฉิน หรือปลดหนี้',
    example: 'เงินสำรองฉุกเฉินควรครอบคลุมค่าใช้จ่ายจำเป็น 3–6 เดือนในบัญชีที่สภาพคล่องสูง',
    question: 'ตามกฎ 50/30/20 ควรจัดสรรสัดส่วนเท่าไรสำหรับการออมและสำรองฉุกเฉิน?',
    options: ['5%', '10%', '20%', '50%'],
    correctIdx: 2,
    explanation: '20% เป็นสัดส่วนแนะนำที่สมดุลสำหรับสร้างความมั่นคงระยะยาว',
  },
  'ai-1': {
    title: 'อาการหลอนของ AI (Hallucination) และเหตุใดจึงต้องตรวจแหล่งอ้างอิง',
    goal: 'ใช้ AI อย่างปลอดภัยโดยไม่เชื่อข้อมูลที่ไม่มีหลักฐานยืนยัน',
    body: 'โมเดลภาษาคาดเดาคำถัดไปจากความน่าจะเป็น จึงอาจสร้างข้อความที่ดูน่าเชื่อถือแต่ตัวเลขหรือแหล่งข่าวคลาดเคลื่อน ที่ VISTA24 ทุกฉบับบรรณาธิการต้องผูกแหล่งจริงและตรวจโดยมนุษย์',
    example: 'คลิกเปิดลิงก์ต้นฉบับทุกครั้งเพื่อเทียบตัวเลข วันที่เผยแพร่ และบริบทคำพูด',
    question: 'วิธีที่ดีที่สุดในการลดความเสี่ยงจากข้อมูลผิดพลาดของ AI คืออะไร?',
    options: ['รีบแชร์ทันที', 'ตรวจแหล่งต้นฉบับและเทียบกับสื่อที่เชื่อถือได้', 'อ่านแค่พาดหัว', 'ปิดเบราว์เซอร์'],
    correctIdx: 1,
    explanation: 'การตรวจสอบแหล่งปฐมภูมิและเทียบหลายสื่อที่น่าเชื่อถือเป็นหัวใจของการเช็กข่าว',
  },
  'life-1': {
    title: 'เทคนิค Pomodoro 25–5 ช่วยโฟกัสงานโดยไม่หมดไฟ',
    goal: 'แบ่งช่วงทำงานและพักสมองอย่างเป็นระบบ',
    body: 'ทำงานจดจ่อเต็มที่ 25 นาทีโดยปิดแจ้งเตือน จากนั้นพักสายตา 5 นาที เมื่อครบ 4 รอบให้พักยาว 15–20 นาที',
    example: 'ระหว่างเรียนกับ VISTA Learn ลองตั้งเป้าจบ 2 บทสั้นต่อหนึ่งรอบเวลา',
    question: 'เวลาพักสั้นมาตรฐานระหว่างรอบ Pomodoro 25 นาทีคือกี่นาที?',
    options: ['1 นาที', '5 นาที', '30 นาที', '60 นาที'],
    correctIdx: 1,
    explanation: 'พัก 5 นาทีช่วยให้สมองและสายตาฟื้นตัวโดยไม่เสียจังหวะสมาธิ',
  },
  'media-1': {
    title: '5 ขั้นตอนตรวจสอบข่าวด่วนก่อนกดแชร์',
    goal: 'หลีกเลี่ยงการส่งต่อข่าวปลอม ภาพตัดต่อ หรือข่าวเก่า',
    body: 'ตรวจ: (1) ใครเป็นผู้รายงาน (2) วันที่เผยแพร่ต้นฉบับ (3) มีสื่อหลักรายอื่นยืนยันไหม (4) ภาพตรงบริบทหรือไม่ (5) พาดหัวเร้าอารมณ์เกินจริงหรือเปล่า',
    example: 'ภาพน้ำท่วมจากหลายปีก่อนมักถูกนำกลับมาแชร์ซ้ำในฤดูฝนใหม่',
    question: 'สัญญาณใดที่เตือนว่าข่าวนี้อาจทำให้เข้าใจผิด?',
    options: ['ระบุวันที่และผู้สื่อข่าวชัดเจน', 'อ้างอิงสื่อหลัก 2 แห่ง', 'พาดหัวเร้าอารมณ์และไร้แหล่งอ้างอิง', 'มีลิงก์ต้นฉบับ'],
    correctIdx: 2,
    explanation: 'ข่าวที่ไร้แหล่งอ้างอิงชัดเจนร่วมกับภาษาที่เร้าอารมณ์ควรตรวจสอบก่อนเชื่อ',
  },
  'flashcards-track': {
    title: 'จำคำศัพท์ข่าวได้นานขึ้นด้วยบัตรคำพร้อมเสียงและระบบทบทวน',
    goal: 'ฝึกฟังและทบทวนคำศัพท์ภาษาอังกฤษจากข่าวอย่างต่อเนื่อง',
    body: 'ใช้โหมด Flashcards เพื่อฟังเสียงปกติหรือช้า 0.65× อ่านประโยคตัวอย่าง และฝึกนึกความหมายก่อนดูเฉลย',
    example: 'ทบทวนวันละ 5 คำใช้เวลาไม่ถึง 3 นาที แต่ช่วยให้อ่านข่าวต่างประเทศคล่องขึ้นมาก',
    question: 'วิธีใดช่วยให้จำคำศัพท์ได้ยั่งยืนกว่าการอ่านผ่านตาเฉย ๆ?',
    options: ['อ่านครั้งเดียวผ่าน ๆ', 'ทบทวนเว้นระยะและดึงความจำ (Active Recall)', 'คัดลอกอย่างเดียว', 'จำโดยไม่ดูความหมาย'],
    correctIdx: 1,
    explanation: 'Active Recall และการทบทวนเว้นระยะกระตุ้นความจำระยะยาวได้ดีกว่า',
  },
  'tutor-track': {
    title: 'ตั้งคำถามให้ชัดกับ AI Tutor เพื่อเรียนรู้ได้ลึกขึ้น',
    goal: 'เขียนคำสั่งเรียนสั้นกระชับ พร้อมระบุบริบทและตัวอย่างที่ต้องการ',
    body: 'แทนที่จะถามกว้าง ๆ ให้ระบุระดับความเข้าใจและบริบท เช่น "สรุป Core CPI เป็น 3 ข้อพร้อมตัวอย่างค่าครองชีพในไทย"',
    example: 'ใช้เครื่องมือแปลภาษาและพจนานุกรมใน VISTA Tools ประกอบการอ่านข่าวได้ทันที',
    question: 'อะไรช่วยให้ AI Tutor ตอบได้ตรงจุดที่สุด?',
    options: ['พิมพ์แค่คำเดียว', 'ระบุเป้าหมาย ความยาว และขอตัวอย่างชัดเจน', 'พิมพ์ตัวพิมพ์ใหญ่ทั้งหมด', 'ถามคำถามเดิม 10 ครั้ง'],
    correctIdx: 1,
    explanation: 'ยิ่งบริบทและเป้าหมายชัดเจน คำตอบยิ่งกระชับและนำไปใช้ได้จริง',
  },
  'roadmap-track': {
    title: 'แผนเรียนรู้ 4 สัปดาห์: จากการอ่านข่าวเร็วสู่ความเข้าใจเศรษฐกิจและเทคโนโลยี',
    goal: 'วางตารางเรียนสบาย ๆ วันละ 10 นาที',
    body: 'สัปดาห์ 1: ตรวจข่าว (Media Literacy) สัปดาห์ 2: เศรษฐกิจและการเงินส่วนตัว สัปดาห์ 3: ภูมิศาสตร์และประวัติศาสตร์อาเซียน สัปดาห์ 4: AI และการใช้ News-to-Knowledge',
    example: 'จบวันละ 1 บทเรียนและ 1 ควิซเพื่อสะสม XP โดยไม่กดดัน',
    question: 'คะแนน VISTA XP มีไว้เพื่ออะไร?',
    options: ['แลกเงินสด', 'ใช้เดิมพัน', 'ติดตามความก้าวหน้าการเรียนรู้ส่วนตัว', 'ซื้อขายระหว่างผู้ใช้'],
    correctIdx: 2,
    explanation: 'VISTA XP เป็นคะแนนเรียนรู้เท่านั้น ไม่สามารถแลกเปลี่ยนเป็นเงินสดได้',
  },
  'notebook-track': {
    title: 'การจดโน้ตแบบย่อสไตล์ Zettelkasten สำหรับนักอ่านข่าว',
    goal: 'สรุปใจความสำคัญด้วยภาษาตัวเองเพื่อเปลี่ยนข่าวเป็นความรู้ระยะยาว',
    body: 'แต่ละโน้ตมีแค่ 3 ส่วน: (1) ประเด็นสำคัญ (2) ทำไมเรื่องนี้สำคัญต่อเรา (3) เชื่อมโยงกับหัวข้อที่เคยบันทึกไว้',
    example: 'บันทึกโน้ตลงในสมุดโน้ตส่วนตัวด้านล่างได้ทันที ข้อมูลแยกตามบัญชีบนอุปกรณ์ของคุณ',
    question: 'วิธีจดโน้ตแบบใดช่วยให้จำได้ดีกว่าการคัดลอกทั้งบทความ?',
    options: ['คัดลอกทั้งหมด', 'สรุป 2–3 ประโยคด้วยคำพูดของตัวเอง', 'แคปหน้าจอแล้วไม่อ่านซ้ำ', 'จดแต่พาดหัว'],
    correctIdx: 1,
    explanation: 'การเรียบเรียงใหม่ด้วยภาษาตัวเองทำให้สมองประมวลผลและเข้าใจลึกซึ้งขึ้น',
  },
};

export const NATIVE_ID_LESSONS: Record<string, Partial<NativeLessonCard>> = {
  'daily-1': {
    title: 'Mengapa Bank Indonesia memantau Inflasi Inti (Core CPI)?',
    goal: 'Membedakan inflasi umum dan inflasi inti dalam berita ekonomi.',
    body: 'Inflasi inti mengeluarkan komponen pangan bergejolak dan energi yang sensitif terhadap cuaca serta harga minyak dunia, sehingga mencerminkan tren harga yang lebih stabil.',
    example: 'Saat harga BBM naik sementara tetapi inflasi inti stabil, tekanan harga jangka menengah masih terkendali.',
    question: 'Dua komponen utama yang biasanya dikeluarkan dari inflasi inti adalah?',
    options: ['Pangan segar & energi', 'Pendidikan & kesehatan', 'Perumahan & transportasi', 'Teknologi & komunikasi'],
    correctIdx: 0,
    explanation: 'Pangan segar dan energi berfluktuasi tajam sehingga dipisahkan dalam inflasi inti.',
  },
  'lang-1': {
    title: '3 Kata Kerja Berita Inggris yang Sering Muncul: surge, curb, bolster',
    goal: 'Memahami tajuk utama ekonomi dan teknologi internasional dengan cepat.',
    body: 'Media berbahasa Inggris sering memakai kata kerja singkat: "surge" (melonjak), "curb" (menekan/mengendalikan), dan "bolster" (memperkuat/mendukung).',
    example: '"Central banks act to curb inflation" = Bank sentral bertindak untuk menekan inflasi.',
    question: 'Apa arti kata "bolster" dalam tajuk berita?',
    options: ['Memangkas', 'Memperkuat / mendorong', 'Menunda', 'Menolak'],
    correctIdx: 1,
    explanation: '"Bolster" berarti memperkuat keyakinan, dukungan, atau pertumbuhan.',
  },
  'news-1': {
    title: 'Cara Membaca Grafik Berita Tanpa Terjebak Manipulasi Skala',
    goal: 'Selalu cek sumbu vertikal, rentang waktu, dan satuan sebelum berbagi.',
    body: 'Grafik yang memotong angka nol di sumbu vertikal atau memilih rentang waktu terlalu sempit dapat membesar-besarkan perubahan kecil. Selalu bandingkan angka absolut dan persentase.',
    example: 'Kenaikan dari 1 menjadi 2 memang "naik 100%", tetapi secara riil hanya bertambah 1 unit.',
    question: 'Hal pertama yang harus dicek saat membaca grafik statistik di berita?',
    options: ['Warna grafik', 'Sumbu koordinat, satuan & rentang waktu', 'Jumlah suka', 'Panjang judul'],
    correctIdx: 1,
    explanation: 'Memeriksa sumbu, satuan, dan periode mencegah salah tafsir skala perubahan.',
  },
  'sci-1': {
    title: 'Bagaimana Fenomena El Niño Memengaruhi Asia Tenggara?',
    goal: 'Memahami dampak suhu permukaan laut Pasifik terhadap cuaca regional.',
    body: 'El Niño terjadi ketika perairan ekuator Pasifik tengah–timur menghangat di atas rata-rata sehingga curah hujan berkurang dan musim kemarau cenderung lebih panjang di banyak wilayah ASEAN.',
    example: 'Sektor pertanian di Indonesia perlu memantau prakiraan BMKG dan cadangan air saat El Niño kuat.',
    question: 'Tren cuaca apa yang umumnya terjadi di Asia Tenggara saat El Niño?',
    options: ['Hujan lebat sepanjang tahun', 'Lebih panas & curah hujan turun', 'Salju di seluruh wilayah', 'Tidak ada pengaruh'],
    correctIdx: 1,
    explanation: 'El Niño umumnya membawa suhu lebih hangat dan penurunan curah hujan di banyak wilayah Indonesia.',
  },
  'hist-1': {
    title: 'Indonesia sebagai Pendiri ASEAN (1967)',
    goal: 'Memahami tonggak berdirinya kerja sama kawasan Asia Tenggara.',
    body: 'ASEAN didirikan melalui Deklarasi Bangkok pada 8 Agustus 1967 oleh Indonesia, Thailand, Malaysia, Filipina, dan Singapura.',
    example: 'Sekretariat ASEAN berkedudukan di Jakarta Selatan, Indonesia.',
    question: 'Di kota manakah Sekretariat ASEAN berada?',
    options: ['Bangkok', 'Jakarta', 'Manila', 'Kuala Lumpur'],
    correctIdx: 1,
    explanation: 'Sekretariat ASEAN berkantor pusat di Jakarta, Indonesia.',
  },
  'geo-1': {
    title: 'Selat Malaka dan Posisi Strategis Kepulauan Indonesia',
    goal: 'Mengenali jalur pelayaran utama perdagangan dunia di Asia Tenggara.',
    body: 'Terletak di antara Pulau Sumatra (Indonesia) dan Semenanjung Malaysia, Selat Malaka menghubungkan Samudra Hindia dan Laut Tiongkok Selatan.',
    example: 'Keamanan dan kelancaran Selat Malaka sangat menentukan arus logistik energi Asia Timur.',
    question: 'Selat Malaka memisahkan Semenanjung Malaysia dengan pulau Indonesia mana?',
    options: ['Bali', 'Sumatra', 'Sulawesi', 'Flores'],
    correctIdx: 1,
    explanation: 'Pulau Sumatra berhadapan langsung dengan Semenanjung Malaysia di Selat Malaka.',
  },
  'biz-1': {
    title: 'Beda Margin Laba Kotor dan Margin Laba Bersih',
    goal: 'Membaca ringkasan laporan keuangan perusahaan terbuka.',
    body: 'Margin kotor = (Pendapatan − HPP) / Pendapatan, sedangkan margin bersih = Laba setelah pajak / Pendapatan yang mencerminkan sisa keuntungan nyata setelah seluruh biaya dan bunga.',
    example: 'Perusahaan dengan margin kotor 40% tetapi margin bersih 2% perlu memeriksa biaya pemasaran atau beban bunga.',
    question: 'Indikator mana yang menunjukkan keuntungan bersih setelah semua biaya dan pajak?',
    options: ['Pendapatan kotor', 'Margin laba kotor', 'Margin laba bersih', 'Harga pokok penjualan'],
    correctIdx: 2,
    explanation: 'Margin laba bersih dihitung dari laba bersih setelah pajak dan seluruh beban usaha.',
  },
  'fin-1': {
    title: 'Aturan 50/30/20 untuk Mengelola Keuangan Pribadi',
    goal: 'Membangun dana darurat sehat dibandingkan mengejar imbal hasil tinggi.',
    body: 'Alokasikan pendapatan bersih: 50% kebutuhan pokok, 30% keinginan pribadi, dan 20% tabungan, dana darurat, atau pelunasan utang.',
    example: 'Idealnya dana darurat setara 3–6 bulan pengeluaran wajib pada instrumen aman dan likuid.',
    question: 'Menurut aturan 50/30/20, porsi yang disarankan untuk tabungan & dana darurat adalah:',
    options: ['5%', '10%', '20%', '50%'],
    correctIdx: 2,
    explanation: 'Porsi 20% membantu membangun ketahanan keuangan jangka panjang.',
  },
  'ai-1': {
    title: 'Halusinasi AI dan Mengapa Sumber Terverifikasi Itu Wajib',
    goal: 'Memakai AI secara bijak tanpa percaya mentah-mentah tanpa bukti.',
    body: 'Model bahasa memprediksi kata berdasarkan probabilitas sehingga bisa menulis kalimat meyakinkan namun salah angka atau sumber. Di VISTA24, setiap ringkasan AI wajib merujuk sumber asli dan ditinjau manusia.',
    example: 'Selalu buka tautan sumber asli untuk mencocokkan angka, tanggal terbit, dan konteks pernyataan.',
    question: 'Cara terbaik mengurangi risiko halusinasi AI saat membaca informasi?',
    options: ['Langsung bagikan', 'Cek sumber asli & bandingkan beberapa media tepercaya', 'Baca judul saja', 'Tutup peramban'],
    correctIdx: 1,
    explanation: 'Verifikasi silang ke sumber primer dan media tepercaya adalah prinsip dasar cek fakta.',
  },
  'life-1': {
    title: 'Teknik Pomodoro 25–5 untuk Fokus Mendalam Tanpa Kelelahan',
    goal: 'Membagi blok kerja dengan jelas dan istirahat teratur.',
    body: 'Fokus bekerja 25 menit tanpa notifikasi, lalu istirahat singkat 5 menit dari layar. Setelah 4 siklus, ambil istirahat lebih panjang 15–20 menit.',
    example: 'Saat belajar di VISTA Learn, matikan tab media sosial dan selesaikan 2 pelajaran singkat per sesi.',
    question: 'Berapa lama istirahat singkat standar antar sesi Pomodoro 25 menit?',
    options: ['1 menit', '5 menit', '30 menit', '60 menit'],
    correctIdx: 1,
    explanation: 'Istirahat 5 menit menyegarkan fokus tanpa memutus momentum kerja.',
  },
  'media-1': {
    title: '5 Langkah Cek Berita Viral Sebelum Membagikan',
    goal: 'Mencegah penyebaran hoaks, foto lama, atau konteks yang dipotong.',
    body: 'Periksa: (1) Siapa sumber/redaksinya? (2) Kapan tanggal terbit aslinya? (3) Ada konfirmasi media arus utama kedua? (4) Apakah foto sesuai konteks? (5) Apakah judul terlalu provokatif?',
    example: 'Foto banjir dari beberapa tahun lalu sering dipasang ulang pada musim hujan baru.',
    question: 'Tanda mana yang memperingatkan bahwa berita berpotensi menyesatkan?',
    options: ['Mencantumkan tanggal & jurnalis', 'Mengutip 2 media tepercaya', 'Judul sensasional tanpa sumber valid', 'Menyertakan tautan asli'],
    correctIdx: 2,
    explanation: 'Berita tanpa sumber jelas dengan bahasa emosional wajib diverifikasi terlebih dahulu.',
  },
  'flashcards-track': {
    title: 'Ulang Terjadwal dengan Flashcards Berbasis Audio',
    goal: 'Mengingat kosakata berita lebih lama lewat pengucapan dan konteks.',
    body: 'Gunakan kartu kosakata untuk mendengar pelafalan kecepatan normal atau lambat 0.65× serta membaca contoh kalimat.',
    example: 'Latihan 5 kartu setiap pagi kurang dari 3 menit sangat membantu membaca berita internasional.',
    question: 'Teknik mana yang lebih efektif daripada membaca pasif berulang?',
    options: ['Membaca sekilas sekali', 'Pengulangan berjadwal & active recall', 'Menyalin saja', 'Menghafal tanpa arti'],
    correctIdx: 1,
    explanation: 'Active recall dan pengulangan berjadwal mengaktifkan memori jangka panjang.',
  },
  'tutor-track': {
    title: 'Cara Bertanya Jelas ke AI Tutor agar Belajar Lebih Efektif',
    goal: 'Tulis pertanyaan singkat dengan konteks, tujuan, dan permintaan contoh.',
    body: 'Daripada bertanya umum, sebutkan kebutuhan: "Jelaskan inflasi inti dalam 3 poin sederhana beserta contoh harga pangan di Indonesia."',
    example: 'Manfaatkan alat terjemahan dan kamus di VISTA Tools saat membaca berita lintas negara.',
    question: 'Faktor apa yang membuat jawaban AI Tutor paling relevan?',
    options: ['Satu kata kunci saja', 'Menyebut tujuan, panjang & contoh yang diminta', 'Huruf kapital semua', 'Mengulang pertanyaan 10 kali'],
    correctIdx: 1,
    explanation: 'Konteks dan tujuan yang jelas menghasilkan penjelasan lebih ringkas dan akurat.',
  },
  'roadmap-track': {
    title: 'Peta Jalan 4 Minggu: Dari Baca Cepat ke Paham Ekonomi & Teknologi',
    goal: 'Rencana belajar ringan 10 menit per hari.',
    body: 'Minggu 1: Literasi media. Minggu 2: Istilah ekonomi & keuangan pribadi. Minggu 3: Geografi & sejarah ASEAN. Minggu 4: Literasi AI & News-to-Knowledge.',
    example: 'Selesaikan 1 pelajaran + 1 kuis setiap hari untuk mengumpulkan VISTA XP tanpa tekanan.',
    question: 'Untuk apa poin VISTA XP digunakan?',
    options: ['Ditukar uang tunai', 'Taruhan hadiah', 'Melacak progres belajar & lencana pribadi', 'Transaksi antar pengguna'],
    correctIdx: 2,
    explanation: 'VISTA XP sepenuhnya non-moneter untuk mencatat perjalanan belajar Anda.',
  },
  'notebook-track': {
    title: 'Metode Catatan Ringkas ala Zettelkasten untuk Pembaca Berita',
    goal: 'Tulis ulang inti berita dengan kata sendiri agar jadi pengetahuan jangka panjang.',
    body: 'Cukup 3 bagian: (1) Fakta/ide utama, (2) Mengapa penting bagi Anda, (3) Tautan ke catatan topik terkait.',
    example: 'Simpan catatan pribadi di Buku Catatan (My Notebook) — tersimpan lokal per akun di perangkat Anda.',
    question: 'Cara mencatat mana yang membuat ingatan lebih kuat daripada menyalin penuh?',
    options: ['Salin-tempel seluruh artikel', 'Ringkas 2–3 kalimat dengan bahasa sendiri', 'Tangkapan layar tanpa dibaca lagi', 'Catat judul saja'],
    correctIdx: 1,
    explanation: 'Menyusun ulang dengan kata sendiri memaksa otak memproses dan memahami informasi.',
  },
};

export function difficultyLabel(
  diff: 'Dễ – Khó' | 'Trung bình' | 'Mọi cấp độ',
  locale: UiLocale,
): string {
  if (locale === 'vi') return diff;
  if (locale === 'th') {
    if (diff === 'Mọi cấp độ') return 'ทุกระดับ';
    if (diff === 'Trung bình') return 'ปานกลาง';
    return 'ง่าย – ยาก';
  }
  if (locale === 'id') {
    if (diff === 'Mọi cấp độ') return 'Semua level';
    if (diff === 'Trung bình') return 'Menengah';
    return 'Mudah – Sulit';
  }
  if (diff === 'Mọi cấp độ') return 'All levels';
  if (diff === 'Trung bình') return 'Medium';
  return 'Easy – Hard';
}

export const TOOL_LABELS: Record<UiLocale, Record<string, string>> = {
  vi: {
    calc: 'Máy tính',
    unit: 'Đơn vị',
    currency: 'Tiền tệ',
    clock: 'Giờ TG',
    timer: 'Bấm giờ',
    translate: 'Dịch',
    dict: 'Từ điển',
    qr: 'Mã QR',
    todo: 'To-Do',
    goals: 'Mục tiêu',
    expense: 'Chi tiêu',
    mindmap: 'Mind Map',
  },
  en: {
    calc: 'Calculator',
    unit: 'Units',
    currency: 'Currency',
    clock: 'World Clock',
    timer: 'Timer',
    translate: 'Translate',
    dict: 'Dictionary',
    qr: 'QR Share',
    todo: 'To-Do',
    goals: 'Goals',
    expense: 'Expenses',
    mindmap: 'Mind Map',
  },
  th: {
    calc: 'เครื่องคิดเลข',
    unit: 'แปลงหน่วย',
    currency: 'สกุลเงิน',
    clock: 'เวลาโลก',
    timer: 'จับเวลา',
    translate: 'แปลภาษา',
    dict: 'พจนานุกรม',
    qr: 'QR แชร์',
    todo: 'สิ่งที่ต้องทำ',
    goals: 'เป้าหมาย',
    expense: 'รายจ่าย',
    mindmap: 'แผนผังความคิด',
  },
  id: {
    calc: 'Kalkulator',
    unit: 'Satuan',
    currency: 'Mata Uang',
    clock: 'Jam Dunia',
    timer: 'Stopwatch',
    translate: 'Terjemah',
    dict: 'Kamus',
    qr: 'Kode QR',
    todo: 'To-Do',
    goals: 'Target',
    expense: 'Pengeluaran',
    mindmap: 'Peta Pikiran',
  },
};

export const EXPLORE_CAT_LABELS: Record<UiLocale, { all: string; country: string; space: string; nature: string; museum: string; source: string }> = {
  vi: { all: 'Tất cả', country: 'Quốc gia (6)', space: 'Không gian', nature: 'Tự nhiên', museum: 'Bảo tàng', source: 'Nguồn' },
  en: { all: 'All', country: 'Countries (6)', space: 'Space', nature: 'Nature', museum: 'Museums', source: 'Source' },
  th: { all: 'ทั้งหมด', country: 'ประเทศ (6)', space: 'อวกาศ', nature: 'ธรรมชาติ', museum: 'พิพิธภัณฑ์', source: 'แหล่งข้อมูล' },
  id: { all: 'Semua', country: 'Negara (6)', space: 'Antariksa', nature: 'Alam', museum: 'Museum', source: 'Sumber' },
};

export const MEDIA_CARD_LOCALE: Record<UiLocale, { podcastTitle: string; podcastDesc: string; podcastBtn: string; reelsTitle: string; reelsDesc: string; reelsBtn: string; relaxTitle: string; relaxDesc: string; relaxBtn: string; flashTitle: string; flashDesc: string; flashBtn: string }> = {
  vi: {
    podcastTitle: 'Podcast 2 MC (AI Audio)',
    podcastDesc: 'Tóm tắt tin tức dạng đối thoại 2 biên tập viên — tái sử dụng PodcastShowModal hiện hữu.',
    podcastBtn: 'Mở Podcast',
    reelsTitle: 'News Reels 60s',
    reelsDesc: 'Điểm tin nhanh dạng thẻ dọc cho thiết bị di động — tái sử dụng NewsReelsModal.',
    reelsBtn: 'Xem Reels',
    relaxTitle: 'Thư giãn & Radio',
    relaxDesc: 'Góc nghe âm thanh thư giãn, nghỉ mắt và nội dung nhẹ nhàng — tái sử dụng LifeRelaxHubModal.',
    relaxBtn: 'Mở Hub Thư giãn',
    flashTitle: 'Audio Flashcards (Đọc + Dịch)',
    flashDesc: 'Nghe phát âm tốc độ thường / 0.65× và dịch nghĩa tiếng Việt ngay trong thẻ từ vựng.',
    flashBtn: 'Luyện nghe',
  },
  en: {
    podcastTitle: '2-Host Podcast (AI Audio)',
    podcastDesc: 'Two-anchor conversational briefing built on the existing PodcastShowModal.',
    podcastBtn: 'Open Podcast',
    reelsTitle: 'News Reels 60s',
    reelsDesc: 'Vertical quick-read briefing cards built on the existing NewsReelsModal.',
    reelsBtn: 'Watch Reels',
    relaxTitle: 'Relax & Radio',
    relaxDesc: 'Calm audio corner and eye-rest guides powered by LifeRelaxHubModal.',
    relaxBtn: 'Open Relax Hub',
    flashTitle: 'Audio Flashcards (Read + Translate)',
    flashDesc: 'Listen at normal / 0.65× speed with translations right inside each vocabulary card.',
    flashBtn: 'Practice Audio',
  },
  th: {
    podcastTitle: 'พอดแคสต์ 2 ผู้ดำเนินรายการ',
    podcastDesc: 'สรุปข่าวรูปแบบสนทนา 2 เสียงผ่านโมดูล PodcastShowModal ของระบบ',
    podcastBtn: 'เปิดพอดแคสต์',
    reelsTitle: 'News Reels 60 วินาที',
    reelsDesc: 'สรุปข่าวเร็วแนวตั้งสำหรับมือถือผ่านโมดูล NewsReelsModal',
    reelsBtn: 'ดู Reels',
    relaxTitle: 'ผ่อนคลาย & วิทยุ',
    relaxDesc: 'มุมเสียงผ่อนคลายและพักสายตาผ่านโมดูล LifeRelaxHubModal',
    relaxBtn: 'เปิดมุมผ่อนคลาย',
    flashTitle: 'บัตรคำเสียง (อ่าน + แปล)',
    flashDesc: 'ฟังเสียงความเร็วปกติ / 0.65× พร้อมคำแปลและตัวอย่างประโยคในบัตรคำ',
    flashBtn: 'ฝึกฟัง',
  },
  id: {
    podcastTitle: 'Podcast 2 Pembawa Acara',
    podcastDesc: 'Ringkasan berita dialog 2 penyiar menggunakan modul PodcastShowModal.',
    podcastBtn: 'Buka Podcast',
    reelsTitle: 'News Reels 60 Detik',
    reelsDesc: 'Kartu ringkasan vertikal cepat untuk ponsel melalui NewsReelsModal.',
    reelsBtn: 'Lihat Reels',
    relaxTitle: 'Relaksasi & Radio',
    relaxDesc: 'Sudut audio santai dan panduan istirahat mata via LifeRelaxHubModal.',
    relaxBtn: 'Buka Hub Relaksasi',
    flashTitle: 'Kartu Kosakata Audio',
    flashDesc: 'Dengarkan pelafalan normal / 0.65× lengkap dengan terjemahan dan contoh.',
    flashBtn: 'Latih Audio',
  },
};


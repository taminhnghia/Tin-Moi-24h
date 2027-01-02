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
};

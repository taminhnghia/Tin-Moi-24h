import { Lang } from '../types';

export const UI_TEXT = {
  vi: {
    brand: 'VISTA24',
    navHome: 'Tin mới',
    navForYou: 'Gợi ý AI',
    navLibrary: 'Lịch sử & Ngoại tuyến',
    navCMS: 'Control Center',
    signIn: 'Đăng nhập',
    signOut: 'Đăng xuất',
    searchPlaceholder: 'Tìm kiếm tin tức, báo nguồn, chủ đề...',
    syncNow: 'Cập nhật tin',
    syncing: 'Đang cập nhật...',
    aiClassify: 'Phân loại & Dịch AI',
    aiClassifying: 'AI đang xử lý...',
    breakingLabel: 'Tin nóng',
    recommendedTitle: 'Gợi ý thông minh dành cho bạn',
    recommendedSubtitle: 'AI phân tích lịch sử đọc để tuyển chọn bài viết phù hợp nhất',
    refreshRecs: 'Làm mới gợi ý AI',
    allSources: 'Tất cả báo nguồn',
    readOriginal: 'Đọc tại báo gốc',
    aiDigest: 'Tóm tắt nhanh AI',
    generatingDigest: 'AI đang tóm tắt & dịch song ngữ...',
    saveOffline: 'Lưu đọc ngoại tuyến',
    savedOffline: 'Đã lưu ngoại tuyến',
    bookmark: 'Lưu tin',
    bookmarked: 'Đã lưu',
    share: 'Chia sẻ',
    copyLink: 'Sao chép liên kết',
    copied: 'Đã sao chép',
    commentsTitle: 'Bình luận trực tiếp',
    commentPlaceholder: 'Chia sẻ góc nhìn của bạn về bài viết này...',
    postComment: 'Gửi bình luận',
    signInToComment: 'Đăng nhập bằng Google để tham gia bình luận thời gian thực.',
    noComments: 'Chưa có bình luận nào. Hãy là người đầu tiên chia sẻ ý kiến.',
    offlineModeBanner: 'Chế độ ngoại tuyến — Đang hiển thị tin đã lưu trong máy.',
    pushEnable: 'Bật thông báo tin nóng',
    pushEnabled: 'Đã bật thông báo',
    pushTest: 'Gửi thử thông báo',
    themeAuto: 'Tự động',
    themeLight: 'Sáng',
    themeDark: 'Tối',
    historyTab: 'Lịch sử đọc',
    bookmarksTab: 'Tin đã lưu',
    offlineTab: 'Kho ngoại tuyến',
    clearHistory: 'Xóa lịch sử cục bộ',
    emptyLibrary: 'Chưa có bài viết nào trong danh mục này. Hãy mở đọc hoặc lưu ngoại tuyến bài báo bạn quan tâm.',
    views: 'lượt xem',
    minRead: 'phút đọc',
    sponsoredAd: 'Quảng cáo Google AdSense',
    adSlotLabel: 'Vị trí quảng cáo',
    close: 'Đóng',
    back: 'Quay lại',
    installApp: 'Cài ứng dụng',
    cmsTitle: 'VISTA Control Center & CMS',
    cmsPosts: 'Bài viết',
    cmsSources: 'Nguồn báo RSS',
    cmsComments: 'Bình luận',
    cmsUsers: 'Phân quyền (Users)',
    cmsAdSense: 'Google AdSense',
    newPost: 'Viết bài mới',
    importLiveRss: 'Nhập tin RSS vào CMS',
    saveChanges: 'Lưu thay đổi',
    publish: 'Xuất bản',
    saveDraft: 'Lưu nháp',
    submitReview: 'Gửi biên tập duyệt',
    accessDeniedCms: 'Tài khoản của bạn hiện ở vai trò Độc giả (Subscriber). Hãy liên hệ Quản trị viên để được cấp quyền Cộng tác viên, Tác giả hoặc Biên tập viên.',
  },
  en: {
    brand: 'VISTA24',
    navHome: 'Headlines',
    navForYou: 'AI Picks',
    navLibrary: 'History & Offline',
    navCMS: 'Control Center',
    signIn: 'Sign In',
    signOut: 'Sign Out',
    searchPlaceholder: 'Search Vietnam news, sources, topics...',
    syncNow: 'Sync Feeds',
    syncing: 'Syncing...',
    aiClassify: 'AI Classify & Translate',
    aiClassifying: 'AI Processing...',
    breakingLabel: 'Breaking',
    recommendedTitle: 'Smart Recommendations For You',
    recommendedSubtitle: 'Curated by AI from your recent reading habits',
    refreshRecs: 'Refresh AI Picks',
    allSources: 'All Newspapers',
    readOriginal: 'Read original source',
    aiDigest: 'AI Executive Digest',
    generatingDigest: 'Generating bilingual AI summary...',
    saveOffline: 'Save Offline',
    savedOffline: 'Saved Offline',
    bookmark: 'Bookmark',
    bookmarked: 'Bookmarked',
    share: 'Share',
    copyLink: 'Copy link',
    copied: 'Link copied',
    commentsTitle: 'Real-Time Comments',
    commentPlaceholder: 'Share your perspective on this story...',
    postComment: 'Post Comment',
    signInToComment: 'Sign in with Google to join the live discussion.',
    noComments: 'No comments yet. Be the first to start the discussion.',
    offlineModeBanner: 'Offline Mode — Reading from your saved device cache.',
    pushEnable: 'Enable Breaking Alerts',
    pushEnabled: 'Alerts Active',
    pushTest: 'Test Alert',
    themeAuto: 'Auto',
    themeLight: 'Light',
    themeDark: 'Dark',
    historyTab: 'Reading History',
    bookmarksTab: 'Bookmarks',
    offlineTab: 'Offline Vault',
    clearHistory: 'Clear local history',
    emptyLibrary: 'No saved stories here yet. Open any article or save it for offline reading.',
    views: 'views',
    minRead: 'min read',
    sponsoredAd: 'Google AdSense',
    adSlotLabel: 'Ad Unit Slot',
    close: 'Close',
    back: 'Back',
    installApp: 'Install App',
    cmsTitle: 'VISTA Control Center & CMS',
    cmsPosts: 'Posts',
    cmsSources: 'RSS Sources',
    cmsComments: 'Comments',
    cmsUsers: 'Users & Roles',
    cmsAdSense: 'Google AdSense',
    newPost: 'New Article',
    importLiveRss: 'Import RSS to CMS',
    saveChanges: 'Save Changes',
    publish: 'Publish',
    saveDraft: 'Save Draft',
    submitReview: 'Submit for Review',
    accessDeniedCms: 'Your account currently holds the Subscriber role. Ask an Administrator to assign Contributor, Author, or Editor permissions.',
  },
  th: {
    brand: 'VISTA24',
    navHome: 'ข่าวเด่น',
    navForYou: 'แนะนำ AI',
    navLibrary: 'ประวัติและออฟไลน์',
    navCMS: 'ศูนย์ควบคุม',
    signIn: 'เข้าสู่ระบบ',
    signOut: 'ออกจากระบบ',
    searchPlaceholder: 'ค้นหาข่าว ประเทศไทย แหล่งข่าว หัวข้อ...',
    syncNow: 'อัปเดตข่าว',
    syncing: 'กำลังอัปเดต...',
    aiClassify: 'จัดหมวดและแปล AI',
    aiClassifying: 'AI กำลังประมวลผล...',
    breakingLabel: 'ข่าวด่วน',
    recommendedTitle: 'ข่าวแนะนำสำหรับคุณ',
    recommendedSubtitle: 'คัดเลือกจากหัวข้อที่คุณสนใจ',
    refreshRecs: 'รีเฟรชคำแนะนำ',
    allSources: 'ทุกแหล่งข่าว',
    readOriginal: 'อ่านที่แหล่งต้นฉบับ',
    aiDigest: 'สรุปย่อ AI',
    generatingDigest: 'กำลังสรุปข่าว...',
    saveOffline: 'บันทึกไว้อ่านออฟไลน์',
    savedOffline: 'บันทึกแล้ว',
    bookmark: 'บุ๊กมาร์ก',
    bookmarked: 'บันทึกแล้ว',
    share: 'แชร์',
    copyLink: 'คัดลอกลิงก์',
    copied: 'คัดลอกแล้ว',
    commentsTitle: 'ความคิดเห็น',
    commentPlaceholder: 'แบ่งปันมุมมองของคุณ...',
    postComment: 'ส่งความคิดเห็น',
    signInToComment: 'เข้าสู่ระบบเพื่อร่วมแสดงความคิดเห็น',
    noComments: 'ยังไม่มีความคิดเห็น',
    offlineModeBanner: 'โหมดออฟไลน์ — แสดงข่าวที่บันทึกไว้ในเครื่อง',
    pushEnable: 'เปิดแจ้งเตือนข่าวด่วน',
    pushEnabled: 'เปิดแจ้งเตือนแล้ว',
    pushTest: 'ทดสอบแจ้งเตือน',
    themeAuto: 'อัตโนมัติ',
    themeLight: 'สว่าง',
    themeDark: 'มืด',
    historyTab: 'ประวัติการอ่าน',
    bookmarksTab: 'ข่าวที่บันทึก',
    offlineTab: 'คลังออฟไลน์',
    clearHistory: 'ล้างประวัติ',
    emptyLibrary: 'ยังไม่มีบทความในหมวดนี้',
    views: 'ครั้ง',
    minRead: 'นาที',
    sponsoredAd: 'โฆษณา',
    adSlotLabel: 'พื้นที่โฆษณา',
    close: 'ปิด',
    back: 'ย้อนกลับ',
    installApp: 'ติดตั้งแอป',
    cmsTitle: 'VISTA ศูนย์ควบคุมและ CMS',
    cmsPosts: 'บทความ',
    cmsSources: 'แหล่งข่าว RSS',
    cmsComments: 'ความคิดเห็น',
    cmsUsers: 'ผู้ใช้และสิทธิ์',
    cmsAdSense: 'Google AdSense',
    newPost: 'บทความใหม่',
    importLiveRss: 'นำเข้า RSS',
    saveChanges: 'บันทึกการเปลี่ยนแปลง',
    publish: 'เผยแพร่',
    saveDraft: 'บันทึกฉบับร่าง',
    submitReview: 'ส่งตรวจทาน',
    accessDeniedCms: 'บัญชีของคุณมีสิทธิ์เป็นผู้อ่าน โปรดติดต่อผู้ดูแลระบบเพื่อขอสิทธิ์บรรณาธิการ',
  },
  id: {
    brand: 'VISTA24',
    navHome: 'Berita',
    navForYou: 'Pilihan AI',
    navLibrary: 'Riwayat & Offline',
    navCMS: 'Pusat Kontrol',
    signIn: 'Masuk',
    signOut: 'Keluar',
    searchPlaceholder: 'Cari berita Indonesia, sumber, topik...',
    syncNow: 'Perbarui Berita',
    syncing: 'Memperbarui...',
    aiClassify: 'Klasifikasi & Terjemah AI',
    aiClassifying: 'AI memproses...',
    breakingLabel: 'Terkini',
    recommendedTitle: 'Rekomendasi Untuk Anda',
    recommendedSubtitle: 'Dipilih berdasarkan topik yang Anda baca',
    refreshRecs: 'Segarkan pilihan',
    allSources: 'Semua sumber',
    readOriginal: 'Baca sumber asli',
    aiDigest: 'Ringkasan AI',
    generatingDigest: 'Membuat ringkasan...',
    saveOffline: 'Simpan Offline',
    savedOffline: 'Tersimpan Offline',
    bookmark: 'Simpan',
    bookmarked: 'Tersimpan',
    share: 'Bagikan',
    copyLink: 'Salin tautan',
    copied: 'Tautan disalin',
    commentsTitle: 'Komentar',
    commentPlaceholder: 'Bagikan pendapat Anda...',
    postComment: 'Kirim Komentar',
    signInToComment: 'Masuk dengan Google untuk berkomentar.',
    noComments: 'Belum ada komentar.',
    offlineModeBanner: 'Mode Offline — Menampilkan berita tersimpan di perangkat.',
    pushEnable: 'Aktifkan Notifikasi',
    pushEnabled: 'Notifikasi Aktif',
    pushTest: 'Uji Notifikasi',
    themeAuto: 'Otomatis',
    themeLight: 'Terang',
    themeDark: 'Gelap',
    historyTab: 'Riwayat Baca',
    bookmarksTab: 'Tersimpan',
    offlineTab: 'Arsip Offline',
    clearHistory: 'Hapus riwayat lokal',
    emptyLibrary: 'Belum ada artikel di bagian ini.',
    views: 'tayangan',
    minRead: 'mnt baca',
    sponsoredAd: 'Iklan',
    adSlotLabel: 'Slot Iklan',
    close: 'Tutup',
    back: 'Kembali',
    installApp: 'Pasang Aplikasi',
    cmsTitle: 'VISTA Pusat Kontrol & CMS',
    cmsPosts: 'Artikel',
    cmsSources: 'Sumber RSS',
    cmsComments: 'Komentar',
    cmsUsers: 'Pengguna & Peran',
    cmsAdSense: 'Google AdSense',
    newPost: 'Artikel Baru',
    importLiveRss: 'Impor RSS ke CMS',
    saveChanges: 'Simpan Perubahan',
    publish: 'Terbitkan',
    saveDraft: 'Simpan Draf',
    submitReview: 'Kirim untuk Tinjauan',
    accessDeniedCms: 'Akun Anda saat ini berperan sebagai Pembaca (Subscriber). Hubungi Admin untuk akses editor.',
  },
} as const;

export type UiLocale = keyof typeof UI_TEXT;

export function t(lang: Lang, key: keyof typeof UI_TEXT.vi): string {
  return UI_TEXT[lang][key];
}

export function tLocale(locale: UiLocale, key: keyof typeof UI_TEXT.vi): string {
  return UI_TEXT[locale][key];
}

export function resolveUiLocale(market: 'VN' | 'TH' | 'ID', lang: Lang): UiLocale {
  if (market === 'TH') return 'th';
  if (market === 'ID') return 'id';
  return lang === 'en' ? 'en' : 'vi';
}

export function formatRelativeTime(isoDate: string, lang: Lang): string {
  if (!isoDate) return '';
  const ts = new Date(isoDate).getTime();
  if (Number.isNaN(ts)) return '';
  const diffMs = Date.now() - ts;
  if (diffMs < -60_000) return '';
  const mins = Math.max(1, Math.floor(Math.max(0, diffMs) / 60000));
  if (mins < 60) {
    return lang === 'vi' ? `${mins} phút trước` : `${mins}m ago`;
  }
  const hours = Math.floor(mins / 60);
  if (hours < 24) {
    return lang === 'vi' ? `${hours} giờ trước` : `${hours}h ago`;
  }
  const days = Math.floor(hours / 24);
  return lang === 'vi' ? `${days} ngày trước` : `${days}d ago`;
}

export function formatCacheAgeLabel(ageSec: number | null | undefined, locale: UiLocale): string {
  if (ageSec == null || !Number.isFinite(ageSec) || ageSec < 0) return '';
  if (ageSec < 60) {
    if (locale === 'th') return `${Math.round(ageSec)} วินาทีที่แล้ว`;
    if (locale === 'id') return `${Math.round(ageSec)} dtk lalu`;
    if (locale === 'en') return `${Math.round(ageSec)}s ago`;
    return `${Math.round(ageSec)} giây trước`;
  }
  const mins = Math.round(ageSec / 60);
  if (mins < 60) {
    if (locale === 'th') return `${mins} นาทีที่แล้ว`;
    if (locale === 'id') return `${mins} mnt lalu`;
    if (locale === 'en') return `${mins}m ago`;
    return `${mins} phút trước`;
  }
  const hrs = Math.round(mins / 60);
  if (locale === 'th') return `${hrs} ชั่วโมงที่แล้ว`;
  if (locale === 'id') return `${hrs} jam lalu`;
  if (locale === 'en') return `${hrs}h ago`;
  return `${hrs} giờ trước`;
}

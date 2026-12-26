/* -------------------------------------------------------------------------- */
/* VISTA24 V5.0–V5.2 — Centralized Master Data & Release Flags                */
/* Single source of truth for industries, regions, membership tiers, and      */
/* market intelligence catalog. Zero fabricated prices or live quotes.        */
/* -------------------------------------------------------------------------- */

export interface MasterIndustryDef {
  id: string;
  labelVi: string;
  labelEn: string;
  keywords: string[];
}

export const MASTER_INDUSTRIES: MasterIndustryDef[] = [
  { id: 'fmcg', labelVi: 'Hàng tiêu dùng (FMCG)', labelEn: 'FMCG', keywords: ['fmcg', 'tiêu dùng', 'thực phẩm', 'đồ uống', 'vinamilk', 'masan'] },
  { id: 'retail', labelVi: 'Bán lẻ', labelEn: 'Retail', keywords: ['bán lẻ', 'siêu thị', 'chuỗi cửa hàng', 'bách hóa xanh', 'winmart'] },
  { id: 'ecommerce', labelVi: 'Thương mại điện tử', labelEn: 'E-commerce', keywords: ['thương mại điện tử', 'tmdt', 'shopee', 'tiktok shop', 'lazada', 'tiki'] },
  { id: 'banking', labelVi: 'Ngân hàng', labelEn: 'Banking', keywords: ['ngân hàng', 'nhnn', 'tín dụng', 'lãi suất', 'nợ xấu', 'tiền gửi'] },
  { id: 'finance', labelVi: 'Tài chính & Chứng khoán', labelEn: 'Finance', keywords: ['tài chính', 'chứng khoán', 'vn-index', 'trái phiếu', 'quỹ đầu tư', 'tỷ giá'] },
  { id: 'real_estate', labelVi: 'Bất động sản', labelEn: 'Real Estate', keywords: ['bất động sản', 'chung cư', 'nhà ở', 'đất đai', 'khu công nghiệp'] },
  { id: 'technology', labelVi: 'Công nghệ', labelEn: 'Technology', keywords: ['công nghệ', 'phần mềm', 'cloud', 'bán dẫn', 'chip', 'viễn thông'] },
  { id: 'ai', labelVi: 'Trí tuệ nhân tạo (AI)', labelEn: 'AI', keywords: ['ai', 'trí tuệ nhân tạo', 'llm', 'mô hình ngôn ngữ', 'tự động hóa'] },
  { id: 'logistics', labelVi: 'Logistics & Vận tải', labelEn: 'Logistics', keywords: ['logistics', 'cảng biển', 'vận tải', 'container', 'kho bãi', 'chuỗi cung ứng'] },
  { id: 'manufacturing', labelVi: 'Sản xuất & Công nghiệp', labelEn: 'Manufacturing', keywords: ['sản xuất', 'nhà máy', 'chế biến', 'công nghiệp', 'pmi', 'dệt may'] },
  { id: 'agriculture', labelVi: 'Nông nghiệp', labelEn: 'Agriculture', keywords: ['nông nghiệp', 'nông sản', 'gạo', 'sầu riêng', 'thủy sản', 'cao su'] },
  { id: 'coffee', labelVi: 'Cà phê', labelEn: 'Coffee', keywords: ['cà phê', 'robusta', 'arabica', 'tây nguyên', 'đắk lắk'] },
  { id: 'education', labelVi: 'Giáo dục', labelEn: 'Education', keywords: ['giáo dục', 'đại học', 'tuyển sinh', 'đào tạo', 'edtech', 'học phí'] },
  { id: 'healthcare', labelVi: 'Y tế & Sức khỏe', labelEn: 'Healthcare', keywords: ['y tế', 'bệnh viện', 'dược phẩm', 'vắc xin', 'sức khỏe', 'bảo hiểm y tế'] },
  { id: 'tourism', labelVi: 'Du lịch & Hàng không', labelEn: 'Tourism', keywords: ['du lịch', 'khách sạn', 'lữ hành', 'hàng không', 'du khách', 'visa'] },
  { id: 'energy', labelVi: 'Năng lượng', labelEn: 'Energy', keywords: ['năng lượng', 'điện', 'dầu khí', 'xăng dầu', 'điện gió', 'điện mặt trời', 'evn'] },
];

export interface MasterRegionDef {
  id: string;
  labelVi: string;
  labelEn: string;
  keywords: string[];
}

export const MASTER_REGIONS: MasterRegionDef[] = [
  { id: 'vietnam_north', labelVi: 'Miền Bắc / Hà Nội', labelEn: 'Northern Vietnam / Hanoi', keywords: ['hà nội', 'hải phòng', 'quảng ninh', 'bắc ninh', 'miền bắc'] },
  { id: 'vietnam_central', labelVi: 'Miền Trung / Tây Nguyên', labelEn: 'Central / Highlands', keywords: ['đà nẵng', 'huế', 'khánh hòa', 'đắk lắk', 'tây nguyên', 'miền trung'] },
  { id: 'vietnam_south', labelVi: 'Miền Nam / TP.HCM', labelEn: 'Southern Vietnam / HCMC', keywords: ['tp.hcm', 'tp hcm', 'sài gòn', 'bình dương', 'đồng nai', 'cần thơ', 'miền nam'] },
  { id: 'asia_pacific', labelVi: 'Châu Á - Thái Bình Dương', labelEn: 'Asia-Pacific', keywords: ['trung quốc', 'nhật bản', 'hàn quốc', 'singapore', 'asean', 'thái lan'] },
  { id: 'americas_eu', labelVi: 'Mỹ & Châu Âu', labelEn: 'US & Europe', keywords: ['mỹ', 'hoa kỳ', 'fed', 'eu', 'châu âu', 'ecb', 'anh'] },
];

export interface MembershipPlanDef {
  id: 'free' | 'plus' | 'pro' | 'business';
  name: string;
  taglineVi: string;
  taglineEn: string;
  monthlyPriceVnd: number | null;
  priceApproved: boolean;
  billingActive: false;
  quotas: {
    dailyAiRequests: number;
    maxWatchKeywords: number;
    maxResearchProjects: number;
    apiRequestsPerDay: number;
    alertRules: number;
  };
  featuresVi: string[];
  featuresEn: string[];
}

export const MEMBERSHIP_PLANS: MembershipPlanDef[] = [
  {
    id: 'free',
    name: 'VISTA Free',
    taglineVi: 'Đọc tin tổng hợp đa nguồn, tóm tắt nhanh và lưu lịch sử cá nhân.',
    taglineEn: 'Multi-source news reading, quick briefs, and personal library.',
    monthlyPriceVnd: 0,
    priceApproved: true,
    billingActive: false,
    quotas: { dailyAiRequests: 10, maxWatchKeywords: 5, maxResearchProjects: 2, apiRequestsPerDay: 0, alertRules: 3 },
    featuresVi: ['Tin tức RSS đa nguồn', 'VISTA My Day cơ bản', 'Lưu bài & theo dõi 5 từ khóa'],
    featuresEn: ['Multi-source RSS feeds', 'Basic VISTA My Day', 'Bookmarks & 5 watchlist keywords'],
  },
  {
    id: 'plus',
    name: 'VISTA Plus',
    taglineVi: 'Dành cho độc giả chuyên sâu cần theo dõi chủ đề & báo cáo định kỳ.',
    taglineEn: 'For focused readers needing topic tracking and scheduled digests.',
    monthlyPriceVnd: null,
    priceApproved: false,
    billingActive: false,
    quotas: { dailyAiRequests: 60, maxWatchKeywords: 25, maxResearchProjects: 10, apiRequestsPerDay: 0, alertRules: 15 },
    featuresVi: ['Bản tin sáng/trưa/tối/cuối tuần', 'Trust & Compare nâng cao', '10 dự án Research Workspace'],
    featuresEn: ['Full digest editions', 'Enhanced Trust & Compare', '10 Research Workspace projects'],
  },
  {
    id: 'pro',
    name: 'VISTA Pro',
    taglineVi: 'Không gian tình báo kinh doanh cho nhà quản lý, phân tích và đầu tư.',
    taglineEn: 'Business intelligence workspace for managers, analysts, and investors.',
    monthlyPriceVnd: null,
    priceApproved: false,
    billingActive: false,
    quotas: { dailyAiRequests: 250, maxWatchKeywords: 100, maxResearchProjects: 50, apiRequestsPerDay: 500, alertRules: 50 },
    featuresVi: ['Business Radar 16 ngành', 'Báo cáo ngày/tuần/tháng', 'Truy cập B2B Data API v1 cơ bản'],
    featuresEn: ['16-industry Business Radar', 'Daily/weekly/monthly reports', 'Starter B2B Data API v1'],
  },
  {
    id: 'business',
    name: 'VISTA Business',
    taglineVi: 'Giải pháp nhóm, quyền truy cập dữ liệu mở rộng và hỗ trợ thương mại.',
    taglineEn: 'Team workspace, expanded licensed data access, and commercial support.',
    monthlyPriceVnd: null,
    priceApproved: false,
    billingActive: false,
    quotas: { dailyAiRequests: 1000, maxWatchKeywords: 500, maxResearchProjects: 200, apiRequestsPerDay: 5000, alertRules: 200 },
    featuresVi: ['Phân quyền nhóm & API riêng', 'Hạn mức B2B Data API mở rộng', 'Hỗ trợ tích hợp & Media Kit'],
    featuresEn: ['Team permissions & API keys', 'Higher B2B Data API quotas', 'Dedicated partner support'],
  },
];

export interface MarketIndicatorSlot {
  id: string;
  group: 'commodities' | 'fx' | 'gold' | 'coffee' | 'energy' | 'stocks' | 'macro';
  labelVi: string;
  labelEn: string;
  status: 'NOT_CONNECTED' | 'DELAYED_PUBLIC_NEWS_ONLY';
  sourceNote: string;
  value: null;
  currency: null;
  updatedAt: null;
}

export const MARKET_INTELLIGENCE_CATALOG: MarketIndicatorSlot[] = [
  {
    id: 'gold_vn_world',
    group: 'gold',
    labelVi: 'Giá vàng SJC & Thế giới (XAU/USD)',
    labelEn: 'Vietnam Gold & Spot Gold (XAU/USD)',
    status: 'NOT_CONNECTED',
    sourceNote: 'Cần nguồn cấp phép dữ liệu thị trường chính thức; không tự bịa giá vàng.',
    value: null,
    currency: null,
    updatedAt: null,
  },
  {
    id: 'fx_usd_vnd',
    group: 'fx',
    labelVi: 'Tỷ giá USD/VND & Chỉ số DXY',
    labelEn: 'USD/VND Exchange Rate & DXY',
    status: 'NOT_CONNECTED',
    sourceNote: 'Cần tích hợp API NHNN / ngân hàng hoặc nhà cung cấp FX có bản quyền.',
    value: null,
    currency: null,
    updatedAt: null,
  },
  {
    id: 'coffee_robusta_arabica',
    group: 'coffee',
    labelVi: 'Giá cà phê Robusta / Arabica & Tây Nguyên',
    labelEn: 'Robusta / Arabica Coffee Futures',
    status: 'DELAYED_PUBLIC_NEWS_ONLY',
    sourceNote: 'Chỉ hiển thị tín hiệu tin tức RSS công khai có dẫn nguồn cho đến khi kết nối ICE/giá nội địa.',
    value: null,
    currency: null,
    updatedAt: null,
  },
  {
    id: 'energy_oil_power',
    group: 'energy',
    labelVi: 'Dầu Brent/WTI & Năng lượng Việt Nam',
    labelEn: 'Brent/WTI Crude & Vietnam Power',
    status: 'NOT_CONNECTED',
    sourceNote: 'Chưa kết nối API hàng hóa thời gian thực.',
    value: null,
    currency: null,
    updatedAt: null,
  },
  {
    id: 'stocks_vnindex',
    group: 'stocks',
    labelVi: 'Chỉ số VN-Index / VN30 / HNX',
    labelEn: 'VN-Index / VN30 / HNX Indices',
    status: 'NOT_CONNECTED',
    sourceNote: 'Dữ liệu chứng khoán cần cấp phép phân phối lại trước khi hiển thị trực tiếp.',
    value: null,
    currency: null,
    updatedAt: null,
  },
  {
    id: 'macro_vietnam',
    group: 'macro',
    labelVi: 'Chỉ số vĩ mô Việt Nam (GDP, CPI, PMI, FDI)',
    labelEn: 'Vietnam Macro Indicators (GDP, CPI, PMI, FDI)',
    status: 'DELAYED_PUBLIC_NEWS_ONLY',
    sourceNote: 'Tham chiếu bài viết chính thức từ Tổng cục Thống kê / báo kinh tế qua RSS.',
    value: null,
    currency: null,
    updatedAt: null,
  },
];

export interface AseanMarketReadiness {
  code: string;
  name: string;
  defaultLocale: string;
  status: 'active_primary' | 'planned_disabled';
  note: string;
}

export const ASEAN_EXPANSION_CATALOG: AseanMarketReadiness[] = [
  { code: 'VN', name: 'Vietnam', defaultLocale: 'vi', status: 'active_primary', note: 'Primary active market (VI default, EN supported).' },
  { code: 'SG', name: 'Singapore', defaultLocale: 'en', status: 'planned_disabled', note: 'Schema-ready only; not activated.' },
  { code: 'TH', name: 'Thailand', defaultLocale: 'th', status: 'planned_disabled', note: 'Schema-ready only; not activated.' },
  { code: 'ID', name: 'Indonesia', defaultLocale: 'id', status: 'planned_disabled', note: 'Schema-ready only; not activated.' },
  { code: 'MY', name: 'Malaysia', defaultLocale: 'ms', status: 'planned_disabled', note: 'Schema-ready only; not activated.' },
  { code: 'PH', name: 'Philippines', defaultLocale: 'en', status: 'planned_disabled', note: 'Schema-ready only; not activated.' },
];

export interface MasterCategoryDef {
  id: string;
  labelVi: string;
  labelEn: string;
  slug: string;
}

export const MASTER_CATEGORIES: MasterCategoryDef[] = [
  { id: 'thoi-su', slug: 'thoi-su', labelVi: 'Thời sự', labelEn: 'Current Affairs' },
  { id: 'the-gioi', slug: 'the-gioi', labelVi: 'Thế giới', labelEn: 'World' },
  { id: 'kinh-doanh', slug: 'kinh-doanh', labelVi: 'Kinh doanh', labelEn: 'Business' },
  { id: 'bat-dong-san', slug: 'bat-dong-san', labelVi: 'Bất động sản', labelEn: 'Real Estate' },
  { id: 'cong-nghe', slug: 'cong-nghe', labelVi: 'Công nghệ & AI', labelEn: 'Tech & AI' },
  { id: 'xe', slug: 'xe', labelVi: 'Xe & Giao thông', labelEn: 'Auto & Mobility' },
  { id: 'the-thao', slug: 'the-thao', labelVi: 'Thể thao', labelEn: 'Sports' },
  { id: 'giai-tri', slug: 'giai-tri', labelVi: 'Giải trí', labelEn: 'Entertainment' },
  { id: 'phap-luat', slug: 'phap-luat', labelVi: 'Pháp luật', labelEn: 'Law' },
  { id: 'giao-duc', slug: 'giao-duc', labelVi: 'Giáo dục', labelEn: 'Education' },
  { id: 'suc-khoe', slug: 'suc-khoe', labelVi: 'Sức khỏe', labelEn: 'Health' },
  { id: 'du-lich', slug: 'du-lich', labelVi: 'Du lịch & Đời sống', labelEn: 'Travel & Life' },
];

export const SOURCE_RELIABILITY_TIERS = [
  { id: 'tier_1_official', labelVi: 'Nguồn chính thống / Cơ quan nhà nước', labelEn: 'Official / Tier 1 Newsroom', reviewPolicy: 'Standard RSS attribution & excerpt only' },
  { id: 'tier_2_established', labelVi: 'Báo chí / Tạp chí uy tín', labelEn: 'Established Publisher', reviewPolicy: 'Standard attribution & link back to source' },
  { id: 'tier_3_specialist', labelVi: 'Nguồn chuyên ngành / Phân tích', labelEn: 'Specialist / Trade Media', reviewPolicy: 'Cross-check before high-risk briefs' },
  { id: 'tier_4_review_required', labelVi: 'Chờ thẩm định bản quyền & độ tin cậy', labelEn: 'Pending Verification', reviewPolicy: 'Manual editorial approval required' },
] as const;

export const CONTENT_RIGHTS_PROFILES = [
  { id: 'public_rss_excerpt', labelVi: 'Trích dẫn RSS công khai + liên kết gốc', labelEn: 'Public RSS Excerpt + Canonical Link', allowFullText: false },
  { id: 'approved_api', labelVi: 'API đối tác có thỏa thuận', labelEn: 'Approved Partner API', allowFullText: false },
  { id: 'original_vista24', labelVi: 'Nội dung gốc do VISTA24 sản xuất', labelEn: 'Original VISTA24 Content', allowFullText: true },
  { id: 'sponsored_disclosure', labelVi: 'Nội dung tài trợ có nhãn minh bạch', labelEn: 'Sponsored Content with Disclosure', allowFullText: true },
  { id: 'review_required', labelVi: 'Cần rà soát quyền sử dụng', labelEn: 'Rights Review Required', allowFullText: false },
] as const;

export const SUPPORTED_LANGUAGES = [
  { code: 'vi', labelNative: 'Tiếng Việt', labelEn: 'Vietnamese', isDefault: true, status: 'active' },
  { code: 'en', labelNative: 'English', labelEn: 'English', isDefault: false, status: 'active' },
] as const;

export const MASTER_ROLES = [
  { id: 'super_admin', labelVi: 'Quản trị cấp cao', labelEn: 'Super Admin', rank: 100, permissions: ['*'] },
  { id: 'administrator', labelVi: 'Quản trị viên', labelEn: 'Admin', rank: 70, permissions: ['cms:*', 'ops:*', 'commercial:*', 'users:manage'] },
  { id: 'editor_in_chief', labelVi: 'Tổng biên tập', labelEn: 'Editor-in-Chief', rank: 60, permissions: ['cms:*', 'editorial:approve', 'editorial:publish', 'corrections:manage'] },
  { id: 'commercial_manager', labelVi: 'Quản lý thương mại', labelEn: 'Commercial Manager', rank: 50, permissions: ['commercial:*', 'ads:manage', 'invoices:manage'] },
  { id: 'finance_manager', labelVi: 'Quản lý tài chính', labelEn: 'Finance Manager', rank: 49, permissions: ['invoices:read', 'invoices:reconcile', 'refunds:review', 'reports:revenue'] },
  { id: 'advertising_manager', labelVi: 'Quản lý quảng cáo', labelEn: 'Advertising Manager', rank: 48, permissions: ['ads:manage', 'campaigns:review', 'inventory:manage'] },
  { id: 'editor', labelVi: 'Biên tập viên', labelEn: 'Editor', rank: 40, permissions: ['cms:read', 'cms:write', 'editorial:approve', 'editorial:publish', 'social:approve'] },
  { id: 'analyst', labelVi: 'Chuyên viên phân tích', labelEn: 'Analyst', rank: 30, permissions: ['ops:read', 'analytics:read', 'intelligence:read'] },
  { id: 'moderator', labelVi: 'Kiểm duyệt viên', labelEn: 'Moderator', rank: 28, permissions: ['comments:moderate', 'reports:review'] },
  { id: 'journalist', labelVi: 'Phóng viên', labelEn: 'Journalist', rank: 24, permissions: ['cms:read', 'cms:draft', 'editorial:submit'] },
  { id: 'contributor', labelVi: 'Cộng tác viên', labelEn: 'Contributor', rank: 20, permissions: ['cms:draft', 'editorial:submit'] },
  { id: 'subscriber', labelVi: 'Độc giả thành viên', labelEn: 'Subscriber', rank: 11, permissions: ['read:*', 'library:sync', 'alerts:manage'] },
  { id: 'reader', labelVi: 'Độc giả', labelEn: 'Reader', rank: 10, permissions: ['read:public'] },
] as const;

export const AD_FORMAT_CATALOG = [
  { id: 'display_leaderboard', labelVi: 'Banner đầu trang (728×90 / 970×90)', labelEn: 'Leaderboard Banner', requiresDisclosure: true },
  { id: 'display_sidebar', labelVi: 'Banner cột bên (300×250 / 300×600)', labelEn: 'Sidebar Display Unit', requiresDisclosure: true },
  { id: 'infeed_native', labelVi: 'Thẻ Native xen kẽ dòng tin', labelEn: 'In-Feed Native Card', requiresDisclosure: true },
  { id: 'sponsored_article', labelVi: 'Bài viết tài trợ (Branded Content)', labelEn: 'Sponsored Feature Article', requiresDisclosure: true },
  { id: 'newsletter_sponsor', labelVi: 'Tài trợ bản tin Email', labelEn: 'Newsletter Sponsorship', requiresDisclosure: true },
  { id: 'mobile_responsive', labelVi: 'Banner Responsive di động', labelEn: 'Mobile Responsive Unit', requiresDisclosure: true },
] as const;

export const PAYMENT_STATUSES = [
  { id: 'draft', labelVi: 'Bản nháp', labelEn: 'Draft' },
  { id: 'issued', labelVi: 'Đã phát hành', labelEn: 'Issued' },
  { id: 'awaiting_payment', labelVi: 'Chờ thanh toán', labelEn: 'Awaiting Payment' },
  { id: 'paid', labelVi: 'Đã thanh toán', labelEn: 'Paid' },
  { id: 'refund_requested', labelVi: 'Yêu cầu hoàn tiền', labelEn: 'Refund Requested' },
  { id: 'refunded', labelVi: 'Đã hoàn tiền', labelEn: 'Refunded' },
  { id: 'cancelled', labelVi: 'Đã hủy', labelEn: 'Cancelled' },
] as const;

export const EDITORIAL_WORKFLOW_STAGES = [
  { id: 'ingestion', order: 1, labelVi: 'Thu thập nguồn', labelEn: 'Ingestion' },
  { id: 'draft', order: 2, labelVi: 'Bản thảo', labelEn: 'Draft' },
  { id: 'editorial_review', order: 3, labelVi: 'Biên tập', labelEn: 'Editorial Review' },
  { id: 'verification', order: 4, labelVi: 'Kiểm chứng', labelEn: 'Verification' },
  { id: 'approval', order: 5, labelVi: 'Phê duyệt', labelEn: 'Approval' },
  { id: 'scheduling', order: 6, labelVi: 'Lên lịch', labelEn: 'Scheduling' },
  { id: 'publishing', order: 7, labelVi: 'Xuất bản', labelEn: 'Publishing' },
  { id: 'distribution', order: 8, labelVi: 'Phân phối', labelEn: 'Distribution' },
  { id: 'correction', order: 9, labelVi: 'Đính chính', labelEn: 'Correction' },
  { id: 'archive', order: 10, labelVi: 'Lưu trữ', labelEn: 'Archive' },
] as const;

export const NOTIFICATION_TEMPLATES = [
  { id: 'breaking_alert', channel: 'push', labelVi: 'Cảnh báo tin nóng', labelEn: 'Breaking News Alert' },
  { id: 'daily_morning_digest', channel: 'email', labelVi: 'Bản tin sáng VISTA', labelEn: 'VISTA Morning Digest' },
  { id: 'weekly_radar', channel: 'email', labelVi: 'Báo cáo tuần theo ngành', labelEn: 'Weekly Industry Radar' },
  { id: 'editorial_review_assigned', channel: 'internal', labelVi: 'Giao việc kiểm duyệt bài viết', labelEn: 'Editorial Review Assigned' },
  { id: 'correction_published', channel: 'internal', labelVi: 'Thông báo đính chính bài viết', labelEn: 'Article Correction Notice' },
  { id: 'campaign_status_update', channel: 'email', labelVi: 'Cập nhật trạng thái chiến dịch', labelEn: 'Campaign Status Update' },
] as const;

export const SOCIAL_CHANNEL_CATALOG = [
  { id: 'facebook', label: 'Facebook Page API', category: 'social', externalVerification: 'requires_credentials' },
  { id: 'youtube', label: 'YouTube Data API', category: 'video', externalVerification: 'requires_credentials' },
  { id: 'tiktok', label: 'TikTok Content Posting API', category: 'video', externalVerification: 'requires_credentials' },
  { id: 'linkedin', label: 'LinkedIn Organization API', category: 'social', externalVerification: 'requires_credentials' },
  { id: 'threads', label: 'Meta Threads API', category: 'social', externalVerification: 'requires_credentials' },
  { id: 'telegram', label: 'Telegram Bot Channel', category: 'messaging', externalVerification: 'requires_credentials' },
  { id: 'email_newsletter', label: 'Email Newsletter (Resend/SMTP)', category: 'newsletter', externalVerification: 'requires_verified_domain' },
  { id: 'web_push', label: 'Web Push Notifications', category: 'push', externalVerification: 'requires_vapid_and_backend' },
  { id: 'socivi_webhook', label: 'SOCIVI Scheduler Webhook', category: 'ecosystem', externalVerification: 'requires_webhook_secret' },
  { id: 'tim_tech_hub', label: 'TIM Tech Hub Webhook', category: 'ecosystem', externalVerification: 'requires_webhook_secret' },
] as const;

export function getV5ReleaseFlags(env = process.env) {
  const isProd = String(env.NODE_ENV || '').toLowerCase() === 'production';
  const demoEnvSet = String(env.VISTA_DEMO_MODE || '').toLowerCase() === 'true';
  return {
    v5IntelligenceEngine: true,
    v5PulseAndRadar: true,
    v5TrustAndCompare: true,
    v5GrowthFoundations: true,
    v5CommercialHub: true,
    v5MembershipCatalog: true,
    v5DataApiScaffold: true,
    v6FoundationConsolidated: true,
    v6OwnerSetupWizard: true,
    v6MasterDataConsolidated: true,
    v6AseanMarketsActive: ['VN'],
    marketDataLiveFeedConnected: false,
    demoModeEnabled: !isProd && demoEnvSet,
    autoPublishEnabled: String(env.VISTA_ENABLE_AUTO_PUBLISH || '').toLowerCase() === 'true',
    billingEnabled: String(env.VISTA_ENABLE_BILLING || '').toLowerCase() === 'true',
    backgroundPushVerified: String(env.VISTA_PUSH_BACKEND_VERIFIED || '').toLowerCase() === 'true',
  };
}

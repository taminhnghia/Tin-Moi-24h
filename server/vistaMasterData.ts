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

export function getV5ReleaseFlags(env = process.env) {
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
    v6AseanMarketsActive: ['VN'],
    marketDataLiveFeedConnected: false,
    autoPublishEnabled: String(env.VISTA_ENABLE_AUTO_PUBLISH || '').toLowerCase() === 'true',
    billingEnabled: String(env.VISTA_ENABLE_BILLING || '').toLowerCase() === 'true',
    backgroundPushVerified: String(env.VISTA_PUSH_BACKEND_VERIFIED || '').toLowerCase() === 'true',
  };
}

/**
 * VISTA24 V4.0 — Unified Client Entity Types, 10 Business Radar Templates & CSV Export
 */

export type EntityType =
  | 'source'
  | 'article'
  | 'story'
  | 'event'
  | 'topic'
  | 'organization'
  | 'person'
  | 'location'
  | 'market_indicator'
  | 'citation';

export interface InfoCitationClient {
  articleId: string;
  sourceName: string;
  sourceUrl: string;
  titleVi: string;
  publishedAt: string;
}

export interface InfoEntityRefClient {
  id: string;
  name: string;
  type: 'organization' | 'location' | 'person' | 'topic';
  mentions: number;
}

export interface InfoEventEdgeClient {
  fromId: string;
  toId: string;
  relation: 'mentions' | 'covered_by' | 'occurs_in' | 'related_event';
  evidence: InfoCitationClient[];
}

export interface ClusteredEventClient {
  id: string;
  title: string;
  category: string;
  sourceCount: number;
  articleCount: number;
  firstSeenAt: string;
  latestAt: string;
  summary: string;
  permissionMode: 'metadata_only' | 'excerpt_rss' | 'partner_licensed';
  sources: { name: string; count: number }[];
  citations: InfoCitationClient[];
  entities: InfoEntityRefClient[];
  edges: InfoEventEdgeClient[];
  industries?: string[];
  epistemicNote?: string;
}

export interface PulseTopicClient {
  id: string;
  label: string;
  category: string;
  articleCount: number;
  sourceCount: number;
  recentCount6h: number;
  momentumLabel: 'rising' | 'steady' | 'emerging';
  momentumScore: number;
  scoringExplanation: string;
  regions: string[];
  industries: string[];
  topEntities: string[];
  sampleCitations: InfoCitationClient[];
}

export interface PulseSnapshotClient {
  generatedAt: string;
  articlePoolCount: number;
  methodologyNote: string;
  topics: PulseTopicClient[];
  topEntities: InfoEntityRefClient[];
  stale?: boolean;
  lastFetchedAt?: string | null;
}

export interface BusinessRadarTemplate {
  id: string;
  labelVi: string;
  labelEn: string;
  focusVi: string;
  focusEn: string;
  keywords: string[];
  companies: string[];
  indicators: string[];
  sources: string[];
  reportCadence: 'daily' | 'weekly' | 'monthly';
}

export const BUSINESS_RADAR_TEMPLATES: BusinessRadarTemplate[] = [
  {
    id: 'coffee-agri',
    labelVi: 'Cà phê & Nông sản',
    labelEn: 'Coffee & Agriculture',
    focusVi: 'Giá robusta/arabica, xuất khẩu ĐBSCL/Tây Nguyên, thời tiết & logistics cảng',
    focusEn: 'Robusta/arabica pricing, agri exports, weather risks & port logistics',
    keywords: ['cà phê', 'robusta', 'xuất khẩu', 'gạo', 'nông sản', 'sầu riêng', 'hồ tiêu', 'tây nguyên'],
    companies: ['Trung Nguyên', 'Lộc Trời', 'PAN Group', 'VinaCafé'],
    indicators: ['USD/VND', 'Giá vàng thế giới (tham chiếu)', 'Xăng dầu / vận tải'],
    sources: ['CafeF', 'VnEconomy', 'Báo Chính Phủ', 'BNews'],
    reportCadence: 'daily',
  },
  {
    id: 'fmcg-retail',
    labelVi: 'FMCG & Bán lẻ',
    labelEn: 'Consumer Goods & Retail',
    focusVi: 'Sức mua nội địa, chuỗi cung ứng lạnh, khuyến mãi & mở rộng cửa hàng',
    focusEn: 'Consumer demand, cold-chain supply, retail expansion & margins',
    keywords: ['bán lẻ', 'tiêu dùng', 'siêu thị', 'fmcg', 'sức mua', 'lạm phát', 'cửa hàng'],
    companies: ['Masan', 'WinCommerce', 'MWG', 'Sabeco', 'Vinamilk'],
    indicators: ['CPI / lạm phát (nếu công bố)', 'USD/VND', 'VN-Index'],
    sources: ['CafeF', 'CafeBiz', 'VnExpress', 'VnEconomy'],
    reportCadence: 'weekly',
  },
  {
    id: 'erp-saas',
    labelVi: 'ERP & Phần mềm DN',
    labelEn: 'ERP & Enterprise Software',
    focusVi: 'Chuyển đổi số doanh nghiệp, AI agent, điện toán đám mây & bảo mật dữ liệu',
    focusEn: 'Enterprise digital transformation, AI agents, cloud & data security',
    keywords: ['erp', 'saas', 'chuyển đổi số', 'cloud', 'đám mây', 'bảo mật', 'ai', 'doanh nghiệp'],
    companies: ['FPT', 'MISA', 'Base.vn', 'VNPT', 'Viettel Solutions'],
    indicators: ['VN-Index', 'USD/VND (chi phí cloud)'],
    sources: ['VnEconomy', 'CafeBiz', 'GenK', 'Thanh Niên'],
    reportCadence: 'weekly',
  },
  {
    id: 'digital-office',
    labelVi: 'Văn phòng số & Năng suất',
    labelEn: 'Digital Office & Productivity',
    focusVi: 'Hybrid work, công cụ cộng tác số, thuê văn phòng hạng A/B & vật tư',
    focusEn: 'Hybrid work, collaboration tools, Grade A/B office leasing & supplies',
    keywords: ['văn phòng', 'coworking', 'hybrid', 'làm việc từ xa', 'doanh nghiệp nhỏ', 'năng suất', 'nhân sự'],
    companies: ['Thiên Long', 'Toong', 'CBRE', 'Savills'],
    indicators: ['USD/VND', 'CPI (nếu có dữ liệu)'],
    sources: ['CafeBiz', 'VnEconomy', 'Lao Động', 'Người Lao Động'],
    reportCadence: 'weekly',
  },
  {
    id: 'real-estate',
    labelVi: 'Bất động sản & Căn hộ DV',
    labelEn: 'Real Estate & Serviced Apartments',
    focusVi: 'Tín dụng nhà ở, bảng giá đất, pháp lý dự án, căn hộ dịch vụ & KCN',
    focusEn: 'Housing credit, land valuation, project approvals, serviced apartments & industrial parks',
    keywords: ['bất động sản', 'chung cư', 'căn hộ dịch vụ', 'bảng giá đất', 'lãi suất', 'đất nền', 'khu công nghiệp'],
    companies: ['Vinhomes', 'Novaland', 'Khang Điền', 'Nam Long', 'Đất Xanh'],
    indicators: ['VN-Index', 'Lãi suất ngân hàng (theo nguồn bài báo)'],
    sources: ['CafeF', 'VnExpress', 'Báo Đầu Tư', 'VietNamNet'],
    reportCadence: 'weekly',
  },
  {
    id: 'travel-local',
    labelVi: 'Du lịch & Dịch vụ địa phương',
    labelEn: 'Travel & Local Services',
    focusVi: 'Khách quốc tế, chính sách visa, hàng không nội địa & dịch vụ địa phương',
    focusEn: 'Inbound arrivals, visa rules, domestic aviation & local services',
    keywords: ['du lịch', 'khách sạn', 'visa', 'hàng không', 'nghỉ dưỡng', 'khách quốc tế', 'dịch vụ'],
    companies: ['Vietnam Airlines', 'Vietjet', 'Sun Group', 'Vinpearl'],
    indicators: ['USD/VND', 'EUR/VND'],
    sources: ['VnExpress', 'Tuổi Trẻ', 'Thanh Niên', 'SGGP'],
    reportCadence: 'weekly',
  },
  {
    id: 'b2b-marketplace',
    labelVi: 'Sàn B2B & Thương mại số',
    labelEn: 'B2B Marketplace',
    focusVi: 'Chuỗi cung ứng sỉ, thuế thương mại điện tử, thanh toán doanh nghiệp & fulfillment',
    focusEn: 'Wholesale sourcing, platform tax rules, B2B payments & fulfillment',
    keywords: ['b2b', 'thương mại điện tử', 'shopee', 'tiktok shop', 'xuất nhập khẩu', 'thuế sàn', 'giao hàng'],
    companies: ['Shopee', 'TikTok Shop', 'Tiki', 'GHTK', 'MoMo'],
    indicators: ['USD/VND', 'Thanh toán không tiền mặt'],
    sources: ['CafeBiz', 'VnEconomy', 'Báo Đầu Tư', 'Tuổi Trẻ'],
    reportCadence: 'daily',
  },
  {
    id: 'education-jobs',
    labelVi: 'Giáo dục & Việc làm',
    labelEn: 'Education & Employment',
    focusVi: 'Tuyển dụng kỹ năng AI, đào tạo đại học, thị trường lao động & thu nhập',
    focusEn: 'AI skills hiring, higher education, labor market & wages',
    keywords: ['giáo dục', 'tuyển dụng', 'việc làm', 'đại học', 'đào tạo', 'nhân sự', 'lương'],
    companies: ['TopCV', 'VietnamWorks', 'FPT Education', 'Vinschool'],
    indicators: ['Tỷ lệ thất nghiệp (theo nguồn công bố)'],
    sources: ['VnExpress', 'Tuổi Trẻ', 'Thanh Niên', 'Lao Động'],
    reportCadence: 'weekly',
  },
  {
    id: 'digital-media',
    labelVi: 'Truyền thông số & MXH',
    labelEn: 'Digital Media & Social Platforms',
    focusVi: 'Quảng cáo số, nền tảng video ngắn, bản quyền nội dung & AI tạo sinh',
    focusEn: 'Digital ads, short-form video, content licensing & generative AI',
    keywords: ['truyền thông', 'mạng xã hội', 'quảng cáo số', 'youtube', 'facebook', 'tiktok', 'bản quyền'],
    companies: ['Meta', 'Google', 'ByteDance', 'VNG', 'VCCorp'],
    indicators: ['USD/VND'],
    sources: ['GenK', 'CafeBiz', 'VnExpress', 'VietNamNet'],
    reportCadence: 'daily',
  },
  {
    id: 'manufacturing-supply',
    labelVi: 'Sản xuất & Chuỗi cung ứng',
    labelEn: 'Manufacturing & Supply Chains',
    focusVi: 'FDI nhà máy, bán dẫn, cước container, cảng biển, đường sắt & thuế quan',
    focusEn: 'Factory FDI, semiconductors, container rates, seaports, rail & tariffs',
    keywords: ['sản xuất', 'nhà máy', 'logistics', 'cảng biển', 'container', 'chuỗi cung ứng', 'thuế quan', 'fdi'],
    companies: ['Gemadept', 'VIMC', 'Hòa Phát', 'Samsung Việt Nam', 'Viettel Post'],
    indicators: ['USD/VND', 'Giá năng lượng (theo nguồn bài báo)'],
    sources: ['Báo Đầu Tư', 'VnEconomy', 'BNews', 'VnExpress'],
    reportCadence: 'daily',
  },
];

export function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildCsvDocument(headers: string[], rows: unknown[][]): string {
  const headLine = headers.map(escapeCsvCell).join(',');
  const bodyLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  return `\uFEFF${[headLine, ...bodyLines].join('\n')}`;
}

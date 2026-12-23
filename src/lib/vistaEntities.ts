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
    labelEn: 'FMCG & Retail',
    focusVi: 'Sức mua nội địa, chuỗi cung ứng lạnh, khuyến mãi & mở rộng cửa hàng',
    focusEn: 'Consumer demand, cold-chain supply, retail expansion & margins',
    keywords: ['bán lẻ', 'tiêu dùng', 'siêu thị', 'fmcg', 'sức mua', 'lạm phát', 'cửa hàng'],
    companies: ['Masan', 'WinCommerce', 'MWG', 'Sabeco', 'Vinamilk'],
    indicators: ['CPI / lạm phát (nếu công bố)', 'USD/VND', 'VN-Index'],
    sources: ['CafeF', 'CafeBiz', 'VnExpress', 'VnEconomy'],
    reportCadence: 'weekly',
  },
  {
    id: 'ecommerce',
    labelVi: 'Thương mại điện tử',
    labelEn: 'E-commerce',
    focusVi: 'Chính sách thuế sàn TMĐT, livestream, giao hàng nhanh & thanh toán số',
    focusEn: 'Platform tax policy, livestream retail, last-mile fulfillment & digital pay',
    keywords: ['thương mại điện tử', 'shopee', 'tiktok shop', 'lazada', 'livestream', 'thuế sàn', 'shipper'],
    companies: ['Shopee', 'TikTok Shop', 'Tiki', 'GHTK', 'MoMo'],
    indicators: ['USD/VND', 'Thanh toán không tiền mặt'],
    sources: ['CafeBiz', 'GenK', 'VnEconomy', 'Tuổi Trẻ'],
    reportCadence: 'daily',
  },
  {
    id: 'erp-saas',
    labelVi: 'ERP & SaaS',
    labelEn: 'ERP & SaaS',
    focusVi: 'Chuyển đổi số doanh nghiệp, AI agent, điện toán đám mây & bảo mật dữ liệu',
    focusEn: 'Enterprise digital transformation, AI agents, cloud & data security',
    keywords: ['erp', 'saas', 'chuyển đổi số', 'cloud', 'đám mây', 'bảo mật', 'ai', 'doanh nghiệp'],
    companies: ['FPT', 'MISA', 'Base.vn', 'VNPT', 'Viettel Solutions'],
    indicators: ['VN-Index', 'USD/VND (chi phí cloud)'],
    sources: ['VnEconomy', 'CafeBiz', 'GenK', 'Thanh Niên'],
    reportCadence: 'weekly',
  },
  {
    id: 'real-estate',
    labelVi: 'Bất động sản',
    labelEn: 'Real Estate',
    focusVi: 'Tín dụng nhà ở, bảng giá đất, pháp lý dự án, nhà ở xã hội & KCN',
    focusEn: 'Housing credit, land valuation, project approvals, social housing & industrial parks',
    keywords: ['bất động sản', 'chung cư', 'nhà ở', 'bảng giá đất', 'lãi suất', 'đất nền', 'khu công nghiệp'],
    companies: ['Vinhomes', 'Novaland', 'Khang Điền', 'Nam Long', 'Đất Xanh'],
    indicators: ['VN-Index', 'Lãi suất ngân hàng (theo nguồn bài báo)'],
    sources: ['CafeF', 'VnExpress', 'Báo Đầu Tư', 'VietNamNet'],
    reportCadence: 'weekly',
  },
  {
    id: 'tourism-hospitality',
    labelVi: 'Du lịch & Lưu trú',
    labelEn: 'Tourism & Hospitality',
    focusVi: 'Khách quốc tế, chính sách visa, hàng không nội địa & công suất phòng',
    focusEn: 'Inbound arrivals, visa rules, domestic aviation & hotel occupancy',
    keywords: ['du lịch', 'khách sạn', 'visa', 'hàng không', 'nghỉ dưỡng', 'khách quốc tế', 'vé máy bay'],
    companies: ['Vietnam Airlines', 'Vietjet', 'Sun Group', 'Vinpearl'],
    indicators: ['USD/VND', 'EUR/VND'],
    sources: ['VnExpress', 'Tuổi Trẻ', 'Thanh Niên', 'SGGP'],
    reportCadence: 'weekly',
  },
  {
    id: 'office-services',
    labelVi: 'Thiết bị & Dịch vụ Văn phòng',
    labelEn: 'Office Products & Services',
    focusVi: 'Mô hình hybrid work, thuê văn phòng hạng A/B, thiết bị in & vật tư',
    focusEn: 'Hybrid work trends, Grade A/B office leasing, printing & workspace supply',
    keywords: ['văn phòng', 'coworking', 'hybrid', 'làm việc từ xa', 'doanh nghiệp nhỏ', 'nhân sự', 'tuyển dụng'],
    companies: ['Thiên Long', 'Toong', 'CBRE', 'Savills'],
    indicators: ['USD/VND', 'CPI (nếu có dữ liệu)'],
    sources: ['CafeBiz', 'VnEconomy', 'Lao Động', 'Người Lao Động'],
    reportCadence: 'monthly',
  },
  {
    id: 'technology',
    labelVi: 'Công nghệ & Bán dẫn',
    labelEn: 'Technology & Semiconductors',
    focusVi: 'Chip bán dẫn, trung tâm dữ liệu AI, viễn thông 5G & an ninh mạng',
    focusEn: 'Semiconductors, AI data centers, 5G telecom & cybersecurity',
    keywords: ['bán dẫn', 'chip', 'trí tuệ nhân tạo', 'ai', '5g', 'data center', 'an ninh mạng', 'nvidia'],
    companies: ['FPT', 'Viettel', 'NVIDIA', 'Intel', 'Apple', 'Google'],
    indicators: ['USD/VND', 'VN-Index'],
    sources: ['VnExpress', 'GenK', 'CafeBiz', 'VietnamPlus'],
    reportCadence: 'daily',
  },
  {
    id: 'finance',
    labelVi: 'Tài chính & Ngân hàng',
    labelEn: 'Finance & Banking',
    focusVi: 'Lãi suất điều hành, tỷ giá, tăng trưởng tín dụng, trái phiếu & chứng khoán',
    focusEn: 'Policy rates, FX, credit growth, corporate bonds & equities',
    keywords: ['ngân hàng', 'lãi suất', 'tỷ giá', 'tín dụng', 'chứng khoán', 'vn-index', 'trái phiếu', 'fed'],
    companies: ['Vietcombank', 'BIDV', 'Techcombank', 'VPBank', 'SSI'],
    indicators: ['VN-Index', 'USD/VND', 'EUR/VND', 'Giá vàng thế giới'],
    sources: ['CafeF', 'Vietstock', 'VnEconomy', 'Tin Nhanh Chứng Khoán'],
    reportCadence: 'daily',
  },
  {
    id: 'logistics',
    labelVi: 'Logistics & Vận tải',
    labelEn: 'Logistics & Supply Chain',
    focusVi: 'Cước container, cảng biển, đường sắt tốc độ cao, kho bãi & thuế quan',
    focusEn: 'Container rates, seaports, rail infrastructure, warehousing & tariffs',
    keywords: ['logistics', 'cảng biển', 'container', 'vận tải', 'xuất nhập khẩu', 'chuỗi cung ứng', 'cao tốc'],
    companies: ['Gemadept', 'VIMC', 'Viettel Post', 'VNPost', 'Maersk'],
    indicators: ['USD/VND', 'Giá dầu / xăng (theo nguồn bài báo)'],
    sources: ['Báo Đầu Tư', 'VnEconomy', 'BNews', 'VnExpress'],
    reportCadence: 'weekly',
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

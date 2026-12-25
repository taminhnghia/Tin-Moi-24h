/* -------------------------------------------------------------------------- */
/* VISTA24 V5.8 — Reusable Bilingual Newsroom Content Templates (11 Types)    */
/* Enforces citation attribution, fact-check checklist, and sponsored labels. */
/* -------------------------------------------------------------------------- */

export type ContentTemplateId =
  | 'breaking_news'
  | 'daily_brief'
  | 'business_news'
  | 'industry_report'
  | 'market_report'
  | 'explainer'
  | 'interview'
  | 'editorial_analysis'
  | 'research_report'
  | 'weekly_review'
  | 'monthly_outlook';

export interface NewsroomContentTemplate {
  id: ContentTemplateId;
  nameVi: string;
  nameEn: string;
  defaultCategory: string;
  minVerifiedCitations: number;
  requiresHumanApproval: true;
  sectionsVi: string[];
  sectionsEn: string[];
  checklist: string[];
  disclosureNoteVi: string;
  disclosureNoteEn: string;
}

export const NEWSROOM_CONTENT_TEMPLATES: NewsroomContentTemplate[] = [
  {
    id: 'breaking_news',
    nameVi: 'Tin nóng',
    nameEn: 'Breaking News',
    defaultCategory: 'thoi-su',
    minVerifiedCitations: 2,
    requiresHumanApproval: true,
    sectionsVi: ['Tóm tắt sự kiện (5W1H)', 'Diễn biến xác thực', 'Phản hồi chính thức', 'Nguồn dẫn'],
    sectionsEn: ['Event Summary (5W1H)', 'Verified Updates', 'Official Response', 'Sources'],
    checklist: ['Xác minh từ ít nhất 2 nguồn độc lập', 'Phân biệt thông tin xác nhận và đang cập nhật', 'Ghi rõ thời gian cập nhật'],
    disclosureNoteVi: 'Nội dung tổng hợp & biên tập bởi VISTA24 có dẫn nguồn công khai.',
    disclosureNoteEn: 'Compiled and edited by VISTA24 with public source attribution.',
  },
  {
    id: 'daily_brief',
    nameVi: 'Bản tin nhanh hàng ngày',
    nameEn: 'Daily Brief',
    defaultCategory: 'kinh-doanh',
    minVerifiedCitations: 3,
    requiresHumanApproval: true,
    sectionsVi: ['3 điểm nhấn hôm nay', 'Kinh tế & Thị trường', 'Công nghệ & AI', 'Lịch sự kiện cần chú ý'],
    sectionsEn: ['Top 3 Highlights', 'Economy & Markets', 'Technology & AI', 'Watchlist Events'],
    checklist: ['Liên kết tới bài gốc uy tín', 'Không đưa số liệu giá chưa xác minh', 'Giữ tóm tắt súc tích dưới 3 phút đọc'],
    disclosureNoteVi: 'Bản tin tổng hợp định kỳ — không phải khuyến nghị đầu tư.',
    disclosureNoteEn: 'Scheduled intelligence brief — not investment advice.',
  },
  {
    id: 'business_news',
    nameVi: 'Tin doanh nghiệp',
    nameEn: 'Business News',
    defaultCategory: 'kinh-doanh',
    minVerifiedCitations: 1,
    requiresHumanApproval: true,
    sectionsVi: ['Thông tin chính', 'Tác động ngành', 'Bối cảnh cạnh tranh', 'Số liệu có dẫn nguồn'],
    sectionsEn: ['Key Development', 'Industry Impact', 'Competitive Context', 'Attributed Figures'],
    checklist: ['Ghi rõ công ty / đơn vị công bố', 'Gắn nhãn Tài trợ nếu có yếu tố thương mại'],
    disclosureNoteVi: 'Thông tin doanh nghiệp được dẫn nguồn chính thức hoặc báo chí uy tín.',
    disclosureNoteEn: 'Business reporting attributed to official disclosures or verified press.',
  },
  {
    id: 'industry_report',
    nameVi: 'Báo cáo ngành',
    nameEn: 'Industry Report',
    defaultCategory: 'kinh-doanh',
    minVerifiedCitations: 3,
    requiresHumanApproval: true,
    sectionsVi: ['Tổng quan ngành', 'Động lực tăng trưởng', 'Rủi ro & Pháp lý', 'Cơ hội cho doanh nghiệp'],
    sectionsEn: ['Sector Overview', 'Growth Drivers', 'Risks & Regulation', 'Business Opportunities'],
    checklist: ['Tách bạch dữ kiện thực tế và nhận định', 'Nêu rõ phạm vi thời gian dữ liệu'],
    disclosureNoteVi: 'Phân tích ngành dựa trên dữ liệu công khai có dẫn nguồn.',
    disclosureNoteEn: 'Sector analysis grounded in attributed public data.',
  },
  {
    id: 'market_report',
    nameVi: 'Báo cáo thị trường',
    nameEn: 'Market Report',
    defaultCategory: 'tai-chinh',
    minVerifiedCitations: 2,
    requiresHumanApproval: true,
    sectionsVi: ['Bức tranh vĩ mô', 'Chủ đề hàng hóa / tỷ giá', 'Độ trễ dữ liệu', 'Tài liệu tham khảo'],
    sectionsEn: ['Macro Snapshot', 'Commodities / FX Drivers', 'Data Latency Notice', 'References'],
    checklist: ['Cảnh báo rõ nếu dữ liệu có độ trễ', 'Tuyệt đối không tự bịa bảng giá'],
    disclosureNoteVi: 'Không thay thế tư vấn tài chính hoặc dữ liệu giao dịch thời gian thực.',
    disclosureNoteEn: 'Not financial advice or real-time licensed market data.',
  },
  {
    id: 'explainer',
    nameVi: 'Giải thích chuyên sâu',
    nameEn: 'Explainer',
    defaultCategory: 'cong-nghe',
    minVerifiedCitations: 2,
    requiresHumanApproval: true,
    sectionsVi: ['Chuyện gì đang xảy ra?', 'Vì sao quan trọng?', 'Tác động đến người dân / doanh nghiệp', 'Câu hỏi thường gặp'],
    sectionsEn: ['What Happened?', 'Why It Matters', 'Real-World Impact', 'FAQ'],
    checklist: ['Ngôn ngữ dễ hiểu, trung lập', 'Có liên kết tài liệu gốc'],
    disclosureNoteVi: 'Bài giải thích nền tảng giúp độc giả nắm bối cảnh nhanh.',
    disclosureNoteEn: 'Background explainer designed for clear, neutral context.',
  },
  {
    id: 'interview',
    nameVi: 'Phỏng vấn / Đối thoại',
    nameEn: 'Interview',
    defaultCategory: 'kinh-doanh',
    minVerifiedCitations: 1,
    requiresHumanApproval: true,
    sectionsVi: ['Giới thiệu nhân vật', 'Bối cảnh cuộc trao đổi', 'Hỏi & Đáp chính', 'Ghi chú biên tập'],
    sectionsEn: ['Guest Profile', 'Context', 'Key Q&A', 'Editor Note'],
    checklist: ['Xác nhận trích dẫn với nhân vật trước khi xuất bản', 'Nêu rõ quan điểm thuộc về người trả lời'],
    disclosureNoteVi: 'Quan điểm trong bài phỏng vấn phản ánh góc nhìn của nhân vật.',
    disclosureNoteEn: 'Views expressed reflect those of the interviewee.',
  },
  {
    id: 'editorial_analysis',
    nameVi: 'Phân tích & Góc nhìn',
    nameEn: 'Editorial Analysis',
    defaultCategory: 'thoi-su',
    minVerifiedCitations: 2,
    requiresHumanApproval: true,
    sectionsVi: ['Luận điểm trung tâm', 'Bằng chứng & Nguồn dẫn', 'Góc nhìn đối lập', 'Kết luận mở'],
    sectionsEn: ['Central Thesis', 'Evidence & Citations', 'Counter-Perspective', 'Outlook'],
    checklist: ['Gắn nhãn rõ ràng: Phân tích / Nhận định', 'Nêu đủ góc nhìn cân bằng'],
    disclosureNoteVi: 'Góc nhìn biên tập — tách biệt rõ ràng với tin tường thuật thuần túy.',
    disclosureNoteEn: 'Editorial analysis — clearly distinguished from straight news reporting.',
  },
  {
    id: 'research_report',
    nameVi: 'Báo cáo nghiên cứu',
    nameEn: 'Research Report',
    defaultCategory: 'khoa-hoc',
    minVerifiedCitations: 4,
    requiresHumanApproval: true,
    sectionsVi: ['Tóm tắt điều hành', 'Phương pháp & Phạm vi', 'Phát hiện chính', 'Danh mục trích dẫn'],
    sectionsEn: ['Executive Summary', 'Methodology & Scope', 'Key Findings', 'Citations'],
    checklist: ['Mọi con số đều có nguồn kiểm chứng', 'Kiểm tra giới hạn mẫu dữ liệu'],
    disclosureNoteVi: 'Báo cáo nghiên cứu nội bộ VISTA24 có ghi rõ phương pháp và trích dẫn.',
    disclosureNoteEn: 'VISTA24 research report with documented methodology and citations.',
  },
  {
    id: 'weekly_review',
    nameVi: 'Tổng kết tuần',
    nameEn: 'Weekly Review',
    defaultCategory: 'the-gioi',
    minVerifiedCitations: 4,
    requiresHumanApproval: true,
    sectionsVi: ['Sự kiện nổi bật trong tuần', 'Xu hướng kinh doanh', 'Bài viết Original tiêu biểu', 'Chuẩn bị cho tuần tới'],
    sectionsEn: ['Key Events This Week', 'Business Trends', 'Featured Originals', 'Looking Ahead'],
    checklist: ['Kiểm tra lại độ chính xác của các cập nhật cuối tuần'],
    disclosureNoteVi: 'Tổng hợp biên tập hàng tuần của VISTA24.',
    disclosureNoteEn: 'Weekly editorial digest by VISTA24.',
  },
  {
    id: 'monthly_outlook',
    nameVi: 'Triển vọng tháng',
    nameEn: 'Monthly Outlook',
    defaultCategory: 'kinh-doanh',
    minVerifiedCitations: 4,
    requiresHumanApproval: true,
    sectionsVi: ['Tín hiệu nổi bật tháng qua', 'Biến số tháng tới', 'Rủi ro & Kịch bản theo dõi', 'Nguồn tham khảo'],
    sectionsEn: ['Last Month Signals', 'Variables Ahead', 'Risks & Scenarios', 'References'],
    checklist: ['Gắn nhãn dự báo / ước tính rõ ràng', 'Không trình bày kịch bản như sự thật chắc chắn'],
    disclosureNoteVi: 'Triển vọng mang tính tham khảo định hướng — phân biệt rõ dự báo và dữ kiện.',
    disclosureNoteEn: 'Forward-looking outlook — clearly distinguishes forecasts from facts.',
  },
];

export function listNewsroomTemplates(): NewsroomContentTemplate[] {
  return NEWSROOM_CONTENT_TEMPLATES;
}

export function getNewsroomTemplateById(id: string): NewsroomContentTemplate | null {
  return NEWSROOM_CONTENT_TEMPLATES.find((t) => t.id === id) || null;
}

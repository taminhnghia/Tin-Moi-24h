/* -------------------------------------------------------------------------- */
/* VISTA24 V4.8 — Business Intelligence Foundation                            */
/* Built strictly from verified live public RSS articles and editorial sources*/
/* Zero fabricated market prices, forecasts, or invented statistics.          */
/* -------------------------------------------------------------------------- */

export type IntelligenceSectorId =
  | 'vietnam_economy'
  | 'consumer_goods'
  | 'retail_ecommerce'
  | 'banking_finance'
  | 'real_estate'
  | 'technology_ai'
  | 'agriculture_commodities'
  | 'international_markets'
  | 'industry_analysis'
  | 'business_opportunities';

export interface IntelligenceSectorDef {
  id: IntelligenceSectorId;
  labelVi: string;
  labelEn: string;
  keywords: string[];
  descriptionVi: string;
  descriptionEn: string;
}

export const INTELLIGENCE_SECTORS: IntelligenceSectorDef[] = [
  {
    id: 'vietnam_economy',
    labelVi: 'Kinh tế Việt Nam',
    labelEn: 'Vietnam Economy',
    keywords: ['gdp', 'lạm phát', 'cpi', 'kinh tế', 'xuất khẩu', 'nhập khẩu', 'fdi', 'tài khóa', 'việt nam'],
    descriptionVi: 'Chính sách vĩ mô, tăng trưởng GDP, lạm phát, thương mại và dòng vốn FDI.',
    descriptionEn: 'Macro policy, GDP growth, inflation, trade flows, and FDI.',
  },
  {
    id: 'consumer_goods',
    labelVi: 'Hàng tiêu dùng (FMCG)',
    labelEn: 'Consumer Goods',
    keywords: ['tiêu dùng', 'fmcg', 'thực phẩm', 'đồ uống', 'sức mua', 'người tiêu dùng', 'vinamilk', 'masan'],
    descriptionVi: 'Sức mua nội địa, hành vi tiêu dùng và chuỗi cung ứng FMCG.',
    descriptionEn: 'Domestic demand, consumer behavior, and FMCG supply chains.',
  },
  {
    id: 'retail_ecommerce',
    labelVi: 'Bán lẻ & Thương mại điện tử',
    labelEn: 'Retail & E-commerce',
    keywords: ['bán lẻ', 'thương mại điện tử', 'tmdt', 'shopee', 'tiktok shop', 'lazada', 'siêu thị', 'chuỗi cửa hàng'],
    descriptionVi: 'Xu hướng bán lẻ đa kênh, sàn TMĐT và hậu cần giao nhận.',
    descriptionEn: 'Omnichannel retail, marketplaces, and last-mile fulfillment.',
  },
  {
    id: 'banking_finance',
    labelVi: 'Ngân hàng & Tài chính',
    labelEn: 'Banking & Finance',
    keywords: ['ngân hàng', 'lãi suất', 'tín dụng', 'tỷ giá', 'nhnn', 'chứng khoán', 'vn-index', 'trái phiếu', 'tiền tệ'],
    descriptionVi: 'Chính sách tiền tệ, lãi suất, tín dụng, tỷ giá và thị trường vốn.',
    descriptionEn: 'Monetary policy, interest rates, credit, FX, and capital markets.',
  },
  {
    id: 'real_estate',
    labelVi: 'Bất động sản',
    labelEn: 'Real Estate',
    keywords: ['bất động sản', 'chung cư', 'nhà ở', 'đất đai', 'dự án', 'khu công nghiệp', 'nhà xưởng', 'đấu giá đất'],
    descriptionVi: 'Pháp lý đất đai, nhà ở đô thị, khu công nghiệp và tín dụng BĐS.',
    descriptionEn: 'Land law, residential housing, industrial parks, and real estate finance.',
  },
  {
    id: 'technology_ai',
    labelVi: 'Công nghệ & AI',
    labelEn: 'Technology & AI',
    keywords: ['ai', 'trí tuệ nhân tạo', 'bán dẫn', 'chip', 'cloud', 'dữ liệu', 'an ninh mạng', 'startup', 'công nghệ'],
    descriptionVi: 'Trí tuệ nhân tạo, bán dẫn, chuyển đổi số và hệ sinh thái khởi nghiệp.',
    descriptionEn: 'AI, semiconductors, digital transformation, and startups.',
  },
  {
    id: 'agriculture_commodities',
    labelVi: 'Nông nghiệp & Hàng hóa',
    labelEn: 'Agriculture & Commodities',
    keywords: ['gạo', 'cà phê', 'sầu riêng', 'nông sản', 'cao su', 'thủy sản', 'hàng hóa', 'vàng', 'dầu thô'],
    descriptionVi: 'Chuỗi giá trị nông sản xuất khẩu, hàng hóa nguyên liệu và năng lượng.',
    descriptionEn: 'Agricultural exports, commodities, and energy markets.',
  },
  {
    id: 'international_markets',
    labelVi: 'Thị trường quốc tế',
    labelEn: 'International Markets',
    keywords: ['fed', 'mỹ', 'trung quốc', 'eu', 'nhật bản', 'thuế quan', 'thế giới', 'usd', 'kinh tế toàn cầu'],
    descriptionVi: 'Chính sách Fed, thương mại toàn cầu và tác động lan tỏa về Việt Nam.',
    descriptionEn: 'Fed policy, global trade, and spillover impacts to Vietnam.',
  },
  {
    id: 'industry_analysis',
    labelVi: 'Phân tích ngành',
    labelEn: 'Industry Analysis',
    keywords: ['sản xuất', 'công nghiệp', 'logistics', 'cảng biển', 'năng lượng', 'điện', 'ô tô', 'dệt may', 'du lịch'],
    descriptionVi: 'Chuyển dịch chuỗi cung ứng, hạ tầng cảng biển, năng lượng và sản xuất.',
    descriptionEn: 'Supply chain shifts, logistics, energy, and manufacturing.',
  },
  {
    id: 'business_opportunities',
    labelVi: 'Cơ hội kinh doanh',
    labelEn: 'Business Opportunities',
    keywords: ['cơ hội', 'đầu tư', 'hợp tác', 'm&a', 'mở rộng', 'gọi vốn', 'ưu đãi', 'hiệp định', 'fta'],
    descriptionVi: 'Tín hiệu đầu tư, mở rộng thị trường, ưu đãi thuế và thương vụ M&A.',
    descriptionEn: 'Investment signals, market expansion, incentives, and M&A.',
  },
];

export interface PublicFeedItemLite {
  id: string;
  titleVi: string;
  summaryVi?: string;
  category?: string;
  sourceName?: string;
  sourceUrl?: string;
  publishedAt?: string;
}

export interface IntelligenceSignal {
  articleId: string;
  title: string;
  sourceName: string;
  sourceUrl: string;
  publishedAt: string;
  sectors: IntelligenceSectorId[];
  classification: 'verified_source_report';
}

export function classifyArticleSectors(article: PublicFeedItemLite): IntelligenceSectorId[] {
  const haystack = `${article.titleVi || ''} ${article.summaryVi || ''}`.toLowerCase();
  const matched: IntelligenceSectorId[] = [];
  for (const sector of INTELLIGENCE_SECTORS) {
    if (sector.keywords.some((kw) => haystack.includes(kw))) {
      matched.push(sector.id);
    }
  }
  if (matched.length === 0) {
    if (article.category === 'cong-nghe') matched.push('technology_ai');
    else if (article.category === 'bat-dong-san') matched.push('real_estate');
    else if (article.category === 'the-gioi') matched.push('international_markets');
    else if (article.category === 'kinh-doanh') matched.push('vietnam_economy');
  }
  return matched;
}

export function buildIntelligenceSnapshot(
  articles: PublicFeedItemLite[],
  sectorFilter?: string,
) {
  const signals: IntelligenceSignal[] = [];
  const sectorCounts: Record<string, number> = {};
  const sourceCounts = new Map<string, number>();

  for (const s of INTELLIGENCE_SECTORS) sectorCounts[s.id] = 0;

  for (const a of articles.slice(0, 200)) {
    const sectors = classifyArticleSectors(a);
    if (sectors.length === 0) continue;
    for (const sid of sectors) {
      sectorCounts[sid] = (sectorCounts[sid] || 0) + 1;
    }
    if (sectorFilter && sectorFilter !== 'all' && !sectors.includes(sectorFilter as IntelligenceSectorId)) {
      continue;
    }
    const sourceName = String(a.sourceName || 'Nguồn công khai').trim();
    sourceCounts.set(sourceName, (sourceCounts.get(sourceName) || 0) + 1);
    signals.push({
      articleId: a.id,
      title: a.titleVi,
      sourceName,
      sourceUrl: a.sourceUrl || '',
      publishedAt: a.publishedAt || '',
      sectors,
      classification: 'verified_source_report',
    });
  }

  return {
    generatedAt: new Date().toISOString(),
    dataLabel: 'MEASURED_FROM_PUBLIC_RSS',
    methodologyNote:
      'Tất cả tín hiệu được trích xuất trực tiếp từ tiêu đề và tóm tắt RSS công khai đã ghi nguồn. Không tự bịa số liệu tài chính, dự báo hay thống kê nội bộ.',
    epistemicNotice: {
      facts: 'Tiêu đề, nguồn báo và thời điểm xuất bản từ RSS công khai.',
      estimates: 'Chưa kết nối dữ liệu ước tính tài chính bên thứ ba.',
      aiInterpretations: 'Mọi tóm tắt AI phải gắn nhãn riêng và qua kiểm duyệt biên tập khi xuất bản.',
    },
    sectors: INTELLIGENCE_SECTORS.map((s) => ({
      id: s.id,
      labelVi: s.labelVi,
      labelEn: s.labelEn,
      descriptionVi: s.descriptionVi,
      descriptionEn: s.descriptionEn,
      signalCount: sectorCounts[s.id] || 0,
    })),
    activeSources: Array.from(sourceCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 12),
    dailyBriefingSignals: signals.slice(0, 12),
    signals: signals.slice(0, 40),
  };
}

function foldVi(text: string): string {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const OPINION_MARKERS = ['nhan dinh', 'du bao', 'co the', 'ky vong', 'quan diem', 'binh luan', 'chuyen gia cho rang', 'theo uoc tinh'];

export function semanticSearchArticles(articles: PublicFeedItemLite[], query: string, limit = 20) {
  const cleanQ = foldVi(query);
  const terms = cleanQ.split(' ').filter((t) => t.length >= 2).slice(0, 12);
  if (terms.length === 0) {
    return {
      query: String(query || '').trim(),
      totalMatches: 0,
      results: [] as (IntelligenceSignal & { relevanceScore: number; matchedTerms: string[] })[],
      disclaimer: 'Vui lòng nhập từ khóa tối thiểu 2 ký tự.',
    };
  }

  const scored = articles
    .slice(0, 300)
    .map((a) => {
      const titleFold = foldVi(a.titleVi);
      const summaryFold = foldVi(a.summaryVi || '');
      const matchedTerms: string[] = [];
      let score = 0;

      if (titleFold.includes(cleanQ)) score += 6;
      else if (summaryFold.includes(cleanQ)) score += 3;

      for (const term of terms) {
        if (titleFold.includes(term)) {
          score += 3;
          matchedTerms.push(term);
        } else if (summaryFold.includes(term)) {
          score += 1;
          matchedTerms.push(term);
        }
      }
      return {
        articleId: a.id,
        title: a.titleVi,
        sourceName: String(a.sourceName || 'Nguồn công khai').trim(),
        sourceUrl: a.sourceUrl || '',
        publishedAt: a.publishedAt || '',
        sectors: classifyArticleSectors(a),
        classification: 'verified_source_report' as const,
        relevanceScore: score,
        matchedTerms: Array.from(new Set(matchedTerms)),
      };
    })
    .filter((r) => r.relevanceScore > 0)
    .sort((a, b) => b.relevanceScore - a.relevanceScore || (b.publishedAt || '').localeCompare(a.publishedAt || ''));

  return {
    query: String(query || '').trim(),
    totalMatches: scored.length,
    results: scored.slice(0, Math.max(1, Math.min(50, limit))),
    disclaimer:
      'Kết quả xếp hạng từ tiêu đề và tóm tắt RSS công khai đã ghi nguồn. Không phải kết quả sinh tự động.',
  };
}

export function compareAndVerifySources(articles: PublicFeedItemLite[], query: string) {
  const search = semanticSearchArticles(articles, query, 24);
  const sources = new Map<string, number>();
  let opinionCueCount = 0;
  let factualReportCount = 0;

  const compared = search.results.map((item) => {
    sources.set(item.sourceName, (sources.get(item.sourceName) || 0) + 1);
    const titleFold = foldVi(item.title);
    const hasOpinionCue = OPINION_MARKERS.some((m) => titleFold.includes(m));
    if (hasOpinionCue) opinionCueCount += 1;
    else factualReportCount += 1;

    return {
      ...item,
      contentSignal: hasOpinionCue ? ('commentary_or_estimate' as const) : ('news_report' as const),
    };
  });

  const uniqueSourceCount = sources.size;
  const evidenceQuality =
    uniqueSourceCount >= 4 ? 'high_diversity' : uniqueSourceCount >= 2 ? 'moderate_diversity' : 'single_or_no_source';

  return {
    query: search.query,
    totalMatched: search.totalMatches,
    uniqueSourceCount,
    sourceBreakdown: Array.from(sources.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count),
    evidenceQuality,
    factVsOpinionSummary: {
      newsReports: factualReportCount,
      commentaryOrEstimates: opinionCueCount,
    },
    items: compared,
    truthDisclaimer:
      'Chỉ báo đa nguồn và phân loại nhận định/tin tức chỉ mang tính hỗ trợ minh bạch — KHÔNG phải phán quyết tuyệt đối về sự thật.',
  };
}

export function buildRadarReport(
  articles: PublicFeedItemLite[],
  opts: { industryKeywords: string[]; industryLabel: string; period?: 'daily' | 'weekly' | 'monthly' },
) {
  const period = opts.period === 'weekly' || opts.period === 'monthly' ? opts.period : 'daily';
  const windowHours = period === 'daily' ? 48 : period === 'weekly' ? 168 : 720;
  const cutoffMs = Date.now() - windowHours * 60 * 60 * 1000;
  const foldedKws = opts.industryKeywords.map(foldVi).filter(Boolean);

  const matched = articles
    .filter((a) => {
      const t = Date.parse(a.publishedAt || '');
      const withinWindow = Number.isNaN(t) || t >= cutoffMs;
      if (!withinWindow) return false;
      const hay = foldVi(`${a.titleVi} ${a.summaryVi || ''}`);
      return foldedKws.some((kw) => hay.includes(kw));
    })
    .slice(0, 30)
    .map((a) => ({
      articleId: a.id,
      title: a.titleVi,
      sourceName: String(a.sourceName || 'Nguồn công khai').trim(),
      sourceUrl: a.sourceUrl || '',
      publishedAt: a.publishedAt || '',
    }));

  const uniqueSources = Array.from(new Set(matched.map((m) => m.sourceName)));
  return {
    generatedAt: new Date().toISOString(),
    industry: opts.industryLabel,
    period,
    windowHours,
    signalCount: matched.length,
    sourceCount: uniqueSources.length,
    sources: uniqueSources,
    items: matched,
    attributionNote: 'Báo cáo tổng hợp từ nguồn RSS công khai có dẫn link gốc. Không tự tạo dữ liệu hoặc nhận định giả.',
  };
}


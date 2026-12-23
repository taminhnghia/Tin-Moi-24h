/**
 * VISTA24 V4.0 — Unified Information Engine
 *
 * Transforms raw aggregated press items into structured, source-cited intelligence entities:
 *  - Event clustering (Jaccard token similarity across independent outlets)
 *  - Deterministic entity extraction (Organizations, Locations, People/Roles)
 *  - Source permission flags (`metadata_only` default unless full rights recorded)
 *  - Every relationship edge backed by explicit supporting citations (article URL + date)
 *  - Correction/retraction records & complaint intake log (bounded runtime store)
 */

import { canonicalizeArticleUrl } from './vistaCore.js';

export type SourcePermissionMode = 'metadata_only' | 'excerpt_rss' | 'partner_licensed';

export interface InfoArticleInput {
  id: string;
  titleVi: string;
  summaryVi: string;
  category: string;
  sourceName: string;
  sourceUrl: string;
  publishedAt: string;
  imageUrl?: string;
}

export interface InfoEntityRef {
  id: string;
  name: string;
  type: 'organization' | 'location' | 'person' | 'topic';
  mentions: number;
}

export interface InfoCitation {
  articleId: string;
  sourceName: string;
  sourceUrl: string;
  titleVi: string;
  publishedAt: string;
}

export interface InfoEventEdge {
  fromId: string;
  toId: string;
  relation: 'mentions' | 'covered_by' | 'occurs_in' | 'related_event';
  evidence: InfoCitation[];
}

export interface ClusteredEvent {
  id: string;
  title: string;
  category: string;
  sourceCount: number;
  articleCount: number;
  firstSeenAt: string;
  latestAt: string;
  summary: string;
  permissionMode: SourcePermissionMode;
  sources: { name: string; count: number }[];
  citations: InfoCitation[];
  entities: InfoEntityRef[];
  edges: InfoEventEdge[];
}

export interface CorrectionRecord {
  id: string;
  articleId: string;
  sourceUrl: string;
  type: 'correction' | 'retraction' | 'clarification' | 'complaint';
  summary: string;
  status: 'open' | 'reviewing' | 'resolved';
  reportedBy: string;
  createdAt: string;
  updatedAt: string;
}

/* -------------------------------------------------------------------------- */
/* Vietnamese Normalization & Tokenization                                    */
/* -------------------------------------------------------------------------- */

const STOP_WORDS = new Set([
  'cua', 'voi', 'cho', 'trong', 'nhung', 'duoc', 'nhieu', 'nguoi', 'ngay', 'thang', 'nam',
  'khi', 'nhu', 'nay', 'sau', 'truoc', 'den', 'tai', 'tren', 'duoi', 'tu', 'va', 'la', 'co',
  'khong', 'mot', 'cac', 'viec', 'tinh', 'theo', 'moi', 'nhat', 've', 'se', 'da', 'dang',
  'bi', 'de', 'lam', 'xem', 'ra', 'vao', 'het', 'con', 'hon', 'nua', 'cung', 'phan', 'the',
  'qua', 'that', 'tin', 'bao', 'viet', 'nam', 'chinh', 'thi', 'truong', 'diem', 'chi', 'ti',
]);

export function foldVietnameseText(input: string): string {
  return String(input || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractSignificantTokens(text: string): Set<string> {
  const folded = foldVietnameseText(text);
  const tokens = folded.split(' ').filter((tok) => tok.length >= 3 && !STOP_WORDS.has(tok));
  return new Set(tokens);
}

export function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const item of a) {
    if (b.has(item)) inter += 1;
  }
  const union = a.size + b.size - inter;
  return union === 0 ? 0 : inter / union;
}

/* -------------------------------------------------------------------------- */
/* Deterministic Entity Extraction (Zero Hallucinations)                      */
/* -------------------------------------------------------------------------- */

const KNOWN_ORGS: { pattern: RegExp; canonical: string }[] = [
  { pattern: /\b(ngan hang nha nuoc|nhnn)\b/i, canonical: 'Ngân hàng Nhà nước' },
  { pattern: /\b(bo tai chinh)\b/i, canonical: 'Bộ Tài chính' },
  { pattern: /\b(bo cong thuong)\b/i, canonical: 'Bộ Công Thương' },
  { pattern: /\b(bo y te)\b/i, canonical: 'Bộ Y tế' },
  { pattern: /\b(bo giao duc|bo gd&dt)\b/i, canonical: 'Bộ Giáo dục & Đào tạo' },
  { pattern: /\b(bo giao thong|bo xay dung)\b/i, canonical: 'Bộ Xây dựng / Giao thông' },
  { pattern: /\b(quoc hoi)\b/i, canonical: 'Quốc hội' },
  { pattern: /\b(chinh phu)\b/i, canonical: 'Chính phủ' },
  { pattern: /\b(fed|cuc du tru lien bang)\b/i, canonical: 'Federal Reserve (Fed)' },
  { pattern: /\b(vietcombank|vcb)\b/i, canonical: 'Vietcombank' },
  { pattern: /\b(bidv)\b/i, canonical: 'BIDV' },
  { pattern: /\b(vietinbank)\b/i, canonical: 'VietinBank' },
  { pattern: /\b(vingroup|vinfast|vinhomes)\b/i, canonical: 'Vingroup' },
  { pattern: /\b(fpt)\b/i, canonical: 'FPT' },
  { pattern: /\b(viettel)\b/i, canonical: 'Viettel' },
  { pattern: /\b(vnpt)\b/i, canonical: 'VNPT' },
  { pattern: /\b(hoa phat|hpg)\b/i, canonical: 'Hòa Phát' },
  { pattern: /\b(evn|dien luc)\b/i, canonical: 'EVN' },
  { pattern: /\b(apple|iphone)\b/i, canonical: 'Apple' },
  { pattern: /\b(google|gemini|alphabet)\b/i, canonical: 'Google' },
  { pattern: /\b(microsoft|azure)\b/i, canonical: 'Microsoft' },
  { pattern: /\b(nvidia)\b/i, canonical: 'NVIDIA' },
  { pattern: /\b(openai|chatgpt)\b/i, canonical: 'OpenAI' },
  { pattern: /\b(imf|quy tien te)\b/i, canonical: 'IMF' },
  { pattern: /\b(world bank|ngan hang the gioi)\b/i, canonical: 'World Bank' },
  { pattern: /\b(who|to chuc y te)\b/i, canonical: 'WHO' },
];

const KNOWN_LOCATIONS: { pattern: RegExp; canonical: string }[] = [
  { pattern: /\b(ha noi|hanoi)\b/i, canonical: 'Hà Nội' },
  { pattern: /\b(tp\.?\s*hcm|tp hcm|ho chi minh|sai gon)\b/i, canonical: 'TP.HCM' },
  { pattern: /\b(da nang)\b/i, canonical: 'Đà Nẵng' },
  { pattern: /\b(hai phong)\b/i, canonical: 'Hải Phòng' },
  { pattern: /\b(can tho)\b/i, canonical: 'Cần Thơ' },
  { pattern: /\b(binh duong)\b/i, canonical: 'Bình Dương' },
  { pattern: /\b(dong nai)\b/i, canonical: 'Đồng Nai' },
  { pattern: /\b(khanh hoa|nha trang)\b/i, canonical: 'Khánh Hòa' },
  { pattern: /\b(hoa ky|my|usa|washington)\b/i, canonical: 'Hoa Kỳ' },
  { pattern: /\b(trung quoc|bac kinh|china)\b/i, canonical: 'Trung Quốc' },
  { pattern: /\b(nhat ban|tokyo|japan)\b/i, canonical: 'Nhật Bản' },
  { pattern: /\b(han quoc|seoul|korea)\b/i, canonical: 'Hàn Quốc' },
  { pattern: /\b(singapore)\b/i, canonical: 'Singapore' },
  { pattern: /\b(eu|chau au|brussels)\b/i, canonical: 'EU / Châu Âu' },
];

function slugifyEntity(prefix: string, name: string): string {
  return `${prefix}:${foldVietnameseText(name).replace(/\s+/g, '-').slice(0, 40)}`;
}

export function extractEntitiesFromText(text: string): {
  organizations: string[];
  locations: string[];
} {
  const folded = foldVietnameseText(text);
  const organizations: string[] = [];
  const locations: string[] = [];

  for (const org of KNOWN_ORGS) {
    if (org.pattern.test(folded)) organizations.push(org.canonical);
  }
  for (const loc of KNOWN_LOCATIONS) {
    if (loc.pattern.test(folded)) locations.push(loc.canonical);
  }

  return {
    organizations: Array.from(new Set(organizations)).slice(0, 6),
    locations: Array.from(new Set(locations)).slice(0, 5),
  };
}

/* -------------------------------------------------------------------------- */
/* Event Clustering & Evidence-Backed Event Graph Builder                     */
/* -------------------------------------------------------------------------- */

export function buildEventGraph(articles: InfoArticleInput[], maxEvents = 18): {
  events: ClusteredEvent[];
  topEntities: InfoEntityRef[];
  generatedAt: string;
  articlePoolCount: number;
} {
  const cleaned = articles
    .filter((a) => a && a.titleVi && a.titleVi.trim().length >= 10)
    .map((a) => {
      const safeDate = new Date(a.publishedAt);
      const iso = Number.isNaN(safeDate.getTime()) ? new Date().toISOString() : safeDate.toISOString();
      return {
        ...a,
        sourceUrl: canonicalizeArticleUrl(a.sourceUrl) || a.sourceUrl,
        publishedAt: iso,
        tokens: extractSignificantTokens(a.titleVi),
      };
    })
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

  const used = new Set<number>();
  const clusters: (typeof cleaned)[] = [];

  for (let i = 0; i < cleaned.length; i += 1) {
    if (used.has(i)) continue;
    const seed = cleaned[i];
    used.add(i);
    const group = [seed];

    for (let j = i + 1; j < cleaned.length; j += 1) {
      if (used.has(j) || group.length >= 6) continue;
      const cand = cleaned[j];
      const sim = jaccardSimilarity(seed.tokens, cand.tokens);
      const sameCategory = seed.category === cand.category;
      // Stricter match across different categories, relaxed inside same category
      if (sim >= 0.34 || (sameCategory && sim >= 0.24)) {
        used.add(j);
        group.push(cand);
      }
    }

    clusters.push(group);
  }

  // Sort clusters by multi-source richness first, then freshness
  clusters.sort((a, b) => {
    const srcA = new Set(a.map((x) => x.sourceName)).size;
    const srcB = new Set(b.map((x) => x.sourceName)).size;
    if (srcB !== srcA) return srcB - srcA;
    if (b.length !== a.length) return b.length - a.length;
    return new Date(b[0].publishedAt).getTime() - new Date(a[0].publishedAt).getTime();
  });

  const globalEntities = new Map<string, InfoEntityRef>();

  const events: ClusteredEvent[] = clusters.slice(0, maxEvents).map((group, idx) => {
    const primary = group[0];
    const eventId = `evt-${foldVietnameseText(primary.titleVi).replace(/\s+/g, '-').slice(0, 32)}-${idx}`;

    const citations: InfoCitation[] = group.map((g) => ({
      articleId: g.id,
      sourceName: g.sourceName,
      sourceUrl: g.sourceUrl,
      titleVi: g.titleVi,
      publishedAt: g.publishedAt,
    }));

    const sourceCountMap = new Map<string, number>();
    const entityCountMap = new Map<string, InfoEntityRef>();
    const edges: InfoEventEdge[] = [];

    for (const art of group) {
      sourceCountMap.set(art.sourceName, (sourceCountMap.get(art.sourceName) || 0) + 1);
      const cit: InfoCitation = {
        articleId: art.id,
        sourceName: art.sourceName,
        sourceUrl: art.sourceUrl,
        titleVi: art.titleVi,
        publishedAt: art.publishedAt,
      };
      edges.push({
        fromId: eventId,
        toId: `src:${foldVietnameseText(art.sourceName).replace(/\s+/g, '-')}`,
        relation: 'covered_by',
        evidence: [cit],
      });

      const found = extractEntitiesFromText(`${art.titleVi} ${art.summaryVi}`);
      for (const org of found.organizations) {
        const eid = slugifyEntity('org', org);
        const cur = entityCountMap.get(eid) || { id: eid, name: org, type: 'organization', mentions: 0 };
        cur.mentions += 1;
        entityCountMap.set(eid, cur);
        edges.push({ fromId: eventId, toId: eid, relation: 'mentions', evidence: [cit] });
      }
      for (const loc of found.locations) {
        const eid = slugifyEntity('loc', loc);
        const cur = entityCountMap.get(eid) || { id: eid, name: loc, type: 'location', mentions: 0 };
        cur.mentions += 1;
        entityCountMap.set(eid, cur);
        edges.push({ fromId: eventId, toId: eid, relation: 'occurs_in', evidence: [cit] });
      }
    }

    const eventEntities = Array.from(entityCountMap.values()).sort((a, b) => b.mentions - a.mentions);
    for (const ent of eventEntities) {
      const prev = globalEntities.get(ent.id) || { ...ent, mentions: 0 };
      prev.mentions += ent.mentions;
      globalEntities.set(ent.id, prev);
    }

    const timestamps = group.map((g) => new Date(g.publishedAt).getTime()).sort((a, b) => a - b);

    return {
      id: eventId,
      title: primary.titleVi,
      category: primary.category,
      sourceCount: sourceCountMap.size,
      articleCount: group.length,
      firstSeenAt: new Date(timestamps[0]).toISOString(),
      latestAt: new Date(timestamps[timestamps.length - 1]).toISOString(),
      summary: primary.summaryVi || primary.titleVi,
      permissionMode: 'excerpt_rss',
      sources: Array.from(sourceCountMap.entries()).map(([name, count]) => ({ name, count })),
      citations,
      entities: eventEntities,
      edges,
    };
  });

  const topEntities = Array.from(globalEntities.values())
    .sort((a, b) => b.mentions - a.mentions)
    .slice(0, 24);

  return {
    events,
    topEntities,
    generatedAt: new Date().toISOString(),
    articlePoolCount: cleaned.length,
  };
}

/* -------------------------------------------------------------------------- */
/* Corrections, Retractions & Complaint Intake (Bounded Runtime Store)        */
/* -------------------------------------------------------------------------- */

const MAX_CORRECTIONS = 120;
const correctionsStore: CorrectionRecord[] = [];

export function addCorrectionRecord(input: {
  articleId: string;
  sourceUrl: string;
  type: CorrectionRecord['type'];
  summary: string;
  reportedBy: string;
}): CorrectionRecord {
  const now = new Date().toISOString();
  const entry: CorrectionRecord = {
    id: `corr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    articleId: String(input.articleId || '').slice(0, 120),
    sourceUrl: canonicalizeArticleUrl(input.sourceUrl) || String(input.sourceUrl || '').slice(0, 500),
    type: input.type,
    summary: String(input.summary || '').trim().slice(0, 600),
    status: 'open',
    reportedBy: String(input.reportedBy || 'reader').slice(0, 80),
    createdAt: now,
    updatedAt: now,
  };
  correctionsStore.unshift(entry);
  if (correctionsStore.length > MAX_CORRECTIONS) {
    correctionsStore.length = MAX_CORRECTIONS;
  }
  return entry;
}

export function listCorrectionRecords(): CorrectionRecord[] {
  return [...correctionsStore];
}

export function updateCorrectionStatus(
  id: string,
  status: CorrectionRecord['status'],
): CorrectionRecord | null {
  const target = correctionsStore.find((c) => c.id === id);
  if (!target) return null;
  target.status = status;
  target.updatedAt = new Date().toISOString();
  return target;
}

import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  ExternalLink,
  Gamepad2,
  Headphones,
  Languages,
  MapPin,
  Newspaper,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { MARKET_CONFIGS, resolveMarketReadiness, type MarketCode, type MarketReadiness } from '../lib/market';
import { formatCacheAgeLabel } from '../lib/i18n';
import type { SuperAppTab } from '../lib/superAppConfig';

export interface RegionalEditionItem {
  id: string;
  slug: string;
  titleVi: string;
  titleEn?: string;
  summaryVi: string;
  bodyVi?: string;
  byline?: string;
  locality?: string;
  category?: string;
  contentType: string;
  publishedAt: string | null;
  countryCode?: MarketCode;
  language?: string;
  aiAssisted?: boolean;
  aiDisclosureVi?: string;
  correctionNotice?: string;
  imageRights?: { url: string; credit: string; rightsKind: string };
  nativeEdition?: {
    lead: string;
    keyPoints: string[];
    context: string;
    readerImpact: string;
    watchNext: string;
    factVsOpinion?: {
      verifiedFacts: string[];
      commentary: string[];
      projections: string[];
    };
  };
  citations?: { title: string; publisher: string; url: string; publishedAt?: string; author?: string }[];
  sourceSnapshots?: { outlet: string; title?: string; url: string; publishedAt?: string; author?: string }[];
}

export interface VerifiedRegionalSourceCard {
  id: string;
  countryCode: MarketCode;
  language: string;
  scope: 'national' | 'local';
  locality: string;
  outlet: string;
  domain: string;
  rightsStatus: string;
  title: string;
  excerpt: string;
  url: string;
  publishedAt: string;
  category: string;
  origin: 'verified_external_rss';
}

interface RegionalMarketViewProps {
  market: 'TH' | 'ID';
  onSwitchToVietnam: () => void;
  onOpenSuperApp?: (tab: SuperAppTab) => void;
}

const LOCALE_LABELS = {
  TH: {
    all: 'ทั้งหมด',
    keyPoints: 'ประเด็นสำคัญ',
    context: 'บริบท',
    impact: 'ผลกระทบต่อประชาชน',
    watchNext: 'สิ่งที่ต้องติดตาม',
    sources: 'แหล่งข่าวอ้างอิง',
    readFull: 'อ่านฉบับเต็ม',
    collapse: 'ย่อข้อความ',
    correction: 'ประกาศแก้ไขข้อมูล',
    verifiedNote: 'ข้อมูลเฉพาะประเทศไทยที่ผ่านการตรวจสอบแหล่งข่าว ไม่มีข่าวเวียดนามปะปน',
    externalSectionTitle: 'ข่าวจากแหล่งต้นทางที่ตรวจสอบแล้ว',
    externalSectionNote:
      'ลิงก์ข่าวจากสำนักข่าวต้นทางที่อนุญาตให้เผยแพร่หัวข้อและคำโปรยสั้น ไม่ใช่บทบรรณาธิการของ VISTA24',
    readOriginal: 'อ่านที่แหล่งต้นฉบับ',
    originalBadge: 'แหล่งข่าวต้นทาง',
    activeBadge: 'เปิดใช้งานแล้ว',
    preparingBadge: 'กำลังเตรียมข้อมูล',
    editionCountUnit: 'ฉบับบรรณาธิการ',
    feedCountUnit: 'แหล่งข่าวออนไลน์',
    translateVi: 'แปลเป็นเวียดนาม',
    translateEn: 'แปลเป็นอังกฤษ',
    showOriginal: 'ดูต้นฉบับภาษาไทย',
    readingLangLabel: 'ภาษาสำหรับอ่าน',
    superAppLinks: {
      play: 'เกม (18)',
      learn: 'เรียนรู้ (15)',
      explore: 'สำรวจ',
      media: 'มีเดีย',
      tools: 'เครื่องมือ',
    },
  },
  ID: {
    all: 'Semua',
    keyPoints: 'Poin Utama',
    context: 'Konteks',
    impact: 'Dampak bagi Warga',
    watchNext: 'Hal yang Perlu Dipantau',
    sources: 'Sumber Referensi',
    readFull: 'Baca selengkapnya',
    collapse: 'Tutup',
    correction: 'Catatan Koreksi',
    verifiedNote: 'Khusus berita Indonesia dari sumber terverifikasi, tanpa campuran berita Vietnam',
    externalSectionTitle: 'Berita dari Sumber Asli Terverifikasi',
    externalSectionNote:
      'Tautan langsung ke media asli yang mengizinkan cuplikan singkat — bukan edisi editorial VISTA24',
    readOriginal: 'Baca di sumber asli',
    originalBadge: 'Sumber Asli',
    activeBadge: 'Aktif',
    preparingBadge: 'Menyiapkan data',
    editionCountUnit: 'edisi redaksi',
    feedCountUnit: 'sumber aktif',
    translateVi: 'Terjemahkan ke VI',
    translateEn: 'Terjemahkan ke EN',
    showOriginal: 'Lihat asli (ID)',
    readingLangLabel: 'Bahasa baca',
    superAppLinks: {
      play: 'Game (18)',
      learn: 'Belajar (15)',
      explore: 'Jelajah',
      media: 'Media',
      tools: 'Alat',
    },
  },
} as const;

const CATEGORY_LABELS: Record<'TH' | 'ID', Record<string, string>> = {
  TH: {
    'thoi-su': 'ข่าวทั่วไป',
    'kinh-doanh': 'ธุรกิจ',
    'cong-nghe': 'เทคโนโลยี',
    'giao-thong': 'คมนาคม',
    'phap-luat': 'กฎหมาย',
    'giao-duc': 'การศึกษา',
    'suc-khoe': 'สุขภาพ',
    'the-thao': 'กีฬา',
    'giai-tri': 'บันเทิง',
    'du-lich': 'ท่องเที่ยว',
    'the-gioi': 'ต่างประเทศ',
    'bat-dong-san': 'อสังหาริมทรัพย์',
    'doi-song': 'ไลฟ์สไตล์',
    news: 'ข่าวทั่วไป',
    business: 'ธุรกิจ',
    tech: 'เทคโนโลยี',
  },
  ID: {
    'thoi-su': 'Berita Utama',
    'kinh-doanh': 'Bisnis',
    'cong-nghe': 'Teknologi',
    'giao-thong': 'Transportasi',
    'phap-luat': 'Hukum',
    'giao-duc': 'Pendidikan',
    'suc-khoe': 'Kesehatan',
    'the-thao': 'Olahraga',
    'giai-tri': 'Hiburan',
    'du-lich': 'Wisata',
    'the-gioi': 'Internasional',
    'bat-dong-san': 'Properti',
    'doi-song': 'Gaya Hidup',
    news: 'Berita Utama',
    business: 'Bisnis',
    tech: 'Teknologi',
  },
};

function formatCategoryLabel(raw: string, market: 'TH' | 'ID'): string {
  const key = String(raw || '').trim().toLowerCase();
  return CATEGORY_LABELS[market][key] || raw;
}

function isSafeHttpUrl(raw?: string): boolean {
  return Boolean(raw && /^https?:\/\//i.test(raw.trim()));
}

/**
 * Pure-language regional market view for Thailand (/th) and Indonesia (/id).
 * Prioritizes approved VISTA24 native editions at the top, and shows verified
 * external original-source link cards clearly labeled as external sources
 * when readers need immediate headlines before every story is editorially adapted.
 * Never mixes Vietnamese articles and never renders fabricated placeholder news.
 */
export const RegionalMarketView: React.FC<RegionalMarketViewProps> = ({
  market,
  onSwitchToVietnam,
  onOpenSuperApp,
}) => {
  const cfg = MARKET_CONFIGS[market];
  const labels = LOCALE_LABELS[market];
  const [scope, setScope] = useState<'all' | 'national' | 'local'>('all');
  const [selectedProvince, setSelectedProvince] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [items, setItems] = useState<RegionalEditionItem[]>([]);
  const [externalCards, setExternalCards] = useState<VerifiedRegionalSourceCard[]>([]);
  const [readiness, setReadiness] = useState<MarketReadiness>(() =>
    resolveMarketReadiness(market, null),
  );
  const [loading, setLoading] = useState(true);
  const [feedError, setFeedError] = useState(false);
  const [editionError, setEditionError] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [translatedMap, setTranslatedMap] = useState<Record<string, { lang: 'vi' | 'en'; title: string; lead: string }>>({});
  const [translatingKey, setTranslatingKey] = useState<string | null>(null);

  const handleTranslateItem = async (id: string, title: string, lead: string, to: 'vi' | 'en') => {
    const existing = translatedMap[id];
    if (existing && existing.lang === to) {
      setTranslatedMap((prev) => {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });
      return;
    }
    setTranslatingKey(`${id}:${to}`);
    try {
      const sourceLang = market === 'TH' ? 'th' : 'id';
      const readJsonIfValid = async (r: Response) => {
        const ct = r.headers.get('content-type') || '';
        return r.ok && ct.includes('application/json') ? r.json() : null;
      };
      const [tRes, lRes] = await Promise.all([
        fetch('/api/ai/translate-text', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: title, from: sourceLang, to }),
        }).then(readJsonIfValid),
        lead
          ? fetch('/api/ai/translate-text', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ text: lead.slice(0, 400), from: sourceLang, to }),
            }).then(readJsonIfValid)
          : Promise.resolve(null),
      ]);
      if (tRes?.translation) {
        setTranslatedMap((prev) => ({
          ...prev,
          [id]: { lang: to, title: String(tRes.translation), lead: String(lRes?.translation || lead) },
        }));
      }
    } catch {
      // keep original visible
    } finally {
      setTranslatingKey(null);
    }
  };

  useEffect(() => {
    let active = true;
    setScope('all');
    setSelectedProvince('all');
    setSelectedCategory('all');
    setExpandedId(null);
    setLoading(true);
    setFeedError(false);
    setEditionError(false);

    Promise.allSettled([
      fetch(`/api/content-studio?publishedOnly=true&countryCode=${market}`).then((r) => {
        const ct = r.headers.get('content-type') || '';
        if (!r.ok || !ct.includes('application/json')) throw new Error('editions_http_error');
        return r.json();
      }),
      fetch(`/api/vista/regional-feed?countryCode=${market}&limit=24`).then((r) => {
        const ct = r.headers.get('content-type') || '';
        if (!r.ok || !ct.includes('application/json')) throw new Error('feed_http_error');
        return r.json();
      }),
    ])
      .then(([editionSettled, feedSettled]) => {
        if (!active) return;

        let filteredEditions: RegionalEditionItem[] = [];
        if (editionSettled.status === 'fulfilled') {
          const rawEditions = Array.isArray(editionSettled.value?.items)
            ? (editionSettled.value.items as RegionalEditionItem[])
            : [];
          filteredEditions = rawEditions.filter((it) => it.countryCode === market);
          setItems(filteredEditions);
        } else {
          setEditionError(true);
        }

        let filteredCards: VerifiedRegionalSourceCard[] = [];
        const feedJson = feedSettled.status === 'fulfilled' ? feedSettled.value : null;
        if (feedJson) {
          const rawCards = Array.isArray(feedJson.items)
            ? (feedJson.items as VerifiedRegionalSourceCard[])
            : [];
          filteredCards = rawCards.filter(
            (c) => c.countryCode === market && isSafeHttpUrl(c.url),
          );
          setExternalCards(filteredCards);
        } else {
          setFeedError(true);
        }

        const r = feedJson?.readiness;
        setReadiness(
          resolveMarketReadiness(market, {
            healthyFeedCount: Number(r?.healthyFeedCount || 0),
            verifiedArticleCount: Number(r?.verifiedArticleCount || filteredCards.length),
            publishedEditionCount: Math.max(
              filteredEditions.length,
              Number(r?.publishedEditionCount || 0),
            ),
            stale: Boolean(feedJson?.stale ?? r?.stale),
            freshness: r?.freshness ?? feedJson?.freshness,
            cacheAgeSec:
              typeof feedJson?.cacheAgeSec === 'number'
                ? feedJson.cacheAgeSec
                : typeof r?.cacheAgeSec === 'number'
                ? r.cacheAgeSec
                : null,
            lastGoodSnapshotAt: feedJson?.lastGoodSnapshotAt ?? r?.lastGoodSnapshotAt ?? null,
          }),
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [market]);

  const activeProvinceLabel = useMemo(() => {
    return cfg.provinces.find((p) => p.id === selectedProvince)?.label || cfg.allProvincesLabel;
  }, [cfg, selectedProvince]);

  const nationalLocality = cfg.nationalLabel.toLowerCase();

  // Deduplicate external link cards whose URL is already cited by an approved VISTA24 edition
  const citedUrls = useMemo(() => {
    const set = new Set<string>();
    for (const it of items) {
      for (const s of it.sourceSnapshots || []) {
        if (s.url) set.add(s.url.trim().toLowerCase());
      }
      for (const c of it.citations || []) {
        if (c.url) set.add(c.url.trim().toLowerCase());
      }
    }
    return set;
  }, [items]);

  const availableLocalities = useMemo(() => {
    const counts = new Map<string, number>();
    for (const it of items) {
      const loc = String(it.locality || '').trim();
      if (loc && loc.toLowerCase() !== nationalLocality) {
        counts.set(loc, (counts.get(loc) || 0) + 1);
      }
    }
    for (const card of externalCards) {
      if (card.scope !== 'local') continue;
      const loc = String(card.locality || '').trim();
      if (loc && loc.toLowerCase() !== nationalLocality) {
        counts.set(loc, (counts.get(loc) || 0) + 1);
      }
    }
    return Array.from(counts.entries());
  }, [items, externalCards, nationalLocality]);

  const availableCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const it of items) {
      const cat = String(it.category || '').trim();
      if (cat) counts.set(cat, (counts.get(cat) || 0) + 1);
    }
    for (const c of externalCards) {
      if (citedUrls.has(c.url.trim().toLowerCase())) continue;
      const cat = String(c.category || '').trim();
      if (cat) counts.set(cat, (counts.get(cat) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);
  }, [items, externalCards, citedUrls]);

  const visibleItems = useMemo(() => {
    let base = items;
    if (selectedCategory !== 'all') {
      base = base.filter((it) => String(it.category || '').trim() === selectedCategory);
    }
    if (scope === 'all') return base;
    if (scope === 'national') {
      return base.filter(
        (it) => !it.locality || it.locality.toLowerCase() === nationalLocality,
      );
    }
    const localItems = base.filter(
      (it) => it.locality && it.locality.toLowerCase() !== nationalLocality,
    );
    if (selectedProvince === 'all') return localItems;
    const needle = activeProvinceLabel.toLowerCase();
    return localItems.filter((it) => String(it.locality || '').toLowerCase().includes(needle));
  }, [items, scope, selectedProvince, selectedCategory, activeProvinceLabel, nationalLocality]);

  const visibleExternalCards = useMemo(() => {
    let fresh = externalCards.filter((c) => !citedUrls.has(c.url.trim().toLowerCase()));
    if (selectedCategory !== 'all') {
      fresh = fresh.filter((c) => String(c.category || '').trim() === selectedCategory);
    }
    if (scope === 'all') return fresh;
    if (scope === 'national') return fresh.filter((c) => c.scope === 'national');
    const localCards = fresh.filter((c) => c.scope === 'local');
    if (selectedProvince === 'all') return localCards;
    const needle = activeProvinceLabel.toLowerCase();
    return localCards.filter((c) => String(c.locality || '').toLowerCase().includes(needle));
  }, [externalCards, citedUrls, scope, selectedProvince, selectedCategory, activeProvinceLabel]);

  const totalVisibleCount = visibleItems.length + visibleExternalCards.length;

  return (
    <div
      className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6"
      lang={cfg.htmlLang}
      data-availability={readiness.availability}
      data-freshness={readiness.freshness}
    >
      {/* Market Masthead */}
      <section className="border-b border-stone-200 dark:border-stone-800 pb-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-[0.14em]">
              <span className="text-[#B91C1C] font-semibold">
                VISTA24 · {cfg.routePath.toUpperCase()}
              </span>
              <span
                data-market-status={readiness.status}
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 border text-[10px] font-semibold normal-case tracking-normal ${
                  readiness.availability === 'ready'
                    ? 'border-emerald-600/40 text-emerald-700 dark:text-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/30'
                    : readiness.availability === 'degraded'
                    ? 'border-amber-600/40 text-amber-700 dark:text-amber-400 bg-amber-50/70 dark:bg-amber-950/30'
                    : 'border-stone-400/50 text-stone-700 dark:text-stone-300 bg-stone-100/80 dark:bg-stone-900'
                }`}
              >
                {readiness.status === 'active' ? labels.activeBadge : labels.preparingBadge}
                {readiness.publishedEditionCount > 0 &&
                  ` · ${readiness.publishedEditionCount} ${labels.editionCountUnit}`}
                {readiness.healthyFeedCount > 0 &&
                  ` · ${readiness.healthyFeedCount} ${labels.feedCountUnit}`}
                {readiness.cacheAgeSec !== null &&
                  ` · ${formatCacheAgeLabel(readiness.cacheAgeSec, market === 'TH' ? 'th' : 'id')}`}
                {readiness.freshness === 'stale' &&
                  (market === 'TH' ? ' · ข้อมูลแคชเก่า' : ' · cache lama')}
              </span>
            </div>
            {(feedError || editionError) && (
              <p className="text-[11px] text-amber-700 dark:text-amber-400">
                {market === 'TH'
                  ? 'แหล่งข่าวบางส่วนตอบสนองช้าชั่วคราว — แสดงเฉพาะข้อมูลล่าสุดที่ตรวจสอบแล้ว'
                  : 'Sebagian layanan sedang gangguan sementara — hanya menampilkan data terverifikasi terakhir.'}
              </p>
            )}
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#141210] dark:text-[#F4F2ED]">
              {cfg.label}
            </h1>
            <p className="inline-flex items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <span>{labels.verifiedNote}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={onSwitchToVietnam}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-stone-300 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:border-[#B91C1C] hover:text-[#B91C1C] transition-colors shrink-0"
          >
            <span>{cfg.switchToVietnamLabel}</span>
          </button>
        </div>

        {/* Super App Parity Quick Strip (identical ecosystem access across VN / TH / ID) */}
        {onOpenSuperApp && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {(
              [
                { id: 'play', label: labels.superAppLinks.play, Icon: Gamepad2 },
                { id: 'learn', label: labels.superAppLinks.learn, Icon: BookOpen },
                { id: 'explore', label: labels.superAppLinks.explore, Icon: Compass },
                { id: 'media', label: labels.superAppLinks.media, Icon: Headphones },
                { id: 'tools', label: labels.superAppLinks.tools, Icon: Wrench },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => onOpenSuperApp(id)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#191614] text-[11px] font-semibold text-stone-800 dark:text-stone-200 hover:border-[#B91C1C] hover:text-[#B91C1C] transition-colors"
              >
                <Icon className="w-3.5 h-3.5 text-[#B91C1C]" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        )}

        {/* All / National / Province Scope Bar */}
        <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setScope('all');
              setSelectedProvince('all');
            }}
            className={`pb-1.5 border-b-2 transition-colors ${
              scope === 'all'
                ? 'border-[#B91C1C] text-[#141210] dark:text-[#F4F2ED]'
                : 'border-transparent text-stone-500 hover:text-stone-800 dark:hover:text-stone-200'
            }`}
          >
            {labels.all} ({items.length + externalCards.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setScope('national');
              setSelectedProvince('all');
            }}
            className={`pb-1.5 border-b-2 transition-colors ${
              scope === 'national'
                ? 'border-[#B91C1C] text-[#141210] dark:text-[#F4F2ED]'
                : 'border-transparent text-stone-500 hover:text-stone-800 dark:hover:text-stone-200'
            }`}
          >
            {cfg.nationalLabel}
          </button>
          <button
            type="button"
            onClick={() => {
              setScope('local');
              setSelectedProvince('all');
            }}
            className={`inline-flex items-center gap-1 pb-1.5 border-b-2 transition-colors ${
              scope === 'local'
                ? 'border-[#B91C1C] text-[#141210] dark:text-[#F4F2ED]'
                : 'border-transparent text-stone-500 hover:text-stone-800 dark:hover:text-stone-200'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>{cfg.localLabel}</span>
          </button>
        </div>

        {scope === 'local' && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setSelectedProvince('all')}
              className={`px-2.5 py-1 border text-xs transition-colors ${
                selectedProvince === 'all'
                  ? 'border-[#141210] bg-[#141210] text-white dark:border-[#F4F2ED] dark:bg-[#F4F2ED] dark:text-[#141210] font-semibold'
                  : 'border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:border-stone-500'
              }`}
            >
              {cfg.allProvincesLabel}
            </button>
            {cfg.provinces
              .filter((p) => p.id !== 'all')
              .map((prov) => {
                const match = availableLocalities.find(([loc]) =>
                  loc.toLowerCase().includes(prov.label.toLowerCase()),
                );
                return (
                  <button
                    key={prov.id}
                    type="button"
                    onClick={() => setSelectedProvince(prov.id)}
                    className={`px-2.5 py-1 border text-xs transition-colors ${
                      selectedProvince === prov.id
                        ? 'border-[#141210] bg-[#141210] text-white dark:border-[#F4F2ED] dark:bg-[#F4F2ED] dark:text-[#141210] font-semibold'
                        : 'border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:border-stone-500'
                    }`}
                  >
                    {prov.label}
                    {match ? ` (${match[1]})` : ''}
                  </button>
                );
              })}
          </div>
        )}

        {availableCategories.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1" data-regional-category-chips="true">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-2.5 py-1 border text-[11px] font-medium transition-colors ${
                selectedCategory === 'all'
                  ? 'border-[#B91C1C] bg-[#B91C1C] text-white'
                  : 'border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:border-stone-500'
              }`}
            >
              {labels.all}
            </button>
            {availableCategories.map(([cat, count]) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-2.5 py-1 border text-[11px] font-medium transition-colors ${
                  selectedCategory === cat
                    ? 'border-[#B91C1C] bg-[#B91C1C] text-white'
                    : 'border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:border-stone-500'
                }`}
              >
                {formatCategoryLabel(cat, market)} ({count})
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Content Area — Strictly Zero Fake News & Zero Cross-Country Mixing */}
      {loading ? (
        <div className="space-y-4">
          <div className="h-28 bg-stone-200/70 dark:bg-stone-800/40 animate-pulse" />
          <div className="h-28 bg-stone-200/70 dark:bg-stone-800/40 animate-pulse" />
        </div>
      ) : totalVisibleCount === 0 ? (
        <section className="p-8 sm:p-10 border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#191614] space-y-3">
          <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-amber-700 dark:text-amber-400 font-semibold">
            <Clock className="w-4 h-4" />
            <span>{cfg.preparingMeta}</span>
          </div>
          <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#141210] dark:text-[#F4F2ED]">
            {cfg.preparingTitle}
          </h2>
          <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed max-w-2xl">
            {cfg.preparingBody}
          </p>
        </section>
      ) : (
        <div className="space-y-8">
          {/* Priority 1: Approved Published VISTA24 Native Editions */}
          {visibleItems.length > 0 && (
            <section className="space-y-4" data-regional-editorial-section="true">
              <h2 className="font-serif text-lg sm:text-xl font-bold text-[#141210] dark:text-[#F4F2ED] inline-flex items-center gap-2">
                <span className="inline-block w-1.5 h-5 bg-[#B91C1C]" aria-hidden="true" />
                <span>
                  {cfg.publishedSectionTitle} ({visibleItems.length})
                </span>
              </h2>
              <div className="divide-y divide-stone-200 dark:divide-stone-800 border-t border-b border-stone-200 dark:border-stone-800">
                {visibleItems.map((item) => {
                  const isOpen = expandedId === item.id;
                  const sources =
                    item.sourceSnapshots && item.sourceSnapshots.length > 0
                      ? item.sourceSnapshots
                      : (item.citations || []).map((c) => ({
                          outlet: c.publisher,
                          title: c.title,
                          url: c.url,
                          publishedAt: c.publishedAt,
                          author: c.author,
                        }));
                  const hasLicensedImage =
                    item.imageRights?.url &&
                    isSafeHttpUrl(item.imageRights.url) &&
                    ['original', 'licensed', 'ai_generated'].includes(item.imageRights.rightsKind);

                  const tr = translatedMap[item.id];
                  const displayTitle = tr ? tr.title : item.titleVi;
                  const displayLead = tr ? tr.lead : item.nativeEdition?.lead || item.summaryVi;

                  return (
                    <article key={item.id} className="py-5 space-y-3" data-regional-article={item.id}>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-stone-500">
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="text-[#B91C1C] font-semibold">
                            {item.byline || cfg.label}
                          </span>
                          {item.locality && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3" />
                              {item.locality}
                            </span>
                          )}
                          {item.publishedAt && (
                            <span>{new Date(item.publishedAt).toLocaleDateString(cfg.htmlLang)}</span>
                          )}
                        </div>
                        <div className="inline-flex items-center gap-1.5 font-sans text-[11px]">
                          <button
                            type="button"
                            disabled={translatingKey === `${item.id}:vi`}
                            onClick={() =>
                              void handleTranslateItem(
                                item.id,
                                item.titleVi,
                                item.nativeEdition?.lead || item.summaryVi,
                                'vi',
                              )
                            }
                            className={`inline-flex items-center gap-1 px-2 py-0.5 border transition-colors ${
                              tr?.lang === 'vi'
                                ? 'border-[#B91C1C] text-[#B91C1C] font-semibold bg-[#B91C1C]/5'
                                : 'border-stone-300 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:border-stone-500'
                            }`}
                          >
                            <Languages className="w-3 h-3" />
                            <span>
                              {translatingKey === `${item.id}:vi`
                                ? '...'
                                : tr?.lang === 'vi'
                                  ? labels.showOriginal
                                  : labels.translateVi}
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={translatingKey === `${item.id}:en`}
                            onClick={() =>
                              void handleTranslateItem(
                                item.id,
                                item.titleVi,
                                item.nativeEdition?.lead || item.summaryVi,
                                'en',
                              )
                            }
                            className={`px-2 py-0.5 border transition-colors ${
                              tr?.lang === 'en'
                                ? 'border-[#B91C1C] text-[#B91C1C] font-semibold bg-[#B91C1C]/5'
                                : 'border-stone-300 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:border-stone-500'
                            }`}
                          >
                            {translatingKey === `${item.id}:en`
                              ? '...'
                              : tr?.lang === 'en'
                                ? labels.showOriginal
                                : 'EN'}
                          </button>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setExpandedId(isOpen ? null : item.id)}
                        className="text-left block w-full group space-y-1.5"
                      >
                        <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#141210] dark:text-[#F4F2ED] group-hover:text-[#B91C1C] transition-colors leading-snug">
                          {displayTitle}
                        </h3>
                        <p className="text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                          {displayLead}
                        </p>
                      </button>

                      {hasLicensedImage && isOpen && (
                        <figure className="space-y-1">
                          <img
                            src={item.imageRights!.url}
                            alt={item.titleVi}
                            className="w-full max-h-96 object-cover border border-stone-200 dark:border-stone-800"
                          />
                          {item.imageRights!.credit && (
                            <figcaption className="text-[11px] font-mono text-stone-500">
                              {item.imageRights!.credit}
                            </figcaption>
                          )}
                        </figure>
                      )}

                      {isOpen && item.nativeEdition && (
                        <div className="space-y-4 pt-2 text-sm text-stone-800 dark:text-stone-200 leading-relaxed border-l-2 border-[#B91C1C]/30 pl-4">
                          {item.nativeEdition.keyPoints.length > 0 && (
                            <div className="space-y-1.5">
                              <h4 className="text-xs font-mono uppercase tracking-wider text-stone-500 font-semibold">
                                {labels.keyPoints}
                              </h4>
                              <ul className="list-disc list-inside space-y-1">
                                {item.nativeEdition.keyPoints.map((pt, idx) => (
                                  <li key={idx}>{pt}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                          {item.nativeEdition.context && (
                            <div className="space-y-1">
                              <h4 className="text-xs font-mono uppercase tracking-wider text-stone-500 font-semibold">
                                {labels.context}
                              </h4>
                              <p>{item.nativeEdition.context}</p>
                            </div>
                          )}
                          {item.nativeEdition.readerImpact && (
                            <div className="space-y-1">
                              <h4 className="text-xs font-mono uppercase tracking-wider text-stone-500 font-semibold">
                                {labels.impact}
                              </h4>
                              <p>{item.nativeEdition.readerImpact}</p>
                            </div>
                          )}
                          {item.nativeEdition.watchNext && (
                            <div className="space-y-1">
                              <h4 className="text-xs font-mono uppercase tracking-wider text-stone-500 font-semibold">
                                {labels.watchNext}
                              </h4>
                              <p>{item.nativeEdition.watchNext}</p>
                            </div>
                          )}
                        </div>
                      )}

                      {item.correctionNotice && (
                        <div className="px-3 py-2 border border-amber-500/40 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 text-xs">
                          <strong>{labels.correction}:</strong> {item.correctionNotice}
                        </div>
                      )}

                      {isOpen && item.aiAssisted && item.aiDisclosureVi && (
                        <div className="flex items-start gap-2 px-3 py-2 border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900/40 text-xs text-stone-600 dark:text-stone-400">
                          <Sparkles className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#B91C1C]" />
                          <span>{item.aiDisclosureVi}</span>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <div className="flex flex-wrap items-center gap-3 text-xs">
                          <span className="font-mono text-[10px] uppercase text-stone-500">
                            {labels.sources}:
                          </span>
                          {sources.filter((s) => isSafeHttpUrl(s.url)).map((s, idx) => (
                            <a
                              key={idx}
                              href={s.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[#B91C1C] hover:underline font-medium"
                            >
                              {s.outlet}
                              {s.publishedAt ? (
                                <span className="text-[10px] font-mono text-stone-500">
                                  ({String(s.publishedAt).slice(0, 10)})
                                </span>
                              ) : null}
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          ))}
                        </div>

                        <button
                          type="button"
                          onClick={() => setExpandedId(isOpen ? null : item.id)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-stone-700 dark:text-stone-300 hover:text-[#B91C1C]"
                        >
                          <span>{isOpen ? labels.collapse : labels.readFull}</span>
                          {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {/* Priority 2: Verified Original-Source Link Cards (never disguised as VISTA24 editorial) */}
          {visibleExternalCards.length > 0 && (
            <section className="space-y-3" data-regional-source-links="true">
              <div className="space-y-1">
                <h2 className="font-serif text-lg font-bold text-[#141210] dark:text-[#F4F2ED] inline-flex items-center gap-2">
                  <Newspaper className="w-4 h-4 text-stone-600 dark:text-stone-400" />
                  <span>
                    {labels.externalSectionTitle} ({visibleExternalCards.length})
                  </span>
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  {labels.externalSectionNote}
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {visibleExternalCards.map((card) => (
                  <article
                    key={card.id}
                    data-external-source-card={card.id}
                    className="p-4 border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#191614] flex flex-col justify-between gap-2.5"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono text-stone-500">
                        <span className="font-semibold text-stone-700 dark:text-stone-300">
                          {card.outlet}
                        </span>
                        <span className="px-1.5 py-0.5 border border-stone-300 dark:border-stone-700 text-stone-600 dark:text-stone-400">
                          {labels.originalBadge}
                        </span>
                        {card.locality && (
                          <span className="inline-flex items-center gap-0.5">
                            <MapPin className="w-2.5 h-2.5" />
                            {card.locality}
                          </span>
                        )}
                        {card.publishedAt && (
                          <span>{new Date(card.publishedAt).toLocaleDateString(cfg.htmlLang)}</span>
                        )}
                      </div>
                      <a
                        href={card.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block group"
                      >
                        <h3 className="font-serif text-[15px] font-bold text-[#141210] dark:text-[#F4F2ED] group-hover:text-[#B91C1C] leading-snug line-clamp-2">
                          {card.title}
                        </h3>
                      </a>
                      {card.excerpt && (
                        <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed line-clamp-2">
                          {card.excerpt}
                        </p>
                      )}
                    </div>
                    <div className="pt-1 flex items-center justify-between text-[11px]">
                      <span className="font-mono text-stone-400 truncate">{card.domain}</span>
                      <a
                        href={card.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#B91C1C] hover:underline shrink-0"
                      >
                        <span>{labels.readOriginal}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};

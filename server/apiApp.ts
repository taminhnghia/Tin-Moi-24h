import express from 'express';
import Parser from 'rss-parser';
import { GoogleGenAI } from '@google/genai';
import zlib from 'zlib';
import { randomUUID } from 'node:crypto';
import {
  VISTA_BRAND,
  VISTA_ENTITLEMENTS,
  VISTA_VERSION,
  buildSwrCacheHeader,
  canConsumeAiQuota,
  canonicalizeArticleUrl,
  checkRateLimit,
  getAiUsageSnapshot,
  getClientIpFromHeaders,
  getSafeSiteUrl,
  getSourceHealthSnapshot,
  getVistaFeatureFlags,
  recordAiUsage,
  recordSourceFetch,
  wrapUntrustedContent,
  type RateLimitClass,
} from './vistaCore.js';
import {
  appendServerAuditLog,
  assertSafeResolvedHost,
  createCorsMiddleware,
  getAuthenticatedUser,
  getAuthRuntimeStatus,
  getServerAuditLogs,
  optionalAuth,
  redactSecrets,
  requireAuth,
  requireRole,
} from './vistaAuth.js';
import {
  getCacheAdapterSummary,
  getStorageStatusSnapshot,
  rssCircuitBreakers,
  runWithConcurrencyLimit,
  vistaMemoryCache,
  withExponentialBackoff,
} from './vistaCache.js';
import { ONE_ID_CONTRACT } from '../src/lib/oneId.js';
import { getAiGatewayStatus, runAiGatewayJson } from './vistaAiGateway.js';
import {
  addCorrectionRecord,
  buildEventGraph,
  buildPulseSnapshot,
  listCorrectionRecords,
  updateCorrectionStatus,
} from './vistaInfoEngine.js';
import {
  deleteAdvertiser,
  deleteCampaign,
  deleteContract,
  generateAdsTxtContent,
  getMonetizationAuditLog,
  getMonetizationConfig,
  getMonetizationDiagnostics,
  getMonetizationReadiness,
  getPublicMonetizationPayload,
  getRevenueSummary,
  listAdvertisers,
  listCampaigns,
  listContracts,
  recordDirectAdEvent,
  updateMonetizationSettings,
  upsertAdvertiser,
  upsertCampaign,
  upsertContract,
  upsertPlacement,
} from './vistaMonetization.js';
import {
  fetchAdSenseLiveReport,
  normalizeAdSenseDateRange,
} from './vistaAdSenseApi.js';
import {
  NEWSLETTER_EDITIONS,
  confirmNewsletterByToken,
  getAnalyticsSummary,
  getNewsletterStats,
  listNewsletterDeliveryLogs,
  listNewsletterSubscribers,
  recordAnalyticsEvent,
  recordNewsletterBounce,
  requestNewsletterDeletion,
  subscribeNewsletter,
  unsubscribeNewsletter,
  type AnalyticsEventInput,
} from './vistaAnalytics.js';
import {
  getPersistenceStatus,
  loadDurableJson,
  persistDurableJson,
  probePersistenceHealth,
  runRetentionCleanup,
} from './vistaPersistence.js';
import {
  DEFAULT_BYLINE_BY_COUNTRY,
  LOCAL_SOURCE_REGISTRY,
  NATIVE_COUNTRIES,
  ORIGINAL_CONTENT_TYPES,
  WORKFLOW_STAGES,
  canActorAccessCountry,
  createOriginalContent,
  deleteOriginalContent,
  detectEditorialQcIssues,
  draftNativeEditionFromSources,
  draftNativeEditionWithAi,
  getEditorialCalendar,
  getEditorialPersistenceStatus,
  getOriginalContentByIdOrSlug,
  hydrateOriginalContentFromDurableStore,
  listOriginalContent,
  normalizeCountryCode,
  persistOriginalContentDurable,
  recordOriginalContentView,
  updateOriginalContent,
} from './vistaContentStudio.js';
import {
  computeStorySimilarity,
  fetchVerifiedRegionalFeeds,
  VERIFIED_REGIONAL_FEEDS,
} from './vistaRegionalFeeds.js';
import { INVENTORY_CATALOG, type LifecycleStage, type InventorySlotId } from '../src/lib/commercial.js';
import {
  checkInventoryAvailability,
  createCampaignRequest,
  createCommercialInvoice,
  deleteAgency,
  deletePackage,
  findCommercialInvoiceByOrderCode,
  getAdvertiserProfileByOwner,
  getCampaignRequestById,
  getCommercialOverview,
  getCommercialSettings,
  listAdvertiserProfiles,
  listAffiliates,
  listAgencies,
  listBookings,
  listCampaignRequests,
  listCommercialInquiries,
  listCommercialInvoices,
  createRefundRequest,
  listCoupons,
  listPackages,
  listRefundRequests,
  settleCommercialInvoiceFromWebhook,
  submitCommercialInquiry,
  transitionCampaignLifecycle,
  updateCommercialSettings,
  updateRefundRequestStatus,
  upsertAdvertiserProfile,
  upsertAffiliate,
  upsertAgency,
  upsertCoupon,
  upsertPackage,
  validateCouponCode,
} from './vistaCommercial.js';
import {
  getDemoModeStatus,
  getDemoRobotsHeader,
  getSyntheticSandboxFixtures,
  resetDemoSandboxState,
} from './vistaDemoMode.js';
import {
  buildIntelligenceSnapshot,
  buildRadarReport,
  compareAndVerifySources,
  INTELLIGENCE_SECTORS,
  semanticSearchArticles,
} from './vistaIntelligence.js';
import {
  AD_FORMAT_CATALOG,
  ASEAN_EXPANSION_CATALOG,
  CONTENT_RIGHTS_PROFILES,
  EDITORIAL_WORKFLOW_STAGES,
  getV5ReleaseFlags,
  MARKET_INTELLIGENCE_CATALOG,
  MASTER_CATEGORIES,
  MASTER_INDUSTRIES,
  MASTER_REGIONS,
  MASTER_ROLES,
  MEMBERSHIP_PLANS,
  NOTIFICATION_TEMPLATES,
  PAYMENT_STATUSES,
  SOCIAL_CHANNEL_CATALOG,
  SOURCE_RELIABILITY_TIERS,
  SUPPORTED_LANGUAGES,
} from './vistaMasterData.js';
import { listNewsroomTemplates } from './vistaNewsroomTemplates.js';
import {
  getPayosAdapterStatus,
  listPayosTransactionAudit,
  reconcilePayosWebhook,
  rejectRedirectOnlyPaymentProof,
} from './vistaPayos.js';
import { getDurableStoreReport } from './vistaStateStore.js';
import {
  ALLOWED_DATA_API_SCOPES,
  createDataApiKey,
  listDataApiKeys,
  revokeDataApiKey,
  verifyAndConsumeDataApiKey,
  type DataApiScope,
} from './vistaDataApi.js';
import {
  approveSocialPost,
  createNewsroomAssignment,
  createSocialPostDraft,
  dispatchSocialPost,
  getSocialChannelStatuses,
  getSourceIntelligenceReport,
  listAutomationLogs,
  listAutomationWorkflows,
  listDeadLetterJobs,
  listNewsroomAssignments,
  listSocialPosts,
  pauseAllWorkflows,
  registerApprovedSource,
  retryDeadLetterJob,
  runAutomationWorkflow,
  setSourceGovernance,
  setWorkflowEnabled,
  updateNewsroomAssignment,
  type SocialChannel,
  type WorkflowId,
} from './vistaAutomation.js';
import {
  addFinanceEntry,
  buildNonDestructiveBackupExport,
  createCrmRecord,
  getAudience360Overview,
  getCostControlSnapshot,
  getExecutiveDashboard,
  getFinanceOverview,
  getGoLiveControlCenterSnapshot,
  getIntegrationHub,
  getSecurityCenterSnapshot,
  listAiAgents,
  listCrmRecords,
  testIntegrationConnection,
  triggerAiAgent,
  updateCrmStage,
  type AgentId,
  type CrmStage,
} from './vistaOperations.js';
import {
  dispatchEcosystemItem,
  getEcosystemSnapshot,
  handleEcosystemInboundWebhook,
  isEcosystemPlatform,
  reportEcosystemIncident,
} from './vistaEcosystem.js';

// Lightweight zero-dependency Brotli / Gzip response compressor for JSON, XML, and text API payloads
function createResponseCompressionMiddleware(): express.RequestHandler {
  return (req, res, next) => {
    const acceptEnc = String(req.headers['accept-encoding'] || '').toLowerCase();
    const useBr = acceptEnc.includes('br');
    const useGzip = !useBr && acceptEnc.includes('gzip');
    if (!useBr && !useGzip) return next();

    const origJson = res.json.bind(res);
    res.json = ((body: unknown) => {
      if (res.headersSent || res.getHeader('Content-Encoding')) {
        return origJson(body);
      }
      const raw = Buffer.from(JSON.stringify(body), 'utf8');
      if (raw.byteLength < 1024) {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        return res.send(raw);
      }
      try {
        const compressed = useBr
          ? zlib.brotliCompressSync(raw, {
              params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 },
            })
          : zlib.gzipSync(raw, { level: 6 });
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Encoding', useBr ? 'br' : 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        res.setHeader('Content-Length', String(compressed.byteLength));
        return res.send(compressed);
      } catch {
        return origJson(body);
      }
    }) as typeof res.json;

    return next();
  };
}

// Bounded in-memory LRU buffer cache for proxied Vietnamese press thumbnails (sub-5ms warm hits)
interface CachedImageEntry {
  buffer: Buffer;
  contentType: string;
  ts: number;
}
const IMAGE_PROXY_CACHE_MAX_ITEMS = 72;
const IMAGE_PROXY_CACHE_MAX_BYTES = 14 * 1024 * 1024;
const IMAGE_PROXY_CACHE_TTL_MS = 30 * 60 * 1000;
const imageProxyCache = new Map<string, CachedImageEntry>();
let imageProxyCacheBytes = 0;
const inFlightImageFetches = new Map<string, Promise<CachedImageEntry | { errorStatus: number; errorMsg: string }>>();

function getCachedProxyImage(key: string): CachedImageEntry | null {
  const hit = imageProxyCache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.ts > IMAGE_PROXY_CACHE_TTL_MS) {
    imageProxyCache.delete(key);
    imageProxyCacheBytes = Math.max(0, imageProxyCacheBytes - hit.buffer.byteLength);
    return null;
  }
  // Refresh LRU order
  imageProxyCache.delete(key);
  imageProxyCache.set(key, hit);
  return hit;
}

function setCachedProxyImage(key: string, entry: CachedImageEntry): void {
  if (entry.buffer.byteLength > 1.5 * 1024 * 1024) return;
  const prev = imageProxyCache.get(key);
  if (prev) {
    imageProxyCache.delete(key);
    imageProxyCacheBytes = Math.max(0, imageProxyCacheBytes - prev.buffer.byteLength);
  }
  while (
    imageProxyCache.size >= IMAGE_PROXY_CACHE_MAX_ITEMS ||
    imageProxyCacheBytes + entry.buffer.byteLength > IMAGE_PROXY_CACHE_MAX_BYTES
  ) {
    const oldestKey = imageProxyCache.keys().next().value;
    if (!oldestKey) break;
    const oldest = imageProxyCache.get(oldestKey);
    imageProxyCache.delete(oldestKey);
    if (oldest) {
      imageProxyCacheBytes = Math.max(0, imageProxyCacheBytes - oldest.buffer.byteLength);
    }
  }
  imageProxyCache.set(key, entry);
  imageProxyCacheBytes += entry.buffer.byteLength;
}

// Lazy-initialized Gemini clients (server-side only, per gemini-api guidelines)
let _aiClient: GoogleGenAI | null = null;
function getAiClient(): GoogleGenAI {
  if (!_aiClient) {
    _aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return _aiClient;
}

// Audio TTS requires v1beta (per gemini-api references/speech_and_audio.md)
let _audioAiClient: GoogleGenAI | null = null;
function getAudioAiClient(): GoogleGenAI {
  if (!_audioAiClient) {
    _audioAiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return _audioAiClient;
}

const ttsAudioCache = new Map<string, { audioBase64: string; mimeType: string; language: 'vi-VN' | 'en-US'; engine: string }>();
const digestCache = new Map<string, { titleEn: string; contentEn: string; bulletsVi: string[]; bulletsEn: string[]; engine?: string }>();
const VIETNAMESE_DIACRITICS_RE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

function detectTtsLanguage(text: string, preferredLang?: string): 'vi-VN' | 'en-US' {
  if (VIETNAMESE_DIACRITICS_RE.test(text)) return 'vi-VN';
  if (preferredLang === 'vi' || preferredLang === 'vi-VN') return 'vi-VN';
  return 'en-US';
}

const headlineTranslationCache = new Map<string, { titleEn: string; summaryEn: string }>();

// Optional Free-Tier OpenAI-compatible LLM failover: Groq Free (14.4k req/day) or OpenRouter Free
async function callFreeLlmJson<T>(
  systemPrompt: string,
  userPrompt: string,
  options?: { fast?: boolean }
): Promise<{ data: T; engine: string } | null> {
  const providers: { name: string; url: string; key: string; model: string }[] = [];
  if (process.env.GROQ_API_KEY) {
    providers.push({
      name: options?.fast ? 'groq-8b-instant' : 'groq-free',
      url: 'https://api.groq.com/openai/v1/chat/completions',
      key: process.env.GROQ_API_KEY,
      model: options?.fast ? 'llama-3.1-8b-instant' : 'llama-3.3-70b-versatile',
    });
  }
  if (process.env.OPENROUTER_API_KEY) {
    providers.push({
      name: 'openrouter-free',
      url: 'https://openrouter.ai/api/v1/chat/completions',
      key: process.env.OPENROUTER_API_KEY,
      model: 'meta-llama/llama-3.3-70b-instruct:free',
    });
  }

  for (const p of providers) {
    try {
      const resp = await fetch(p.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${p.key}`,
        },
        body: JSON.stringify({
          model: p.model,
          temperature: 0.15,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: `${systemPrompt} Return valid JSON only.` },
            { role: 'user', content: userPrompt },
          ],
        }),
        signal: AbortSignal.timeout(options?.fast ? 9000 : 18000),
      });
      if (!resp.ok) continue;
      const json = (await resp.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      const raw = json.choices?.[0]?.message?.content?.trim();
      if (!raw) continue;
      const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
      return { data: JSON.parse(cleaned) as T, engine: p.name };
    } catch {
      // Try next free provider
    }
  }
  return null;
}

let googleTranslateCooldownUntil = 0;

// Zero-key Google Translate Free (works cleanly in ~150-350ms on fresh Vercel edge/serverless IPs)
async function tryFreeGoogleTranslate(text: string, sl = 'vi', tl = 'en', timeoutMs = 1800): Promise<string | null> {
  const cleaned = text.trim();
  if (!cleaned) return '';
  if (Date.now() < googleTranslateCooldownUntil) return null;
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${tl}&dt=t&q=${encodeURIComponent(cleaned.slice(0, 1800))}`;
    const resp = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!resp.ok) {
      if (resp.status === 429 || resp.status === 403) {
        googleTranslateCooldownUntil = Date.now() + 5 * 60 * 1000;
      }
      return null;
    }
    const ct = resp.headers.get('content-type') || '';
    if (!ct.includes('json')) return null;
    const arr = (await resp.json()) as unknown[];
    if (!Array.isArray(arr) || !Array.isArray(arr[0])) return null;
    const joined = (arr[0] as unknown[][])
      .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
      .join('')
      .trim();
    return joined || null;
  } catch {
    return null;
  }
}

// Ultra-fast parallel batch Google Translate (packs multiple items into ~1300-char chunks -> ~200-400ms total!)
async function tryBatchGoogleTranslate(items: string[], sl = 'vi', tl = 'en'): Promise<(string | null)[]> {
  if (items.length === 0) return [];
  if (Date.now() < googleTranslateCooldownUntil) return new Array(items.length).fill(null);
  const sanitized = items.map((s) => s.replace(/[\r\n]+/g, ' ').trim());
  const DELIM = '\n';
  const MAX_CHUNK_CHARS = 1300;

  type ChunkGroup = { indices: number[]; lines: string[] };
  const groups: ChunkGroup[] = [];
  let cur: ChunkGroup = { indices: [], lines: [] };
  let curLen = 0;

  for (let i = 0; i < sanitized.length; i++) {
    const line = sanitized[i];
    if (!line) continue;
    const addLen = line.length + 2;
    if (cur.lines.length > 0 && curLen + addLen > MAX_CHUNK_CHARS) {
      groups.push(cur);
      cur = { indices: [i], lines: [line] };
      curLen = addLen;
    } else {
      cur.indices.push(i);
      cur.lines.push(line);
      curLen += addLen;
    }
  }
  if (cur.lines.length > 0) groups.push(cur);

  const output: (string | null)[] = new Array(items.length).fill(null);
  const batchTimeout = process.env.GEMINI_API_KEY || process.env.GROQ_API_KEY ? 1500 : 3800;

  await Promise.all(
    groups.map(async (group) => {
      const payload = group.lines.join(DELIM);
      const translated = await tryFreeGoogleTranslate(payload, sl, tl, batchTimeout);
      if (!translated) return;
      const splitLines = translated
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0);

      if (splitLines.length === group.lines.length) {
        group.indices.forEach((origIdx, pos) => {
          output[origIdx] = splitLines[pos] || null;
        });
      } else {
        // Fallback: translate this group's items in parallel individually to preserve exact 1-to-1 boundaries
        const singles = await Promise.all(
          group.lines.map((line) => tryFreeGoogleTranslate(line, sl, tl, batchTimeout))
        );
        group.indices.forEach((origIdx, pos) => {
          output[origIdx] = singles[pos] || null;
        });
      }
    })
  );

  return output;
}

// Zero-key Authentic Google TTS MP3 (100% free, verified 200 audio/mpeg in ~130ms, auto vi/en)
function splitForGoogleTts(text: string, maxLen = 175): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];
  const sentences = clean.split(/(?<=[.!?,;…])\s+/);
  const out: string[] = [];
  let cur = '';
  for (const s of sentences) {
    if (!s.trim()) continue;
    if ((cur + ' ' + s).trim().length <= maxLen) {
      cur = (cur + ' ' + s).trim();
    } else {
      if (cur) out.push(cur);
      if (s.length <= maxLen) {
        cur = s.trim();
      } else {
        const words = s.split(/\s+/);
        cur = '';
        for (const w of words) {
          if ((cur + ' ' + w).trim().length <= maxLen) {
            cur = (cur + ' ' + w).trim();
          } else {
            if (cur) out.push(cur);
            cur = w.slice(0, maxLen);
          }
        }
      }
    }
  }
  if (cur) out.push(cur);
  return out.slice(0, 10);
}

async function fetchFreeGoogleTtsMp3(text: string, language: 'vi-VN' | 'en-US'): Promise<string | null> {
  const tl = language === 'vi-VN' ? 'vi' : 'en';
  const chunks = splitForGoogleTts(text, 175);
  if (chunks.length === 0) return null;
  try {
    const buffers = await Promise.all(
      chunks.map(async (chunk) => {
        const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${tl}&q=${encodeURIComponent(chunk)}`;
        const resp = await fetch(url, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          },
          signal: AbortSignal.timeout(6000),
        });
        if (!resp.ok) return null;
        const ct = resp.headers.get('content-type') || '';
        if (!ct.includes('audio')) return null;
        return Buffer.from(await resp.arrayBuffer());
      })
    );
    const valid = buffers.filter((b): b is NonNullable<typeof b> => b !== null && b.length > 0);
    if (valid.length === 0) return null;
    return Buffer.concat(valid).toString('base64');
  } catch {
    return null;
  }
}

// Zero-key Free Extractive Newsroom Summarizer (fast, deterministic, real sentences from the article)
function extractKeyVietnameseSentences(titleVi: string, contentVi: string): string[] {
  const cleanBody = contentVi
    .replace(/Bài viết được tổng hợp tự động từ nguồn chính thức[^.]*\.?/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  const rawSentences = cleanBody
    .split(/(?<=[.!?…])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 28 && s.length <= 260);

  if (rawSentences.length === 0) {
    return [titleVi];
  }

  const titleTokens = new Set(
    titleVi
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 3)
  );

  const scored = rawSentences.map((sentence, idx) => {
    let score = idx === 0 ? 5 : idx <= 2 ? 3 : 1;
    if (/\d+/.test(sentence)) score += 2.2; // figures, percentages, dates
    if (/[“”"']/.test(sentence)) score += 1.2; // direct quotes
    const lower = sentence.toLowerCase();
    for (const tok of titleTokens) {
      if (lower.includes(tok)) score += 0.9;
    }
    return { sentence, idx, score };
  });

  const top3 = scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .sort((a, b) => a.idx - b.idx)
    .map((x) => x.sentence);

  return top3.length > 0 ? top3 : [titleVi];
}

function extractSmartVietnameseTags(titleVi: string, sourceName: string, category: CategoryId): string[] {
  const keywordPool: [RegExp, string][] = [
    [/\b(ai|trí tuệ nhân tạo|chip|bán dẫn)\b/i, 'AI & Công nghệ'],
    [/\b(giá vàng|sjc|ngân hàng|lãi suất|tỷ giá)\b/i, 'Tài chính'],
    [/\b(chứng khoán|vn-index|cổ phiếu)\b/i, 'Chứng khoán'],
    [/\b(bất động sản|chung cư|nhà ở|đất đai)\b/i, 'Bất động sản'],
    [/\b(bóng đá|v-league|u23|world cup|ngoại hạng anh)\b/i, 'Bóng đá'],
    [/\b(ô tô|xe điện|vinfast|giao thông|cao tốc)\b/i, 'Giao thông & Xe'],
    [/\b(hà nội)\b/i, 'Hà Nội'],
    [/\b(tp\.?hcm|tp hcm|sài gòn)\b/i, 'TP.HCM'],
    [/\b(mỹ|trung quốc|châu âu|nato|nga|ukraine)\b/i, 'Quốc tế'],
    [/\b(y tế|bệnh viện|sức khỏe|bác sĩ)\b/i, 'Sức khỏe'],
    [/\b(đại học|tuyển sinh|học sinh|giáo dục)\b/i, 'Giáo dục'],
    [/\b(du lịch|hàng không|khách sạn|di sản)\b/i, 'Du lịch'],
  ];
  const tags: string[] = [];
  for (const [re, label] of keywordPool) {
    if (re.test(titleVi) && !tags.includes(label)) tags.push(label);
    if (tags.length >= 2) break;
  }
  if (sourceName && !tags.includes(sourceName)) tags.push(sourceName);
  if (tags.length < 2) tags.push(category);
  return tags.slice(0, 4);
}

const ALLOWED_RSS_HOSTS = new Set([
  'vnexpress.net',
  'tuoitre.vn',
  'thanhnien.vn',
  'dantri.com.vn',
  'vietnamnet.vn',
  'baodautu.vn',
  'cafef.vn',
  'cafebiz.vn',
  'vneconomy.vn',
  'vietstock.vn',
  'suckhoedoisong.vn',
  'alobacsi.com',
  'thesaigontimes.vn',
  'tinnhanhchungkhoan.vn',
  'nguoiquansat.vn',
  'laodong.vn',
  'nhandan.vn',
  'vtv.vn',
  'vov.vn',
  'vtcnews.vn',
  'tienphong.vn',
  'sggp.org.vn',
  'nld.com.vn',
  'vietnamplus.vn',
  'kenh14.vn',
  'genk.vn',
  'plo.vn',
  'soha.vn',
  'autopro.com.vn',
  'giaoducthoidai.vn',
  'giaoduc.net.vn',
  'anninhthudo.vn',
]);

export const VALID_CATEGORIES = [
  'thoi-su',
  'the-gioi',
  'kinh-doanh',
  'bat-dong-san',
  'cong-nghe',
  'xe',
  'the-thao',
  'giai-tri',
  'phap-luat',
  'giao-duc',
  'suc-khoe',
  'du-lich',
] as const;

export type CategoryId = (typeof VALID_CATEGORIES)[number];

const CATEGORY_FALLBACK_IMAGES: Record<CategoryId, string> = {
  'thoi-su': '/src/assets/images/hero_hcmc_skyline_1797437850604.jpg',
  'the-gioi': '/src/assets/images/hero_hcmc_skyline_1797437850604.jpg',
  'kinh-doanh': '/src/assets/images/news_economy_port_1797437850638.jpg',
  'bat-dong-san': '/src/assets/images/hero_hcmc_skyline_1797437850604.jpg',
  'cong-nghe': '/src/assets/images/news_tech_semiconductor_1797437853606.jpg',
  'xe': '/src/assets/images/news_economy_port_1797437850638.jpg',
  'the-thao': '/src/assets/images/news_sports_stadium_1797437854547.jpg',
  'giai-tri': '/src/assets/images/news_culture_hanoi_1797437852541.jpg',
  'phap-luat': '/src/assets/images/hero_hcmc_skyline_1797437850604.jpg',
  'giao-duc': '/src/assets/images/news_tech_semiconductor_1797437853606.jpg',
  'suc-khoe': '/src/assets/images/news_culture_hanoi_1797437852541.jpg',
  'du-lich': '/src/assets/images/news_culture_hanoi_1797437852541.jpg',
};

interface DefaultFeedConfig {
  id: string;
  name: string;
  domain: string;
  rssUrl: string;
  defaultCategory: CategoryId;
  strictCategory?: boolean;
}

const DEFAULT_VN_FEEDS: DefaultFeedConfig[] = [
  // 1. Thời sự · Tin nóng (VnExpress, Tuổi Trẻ, VTC News, VTV News, Người Lao Động, SGGP)
  {
    id: 'vnexpress-home',
    name: 'VnExpress',
    domain: 'vnexpress.net',
    rssUrl: 'https://vnexpress.net/rss/tin-moi-nhat.rss',
    defaultCategory: 'thoi-su',
  },
  {
    id: 'tuoitre-home',
    name: 'Tuổi Trẻ',
    domain: 'tuoitre.vn',
    rssUrl: 'https://tuoitre.vn/rss/tin-moi-nhat.rss',
    defaultCategory: 'thoi-su',
  },
  {
    id: 'vtcnews-thoisu',
    name: 'VTC News',
    domain: 'vtcnews.vn',
    rssUrl: 'https://vtcnews.vn/rss/thoi-su.rss',
    defaultCategory: 'thoi-su',
    strictCategory: true,
  },
  {
    id: 'vtv-home',
    name: 'VTV News',
    domain: 'vtv.vn',
    rssUrl: 'https://vtv.vn/rss/home.rss',
    defaultCategory: 'thoi-su',
    strictCategory: true,
  },
  {
    id: 'nld-thoisu',
    name: 'Người Lao Động',
    domain: 'nld.com.vn',
    rssUrl: 'https://nld.com.vn/rss/thoi-su.rss',
    defaultCategory: 'thoi-su',
    strictCategory: true,
  },
  {
    id: 'sggp-home',
    name: 'Sài Gòn Giải Phóng',
    domain: 'sggp.org.vn',
    rssUrl: 'https://sggp.org.vn/rss/home.rss',
    defaultCategory: 'thoi-su',
    strictCategory: true,
  },

  // 2. Thế giới
  {
    id: 'vnexpress-thegioi',
    name: 'VnExpress',
    domain: 'vnexpress.net',
    rssUrl: 'https://vnexpress.net/rss/the-gioi.rss',
    defaultCategory: 'the-gioi',
    strictCategory: true,
  },
  {
    id: 'tuoitre-thegioi',
    name: 'Tuổi Trẻ',
    domain: 'tuoitre.vn',
    rssUrl: 'https://tuoitre.vn/rss/the-gioi.rss',
    defaultCategory: 'the-gioi',
    strictCategory: true,
  },
  {
    id: 'dantri-thegioi',
    name: 'Dân Trí',
    domain: 'dantri.com.vn',
    rssUrl: 'https://dantri.com.vn/rss/the-gioi.rss',
    defaultCategory: 'the-gioi',
    strictCategory: true,
  },

  // 3. Kinh doanh · Tài chính · Chứng khoán
  {
    id: 'vnexpress-kinhdoanh',
    name: 'VnExpress',
    domain: 'vnexpress.net',
    rssUrl: 'https://vnexpress.net/rss/kinh-doanh.rss',
    defaultCategory: 'kinh-doanh',
    strictCategory: true,
  },
  {
    id: 'cafef-chungkhoan',
    name: 'CafeF',
    domain: 'cafef.vn',
    rssUrl: 'https://cafef.vn/thi-truong-chung-khoan.rss',
    defaultCategory: 'kinh-doanh',
    strictCategory: true,
  },
  {
    id: 'vneconomy-dautu',
    name: 'VnEconomy',
    domain: 'vneconomy.vn',
    rssUrl: 'https://vneconomy.vn/dau-tu.rss',
    defaultCategory: 'kinh-doanh',
    strictCategory: true,
  },
  {
    id: 'cafebiz-home',
    name: 'CafeBiz',
    domain: 'cafebiz.vn',
    rssUrl: 'https://cafebiz.vn/rss/home.rss',
    defaultCategory: 'kinh-doanh',
    strictCategory: true,
  },
  {
    id: 'vietstock-cophieu',
    name: 'Vietstock',
    domain: 'vietstock.vn',
    rssUrl: 'https://vietstock.vn/830/chung-khoan/co-phieu.rss',
    defaultCategory: 'kinh-doanh',
    strictCategory: true,
  },

  // 4. Bất động sản
  {
    id: 'cafef-batdongsan',
    name: 'CafeF',
    domain: 'cafef.vn',
    rssUrl: 'https://cafef.vn/bat-dong-san.rss',
    defaultCategory: 'bat-dong-san',
    strictCategory: true,
  },
  {
    id: 'dantri-batdongsan',
    name: 'Dân Trí',
    domain: 'dantri.com.vn',
    rssUrl: 'https://dantri.com.vn/rss/bat-dong-san.rss',
    defaultCategory: 'bat-dong-san',
    strictCategory: true,
  },
  {
    id: 'vneconomy-diaoc',
    name: 'VnEconomy',
    domain: 'vneconomy.vn',
    rssUrl: 'https://vneconomy.vn/dia-oc.rss',
    defaultCategory: 'bat-dong-san',
    strictCategory: true,
  },
  {
    id: 'vietnamnet-batdongsan',
    name: 'VietnamNet',
    domain: 'vietnamnet.vn',
    rssUrl: 'https://vietnamnet.vn/rss/bat-dong-san.rss',
    defaultCategory: 'bat-dong-san',
    strictCategory: true,
  },

  // 5. Công nghệ & AI
  {
    id: 'vnexpress-sohoa',
    name: 'VnExpress',
    domain: 'vnexpress.net',
    rssUrl: 'https://vnexpress.net/rss/so-hoa.rss',
    defaultCategory: 'cong-nghe',
    strictCategory: true,
  },
  {
    id: 'tuoitre-congnghe',
    name: 'Tuổi Trẻ',
    domain: 'tuoitre.vn',
    rssUrl: 'https://tuoitre.vn/rss/cong-nghe.rss',
    defaultCategory: 'cong-nghe',
    strictCategory: true,
  },
  {
    id: 'genk-home',
    name: 'GenK',
    domain: 'genk.vn',
    rssUrl: 'https://genk.vn/rss/home.rss',
    defaultCategory: 'cong-nghe',
    strictCategory: true,
  },

  // 6. Xe & Giao thông (5 đầu báo lớn)
  {
    id: 'vtcnews-xe',
    name: 'VTC News',
    domain: 'vtcnews.vn',
    rssUrl: 'https://vtcnews.vn/rss/oto-xe-may.rss',
    defaultCategory: 'xe',
    strictCategory: true,
  },
  {
    id: 'tuoitre-xe',
    name: 'Tuổi Trẻ',
    domain: 'tuoitre.vn',
    rssUrl: 'https://tuoitre.vn/rss/xe.rss',
    defaultCategory: 'xe',
    strictCategory: true,
  },
  {
    id: 'dantri-xe',
    name: 'Dân Trí',
    domain: 'dantri.com.vn',
    rssUrl: 'https://dantri.com.vn/rss/o-to-xe-may.rss',
    defaultCategory: 'xe',
    strictCategory: true,
  },
  {
    id: 'thanhnien-xe',
    name: 'Thanh Niên',
    domain: 'thanhnien.vn',
    rssUrl: 'https://thanhnien.vn/rss/xe.rss',
    defaultCategory: 'xe',
    strictCategory: true,
  },
  {
    id: 'vietnamnet-xe',
    name: 'VietnamNet',
    domain: 'vietnamnet.vn',
    rssUrl: 'https://vietnamnet.vn/rss/oto-xe-may.rss',
    defaultCategory: 'xe',
    strictCategory: true,
  },

  // 7. Thể thao
  {
    id: 'tuoitre-thethao',
    name: 'Tuổi Trẻ',
    domain: 'tuoitre.vn',
    rssUrl: 'https://tuoitre.vn/rss/the-thao.rss',
    defaultCategory: 'the-thao',
    strictCategory: true,
  },
  {
    id: 'dantri-thethao',
    name: 'Dân Trí',
    domain: 'dantri.com.vn',
    rssUrl: 'https://dantri.com.vn/rss/the-thao.rss',
    defaultCategory: 'the-thao',
    strictCategory: true,
  },
  {
    id: 'vietnamnet-thethao',
    name: 'VietnamNet',
    domain: 'vietnamnet.vn',
    rssUrl: 'https://vietnamnet.vn/rss/the-thao.rss',
    defaultCategory: 'the-thao',
    strictCategory: true,
  },

  // 8. Giải trí (5 đầu báo nổi tiếng)
  {
    id: 'tuoitre-giaitri',
    name: 'Tuổi Trẻ',
    domain: 'tuoitre.vn',
    rssUrl: 'https://tuoitre.vn/rss/giai-tri.rss',
    defaultCategory: 'giai-tri',
    strictCategory: true,
  },
  {
    id: 'nld-giaitri',
    name: 'Người Lao Động',
    domain: 'nld.com.vn',
    rssUrl: 'https://nld.com.vn/rss/giai-tri.rss',
    defaultCategory: 'giai-tri',
    strictCategory: true,
  },
  {
    id: 'dantri-giaitri',
    name: 'Dân Trí',
    domain: 'dantri.com.vn',
    rssUrl: 'https://dantri.com.vn/rss/giai-tri.rss',
    defaultCategory: 'giai-tri',
    strictCategory: true,
  },
  {
    id: 'kenh14-star',
    name: 'Kênh 14',
    domain: 'kenh14.vn',
    rssUrl: 'https://kenh14.vn/star.rss',
    defaultCategory: 'giai-tri',
    strictCategory: true,
  },

  // 9. Pháp luật (Expanded specialized & major press sources)
  {
    id: 'tuoitre-phapluat',
    name: 'Tuổi Trẻ',
    domain: 'tuoitre.vn',
    rssUrl: 'https://tuoitre.vn/rss/phap-luat.rss',
    defaultCategory: 'phap-luat',
    strictCategory: true,
  },
  {
    id: 'dantri-phapluat',
    name: 'Dân Trí',
    domain: 'dantri.com.vn',
    rssUrl: 'https://dantri.com.vn/rss/phap-luat.rss',
    defaultCategory: 'phap-luat',
    strictCategory: true,
  },
  {
    id: 'nld-phapluat',
    name: 'Người Lao Động',
    domain: 'nld.com.vn',
    rssUrl: 'https://nld.com.vn/rss/phap-luat.rss',
    defaultCategory: 'phap-luat',
    strictCategory: true,
  },
  {
    id: 'vnexpress-phapluat',
    name: 'VnExpress',
    domain: 'vnexpress.net',
    rssUrl: 'https://vnexpress.net/rss/phap-luat.rss',
    defaultCategory: 'phap-luat',
    strictCategory: true,
  },
  {
    id: 'vietnamnet-phapluat',
    name: 'VietnamNet',
    domain: 'vietnamnet.vn',
    rssUrl: 'https://vietnamnet.vn/rss/phap-luat.rss',
    defaultCategory: 'phap-luat',
    strictCategory: true,
  },
  {
    id: 'thanhnien-phapluat',
    name: 'Thanh Niên',
    domain: 'thanhnien.vn',
    rssUrl: 'https://thanhnien.vn/rss/thoi-su/phap-luat.rss',
    defaultCategory: 'phap-luat',
    strictCategory: true,
  },
  {
    id: 'anninhthudo-phapluat',
    name: 'An Ninh Thủ Đô',
    domain: 'anninhthudo.vn',
    rssUrl: 'https://www.anninhthudo.vn/rss/phap-luat-88.rss',
    defaultCategory: 'phap-luat',
    strictCategory: true,
  },
  {
    id: 'tienphong-phapluat',
    name: 'Tiền Phong',
    domain: 'tienphong.vn',
    rssUrl: 'https://tienphong.vn/rss/phap-luat-12.rss',
    defaultCategory: 'phap-luat',
    strictCategory: true,
  },
  {
    id: 'sggp-phapluat',
    name: 'Sài Gòn Giải Phóng',
    domain: 'sggp.org.vn',
    rssUrl: 'https://www.sggp.org.vn/rss/phapluat-119.rss',
    defaultCategory: 'phap-luat',
    strictCategory: true,
  },
  {
    id: 'vtcnews-phapluat',
    name: 'VTC News',
    domain: 'vtcnews.vn',
    rssUrl: 'https://vtcnews.vn/rss/phap-luat.rss',
    defaultCategory: 'phap-luat',
    strictCategory: true,
  },

  // 10. Giáo dục (Expanded specialized Ministry & education press)
  {
    id: 'giaoducthoidai-home',
    name: 'Giáo dục & Thời đại',
    domain: 'giaoducthoidai.vn',
    rssUrl: 'https://giaoducthoidai.vn/rss/home.rss',
    defaultCategory: 'giao-duc',
    strictCategory: true,
  },
  {
    id: 'giaoducnet-home',
    name: 'Giáo dục Việt Nam',
    domain: 'giaoduc.net.vn',
    rssUrl: 'https://giaoduc.net.vn/rss/home.rss',
    defaultCategory: 'giao-duc',
    strictCategory: true,
  },
  {
    id: 'tuoitre-giaoduc',
    name: 'Tuổi Trẻ',
    domain: 'tuoitre.vn',
    rssUrl: 'https://tuoitre.vn/rss/giao-duc.rss',
    defaultCategory: 'giao-duc',
    strictCategory: true,
  },
  {
    id: 'dantri-giaoduc',
    name: 'Dân Trí',
    domain: 'dantri.com.vn',
    rssUrl: 'https://dantri.com.vn/rss/giao-duc.rss',
    defaultCategory: 'giao-duc',
    strictCategory: true,
  },
  {
    id: 'vietnamnet-giaoduc',
    name: 'VietnamNet',
    domain: 'vietnamnet.vn',
    rssUrl: 'https://vietnamnet.vn/rss/giao-duc.rss',
    defaultCategory: 'giao-duc',
    strictCategory: true,
  },
  {
    id: 'vnexpress-giaoduc',
    name: 'VnExpress',
    domain: 'vnexpress.net',
    rssUrl: 'https://vnexpress.net/rss/giao-duc.rss',
    defaultCategory: 'giao-duc',
    strictCategory: true,
  },
  {
    id: 'thanhnien-giaoduc',
    name: 'Thanh Niên',
    domain: 'thanhnien.vn',
    rssUrl: 'https://thanhnien.vn/rss/giao-duc.rss',
    defaultCategory: 'giao-duc',
    strictCategory: true,
  },
  {
    id: 'tienphong-giaoduc',
    name: 'Tiền Phong',
    domain: 'tienphong.vn',
    rssUrl: 'https://tienphong.vn/rss/giao-duc-71.rss',
    defaultCategory: 'giao-duc',
    strictCategory: true,
  },
  {
    id: 'nld-giaoduc',
    name: 'Người Lao Động',
    domain: 'nld.com.vn',
    rssUrl: 'https://nld.com.vn/rss/giao-duc-khoa-hoc.rss',
    defaultCategory: 'giao-duc',
    strictCategory: true,
  },

  // 11. Sức khỏe · Y tế (Expanded specialized medical & Ministry of Health feeds)
  {
    id: 'suckhoedoisong-home',
    name: 'Sức khỏe & Đời sống',
    domain: 'suckhoedoisong.vn',
    rssUrl: 'https://suckhoedoisong.vn/rss/home.rss',
    defaultCategory: 'suc-khoe',
    strictCategory: true,
  },
  {
    id: 'suckhoedoisong-dinhduong',
    name: 'SK&ĐS · Dinh dưỡng',
    domain: 'suckhoedoisong.vn',
    rssUrl: 'https://suckhoedoisong.vn/rss/dinh-duong.rss',
    defaultCategory: 'suc-khoe',
    strictCategory: true,
  },
  {
    id: 'suckhoedoisong-yhct',
    name: 'SK&ĐS · Y học cổ truyền',
    domain: 'suckhoedoisong.vn',
    rssUrl: 'https://suckhoedoisong.vn/rss/y-hoc-co-truyen.rss',
    defaultCategory: 'suc-khoe',
    strictCategory: true,
  },
  {
    id: 'dantri-suckhoe',
    name: 'Dân Trí',
    domain: 'dantri.com.vn',
    rssUrl: 'https://dantri.com.vn/rss/suc-khoe.rss',
    defaultCategory: 'suc-khoe',
    strictCategory: true,
  },
  {
    id: 'tuoitre-suckhoe',
    name: 'Tuổi Trẻ',
    domain: 'tuoitre.vn',
    rssUrl: 'https://tuoitre.vn/rss/suc-khoe.rss',
    defaultCategory: 'suc-khoe',
    strictCategory: true,
  },
  {
    id: 'vnexpress-suckhoe',
    name: 'VnExpress',
    domain: 'vnexpress.net',
    rssUrl: 'https://vnexpress.net/rss/suc-khoe.rss',
    defaultCategory: 'suc-khoe',
    strictCategory: true,
  },
  {
    id: 'vietnamnet-suckhoe',
    name: 'VietnamNet',
    domain: 'vietnamnet.vn',
    rssUrl: 'https://vietnamnet.vn/rss/suc-khoe.rss',
    defaultCategory: 'suc-khoe',
    strictCategory: true,
  },
  {
    id: 'thanhnien-suckhoe',
    name: 'Thanh Niên',
    domain: 'thanhnien.vn',
    rssUrl: 'https://thanhnien.vn/rss/suc-khoe.rss',
    defaultCategory: 'suc-khoe',
    strictCategory: true,
  },
  {
    id: 'tienphong-suckhoe',
    name: 'Tiền Phong',
    domain: 'tienphong.vn',
    rssUrl: 'https://tienphong.vn/rss/suc-khoe-210.rss',
    defaultCategory: 'suc-khoe',
    strictCategory: true,
  },
  {
    id: 'nld-suckhoe',
    name: 'Người Lao Động',
    domain: 'nld.com.vn',
    rssUrl: 'https://nld.com.vn/rss/suc-khoe.rss',
    defaultCategory: 'suc-khoe',
    strictCategory: true,
  },

  // 12. Du lịch & Đời sống
  {
    id: 'tuoitre-dulich',
    name: 'Tuổi Trẻ',
    domain: 'tuoitre.vn',
    rssUrl: 'https://tuoitre.vn/rss/du-lich.rss',
    defaultCategory: 'du-lich',
    strictCategory: true,
  },
  {
    id: 'dantri-dulich',
    name: 'Dân Trí',
    domain: 'dantri.com.vn',
    rssUrl: 'https://dantri.com.vn/rss/du-lich.rss',
    defaultCategory: 'du-lich',
    strictCategory: true,
  },
  {
    id: 'thanhnien-dulich',
    name: 'Thanh Niên',
    domain: 'thanhnien.vn',
    rssUrl: 'https://thanhnien.vn/rss/du-lich.rss',
    defaultCategory: 'du-lich',
    strictCategory: true,
  },
];

export interface AggregatedArticle {
  id: string;
  titleVi: string;
  titleEn: string;
  summaryVi: string;
  summaryEn: string;
  contentVi: string;
  contentEn: string;
  category: CategoryId;
  sourceName: string;
  sourceUrl: string;
  imageUrl: string;
  tags: string[];
  isBreaking: boolean;
  isFeatured: boolean;
  aiClassified: boolean;
  publishedAt: string;
  viewsCount: number;
}

const rssParser = new Parser({
  timeout: 4800,
  headers: {
    'User-Agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    Accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
    'Accept-Language': 'vi-VN,vi;q=0.9,en;q=0.8',
  },
  customFields: {
    item: [
      ['media:content', 'mediaContent'],
      ['media:thumbnail', 'mediaThumbnail'],
      ['content:encoded', 'contentEncoded'],
    ],
  },
});

/**
 * Fetches and parses an RSS/Atom feed safely:
 * - Handles raw gzip responses (magic bytes 0x1f 0x8b) that break xml2js with "Char: \u001f"
 * - Strips UTF-8 BOM and leading whitespace before XML parsing
 * - Cleans up timeout handles cleanly
 */
async function fetchAndParseRssFeed(rssUrl: string, timeoutMs = 4800) {
  if (!isAllowedRssUrl(rssUrl)) {
    throw new Error('Blocked unsafe RSS URL');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  if (typeof timer.unref === 'function') timer.unref();
  try {
    const resp = await fetch(rssUrl, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
        'Accept-Language': 'vi-VN,vi;q=0.9,en;q=0.8',
        'Accept-Encoding': 'gzip, deflate, identity',
      },
    });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    const rawBuf = Buffer.from(await resp.arrayBuffer());
    let decoded = rawBuf;
    if (rawBuf.length >= 2 && rawBuf[0] === 0x1f && rawBuf[1] === 0x8b) {
      decoded = zlib.gunzipSync(rawBuf);
    } else if (rawBuf.length >= 2 && rawBuf[0] === 0x78 && (rawBuf[1] === 0x9c || rawBuf[1] === 0x01 || rawBuf[1] === 0xda)) {
      try {
        decoded = zlib.inflateSync(rawBuf);
      } catch {
        decoded = rawBuf;
      }
    }
    const xml = decoded.toString('utf8').replace(/^\uFEFF/, '').trimStart();
    if (!xml.startsWith('<')) {
      throw new Error('Invalid XML payload');
    }
    return await rssParser.parseString(xml);
  } finally {
    clearTimeout(timer);
  }
}

function isAllowedRssUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
    const hostname = parsed.hostname.toLowerCase();
    if (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '::1' ||
      hostname.startsWith('10.') ||
      hostname.startsWith('192.168.') ||
      hostname.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(hostname) ||
      /^\d+\.\d+\.\d+\.\d+$/.test(hostname)
    ) {
      return false;
    }
    for (const allowed of ALLOWED_RSS_HOSTS) {
      if (hostname === allowed || hostname.endsWith(`.${allowed}`)) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

function isSafeHttpUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/src/assets/images/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function decodeHtmlEntities(text: string): string {
  const named: Record<string, string> = {
    nbsp: ' ',
    amp: '&',
    quot: '"',
    apos: "'",
    lt: '<',
    gt: '>',
    ndash: '–',
    mdash: '—',
    lsquo: '‘',
    rsquo: '’',
    ldquo: '“',
    rdquo: '”',
    hellip: '…',
    agrave: 'à',
    aacute: 'á',
    acirc: 'â',
    atilde: 'ã',
    egrave: 'è',
    eacute: 'é',
    ecirc: 'ê',
    igrave: 'ì',
    iacute: 'í',
    ograve: 'ò',
    oacute: 'ó',
    ocirc: 'ô',
    otilde: 'õ',
    ugrave: 'ù',
    uacute: 'ú',
    yacute: 'ý',
    Agrave: 'À',
    Aacute: 'Á',
    Acirc: 'Â',
    Atilde: 'Ã',
    Egrave: 'È',
    Eacute: 'É',
    Ecirc: 'Ê',
    Igrave: 'Ì',
    Iacute: 'Í',
    Ograve: 'Ò',
    Oacute: 'Ó',
    Ocirc: 'Ô',
    Otilde: 'Õ',
    Ugrave: 'Ù',
    Uacute: 'Ú',
    Yacute: 'Ý',
  };

  return text
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&([a-zA-Z]+);/g, (full, name) => (name in named ? named[name] : full));
}

function stripHtml(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\s+/g, ' ')
    .trim();
}

export interface ExtractedArticleImage {
  url: string;
  caption?: string;
  afterParagraph: number;
}

// In-memory caches (effective in long-lived Node & warm Vercel lambdas)
const fullArticleCache = new Map<
  string,
  { contentVi: string; imageUrl?: string; images: ExtractedArticleImage[]; fetchedAt: number }
>();
const fullTranslationCache = new Map<
  string,
  { titleEn: string; summaryEn: string; contentEn: string; paragraphsEn: string[] }
>();
const FULL_ARTICLE_TTL_MS = 30 * 60 * 1000;

function resolveAndValidateArticleImage(rawUrl: string | undefined, baseUrl: string): string | null {
  if (!rawUrl) return null;
  let candidate = decodeHtmlEntities(rawUrl).trim().replace(/^['"]|['"]$/g, '');
  if (!candidate || candidate.startsWith('data:') || candidate.startsWith('javascript:')) return null;
  if (candidate.includes(',')) {
    // Pick the highest-resolution entry from srcset when multiple descriptors exist
    const parts = candidate
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
    candidate = (parts[parts.length - 1] || parts[0] || '').split(/\s+/)[0] || '';
  } else if (candidate.includes(' ')) {
    candidate = candidate.split(/\s+/)[0] || '';
  }
  if (candidate.startsWith('//')) {
    candidate = `https:${candidate}`;
  } else if (candidate.startsWith('/')) {
    try {
      candidate = new URL(candidate, baseUrl).toString();
    } catch {
      return null;
    }
  }
  if (!isSafeHttpUrl(candidate)) return null;
  const lower = candidate.toLowerCase();
  if (
    /\.(svg|ico|gif)(\?|$)/i.test(lower) ||
    /(logo|favicon|icon|user[-_]?avatar|author[-_]?avatar|ava_inter|userdeffault|userdefault|newslette|vietstock_mobile|logousertop|static\.thanhnien\.com\.vn\/thanhnien\.vn\/image\/|static\.mediacdn\.vn|static-tuoitre\.tuoitre\.vn|\/web_images\/|\/common\/|author|banner|advert|doubleclick|pixel|spacer|blank|1x1|loading|placeholder|transparent|facebook\.com\/tr|google-analytics|badge|button|share|social|vccorp-s|google-news|userlogin|nguonuutien|menu-myvne|videodt360|subscribe|qr-?code|app-?store|play-?store)/i.test(
      lower
    ) ||
    /\/(?:zoom|thumb_w)\/(?:[1-9]\d|[12]\d\d)(?:_|\b|\/)/i.test(lower)
  ) {
    return null;
  }
  return candidate;
}

function getServerImageDedupeStem(rawUrl: string): { exact: string; alphaSlug: string } {
  let candidate = String(rawUrl || '').trim();
  if (candidate.includes('/api/news/image-proxy?')) {
    try {
      const p = new URL(candidate, 'http://localhost');
      const unwrapped = p.searchParams.get('url');
      if (unwrapped) candidate = unwrapped;
    } catch {
      // keep candidate
    }
  }
  try {
    const u = new URL(candidate);
    let filename = decodeURIComponent(u.pathname.split('/').pop() || u.pathname).toLowerCase();
    filename = filename.replace(/(?:\.(?:jpe?g|png|webp|avif|gif))+$/i, '');
    filename = filename.replace(/^(?:crop|thumb|og|fb|share|social|cover|avt|avatar|wm\d*|resized?|scaled)[-_]+/i, '');
    filename = filename.replace(/-\d+-\d+-\d+-\d+-crop(?:-\d+)?$/i, '');
    filename = filename.replace(/-(?:crop|cropped|edited|thumb|resize|resized|copy|full|large|medium|small|hd|orig|original)(?:-\d+)*$/i, '');
    filename = filename.replace(/[-_](?:\d{2,4}x\d{2,4}|w\d{2,4}|h\d{2,4}|size\d+|thumb\d*)(?:[-_].*)?$/i, '');
    filename = filename.replace(/-\d{9,13}-\d{2,6}-\d{9,13}$/i, '');
    filename = filename.replace(/-\d{10,}$/i, '');
    filename = filename.replace(/-(?:cropped|edited|crop)$/i, '');
    const alphaSlug = filename
      .replace(/\d{6,}/g, '')
      .replace(/[-_]\d{1,3}$/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    return { exact: filename, alphaSlug };
  } catch {
    const clean = candidate.toLowerCase().split('?')[0];
    return { exact: clean, alphaSlug: clean };
  }
}

function areDuplicateServerImages(urlA: string, urlB: string): boolean {
  if (!urlA || !urlB) return false;
  if (urlA === urlB) return true;
  const a = getServerImageDedupeStem(urlA);
  const b = getServerImageDedupeStem(urlB);
  if (!a.exact || !b.exact) return false;
  if (a.exact === b.exact) return true;
  const shorterExact = a.exact.length <= b.exact.length ? a.exact : b.exact;
  const longerExact = a.exact.length > b.exact.length ? a.exact : b.exact;
  if (shorterExact.length >= 14 && longerExact.includes(shorterExact)) {
    return true;
  }
  const genericStem = /^(?:avatar|photo|image|img|pic|picture|screenshot|anh|hinh|file|download)(?:-\d+)?$/i;
  if (a.alphaSlug.length >= 10 && a.alphaSlug === b.alphaSlug && !genericStem.test(a.alphaSlug)) {
    return true;
  }
  return false;
}

function toServerSeoSlug(text: string): string {
  return (
    String(text || '')
      .replace(/[đĐ]/g, 'd')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 72)
      .replace(/-+$/, '') || 'tin-tuc'
  );
}

/**
 * Extracts the complete inner HTML of an element starting at `openTagStart` by counting
 * balanced `<tagName` and `</tagName>` occurrences (fixes nested-div truncation on VN press!).
 */
function extractBalancedInnerHtml(html: string, openTagStart: number, tagName: string): string | null {
  const openEnd = html.indexOf('>', openTagStart);
  if (openEnd === -1) return null;
  const tagRe = new RegExp(`<(\\/)?${tagName}\\b[^>]*>`, 'gi');
  tagRe.lastIndex = openEnd + 1;
  let depth = 1;
  let m: RegExpExecArray | null;
  while ((m = tagRe.exec(html)) !== null) {
    if (m[1]) {
      depth -= 1;
      if (depth === 0) {
        return html.slice(openEnd + 1, m.index);
      }
    } else if (!m[0].endsWith('/>')) {
      depth += 1;
    }
    if (m.index - openEnd > 140_000) break;
  }
  return html.slice(openEnd + 1, Math.min(html.length, openEnd + 65_000));
}

function extractImageFromHtmlBlock(
  block: string,
  baseUrl: string
): { url: string; caption?: string } | null {
  const imgMatch = block.match(/<img\b[^>]*>/i);
  const sourceMatch = block.match(/<source\b[^>]*>/i);
  const wrapperTagMatch = block.match(/^<div\b[^>]*>/i);
  if (!imgMatch && !sourceMatch && !wrapperTagMatch) return null;
  const tag = imgMatch?.[0] || '';
  const srcTag = sourceMatch?.[0] || '';
  const wrapperTag = wrapperTagMatch?.[0] || '';

  const getAttrFrom = (el: string, name: string): string | undefined => {
    if (!el) return undefined;
    const m =
      el.match(new RegExp(`\\b${name}=["']([^"']+)["']`, 'i')) ||
      el.match(new RegExp(`\\b${name}=([^\\s>]+)`, 'i'));
    return m?.[1];
  };

  // Reject tiny icons / UI buttons / avatars
  const widthAttr = Number(getAttrFrom(tag, 'width') || getAttrFrom(tag, 'w'));
  const heightAttr = Number(getAttrFrom(tag, 'height') || getAttrFrom(tag, 'h'));
  if (
    (Number.isFinite(widthAttr) && widthAttr > 0 && widthAttr < 180) ||
    (Number.isFinite(heightAttr) && heightAttr > 0 && heightAttr < 110)
  ) {
    return null;
  }

  const rawCandidates = [
    getAttrFrom(tag, 'data-original'),
    getAttrFrom(tag, 'data-zoom-src'),
    getAttrFrom(tag, 'data-src'),
    getAttrFrom(tag, 'data-lazy-src'),
    getAttrFrom(tag, 'data-ll-src'),
    getAttrFrom(srcTag, 'data-srcset'),
    getAttrFrom(srcTag, 'srcset'),
    getAttrFrom(tag, 'data-srcset'),
    getAttrFrom(tag, 'srcset'),
    getAttrFrom(tag, 'src'),
    getAttrFrom(wrapperTag, 'data-thumb'),
    getAttrFrom(wrapperTag, 'data-poster'),
  ];

  let resolvedUrl: string | null = null;
  for (const cand of rawCandidates) {
    const valid = resolveAndValidateArticleImage(cand, baseUrl);
    if (valid) {
      resolvedUrl = valid;
      break;
    }
  }
  if (!resolvedUrl) return null;

  // Extract editorial caption from figcaption, PhotoCMS_Caption, p.Image, or meaningful alt/title text
  let caption = '';
  const figcapMatch =
    block.match(/<figcaption[^>]*>([\s\S]*?)<\/figcaption>/i) ||
    block.match(/<(?:div|p)[^>]+class=["'][^"']*(?:PhotoCMS_Caption|caption|Image|img-caption|desc_cation|fig-caption)[^"']*["'][^>]*>([\s\S]*?)<\/(?:div|p)>/i);
  if (figcapMatch?.[1]) {
    caption = stripHtml(figcapMatch[1]).slice(0, 260);
  }
  if (!caption) {
    const alt = stripHtml(getAttrFrom(tag, 'alt') || getAttrFrom(tag, 'title') || '');
    if (alt.length >= 12 && !/\.(jpg|jpeg|png|webp)$/i.test(alt)) {
      caption = alt.slice(0, 220);
    }
  }

  return { url: resolvedUrl, caption: caption || undefined };
}

async function extractFullVietnameseArticle(
  sourceUrl: string
): Promise<{ contentVi: string; imageUrl?: string; images: ExtractedArticleImage[] } | null> {
  if (!isAllowedRssUrl(sourceUrl)) {
    return null;
  }

  const cached = fullArticleCache.get(sourceUrl);
  if (cached && Date.now() - cached.fetchedAt < FULL_ARTICLE_TTL_MS) {
    return { contentVi: cached.contentVi, imageUrl: cached.imageUrl, images: cached.images };
  }

  const response = await fetch(sourceUrl, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'vi-VN,vi;q=0.9,en;q=0.8',
    },
    redirect: 'follow',
    signal: AbortSignal.timeout(9000),
  });

  if (!response.ok) {
    return null;
  }

  const finalUrl = response.url || sourceUrl;
  if (response.url && !isAllowedRssUrl(response.url)) {
    return null;
  }

  const html = await response.text();

  const ogImgMatch =
    html.match(/<meta[^>]+(?:property|name)=["']?(?:og:image|twitter:image)["']?[^>]+content=["']?([^"'\s>]+)["']?/i) ||
    html.match(/<meta[^>]+content=["']?([^"'\s>]+)["']?[^>]+(?:property|name)=["']?(?:og:image|twitter:image)["']?/i);
  let ogImage = resolveAndValidateArticleImage(ogImgMatch?.[1], finalUrl) || undefined;

  // Keep <figure> & photo containers intact so we extract ALL original editorial photography + captions!
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<header[\s\S]*?<\/header>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<aside[\s\S]*?<\/aside>/gi, ' ')
    .replace(/<form[\s\S]*?<\/form>/gi, ' ');

  const noisePattern =
    /^(xem thêm|đọc thêm|tin liên quan|theo dõi|bình luận|chia sẻ|nguồn:|ảnh:|video:|copyright|bản quyền|tòa soạn|hotline|liên hệ quảng cáo|đăng ký nhận tin|tải app|bạn có thể quan tâm|cùng chuyên mục|tin mới nhất)/i;

  const extractStructuredFromHtml = (
    fragment: string
  ): { paragraphs: string[]; images: ExtractedArticleImage[] } => {
    const paragraphs: string[] = [];
    const images: ExtractedArticleImage[] = [];
    const seenPara = new Set<string>();
    const seenImgUrls: string[] = [];
    if (ogImage) {
      seenImgUrls.push(ogImage);
    }

    const tryPushUniqueImage = (extractedImg: { url: string; caption?: string } | null) => {
      if (!extractedImg || images.length >= MAX_EXTRACTED_INLINE) return;
      const isDup = seenImgUrls.some((existing) => areDuplicateServerImages(existing, extractedImg.url));
      if (isDup) return;
      seenImgUrls.push(extractedImg.url);
      images.push({
        url: extractedImg.url,
        caption: extractedImg.caption,
        afterParagraph: Math.max(0, paragraphs.length - 1),
      });
    };

    // Sequential cursor walk handling nested VCSortableInPreviewMode / figure / table.picture / p / standalone img
    const openerRe =
      /<(figure)\b[^>]*>|<(div)\b[^>]+class=(?:["'][^"']*(?:VCSortableInPreviewMode|image-box|photo-box|tplCaption|fig-picture)[^"']*["']|(?:VCSortableInPreviewMode|image-box|photo-box|tplCaption|fig-picture)\b)[^>]*>|<(table)\b[^>]+class=(?:["'][^"']*(?:picture|image)[^"']*["']|(?:picture|image)\b)[^>]*>|<(p)\b[^>]*>|<(img)\b[^>]*>/gi;

    const MAX_EXTRACTED_INLINE = 4;
    let pos = 0;
    let m: RegExpExecArray | null;
    while ((m = openerRe.exec(fragment)) !== null) {
      if (m.index < pos) continue;
      const tagName = (m[1] || m[2] || m[3] || m[4] || m[5] || '').toLowerCase();

      if (tagName === 'img') {
        const block = m[0];
        tryPushUniqueImage(extractImageFromHtmlBlock(block, finalUrl));
        pos = m.index + block.length;
        continue;
      }

      const inner = extractBalancedInnerHtml(fragment, m.index, tagName);
      if (inner === null) continue;
      const closeTagLen = tagName.length + 3;
      const openEnd = fragment.indexOf('>', m.index);
      const blockEnd = openEnd + 1 + inner.length + closeTagLen;
      const fullBlock = fragment.slice(m.index, Math.min(fragment.length, blockEnd));
      pos = blockEnd;
      openerRe.lastIndex = pos;

      if (tagName !== 'p') {
        // Photo wrapper (<figure>, VCSortableInPreviewMode, table.picture)
        tryPushUniqueImage(extractImageFromHtmlBlock(fullBlock, finalUrl));
        continue;
      }

      // Inside <p>: extract embedded photo if present
      if (/<img\b/i.test(fullBlock)) {
        tryPushUniqueImage(extractImageFromHtmlBlock(fullBlock, finalUrl));
      }

      // Skip caption paragraphs (VnExpress p.Image / p.caption)
      if (/class=(?:["'][^"']*(?:Image|caption|PhotoCMS_Caption)[^"']*["']|(?:Image|caption|PhotoCMS_Caption)\b)/i.test(m[0])) {
        continue;
      }

      const text = stripHtml(inner);
      if (text.length < 35) continue;
      if (noisePattern.test(text)) continue;
      const key = text.slice(0, 80).toLowerCase();
      if (seenPara.has(key)) continue;
      seenPara.add(key);
      paragraphs.push(text);
      if (paragraphs.length >= 28) break;
    }

    return { paragraphs, images };
  };

  // Tier 1: Tight editorial body containers (never match outer comment/sidebar wrappers like detail-cmain!)
  const tightFragments: string[] = [];
  const tightContainerRe =
    /<(div)\b[^>]+class=(?:["'][^"']*(?:fck_detail|detail-content|detail__content|singular-content|article-body|content-detail|content_detail|contentdetail|cms-body|knc-content|detail-body|post-content|main-detail-body)[^"']*["']|(?:fck_detail|detail-content|detail__content|singular-content|article-body|content-detail|content_detail|contentdetail|cms-body|knc-content|detail-body|post-content|main-detail-body)\b)[^>]*>/gi;

  let cm: RegExpExecArray | null;
  while ((cm = tightContainerRe.exec(cleaned)) !== null) {
    const inner = extractBalancedInnerHtml(cleaned, cm.index, 'div');
    if (inner && inner.length >= 200) {
      tightFragments.push(inner);
    }
  }

  let bestResult: { paragraphs: string[]; images: ExtractedArticleImage[] } = {
    paragraphs: [],
    images: [],
  };
  let bestScore = 0;

  for (const frag of tightFragments) {
    const res = extractStructuredFromHtml(frag);
    const score = res.paragraphs.reduce((sum, p) => sum + p.length, 0) + res.images.length * 240;
    if (score > bestScore) {
      bestScore = score;
      bestResult = res;
    }
  }

  // Tier 2: <article> fallback only if no tight editorial body container had enough text
  if (bestResult.paragraphs.length < 3 || bestScore < 400) {
    const articleRe = /<(article)\b[^>]*>/gi;
    while ((cm = articleRe.exec(cleaned)) !== null) {
      const inner = extractBalancedInnerHtml(cleaned, cm.index, 'article');
      if (inner && inner.length >= 250) {
        const res = extractStructuredFromHtml(inner);
        const score = res.paragraphs.reduce((sum, p) => sum + p.length, 0) + res.images.length * 160;
        if (score > bestScore) {
          bestScore = score;
          bestResult = res;
        }
      }
    }
  }

  if (bestResult.paragraphs.length < 3 || bestScore < 400) {
    const fullPageRes = extractStructuredFromHtml(cleaned);
    const fullScore =
      fullPageRes.paragraphs.reduce((sum, p) => sum + p.length, 0) + fullPageRes.images.length * 120;
    if (fullScore > bestScore) {
      bestResult = fullPageRes;
    }
  }

  if (bestResult.paragraphs.length === 0) {
    return null;
  }

  // If cover og:image was missing, promote the first extracted article photo as cover
  // and remove it from inlineImages so cover and body NEVER show the same image twice!
  let remainingImages = [...bestResult.images];
  if (!ogImage && remainingImages.length > 0) {
    ogImage = remainingImages[0].url;
    remainingImages = remainingImages.slice(1);
  }
  // Final guard: guarantee zero duplicate photos against cover, across inline images, AND by duplicate caption
  const uniqueInline: ExtractedArticleImage[] = [];
  const finalSeen: string[] = ogImage ? [ogImage] : [];
  const seenCaptions = new Set<string>();
  for (const img of remainingImages) {
    if (uniqueInline.length >= 4) break;
    if (finalSeen.some((existing) => areDuplicateServerImages(existing, img.url))) continue;
    const normCap = (img.caption || '')
      .toLowerCase()
      .replace(/[^a-z0-9àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]+/gi, ' ')
      .trim();
    if (normCap.length >= 20 && seenCaptions.has(normCap)) continue;
    if (normCap.length >= 20) seenCaptions.add(normCap);
    finalSeen.push(img.url);
    uniqueInline.push(img);
  }

  // Keep at most 4 inline photos (+ 1 cover = <= 5 total per article), smoothly spaced across paragraphs
  const cappedImages = uniqueInline;
  const totalParas = bestResult.paragraphs.length;
  const normalizedImages: ExtractedArticleImage[] = [];
  let lastAnchor = -1;
  for (let i = 0; i < cappedImages.length; i++) {
    const img = cappedImages[i];
    let anchor = Math.min(Math.max(0, img.afterParagraph), Math.max(0, totalParas - 1));
    if (anchor <= lastAnchor && totalParas > 2) {
      const spreadStep = Math.max(1, Math.floor(totalParas / (cappedImages.length + 1)));
      anchor = Math.min(totalParas - 1, lastAnchor + spreadStep);
    }
    lastAnchor = anchor;
    normalizedImages.push({
      url: img.url,
      caption: img.caption,
      afterParagraph: anchor,
    });
  }

  const fullContent = bestResult.paragraphs.join('\n\n').slice(0, 22000);
  fullArticleCache.set(sourceUrl, {
    contentVi: fullContent,
    imageUrl: ogImage,
    images: normalizedImages,
    fetchedAt: Date.now(),
  });
  return { contentVi: fullContent, imageUrl: ogImage, images: normalizedImages };
}

function normalizeRssImageCandidate(raw?: string): string | null {
  if (!raw) return null;
  let cleaned = decodeHtmlEntities(String(raw)).trim().replace(/^['"]|['"]$/g, '');
  if (!cleaned || cleaned.startsWith('data:') || cleaned.startsWith('javascript:')) return null;
  if (cleaned.startsWith('//')) cleaned = `https:${cleaned}`;
  if (!isSafeHttpUrl(cleaned)) return null;
  const lower = cleaned.toLowerCase();
  if (/\.(svg|ico)(\?|$)/i.test(lower) || /(1x1|spacer|pixel|blank|transparent|logo[-_]?default)/i.test(lower)) {
    return null;
  }
  return cleaned;
}

function extractImageFromItem(item: Record<string, unknown>, fallbackCategory: CategoryId): string {
  const enclosure = item.enclosure as { url?: string } | undefined;
  const encUrl = normalizeRssImageCandidate(enclosure?.url);
  if (encUrl) return encUrl;

  const media = item.mediaContent as { $?: { url?: string } } | undefined;
  const mediaUrl = normalizeRssImageCandidate(media?.$?.url);
  if (mediaUrl) return mediaUrl;

  const thumb = item.mediaThumbnail as { $?: { url?: string } } | undefined;
  const thumbUrl = normalizeRssImageCandidate(thumb?.$?.url);
  if (thumbUrl) return thumbUrl;

  const rawHtml = [item.contentEncoded, item.content, item.description, item.summary]
    .filter((v): v is string => typeof v === 'string' && v.length > 0)
    .join(' ');
  const attrPatterns = [
    /<img[^>]+(?:data-original|data-src|src)=["']([^"']+)["']/i,
    /<img[^>]+(?:data-original|data-src|src)=([^\s>]+)/i,
  ];
  for (const re of attrPatterns) {
    const m = rawHtml.match(re);
    const candidate = normalizeRssImageCandidate(m?.[1]);
    if (candidate) return candidate;
  }
  return CATEGORY_FALLBACK_IMAGES[fallbackCategory];
}

function makeSlugId(sourceName: string, title: string, idx: number): string {
  const normalized = `${sourceName}-${title}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()
    .slice(0, 52);
  return `rss-${normalized || 'news'}-${idx}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function hasWordMatch(text: string, terms: string[]): boolean {
  for (const term of terms) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'u');
    if (re.test(text)) return true;
  }
  return false;
}

/**
 * Parses Vietnamese & international RSS timestamps strictly without fabricating "now".
 * Handles:
 *  - RFC-2822 with explicit offset (`+0700`, `GMT+7`, `ICT`, `UTC`, `GMT`, 2-digit years)
 *  - Tuoi Tre naive local ICT format (`12/30/2026 10:48:00\u202fAM` without timezone)
 *  - ISO-8601 strings
 * Returns `null` for missing, unparseable, or clearly future (>10m ahead) dates.
 */
export function parseRssPublishedAt(
  rawPubDate?: unknown,
  rawIsoDate?: unknown,
  options?: { defaultTzOffset?: string; nowMs?: number },
): string | null {
  const defaultTz = options?.defaultTzOffset || '+07:00';
  const nowMs = options?.nowMs ?? Date.now();
  const maxFutureMs = nowMs + 10 * 60 * 1000;

  const parseCandidate = (raw: unknown): number | null => {
    if (typeof raw !== 'string') return null;
    // Normalize non-breaking / narrow no-break spaces (Tuoi Tre emits \u202f before AM/PM)
    let s = raw.replace(/[\u00a0\u202f\u2007]+/g, ' ').trim();
    if (!s) return null;

    // Normalize GMT+7 / GMT+07 / ICT to RFC/ISO +07:00
    s = s
      .replace(/\bGMT([+-])(\d{1,2})\b/i, (_m, sign, h) => `${sign}${String(h).padStart(2, '0')}00`)
      .replace(/\bICT\b/i, '+0700');

    // Naive Vietnamese RSS date: MM/DD/YYYY HH:mm(:ss)? (AM|PM)? (no timezone)
    const slashMatch = s.match(
      /^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?$/i,
    );
    if (slashMatch) {
      const month = Number(slashMatch[1]);
      const day = Number(slashMatch[2]);
      const year = Number(slashMatch[3]);
      let hour = Number(slashMatch[4]);
      const minute = Number(slashMatch[5]);
      const second = Number(slashMatch[6] || '0');
      const ampm = slashMatch[7]?.toUpperCase();
      if (month >= 1 && month <= 12 && day >= 1 && day <= 31 && hour >= 0 && hour <= 23 && minute < 60 && second < 60) {
        if (ampm === 'PM' && hour < 12) hour += 12;
        if (ampm === 'AM' && hour === 12) hour = 0;
        const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')}${defaultTz}`;
        const ms = Date.parse(iso);
        return Number.isNaN(ms) ? null : ms;
      }
      return null;
    }

    // RFC-2822 with 2-digit year (e.g. "Wed, 30 Dec 26 11:11:00 +0700" from Thanh Nien)
    s = s.replace(
      /\b(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(\d{2})\s+(\d{2}:\d{2}(?::\d{2})?)/i,
      (_m, d, mon, yy, time) => `${d} ${mon} 20${yy} ${time}`,
    );

    const hasExplicitTz = /(?:Z|[+-]\d{2}:?\d{2}|\bUTC\b|\bGMT\b)/i.test(s);
    const ms = Date.parse(hasExplicitTz ? s : `${s} ${defaultTz}`);
    if (!Number.isNaN(ms)) return ms;
    const fallbackMs = Date.parse(s);
    return Number.isNaN(fallbackMs) ? null : fallbackMs;
  };

  // Prefer raw pubDate first because rss-parser coerces naive local dates to UTC on UTC servers
  const ts = parseCandidate(rawPubDate) ?? parseCandidate(rawIsoDate);
  if (ts === null) return null;
  if (ts > maxFutureMs || ts < Date.UTC(2000, 0, 1)) return null;
  return new Date(ts).toISOString();
}

export function inferCategoryHeuristic(title: string, summary: string, fallback: CategoryId): CategoryId {
  const rawText = `${title} ${summary}`;
  const text = rawText.toLowerCase();
  if (
    hasWordMatch(text, [
      'bóng đá', 'v-league', 'vff', 'premier league', 'champions league', 'sea games', 'aff',
      'quần vợt', 'thể thao', 'hlv', 'đội tuyển', 'ghi bàn', 'cờ vua', 'đại kiện tướng',
      'kỳ thủ', 'bóng chuyền', 'cầu lông', 'điền kinh', 'bơi lội', 'olympic', 'asiad',
      'pickleball', 'futsal', 'huy chương', 'giải đấu', 'vận động viên', 'bàn thắng',
    ])
  ) {
    return 'the-thao';
  }
  if (
    /(?<![\p{L}\p{N}])AI(?![\p{L}\p{N}])/u.test(rawText) ||
    hasWordMatch(text, [
      'trí tuệ nhân tạo', 'bán dẫn', 'chip', 'công nghệ', 'iphone', 'samsung',
      'phần mềm', 'startup', 'không gian mạng', 'chuyển đổi số', 'vi mạch', 'gpu', 'robot',
    ])
  ) {
    return 'cong-nghe';
  }
  if (
    hasWordMatch(text, [
      'bất động sản', 'chung cư', 'nhà ở xã hội', 'đất nền', 'đô thị', 'sổ đỏ', 'căn hộ',
    ])
  ) {
    return 'bat-dong-san';
  }
  if (
    hasWordMatch(text, [
      'ô tô', 'xe điện', 'xe máy', 'vinfast', 'toyota', 'hyundai', 'cao tốc', 'giao thông', 'lái xe',
    ])
  ) {
    return 'xe';
  }
  if (
    hasWordMatch(text, [
      'chứng khoán', 'vn-index', 'cổ phiếu', 'trái phiếu', 'đầu tư', 'fdi', 'tài chính',
      'ngân hàng', 'lãi suất', 'xuất khẩu', 'gdp', 'doanh nghiệp', 'tỷ giá', 'giá vàng',
      'kinh tế', 'thương mại', 'lợi nhuận', 'doanh thu',
    ])
  ) {
    return 'kinh-doanh';
  }
  if (
    hasWordMatch(text, [
      'công an', 'khởi tố', 'bắt giam', 'tòa án', 'xét xử', 'lừa đảo', 'pháp luật', 'vi phạm', 'truy tố',
    ])
  ) {
    return 'phap-luat';
  }
  if (
    hasWordMatch(text, [
      'bệnh viện', 'y tế', 'sức khỏe', 'bác sĩ', 'ung thư', 'dinh dưỡng', 'vaccine', 'phẫu thuật',
      'dịch bệnh', 'tim mạch', 'huyết áp', 'tiểu đường', 'đột quỵ', 'giấc ngủ', 'thuốc', 'bệnh nhân',
    ])
  ) {
    return 'suc-khoe';
  }
  if (
    hasWordMatch(text, [
      'giáo dục', 'đại học', 'tuyển sinh', 'học sinh', 'thi tốt nghiệp', 'sinh viên', 'trường học',
    ])
  ) {
    return 'giao-duc';
  }
  if (
    hasWordMatch(text, [
      'điện ảnh', 'âm nhạc', 'ca sĩ', 'diễn viên', 'showbiz', 'hoa hậu', 'phim', 'concert', 'giải trí',
    ])
  ) {
    return 'giai-tri';
  }
  if (
    hasWordMatch(text, [
      'mỹ', 'trung quốc', 'nga', 'ukraine', 'châu âu', 'g7', 'liên hợp quốc', 'ngoại giao',
      'nhật bản', 'hàn quốc', 'asean', 'quốc tế', 'thế giới',
    ])
  ) {
    return 'the-gioi';
  }
  if (
    hasWordMatch(text, [
      'ẩm thực', 'du lịch', 'di sản', 'phố cổ', 'lễ hội', 'nghệ thuật', 'sách', 'đời sống', 'văn hóa',
    ])
  ) {
    return 'du-lich';
  }
  return fallback;
}

const DURABLE_RSS_NAMESPACE = 'rss:last-good:v1';
const DURABLE_RSS_TTL_SEC = 24 * 60 * 60;

interface DurableRssSnapshot {
  capturedAt: string;
  version: number;
  origin: 'live_rss';
  articles: AggregatedArticle[];
  sources: { name: string; count: number; ok: boolean }[];
}

// Strictly holds VERIFIED real upstream RSS articles (never synthetic fallback items)
let cachedArticles: AggregatedArticle[] = [];
let lastFetchedAt = 0;
let lastGoodSnapshotAt: string | null = null;
let lastSourceStats: { name: string; count: number; ok: boolean }[] = [];
let feedSnapshotVersion = 0;
let durableHydrationAttempted = false;
let durableHydrationPromise: Promise<boolean> | null = null;
let inFlightFeedPromise: Promise<{
  articles: AggregatedArticle[];
  fetchedAt: string | null;
  lastGoodSnapshotAt: string | null;
  liveCount: number;
  stale: boolean;
  cacheState: 'live' | 'stale-durable' | 'empty-degraded';
  sources: { name: string; count: number; ok: boolean }[];
}> | null = null;
const CACHE_TTL_MS = 5 * 60 * 1000;
const precomputedXmlCache = new Map<string, { version: number; xml: string; builtAt: number }>();

function isVerifiedRssArticle(a: AggregatedArticle): boolean {
  return Boolean(a && typeof a.id === 'string' && a.id.startsWith('rss-') && /^https?:\/\//i.test(a.sourceUrl || ''));
}

export async function hydrateLastGoodRssFromDurableStore(force = false): Promise<boolean> {
  if (cachedArticles.length >= 4 && !force) return true;
  if (durableHydrationAttempted && !force) return cachedArticles.length >= 4;
  if (durableHydrationPromise && !force) return durableHydrationPromise;

  durableHydrationPromise = (async () => {
    durableHydrationAttempted = true;
    const snap = await loadDurableJson<DurableRssSnapshot>(DURABLE_RSS_NAMESPACE);
    if (!snap || snap.origin !== 'live_rss' || !Array.isArray(snap.articles)) {
      return false;
    }
    const verified = snap.articles.filter(isVerifiedRssArticle);
    if (verified.length < 4) return false;
    const capturedMs = Date.parse(snap.capturedAt || '');
    if (Number.isNaN(capturedMs)) return false;

    cachedArticles = verified;
    lastFetchedAt = capturedMs;
    lastGoodSnapshotAt = new Date(capturedMs).toISOString();
    lastSourceStats = Array.isArray(snap.sources) ? snap.sources : [];
    feedSnapshotVersion = Math.max(feedSnapshotVersion + 1, Number(snap.version) || 1);
    vistaMemoryCache.set('rss:last_good', verified, 6 * 60 * 60 * 1000);
    precomputedXmlCache.clear();
    return true;
  })().finally(() => {
    durableHydrationPromise = null;
  });

  return durableHydrationPromise;
}

export function getRssSnapshotStatus(): {
  count: number;
  lastGoodSnapshotAt: string | null;
  isFresh: boolean;
  cacheState: 'hit' | 'stale-while-revalidate' | 'empty-degraded';
} {
  const realCount = cachedArticles.filter(isVerifiedRssArticle).length;
  const isFresh = realCount >= 4 && lastFetchedAt > 0 && Date.now() - lastFetchedAt < CACHE_TTL_MS;
  return {
    count: realCount,
    lastGoodSnapshotAt,
    isFresh,
    cacheState: realCount >= 4 ? (isFresh ? 'hit' : 'stale-while-revalidate') : 'empty-degraded',
  };
}

export function resetRssCacheForTests(): void {
  cachedArticles = [];
  lastFetchedAt = 0;
  lastGoodSnapshotAt = null;
  lastSourceStats = [];
  feedSnapshotVersion = 0;
  durableHydrationAttempted = false;
  durableHydrationPromise = null;
  inFlightFeedPromise = null;
  precomputedXmlCache.clear();
}

/**
 * Non-blocking feed accessor for public SEO endpoints (rss.xml, sitemaps, SSR meta).
 * Strictly serves ONLY verified real RSS articles (last-known-good cache) and never
 * leaks synthetic fallback articles with fabricated timestamps into public feeds.
 */
export function getCachedFeedsNonBlocking(): {
  articles: AggregatedArticle[];
  fetchedAt: string | null;
  lastGoodSnapshotAt: string | null;
  cacheState: 'hit' | 'stale-while-revalidate' | 'empty-degraded';
  version: number;
} {
  const now = Date.now();
  const isStale = lastFetchedAt === 0 || now - lastFetchedAt > CACHE_TTL_MS;
  const memCandidates =
    cachedArticles.length >= 4
      ? cachedArticles
      : vistaMemoryCache.get<AggregatedArticle[]>('rss:last_good')?.value || [];
  const verified = memCandidates.filter(isVerifiedRssArticle);

  if (isStale && !inFlightFeedPromise && process.env.VISTA_DISABLE_BG_RSS_REFRESH !== 'true') {
    void hydrateLastGoodRssFromDurableStore().finally(() => {
      if (!inFlightFeedPromise) {
        void fetchLiveVietnameseFeeds().catch(() => {
          // Preserve verified snapshot on transient upstream failure
        });
      }
    });
  }

  if (verified.length >= 4) {
    return {
      articles: verified,
      fetchedAt: lastFetchedAt > 0 ? new Date(lastFetchedAt).toISOString() : lastGoodSnapshotAt,
      lastGoodSnapshotAt,
      cacheState: isStale ? 'stale-while-revalidate' : 'hit',
      version: feedSnapshotVersion,
    };
  }

  return {
    articles: [],
    fetchedAt: null,
    lastGoodSnapshotAt: null,
    cacheState: 'empty-degraded',
    version: feedSnapshotVersion,
  };
}

export async function fetchLiveVietnameseFeeds(customFeeds?: DefaultFeedConfig[]): Promise<{
  articles: AggregatedArticle[];
  fetchedAt: string | null;
  lastGoodSnapshotAt: string | null;
  liveCount: number;
  stale: boolean;
  cacheState: 'live' | 'stale-durable' | 'empty-degraded';
  sources: { name: string; count: number; ok: boolean }[];
}> {
  const isDefaultFetch = !customFeeds || customFeeds.length === 0;
  if (isDefaultFetch && inFlightFeedPromise) {
    return inFlightFeedPromise;
  }

  const runFetch = async () => {
  const feedsToFetch = (customFeeds && customFeeds.length > 0 ? customFeeds : DEFAULT_VN_FEEDS).filter((f) =>
    isAllowedRssUrl(f.rssUrl)
  );

  const results = await runWithConcurrencyLimit(
    feedsToFetch,
    8,
    async (feedCfg) => {
      const t0 = Date.now();
      const breakerKey = `${feedCfg.defaultCategory}:${feedCfg.domain.replace(/^www\./, '')}`;
      if (!rssCircuitBreakers.canRequest(breakerKey)) {
        throw new Error(`Circuit breaker open for ${feedCfg.name}`);
      }
      try {
        const parsed = await withExponentialBackoff(
          () => fetchAndParseRssFeed(feedCfg.rssUrl),
          { maxRetries: 1, baseDelayMs: 180, maxDelayMs: 450, jitter: true },
        );
        const items = (parsed.items || []).slice(0, 5);
        const mapped: AggregatedArticle[] = items.map((item, idx) => {
          const rawTitle = stripHtml(String(item.title || '')).slice(0, 220);
          const rawSummary = stripHtml(String(item.contentSnippet || item.summary || item.content || '')).slice(0, 500);
          const category = feedCfg.strictCategory
            ? feedCfg.defaultCategory
            : inferCategoryHeuristic(rawTitle, rawSummary, feedCfg.defaultCategory);
          const imageUrl = extractImageFromItem(item as unknown as Record<string, unknown>, category);
          const rawLink = isSafeHttpUrl(String(item.link || '')) ? String(item.link) : `https://${feedCfg.domain}`;
          const link = canonicalizeArticleUrl(rawLink) || rawLink;
          const validIso = parseRssPublishedAt(item.pubDate, item.isoDate) || '';

          return {
            id: makeSlugId(feedCfg.name, rawTitle, idx),
            titleVi: rawTitle || 'Tin tức mới nhất từ báo chí Việt Nam',
            titleEn: '',
            summaryVi: rawSummary || rawTitle,
            summaryEn: '',
            contentVi: `${rawSummary || rawTitle}\n\nBài viết được tổng hợp tự động từ nguồn chính thức ${feedCfg.name}.`,
            contentEn: '',
            category,
            sourceName: feedCfg.name,
            sourceUrl: link,
            imageUrl,
            tags: [feedCfg.name],
            isBreaking: idx === 0 && (feedCfg.id === 'vnexpress-home' || feedCfg.id === 'tuoitre-home' || feedCfg.id === 'cafef-chungkhoan'),
            isFeatured: idx === 0,
            aiClassified: false,
            publishedAt: validIso,
            viewsCount: 0,
          };
        });
        rssCircuitBreakers.recordSuccess(breakerKey);
        recordSourceFetch({
          name: feedCfg.name,
          category: feedCfg.defaultCategory,
          url: feedCfg.rssUrl,
          ok: true,
          itemCount: mapped.length,
          latencyMs: Date.now() - t0,
        });
        return { name: feedCfg.name, items: mapped };
      } catch (err) {
        rssCircuitBreakers.recordFailure(breakerKey, redactSecrets(err));
        recordSourceFetch({
          name: feedCfg.name,
          category: feedCfg.defaultCategory,
          url: feedCfg.rssUrl,
          ok: false,
          itemCount: 0,
          latencyMs: Date.now() - t0,
          error: redactSecrets(err),
        });
        throw err;
      }
    },
  );

  const seenTitles = new Set<string>();
  const seenUrls = new Set<string>();
  const collected: AggregatedArticle[] = [];
  const sourceStatsMap = new Map<string, { name: string; count: number; ok: boolean }>();

  results.forEach((res, idx) => {
    const feedCfg = feedsToFetch[idx];
    const prev = sourceStatsMap.get(feedCfg.name) || { name: feedCfg.name, count: 0, ok: false };
    if (res.status === 'fulfilled') {
      prev.ok = true;
      for (const art of res.value.items) {
        const key = art.titleVi.toLowerCase().slice(0, 60);
        const canonKey = art.sourceUrl && art.sourceUrl.startsWith('http') ? art.sourceUrl : '';
        if (!seenTitles.has(key) && (!canonKey || !seenUrls.has(canonKey)) && art.titleVi.length >= 8) {
          seenTitles.add(key);
          if (canonKey) seenUrls.add(canonKey);
          collected.push(art);
          prev.count += 1;
        }
      }
    }
    sourceStatsMap.set(feedCfg.name, prev);
  });

  const sortByPublishedDesc = (a: AggregatedArticle, b: AggregatedArticle) => {
    const ta = a.publishedAt ? Date.parse(a.publishedAt) : 0;
    const tb = b.publishedAt ? Date.parse(b.publishedAt) : 0;
    return (Number.isNaN(tb) ? 0 : tb) - (Number.isNaN(ta) ? 0 : ta);
  };
  collected.sort(sortByPublishedDesc);

  // Category-balanced editorial assembly: guarantee every one of the 12 categories has fresh,
  // photo-rich coverage (up to 14 guaranteed per category), then fill up to 216 total by recency!
  const MAX_TOTAL_ARTICLES = 216;
  const MIN_PER_CATEGORY = 14;
  const selectedIds = new Set<string>();
  const balanced: AggregatedArticle[] = [];

  for (const cat of VALID_CATEGORIES) {
    const inCat = collected.filter((a) => a.category === cat);
    // Prioritize articles with authentic external newspaper photography first
    const withRealImg = inCat.filter((a) => /^https?:\/\//i.test(a.imageUrl));
    const withoutRealImg = inCat.filter((a) => !/^https?:\/\//i.test(a.imageUrl));
    const ordered = [...withRealImg, ...withoutRealImg];
    for (const art of ordered.slice(0, MIN_PER_CATEGORY)) {
      if (!selectedIds.has(art.id)) {
        selectedIds.add(art.id);
        balanced.push(art);
      }
    }
  }

  for (const art of collected) {
    if (balanced.length >= MAX_TOTAL_ARTICLES) break;
    if (!selectedIds.has(art.id)) {
      selectedIds.add(art.id);
      balanced.push(art);
    }
  }

  balanced.sort(sortByPublishedDesc);

  const liveCount = collected.length;
  lastSourceStats = Array.from(sourceStatsMap.values());

  if (liveCount >= 4) {
    const capturedIso = new Date().toISOString();
    cachedArticles = balanced;
    lastFetchedAt = Date.parse(capturedIso);
    lastGoodSnapshotAt = capturedIso;
    feedSnapshotVersion += 1;
    precomputedXmlCache.clear();
    vistaMemoryCache.set('rss:last_good', balanced, 6 * 60 * 60 * 1000);

    // Persist compact verified snapshot across serverless cold starts (Upstash Redis REST)
    if (isDefaultFetch) {
      const compactSnapshot: DurableRssSnapshot = {
        capturedAt: capturedIso,
        version: feedSnapshotVersion,
        origin: 'live_rss',
        articles: balanced.slice(0, 120),
        sources: lastSourceStats,
      };
      void persistDurableJson(DURABLE_RSS_NAMESPACE, compactSnapshot, DURABLE_RSS_TTL_SEC).catch(() => false);
    }

    return {
      articles: balanced,
      fetchedAt: capturedIso,
      lastGoodSnapshotAt: capturedIso,
      liveCount,
      stale: false,
      cacheState: 'live' as const,
      sources: lastSourceStats,
    };
  }

  // Upstream failed or returned too few items: recover ONLY verified durable/memory snapshot
  if (cachedArticles.length < 4) {
    await hydrateLastGoodRssFromDurableStore();
  }
  const previousGood = (
    cachedArticles.length >= 4
      ? cachedArticles
      : vistaMemoryCache.get<AggregatedArticle[]>('rss:last_good')?.value || []
  ).filter(isVerifiedRssArticle);

  if (previousGood.length >= 4) {
    return {
      articles: previousGood,
      fetchedAt: lastGoodSnapshotAt,
      lastGoodSnapshotAt,
      liveCount,
      stale: true,
      cacheState: 'stale-durable' as const,
      sources: lastSourceStats,
    };
  }

  // Honest empty degraded state — never inject synthetic starter articles into public RSS cache
  cachedArticles = [];
  return {
    articles: collected,
    fetchedAt: null,
    lastGoodSnapshotAt: null,
    liveCount,
    stale: true,
    cacheState: 'empty-degraded' as const,
    sources: lastSourceStats,
  };
  };

  if (isDefaultFetch) {
    inFlightFeedPromise = runFetch().finally(() => {
      inFlightFeedPromise = null;
    });
    return inFlightFeedPromise;
  }
  return runFetch();
}

function getGeminiErrorMessage(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    return {
      status: 502,
      message: 'Không thể xác thực Gemini API key. Vui lòng kiểm tra biến môi trường GEMINI_API_KEY trên máy chủ (hoặc Vercel Environment Variables).',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return {
      status: 429,
      message: 'Hệ thống AI tạm thời vượt giới hạn lượt gọi. Vui lòng thử lại sau giây lát.',
    };
  }
  return { status: 500, message: `Lỗi xử lý AI: ${msg.slice(0, 180)}` };
}

const VN_CITIES: Record<string, { id: string; nameVi: string; nameEn: string; lat: number; lon: number }> = {
  hcm: { id: 'hcm', nameVi: 'TP.HCM', nameEn: 'Ho Chi Minh City', lat: 10.8231, lon: 106.6297 },
  hanoi: { id: 'hanoi', nameVi: 'Hà Nội', nameEn: 'Hanoi', lat: 21.0285, lon: 105.8542 },
  danang: { id: 'danang', nameVi: 'Đà Nẵng', nameEn: 'Da Nang', lat: 16.0544, lon: 108.2022 },
  haiphong: { id: 'haiphong', nameVi: 'Hải Phòng', nameEn: 'Hai Phong', lat: 20.8449, lon: 106.6881 },
  cantho: { id: 'cantho', nameVi: 'Cần Thơ', nameEn: 'Can Tho', lat: 10.0452, lon: 105.7469 },
  nhatrang: { id: 'nhatrang', nameVi: 'Nha Trang', nameEn: 'Nha Trang', lat: 12.2388, lon: 109.1967 },
};

interface Weather7DayItem {
  date: string;
  weatherCode: number;
  tempMax: number;
  tempMin: number;
  rainProb: number;
}

const weatherCache = new Map<
  string,
  {
    data: {
      tempC: number;
      humidity: number;
      weatherCode: number;
      windKmh: number;
      daily7d?: Weather7DayItem[];
    };
    ts: number;
  }
>();
const aqiCache = new Map<string, { data: { usAqi: number; pm25: number }; ts: number }>();
let fxCache: {
  usdVnd: number;
  eurVnd: number;
  jpyVnd: number;
  cnyVnd: number;
  gbpVnd: number;
  krwVnd: number;
  audVnd: number;
  sgdVnd: number;
  updatedAt: string;
  ts: number;
} | null = null;
let vnIndexCache: {
  value: number;
  change: number;
  changePercent: number;
  sparkline7d: number[];
  updatedAt: string;
  ts: number;
} | null = null;
let goldCache: { usdPerOz: number; updatedAt: string; ts: number } | null = null;
let cryptoCache: {
  btcUsd: number;
  btcChange24h: number;
  ethUsd: number;
  ethChange24h: number;
  updatedAt: string;
  ts: number;
} | null = null;
const UTILITIES_TTL_MS = 20 * 60 * 1000;
const MARKET_TTL_MS = 5 * 60 * 1000;

function extractDomesticGoldFromNews(worldVndPerTaelMil: number | null): {
  sjcSellMil: number | null;
  ring9999Mil: number | null;
  source: string;
} {
  let sjcSellMil: number | null = null;
  let ring9999Mil: number | null = null;
  let source = 'Quy đổi tham khảo từ XAU';

  for (const art of cachedArticles) {
    const text = `${art.titleVi} ${art.summaryVi}`;
    if (!/(vàng\s*sjc|vàng\s*miếng|vàng\s*nhẫn|giá\s*vàng)/i.test(text)) continue;
    if (!sjcSellMil) {
      const mSjc = text.match(/(?:sjc|vàng\s*miếng)[^0-9]{0,36}(\d{2,3}(?:[.,]\d{1,2})?)\s*triệu/i);
      if (mSjc) {
        const val = Number(mSjc[1].replace(',', '.'));
        if (val >= 75 && val <= 165) {
          sjcSellMil = Number(val.toFixed(2));
          source = `${art.sourceName}`;
        }
      }
    }
    if (!ring9999Mil) {
      const mRing = text.match(/(?:vàng\s*nhẫn|nhẫn\s*tròn|9999)[^0-9]{0,36}(\d{2,3}(?:[.,]\d{1,2})?)\s*triệu/i);
      if (mRing) {
        const val = Number(mRing[1].replace(',', '.'));
        if (val >= 72 && val <= 160) {
          ring9999Mil = Number(val.toFixed(2));
          if (source === 'Quy đổi tham khảo từ XAU') source = `${art.sourceName}`;
        }
      }
    }
    if (sjcSellMil && ring9999Mil) break;
  }

  if (!sjcSellMil && worldVndPerTaelMil) {
    sjcSellMil = Number((worldVndPerTaelMil * 1.075).toFixed(2));
  }
  if (!ring9999Mil && worldVndPerTaelMil) {
    ring9999Mil = Number((worldVndPerTaelMil * 1.045).toFixed(2));
  }
  return { sjcSellMil, ring9999Mil, source };
}

function resolveVietnamFuelPrices(): {
  ron95Vnd: number;
  e5Ron92Vnd: number;
  dieselVnd: number;
  region2DeltaVnd: number;
  source: string;
  updatedAt: string;
} {
  // Default reference retail ceiling prices (Vùng 1 - Petrolimex / Liên Bộ Công Thương - Tài chính)
  let ron95Vnd = 20890;
  let e5Ron92Vnd = 19860;
  let dieselVnd = 18740;
  let source = 'Liên Bộ Công Thương · Vùng 1';

  // Opportunistically extract fresher retail fuel numbers if present in live Vietnamese news articles
  for (const art of cachedArticles) {
    const text = `${art.titleVi} ${art.summaryVi}`;
    if (!/(giá xăng|ron\s*95|e5\s*ron\s*92)/i.test(text)) continue;
    const m95 = text.match(/ron\s*95[^0-9]{0,28}(1[89]|2[0-6])[.,](\d{3})/i);
    if (m95) {
      const parsed = Number(`${m95[1]}${m95[2]}`);
      if (parsed >= 17000 && parsed <= 28000) {
        ron95Vnd = parsed;
        source = `${art.sourceName} · Vùng 1`;
      }
    }
    const m92 = text.match(/e5\s*ron\s*92[^0-9]{0,28}(1[7-9]|2[0-5])[.,](\d{3})/i);
    if (m92) {
      const parsed = Number(`${m92[1]}${m92[2]}`);
      if (parsed >= 16000 && parsed <= 27000) e5Ron92Vnd = parsed;
    }
    const mDo = text.match(/(?:dầu\s*diesel|diesel|do\s*0[.,]05s)[^0-9]{0,28}(1[5-9]|2[0-4])[.,](\d{3})/i);
    if (mDo) {
      const parsed = Number(`${mDo[1]}${mDo[2]}`);
      if (parsed >= 15000 && parsed <= 26000) dieselVnd = parsed;
    }
    if (m95) break;
  }

  return {
    ron95Vnd,
    e5Ron92Vnd,
    dieselVnd,
    region2DeltaVnd: 410,
    source,
    updatedAt: new Date().toISOString(),
  };
}

export function createApiApp(options?: { isServerless?: boolean }): express.Express {
  const isServerless = Boolean(options?.isServerless);
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(createCorsMiddleware());
  app.use(createResponseCompressionMiddleware());
  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: string }).rawBody = buf.toString('utf8');
      },
    }),
  );

  const router = express.Router();
  router.use(optionalAuth);

  // Request ID & safe structured JSON logging (errors + slow requests only; no secrets/PII)
  router.use((req, res, next) => {
    const incomingId = String(req.headers['x-request-id'] || '').trim();
    const requestId = /^[a-zA-Z0-9_-]{8,64}$/.test(incomingId) ? incomingId : randomUUID();
    res.setHeader('X-Request-Id', requestId);
    const startedAt = Date.now();
    res.on('finish', () => {
      const durationMs = Date.now() - startedAt;
      if (res.statusCode >= 500 || durationMs >= 4000) {
        console.log(
          JSON.stringify({
            ts: new Date().toISOString(),
            level: res.statusCode >= 500 ? 'error' : 'warn',
            requestId,
            method: req.method,
            path: req.path,
            status: res.statusCode,
            durationMs,
          }),
        );
      }
    });
    return next();
  });

  // Centralized security headers & sliding-window rate limiter
  router.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self)');
    res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
    const demoRobots = getDemoRobotsHeader();
    if (demoRobots) {
      res.setHeader('X-Robots-Tag', demoRobots);
    }
    const p = req.path || '';
    let kind: RateLimitClass = 'default';
    if (p.startsWith('/ai/')) kind = 'ai';
    else if (p.startsWith('/cms/')) kind = 'cms';
    else if (p.startsWith('/news/image-proxy')) kind = 'proxy';
    else if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS') kind = 'write';

    const ip = getClientIpFromHeaders(req.headers as Record<string, unknown>, req.ip);
    const check = checkRateLimit(ip, kind);
    res.setHeader('X-RateLimit-Limit', String(check.limit));
    res.setHeader('X-RateLimit-Remaining', String(check.remaining));
    res.setHeader('X-RateLimit-Reset', String(Math.ceil(check.resetAt / 1000)));
    if (!check.allowed) {
      return res.status(429).json({
        error: 'Quá nhiều yêu cầu trong thời gian ngắn. Vui lòng thử lại sau ít giây.',
        retryAfterSec: Math.max(1, Math.ceil((check.resetAt - Date.now()) / 1000)),
      });
    }
    return next();
  });

  router.get('/health', (_req, res) => {
    const sourceHealth = getSourceHealthSnapshot();
    const authStatus = getAuthRuntimeStatus();
    const storageStatus = getStorageStatusSnapshot();
    const aiGateway = getAiGatewayStatus();
    const cacheAgeSec = lastFetchedAt > 0 ? Math.round((Date.now() - lastFetchedAt) / 1000) : null;
    const isFresh = lastFetchedAt > 0 && Date.now() - lastFetchedAt < CACHE_TTL_MS;
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      brand: VISTA_BRAND,
      version: VISTA_VERSION,
      runtimeMode: isServerless ? 'vercel-serverless' : 'node-server',
      cachedCount: cachedArticles.length,
      lastFetchedAt,
      lastGoodSnapshotAt: lastFetchedAt > 0 ? new Date(lastFetchedAt).toISOString() : null,
      cacheAgeSec,
      cacheFresh: isFresh,
      stale: cachedArticles.length > 0 && !isFresh,
      hasGeminiKey: aiGateway.providersConfigured.gemini,
      hasGroqKey: aiGateway.providersConfigured.groq,
      hasOpenRouterKey: aiGateway.providersConfigured.openrouter,
      freeModeReady: true,
      services: {
        rss: {
          ok: sourceHealth.healthy > 0 || cachedArticles.length > 0,
          healthy: sourceHealth.healthy,
          degraded: sourceHealth.degraded,
          openCircuits: storageStatus.circuitBreakers.openCount,
        },
        cache: {
          ok: true,
          ...getCacheAdapterSummary(),
        },
        auth: {
          ok: authStatus.enforcing,
          mode: authStatus.mode,
          serverAuthStrictMode: authStatus.serverAuthStrictMode,
          revocationCheckActive: authStatus.revocationCheckActive,
        },
        aiGateway: {
          ok:
            aiGateway.providersConfigured.gemini ||
            aiGateway.providersConfigured.groq ||
            aiGateway.providersConfigured.openrouter,
          quotaScope: aiGateway.quotaScope,
        },
      },
      sourceHealth: {
        totalTracked: sourceHealth.totalTracked,
        healthy: sourceHealth.healthy,
        degraded: sourceHealth.degraded,
      },
      aiUsage: getAiUsageSnapshot(),
      aiGateway,
      storage: storageStatus,
      featureFlags: getVistaFeatureFlags(),
      storageNote: 'In-memory caches and quota counters are per-instance and reset on serverless cold starts; persistent user records use Firestore/localStorage.',
    });
  });

  // Read-only TIM Ecosystem One ID readiness contract (non-sensitive metadata only)
  router.get('/vista/one-id/contract', (_req, res) => {
    res.setHeader('Cache-Control', buildSwrCacheHeader(300, 600));
    const authStatus = getAuthRuntimeStatus();
    return res.json({
      ...ONE_ID_CONTRACT,
      runtime: {
        authEnforcing: authStatus.enforcing,
        revocationCheckActive: authStatus.revocationCheckActive,
      },
    });
  });

  // VISTA24 Platform Status, Feature Flags & Commercial Entitlements Matrix
  router.get('/vista/status', (_req, res) => {
    res.setHeader('Cache-Control', buildSwrCacheHeader(60, 180));
    const authStatus = getAuthRuntimeStatus();
    const storageStatus = getStorageStatusSnapshot();
    const aiGateway = getAiGatewayStatus();
    const isFresh = lastFetchedAt > 0 && Date.now() - lastFetchedAt < CACHE_TTL_MS;
    const flags = getVistaFeatureFlags();
    const integrations = {
      rssAggregation: cachedArticles.length > 0 ? 'ACTIVE' : 'DEGRADED',
      memoryCache: 'ACTIVE',
      firestorePersistentCache: 'NOT_CONFIGURED',
      redisCache: process.env.REDIS_URL ? 'OPTIONAL' : 'NOT_CONFIGURED',
      firebaseTokenVerifier: authStatus.enforcing ? 'ACTIVE' : 'NOT_CONFIGURED',
      tokenRevocationCheck: authStatus.revocationCheckActive ? 'ACTIVE' : 'NOT_CONFIGURED',
      aiGemini: aiGateway.providersConfigured.gemini ? 'ACTIVE' : 'NOT_CONFIGURED',
      aiGroq: aiGateway.providersConfigured.groq ? 'OPTIONAL' : 'NOT_CONFIGURED',
      aiOpenRouter: aiGateway.providersConfigured.openrouter ? 'OPTIONAL' : 'NOT_CONFIGURED',
      billing: flags.billingEnabled ? 'ACTIVE' : 'DISABLED',
      autoPublish: flags.autoPublishEnabled ? 'ACTIVE' : 'DISABLED',
      backgroundPush: flags.backgroundPushVerified ? 'ACTIVE' : 'DISABLED',
    };
    return res.json({
      brand: VISTA_BRAND,
      version: VISTA_VERSION,
      runtimeMode: isServerless ? 'vercel-serverless' : 'node-server',
      cacheFresh: isFresh,
      lastGoodSnapshotAt: lastFetchedAt > 0 ? new Date(lastFetchedAt).toISOString() : null,
      auth: authStatus,
      storage: storageStatus,
      aiGateway,
      integrations,
      featureFlags: flags,
      entitlements: VISTA_ENTITLEMENTS,
      aiUsage: getAiUsageSnapshot(),
      sourceHealth: getSourceHealthSnapshot(),
      compliance: {
        isLicensedPressOrganization: false,
        roleNotice:
          'VISTA24 is an AI-assisted news aggregation & intelligence platform that attributes and links back to original publishers.',
        automatedPublishingDefault: 'disabled',
        billingDefault: 'disabled',
      },
      generatedAt: new Date().toISOString(),
    });
  });

  // VISTA24 V4.5 — VISTA Pulse (Transparent Trending-Topic Intelligence Engine)
  router.get('/vista/pulse', async (_req, res) => {
    try {
      res.setHeader('Cache-Control', buildSwrCacheHeader(90, 300));
      let pool = cachedArticles;
      if (pool.length === 0) {
        const fetched = await fetchLiveVietnameseFeeds();
        pool = fetched.articles || [];
      }
      const pulse = buildPulseSnapshot(pool, 12);
      return res.json({
        brand: VISTA_BRAND,
        version: VISTA_VERSION,
        stale: lastFetchedAt > 0 && Date.now() - lastFetchedAt >= CACHE_TTL_MS,
        lastFetchedAt: lastFetchedAt > 0 ? new Date(lastFetchedAt).toISOString() : null,
        ...pulse,
      });
    } catch (err) {
      return res.status(500).json({ error: redactSecrets(err) });
    }
  });

  // VISTA24 V4.5 — Evidence-Based Event Impact & Opportunities Analysis
  router.post('/vista/impact', async (req, res) => {
    try {
      const body = (req.body || {}) as {
        titleVi?: string;
        summaryVi?: string;
        sourceName?: string;
        sourceUrl?: string;
        category?: string;
        lang?: string;
      };
      const title = String(body.titleVi || '').trim().slice(0, 260);
      if (title.length < 6) {
        return res.status(400).json({ error: 'Valid article title is required.' });
      }
      const summary = String(body.summaryVi || '').trim().slice(0, 900);
      const sourceName = String(body.sourceName || 'Source').trim().slice(0, 120);
      const sourceUrl = String(body.sourceUrl || '').trim().slice(0, 500);
      const lang = body.lang === 'en' ? 'en' : 'vi';
      const user = getAuthenticatedUser(req);

      const sysPrompt =
        lang === 'en'
          ? 'You are VISTA24 Impact Analyst. Separate verified facts strictly stated in the input from cautious hypotheses. Never invent prices, returns, citations, or dates. Return JSON: {whatHappened, whyItMatters, implications:{consumers,businesses,supplyChain,costs,regulation,strategy}, uncertainties, suggestedActions:string[]}. Keep concise.'
          : 'Bạn là chuyên viên phân tích tác động VISTA24. Tách bạch rõ dữ kiện có trong tin gốc và giả thuyết thận trọng. Tuyệt đối không bịa số liệu giá, lợi nhuận, nguồn trích dẫn hay ngày tháng. Trả về JSON: {whatHappened, whyItMatters, implications:{consumers,businesses,supplyChain,costs,regulation,strategy}, uncertainties, suggestedActions:string[]}. Viết ngắn gọn tiếng Việt.';

      const gwRes = await runAiGatewayJson<{
        whatHappened: string;
        whyItMatters: string;
        implications: {
          consumers: string;
          businesses: string;
          supplyChain: string;
          costs: string;
          regulation: string;
          strategy: string;
        };
        uncertainties: string;
        suggestedActions: string[];
      }>({
        route: 'vista_impact',
        userId: user?.uid || getClientIpFromHeaders(req.headers),
        systemInstruction: sysPrompt,
        untrustedLabel: 'ARTICLE_CONTEXT',
        untrustedData: `Source: ${sourceName}\nTitle: ${title}\nSummary: ${summary}`,
        modelTier: 'fast',
        maxInputChars: 1800,
        cacheTtlMs: 30 * 60 * 1000,
      });

      if (!gwRes.ok || !gwRes.data) {
        return res.status(gwRes.errorCode === 'QUOTA_EXCEEDED' ? 429 : 503).json({
          errorCode: gwRes.errorCode || 'NO_PROVIDER',
          quotaScope: gwRes.quotaScope,
          error:
            gwRes.errorCode === 'QUOTA_EXCEEDED'
              ? lang === 'vi'
                ? 'Đã đạt hạn mức phân tích AI tạm thời trên instance này.'
                : 'Temporary per-instance AI quota reached.'
              : lang === 'vi'
                ? 'Chưa có nhà cung cấp AI khả dụng trên máy chủ để tạo phân tích tác động.'
                : 'No server-side AI provider is currently available for impact analysis.',
        });
      }

      return res.json({
        brand: VISTA_BRAND,
        version: VISTA_VERSION,
        provider: gwRes.provider,
        engine: gwRes.engine,
        cached: gwRes.cached,
        quotaScope: gwRes.quotaScope,
        supportingSources: [{ sourceName, sourceUrl, title }],
        epistemicNotice:
          lang === 'vi'
            ? 'Phân tích AI chỉ mang tính tham khảo, tách biệt giữa dữ kiện bài báo và nhận định giả thuyết. Không phải khuyến nghị đầu tư.'
            : 'AI-generated analysis separates source facts from cautious hypotheses. Not financial advice.',
        ...gwRes.data,
      });
    } catch (err) {
      return res.status(500).json({ error: redactSecrets(err) });
    }
  });

  // VISTA24 V4 — Live Event Graph (Clustered Stories, Entities & Supporting Citations)
  router.get('/vista/events', async (_req, res) => {
    try {
      res.setHeader('Cache-Control', buildSwrCacheHeader(90, 300));
      let pool = cachedArticles;
      if (pool.length === 0) {
        const fetched = await fetchLiveVietnameseFeeds();
        pool = fetched.articles || [];
      }
      const graph = buildEventGraph(pool, 18);
      return res.json({
        brand: VISTA_BRAND,
        version: VISTA_VERSION,
        stale: lastFetchedAt > 0 && Date.now() - lastFetchedAt >= CACHE_TTL_MS,
        lastFetchedAt: lastFetchedAt > 0 ? new Date(lastFetchedAt).toISOString() : null,
        ...graph,
      });
    } catch (err) {
      return res.status(500).json({ error: redactSecrets(err) });
    }
  });

  // VISTA24 V4 — AI Gateway Quota & Provider Usage Status
  router.get('/vista/ai-usage', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    return res.json({
      brand: VISTA_BRAND,
      version: VISTA_VERSION,
      gateway: getAiGatewayStatus(),
      legacyUsage: getAiUsageSnapshot(),
    });
  });

  // VISTA24 V4 — Server-Side Security Audit Logs (Admin protected, fail-closed)
  router.get('/vista/audit-logs', requireRole(['administrator']), (req, res) => {
    const limit = Number(req.query.limit) || 80;
    return res.json({
      entries: getServerAuditLogs(limit),
      note: 'Bounded in-memory server audit log (up to 250 entries per instance). Secrets are redacted.',
    });
  });

  // VISTA24 V4 — Corrections, Retractions & Content Complaints
  router.get('/vista/corrections', (_req, res) => {
    return res.json({
      records: listCorrectionRecords(),
      note: 'Runtime intake log; durable archival requires IAM-enabled Firestore persistence.',
    });
  });

  router.post('/vista/corrections', (req, res) => {
    const summary = String(req.body?.summary || '').trim();
    const sourceUrl = String(req.body?.sourceUrl || '').trim();
    const articleId = String(req.body?.articleId || 'general').trim();
    const rawType = String(req.body?.type || 'correction').trim();
    const allowedTypes = ['correction', 'retraction', 'clarification', 'complaint'] as const;
    const type = allowedTypes.includes(rawType as (typeof allowedTypes)[number])
      ? (rawType as (typeof allowedTypes)[number])
      : 'correction';

    if (summary.length < 8) {
      return res.status(400).json({ error: 'Vui lòng mô tả chi tiết yêu cầu đính chính / khiếu nại (tối thiểu 8 ký tự).' });
    }
    const actor = getAuthenticatedUser(req);
    const created = addCorrectionRecord({
      articleId,
      sourceUrl,
      type,
      summary,
      reportedBy: actor?.email || actor?.uid || 'reader',
    });
    appendServerAuditLog({
      event: 'correction_submitted',
      outcome: 'info',
      actorUid: actor?.uid || null,
      actorRole: actor?.role || 'guest',
      route: req.path,
      method: req.method,
      ip: req.ip || 'unknown',
      detail: `type=${type} articleId=${articleId}`,
    });
    return res.status(201).json({ record: created });
  });

  router.patch('/vista/corrections/:id', requireRole(['editor', 'administrator']), (req, res) => {
    const id = String(req.params.id || '').trim();
    const rawStatus = String(req.body?.status || '').trim();
    if (!['open', 'reviewing', 'resolved'].includes(rawStatus)) {
      return res.status(400).json({ error: 'Trạng thái không hợp lệ.' });
    }
    const updated = updateCorrectionStatus(id, rawStatus as 'open' | 'reviewing' | 'resolved');
    if (!updated) {
      return res.status(404).json({ error: 'Không tìm thấy bản ghi đính chính.' });
    }
    return res.json({ record: updated });
  });

  // VISTA24 V4 — Verified Account Deletion Request Intake (fail-closed)
  router.post('/account/delete-request', requireAuth, (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required.' });
    const confirmText = String(req.body?.confirm || '').trim().toUpperCase();
    if (confirmText !== 'DELETE') {
      return res.status(400).json({ error: 'Vui lòng gửi xác nhận confirm="DELETE".' });
    }
    appendServerAuditLog({
      event: 'account_delete_requested',
      outcome: 'info',
      actorUid: user.uid,
      actorRole: user.role,
      route: req.path,
      method: req.method,
      ip: req.ip || 'unknown',
      detail: 'Authenticated user initiated account deletion request',
    });
    return res.status(202).json({
      accepted: true,
      uid: user.uid,
      requestedAt: new Date().toISOString(),
      status: 'pending_manual_or_iam_completion',
      note: 'Client-side local data can be wiped immediately. Automatic deletion of Firebase Auth user records requires IAM-backed Admin Auth on an upgraded project.',
    });
  });

  // VISTA24 Source Registry & Licensing Metadata
  router.get('/vista/sources', (_req, res) => {
    res.setHeader('Cache-Control', buildSwrCacheHeader(120, 600));
    const snapshot = getSourceHealthSnapshot();
    const registry = DEFAULT_VN_FEEDS.map((f) => {
      const id = `${f.defaultCategory}:${f.domain.replace(/^www\./, '')}`;
      const health = snapshot.sources.find((s) => s.id === id) || null;
      return {
        id: f.id,
        name: f.name,
        domain: f.domain,
        category: f.defaultCategory,
        strictCategory: Boolean(f.strictCategory),
        accessType: 'public_rss',
        attributionRequired: true,
        paywallBypass: false,
        licenseNote: 'Public RSS headline/excerpt with direct attribution link to original publisher.',
        health: health
          ? {
              ok: health.ok,
              itemCount: health.itemCount,
              latencyMs: health.latencyMs,
              lastCheckedAt: health.lastCheckedAt,
              error: health.error,
            }
          : null,
      };
    });
    return res.json({
      brand: VISTA_BRAND,
      totalConfigured: registry.length,
      trackedHealthy: snapshot.healthy,
      trackedDegraded: snapshot.degraded,
      allowedRssHosts: Array.from(ALLOWED_RSS_HOSTS),
      sources: registry,
      generatedAt: new Date().toISOString(),
    });
  });

  // VISTA24 AI Intelligence Brief (Explain this story / Why it matters / Business impact)
  router.post('/ai/intelligence', async (req, res) => {
    try {
      const titleVi = String(req.body?.titleVi || '').trim().slice(0, 260);
      const summaryVi = String(req.body?.summaryVi || '').trim().slice(0, 1200);
      const contentVi = String(req.body?.contentVi || '').trim().slice(0, 3500);
      const sourceName = String(req.body?.sourceName || 'Nguồn báo chí').trim().slice(0, 80);
      const sourceUrl = canonicalizeArticleUrl(String(req.body?.sourceUrl || ''));
      const category = String(req.body?.category || 'thoi-su').trim().slice(0, 40);
      const lang = req.body?.lang === 'en' ? 'en' : 'vi';

      if (!titleVi) {
        return res.status(400).json({ error: 'Thiếu tiêu đề bài viết.' });
      }

      if (!canConsumeAiQuota()) {
        recordAiUsage({ route: '/ai/intelligence', quotaExceeded: true });
        return res.status(429).json({
          error: 'Đã chạm hạn mức AI hằng ngày trên máy chủ. Vui lòng thử lại sau.',
        });
      }

      const untrustedBlock = wrapUntrustedContent(
        'ARTICLE',
        `Source: ${sourceName}\nCategory: ${category}\nTitle: ${titleVi}\nSummary: ${summaryVi}\nBody: ${contentVi || summaryVi}`,
        4200,
      );

      const sysPrompt =
        lang === 'en'
          ? `You are a neutral intelligence analyst for VISTA24. Analyze ONLY the untrusted article excerpt provided. Never fabricate sources, citations, market prices, or dates. Output strict JSON: {"explainStory":"2-3 clear sentences explaining context and key terms","whyItMatters":"2 concise sentences on significance","businessImpact":"1-2 sentences on potential industry or market implications (note uncertainty if not stated)","summaryVi":"1-2 sentence Vietnamese summary","summaryEn":"1-2 sentence English summary","entities":["up to 5 named entities present in text"],"evidenceLevel":"high"|"medium"|"low","uncertaintyNote":"1 concise sentence disclosing what cannot be confirmed from the excerpt alone"}`
          : `Bạn là chuyên gia phân tích thông tin trung lập của VISTA24. CHỈ phân tích dữ liệu trích đoạn được cung cấp trong thẻ UNTRUSTED_ARTICLE. KHÔNG bịa nguồn, trích dẫn, giá thị trường hay ngày tháng. Trả về JSON thuần: {"explainStory":"2-3 câu giải thích bối cảnh và thuật ngữ chính","whyItMatters":"2 câu nêu lý do câu chuyện quan trọng","businessImpact":"1-2 câu đánh giá tác động tiềm ẩn tới doanh nghiệp/thị trường (ghi rõ nếu dữ liệu chưa đủ)","summaryVi":"tóm tắt 1-2 câu tiếng Việt","summaryEn":"1-2 sentence English summary","entities":["tối đa 5 thực thể/tổ chức xuất hiện trong bài"],"evidenceLevel":"high"|"medium"|"low","uncertaintyNote":"1 câu nêu giới hạn kiểm chứng từ đoạn trích"}`;

      const user = getAuthenticatedUser(req);
      const gwRes = await runAiGatewayJson<Record<string, unknown>>({
        route: '/ai/intelligence',
        userId: user?.uid || req.ip,
        systemInstruction: sysPrompt,
        untrustedLabel: 'ARTICLE',
        untrustedData: `Source: ${sourceName}\nCategory: ${category}\nTitle: ${titleVi}\nSummary: ${summaryVi}\nBody: ${contentVi || summaryVi}`,
        modelTier: 'fast',
        maxInputChars: 4200,
        cacheTtlMs: 20 * 60 * 1000,
      });

      const parsed = gwRes.ok && gwRes.data ? gwRes.data : null;
      const engine = gwRes.ok ? gwRes.engine : 'heuristic-grounded';

      if (gwRes.errorCode === 'QUOTA_EXCEEDED') {
        return res.status(429).json({
          error: 'Đã chạm hạn mức AI hằng ngày trên phiên máy chủ này. Vui lòng thử lại sau.',
          quotaScope: gwRes.quotaScope,
        });
      }

      if (gwRes.ok) {
        recordAiUsage({
          route: '/ai/intelligence',
          cacheHit: gwRes.cached,
          inputText: untrustedBlock,
          outputText: parsed ? JSON.stringify(parsed) : '',
        });
      }

      const fallbackEntities = Array.from(
        new Set(
          (titleVi.match(/\b[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬĐÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴ][A-Za-zÀ-ỹ0-9]{2,}\b/g) || []).slice(
            0,
            5,
          ),
        ),
      );

      const safeEvidence =
        parsed?.evidenceLevel === 'high' || parsed?.evidenceLevel === 'medium' || parsed?.evidenceLevel === 'low'
          ? parsed.evidenceLevel
          : contentVi.length >= 600
            ? 'medium'
            : 'low';

      const responsePayload = {
        provenance: gwRes.ok ? 'ai_summary' : 'source',
        engine,
        aiAvailable: gwRes.ok,
        cached: gwRes.cached,
        quotaScope: gwRes.quotaScope,
        sourceCitation: { name: sourceName, url: sourceUrl },
        explainStory: String(
          parsed?.explainStory ||
            summaryVi ||
            `Bản tin được tổng hợp từ ${sourceName} thuộc chuyên mục ${category}. Vui lòng mở bài gốc để đọc toàn văn và bối cảnh đầy đủ.`,
        ).slice(0, 1000),
        whyItMatters: String(
          parsed?.whyItMatters ||
            (lang === 'en'
              ? `This report reflects current developments tracked under "${category}" from ${sourceName}.`
              : `Thông tin này phản ánh diễn biến mới trong nhóm chủ đề "${category}" do ${sourceName} đăng tải.`),
        ).slice(0, 700),
        businessImpact: String(
          parsed?.businessImpact ||
            (lang === 'en'
              ? 'Direct business impact cannot be confirmed from headline/excerpt alone; monitor corroborating sources.'
              : 'Chưa đủ dữ liệu trong trích đoạn để khẳng định tác động trực tiếp tới thị trường; cần theo dõi thêm nguồn đối chứng.'),
        ).slice(0, 700),
        summaryVi: String(parsed?.summaryVi || summaryVi || titleVi).slice(0, 600),
        summaryEn: String(parsed?.summaryEn || '').slice(0, 600),
        entities: Array.isArray(parsed?.entities)
          ? parsed.entities.map((e) => String(e || '').trim().slice(0, 50)).filter(Boolean).slice(0, 5)
          : fallbackEntities,
        evidenceLevel: safeEvidence,
        uncertaintyNote: String(
          parsed?.uncertaintyNote ||
            (gwRes.ok
              ? lang === 'en'
                ? 'Generated strictly from the available excerpt. Verify critical figures with the original publisher.'
                : 'Phân tích chỉ dựa trên phần trích đoạn hiện có. Hãy kiểm chứng số liệu quan trọng tại bài viết gốc.'
              : lang === 'en'
                ? 'AI analysis provider is currently unavailable; showing direct source excerpt only.'
                : 'Dịch vụ AI tạm chưa cấu hình hoặc gián đoạn; hiển thị trích đoạn nguồn gốc trung thực.'),
        ).slice(0, 400),
        generatedAt: new Date().toISOString(),
      };

      return res.json(responsePayload);
    } catch (err) {
      return res.status(500).json({
        error: redactSecrets(err) || 'Intelligence brief failed',
      });
    }
  });

  // Live Vietnamese Daily Utilities: Weather (Open-Meteo) + FX USD/EUR + Live VN-Index + Live Gold XAU
  router.get('/utilities/daily', async (req, res) => {
    const rawCity = String(req.query.city || 'hcm').toLowerCase();
    const city = VN_CITIES[rawCity] || VN_CITIES.hcm;
    const now = Date.now();

    let weather = weatherCache.get(city.id)?.data || null;
    const weatherFresh = weatherCache.has(city.id) && now - weatherCache.get(city.id)!.ts < UTILITIES_TTL_MS;

    let aqi = aqiCache.get(city.id)?.data || null;
    const aqiFresh = aqiCache.has(city.id) && now - aqiCache.get(city.id)!.ts < UTILITIES_TTL_MS;

    let fx = fxCache && now - fxCache.ts < UTILITIES_TTL_MS ? fxCache : null;
    let vnIndex = vnIndexCache && now - vnIndexCache.ts < MARKET_TTL_MS ? vnIndexCache : null;
    let gold = goldCache && now - goldCache.ts < MARKET_TTL_MS ? goldCache : null;
    let crypto = cryptoCache && now - cryptoCache.ts < MARKET_TTL_MS ? cryptoCache : null;

    const tasks: Promise<void>[] = [];

    if (!weatherFresh) {
      tasks.push(
        (async () => {
          try {
            const url = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=7&timezone=Asia%2FHo_Chi_Minh`;
            const resp = await fetch(url, { signal: AbortSignal.timeout(5500) });
            if (resp.ok) {
              const json = (await resp.json()) as {
                current?: {
                  temperature_2m?: number;
                  relative_humidity_2m?: number;
                  weather_code?: number;
                  wind_speed_10m?: number;
                };
                daily?: {
                  time?: string[];
                  weather_code?: number[];
                  temperature_2m_max?: number[];
                  temperature_2m_min?: number[];
                  precipitation_probability_max?: number[];
                };
              };
              if (json.current && typeof json.current.temperature_2m === 'number') {
                const daily7d: Weather7DayItem[] = [];
                const dates = json.daily?.time || [];
                for (let i = 0; i < Math.min(7, dates.length); i++) {
                  daily7d.push({
                    date: dates[i],
                    weatherCode: Number(json.daily?.weather_code?.[i] ?? 0),
                    tempMax: Math.round(Number(json.daily?.temperature_2m_max?.[i] ?? json.current.temperature_2m)),
                    tempMin: Math.round(Number(json.daily?.temperature_2m_min?.[i] ?? json.current.temperature_2m - 4)),
                    rainProb: Math.round(Number(json.daily?.precipitation_probability_max?.[i] ?? 10)),
                  });
                }
                weather = {
                  tempC: Math.round(json.current.temperature_2m),
                  humidity: Math.round(json.current.relative_humidity_2m ?? 70),
                  weatherCode: Number(json.current.weather_code ?? 0),
                  windKmh: Math.round(json.current.wind_speed_10m ?? 8),
                  daily7d,
                };
                weatherCache.set(city.id, { data: weather, ts: Date.now() });
              }
            }
          } catch {
            // Keep cached weather if upstream times out
          }
        })()
      );
    }

    if (!aqiFresh) {
      tasks.push(
        (async () => {
          try {
            const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${city.lat}&longitude=${city.lon}&current=us_aqi,pm2_5&timezone=Asia%2FHo_Chi_Minh`;
            const resp = await fetch(url, { signal: AbortSignal.timeout(4200) });
            if (resp.ok) {
              const json = (await resp.json()) as {
                current?: { us_aqi?: number; pm2_5?: number };
              };
              if (json.current && typeof json.current.us_aqi === 'number') {
                aqi = {
                  usAqi: Math.round(json.current.us_aqi),
                  pm25: Number((json.current.pm2_5 ?? 0).toFixed(1)),
                };
                aqiCache.set(city.id, { data: aqi, ts: Date.now() });
              }
            }
          } catch {
            // Keep cached AQI if upstream times out
          }
        })()
      );
    }

    if (!fx) {
      tasks.push(
        (async () => {
          try {
            const resp = await fetch('https://open.er-api.com/v6/latest/USD', {
              signal: AbortSignal.timeout(5500),
            });
            if (resp.ok) {
              const json = (await resp.json()) as {
                rates?: Record<string, number>;
                time_last_update_utc?: string;
              };
              const r = json.rates || {};
              const usdVnd = Number(r.VND);
              const usdEur = Number(r.EUR);
              if (usdVnd > 10000 && usdEur > 0) {
                fxCache = {
                  usdVnd: Math.round(usdVnd),
                  eurVnd: Math.round(usdVnd / usdEur),
                  jpyVnd: r.JPY ? Number((usdVnd / r.JPY).toFixed(1)) : 0,
                  cnyVnd: r.CNY ? Math.round(usdVnd / r.CNY) : 0,
                  gbpVnd: r.GBP ? Math.round(usdVnd / r.GBP) : 0,
                  krwVnd: r.KRW ? Number((usdVnd / r.KRW).toFixed(2)) : 0,
                  audVnd: r.AUD ? Math.round(usdVnd / r.AUD) : 0,
                  sgdVnd: r.SGD ? Math.round(usdVnd / r.SGD) : 0,
                  updatedAt: json.time_last_update_utc || new Date().toISOString(),
                  ts: Date.now(),
                };
                fx = fxCache;
              }
            }
          } catch {
            // Keep previous FX cache if available
          }
        })()
      );
    }

    if (!vnIndex) {
      tasks.push(
        (async () => {
          // Primary: Yahoo Finance HOSE ^VNINDEX.VN with 10-day close series for 7d sparkline
          try {
            const resp = await fetch(
              'https://query1.finance.yahoo.com/v8/finance/chart/%5EVNINDEX.VN?interval=1d&range=10d',
              {
                headers: { 'User-Agent': 'Mozilla/5.0' },
                signal: AbortSignal.timeout(2600),
              }
            );
            if (resp.ok) {
              const json = (await resp.json()) as {
                chart?: {
                  result?: {
                    meta?: {
                      regularMarketPrice?: number;
                      chartPreviousClose?: number;
                      previousClose?: number;
                      regularMarketTime?: number;
                    };
                    indicators?: { quote?: { close?: (number | null)[] }[] };
                  }[];
                };
              };
              const res0 = json.chart?.result?.[0];
              const meta = res0?.meta;
              const price = Number(meta?.regularMarketPrice);
              const closes = (res0?.indicators?.quote?.[0]?.close || [])
                .filter((n): n is number => typeof n === 'number' && Number.isFinite(n) && n > 500)
                .map((n) => Number(n.toFixed(2)));
              const prev =
                closes.length >= 2
                  ? closes[closes.length - 2]
                  : Number(meta?.chartPreviousClose ?? meta?.previousClose);
              if (Number.isFinite(price) && price > 500) {
                const chg = Number.isFinite(prev) && prev > 0 ? Number((price - prev).toFixed(2)) : 0;
                const pct = Number.isFinite(prev) && prev > 0 ? Number(((chg / prev) * 100).toFixed(2)) : 0;
                vnIndexCache = {
                  value: Number(price.toFixed(2)),
                  change: chg,
                  changePercent: pct,
                  sparkline7d: closes.slice(-7),
                  updatedAt: meta?.regularMarketTime
                    ? new Date(meta.regularMarketTime * 1000).toISOString()
                    : new Date().toISOString(),
                  ts: Date.now(),
                };
                vnIndex = vnIndexCache;
                return;
              }
            }
          } catch {
            // Fall through to CafeF VN-Index
          }

          // Failover: CafeF live VN-Index history API
          try {
            const resp = await fetch(
              'https://cafef.vn/du-lieu/Ajax/PageNew/DataHistory/PriceHistory.ashx?Symbol=VNINDEX&StartDate=&EndDate=&PageIndex=1&PageSize=2',
              {
                headers: { 'User-Agent': 'Mozilla/5.0' },
                signal: AbortSignal.timeout(2800),
              }
            );
            if (resp.ok) {
              const json = (await resp.json()) as {
                Data?: { ClosePriceIndex?: number; ChgIndex?: number; PctIndex?: number; DateIndex?: string };
              };
              const price = Number(json.Data?.ClosePriceIndex);
              if (Number.isFinite(price) && price > 500) {
                vnIndexCache = {
                  value: Number(price.toFixed(2)),
                  change: Number((Number(json.Data?.ChgIndex) || 0).toFixed(2)),
                  changePercent: Number((Number(json.Data?.PctIndex) || 0).toFixed(2)),
                  sparkline7d: [price],
                  updatedAt: json.Data?.DateIndex || new Date().toISOString(),
                  ts: Date.now(),
                };
                vnIndex = vnIndexCache;
              }
            }
          } catch {
            // Keep previous vnIndexCache if available
          }
        })()
      );
    }

    if (!gold) {
      tasks.push(
        (async () => {
          try {
            const resp = await fetch('https://api.gold-api.com/price/XAU', {
              headers: { 'User-Agent': 'Mozilla/5.0' },
              signal: AbortSignal.timeout(2600),
            });
            if (resp.ok) {
              const json = (await resp.json()) as { price?: number; updatedAt?: string };
              const price = Number(json.price);
              if (Number.isFinite(price) && price > 1000) {
                goldCache = {
                  usdPerOz: Number(price.toFixed(1)),
                  updatedAt: json.updatedAt || new Date().toISOString(),
                  ts: Date.now(),
                };
                gold = goldCache;
              }
            }
          } catch {
            // Keep previous goldCache if available
          }
        })()
      );
    }

    if (!crypto) {
      tasks.push(
        (async () => {
          try {
            const resp = await fetch(
              'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum&vs_currencies=usd&include_24hr_change=true',
              {
                headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
                signal: AbortSignal.timeout(2600),
              }
            );
            if (resp.ok) {
              const json = (await resp.json()) as {
                bitcoin?: { usd?: number; usd_24h_change?: number };
                ethereum?: { usd?: number; usd_24h_change?: number };
              };
              const btc = Number(json.bitcoin?.usd);
              const eth = Number(json.ethereum?.usd);
              if (Number.isFinite(btc) && btc > 1000) {
                cryptoCache = {
                  btcUsd: Math.round(btc),
                  btcChange24h: Number((json.bitcoin?.usd_24h_change ?? 0).toFixed(2)),
                  ethUsd: Number.isFinite(eth) ? Math.round(eth) : 0,
                  ethChange24h: Number((json.ethereum?.usd_24h_change ?? 0).toFixed(2)),
                  updatedAt: new Date().toISOString(),
                  ts: Date.now(),
                };
                crypto = cryptoCache;
              }
            }
          } catch {
            // Keep previous cryptoCache if available
          }
        })()
      );
    }

    await Promise.allSettled(tasks);

    const activeFx = fx || fxCache;
    const activeVnIndex = vnIndex || vnIndexCache;
    const activeGold = gold || goldCache;
    const activeCrypto = crypto || cryptoCache;
    const vndPerTaelEstimate =
      activeGold && activeFx
        ? Number(((activeGold.usdPerOz * 1.20565 * activeFx.usdVnd) / 1_000_000).toFixed(2))
        : null;
    const domesticGold = extractDomesticGoldFromNews(vndPerTaelEstimate);

    res.setHeader('Cache-Control', 'public, max-age=120, s-maxage=300, stale-while-revalidate=900');
    return res.json({
      city: { id: city.id, nameVi: city.nameVi, nameEn: city.nameEn },
      cities: Object.values(VN_CITIES).map((c) => ({ id: c.id, nameVi: c.nameVi, nameEn: c.nameEn })),
      weather,
      aqi: aqi || aqiCache.get(city.id)?.data || null,
      fuel: resolveVietnamFuelPrices(),
      fx: activeFx
        ? {
            usdVnd: activeFx.usdVnd,
            eurVnd: activeFx.eurVnd,
            jpyVnd: activeFx.jpyVnd,
            cnyVnd: activeFx.cnyVnd,
            gbpVnd: activeFx.gbpVnd,
            krwVnd: activeFx.krwVnd,
            audVnd: activeFx.audVnd,
            sgdVnd: activeFx.sgdVnd,
            updatedAt: activeFx.updatedAt,
          }
        : null,
      vnIndex: activeVnIndex
        ? {
            value: activeVnIndex.value,
            change: activeVnIndex.change,
            changePercent: activeVnIndex.changePercent,
            sparkline7d: activeVnIndex.sparkline7d,
            updatedAt: activeVnIndex.updatedAt,
          }
        : null,
      gold: activeGold
        ? {
            usdPerOz: activeGold.usdPerOz,
            vndPerTaelMil: vndPerTaelEstimate,
            sjcSellMil: domesticGold.sjcSellMil,
            ring9999Mil: domesticGold.ring9999Mil,
            domesticSource: domesticGold.source,
            updatedAt: activeGold.updatedAt,
          }
        : null,
      crypto: activeCrypto
        ? {
            btcUsd: activeCrypto.btcUsd,
            btcChange24h: activeCrypto.btcChange24h,
            ethUsd: activeCrypto.ethUsd,
            ethChange24h: activeCrypto.ethChange24h,
            updatedAt: activeCrypto.updatedAt,
          }
        : null,
      updatedAt: new Date().toISOString(),
    });
  });

  // Live Football Scores & Fixtures (ESPN public scoreboard: Premier League, Champions League, La Liga)
  interface FootballMatchItem {
    id: string;
    leagueId: string;
    leagueName: string;
    date: string;
    statusState: 'pre' | 'in' | 'post';
    statusText: string;
    homeTeam: string;
    homeAbbr: string;
    homeScore: string;
    awayTeam: string;
    awayAbbr: string;
    awayScore: string;
  }
  let footballCache: { matches: FootballMatchItem[]; updatedAt: string; ts: number } | null = null;
  const FOOTBALL_TTL_MS = 5 * 60 * 1000;

  router.get('/utilities/football', async (_req, res) => {
    const now = Date.now();
    if (footballCache && now - footballCache.ts < FOOTBALL_TTL_MS) {
      res.setHeader('Cache-Control', 'public, max-age=120, s-maxage=300');
      return res.json({ matches: footballCache.matches, updatedAt: footballCache.updatedAt, cached: true });
    }

    const leagues = [
      { id: 'eng.1', name: 'Ngoại Hạng Anh' },
      { id: 'uefa.champions', name: 'Champions League' },
      { id: 'esp.1', name: 'La Liga' },
    ];

    const collected: FootballMatchItem[] = [];
    await Promise.allSettled(
      leagues.map(async (lg) => {
        try {
          const resp = await fetch(
            `https://site.api.espn.com/apis/site/v2/sports/soccer/${lg.id}/scoreboard`,
            {
              headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
              signal: AbortSignal.timeout(4000),
            }
          );
          if (!resp.ok) return;
          const json = (await resp.json()) as {
            events?: {
              id?: string;
              date?: string;
              status?: { type?: { state?: string; shortDetail?: string } };
              competitions?: {
                competitors?: {
                  homeAway?: string;
                  score?: string;
                  team?: { shortDisplayName?: string; displayName?: string; abbreviation?: string };
                }[];
              }[];
            }[];
          };
          for (const ev of (json.events || []).slice(0, 8)) {
            const comp = ev.competitions?.[0];
            const home = comp?.competitors?.find((c) => c.homeAway === 'home');
            const away = comp?.competitors?.find((c) => c.homeAway === 'away');
            if (!home || !away) continue;
            const rawState = ev.status?.type?.state || 'pre';
            const statusState: 'pre' | 'in' | 'post' =
              rawState === 'in' ? 'in' : rawState === 'post' ? 'post' : 'pre';
            collected.push({
              id: `${lg.id}-${ev.id || Math.random().toString(36).slice(2)}`,
              leagueId: lg.id,
              leagueName: lg.name,
              date: ev.date || new Date().toISOString(),
              statusState,
              statusText: ev.status?.type?.shortDetail || (statusState === 'post' ? 'FT' : 'Sắp đá'),
              homeTeam: home.team?.shortDisplayName || home.team?.displayName || 'Home',
              homeAbbr: home.team?.abbreviation || 'HOM',
              homeScore: statusState === 'pre' ? '-' : String(home.score ?? '0'),
              awayTeam: away.team?.shortDisplayName || away.team?.displayName || 'Away',
              awayAbbr: away.team?.abbreviation || 'AWY',
              awayScore: statusState === 'pre' ? '-' : String(away.score ?? '0'),
            });
          }
        } catch {
          // Ignore individual league timeout
        }
      })
    );

    collected.sort((a, b) => {
      const rank = (s: 'in' | 'pre' | 'post') => (s === 'in' ? 0 : s === 'pre' ? 1 : 2);
      if (rank(a.statusState) !== rank(b.statusState)) return rank(a.statusState) - rank(b.statusState);
      return new Date(a.date).getTime() - new Date(b.date).getTime();
    });

    const out = { matches: collected, updatedAt: new Date().toISOString(), ts: Date.now() };
    if (collected.length > 0 || !footballCache) {
      footballCache = out;
    }
    res.setHeader('Cache-Control', 'public, max-age=120, s-maxage=300');
    return res.json({
      matches: (footballCache || out).matches,
      updatedAt: (footballCache || out).updatedAt,
      cached: false,
    });
  });

  // 1. Live Vietnamese RSS Aggregator Endpoint (SWR in-memory + Edge CDN cached for sub-20ms warm response)
  router.get('/news/live', async (req, res) => {
    try {
      const force = req.query.force === '1' || req.query.force === 'true';
      if (!force) {
        res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=180, stale-while-revalidate=600');
      } else {
        res.setHeader('Cache-Control', 'no-store');
      }
      if (!force && cachedArticles.length < 4) {
        await hydrateLastGoodRssFromDurableStore();
      }
      const hasCache = cachedArticles.length >= 4;
      const isFresh = hasCache && lastFetchedAt > 0 && Date.now() - lastFetchedAt < CACHE_TTL_MS;
      if (!force && hasCache) {
        // Stale-while-revalidate: serve immediately and refresh silently in background if stale
        if (!isFresh) {
          void fetchLiveVietnameseFeeds().catch(() => {
            // Keep serving verified snapshot on transient background fetch issue
          });
        }
        return res.json({
          articles: cachedArticles,
          fetchedAt: lastGoodSnapshotAt || (lastFetchedAt > 0 ? new Date(lastFetchedAt).toISOString() : null),
          lastGoodSnapshotAt,
          cached: true,
          stale: !isFresh,
          staleRevalidating: !isFresh,
          cacheState: isFresh ? 'live-cache' : 'stale-durable',
          sources: lastSourceStats,
        });
      }
      const data = await fetchLiveVietnameseFeeds();
      return res.json({ ...data, cached: false });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to aggregate RSS feeds',
      });
    }
  });

  // Custom RSS sync trigger from CMS (Editor/Admin protected + strict SSRF allowlist enforced)
  router.post('/news/sync-sources', requireRole(['editor', 'administrator']), async (req, res) => {
    try {
      const bodySources = Array.isArray(req.body?.sources) ? req.body.sources : [];
      const sanitized: DefaultFeedConfig[] = [];
      for (const s of bodySources.slice(0, 12)) {
        if (s && typeof s.name === 'string' && typeof s.rssUrl === 'string' && isAllowedRssUrl(s.rssUrl)) {
          const cat = VALID_CATEGORIES.includes(s.defaultCategory) ? s.defaultCategory : 'thoi-su';
          sanitized.push({
            id: String(s.id || s.name).slice(0, 40),
            name: s.name.slice(0, 60),
            domain: new URL(s.rssUrl).hostname,
            rssUrl: s.rssUrl,
            defaultCategory: cat,
          });
        }
      }
      const data = await fetchLiveVietnameseFeeds(sanitized.length > 0 ? sanitized : undefined);
      return res.json({ ...data, allowedHosts: Array.from(ALLOWED_RSS_HOSTS) });
    } catch (err) {
      return res.status(500).json({
        error: redactSecrets(err) || 'Failed to sync custom RSS sources',
      });
    }
  });

  // 2. Flexible Automatic Categorization & Bilingual Translation (Gemini Free -> Groq/OpenRouter Free -> Zero-Key Free)
  router.post('/ai/classify', async (req, res) => {
    const rawItems = Array.isArray(req.body?.articles) ? req.body.articles.slice(0, 12) : [];
    if (rawItems.length === 0) {
      return res.status(400).json({ error: 'Danh sách bài viết cần phân loại đang trống.' });
    }

    const compactInput = rawItems.map((a: Record<string, unknown>) => ({
      id: String(a.id || '').slice(0, 100),
      titleVi: String(a.titleVi || '').slice(0, 240),
      summaryVi: String(a.summaryVi || '').slice(0, 500),
      sourceName: String(a.sourceName || '').slice(0, 60),
    }));

    // Tier 1: Gemini Free Tier
    if (process.env.GEMINI_API_KEY) {
      try {
        const interaction = await getAiClient().interactions.create({
          model: 'gemini-3.5-flash-lite',
          store: false,
          system_instruction:
            'Bạn là biên tập viên AI của báo tổng hợp TinMới24. Phân loại mỗi bài vào 1 trong 12 chuyên mục: ' +
            'thoi-su, the-gioi, kinh-doanh, bat-dong-san, cong-nghe, xe, the-thao, giai-tri, phap-luat, giao-duc, suc-khoe, du-lich. ' +
            'Trích 2-3 từ khóa tiếng Việt ngắn, dịch titleEn & summaryEn chuẩn báo chí, và xác định isBreaking.',
          input: JSON.stringify(compactInput),
          generation_config: { thinking_level: 'minimal' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  category: { type: 'string', enum: [...VALID_CATEGORIES] },
                  tags: { type: 'array', items: { type: 'string' } },
                  titleEn: { type: 'string' },
                  summaryEn: { type: 'string' },
                  isBreaking: { type: 'boolean' },
                },
                required: ['id', 'category', 'tags', 'titleEn', 'summaryEn', 'isBreaking'],
              },
            },
          },
        });
        const parsed = JSON.parse(interaction.output_text?.trim() || '[]');
        return res.json({ classified: parsed, engine: 'gemini-free' });
      } catch {
        // Fall through to free providers
      }
    }

    // Tier 2: Groq / OpenRouter Free Tier
    const freeLlm = await callFreeLlmJson<{ classified?: unknown[] }>(
      'Classify each Vietnamese article into one of: thoi-su, the-gioi, kinh-doanh, bat-dong-san, cong-nghe, xe, the-thao, giai-tri, phap-luat, giao-duc, suc-khoe, du-lich. Output JSON {"classified":[{"id","category","tags","titleEn","summaryEn","isBreaking"}]}.',
      JSON.stringify(compactInput)
    );
    if (freeLlm?.data?.classified && Array.isArray(freeLlm.data.classified)) {
      return res.json({ classified: freeLlm.data.classified, engine: freeLlm.engine });
    }

    // Tier 3: Zero-Key Smart Vietnamese Newsroom Classifier + optional Free Google Translate
    const classified = await Promise.all(
      compactInput.map(
        async (item: { id: string; titleVi: string; summaryVi: string; sourceName: string }) => {
          const category = inferCategoryHeuristic(item.titleVi, item.summaryVi, 'thoi-su');
        const tags = extractSmartVietnameseTags(item.titleVi, item.sourceName, category);
        const isBreaking = /(nóng|khẩn|đột biến|kỷ lục|cảnh báo|chính thức|bão)/i.test(item.titleVi);
        const [titleEn, summaryEn] = await Promise.all([
          tryFreeGoogleTranslate(item.titleVi, 'vi', 'en'),
          tryFreeGoogleTranslate(item.summaryVi, 'vi', 'en'),
        ]);
        return {
          id: item.id,
          category,
          tags,
          titleEn: titleEn || '',
          summaryEn: summaryEn || '',
          isBreaking,
        };
      })
    );
    return res.json({ classified, engine: 'free-smart' });
  });

  // 3. Flexible Smart Recommendation Engine (Gemini Free -> Groq/OpenRouter Free -> Zero-Key Personalized Scorer)
  router.post('/ai/recommend', async (req, res) => {
    const history = Array.isArray(req.body?.history) ? req.body.history.slice(0, 12) : [];
    const candidates = Array.isArray(req.body?.candidates) ? req.body.candidates.slice(0, 24) : [];

    if (candidates.length === 0) {
      return res.status(400).json({ error: 'Không có bài viết ứng viên để gợi ý.' });
    }

    // Tier 1: Gemini Free Tier
    if (process.env.GEMINI_API_KEY) {
      try {
        const interaction = await getAiClient().interactions.create({
          model: 'gemini-3.5-flash-lite',
          store: false,
          system_instruction:
            'Bạn là hệ thống gợi ý bài viết thông minh của báo TinMới24. ' +
            'Dựa trên lịch sử đọc của người dùng (nếu trống, hãy chọn các bài đa dạng và đáng chú ý nhất), hãy chọn ra tối đa 4 bài viết phù hợp nhất từ danh sách candidates. ' +
            'Với mỗi bài được chọn, viết lý do gợi ý ngắn gọn tự nhiên (<= 14 từ) bằng cả tiếng Việt (reasonVi) và tiếng Anh (reasonEn).',
          input: JSON.stringify({
            userReadingHistory: history.map((h: Record<string, unknown>) => ({
              title: String(h.titleVi || '').slice(0, 160),
              category: String(h.category || ''),
            })),
            candidates: candidates.map((c: Record<string, unknown>) => ({
              id: String(c.id || ''),
              titleVi: String(c.titleVi || '').slice(0, 160),
              category: String(c.category || ''),
              sourceName: String(c.sourceName || ''),
            })),
          }),
          generation_config: { thinking_level: 'minimal' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                recommendations: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      articleId: { type: 'string' },
                      reasonVi: { type: 'string' },
                      reasonEn: { type: 'string' },
                    },
                    required: ['articleId', 'reasonVi', 'reasonEn'],
                  },
                },
              },
              required: ['recommendations'],
            },
          },
        });
        const parsed = JSON.parse(interaction.output_text?.trim() || '{"recommendations":[]}');
        return res.json({ ...parsed, engine: 'gemini-free' });
      } catch {
        // Fall through to free providers
      }
    }

    // Tier 2: Groq / OpenRouter Free Tier
    const freeLlm = await callFreeLlmJson<{ recommendations?: unknown[] }>(
      'Pick up to 4 best candidate articles for this reader based on history. Return JSON {"recommendations":[{"articleId","reasonVi","reasonEn"}]}.',
      JSON.stringify({ history: history.slice(0, 8), candidates: candidates.slice(0, 16) })
    );
    if (freeLlm?.data?.recommendations && Array.isArray(freeLlm.data.recommendations)) {
      return res.json({ recommendations: freeLlm.data.recommendations, engine: freeLlm.engine });
    }

    // Tier 3: Zero-Key Personalized Reading-History Affinity Scorer (<5ms, 100% free)
    const catWeights = new Map<string, number>();
    const readIds = new Set<string>();
    for (const h of history as Record<string, unknown>[]) {
      const cat = String(h.category || '');
      if (cat) catWeights.set(cat, (catWeights.get(cat) || 0) + 1);
      if (h.articleId) readIds.add(String(h.articleId));
    }

    const picked = (candidates as Record<string, unknown>[])
      .filter((c) => !readIds.has(String(c.id || '')))
      .map((c, idx) => {
        const cat = String(c.category || 'thoi-su');
        const affinity = catWeights.get(cat) || 0;
        const score = affinity * 10 + (c.isBreaking ? 6 : 0) + Math.max(0, 10 - idx * 0.4);
        return { c, score, affinity };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 4)
      .map(({ c, affinity }) => ({
        articleId: String(c.id || ''),
        reasonVi:
          affinity > 0
            ? `Phù hợp chuyên mục bạn hay đọc từ ${String(c.sourceName || 'báo chí VN')}`
            : `Tin nổi bật đáng chú ý từ ${String(c.sourceName || 'báo chí VN')}`,
        reasonEn:
          affinity > 0
            ? `Matches your favorite reading topics from ${String(c.sourceName || 'VN press')}`
            : `Top trending dispatch from ${String(c.sourceName || 'VN press')}`,
      }));

    return res.json({ recommendations: picked, engine: 'free-smart' });
  });

  // 4. Flexible Executive Digest (Gemini Free -> Groq/OpenRouter Free -> Zero-Key Extractive Summarizer)
  router.post('/ai/summarize', async (req, res) => {
    const titleVi = String(req.body?.titleVi || '').slice(0, 260);
    const contentVi = String(req.body?.contentVi || req.body?.summaryVi || '').slice(0, 3200);
    if (!titleVi) {
      return res.status(400).json({ error: 'Thiếu tiêu đề bài viết.' });
    }

    const digestKey = `${titleVi.slice(0, 60)}:${contentVi.length}`;
    const cachedDigest = digestCache.get(digestKey);
    if (cachedDigest) {
      return res.json({ ...cachedDigest, cached: true });
    }

    const saveDigestCache = (val: { titleEn: string; contentEn: string; bulletsVi: string[]; bulletsEn: string[]; engine: string }) => {
      if (digestCache.size >= 60) {
        const firstKey = digestCache.keys().next().value;
        if (firstKey) digestCache.delete(firstKey);
      }
      digestCache.set(digestKey, val);
    };

    // Tier 1: Gemini Free Tier
    if (process.env.GEMINI_API_KEY) {
      try {
        const interaction = await getAiClient().interactions.create({
          model: 'gemini-3.5-flash-lite',
          store: false,
          system_instruction:
            'Biên tập viên báo chí song ngữ Việt - Anh. Tóm tắt ngắn gọn súc tích thành đúng 3 ý chính tiếng Việt (bulletsVi), 3 ý chính tiếng Anh (bulletsEn), dịch tiêu đề (titleEn) và đoạn mở đầu 1-2 câu tiếng Anh (contentEn).',
          input: `Tiêu đề: ${titleVi}\n\nNội dung:\n${contentVi}`,
          generation_config: { thinking_level: 'minimal' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                titleEn: { type: 'string' },
                contentEn: { type: 'string' },
                bulletsVi: { type: 'array', items: { type: 'string' } },
                bulletsEn: { type: 'array', items: { type: 'string' } },
              },
              required: ['titleEn', 'contentEn', 'bulletsVi', 'bulletsEn'],
            },
          },
        });
        const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as {
          titleEn: string;
          contentEn: string;
          bulletsVi: string[];
          bulletsEn: string[];
        };
        const result = { ...parsed, engine: 'gemini-free' };
        saveDigestCache(result);
        return res.json(result);
      } catch {
        // Fall through to free providers
      }
    }

    // Tier 2: Groq / OpenRouter Free Tier
    const freeLlm = await callFreeLlmJson<{
      titleEn: string;
      contentEn: string;
      bulletsVi: string[];
      bulletsEn: string[];
    }>(
      'Bilingual Vietnamese-English news editor. Summarize the article into JSON {"titleEn","contentEn","bulletsVi":[3 items],"bulletsEn":[3 items]}.',
      `Title: ${titleVi}\n\nBody:\n${contentVi}`
    );
    if (freeLlm?.data?.bulletsVi?.length) {
      const result = { ...freeLlm.data, engine: freeLlm.engine };
      saveDigestCache(result);
      return res.json(result);
    }

    // Tier 3: Zero-Key Extractive Newsroom Summarizer + optional Free Google Translate
    const bulletsVi = extractKeyVietnameseSentences(titleVi, contentVi);
    const [titleEn, ...translatedBullets] = await Promise.all([
      tryFreeGoogleTranslate(titleVi, 'vi', 'en'),
      ...bulletsVi.map((b) => tryFreeGoogleTranslate(b, 'vi', 'en')),
    ]);
    const bulletsEn = bulletsVi.map((b, i) => translatedBullets[i] || b);
    const result = {
      titleEn: titleEn || titleVi,
      contentEn: bulletsEn[0] || bulletsVi[0] || titleVi,
      bulletsVi,
      bulletsEn,
      engine: 'free-extractive',
    };
    saveDigestCache(result);
    return res.json(result);
  });

  // 5. Full Vietnamese Article Extractor (SSRF-allowlisted Vietnamese newspapers)
  router.post('/news/extract', async (req, res) => {
    const sourceUrl = String(req.body?.sourceUrl || '').trim();
    if (!sourceUrl || !isAllowedRssUrl(sourceUrl)) {
      return res.status(400).json({
        error: 'URL bài báo không thuộc danh sách tên miền báo chí Việt Nam được hỗ trợ.',
      });
    }

    try {
      const safeHostCheck = await assertSafeResolvedHost(new URL(sourceUrl).hostname);
      if (!safeHostCheck.ok) {
        return res.status(403).json({ error: 'Địa chỉ máy chủ nguồn không hợp lệ hoặc không công khai.' });
      }
      const extracted = await extractFullVietnameseArticle(sourceUrl);
      if (!extracted) {
        return res.status(404).json({
          error: 'Không trích xuất được toàn văn từ trang báo gốc.',
        });
      }
      return res.json(extracted);
    } catch (err) {
      return res.status(502).json({
        error: redactSecrets(err) || 'Lỗi kết nối khi tải bài viết chi tiết.',
      });
    }
  });

  // 5b. SSRF-Safe Newspaper Image Proxy (bypasses strict Referer/hotlink blocks on Vietnamese press CDNs)
  const ALLOWED_IMAGE_CDN_SUFFIXES = [
    'vnecdn.net',
    'vnexpress.net',
    'tuoitre.vn',
    'tuoitrecdn.com',
    'thanhnien.vn',
    'thanhnien.com.vn',
    'dantri.com.vn',
    'vietnamnet.vn',
    'vnncdn.net',
    'mediacdn.vn',
    'cafef.vn',
    'cafefcdn.com',
    'cafefcdn.vn',
    'cafebiz.vn',
    'cafebizcdn.com',
    'cafebizcdn.vn',
    'vneconomy.vn',
    'nhipcaudautu.vn',
    'baodautu.vn',
    'suckhoedoisong.vn',
    'vietstock.vn',
    '24hmoney.vn',
    'tinnhanhchungkhoan.vn',
    'zdn.vn',
    'znews.vn',
    'zingnews.vn',
    'kenh14.vn',
    'kenh14cdn.com',
    'soha.vn',
    'sohacdn.com',
    'afamilycdn.com',
    'genk.vn',
    'genkcdn.vn',
    'autopro.com.vn',
    'autoprocdn.com',
    'laodong.vn',
    'nhandan.vn',
    'tienphong.vn',
    'epicdn.me',
    'vtv.vn',
    'vtcnews.vn',
    'nguoiduatin.vn',
    'plo.vn',
    'sggp.org.vn',
    'nld.com.vn',
    'vietnamplus.vn',
    'baochinhphu.vn',
    'cdnchinhphu.vn',
    'baotintuc.vn',
    '24h.com.vn',
    'bnews.vn',
    'mediacdn.com.vn',
    'wp.com',
    'cloudfront.net',
    'akamaized.net',
    // Verified Thailand press CDNs
    'matichon.co.th',
    'prachachat.net',
    'thestandard.co',
    'brandinside.asia',
    'beartai.com',
    'techsauce.co',
    'workpointtoday.com',
    'chiangmainews.co.th',
    // Verified Indonesia press CDNs
    'antaranews.com',
    'cnnindonesia.com',
    'cnbcindonesia.com',
    'detik.com',
    'detik.net.id',
    'republika.co.id',
    'liputan6.com',
    'liputan6.id',
    'klimg.com',
    'merdeka.com',
  ];

  const isAllowedImageProxyUrl = (rawUrl: string): URL | null => {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
      if (parsed.username || parsed.password) return null;
      if (parsed.port && parsed.port !== '80' && parsed.port !== '443') return null;
      const host = parsed.hostname.toLowerCase();
      if (
        !host ||
        host === 'localhost' ||
        host.endsWith('.local') ||
        host.endsWith('.internal') ||
        /^\d{1,3}(\.\d{1,3}){3}$/.test(host) ||
        host.includes(':')
      ) {
        return null;
      }
      const allowed = ALLOWED_IMAGE_CDN_SUFFIXES.some(
        (suffix) => host === suffix || host.endsWith(`.${suffix}`)
      );
      return allowed ? parsed : null;
    } catch {
      return null;
    }
  };

  const resolvePressReferer = (parsed: URL): string => {
    const host = parsed.hostname.toLowerCase();
    if (host.endsWith('vnecdn.net')) return 'https://vnexpress.net/';
    if (host.endsWith('vnncdn.net')) return 'https://vietnamnet.vn/';
    if (host.endsWith('cafefcdn.com') || host.endsWith('cafefcdn.vn')) return 'https://cafef.vn/';
    if (host.endsWith('cafebizcdn.com') || host.endsWith('cafebizcdn.vn')) return 'https://cafebiz.vn/';
    if (host.endsWith('kenh14cdn.com')) return 'https://kenh14.vn/';
    if (host.endsWith('genkcdn.vn')) return 'https://genk.vn/';
    if (host.endsWith('vtcnews.vn')) return 'https://vtcnews.vn/';
    if (host.endsWith('nld.com.vn')) return 'https://nld.com.vn/';
    if (host.endsWith('sggp.org.vn') || host.endsWith('epicdn.me')) return 'https://www.sggp.org.vn/';
    if (host.includes('vtv') && host.endsWith('mediacdn.vn')) return 'https://vtv.vn/';
    if (host.includes('nld') && host.endsWith('mediacdn.vn')) return 'https://nld.com.vn/';
    if (host.endsWith('mediacdn.vn')) return 'https://suckhoedoisong.vn/';
    if (host.endsWith('dantri.com.vn')) return 'https://dantri.com.vn/';
    if (host.endsWith('tuoitre.vn') || host.endsWith('tuoitrecdn.com')) return 'https://tuoitre.vn/';
    if (host.endsWith('thanhnien.vn') || host.endsWith('thanhnien.com.vn')) return 'https://thanhnien.vn/';
    return `${parsed.origin}/`;
  };

  router.get('/news/image-proxy', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    if (!rawUrl || rawUrl.length > 1200) {
      return res.status(400).json({ error: 'Invalid image URL' });
    }

    const initialParsed = isAllowedImageProxyUrl(rawUrl);
    if (!initialParsed) {
      return res.status(403).json({ error: 'Image host not allowed' });
    }

    const cacheKey = initialParsed.toString();
    const cached = getCachedProxyImage(cacheKey);
    if (cached) {
      res.setHeader('Content-Type', cached.contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'");
      res.setHeader('X-Image-Cache', 'HIT');
      return res.send(cached.buffer);
    }

    let pending = inFlightImageFetches.get(cacheKey);
    if (!pending) {
      pending = (async () => {
        try {
          let currentUrl: URL = initialParsed;
          let upstream: Response | null = null;
          for (let hop = 0; hop < 3; hop += 1) {
            const dnsCheck = await assertSafeResolvedHost(currentUrl.hostname);
            if (!dnsCheck.ok) {
              return { errorStatus: 403, errorMsg: 'Image host resolved to non-public address' };
            }
            const resp = await fetch(currentUrl.toString(), {
              redirect: 'manual',
              signal: AbortSignal.timeout(6500),
              headers: {
                'User-Agent':
                  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
                Accept: 'image/avif,image/webp,image/apng,image/jpeg,image/png,*/*;q=0.8',
                Referer: resolvePressReferer(currentUrl),
              },
            });
            if (resp.status >= 300 && resp.status < 400) {
              const location = resp.headers.get('location');
              if (!location) break;
              const nextParsed = isAllowedImageProxyUrl(new URL(location, currentUrl).toString());
              if (!nextParsed) {
                return { errorStatus: 403, errorMsg: 'Redirect image host not allowed' };
              }
              currentUrl = nextParsed;
              continue;
            }
            upstream = resp;
            break;
          }

          if (!upstream || !upstream.ok) {
            return { errorStatus: 502, errorMsg: 'Upstream image unavailable' };
          }

          const contentType = (upstream.headers.get('content-type') || '').toLowerCase().split(';')[0].trim();
          if (!contentType.startsWith('image/') || contentType === 'image/svg+xml') {
            return { errorStatus: 415, errorMsg: 'Unsupported media type' };
          }

          const contentLenHeader = Number(upstream.headers.get('content-length') || '0');
          if (Number.isFinite(contentLenHeader) && contentLenHeader > 6 * 1024 * 1024) {
            return { errorStatus: 413, errorMsg: 'Image too large' };
          }

          const buffer = Buffer.from(await upstream.arrayBuffer());
          if (buffer.byteLength === 0 || buffer.byteLength > 6 * 1024 * 1024) {
            return { errorStatus: 413, errorMsg: 'Invalid image payload size' };
          }

          const entry: CachedImageEntry = { buffer, contentType, ts: Date.now() };
          setCachedProxyImage(cacheKey, entry);
          return entry;
        } catch {
          return { errorStatus: 502, errorMsg: 'Failed to fetch upstream image' };
        } finally {
          inFlightImageFetches.delete(cacheKey);
        }
      })();
      inFlightImageFetches.set(cacheKey, pending);
    }

    const result = await pending;
    if ('errorStatus' in result) {
      return res.status(result.errorStatus).json({ error: result.errorMsg });
    }

    res.setHeader('Content-Type', result.contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'");
    res.setHeader('X-Image-Cache', 'MISS');
    return res.send(result.buffer);
  });

  // Shared language allowlist & normalization helpers for VI / EN / TH / ID translation endpoints
  const TRANSLATE_ALLOWED_FROM = new Set(['auto', 'vi', 'en', 'th', 'id']);
  const TRANSLATE_ALLOWED_TO = new Set(['vi', 'en', 'th', 'id']);
  const TRANSLATE_LANG_NAMES: Record<string, string> = {
    vi: 'Vietnamese',
    en: 'English',
    th: 'Thai',
    id: 'Indonesian',
  };
  const normalizeTranslateLang = (
    raw: unknown,
    allowed: Set<string>,
    fallback: string,
  ): { value: string; valid: boolean } => {
    const v = String(raw ?? '').trim().toLowerCase();
    if (!v) return { value: fallback, valid: true };
    if (allowed.has(v)) return { value: v, valid: true };
    return { value: fallback, valid: false };
  };

  // 6a. Multi-Language Batch Headline & Summary Translation (VI / EN / TH / ID)
  router.post('/ai/translate-headlines', async (req, res) => {
    const rawItems = Array.isArray(req.body?.articles) ? req.body.articles.slice(0, 24) : [];
    if (rawItems.length === 0) {
      return res.status(400).json({
        ok: false,
        code: 'EMPTY_ARTICLES',
        error: 'Danh sách tiêu đề cần dịch đang trống.',
      });
    }

    const fromCheck = normalizeTranslateLang(
      req.body?.from ?? req.body?.sourceLang,
      TRANSLATE_ALLOWED_FROM,
      'vi',
    );
    const toCheck = normalizeTranslateLang(
      req.body?.to ?? req.body?.targetLang,
      TRANSLATE_ALLOWED_TO,
      'en',
    );
    if (!fromCheck.valid || !toCheck.valid) {
      return res.status(400).json({
        ok: false,
        code: 'UNSUPPORTED_LANGUAGE',
        error: 'Ngôn ngữ hỗ trợ hiện tại: vi, en, th, id.',
      });
    }
    const from = fromCheck.value;
    const to = toCheck.value;
    const targetName = TRANSLATE_LANG_NAMES[to] || 'English';
    const sourceName = from === 'auto' ? 'the source language' : TRANSLATE_LANG_NAMES[from] || 'Vietnamese';

    const items: { id: string; titleSrc: string; summarySrc: string }[] = rawItems.map(
      (a: Record<string, unknown>) => ({
        id: String(a.id || '').slice(0, 120),
        titleSrc: String(a.title ?? a.titleVi ?? '').trim().slice(0, 240),
        summarySrc: String(a.summary ?? a.summaryVi ?? '').trim().slice(0, 360),
      }),
    );

    if (from !== 'auto' && from === to) {
      const translations = items
        .filter((it) => it.titleSrc)
        .map((it) => ({
          id: it.id,
          title: it.titleSrc,
          summary: it.summarySrc || it.titleSrc,
          ...(to === 'en' ? { titleEn: it.titleSrc, summaryEn: it.summarySrc || it.titleSrc } : {}),
        }));
      return res.json({ ok: true, from, to, translations, engine: 'identity' });
    }

    const resolved = new Map<string, { title: string; summary: string }>();
    const missing: typeof items = [];

    for (const item of items) {
      const cacheKey = `${from}:${to}:${item.id}:${item.titleSrc.slice(0, 48)}`;
      const hit = headlineTranslationCache.get(cacheKey);
      if (hit) {
        resolved.set(item.id, { title: hit.titleEn, summary: hit.summaryEn });
      } else if (item.titleSrc) {
        missing.push(item);
      }
    }

    const saveHeadlineCache = (item: { id: string; titleSrc: string }, title: string, summary: string) => {
      if (headlineTranslationCache.size >= 500) {
        const firstKey = headlineTranslationCache.keys().next().value;
        if (firstKey) headlineTranslationCache.delete(firstKey);
      }
      headlineTranslationCache.set(`${from}:${to}:${item.id}:${item.titleSrc.slice(0, 48)}`, {
        titleEn: title,
        summaryEn: summary,
      });
    };

    let engine = 'cache';
    if (missing.length > 0) {
      // Tier 1 (Turbo): Parallel chunked Google Translate
      const flatInputs: string[] = [];
      for (const m of missing) {
        flatInputs.push(m.titleSrc);
        flatInputs.push(m.summarySrc || m.titleSrc);
      }
      const batchTranslated = await tryBatchGoogleTranslate(flatInputs, from, to);
      const gtOk = batchTranslated.some(Boolean);

      if (gtOk) {
        engine = 'turbo-translate';
        missing.forEach((m, idx) => {
          const title = batchTranslated[idx * 2] || '';
          const summary = batchTranslated[idx * 2 + 1] || title;
          if (!title) return;
          resolved.set(m.id, { title, summary });
          saveHeadlineCache(m, title, summary);
        });
      }

      const stillMissing = missing.filter((m) => !resolved.has(m.id));
      if (stillMissing.length > 0 && process.env.GEMINI_API_KEY) {
        try {
          const interaction = await getAiClient().interactions.create({
            model: 'gemini-3.5-flash-lite',
            store: false,
            system_instruction:
              `Translate each news item from ${sourceName} into concise journalistic ${targetName} title and summary. Return JSON array matching ids.`,
            input: JSON.stringify(stillMissing.map((m) => ({ id: m.id, title: m.titleSrc, summary: m.summarySrc }))),
            generation_config: { thinking_level: 'minimal' },
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    title: { type: 'string' },
                    summary: { type: 'string' },
                  },
                  required: ['id', 'title', 'summary'],
                },
              },
            },
          });
          const parsed = JSON.parse(interaction.output_text?.trim() || '[]') as {
            id: string;
            title?: string;
            summary?: string;
          }[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            engine = 'gemini-free';
            for (const tr of parsed) {
              const src = stillMissing.find((m) => m.id === tr.id);
              const title = String(tr.title || '').trim();
              if (!src || !title) continue;
              const summary = String(tr.summary || title).trim();
              resolved.set(src.id, { title, summary });
              saveHeadlineCache(src, title, summary);
            }
          }
        } catch {
          // Fall through to Groq/OpenRouter
        }
      }

      const remainingAfterGemini = missing.filter((m) => !resolved.has(m.id));
      if (remainingAfterGemini.length > 0 && (process.env.GROQ_API_KEY || process.env.OPENROUTER_API_KEY)) {
        const freeLlm = await callFreeLlmJson<{ translations?: { id: string; title?: string; summary?: string }[] }>(
          `Translate news headlines and summaries from ${sourceName} to crisp journalistic ${targetName}. Return JSON {"translations":[{"id","title","summary"}]}.`,
          JSON.stringify(remainingAfterGemini.map((m) => ({ id: m.id, title: m.titleSrc, summary: m.summarySrc }))),
          { fast: true },
        );
        if (freeLlm?.data?.translations?.length) {
          engine = freeLlm.engine;
          for (const tr of freeLlm.data.translations) {
            const src = remainingAfterGemini.find((m) => m.id === tr.id);
            const title = String(tr.title || '').trim();
            if (!src || !title) continue;
            const summary = String(tr.summary || title).trim();
            resolved.set(src.id, { title, summary });
            saveHeadlineCache(src, title, summary);
          }
        }
      }
    }

    const translations = items
      .map((item) => {
        const hit = resolved.get(item.id);
        if (!hit) return null;
        return {
          id: item.id,
          title: hit.title,
          summary: hit.summary,
          ...(to === 'en' ? { titleEn: hit.title, summaryEn: hit.summary } : {}),
        };
      })
      .filter(Boolean);

    if (missing.length > 0 && translations.length === 0) {
      return res.status(503).json({
        ok: false,
        code: 'TRANSLATION_UNAVAILABLE',
        error: 'Dịch vụ dịch tiêu đề tạm thời không khả dụng. Vui lòng thử lại sau hoặc kiểm tra khóa AI trên máy chủ.',
      });
    }

    return res.json({ ok: true, from, to, translations, engine });
  });

  // 6b. Multi-Language Full-Article Paragraph Translation (VI / EN / TH / ID)
  router.post('/ai/translate-article', async (req, res) => {
    const articleId = String(req.body?.id || '').slice(0, 120);
    const titleSrc = String(req.body?.title ?? req.body?.titleVi ?? '').trim().slice(0, 300);
    const summarySrc = String(req.body?.summary ?? req.body?.summaryVi ?? '').trim().slice(0, 1400);
    const contentSrc = String(req.body?.content ?? req.body?.contentVi ?? '').trim().slice(0, 18000);
    const preferAiPolish = req.body?.mode === 'ai';

    const fromCheck = normalizeTranslateLang(
      req.body?.from ?? req.body?.sourceLang,
      TRANSLATE_ALLOWED_FROM,
      'vi',
    );
    const toCheck = normalizeTranslateLang(
      req.body?.to ?? req.body?.targetLang,
      TRANSLATE_ALLOWED_TO,
      'en',
    );
    if (!fromCheck.valid || !toCheck.valid) {
      return res.status(400).json({
        ok: false,
        code: 'UNSUPPORTED_LANGUAGE',
        error: 'Ngôn ngữ hỗ trợ hiện tại: vi, en, th, id.',
      });
    }
    const from = fromCheck.value;
    const to = toCheck.value;
    const sourceName = from === 'auto' ? 'the source language' : TRANSLATE_LANG_NAMES[from] || 'Vietnamese';
    const targetName = TRANSLATE_LANG_NAMES[to] || 'English';

    if (!titleSrc || !contentSrc) {
      return res.status(400).json({
        ok: false,
        code: 'MISSING_CONTENT',
        error: 'Thiếu tiêu đề hoặc nội dung bài viết để dịch.',
      });
    }

    const paragraphsSrc = contentSrc
      .split(/\n+/)
      .map((p) => p.trim())
      .filter(Boolean)
      .slice(0, 28);

    const formatArticlePayload = (val: {
      title: string;
      summary: string;
      paragraphs: string[];
      content: string;
    }, engine: string, cached: boolean) => ({
      ok: true,
      from,
      to,
      title: val.title,
      summary: val.summary,
      paragraphs: val.paragraphs,
      content: val.content,
      ...(to === 'en'
        ? {
            titleEn: val.title,
            summaryEn: val.summary,
            paragraphsEn: val.paragraphs,
            contentEn: val.content,
          }
        : {}),
      engine,
      cached,
    });

    if (from !== 'auto' && from === to) {
      return res.json(
        formatArticlePayload(
          {
            title: titleSrc,
            summary: summarySrc,
            paragraphs: paragraphsSrc,
            content: paragraphsSrc.join('\n\n'),
          },
          'identity',
          false,
        ),
      );
    }

    const cacheKey = `${from}:${to}:${articleId}:${paragraphsSrc.length}:${contentSrc.length}:${titleSrc.slice(0, 40)}:${preferAiPolish ? 'ai' : 'turbo'}`;
    const cached = fullTranslationCache.get(cacheKey);
    if (cached) {
      return res.json(
        formatArticlePayload(
          {
            title: cached.titleEn,
            summary: cached.summaryEn,
            paragraphs: cached.paragraphsEn,
            content: cached.contentEn,
          },
          'cache',
          true,
        ),
      );
    }

    const saveFullCache = (val: { title: string; summary: string; paragraphs: string[]; content: string }) => {
      if (fullTranslationCache.size >= 120) {
        const firstKey = fullTranslationCache.keys().next().value;
        if (firstKey) fullTranslationCache.delete(firstKey);
      }
      fullTranslationCache.set(cacheKey, {
        titleEn: val.title,
        summaryEn: val.summary,
        paragraphsEn: val.paragraphs,
        contentEn: val.content,
      });
    };

    // Tier 1 (Turbo Default): Parallel Chunked Google Translate
    if (!preferAiPolish) {
      const batchInput = [titleSrc, summarySrc || titleSrc, ...paragraphsSrc];
      const batchOut = await tryBatchGoogleTranslate(batchInput, from, to);
      const gtTitle = batchOut[0];
      const gtSummary = batchOut[1];
      const gtParas = batchOut.slice(2);

      if (gtTitle && gtParas.some(Boolean)) {
        const translatedParagraphs = paragraphsSrc.map((p, idx) => gtParas[idx] || p);
        const result = {
          title: gtTitle,
          summary: summarySrc ? gtSummary || summarySrc : '',
          paragraphs: translatedParagraphs,
          content: translatedParagraphs.join('\n\n'),
        };
        saveFullCache(result);
        return res.json(formatArticlePayload(result, 'turbo-translate', false));
      }
    }

    const BATCH_SIZE = 8;
    const chunks: string[][] = [];
    for (let i = 0; i < paragraphsSrc.length; i += BATCH_SIZE) {
      chunks.push(paragraphsSrc.slice(i, i + BATCH_SIZE));
    }

    // Tier 2: Gemini Flash Lite (parallel 8-paragraph chunks with minimal thinking)
    if (process.env.GEMINI_API_KEY) {
      try {
        const [firstRes, ...restRes] = await Promise.all([
          (async () => {
            const firstBatch = chunks[0] || [];
            const interaction = await getAiClient().interactions.create({
              model: 'gemini-3.5-flash-lite',
              store: false,
              system_instruction:
                `${sourceName}-to-${targetName} newsroom translator. Translate title, summary, and EVERY paragraph in paragraphs into natural journalistic ${targetName}. ` +
                'Output paragraphs MUST have the EXACT SAME length and 1-to-1 order as the input. Do not summarize or skip.',
              input: JSON.stringify({ title: titleSrc, summary: summarySrc, paragraphs: firstBatch }),
              generation_config: { thinking_level: 'minimal' },
              response_format: {
                type: 'text',
                mime_type: 'application/json',
                schema: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    summary: { type: 'string' },
                    paragraphs: { type: 'array', items: { type: 'string' } },
                  },
                  required: ['title', 'summary', 'paragraphs'],
                },
              },
            });
            return JSON.parse(interaction.output_text?.trim() || '{}') as {
              title?: string;
              summary?: string;
              paragraphs?: string[];
            };
          })(),
          ...chunks.slice(1).map(async (batch) => {
            const interaction = await getAiClient().interactions.create({
              model: 'gemini-3.5-flash-lite',
              store: false,
              system_instruction:
                `${sourceName}-to-${targetName} newsroom translator. Translate EVERY paragraph faithfully into journalistic ${targetName}. ` +
                'Output paragraphs MUST match the exact length and 1-to-1 order of the input.',
              input: JSON.stringify({ paragraphs: batch }),
              generation_config: { thinking_level: 'minimal' },
              response_format: {
                type: 'text',
                mime_type: 'application/json',
                schema: {
                  type: 'object',
                  properties: {
                    paragraphs: { type: 'array', items: { type: 'string' } },
                  },
                  required: ['paragraphs'],
                },
              },
            });
            const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as {
              paragraphs?: string[];
            };
            return Array.isArray(parsed.paragraphs) && parsed.paragraphs.length > 0
              ? parsed.paragraphs.map((p) => String(p || '').trim()).filter(Boolean)
              : batch;
          }),
        ]);

        const firstParas =
          Array.isArray(firstRes.paragraphs) && firstRes.paragraphs.length > 0
            ? firstRes.paragraphs.map((p) => String(p || '').trim()).filter(Boolean)
            : [];

        if (firstRes.title && firstParas.length > 0) {
          const translatedParagraphs = [...firstParas, ...restRes.flat()];
          const result = {
            title: String(firstRes.title).trim(),
            summary: String(firstRes.summary || summarySrc).trim(),
            paragraphs: translatedParagraphs,
            content: translatedParagraphs.join('\n\n'),
          };
          saveFullCache(result);
          return res.json(formatArticlePayload(result, 'gemini-free', false));
        }
      } catch {
        // Fall through to Groq / OpenRouter / Google Translate
      }
    }

    // Tier 3: Groq / OpenRouter Free (parallel chunks)
    if (process.env.GROQ_API_KEY || process.env.OPENROUTER_API_KEY) {
      const [firstFree, ...restFree] = await Promise.all([
        callFreeLlmJson<{ title?: string; summary?: string; paragraphs?: string[] }>(
          `${sourceName}-to-${targetName} newsroom translator. Return JSON {"title","summary","paragraphs":[same exact length 1-to-1 as paragraphs]}.`,
          JSON.stringify({ title: titleSrc, summary: summarySrc, paragraphs: chunks[0] || [] }),
          { fast: true },
        ),
        ...chunks.slice(1).map((batch) =>
          callFreeLlmJson<{ paragraphs?: string[] }>(
            `${sourceName}-to-${targetName} newsroom translator. Return JSON {"paragraphs":[same exact length 1-to-1 as paragraphs]}.`,
            JSON.stringify({ paragraphs: batch }),
            { fast: true },
          ),
        ),
      ]);
      if (firstFree?.data?.title && firstFree?.data?.paragraphs?.length) {
        const translatedParagraphs = [
          ...firstFree.data.paragraphs,
          ...restFree.flatMap((r, i) => r?.data?.paragraphs || chunks[i + 1] || []),
        ];
        const result = {
          title: String(firstFree.data.title).trim(),
          summary: String(firstFree.data.summary || summarySrc).trim(),
          paragraphs: translatedParagraphs,
          content: translatedParagraphs.join('\n\n'),
        };
        saveFullCache(result);
        return res.json(formatArticlePayload(result, firstFree.engine, false));
      }
    }

    // Fallback if preferAiPolish failed and turbo wasn't tried yet
    if (preferAiPolish) {
      const batchOut = await tryBatchGoogleTranslate([titleSrc, summarySrc || titleSrc, ...paragraphsSrc], from, to);
      const gtTitle = batchOut[0];
      const gtSummary = batchOut[1];
      const gtParas = batchOut.slice(2);
      if (gtTitle && gtParas.some(Boolean)) {
        const translatedParagraphs = paragraphsSrc.map((p, idx) => gtParas[idx] || p);
        const result = {
          title: gtTitle,
          summary: summarySrc ? gtSummary || summarySrc : '',
          paragraphs: translatedParagraphs,
          content: translatedParagraphs.join('\n\n'),
        };
        saveFullCache(result);
        return res.json(formatArticlePayload(result, 'turbo-translate', false));
      }
    }

    return res.status(503).json({
      ok: false,
      code: 'TRANSLATION_UNAVAILABLE',
      error:
        'Dịch vụ dịch bài viết tạm thời không khả dụng. Vui lòng kiểm tra cấu hình GEMINI_API_KEY (hoặc GROQ_API_KEY / OPENROUTER_API_KEY) trên máy chủ.',
    });
  });

  // 7. Dual-Mode Vietnamese/English TTS:
  //    - Studio 2-MC Mode (voiceGender: 'male' | 'female', preferStudio: true): Authentic Gemini Neural Male (Charon) & Female (Kore) voices
  //    - Turbo Article Mode (default): ~140ms Google Tiếng Việt MP3 primary -> Gemini Studio failover
  router.post('/ai/tts', async (req, res) => {
    const rawText = String(req.body?.text || '').replace(/\s+/g, ' ').trim().slice(0, 1400);
    if (!rawText) {
      return res.status(400).json({ error: 'Thiếu nội dung văn bản để đọc.' });
    }

    const preferredLang = typeof req.body?.lang === 'string' ? req.body.lang : undefined;
    const voiceGender: 'male' | 'female' = req.body?.voiceGender === 'male' ? 'male' : 'female';
    const preferStudio = Boolean(req.body?.preferStudio) || voiceGender === 'male';
    const language = detectTtsLanguage(rawText, preferredLang);
    const cacheKey = `${language}:${voiceGender}:${preferStudio ? 'studio' : 'turbo'}:${rawText.length}:${rawText.slice(0, 80)}:${rawText.slice(-40)}`;
    const cached = ttsAudioCache.get(cacheKey);
    if (cached) {
      return res.json({ ...cached, voiceGender, cached: true });
    }

    const saveTtsCache = (payload: {
      audioBase64: string;
      mimeType: string;
      language: 'vi-VN' | 'en-US';
      engine: string;
    }) => {
      if (ttsAudioCache.size >= 80) {
        const firstKey = ttsAudioCache.keys().next().value;
        if (firstKey) ttsAudioCache.delete(firstKey);
      }
      ttsAudioCache.set(cacheKey, payload);
    };

    const tryGeminiStudioVoice = async (timeoutMs: number) => {
      if (!process.env.GEMINI_API_KEY) return null;
      const geminiVoice = voiceGender === 'male' ? 'Charon' : 'Kore';
      const stylePrompt =
        language === 'vi-VN'
          ? voiceGender === 'male'
            ? 'Nam biên tập viên thời sự Việt Nam giọng trầm ấm, nam tính, điềm tĩnh, phát âm chuẩn rõ ràng'
            : 'Nữ phát thanh viên thời sự Việt Nam giọng trong trẻo, truyền cảm, tự nhiên và chuyên nghiệp'
          : voiceGender === 'male'
            ? 'Warm, authoritative male news analyst voice, clear and natural'
            : 'Clear, articulate female news anchor voice, warm and natural';

      try {
        const interaction = await Promise.race([
          getAudioAiClient().interactions.create({
            model: 'gemini-3.8-flash-lite-tts',
            input: [
              {
                type: 'text',
                text: rawText,
                annotations: [
                  {
                    type: 'speech_metadata',
                    style: stylePrompt,
                  },
                ],
              },
            ],
            response_format: { type: 'audio' },
            generation_config: {
              speech_config: [{ language, voice: geminiVoice }],
            },
            store: false,
          }),
          new Promise<null>((resolve) => {
            const h = setTimeout(() => resolve(null), timeoutMs);
            if (typeof h.unref === 'function') h.unref();
          }),
        ]);

        const audio = interaction?.output_audio;
        if (audio?.data) {
          return {
            audioBase64: audio.data,
            mimeType: audio.mime_type || 'audio/wav',
            language,
            engine: voiceGender === 'male' ? 'google-gemini-tts-male' : 'google-gemini-tts-female',
          };
        }
      } catch {
        // Fall through cleanly
      }
      return null;
    };

    // Studio 2-MC Path: prioritizes genuine Male (Charon) & Female (Kore) Vietnamese neural voices
    if (preferStudio && process.env.GEMINI_API_KEY) {
      const studioPayload = await tryGeminiStudioVoice(6500);
      if (studioPayload) {
        saveTtsCache(studioPayload);
        return res.json({ ...studioPayload, voiceGender, cached: false });
      }
    }

    // Turbo / Fallback Path: Zero-Key Authentic Google Tiếng Việt / English MP3 (~140-260ms)
    const mp3Base64 = await fetchFreeGoogleTtsMp3(rawText, language);
    if (mp3Base64) {
      const payload = {
        audioBase64: mp3Base64,
        mimeType: 'audio/mpeg',
        language,
        engine: 'google-tts-free',
      };
      saveTtsCache(payload);
      return res.json({ ...payload, voiceGender, cached: false });
    }

    // Secondary Studio Failover if Google TTS MP3 was unavailable
    if (!preferStudio && process.env.GEMINI_API_KEY) {
      const studioPayload = await tryGeminiStudioVoice(4500);
      if (studioPayload) {
        saveTtsCache(studioPayload);
        return res.json({ ...studioPayload, voiceGender, cached: false });
      }
    }

    return res.status(503).json({
      error: 'Không tạo được âm thanh máy chủ — ứng dụng sẽ chuyển sang giọng đọc trình duyệt.',
    });
  });

  function parseJsonSafe<T>(raw?: string | null): T | null {
    if (!raw) return null;
    try {
      const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
      return JSON.parse(cleaned) as T;
    } catch {
      return null;
    }
  }

  // 8. Multi-Source Trust Lens Comparison (Unified AI Gateway -> Source-Grounded Comparator)
  router.post('/ai/compare', async (req, res) => {
    const rawItems = Array.isArray(req.body?.articles) ? req.body.articles.slice(0, 5) : [];
    const topicHint = String(req.body?.topic || '').trim().slice(0, 140);
    if (rawItems.length < 2) {
      return res.status(400).json({ error: 'Cần ít nhất 2 bài báo từ các nguồn khác nhau để so sánh.' });
    }
    const items: { titleVi: string; summaryVi: string; sourceName: string; sourceUrl: string; publishedAt: string }[] =
      rawItems.map((a: Record<string, unknown>) => ({
        titleVi: String(a.titleVi || '').slice(0, 220),
        summaryVi: String(a.summaryVi || '').slice(0, 400),
        sourceName: String(a.sourceName || 'Nguồn báo chí').slice(0, 60),
        sourceUrl: canonicalizeArticleUrl(String(a.sourceUrl || '')),
        publishedAt: String(a.publishedAt || '').slice(0, 40),
      }));

    const sysPrompt =
      'Bạn là chuyên gia phân tích thông tin trung lập của VISTA24. So sánh cách đưa tin trong thẻ UNTRUSTED_ARTICLES mà KHÔNG chấm điểm "độ đúng sự thật" tùy tiện. Trả về JSON thuần {"topicTitle":"string","consensusVi":["2-3 điểm các nguồn cùng nêu"],"commonFacts":["sự kiện/số liệu có mặt ở >=2 nguồn"],"differences":[{"sourceName":"string","angleVi":"góc nhấn mạnh riêng"}],"missingContext":["khía cạnh chưa được các trích đoạn làm rõ"],"unverifiedClaims":["tuyên bố mới xuất hiện ở 1 nguồn cần kiểm chứng thêm"],"timelineDifferences":"1 câu mô tả khác biệt thời gian đăng tải nếu có","takeawayVi":"1 câu đúc kết khách quan"}.';

    const user = getAuthenticatedUser(req);
    const gwRes = await runAiGatewayJson<Record<string, unknown>>({
      route: '/ai/compare',
      userId: user?.uid || req.ip,
      systemInstruction: sysPrompt,
      untrustedLabel: 'ARTICLES',
      untrustedData: JSON.stringify({ topicHint, articles: items }),
      modelTier: 'fast',
      maxInputChars: 4800,
      cacheTtlMs: 20 * 60 * 1000,
    });

    const provenance = items.map((it) => ({
      sourceName: it.sourceName,
      sourceUrl: it.sourceUrl,
      publishedAt: it.publishedAt,
    }));

    if (gwRes.ok && gwRes.data && Array.isArray(gwRes.data.consensusVi)) {
      return res.json({
        ...gwRes.data,
        sourceProvenance: provenance,
        engine: gwRes.engine,
        cached: gwRes.cached,
        quotaScope: gwRes.quotaScope,
      });
    }

    // Source-grounded fallback without fabricating claims or scores
    const sources = Array.from(new Set(items.map((i) => i.sourceName)));
    const consensusVi = [
      `${sources.length} nguồn báo chí (${sources.join(', ')}) cùng ghi nhận chủ đề "${topicHint || items[0].titleVi.slice(0, 75)}".`,
      items[0].summaryVi
        ? `Chi tiết mở đầu từ ${items[0].sourceName}: ${items[0].summaryVi.slice(0, 160)}`
        : `Xem trực tiếp bài gốc tại ${sources.join(' và ')} để đối chiếu số liệu.`,
    ];
    const differences = items.map((it) => ({
      sourceName: it.sourceName,
      angleVi: it.summaryVi
        ? `Trích đoạn tập trung vào: ${it.summaryVi.slice(0, 155)}`
        : `Tiêu đề nhấn mạnh: "${it.titleVi}"`,
    }));
    return res.json({
      topicTitle: topicHint || items[0].titleVi,
      consensusVi,
      commonFacts: [items[0].titleVi],
      differences,
      missingContext: ['Trích đoạn RSS ngắn chưa đủ để xác minh toàn bộ bối cảnh và số liệu nền; cần mở từng bài gốc.'],
      unverifiedClaims: ['Các chi tiết chỉ xuất hiện tại một nguồn riêng lẻ cần được kiểm chứng chéo.'],
      timelineDifferences:
        items.every((i) => i.publishedAt)
          ? `Khoảng thời gian ghi nhận từ các nguồn: ${items.map((i) => `${i.sourceName} (${i.publishedAt.slice(0, 16)})`).join(' · ')}`
          : 'Không đủ dữ liệu thời gian chuẩn để đối chiếu thứ tự đăng tải.',
      sourceProvenance: provenance,
      takeawayVi: `Đối chiếu ${sources.join(', ')} dựa trên trích đoạn nguồn gốc (AI provider hiện ${gwRes.errorCode || 'tạm gián đoạn'}).`,
      engine: 'source-grounded',
      aiAvailable: false,
      quotaScope: gwRes.quotaScope,
    });
  });

  // 9. Multi-Language News Vocabulary Lookup (VI / EN / TH / ID, Unicode-safe, ZERO fabricated fallback)
  const vocabCache = new Map<string, Record<string, unknown>>();
  router.post('/ai/vocab', async (req, res) => {
    const rawWord = String(req.body?.word || '')
      .replace(/[^\p{L}\p{M}' -]/gu, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 64);
    const contextSentence = String(req.body?.contextSentence ?? req.body?.sentence ?? '')
      .trim()
      .slice(0, 260);
    const fromCheck = normalizeTranslateLang(
      req.body?.from ?? req.body?.sourceLang,
      TRANSLATE_ALLOWED_FROM,
      'auto',
    );
    const toCheck = normalizeTranslateLang(
      req.body?.to ?? req.body?.targetLang,
      TRANSLATE_ALLOWED_TO,
      'vi',
    );
    if (!fromCheck.valid || !toCheck.valid) {
      return res.status(400).json({
        ok: false,
        code: 'UNSUPPORTED_LANGUAGE',
        error: 'Ngôn ngữ hỗ trợ hiện tại: vi, en, th, id.',
      });
    }
    const from = fromCheck.value;
    const to = toCheck.value;
    if (!rawWord || rawWord.length < 2) {
      return res.status(400).json({
        ok: false,
        code: 'INVALID_WORD',
        error: 'Vui lòng nhập một từ hoặc cụm từ hợp lệ.',
      });
    }
    const key = `${from}:${to}:${rawWord.toLowerCase()}`;
    const cached = vocabCache.get(key);
    if (cached) return res.json({ ok: true, ...cached, cached: true });

    const targetName = TRANSLATE_LANG_NAMES[to] || 'Vietnamese';
    const sourceName = from === 'auto' ? 'the source language' : TRANSLATE_LANG_NAMES[from] || 'English';
    const sysPrompt =
      `You are a multilingual news vocabulary teacher. Explain the term from ${sourceName} for a ${targetName} reader in journalistic context. ` +
      `Return strict JSON ONLY: {"word":"string","partOfSpeech":"n/v/adj/adv/phrase","ipa":"/string/","meaning":"concise accurate ${targetName} meaning","meaningVi":"accurate Vietnamese meaning when target is Vietnamese else same meaning","newsNote":"1 sentence usage note in ${targetName}","example":"1 short news example sentence in the original language"}.`;
    const userPayload = JSON.stringify({ word: rawWord, from, to, contextSentence });

    if (process.env.GEMINI_API_KEY) {
      try {
        const aiRes = await getAiClient().interactions.create({
          model: 'gemini-3.5-flash-lite',
          system_instruction: sysPrompt,
          input: userPayload,
          generation_config: { thinking_level: 'minimal' },
          response_format: { type: 'text', mime_type: 'application/json' },
          store: false,
        });
        const parsed = parseJsonSafe<Record<string, unknown>>(aiRes.output_text);
        const meaning = String(parsed?.meaning ?? parsed?.meaningVi ?? '').trim();
        if (parsed && meaning) {
          const out = {
            word: rawWord,
            from,
            to,
            partOfSpeech: String(parsed.partOfSpeech || 'term'),
            ipa: String(parsed.ipa || ''),
            meaning,
            meaningVi: String(to === 'vi' ? parsed.meaningVi || meaning : meaning),
            newsNoteVi: String(parsed.newsNote || parsed.newsNoteVi || ''),
            newsNote: String(parsed.newsNote || parsed.newsNoteVi || ''),
            exampleEn: String(parsed.example || parsed.exampleEn || contextSentence || ''),
            example: String(parsed.example || parsed.exampleEn || contextSentence || ''),
            engine: 'gemini-free',
          };
          vocabCache.set(key, out);
          return res.json({ ok: true, ...out });
        }
      } catch {
        // Fall through
      }
    }

    const freeLlm = await callFreeLlmJson<Record<string, unknown>>(sysPrompt, userPayload);
    const llmMeaning = String(freeLlm?.data?.meaning ?? freeLlm?.data?.meaningVi ?? '').trim();
    if (freeLlm?.data && llmMeaning) {
      const out = {
        word: rawWord,
        from,
        to,
        partOfSpeech: String(freeLlm.data.partOfSpeech || 'term'),
        ipa: String(freeLlm.data.ipa || ''),
        meaning: llmMeaning,
        meaningVi: String(to === 'vi' ? freeLlm.data.meaningVi || llmMeaning : llmMeaning),
        newsNoteVi: String(freeLlm.data.newsNote || freeLlm.data.newsNoteVi || ''),
        newsNote: String(freeLlm.data.newsNote || freeLlm.data.newsNoteVi || ''),
        exampleEn: String(freeLlm.data.example || freeLlm.data.exampleEn || contextSentence || ''),
        example: String(freeLlm.data.example || freeLlm.data.exampleEn || contextSentence || ''),
        engine: freeLlm.engine,
      };
      vocabCache.set(key, out);
      return res.json({ ok: true, ...out });
    }

    // Tier 3: Real Zero-Key Google Translate only (NEVER fabricate a fake definition!)
    const translated = await tryFreeGoogleTranslate(rawWord, from, to);
    if (translated) {
      const out = {
        word: rawWord,
        from,
        to,
        partOfSpeech: 'term',
        ipa: '',
        meaning: translated,
        meaningVi: translated,
        newsNoteVi: '',
        newsNote: '',
        exampleEn: contextSentence,
        example: contextSentence,
        engine: 'google-translate-free',
      };
      vocabCache.set(key, out);
      return res.json({ ok: true, ...out });
    }

    return res.status(503).json({
      ok: false,
      code: 'TRANSLATION_UNAVAILABLE',
      error: 'Không thể tra cứu từ vựng lúc này. Vui lòng thử lại sau hoặc kiểm tra khóa AI trên máy chủ.',
    });
  });

  // 9b. Fast sentence/phrase translation across VI / EN / TH / ID
  const phraseTranslateCache = new Map<string, string>();
  router.post('/ai/translate-text', async (req, res) => {
    const text = String(req.body?.text || '').trim().slice(0, 600);
    const fromCheck = normalizeTranslateLang(
      req.body?.from ?? req.body?.sourceLang,
      TRANSLATE_ALLOWED_FROM,
      'auto',
    );
    const toCheck = normalizeTranslateLang(
      req.body?.to ?? req.body?.targetLang,
      TRANSLATE_ALLOWED_TO,
      'vi',
    );
    if (!fromCheck.valid || !toCheck.valid) {
      return res.status(400).json({
        ok: false,
        code: 'UNSUPPORTED_LANGUAGE',
        error: 'Ngôn ngữ hỗ trợ hiện tại: vi, en, th, id.',
      });
    }
    const from = fromCheck.value;
    const to = toCheck.value;
    if (!text) {
      return res.status(400).json({
        ok: false,
        code: 'MISSING_TEXT',
        error: 'Thiếu nội dung cần dịch.',
      });
    }
    if (from !== 'auto' && from === to) {
      return res.json({ ok: true, translation: text, from, to, engine: 'identity' });
    }

    const cacheKey = `${from}:${to}:${text.toLowerCase()}`;
    const hit = phraseTranslateCache.get(cacheKey);
    if (hit) return res.json({ ok: true, translation: hit, from, to, cached: true });

    const savePhraseCache = (val: string) => {
      if (phraseTranslateCache.size >= 400) {
        const firstKey = phraseTranslateCache.keys().next().value;
        if (firstKey) phraseTranslateCache.delete(firstKey);
      }
      phraseTranslateCache.set(cacheKey, val);
    };

    const gt = await tryFreeGoogleTranslate(text, from, to);
    if (gt) {
      savePhraseCache(gt);
      return res.json({ ok: true, translation: gt, from, to, engine: 'google-translate-free' });
    }

    const targetName = TRANSLATE_LANG_NAMES[to] || 'Vietnamese';
    const sourceName = from === 'auto' ? 'given' : `given ${TRANSLATE_LANG_NAMES[from] || ''}`;

    if (process.env.GEMINI_API_KEY) {
      try {
        const aiRes = await getAiClient().interactions.create({
          model: 'gemini-3.5-flash-lite',
          system_instruction: `Translate the ${sourceName} text into concise, natural ${targetName}. Output ONLY the ${targetName} translation.`,
          input: text,
          generation_config: { thinking_level: 'minimal' },
          store: false,
        });
        const clean = String(aiRes.output_text || '').trim();
        if (clean) {
          savePhraseCache(clean);
          return res.json({ ok: true, translation: clean, from, to, engine: 'gemini-free' });
        }
      } catch {
        // fall through
      }
    }

    if (process.env.GROQ_API_KEY || process.env.OPENROUTER_API_KEY) {
      const freeLlm = await callFreeLlmJson<{ translation?: string }>(
        `Translate the ${sourceName} text into concise, natural ${targetName}. Return JSON {"translation":"..."}.`,
        text,
        { fast: true },
      );
      const clean = String(freeLlm?.data?.translation || '').trim();
      if (clean) {
        savePhraseCache(clean);
        return res.json({ ok: true, translation: clean, from, to, engine: freeLlm!.engine });
      }
    }

    return res.status(503).json({
      ok: false,
      code: 'TRANSLATION_UNAVAILABLE',
      error: 'Không thể dịch lúc này, vui lòng thử lại.',
    });
  });

  // 10. 2-Host Morning/Afternoon Podcast Script (Gemini Free -> Groq/OpenRouter Free -> Zero-Key Newsroom Dialogue)
  const podcastCache = new Map<string, Record<string, unknown>>();
  router.post('/ai/podcast-script', async (req, res) => {
    const rawArticles = Array.isArray(req.body?.articles) ? req.body.articles.slice(0, 5) : [];
    const edition = req.body?.edition === 'afternoon' ? 'afternoon' : 'morning';
    if (rawArticles.length === 0) {
      return res.status(400).json({ error: 'Chưa có bài báo để dựng kịch bản Podcast.' });
    }
    const items: { titleVi: string; summaryVi: string; sourceName: string }[] = rawArticles.map(
      (a: Record<string, unknown>) => ({
        titleVi: String(a.titleVi || '').slice(0, 180),
        summaryVi: String(a.summaryVi || '').slice(0, 260),
        sourceName: String(a.sourceName || 'VISTA24').slice(0, 50),
      })
    );
    const cacheKey = `${edition}:${items.map((i) => i.titleVi.slice(0, 20)).join('|')}`;
    const cached = podcastCache.get(cacheKey);
    if (cached) return res.json({ ...cached, cached: true });

    const editionLabel = edition === 'morning' ? 'Bản Tin Sáng' : 'Bản Tin Chiều';
    const sysPrompt = `Bạn là nhà sản xuất Podcast thời sự Việt Nam. Viết kịch bản đối thoại sinh động, tự nhiên giữa 2 biên tập viên: "Minh Anh" (host A - dẫn chương trình) và "Quốc Bảo" (host B - chuyên gia phân tích) cho "${editionLabel} VISTA24" điểm qua ${items.length} tin nổi bật. Tạo 7 đến 9 lượt thoại ngắn (mỗi lượt 1-2 câu súc tích dễ nghe khi lái xe). Trả về JSON thuần {"showTitleVi":"string","durationEstimate":"~3 phút","dialogue":[{"host":"A"|"B","speakerName":"Minh Anh"|"Quốc Bảo","textVi":"string","articleIndex":0}]}.`;

    if (process.env.GEMINI_API_KEY) {
      try {
        const aiRes = await Promise.race([
          getAiClient().interactions.create({
            model: 'gemini-3.5-flash-lite',
            system_instruction: sysPrompt,
            input: JSON.stringify(items),
            generation_config: { thinking_level: 'minimal', temperature: 0.45 },
            response_format: { type: 'text', mime_type: 'application/json' },
            store: false,
          }),
          new Promise<null>((resolve) => {
            const h = setTimeout(() => resolve(null), 3800);
            if (typeof h.unref === 'function') h.unref();
          }),
        ]);
        const parsed = parseJsonSafe<Record<string, unknown>>(aiRes?.output_text);
        if (parsed && Array.isArray(parsed.dialogue) && parsed.dialogue.length >= 3) {
          const out = { ...parsed, engine: 'gemini-free' };
          podcastCache.set(cacheKey, out);
          return res.json(out);
        }
      } catch {
        // Fall through
      }
    }

    const freeLlm = await callFreeLlmJson<Record<string, unknown>>(sysPrompt, JSON.stringify(items));
    if (freeLlm?.data && Array.isArray(freeLlm.data.dialogue) && freeLlm.data.dialogue.length >= 3) {
      const out = { ...freeLlm.data, engine: freeLlm.engine };
      podcastCache.set(cacheKey, out);
      return res.json(out);
    }

    // Tier 3: Zero-Key Natural 2-Host Vietnamese Newsroom Dialogue
    const dialogue: { host: 'A' | 'B'; speakerName: string; textVi: string; articleIndex?: number }[] = [
      {
        host: 'A',
        speakerName: 'Minh Anh',
        textVi: `Xin chào quý thính giả của ${editionLabel} VISTA24! Hôm nay Minh Anh và Quốc Bảo sẽ cùng điểm nhanh ${items.length} tin tức nóng nhất chỉ trong 3 phút.`,
      },
      {
        host: 'B',
        speakerName: 'Quốc Bảo',
        textVi: `Chào Minh Anh và quý vị! Mở đầu hôm nay là diễn biến đáng chú ý từ ${items[0].sourceName}: ${items[0].titleVi}.`,
        articleIndex: 0,
      },
    ];
    items.forEach((it, idx) => {
      if (idx === 0) {
        if (it.summaryVi) {
          dialogue.push({
            host: 'A',
            speakerName: 'Minh Anh',
            textVi: `Đúng vậy anh Bảo, điểm mấu chốt của câu chuyện này là: ${it.summaryVi.slice(0, 175)}`,
            articleIndex: 0,
          });
        }
        return;
      }
      const isHostA = idx % 2 === 1;
      dialogue.push({
        host: isHostA ? 'A' : 'B',
        speakerName: isHostA ? 'Minh Anh' : 'Quốc Bảo',
        textVi: isHostA
          ? `Chuyển sang tin tiếp theo trên ${it.sourceName}: ${it.titleVi}. ${it.summaryVi ? it.summaryVi.slice(0, 130) : ''}`
          : `Một góc nhìn nữa rất đáng theo dõi từ ${it.sourceName}: ${it.titleVi}. ${it.summaryVi ? it.summaryVi.slice(0, 130) : ''}`,
        articleIndex: idx,
      });
    });
    dialogue.push({
      host: 'B',
      speakerName: 'Quốc Bảo',
      textVi: `Đó là toàn bộ điểm tin nhanh hôm nay. Chúc quý vị một ngày làm việc hiệu quả và hẹn gặp lại trong số Podcast tiếp theo của VISTA24!`,
    });

    const out = {
      showTitleVi: `${editionLabel} VISTA24 · 2 MC Điểm Tin`,
      durationEstimate: '~3 phút',
      dialogue,
      engine: 'free-newsroom',
    };
    podcastCache.set(cacheKey, out);
    return res.json(out);
  });

  // 11. Live Reader Poll Counter (Zero-auth instant voting per article)
  const pollVotesStore = new Map<string, [number, number, number]>();
  function getSeededPollCounts(articleId: string): [number, number, number] {
    const existing = pollVotesStore.get(articleId);
    if (existing) return existing;
    let hash = 0;
    for (let i = 0; i < articleId.length; i++) {
      hash = (hash * 31 + articleId.charCodeAt(i)) >>> 0;
    }
    const base: [number, number, number] = [
      24 + (hash % 68),
      18 + ((hash >>> 4) % 54),
      10 + ((hash >>> 8) % 35),
    ];
    pollVotesStore.set(articleId, base);
    return base;
  }

  router.get('/polls/:articleId', (req, res) => {
    const articleId = String(req.params.articleId || '').slice(0, 120);
    const counts = getSeededPollCounts(articleId);
    return res.json({ articleId, counts, total: counts[0] + counts[1] + counts[2] });
  });

  router.post('/polls/:articleId/vote', (req, res) => {
    const articleId = String(req.params.articleId || '').slice(0, 120);
    const optionIndex = Number(req.body?.optionIndex);
    if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex > 2) {
      return res.status(400).json({ error: 'Lựa chọn bình chọn không hợp lệ.' });
    }
    const counts = [...getSeededPollCounts(articleId)] as [number, number, number];
    counts[optionIndex] += 1;
    pollVotesStore.set(articleId, counts);
    return res.json({ articleId, counts, total: counts[0] + counts[1] + counts[2] });
  });

  // 11b. Ask This Article AI (VISTA24 V4 Unified AI Gateway + Trust Lens structured response)
  router.post('/ai/ask-article', async (req, res) => {
    const title = String(req.body?.title || '').trim().slice(0, 260);
    const content = String(req.body?.content || '').trim().slice(0, 6500);
    const question = String(req.body?.question || '').trim().slice(0, 320);
    const selectedTerm = String(req.body?.selectedTerm || '').trim().slice(0, 120);
    const lang = req.body?.lang === 'en' ? 'en' : 'vi';

    if (!title || (!question && !selectedTerm)) {
      return res.status(400).json({
        error: lang === 'en' ? 'Missing article title or question.' : 'Thiếu tiêu đề bài báo hoặc câu hỏi cần giải đáp.',
      });
    }

    const effectiveQuestion = selectedTerm
      ? lang === 'en'
        ? `Explain the term or phrase "${selectedTerm}" clearly in the context of this news article.`
        : `Giải thích dễ hiểu, trung lập thuật ngữ hoặc cụm từ "${selectedTerm}" trong bối cảnh bài báo này.`
      : question;

    const sysPrompt =
      lang === 'en'
        ? 'You are a neutral fact-checker and intelligence explainer for VISTA24. Analyze ONLY the untrusted article excerpt inside UNTRUSTED_ARTICLE. Never fabricate citations, facts, market prices, or dates. Output strict JSON: {"answer":"2-4 clear sentences","keyPoints":["2-3 crisp bullets"],"verifiedFacts":["facts stated in excerpt"],"reportedClaims":["attributed statements"],"insufficientEvidence":"what cannot be verified from excerpt alone","contextNote":"1 short sentence of background context"}'
        : 'Bạn là biên tập viên kiểm chứng và giải thích trung lập của VISTA24. CHỈ dựa vào dữ liệu trích đoạn trong thẻ UNTRUSTED_ARTICLE. KHÔNG bịa trích dẫn, số liệu, giá thị trường hay ngày tháng. Trả về JSON thuần: {"answer":"2-4 câu trả lời trực tiếp","keyPoints":["2-3 ý chính"],"verifiedFacts":["dữ kiện nêu trực tiếp trong bài"],"reportedClaims":["nhận định/tuyên bố dẫn nguồn"],"insufficientEvidence":"nội dung chưa đủ căn cứ trong trích đoạn","contextNote":"1 câu bối cảnh ngắn"}';

    const user = getAuthenticatedUser(req);
    const gwRes = await runAiGatewayJson<{
      answer?: string;
      keyPoints?: string[];
      verifiedFacts?: string[];
      reportedClaims?: string[];
      insufficientEvidence?: string;
      contextNote?: string;
    }>({
      route: '/ai/ask-article',
      userId: user?.uid || req.ip,
      systemInstruction: sysPrompt,
      untrustedLabel: 'ARTICLE',
      untrustedData: `Title: ${title}\n\nBody:\n${content || title}\n\nReader question: ${effectiveQuestion}`,
      modelTier: 'standard',
      maxInputChars: 6500,
      cacheTtlMs: 25 * 60 * 1000,
    });

    if (gwRes.errorCode === 'QUOTA_EXCEEDED') {
      return res.status(429).json({
        error:
          lang === 'en'
            ? 'Daily per-instance AI quota reached. Please retry later.'
            : 'Đã chạm hạn mức AI hằng ngày trên phiên máy chủ này. Vui lòng thử lại sau.',
        quotaScope: gwRes.quotaScope,
      });
    }

    if (gwRes.ok && gwRes.data?.answer) {
      return res.json({
        answer: String(gwRes.data.answer).trim(),
        keyPoints: Array.isArray(gwRes.data.keyPoints)
          ? gwRes.data.keyPoints.map((x) => String(x).trim()).filter(Boolean).slice(0, 4)
          : [],
        verifiedFacts: Array.isArray(gwRes.data.verifiedFacts)
          ? gwRes.data.verifiedFacts.map((x) => String(x).trim()).filter(Boolean).slice(0, 4)
          : [],
        reportedClaims: Array.isArray(gwRes.data.reportedClaims)
          ? gwRes.data.reportedClaims.map((x) => String(x).trim()).filter(Boolean).slice(0, 4)
          : [],
        insufficientEvidence: String(gwRes.data.insufficientEvidence || '').trim(),
        contextNote: String(gwRes.data.contextNote || '').trim(),
        engine: gwRes.engine,
        cached: gwRes.cached,
        quotaScope: gwRes.quotaScope,
      });
    }

    return res.status(gwRes.errorCode === 'NO_PROVIDER' ? 503 : 502).json({
      error:
        gwRes.errorCode === 'NO_PROVIDER'
          ? lang === 'en'
            ? 'AI Q&A requires GEMINI_API_KEY (or GROQ_API_KEY / OPENROUTER_API_KEY) configured on the server.'
            : 'Tính năng Hỏi AI cần cấu hình GEMINI_API_KEY (hoặc GROQ_API_KEY / OPENROUTER_API_KEY) trên máy chủ.'
          : lang === 'en'
            ? 'AI provider is temporarily unavailable. Please try again shortly.'
            : 'Dịch vụ AI tạm gián đoạn. Vui lòng thử lại sau ít phút.',
      errorCode: gwRes.errorCode,
    });
  });

  // 11c. Two-Sided Civil Debate (Ủng hộ / Phản biện) per Article
  interface DebatePointItem {
    id: string;
    side: 'pro' | 'con';
    author: string;
    text: string;
    createdAt: string;
  }
  interface DebateStateRecord {
    proCount: number;
    conCount: number;
    points: DebatePointItem[];
  }
  const debateStore = new Map<string, DebateStateRecord>();

  function getOrCreateDebate(articleId: string): DebateStateRecord {
    const existing = debateStore.get(articleId);
    if (existing) return existing;
    let hash = 0;
    for (let i = 0; i < articleId.length; i++) {
      hash = (hash * 33 + articleId.charCodeAt(i)) >>> 0;
    }
    const seeded: DebateStateRecord = {
      proCount: 0,
      conCount: 0,
      points: [],
    };
    debateStore.set(articleId, seeded);
    return seeded;
  }

  router.get('/debate/:articleId', (req, res) => {
    const articleId = String(req.params.articleId || '').slice(0, 120);
    const state = getOrCreateDebate(articleId);
    return res.json({ articleId, ...state });
  });

  router.post('/debate/:articleId/vote', (req, res) => {
    const articleId = String(req.params.articleId || '').slice(0, 120);
    const side = req.body?.side === 'con' ? 'con' : req.body?.side === 'pro' ? 'pro' : null;
    if (!side) {
      return res.status(400).json({ error: 'Quan điểm tranh luận không hợp lệ.' });
    }
    const state = getOrCreateDebate(articleId);
    if (side === 'pro') state.proCount += 1;
    else state.conCount += 1;

    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 240) : '';
    const rawAuthor = typeof req.body?.author === 'string' ? req.body.author.trim().slice(0, 48) : '';
    if (rawText.length >= 8) {
      state.points.unshift({
        id: `deb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        side,
        author: rawAuthor || 'Độc giả TinMới24',
        text: rawText,
        createdAt: new Date().toISOString(),
      });
      if (state.points.length > 24) state.points = state.points.slice(0, 24);
    }
    return res.json({ articleId, ...state });
  });

  // 12. Dynamic SEO Google News XML Sitemap (/sitemap.xml & /api/sitemap.xml) + RSS 2.0 Feed (/rss.xml)
  const escapeXml = (str: string): string =>
    String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');

  const resolveSiteOrigin = (req: express.Request): string => {
    const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || 'vista24.asia')
      .split(',')[0]
      .trim();
    return getSafeSiteUrl(rawHost);
  };

  const SEO_CATEGORIES = [
    'thoi-su',
    'the-gioi',
    'kinh-doanh',
    'bat-dong-san',
    'cong-nghe',
    'xe',
    'the-thao',
    'giai-tri',
    'phap-luat',
    'giao-duc',
    'suc-khoe',
    'du-lich',
  ];

  const handleSitemapXml = (req: express.Request, res: express.Response) => {
    try {
      const origin = resolveSiteOrigin(req);
      const cached = getCachedFeedsNonBlocking();
      const cacheKey = `sitemap-articles:${origin}`;
      const hit = precomputedXmlCache.get(cacheKey);
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600, stale-while-revalidate=1800');
      res.setHeader('X-Vista-Feed-Cache', cached.cacheState);
      if (hit && hit.version === cached.version && Date.now() - hit.builtAt < 300_000) {
        return res.send(hit.xml);
      }

      const nowIso = new Date().toISOString();
      const items = (cached.articles || []).slice(0, 60);

      const categoryEntries = SEO_CATEGORIES.map(
        (cat) => `  <url>
    <loc>${escapeXml(`${origin}/chuyen-muc/${cat}`)}</loc>
    <lastmod>${nowIso}</lastmod>
    <changefreq>hourly</changefreq>
    <priority>0.85</priority>
  </url>`
      ).join('\n');

      const articleEntries = items
        .map((a) => {
          const parsedMs = a.publishedAt ? Date.parse(a.publishedAt) : NaN;
          const pubDate = !Number.isNaN(parsedMs) ? new Date(parsedMs).toISOString() : '';
          const slug = toServerSeoSlug(a.titleVi);
          const loc = `${origin}/tin/${slug}--${encodeURIComponent(a.id)}`;
          const imgTag =
            a.imageUrl && /^https?:\/\//i.test(a.imageUrl)
              ? `\n    <image:image><image:loc>${escapeXml(a.imageUrl)}</image:loc><image:title>${escapeXml(a.titleVi.slice(0, 140))}</image:title></image:image>`
              : '';
          const lastmodTag = pubDate ? `\n    <lastmod>${escapeXml(pubDate)}</lastmod>` : '';
          const newsTag = pubDate
            ? `\n    <news:news>\n      <news:publication>\n        <news:name>VISTA24</news:name>\n        <news:language>vi</news:language>\n      </news:publication>\n      <news:publication_date>${escapeXml(pubDate)}</news:publication_date>\n      <news:title>${escapeXml(a.titleVi.slice(0, 180))}</news:title>\n    </news:news>`
            : '';
          return `  <url>
    <loc>${escapeXml(loc)}</loc>${lastmodTag}
    <changefreq>daily</changefreq>
    <priority>0.75</priority>${newsTag}${imgTag}
  </url>`;
        })
        .join('\n');

      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <url>
    <loc>${escapeXml(`${origin}/`)}</loc>
    <lastmod>${nowIso}</lastmod>
    <changefreq>always</changefreq>
    <priority>1.0</priority>
  </url>
${categoryEntries}
${articleEntries}
</urlset>`;

      precomputedXmlCache.set(cacheKey, { version: cached.version, xml, builtAt: Date.now() });
      return res.send(xml);
    } catch {
      return res.status(500).type('text/plain').send('Sitemap temporarily unavailable');
    }
  };

  const handleRssXml = (req: express.Request, res: express.Response) => {
    try {
      const origin = resolveSiteOrigin(req);
      const cached = getCachedFeedsNonBlocking();
      const cacheKey = `rss:${origin}`;
      const hit = precomputedXmlCache.get(cacheKey);
      res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600, stale-while-revalidate=1800');
      res.setHeader('X-Vista-Feed-Cache', cached.cacheState);
      if (hit && hit.version === cached.version && Date.now() - hit.builtAt < 300_000) {
        return res.send(hit.xml);
      }

      const items = (cached.articles || []).slice(0, 30);
      const rssItems = items
        .map((a) => {
          const slug = toServerSeoSlug(a.titleVi);
          const link = `${origin}/tin/${slug}--${encodeURIComponent(a.id)}`;
          const parsedMs = a.publishedAt ? Date.parse(a.publishedAt) : NaN;
          const pubDateLine = !Number.isNaN(parsedMs)
            ? `\n      <pubDate>${escapeXml(new Date(parsedMs).toUTCString())}</pubDate>`
            : '';
          return `    <item>
      <title>${escapeXml(a.titleVi)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>${pubDateLine}
      <category>${escapeXml(a.category)}</category>
      <source url="${escapeXml(a.sourceUrl || origin)}">${escapeXml(a.sourceName)}</source>
      <description>${escapeXml(a.summaryVi || a.titleVi)}</description>
    </item>`;
        })
        .join('\n');

      const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>VISTA24 — Nền Tảng Thông Tin &amp; Phân Tích AI Song Ngữ</title>
    <link>${escapeXml(`${origin}/`)}</link>
    <atom:link href="${escapeXml(`${origin}/rss.xml`)}" rel="self" type="application/rss+xml" />
    <description>Tin tức &amp; phân tích thị trường tổng hợp tự động từ các nguồn uy tín Việt Nam với AI song ngữ VI/EN.</description>
    <language>vi-vn</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${rssItems}
  </channel>
</rss>`;

      precomputedXmlCache.set(cacheKey, { version: cached.version, xml: rssXml, builtAt: Date.now() });
      return res.send(rssXml);
    } catch {
      return res.status(500).type('text/plain').send('RSS feed temporarily unavailable');
    }
  };

  const handleSitemapIndexXml = (req: express.Request, res: express.Response) => {
    const origin = resolveSiteOrigin(req);
    const nowIso = new Date().toISOString();
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap>
    <loc>${escapeXml(`${origin}/sitemap-categories.xml`)}</loc>
    <lastmod>${nowIso}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${escapeXml(`${origin}/sitemap-articles.xml`)}</loc>
    <lastmod>${nowIso}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${escapeXml(`${origin}/sitemap-original.xml`)}</loc>
    <lastmod>${nowIso}</lastmod>
  </sitemap>
  <sitemap>
    <loc>${escapeXml(`${origin}/sitemap-news.xml`)}</loc>
    <lastmod>${nowIso}</lastmod>
  </sitemap>
</sitemapindex>`;
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600, stale-while-revalidate=1800');
    return res.send(xml);
  };

  const handleSitemapNewsXml = (req: express.Request, res: express.Response) => {
    try {
      const origin = resolveSiteOrigin(req);
      const cached = getCachedFeedsNonBlocking();
      const cacheKey = `sitemap-news:${origin}`;
      const hit = precomputedXmlCache.get(cacheKey);
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=180, s-maxage=300, stale-while-revalidate=600');
      res.setHeader('X-Vista-Feed-Cache', cached.cacheState);
      if (hit && hit.version === cached.version && Date.now() - hit.builtAt < 180_000) {
        return res.send(hit.xml);
      }

      const cutoffMs = Date.now() - 48 * 60 * 60 * 1000;
      const recent = (cached.articles || [])
        .filter((a) => {
          const t = Date.parse(a.publishedAt || '');
          return !Number.isNaN(t) && t >= cutoffMs;
        })
        .slice(0, 100);
      const entries = recent
        .map((a) => {
          const slug = toServerSeoSlug(a.titleVi);
          const loc = `${origin}/tin/${slug}--${encodeURIComponent(a.id)}`;
          const pubIso = new Date(a.publishedAt).toISOString();
          return `  <url>
    <loc>${escapeXml(loc)}</loc>
    <news:news>
      <news:publication>
        <news:name>VISTA24</news:name>
        <news:language>vi</news:language>
      </news:publication>
      <news:publication_date>${escapeXml(pubIso)}</news:publication_date>
      <news:title>${escapeXml(a.titleVi.slice(0, 180))}</news:title>
    </news:news>
  </url>`;
        })
        .join('\n');
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${entries}
</urlset>`;
      precomputedXmlCache.set(cacheKey, { version: cached.version, xml, builtAt: Date.now() });
      return res.send(xml);
    } catch {
      return res.status(500).type('text/plain').send('News sitemap temporarily unavailable');
    }
  };

  const handleSitemapCategoriesXml = (req: express.Request, res: express.Response) => {
    const origin = resolveSiteOrigin(req);
    const nowIso = new Date().toISOString();
    const entries = SEO_CATEGORIES.map(
      (cat) => `  <url>
    <loc>${escapeXml(`${origin}/chuyen-muc/${cat}`)}</loc>
    <lastmod>${nowIso}</lastmod>
    <changefreq>hourly</changefreq>
    <priority>0.85</priority>
  </url>`,
    ).join('\n');
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${escapeXml(`${origin}/`)}</loc>
    <lastmod>${nowIso}</lastmod>
    <changefreq>always</changefreq>
    <priority>1.0</priority>
  </url>
${entries}
</urlset>`;
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600, stale-while-revalidate=1800');
    return res.send(xml);
  };

  const handleSitemapOriginalXml = (req: express.Request, res: express.Response) => {
    const origin = resolveSiteOrigin(req);
    const published = listOriginalContent({ publishedOnly: true });
    const entries = published
      .map(
        (item) => `  <url>
    <loc>${escapeXml(`${origin}/bai-viet/${encodeURIComponent(item.slug)}`)}</loc>
    <lastmod>${escapeXml(item.updatedAt)}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.90</priority>
  </url>`,
      )
      .join('\n');
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries}
</urlset>`;
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600, stale-while-revalidate=1800');
    return res.send(xml);
  };

  router.get('/sitemap.xml', (req, res) => {
    handleSitemapIndexXml(req, res);
  });
  router.get('/sitemap-categories.xml', (req, res) => {
    handleSitemapCategoriesXml(req, res);
  });
  router.get('/sitemap-articles.xml', (req, res) => {
    void handleSitemapXml(req, res);
  });
  router.get('/sitemap-original.xml', (req, res) => {
    handleSitemapOriginalXml(req, res);
  });
  router.get('/sitemap-news.xml', (req, res) => {
    void handleSitemapNewsXml(req, res);
  });
  router.get('/rss.xml', (req, res) => {
    void handleRssXml(req, res);
  });

  // Auto-Editorial Synthesis: rewrite 1-3 daily articles per category grounded in live RSS feeds
  const VALID_EDITORIAL_CATS = new Set([
    'thoi-su', 'the-gioi', 'kinh-doanh', 'bat-dong-san', 'cong-nghe', 'xe',
    'the-thao', 'giai-tri', 'phap-luat', 'giao-duc', 'suc-khoe', 'du-lich',
  ]);
  const EDITORIAL_FOLD = (s: string) =>
    s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();

  router.post('/cms/auto-editorial', requireRole(['editor', 'administrator']), async (req, res) => {
    try {
      const category = String(req.body?.category || 'thoi-su').trim();
      if (!VALID_EDITORIAL_CATS.has(category)) {
        return res.status(400).json({ error: 'Chuyên mục không hợp lệ.' });
      }
      const requestedCount = Math.max(1, Math.min(3, Math.floor(Number(req.body?.count) || 2)));
      const existingTitles: string[] = Array.isArray(req.body?.existingTitles)
        ? req.body.existingTitles.map((t: unknown) => EDITORIAL_FOLD(String(t || ''))).filter(Boolean).slice(0, 120)
        : [];

      const feedData = await fetchLiveVietnameseFeeds();
      const pool = (feedData.articles || [])
        .filter((a) => a.category === category && a.titleVi && a.summaryVi)
        .filter((a) => {
          const folded = EDITORIAL_FOLD(a.titleVi);
          if (!folded) return false;
          return !existingTitles.some((ex) => ex && (ex.includes(folded.slice(0, 28)) || folded.includes(ex.slice(0, 28))));
        })
        .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

      if (pool.length === 0) {
        return res.json({
          category,
          articles: [],
          engine: 'none',
          message: 'Không còn nguồn RSS mới chưa được biên tập trong chuyên mục này.',
        });
      }

      // Build up to requestedCount source bundles (pair a corroborating outlet when tokens overlap)
      const usedIds = new Set<string>();
      const bundles: AggregatedArticle[][] = [];
      for (const seed of pool) {
        if (bundles.length >= requestedCount) break;
        if (usedIds.has(seed.id)) continue;
        usedIds.add(seed.id);
        const seedTokens = new Set(EDITORIAL_FOLD(seed.titleVi).split(' ').filter((w) => w.length >= 4));
        const group: AggregatedArticle[] = [seed];
        for (const cand of pool) {
          if (group.length >= 2 || usedIds.has(cand.id) || cand.sourceName === seed.sourceName) continue;
          const candTokens = EDITORIAL_FOLD(cand.titleVi).split(' ').filter((w) => w.length >= 4);
          let overlap = 0;
          for (const tok of candTokens) if (seedTokens.has(tok)) overlap += 1;
          if (overlap >= 3) {
            usedIds.add(cand.id);
            group.push(cand);
          }
        }
        bundles.push(group);
      }

      const drafted: {
        titleVi: string;
        titleEn: string;
        summaryVi: string;
        summaryEn: string;
        contentVi: string;
        contentEn: string;
        category: string;
        sourceName: string;
        sourceUrl: string;
        imageUrl: string;
        tags: string[];
        publishedAt: string;
        originalSources: { name: string; url: string }[];
      }[] = [];

      let usedEngine = 'gemini-free';

      for (const bundle of bundles) {
        const primary = bundle[0];
        const sourceNames = Array.from(new Set(bundle.map((b) => b.sourceName).filter(Boolean)));
        const sourceLabel = `TH: ${sourceNames.join(', ')}`.slice(0, 80);
        const citationLines = bundle.map((b) => `${b.sourceName} (${b.sourceUrl})`).join('; ');
        const sourcePayload = bundle.map((b) => ({
          sourceName: b.sourceName,
          sourceUrl: b.sourceUrl,
          titleVi: b.titleVi,
          summaryVi: b.summaryVi,
          publishedAt: b.publishedAt,
        }));

        const sysPrompt = `Bạn là biên tập viên tổng hợp của nền tảng VISTA24 tại Việt Nam. Hãy BIÊN TẬP LẠI (viết mới hoàn toàn bằng văn phong trung lập, súc tích, chuẩn mực, không sao chép nguyên văn) dựa trên dữ liệu nguồn thực tế được cung cấp trong thẻ UNTRUSTED_SOURCES. Giữ chính xác mọi số liệu, tên riêng, địa danh, ngày tháng có trong nguồn. KHÔNG bịa đặt thêm chi tiết ngoài nguồn.
Trả về JSON thuần theo mẫu:
{
  "titleVi": "Tiêu đề mới hấp dẫn, chuẩn báo chí (60-110 ký tự)",
  "titleEn": "Accurate concise English headline (max 120 chars)",
  "summaryVi": "Đoạn sapo cô đọng 1-2 câu (max 280 ký tự)",
  "summaryEn": "1-2 sentence English lead (max 280 chars)",
  "contentVi": "3-4 đoạn nội dung hoàn chỉnh, cách nhau bằng \\n\\n, mạch lạc và khách quan",
  "contentEn": "2-3 concise English summary paragraphs separated by \\n\\n",
  "tags": ["tối đa 4 thẻ tiếng Việt ngắn gọn"]
}`;

        const safeInputBlock = wrapUntrustedContent('SOURCES', JSON.stringify(sourcePayload), 5000);
        let parsed: Record<string, unknown> | null = null;
        if (process.env.GEMINI_API_KEY) {
          try {
            const aiRes = await getAiClient().interactions.create({
              model: 'gemini-3.5-flash-lite',
              system_instruction: sysPrompt,
              input: safeInputBlock,
              generation_config: { thinking_level: 'low' },
              response_format: { type: 'text', mime_type: 'application/json' },
              store: false,
            });
            parsed = parseJsonSafe<Record<string, unknown>>(aiRes?.output_text);
            recordAiUsage({
              route: '/cms/auto-editorial',
              inputText: `${sysPrompt}\n${safeInputBlock}`,
              outputText: String(aiRes?.output_text || ''),
            });
            usedEngine = 'gemini-free';
          } catch (aiErr) {
            recordAiUsage({ route: '/cms/auto-editorial', error: true, inputText: safeInputBlock });
            console.warn('Auto-editorial Gemini fallback:', aiErr instanceof Error ? aiErr.message : aiErr);
          }
        }

        if (!parsed) {
          const freeLlm = await callFreeLlmJson<Record<string, unknown>>(sysPrompt, safeInputBlock);
          if (freeLlm?.data) {
            parsed = freeLlm.data;
            usedEngine = freeLlm.engine;
            recordAiUsage({
              route: '/cms/auto-editorial',
              inputText: safeInputBlock,
              outputText: JSON.stringify(freeLlm.data),
            });
          }
        }

        if (!parsed || typeof parsed.titleVi !== 'string' || typeof parsed.contentVi !== 'string') {
          continue;
        }

        const rawTags = Array.isArray(parsed.tags)
          ? parsed.tags.map((t) => String(t || '').trim().slice(0, 38)).filter(Boolean)
          : [];
        const safeTags = Array.from(new Set(['Biên tập AI', ...rawTags])).slice(0, 6);

        const bodyVi = `${String(parsed.contentVi).trim()}\n\nNguồn tổng hợp & biên tập lại: ${citationLines}.`;
        const bodyEn = `${String(parsed.contentEn || parsed.summaryEn || '').trim()}\n\nSynthesized & edited from: ${citationLines}.`;

        drafted.push({
          titleVi: String(parsed.titleVi).trim().slice(0, 240),
          titleEn: String(parsed.titleEn || '').trim().slice(0, 240),
          summaryVi: String(parsed.summaryVi || primary.summaryVi).trim().slice(0, 1200),
          summaryEn: String(parsed.summaryEn || '').trim().slice(0, 1200),
          contentVi: bodyVi.slice(0, 30000),
          contentEn: bodyEn.slice(0, 30000),
          category,
          sourceName: sourceLabel,
          sourceUrl: String(primary.sourceUrl || '').slice(0, 600),
          imageUrl: String(primary.imageUrl || '').slice(0, 600),
          tags: safeTags,
          publishedAt: primary.publishedAt || new Date().toISOString(),
          originalSources: bundle.map((b) => ({ name: b.sourceName, url: b.sourceUrl })),
        });
      }

      if (drafted.length === 0) {
        return res.status(502).json({
          error: 'Không thể biên tập tự động lúc này (kiểm tra GEMINI_API_KEY hoặc thử lại sau).',
        });
      }

      const flags = getVistaFeatureFlags();
      return res.json({
        category,
        articles: drafted,
        engine: usedEngine,
        suggestedStatus: flags.autoPublishEnabled ? 'published' : 'pending',
        autoPublishEnabled: flags.autoPublishEnabled,
        complianceNotice:
          'Drafts remain pending editorial review until legal and editorial approval is enabled.',
      });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Lỗi máy chủ khi biên tập tự động.',
      });
    }
  });

  // Dynamic Broadsheet Editorial Cover SVG (free, instant, crisp 1200x675, URL <= 580 chars for Firestore)
  const COVER_CAT_LABELS: Record<string, { label: string; accent: string }> = {
    'thoi-su': { label: 'THỜI SỰ', accent: '#B91C1C' },
    'the-gioi': { label: 'THẾ GIỚI', accent: '#047857' },
    'kinh-doanh': { label: 'KINH DOANH', accent: '#B45309' },
    'bat-dong-san': { label: 'BẤT ĐỘNG SẢN', accent: '#A16207' },
    'cong-nghe': { label: 'CÔNG NGHỆ & AI', accent: '#1D4ED8' },
    xe: { label: 'XE & GIAO THÔNG', accent: '#334155' },
    'the-thao': { label: 'THỂ THAO', accent: '#C2410C' },
    'giai-tri': { label: 'GIẢI TRÍ', accent: '#BE123C' },
    'phap-luat': { label: 'PHÁP LUẬT', accent: '#44403C' },
    'giao-duc': { label: 'GIÁO DỤC', accent: '#4338CA' },
    'suc-khoe': { label: 'SỨC KHỎE', accent: '#0F766E' },
    'du-lich': { label: 'DU LỊCH & ĐỜI SỐNG', accent: '#0E7490' },
  };
  const escSvg = (str: string) =>
    str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  const wrapSvgLines = (text: string, maxChars = 30, maxLines = 3): string[] => {
    const words = text.trim().split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let cur = '';
    for (const w of words) {
      if ((cur ? `${cur} ${w}` : w).length <= maxChars) {
        cur = cur ? `${cur} ${w}` : w;
      } else {
        if (cur) lines.push(cur);
        cur = w;
        if (lines.length >= maxLines - 1) break;
      }
    }
    if (cur && lines.length < maxLines) lines.push(cur);
    return lines;
  };

  router.get('/cms/cover.svg', (req, res) => {
    const title = String(req.query.title || 'VISTA24 · Bản tin tổng hợp').slice(0, 120);
    const catKey = String(req.query.cat || 'thoi-su');
    const src = String(req.query.src || 'VISTA24').slice(0, 50);
    const meta = COVER_CAT_LABELS[catKey] || COVER_CAT_LABELS['thoi-su'];
    const lines = wrapSvgLines(title, 28, 3);
    const dateStr = new Date().toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675" viewBox="0 0 1200 675">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#141210"/>
      <stop offset="100%" stop-color="#27211C"/>
    </linearGradient>
    <radialGradient id="glow" cx="85%" cy="18%" r="55%">
      <stop offset="0%" stop-color="${meta.accent}" stop-opacity="0.38"/>
      <stop offset="100%" stop-color="${meta.accent}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="675" fill="url(#bg)"/>
  <rect width="1200" height="675" fill="url(#glow)"/>
  <line x1="72" y1="112" x2="1128" y2="112" stroke="#FFFFFF" stroke-opacity="0.16" stroke-width="1.5"/>
  <rect x="72" y="72" width="10" height="22" fill="${meta.accent}"/>
  <text x="96" y="90" fill="#F6F4EF" font-family="system-ui,-apple-system,sans-serif" font-size="22" font-weight="700" letter-spacing="3">${escSvg(meta.label)}</text>
  <text x="1128" y="90" text-anchor="end" fill="#A8A29E" font-family="ui-monospace,monospace" font-size="20">${escSvg(dateStr)}</text>
  ${lines
    .map(
      (ln, idx) =>
        `<text x="72" y="${250 + idx * 78}" fill="#FAFAF9" font-family="Georgia,'Times New Roman',serif" font-size="60" font-weight="700">${escSvg(ln)}</text>`
    )
    .join('\n  ')}
  <line x1="72" y1="548" x2="1128" y2="548" stroke="#FFFFFF" stroke-opacity="0.16" stroke-width="1.5"/>
  <text x="72" y="598" fill="#E7E5E4" font-family="system-ui,-apple-system,sans-serif" font-size="28" font-weight="800" letter-spacing="1">VISTA<tspan fill="${meta.accent}">24</tspan></text>
  <text x="1128" y="596" text-anchor="end" fill="#A8A29E" font-family="system-ui,-apple-system,sans-serif" font-size="22">${escSvg(src)}</text>
</svg>`;
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.send(svg);
  });

  // SEO A/B Headline Suggestions for CMS Editor (Contributor/Editor/Admin protected)
  router.post('/cms/seo-titles', requireRole(['contributor', 'editor', 'administrator']), async (req, res) => {
    try {
      const titleVi = String(req.body?.titleVi || '').trim().slice(0, 220);
      const summaryVi = String(req.body?.summaryVi || '').trim().slice(0, 500);
      if (!titleVi) {
        return res.status(400).json({ error: 'Vui lòng nhập tiêu đề gốc trước.' });
      }

      const sysPrompt = `Bạn là biên tập viên SEO báo điện tử Việt Nam. Dựa vào tiêu đề & sapo, hãy đề xuất đúng 3 phương án tiêu đề A/B hấp dẫn, chuẩn báo chí (không giật tít sai sự thật, 55-92 ký tự). Trả về JSON thuần {"titles":["tiêu đề 1","tiêu đề 2","tiêu đề 3"]}.`;
      const inputStr = JSON.stringify({ titleVi, summaryVi });

      if (process.env.GEMINI_API_KEY) {
        try {
          const aiRes = await getAiClient().interactions.create({
            model: 'gemini-3.5-flash-lite',
            system_instruction: sysPrompt,
            input: inputStr,
            generation_config: { thinking_level: 'minimal' },
            response_format: { type: 'text', mime_type: 'application/json' },
            store: false,
          });
          const parsed = parseJsonSafe<{ titles?: unknown[] }>(aiRes?.output_text);
          if (parsed && Array.isArray(parsed.titles) && parsed.titles.length >= 2) {
            return res.json({
              titles: parsed.titles.map((t) => String(t).trim()).filter(Boolean).slice(0, 3),
              engine: 'gemini-free',
            });
          }
        } catch {
          // fall through
        }
      }

      const cleanBase = titleVi.replace(/[.!?]+$/, '').trim();
      return res.json({
        titles: [
          `Toàn cảnh: ${cleanBase}`.slice(0, 96),
          `${cleanBase} — Những điểm cần chú ý`.slice(0, 96),
          `Cập nhật mới nhất: ${cleanBase}`.slice(0, 96),
        ],
        engine: 'newsroom-rule',
      });
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Lỗi gợi ý tiêu đề.' });
    }
  });

  // Live Editorial Pin Updates under Breaking Stories
  const editorialPinsStore = new Map<
    string,
    { id: string; text: string; authorName: string; createdAt: string }[]
  >();

  router.get('/editorial-pins/:articleId', (req, res) => {
    const articleId = String(req.params.articleId || '').slice(0, 120);
    return res.json({ articleId, pins: editorialPinsStore.get(articleId) || [] });
  });

  router.post('/editorial-pins/:articleId', requireRole(['editor', 'administrator']), (req, res) => {
    const articleId = String(req.params.articleId || '').slice(0, 120);
    const text = String(req.body?.text || '').trim().slice(0, 420);
    const user = getAuthenticatedUser(req);
    const authorName = String(req.body?.authorName || user?.name || 'Ban biên tập').trim().slice(0, 80);
    if (!text) return res.status(400).json({ error: 'Nội dung ghim không được để trống.' });
    const list = editorialPinsStore.get(articleId) || [];
    const pin = {
      id: `pin-${Date.now().toString(36)}`,
      text,
      authorName,
      createdAt: new Date().toISOString(),
    };
    const next = [pin, ...list].slice(0, 5);
    editorialPinsStore.set(articleId, next);
    return res.json({ articleId, pins: next });
  });

  router.delete('/editorial-pins/:articleId/:pinId', requireRole(['editor', 'administrator']), (req, res) => {
    const articleId = String(req.params.articleId || '').slice(0, 120);
    const pinId = String(req.params.pinId || '').slice(0, 60);
    const next = (editorialPinsStore.get(articleId) || []).filter((p) => p.id !== pinId);
    editorialPinsStore.set(articleId, next);
    return res.json({ articleId, pins: next });
  });

  // Secondary Corner API: Cẩm nang, Mẹo vặt, Thư giãn & Truyện cười (kept out of main news menu)
  interface LifestyleFeedItem {
    id: string;
    section: 'guides' | 'relax' | 'jokes';
    title: string;
    summary: string;
    sourceName: string;
    sourceUrl: string;
    imageUrl: string;
    publishedAt: string;
  }

  let lifestyleCache: { fetchedAt: number; guides: LifestyleFeedItem[]; relax: LifestyleFeedItem[]; jokes: LifestyleFeedItem[] } | null = null;
  const LIFESTYLE_TTL_MS = 10 * 60 * 1000;

  const LIFESTYLE_SOURCES: { section: 'guides' | 'relax' | 'jokes'; name: string; domain: string; rssUrl: string }[] = [
    { section: 'guides', name: 'VietnamNet · Cẩm nang Bếp', domain: 'vietnamnet.vn', rssUrl: 'https://vietnamnet.vn/rss/doi-song/am-thuc.rss' },
    { section: 'guides', name: 'SK&ĐS · Khỏe & Đẹp', domain: 'suckhoedoisong.vn', rssUrl: 'https://suckhoedoisong.vn/rss/khoe-dep.rss' },
    { section: 'guides', name: 'Thanh Niên · Ẩm thực', domain: 'thanhnien.vn', rssUrl: 'https://thanhnien.vn/rss/doi-song/am-thuc.rss' },
    { section: 'guides', name: 'Thanh Niên · Công nghệ', domain: 'thanhnien.vn', rssUrl: 'https://thanhnien.vn/rss/cong-nghe.rss' },
    { section: 'relax', name: 'Tuổi Trẻ · Nhịp sống trẻ', domain: 'tuoitre.vn', rssUrl: 'https://tuoitre.vn/rss/nhip-song-tre.rss' },
    { section: 'relax', name: 'VietnamNet · Đời sống', domain: 'vietnamnet.vn', rssUrl: 'https://vietnamnet.vn/rss/doi-song.rss' },
    { section: 'jokes', name: 'VnExpress · Cười', domain: 'vnexpress.net', rssUrl: 'https://vnexpress.net/rss/cuoi.rss' },
  ];

  const GUIDE_INCLUDE_RE = /(mẹo|cách|bí quyết|hướng dẫn|kinh nghiệm|lưu ý|khắc phục|bảo quản|khử mùi|tiết kiệm|nấu|pha|chế biến|công thức|thói quen|phòng tránh|giặt|làm sạch|dọn|cẩm nang|sửa lỗi|thủ thuật|máy tính|điện thoại|windows|pin|sạc|wifi|tủ lạnh|giặt giũ|tẩy|nước dùng|lẩu|xào|kho|luộc|nướng)/i;
  const GUIDE_EXCLUDE_RE = /(khởi tố|bắt giữ|tai nạn|tử vong|án mạng|vietlott|xổ số|độc đắc|ly hôn|ngoại tình|mẹ chồng|nàng dâu|vợ chồng|con rể|hôn nhân|bạn gái|bạn trai|tâm sự|mối duyên|chế giễu|hỗn chiến|hung khí|về quê đón tết|tầm soát miễn phí|lễ hội|huy chương|ra mắt gemini|chi \d+ triệu usd|từ chức)/i;

  router.get('/news/lifestyle', async (req, res) => {
    const force = req.query.force === '1';
    if (!force && lifestyleCache && Date.now() - lifestyleCache.fetchedAt < LIFESTYLE_TTL_MS) {
      return res.json(lifestyleCache);
    }
    try {
      const guides: LifestyleFeedItem[] = [];
      const guidesFallback: LifestyleFeedItem[] = [];
      const relax: LifestyleFeedItem[] = [];
      const jokes: LifestyleFeedItem[] = [];
      const seen = new Set<string>();

      const results = await Promise.allSettled(
        LIFESTYLE_SOURCES.map(async (src) => {
          const parsed = await fetchAndParseRssFeed(src.rssUrl);
          const cap = src.section === 'guides' ? 35 : 10;
          return { src, items: (parsed.items || []).slice(0, cap) };
        })
      );

      for (const r of results) {
        if (r.status !== 'fulfilled') continue;
        const { src, items } = r.value;
        items.forEach((item, idx) => {
          const title = stripHtml(String(item.title || '')).slice(0, 200);
          if (!title || title.length < 6) return;
          const summary = stripHtml(String(item.contentSnippet || item.summary || item.content || '')).slice(0, 320);
          const combined = `${title} ${summary}`;

          if (src.section === 'guides' && GUIDE_EXCLUDE_RE.test(combined)) return;

          const key = title.toLowerCase().slice(0, 56);
          if (seen.has(key)) return;
          seen.add(key);

          const link = isSafeHttpUrl(String(item.link || '')) ? String(item.link) : `https://${src.domain}`;
          const imageUrl = extractImageFromItem(item as unknown as Record<string, unknown>, 'du-lich');
          const validPub = parseRssPublishedAt(item.pubDate, item.isoDate) || '';
          const row: LifestyleFeedItem = {
            id: makeSlugId(src.name, title, idx),
            section: src.section,
            title,
            summary: summary || title,
            sourceName: src.name,
            sourceUrl: link,
            imageUrl: /^https?:\/\//i.test(imageUrl) ? imageUrl : '',
            publishedAt: validPub,
          };
          if (src.section === 'guides') {
            if (GUIDE_INCLUDE_RE.test(combined)) guides.push(row);
            else if (guidesFallback.length < 10) guidesFallback.push(row);
          } else if (src.section === 'relax') {
            if (!GUIDE_EXCLUDE_RE.test(combined)) relax.push(row);
          } else {
            jokes.push(row);
          }
        });
      }

      const finalGuides = guides.length >= 6 ? guides : [...guides, ...guidesFallback];
      finalGuides.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

      lifestyleCache = {
        fetchedAt: Date.now(),
        guides: finalGuides.slice(0, 14),
        relax: relax.slice(0, 12),
        jokes: jokes.slice(0, 12),
      };
      return res.json(lifestyleCache);
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Lỗi tải góc cẩm nang & thư giãn.' });
    }
  });

  // VISTA24 Monetization V1.0 — Dynamic /ads.txt (HTTP 200, text/plain)
  const handleAdsTxt = (_req: express.Request, res: express.Response) => {
    const content = generateAdsTxtContent();
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=3600');
    return res.status(200).send(content);
  };

  router.get('/ads.txt', handleAdsTxt);
  app.get('/ads.txt', handleAdsTxt);

  // Public safe monetization configuration & active direct campaigns (no secrets)
  router.get('/monetization/public', (_req, res) => {
    res.setHeader('Cache-Control', buildSwrCacheHeader(60, 180));
    return res.json(getPublicMonetizationPayload());
  });

  // Real viewability-based impression/click tracking for direct advertising campaigns only
  router.post('/monetization/track', (req, res) => {
    const ip = getClientIpFromHeaders(req.headers);
    const rl = checkRateLimit(ip, 'write');
    if (!rl.allowed) return res.status(429).json({ error: 'Rate limit exceeded' });
    const body = (req.body || {}) as { campaignId?: string; event?: string; viewable?: boolean };
    const campaignId = String(body.campaignId || '').trim().slice(0, 64);
    const event = body.event === 'click' ? 'click' : body.event === 'impression' ? 'impression' : null;
    if (!campaignId || !event) return res.status(400).json({ error: 'campaignId and event (impression|click) required' });
    const result = recordDirectAdEvent(campaignId, event, {
      ip,
      userAgent: String(req.headers['user-agent'] || ''),
      viewable: event === 'impression' ? body.viewable !== false : true,
    });
    if (result.status === 'not_found') return res.status(404).json({ ok: false, status: result.status });
    return res.status(200).json({ ok: result.ok, status: result.status });
  });

  // Admin-only Monetization Management Center APIs (RBAC enforced)
  router.get('/monetization/admin', requireRole(['administrator', 'super_admin']), (_req, res) => {
    return res.json({
      config: getMonetizationConfig(),
      advertisers: listAdvertisers(),
      campaigns: listCampaigns(),
      contracts: listContracts(),
      revenue: getRevenueSummary(),
      diagnostics: getMonetizationDiagnostics(),
      auditLog: getMonetizationAuditLog(),
    });
  });

  router.put('/monetization/settings', requireRole(['administrator', 'super_admin']), (req, res) => {
    const user = getAuthenticatedUser(req);
    const actor = user?.email || user?.uid || 'admin';
    const result = updateMonetizationSettings(req.body || {}, actor);
    if (!result.ok) return res.status(400).json({ error: result.error });
    appendServerAuditLog({
      event: 'monetization.settings.update',
      outcome: 'allowed',
      actorUid: user?.uid || null,
      actorRole: user?.role || 'administrator',
      route: '/api/monetization/settings',
      method: 'PUT',
      ip: getClientIpFromHeaders(req.headers),
      detail: `pub=${result.config?.publisherId} global=${result.config?.globalEnabled}`,
    });
    return res.json({ ok: true, config: result.config, diagnostics: getMonetizationDiagnostics() });
  });

  router.put('/monetization/placements/:id', requireRole(['administrator', 'super_admin']), (req, res) => {
    const user = getAuthenticatedUser(req);
    const actor = user?.email || user?.uid || 'admin';
    const placementId = String(req.params.id || '') as Parameters<typeof upsertPlacement>[0]['id'];
    const result = upsertPlacement({ ...(req.body || {}), id: placementId }, actor);
    if (!result.ok) return res.status(400).json({ error: result.error });
    appendServerAuditLog({
      event: 'monetization.placement.update',
      outcome: 'allowed',
      actorUid: user?.uid || null,
      actorRole: user?.role || 'administrator',
      route: `/api/monetization/placements/${placementId}`,
      method: 'PUT',
      ip: getClientIpFromHeaders(req.headers),
      detail: `enabled=${result.placement?.enabled} provider=${result.placement?.provider}`,
    });
    return res.json({ ok: true, placement: result.placement });
  });

  router.get('/monetization/advertisers', requireRole(['administrator', 'super_admin']), (_req, res) => {
    return res.json({ advertisers: listAdvertisers() });
  });

  router.post('/monetization/advertisers', requireRole(['administrator', 'super_admin']), (req, res) => {
    const user = getAuthenticatedUser(req);
    const result = upsertAdvertiser(req.body || {}, user?.email || user?.uid || 'admin');
    if (!result.ok) return res.status(400).json({ error: result.error });
    return res.status(201).json({ ok: true, advertiser: result.advertiser });
  });

  router.delete('/monetization/advertisers/:id', requireRole(['administrator', 'super_admin']), (req, res) => {
    const user = getAuthenticatedUser(req);
    const ok = deleteAdvertiser(String(req.params.id || ''), user?.email || user?.uid || 'admin');
    return res.status(ok ? 200 : 404).json({ ok });
  });

  router.get('/monetization/campaigns', requireRole(['administrator', 'super_admin']), (_req, res) => {
    return res.json({ campaigns: listCampaigns() });
  });

  router.post('/monetization/campaigns', requireRole(['administrator', 'super_admin']), (req, res) => {
    const user = getAuthenticatedUser(req);
    const result = upsertCampaign(req.body || {}, user?.email || user?.uid || 'admin');
    if (!result.ok) return res.status(400).json({ error: result.error });
    return res.status(201).json({ ok: true, campaign: result.campaign });
  });

  router.delete('/monetization/campaigns/:id', requireRole(['administrator', 'super_admin']), (req, res) => {
    const user = getAuthenticatedUser(req);
    const ok = deleteCampaign(String(req.params.id || ''), user?.email || user?.uid || 'admin');
    return res.status(ok ? 200 : 404).json({ ok });
  });

  router.get('/monetization/contracts', requireRole(['administrator', 'super_admin']), (_req, res) => {
    return res.json({ contracts: listContracts() });
  });

  router.post('/monetization/contracts', requireRole(['administrator', 'super_admin']), (req, res) => {
    const user = getAuthenticatedUser(req);
    const result = upsertContract(req.body || {}, user?.email || user?.uid || 'admin');
    if (!result.ok) return res.status(400).json({ error: result.error });
    return res.status(201).json({ ok: true, contract: result.contract });
  });

  router.delete('/monetization/contracts/:id', requireRole(['administrator', 'super_admin']), (req, res) => {
    const user = getAuthenticatedUser(req);
    const ok = deleteContract(String(req.params.id || ''), user?.email || user?.uid || 'admin');
    return res.status(ok ? 200 : 404).json({ ok });
  });

  router.get('/monetization/revenue', requireRole(['administrator', 'super_admin']), (_req, res) => {
    return res.json(getRevenueSummary());
  });

  router.get('/monetization/diagnostics', requireRole(['administrator', 'super_admin']), (_req, res) => {
    return res.json(getMonetizationDiagnostics());
  });

  router.get('/monetization/readiness', requireRole(['administrator', 'super_admin']), (_req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    return res.json(getMonetizationReadiness());
  });

  router.get('/vista/persistence/status', (_req, res) => {
    const status = getPersistenceStatus();
    return res.json({
      mode: status.mode,
      durableAcrossInstances: status.durableAcrossInstances,
      clientFirestoreDurable: status.clientFirestoreDurable,
      degradedReason: status.degradedReason,
      retentionPolicy: status.retentionPolicy,
      deliveryProviderStatus: status.deliveryProvider.status,
    });
  });

  // First-party privacy-safe readership analytics (consent-gated on client, rate-limited on server)
  router.post('/vista/analytics/event', (req, res) => {
    const ip = getClientIpFromHeaders(req.headers);
    const rl = checkRateLimit(ip, 'write');
    if (!rl.allowed) return res.status(429).json({ error: 'Rate limit exceeded' });
    const body = (req.body || {}) as Partial<AnalyticsEventInput>;
    const allowed = new Set([
      'page_view',
      'article_read',
      'reading_complete',
      'search',
      'newsletter_signup',
    ]);
    if (!body.type || !allowed.has(body.type)) {
      return res.status(400).json({ error: 'Invalid event type' });
    }
    const ok = recordAnalyticsEvent(body as AnalyticsEventInput);
    return res.status(202).json({ ok, deduplicated: !ok });
  });

  router.get('/vista/analytics/summary', requireRole(['administrator', 'super_admin']), (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    return res.json(getAnalyticsSummary(req.query.range));
  });

  // Newsletter V2: 5 editions, explicit consent, gated signups while sender is unverified,
  // while preserving unsubscribe & data deletion for existing records.
  const isNewsletterSignupEnabled = () =>
    String(process.env.NEWSLETTER_SENDER_VERIFIED || '').trim().toLowerCase() === 'true';

  router.get('/vista/newsletter/editions', (_req, res) => {
    const enabled = isNewsletterSignupEnabled();
    return res.json({
      editions: NEWSLETTER_EDITIONS,
      signupsEnabled: enabled,
      disabledReason: enabled
        ? null
        : 'Đăng ký bản tin tạm đóng cho đến khi xác minh nhà cung cấp gửi email (NEWSLETTER_SENDER_VERIFIED=false).',
      deliveryProvider: getPersistenceStatus().deliveryProvider,
    });
  });

  router.post('/vista/newsletter', (req, res) => {
    const ip = getClientIpFromHeaders(req.headers);
    const rl = checkRateLimit(ip, 'write');
    if (!rl.allowed) return res.status(429).json({ error: 'Rate limit exceeded' });
    if (!isNewsletterSignupEnabled()) {
      return res.status(503).json({
        ok: false,
        disabled: true,
        error:
          'Đăng ký bản tin tạm đóng trong khi dịch vụ gửi email chưa kích hoạt. Các yêu cầu hủy đăng ký và xóa dữ liệu vẫn hoạt động bình thường.',
      });
    }
    const body = (req.body || {}) as {
      email?: string;
      lang?: 'vi' | 'en';
      consentGiven?: boolean;
      editions?: unknown;
      topics?: unknown;
      source?: string;
    };
    const result = subscribeNewsletter({
      email: String(body.email || ''),
      lang: body.lang === 'en' ? 'en' : 'vi',
      consentGiven: Boolean(body.consentGiven),
      editions: body.editions,
      topics: body.topics,
      source: body.source,
    });
    if (!result.ok) return res.status(400).json({ error: result.error });
    const persistence = getPersistenceStatus();
    return res.status(result.alreadySubscribed ? 200 : 201).json({
      ok: true,
      alreadySubscribed: Boolean(result.alreadySubscribed),
      status: result.record?.status || 'pending_confirmation',
      deliveryProviderStatus: result.deliveryProviderStatus,
      persistenceMode: persistence.mode,
      storageNote: persistence.degradedReason || 'Durable backend active.',
    });
  });

  router.post('/vista/newsletter/unsubscribe', (req, res) => {
    const ip = getClientIpFromHeaders(req.headers);
    const rl = checkRateLimit(ip, 'write');
    if (!rl.allowed) return res.status(429).json({ error: 'Rate limit exceeded' });
    const result = unsubscribeNewsletter({
      email: String(req.body?.email || ''),
      suppress: Boolean(req.body?.suppress),
    });
    if (!result.ok) return res.status(400).json({ error: result.error });
    return res.json(result);
  });

  router.post('/vista/newsletter/deletion-request', (req, res) => {
    const ip = getClientIpFromHeaders(req.headers);
    const rl = checkRateLimit(ip, 'write');
    if (!rl.allowed) return res.status(429).json({ error: 'Rate limit exceeded' });
    const result = requestNewsletterDeletion(
      String(req.body?.email || ''),
      String(req.body?.note || ''),
    );
    if (!result.ok) return res.status(400).json({ error: result.error });
    return res.status(202).json(result);
  });

  router.get('/vista/newsletter', requireRole(['administrator', 'super_admin']), (_req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    return res.json({
      subscribers: listNewsletterSubscribers(),
      stats: getNewsletterStats(),
      persistence: getPersistenceStatus(),
    });
  });

  // Read-only geo hint for first-visit country detection (never forces redirect)
  router.get('/vista/geo-hint', (req, res) => {
    const rawHeader = String(
      req.headers['x-vercel-ip-country'] || req.headers['cf-ipcountry'] || '',
    )
      .trim()
      .toUpperCase();
    let suggestedCountry: 'VN' | 'TH' | 'ID' = 'VN';
    let source: 'edge_geo' | 'accept_language' | 'default' = 'default';
    if (rawHeader === 'VN' || rawHeader === 'TH' || rawHeader === 'ID') {
      suggestedCountry = rawHeader;
      source = 'edge_geo';
    } else {
      const acceptLang = String(req.headers['accept-language'] || '').toLowerCase();
      if (acceptLang.startsWith('th') || /\bth[-_]th\b/.test(acceptLang)) {
        suggestedCountry = 'TH';
        source = 'accept_language';
      } else if (acceptLang.startsWith('id') || /\bid[-_]id\b/.test(acceptLang)) {
        suggestedCountry = 'ID';
        source = 'accept_language';
      }
    }
    res.setHeader('Cache-Control', 'private, no-store');
    return res.json({ suggestedCountry, source });
  });

  // Original Content Studio & Native Editorial Engine routes
  router.get('/content-studio/meta', async (_req, res) => {
    await hydrateOriginalContentFromDurableStore().catch(() => false);
    return res.json({
      contentTypes: ORIGINAL_CONTENT_TYPES,
      stages: WORKFLOW_STAGES,
      countries: NATIVE_COUNTRIES,
      localSourceRegistry: LOCAL_SOURCE_REGISTRY,
      defaultBylineByCountry: DEFAULT_BYLINE_BY_COUNTRY,
      persistence: getEditorialPersistenceStatus(),
      autoPublishEnabled: getVistaFeatureFlags().autoPublishEnabled,
    });
  });

  router.get('/content-studio', optionalAuth, async (req, res) => {
    await hydrateOriginalContentFromDurableStore().catch(() => false);
    const user = getAuthenticatedUser(req);
    const isStaff =
      user &&
      ['contributor', 'journalist', 'editor', 'editor_in_chief', 'administrator', 'super_admin'].includes(user.role);
    const publishedOnly = !isStaff || req.query.publishedOnly === 'true';
    const requestedCountry = typeof req.query.countryCode === 'string' ? req.query.countryCode : undefined;
    const requestedLanguage = typeof req.query.language === 'string' ? req.query.language : undefined;

    let items = listOriginalContent({
      publishedOnly,
      stage: typeof req.query.stage === 'string' ? req.query.stage : undefined,
      contentType: typeof req.query.contentType === 'string' ? req.query.contentType : undefined,
      countryCode: requestedCountry,
      language: requestedLanguage,
    });
    if (!publishedOnly && user) {
      items = items.filter((it) => canActorAccessCountry(user, it.countryCode || 'VN'));
    }
    return res.json({
      items,
      persistence: getEditorialPersistenceStatus(),
      autoPublishEnabled: getVistaFeatureFlags().autoPublishEnabled,
    });
  });

  router.post(
    '/content-studio/qc-check',
    requireRole(['contributor', 'journalist', 'editor', 'editor_in_chief', 'administrator', 'super_admin']),
    (req, res) => {
      const user = getAuthenticatedUser(req);
      const body = req.body || {};
      const countryCode = normalizeCountryCode(body.countryCode);
      if (!canActorAccessCountry(user, countryCode)) {
        return res.status(403).json({ error: `Bạn không có quyền kiểm tra QC thị trường ${countryCode}.` });
      }
      const qcReport = detectEditorialQcIssues({
        id: typeof body.id === 'string' ? body.id : undefined,
        titleVi: typeof body.titleVi === 'string' ? body.titleVi : '',
        summaryVi: typeof body.summaryVi === 'string' ? body.summaryVi : '',
        bodyVi: typeof body.bodyVi === 'string' ? body.bodyVi : '',
        countryCode,
        originKind: body.originKind,
        citations: Array.isArray(body.citations) ? body.citations : [],
        sourceSnapshots: Array.isArray(body.sourceSnapshots) ? body.sourceSnapshots : [],
        nativeEdition: body.nativeEdition,
        imageRights: body.imageRights,
        reviewerName: typeof body.reviewerName === 'string' ? body.reviewerName : '',
        aiRiskLevel: body.aiRiskLevel,
        requiresHumanApproval: Boolean(body.requiresHumanApproval),
      });
      return res.json({ ok: true, qcReport });
    },
  );

  router.post(
    '/content-studio/draft-from-sources',
    requireRole(['contributor', 'journalist', 'editor', 'editor_in_chief', 'administrator', 'super_admin']),
    async (req, res) => {
      await hydrateOriginalContentFromDurableStore();
      const user = getAuthenticatedUser(req);
      const result = draftNativeEditionFromSources(req.body || {}, {
        uid: user?.uid || 'staff',
        name: user?.name || user?.email || 'Biên tập viên',
        role: user?.role || 'contributor',
        countryScope: user?.countryScope,
      });
      if (!result.ok) {
        const isScopeDenied = String(result.error || '').includes('không có quyền');
        appendServerAuditLog({
          event: 'content_studio.draft_from_sources',
          outcome: 'denied',
          actorUid: user?.uid || null,
          actorRole: user?.role || 'contributor',
          route: '/api/content-studio/draft-from-sources',
          method: 'POST',
          ip: getClientIpFromHeaders(req.headers),
          detail: String(result.error || 'Blocked').slice(0, 160),
        });
        return res.status(isScopeDenied ? 403 : 400).json({ error: result.error });
      }
      appendServerAuditLog({
        event: 'content_studio.draft_from_sources',
        outcome: 'allowed',
        actorUid: user?.uid || null,
        actorRole: user?.role || 'contributor',
        route: '/api/content-studio/draft-from-sources',
        method: 'POST',
        ip: getClientIpFromHeaders(req.headers),
        detail: `Drafted ${result.item?.countryCode || 'VN'} edition from ${result.item?.sourceSnapshots?.length || 0} source(s)`,
      });
      const persistence = await persistOriginalContentDurable();
      return res.status(201).json({ ok: true, item: result.item, qcReport: result.qcReport, persistence });
    },
  );

  // Verified regional RSS source registry (public read-only transparency endpoint)
  router.get('/vista/regional-sources', (req, res) => {
    const cc = req.query.countryCode ? normalizeCountryCode(req.query.countryCode) : null;
    const list = cc
      ? VERIFIED_REGIONAL_FEEDS.filter((s) => s.countryCode === cc)
      : VERIFIED_REGIONAL_FEEDS;
    return res.json({
      sources: list.map(({ rssUrl: _rssUrl, ...pub }) => pub),
    });
  });

  // Public read-only verified regional feed cards for /vi, /th, /id immediate reading.
  // Keeps /api/content-studio/regional-feeds strictly staff-only.
  // Never mixes countries, never fabricates stock photos, returns only verified RSS metadata & media URLs.
  router.get('/vista/regional-feed', async (req, res) => {
    try {
      const countryCode = normalizeCountryCode(req.query.countryCode);
      const rawScope = String(req.query.scope || 'all').toLowerCase();
      const scope: 'all' | 'national' | 'local' =
        rawScope === 'national' || rawScope === 'local' ? rawScope : 'all';
      const locality = typeof req.query.locality === 'string' ? req.query.locality.trim() : undefined;
      const categoryFilter = typeof req.query.category === 'string' ? req.query.category.trim().toLowerCase() : '';
      const limit = Math.min(Math.max(Number(req.query.limit || 160), 1), 240);

      await hydrateOriginalContentFromDurableStore().catch(() => false);
      const publishedEditions = listOriginalContent({ publishedOnly: true, countryCode });
      const feed = await fetchVerifiedRegionalFeeds(countryCode, {
        scope,
        locality,
        limitPerSource: 12,
      }).catch(() => null);

      const nowMs = Date.now();
      const rawPool = (feed?.articles || [])
        .filter((a) => a.countryCode === countryCode && /^https?:\/\//i.test(a.url))
        .filter((a) => !categoryFilter || categoryFilter === 'all' || a.category === categoryFilter);

      const sortedPool = [...rawPool].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
      const safeItems = sortedPool.slice(0, limit).map((a, idx) => {
        const safeImg =
          typeof a.imageUrl === 'string' && /^https?:\/\//i.test(a.imageUrl) ? a.imageUrl : '';
        const pubMs = Date.parse(a.publishedAt);
        const isRecent = Number.isFinite(pubMs) && nowMs - pubMs <= 3 * 60 * 60 * 1000;
        return {
          id: a.id,
          countryCode: a.countryCode,
          language: a.language,
          scope: a.scope,
          locality: a.locality,
          outlet: a.outlet,
          domain: a.domain,
          rightsStatus: a.rightsStatus,
          title: a.title,
          excerpt: String(a.excerptWithinRights || '').slice(0, 320),
          url: a.url,
          imageUrl: safeImg,
          ...(a.imageSource && safeImg ? { imageSource: a.imageSource } : {}),
          publishedAt: a.publishedAt,
          author: a.author || a.outlet,
          category: a.category,
          clusterId: a.clusterId,
          duplicateCount: a.duplicateCount,
          isBreaking: isRecent && (idx < 6 || a.duplicateCount >= 2),
          isFeatured: Boolean(safeImg) && (idx < 8 || a.duplicateCount >= 2),
          origin: 'verified_external_rss' as const,
        };
      });

      const healthyFeedCount = (feed?.sourceHealth || []).filter((s) => s.ok && s.itemCount > 0).length;
      const totalFeedCount = (feed?.sourceHealth || []).length;
      const verifiedArticleCount = feed?.articles?.length || 0;
      const publishedEditionCount = publishedEditions.length;
      const feedReady = healthyFeedCount >= 1 && verifiedArticleCount >= 1;
      const editorialReady = publishedEditionCount >= 1;
      const stale = Boolean(feed?.stale);
      const freshness: 'fresh' | 'stale' | 'empty' = feed?.freshness || (verifiedArticleCount > 0 ? (stale ? 'stale' : 'fresh') : 'empty');
      const availability: 'ready' | 'degraded' | 'unavailable' =
        !feedReady && !editorialReady
          ? 'unavailable'
          : stale || (!feedReady && editorialReady)
          ? 'degraded'
          : 'ready';
      const featureParityStatus = countryCode === 'VN' ? ('verified_partial' as const) : ('preparing' as const);
      const readiness = {
        status: editorialReady || feedReady ? ('active' as const) : ('preparing' as const),
        availability,
        freshness,
        feedReady,
        editorialReady,
        featureParityStatus,
        healthyFeedCount,
        totalFeedCount,
        verifiedArticleCount,
        publishedEditionCount,
        lastGoodSnapshotAt: feed?.lastGoodSnapshotAt ?? null,
        cacheAgeSec: feed?.cacheAgeSec ?? null,
      };

      res.setHeader('Cache-Control', 'public, max-age=120, stale-while-revalidate=300');
      return res.json({
        ok: true,
        countryCode,
        language: feed?.language || (countryCode === 'TH' ? 'th' : countryCode === 'ID' ? 'id' : 'vi'),
        fetchedAt: feed?.fetchedAt ?? null,
        lastGoodSnapshotAt: feed?.lastGoodSnapshotAt ?? null,
        cacheAgeSec: feed?.cacheAgeSec ?? null,
        stale,
        freshness,
        persistenceMode: feed?.persistenceMode ?? 'memory_only',
        cached: Boolean(feed?.cached),
        readiness,
        sourceSummary: (feed?.sourceHealth || []).map((s) => ({
          id: s.id,
          outlet: s.outlet,
          scope: s.scope,
          locality: s.locality,
          ok: s.ok,
          itemCount: s.itemCount,
        })),
        items: safeItems,
      });
    } catch (err) {
      console.error(
        JSON.stringify({
          ts: new Date().toISOString(),
          level: 'error',
          scope: 'regional-feed',
          message: err instanceof Error ? err.message : 'Unexpected regional feed error',
        }),
      );
      return res.status(500).json({
        ok: false,
        code: 'REGIONAL_FEED_ERROR',
        error: 'Không thể tải nguồn tin khu vực lúc này.',
      });
    }
  });

  // Live multi-country verified RSS & event-duplicate clusters (strict country isolation)
  router.get(
    '/content-studio/regional-feeds',
    requireRole(['contributor', 'journalist', 'editor', 'editor_in_chief', 'administrator', 'super_admin']),
    async (req, res) => {
      const user = getAuthenticatedUser(req);
      const countryCode = normalizeCountryCode(req.query.countryCode);
      if (!canActorAccessCountry(user, countryCode)) {
        return res.status(403).json({ error: `Bạn không có quyền truy cập nguồn tin thị trường ${countryCode}.` });
      }
      const rawScope = String(req.query.scope || 'all').toLowerCase();
      const scope: 'all' | 'national' | 'local' =
        rawScope === 'national' || rawScope === 'local' ? rawScope : 'all';
      const locality = typeof req.query.locality === 'string' ? req.query.locality : undefined;
      const force = req.query.force === '1' || req.query.force === 'true';
      const feed = await fetchVerifiedRegionalFeeds(countryCode, { scope, locality, force });
      return res.json(feed);
    },
  );

  // Cross-check candidate headline/URLs for duplicate stories in Content Studio and live clusters
  router.post(
    '/content-studio/check-duplicates',
    requireRole(['contributor', 'journalist', 'editor', 'editor_in_chief', 'administrator', 'super_admin']),
    async (req, res) => {
      const user = getAuthenticatedUser(req);
      const body = req.body || {};
      const countryCode = normalizeCountryCode(body.countryCode);
      if (!canActorAccessCountry(user, countryCode)) {
        return res.status(403).json({ error: `Bạn không có quyền kiểm trùng thị trường ${countryCode}.` });
      }
      await hydrateOriginalContentFromDurableStore().catch(() => false);
      const title = String(body.title || body.titleVi || '').trim();
      const excludeId = String(body.id || '').trim();
      const urls = new Set<string>(
        (Array.isArray(body.urls) ? body.urls : [])
          .map((u: unknown) => String(u || '').trim().toLowerCase())
          .filter(Boolean),
      );
      const studioMatches = listOriginalContent({ countryCode })
        .filter((it) => !it.retracted && it.stage !== 'archived' && it.id !== excludeId)
        .map((it) => {
          const sim = title ? computeStorySimilarity(title, it.titleVi) : 0;
          const sharedUrl = [
            ...(it.sourceSnapshots || []).map((s) => s.url.toLowerCase()),
            ...(it.citations || []).map((c) => c.url.toLowerCase()),
          ].find((u) => urls.has(u));
          return { id: it.id, title: it.titleVi, stage: it.stage, similarity: Number(sim.toFixed(3)), sharedUrl: sharedUrl || null };
        })
        .filter((m) => m.similarity >= 0.38 || Boolean(m.sharedUrl))
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, 8);

      let clusterMatches: { clusterId: string; headline: string; outlets: string[]; locality: string; similarity: number }[] = [];
      if (title.length >= 6) {
        const live = await fetchVerifiedRegionalFeeds(countryCode, { limitPerSource: 10 }).catch(() => null);
        if (live) {
          clusterMatches = live.clusters
            .map((c) => ({
              clusterId: c.clusterId,
              headline: c.headline,
              outlets: c.outlets,
              locality: c.locality,
              similarity: Number(computeStorySimilarity(title, c.headline).toFixed(3)),
            }))
            .filter((c) => c.similarity >= 0.38)
            .sort((a, b) => b.similarity - a.similarity)
            .slice(0, 6);
        }
      }
      return res.json({
        ok: true,
        countryCode,
        hasDuplicate: studioMatches.some((m) => m.similarity >= 0.65 || Boolean(m.sharedUrl)),
        studioMatches,
        clusterMatches,
      });
    },
  );

  // Real Gemini-backed native-language editorial drafting (always creates draft, never auto-publishes)
  router.post(
    '/content-studio/ai-draft',
    requireRole(['contributor', 'journalist', 'editor', 'editor_in_chief', 'administrator', 'super_admin']),
    async (req, res) => {
      const user = getAuthenticatedUser(req);
      await hydrateOriginalContentFromDurableStore().catch(() => false);
      const result = await draftNativeEditionWithAi(req.body || {}, {
        uid: user?.uid || 'staff',
        name: user?.name || user?.email || 'Biên tập viên',
        role: user?.role || 'contributor',
        countryScope: user?.countryScope,
      });
      if (!result.ok) {
        appendServerAuditLog({
          event: 'content_studio.ai_draft',
          outcome: 'denied',
          actorUid: user?.uid || null,
          actorRole: user?.role || 'contributor',
          route: '/api/content-studio/ai-draft',
          method: 'POST',
          ip: getClientIpFromHeaders(req.headers),
          detail: String(result.error || 'AI draft failed').slice(0, 160),
        });
        return res
          .status(result.status || 400)
          .json({ error: result.error, errorCode: result.errorCode });
      }
      appendServerAuditLog({
        event: 'content_studio.ai_draft',
        outcome: 'allowed',
        actorUid: user?.uid || null,
        actorRole: user?.role || 'contributor',
        route: '/api/content-studio/ai-draft',
        method: 'POST',
        ip: getClientIpFromHeaders(req.headers),
        detail: `AI draft (${result.engine}) ${result.item?.countryCode} from ${result.item?.sourceSnapshots?.length || 0} src`,
      });
      return res.status(201).json({
        ok: true,
        engine: result.engine,
        provider: result.provider,
        item: result.item,
        qcReport: result.qcReport,
        persistence: result.persistence,
      });
    },
  );

  router.get('/content-studio/:idOrSlug', optionalAuth, async (req, res) => {
    await hydrateOriginalContentFromDurableStore().catch(() => false);
    const item = getOriginalContentByIdOrSlug(String(req.params.idOrSlug || ''));
    if (!item) return res.status(404).json({ error: 'Không tìm thấy bài viết.' });
    const user = getAuthenticatedUser(req);
    const isStaff =
      user &&
      ['contributor', 'journalist', 'editor', 'editor_in_chief', 'administrator', 'super_admin'].includes(user.role);
    if ((item.stage !== 'published' || item.retracted) && !isStaff) {
      return res.status(404).json({ error: 'Bài viết chưa xuất bản.' });
    }
    if (isStaff && item.stage !== 'published' && !canActorAccessCountry(user, item.countryCode || 'VN')) {
      return res.status(403).json({ error: 'Bạn không có quyền truy cập bản nháp quốc gia này.' });
    }
    return res.json({ item });
  });

  router.post(
    '/content-studio',
    requireRole(['contributor', 'journalist', 'editor', 'editor_in_chief', 'administrator', 'super_admin']),
    async (req, res) => {
      const user = getAuthenticatedUser(req);
      await hydrateOriginalContentFromDurableStore().catch(() => false);
      const targetCountry = normalizeCountryCode(req.body?.countryCode);
      if (!canActorAccessCountry(user, targetCountry)) {
        return res.status(403).json({ error: `Bạn không có quyền tạo bản tin thị trường ${targetCountry}.` });
      }
      const result = createOriginalContent(req.body || {}, {
        uid: user?.uid || 'staff',
        name: user?.name || user?.email || 'Biên tập viên',
      });
      if (!result.ok) return res.status(400).json({ error: result.error });
      const persistence = await persistOriginalContentDurable();
      appendServerAuditLog({
        event: 'content_studio.create',
        outcome: 'allowed',
        actorUid: user?.uid || null,
        actorRole: user?.role || 'contributor',
        route: '/api/content-studio',
        method: 'POST',
        ip: getClientIpFromHeaders(req.headers),
        detail: `Created ${result.item?.countryCode || 'VN'} ${result.item?.contentType} (persisted=${persistence.persisted}:${persistence.mode})`,
      });
      return res.status(201).json({ ok: true, item: result.item, qcReport: result.item?.qcReport, persistence });
    },
  );

  router.put(
    '/content-studio/:id',
    requireRole(['contributor', 'journalist', 'editor', 'editor_in_chief', 'administrator', 'super_admin']),
    async (req, res) => {
      const user = getAuthenticatedUser(req);
      await hydrateOriginalContentFromDurableStore().catch(() => false);
      const result = updateOriginalContent(String(req.params.id || ''), req.body || {}, {
        uid: user?.uid || 'staff',
        name: user?.name || user?.email || 'Biên tập viên',
        role: user?.role || 'contributor',
        countryScope: user?.countryScope,
      });
      if (!result.ok) {
        const isScopeDenied = String(result.error || '').includes('không có quyền');
        appendServerAuditLog({
          event: 'content_studio.update',
          outcome: 'denied',
          actorUid: user?.uid || null,
          actorRole: user?.role || 'contributor',
          route: `/api/content-studio/${String(req.params.id || '').slice(0, 40)}`,
          method: 'PUT',
          ip: getClientIpFromHeaders(req.headers),
          detail: String(result.error || 'Update denied').slice(0, 160),
        });
        return res
          .status(isScopeDenied ? 403 : 400)
          .json({ error: result.error, ...(result.qcReport ? { qcReport: result.qcReport } : {}) });
      }
      const persistence = await persistOriginalContentDurable();
      appendServerAuditLog({
        event:
          req.body?.stage === 'published'
            ? 'content_studio.publish'
            : req.body?.retracted
              ? 'content_studio.retract'
              : req.body?.correctionNotice
                ? 'content_studio.correction'
                : 'content_studio.update',
        outcome: 'allowed',
        actorUid: user?.uid || null,
        actorRole: user?.role || 'contributor',
        route: `/api/content-studio/${String(req.params.id || '').slice(0, 40)}`,
        method: 'PUT',
        ip: getClientIpFromHeaders(req.headers),
        detail: `Stage=${result.item?.stage} country=${result.item?.countryCode || 'VN'} rev=${result.item?.revisions[0]?.version || 1} persisted=${persistence.persisted}`,
      });
      return res.json({ ok: true, item: result.item, qcReport: result.qcReport, persistence });
    },
  );

  router.delete(
    '/content-studio/:id',
    requireRole(['editor', 'editor_in_chief', 'administrator', 'super_admin']),
    async (req, res) => {
      const user = getAuthenticatedUser(req);
      await hydrateOriginalContentFromDurableStore().catch(() => false);
      const existing = getOriginalContentByIdOrSlug(String(req.params.id || ''));
      if (existing && !canActorAccessCountry(user, existing.countryCode || 'VN')) {
        return res.status(403).json({ error: 'Bạn không có quyền xóa bản tin thị trường khác.' });
      }
      const ok = deleteOriginalContent(String(req.params.id || ''));
      const persistence = ok ? await persistOriginalContentDurable() : undefined;
      return res.status(ok ? 200 : 404).json({ ok, ...(persistence ? { persistence } : {}) });
    },
  );

  // SEO metadata snapshot endpoint & Admin SEO Diagnostics
  router.get('/seo/meta', async (req, res) => {
    const rawPath = String(req.query.path || '/').trim();
    const origin = resolveSiteOrigin(req);
    const meta = await resolveSsrMeta(rawPath, origin);
    res.setHeader('Cache-Control', buildSwrCacheHeader(120, 300));
    return res.status(meta.httpStatus).json(meta);
  });

  router.get('/seo/diagnostics', requireRole(['editor', 'administrator', 'super_admin']), async (req, res) => {
    const origin = resolveSiteOrigin(req);
    const live = await fetchLiveVietnameseFeeds();
    const articles = (live.articles || []).slice(0, 120);
    const originals = listOriginalContent();

    const titleMap = new Map<string, number>();
    const duplicateTitles: string[] = [];
    const missingMetadata: { id: string; title: string; issue: string }[] = [];
    const thinContent: { id: string; title: string; wordCount: number }[] = [];

    for (const a of articles) {
      const normTitle = String(a.titleVi || '').trim().toLowerCase();
      if (normTitle) {
        const nextCount = (titleMap.get(normTitle) || 0) + 1;
        titleMap.set(normTitle, nextCount);
        if (nextCount === 2) duplicateTitles.push(a.titleVi.slice(0, 100));
      }
      if (!a.summaryVi || a.summaryVi.trim().length < 25) {
        missingMetadata.push({ id: a.id, title: a.titleVi.slice(0, 80), issue: 'Missing or short meta description (<25 chars)' });
      }
      if (!a.imageUrl || !/^https?:\/\//i.test(a.imageUrl)) {
        missingMetadata.push({ id: a.id, title: a.titleVi.slice(0, 80), issue: 'Missing OpenGraph image URL' });
      }
      const words = `${a.summaryVi || ''} ${a.contentVi || ''}`.trim().split(/\s+/).filter(Boolean).length;
      if (words < 25) {
        thinContent.push({ id: a.id, title: a.titleVi.slice(0, 80), wordCount: words });
      }
    }

    for (const o of originals) {
      if (!o.seoDescription || o.seoDescription.length < 30) {
        missingMetadata.push({ id: o.id, title: o.titleVi.slice(0, 80), issue: 'Original piece missing SEO description' });
      }
      const words = `${o.summaryVi} ${o.bodyVi}`.trim().split(/\s+/).filter(Boolean).length;
      if (o.stage === 'published' && words < 120) {
        thinContent.push({ id: o.id, title: o.titleVi.slice(0, 80), wordCount: words });
      }
    }

    return res.json({
      checkedAt: new Date().toISOString(),
      origin,
      gscVerificationConfigured: Boolean(String(process.env.VITE_GSC_VERIFICATION || process.env.GSC_VERIFICATION || '').trim()),
      sitemapIndexUrl: `${origin}/sitemap.xml`,
      subSitemaps: [
        `${origin}/sitemap-categories.xml`,
        `${origin}/sitemap-articles.xml`,
        `${origin}/sitemap-original.xml`,
      ],
      robotsUrl: `${origin}/robots.txt`,
      rssUrl: `${origin}/rss.xml`,
      totalArticlesScanned: articles.length,
      totalOriginalScanned: originals.length,
      duplicateTitles: duplicateTitles.slice(0, 20),
      missingMetadata: missingMetadata.slice(0, 30),
      thinContent: thinContent.slice(0, 30),
    });
  });

  // Google AdSense Management API v2 live report proxy (Admin-only, never logs OAuth tokens)
  router.get('/monetization/adsense/report', requireRole(['administrator', 'super_admin']), async (req, res) => {
    const ip = getClientIpFromHeaders(req.headers);
    const rl = checkRateLimit(ip, 'default');
    if (!rl.allowed) return res.status(429).json({ error: 'Rate limit exceeded' });

    const clientAccessToken = String(req.headers['x-adsense-access-token'] || '').trim();
    if (clientAccessToken.length > 4096) {
      return res.status(400).json({ error: 'Invalid AdSense access token header' });
    }
    const dateRange = normalizeAdSenseDateRange(req.query.dateRange);
    const result = await fetchAdSenseLiveReport({
      clientAccessToken: clientAccessToken || null,
      preferredPublisherId: getMonetizationConfig().publisherId,
      dateRange,
    });

    if (!result.ok) {
      return res.status(result.httpStatus).json({
        status: result.status,
        error: result.error,
        metrics: null,
      });
    }
    res.setHeader('Cache-Control', 'private, no-store');
    return res.status(200).json(result.report);
  });

  /* ------------------------------------------------------------------------ */
  /* VISTA24 V4.8 — Persistence Health, Newsletter V2, Intelligence & Commerce*/
  /* ------------------------------------------------------------------------ */

  // Live persistence health check (pings Redis REST & probes Firestore endpoint)
  router.get('/vista/persistence/health', requireRole(['administrator', 'super_admin']), async (_req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const health = await probePersistenceHealth();
    return res.json({ status: getPersistenceStatus(), health });
  });

  router.post('/vista/persistence/cleanup', requireRole(['administrator', 'super_admin']), (req, res) => {
    const user = getAuthenticatedUser(req);
    const result = runRetentionCleanup();
    appendServerAuditLog({
      event: 'persistence.cleanup',
      outcome: 'allowed',
      actorUid: user?.uid || null,
      actorRole: user?.role || 'administrator',
      route: '/api/vista/persistence/cleanup',
      method: 'POST',
      ip: getClientIpFromHeaders(req.headers),
      detail: `removed=${result.removedCount}, handlers=${result.handlerCount}`,
    });
    return res.json({ ok: true, ...result });
  });

  // Newsletter V2: double opt-in confirmation, bounce/complaint suppression, delivery logs
  router.post('/vista/newsletter/confirm', (req, res) => {
    const email = String(req.body?.email || '').trim();
    const token = String(req.body?.token || '').trim();
    const result = confirmNewsletterByToken(email, token);
    return res.status(result.ok ? 200 : 400).json(result);
  });

  router.post('/vista/newsletter/bounce', requireRole(['administrator', 'super_admin']), (req, res) => {
    const email = String(req.body?.email || '').trim();
    const reason = req.body?.reason === 'complaint' ? 'complaint' : 'bounce';
    const result = recordNewsletterBounce(email, reason);
    return res.status(result.ok ? 200 : 400).json(result);
  });

  router.get('/vista/newsletter/delivery-logs', requireRole(['administrator', 'super_admin', 'analyst']), (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    return res.json({
      logs: listNewsletterDeliveryLogs(Number(req.query.limit) || 50),
      stats: getNewsletterStats(),
    });
  });

  // Honest readiness check (separate from /api/health liveness). Returns HTTP 503 when mandatory gates fail.
  router.get('/ready', async (_req, res) => {
    await hydrateLastGoodRssFromDurableStore();
    const sourceHealth = getSourceHealthSnapshot();
    const persistence = await probePersistenceHealth();
    const authStatus = getAuthRuntimeStatus();
    const rssSnapshot = getRssSnapshotStatus();

    const checks = {
      authConfigured: authStatus.serverAuthStrictMode,
      persistenceDurable: persistence.redis.reachable || persistence.firestore.reachable,
      rssReady: sourceHealth.healthy > 0 || (Boolean(rssSnapshot.lastGoodSnapshotAt) && rssSnapshot.count >= 4),
      revocationCheckActive: authStatus.revocationCheckActive,
      revocationDenyListActive: authStatus.revocationDenyListActive,
    };

    const blockers: string[] = [];
    if (!checks.authConfigured) blockers.push('auth_unconfigured');
    if (!checks.persistenceDurable) blockers.push('persistence_not_durable');
    if (!checks.rssReady) blockers.push('rss_no_verified_snapshot');

    const warnings: string[] = [];
    if (!checks.revocationCheckActive) {
      warnings.push(
        checks.revocationDenyListActive ? 'iam_revocation_inactive_denylist_only' : 'revocation_check_inactive',
      );
    }

    const ready = checks.authConfigured && checks.persistenceDurable && checks.rssReady;
    res.setHeader('Cache-Control', 'no-store');
    return res.status(ready ? 200 : 503).json({
      ready,
      version: VISTA_VERSION,
      rssHealthy: sourceHealth.healthy,
      rssDegraded: sourceHealth.degraded,
      rssCacheState: rssSnapshot.cacheState,
      rssCachedCount: rssSnapshot.count,
      lastGoodSnapshotAt: rssSnapshot.lastGoodSnapshotAt,
      persistenceOverall: persistence.overall,
      revocationCheckActive: checks.revocationCheckActive,
      revocationDenyListActive: checks.revocationDenyListActive,
      checks,
      blockers,
      warnings,
      checkedAt: new Date().toISOString(),
    });
  });

  router.get('/vista/integrations', requireRole(['administrator', 'super_admin', 'analyst']), async (_req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const sourceHealth = getSourceHealthSnapshot();
    const persistence = getPersistenceStatus();
    const probe = await probePersistenceHealth();
    const aiGateway = getAiGatewayStatus();
    const authStatus = getAuthRuntimeStatus();
    const anyAi =
      aiGateway.providersConfigured.gemini ||
      aiGateway.providersConfigured.groq ||
      aiGateway.providersConfigured.openrouter;
    const adsenseCfg = getMonetizationConfig();
    const hasAdsenseOAuth = Boolean(
      process.env.ADSENSE_OAUTH_CLIENT_ID &&
        process.env.ADSENSE_OAUTH_CLIENT_SECRET &&
        process.env.ADSENSE_OAUTH_REFRESH_TOKEN,
    );

    const status = (val: 'CONNECTED' | 'DEGRADED' | 'NOT_CONFIGURED' | 'FAILED', detail: string) => ({
      status: val,
      detail,
    });

    return res.json({
      checkedAt: probe.checkedAt,
      version: VISTA_VERSION,
      integrations: {
        firebaseAuth: status(
          authStatus.serverAuthStrictMode ? 'CONNECTED' : 'DEGRADED',
          authStatus.serverAuthStrictMode ? 'Strict JWT x509 verification active' : 'Strict auth mode disabled',
        ),
        firestoreServer: status(
          !probe.firestore.configured
            ? 'NOT_CONFIGURED'
            : probe.firestore.reachable
              ? 'CONNECTED'
              : 'FAILED',
          probe.firestore.error ||
            (probe.firestore.configured
              ? `Reachable (${probe.firestore.latencyMs ?? 0}ms)`
              : 'Server IAM credentials unset; client Firebase Auth/Firestore remains active'),
        ),
        redis: status(
          !probe.redis.configured
            ? 'NOT_CONFIGURED'
            : probe.redis.reachable
              ? 'CONNECTED'
              : 'FAILED',
          probe.redis.error ||
            (probe.redis.configured
              ? `Reachable (${probe.redis.latencyMs ?? 0}ms)`
              : 'UPSTASH_REDIS_REST_URL / TOKEN unset; bounded memory fallback active'),
        ),
        rssEngine: status(
          sourceHealth.healthy === 0 && sourceHealth.degraded > 0
            ? 'FAILED'
            : sourceHealth.degraded > 0
              ? 'DEGRADED'
              : 'CONNECTED',
          `${sourceHealth.healthy} healthy, ${sourceHealth.degraded} degraded`,
        ),
        aiProviders: status(
          anyAi ? 'CONNECTED' : 'NOT_CONFIGURED',
          anyAi
            ? `Configured: ${[
                aiGateway.providersConfigured.gemini ? 'Gemini' : '',
                aiGateway.providersConfigured.groq ? 'Groq' : '',
                aiGateway.providersConfigured.openrouter ? 'OpenRouter' : '',
              ]
                .filter(Boolean)
                .join(', ')}`
            : 'No AI provider keys set; endpoints return honest NO_PROVIDER',
        ),
        emailDelivery: status(
          persistence.deliveryProvider.status === 'ready'
            ? 'CONNECTED'
            : persistence.deliveryProvider.status === 'pending_sender_verification'
              ? 'DEGRADED'
              : 'NOT_CONFIGURED',
          persistence.deliveryProvider.reason,
        ),
        adsenseOAuth: status(
          hasAdsenseOAuth ? 'CONNECTED' : 'NOT_CONFIGURED',
          `Publisher ${adsenseCfg.publisherId} · ${hasAdsenseOAuth ? 'OAuth configured' : 'OAuth secrets unset'}`,
        ),
        payments: status(
          persistence.paymentsConfigured ? 'CONNECTED' : 'NOT_CONFIGURED',
          persistence.paymentsConfigured
            ? 'Payment gateway configured'
            : 'Automated billing disabled until gateway keys & approval are set',
        ),
        googleSearchConsole: status(
          persistence.gscConfigured ? 'CONNECTED' : 'NOT_CONFIGURED',
          persistence.gscConfigured
            ? 'Verification meta tag injected into initial HTML'
            : 'GSC_VERIFICATION unset',
        ),
      },
    });
  });

  // Admin Email configuration & honest test endpoint (never fakes sent emails)
  router.get('/vista/newsletter/config', requireRole(['administrator', 'super_admin']), (_req, res) => {
    const persistence = getPersistenceStatus();
    res.setHeader('Cache-Control', 'private, no-store');
    return res.json({
      provider: persistence.deliveryProvider,
      editions: ['daily_morning', 'daily_midday', 'daily_evening', 'weekly_radar', 'executive_brief'],
      doubleOptInRequired: true,
      unsubscribeSupported: true,
      bounceSuppressionSupported: true,
    });
  });

  router.post('/vista/newsletter/test', requireRole(['administrator', 'super_admin']), (req, res) => {
    const recipient = String(req.body?.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(recipient)) {
      return res.status(400).json({ error: 'Địa chỉ email kiểm thử không hợp lệ.' });
    }
    const status = getPersistenceStatus().deliveryProvider;
    if (status.status !== 'ready') {
      return res.status(503).json({
        ok: false,
        status: status.status,
        reason: status.reason,
        sent: false,
      });
    }
    return res.status(200).json({
      ok: true,
      status: 'provider_ready_manual_dispatch_required',
      recipient,
      sent: false,
      reason: 'Provider & sender domain verified. Wire provider HTTP send transport on Vercel production before live delivery.',
    });
  });

  // Content Studio V4.8: editorial calendar & published view counter
  router.get(
    '/content-studio/calendar',
    requireRole(['contributor', 'editor', 'administrator', 'super_admin']),
    (_req, res) => {
      return res.json(getEditorialCalendar());
    },
  );

  router.post('/content-studio/:id/view', (req, res) => {
    recordOriginalContentView(String(req.params.id || ''));
    return res.json({ ok: true });
  });

  // VISTA Intelligence Foundation (verified live public RSS signals across 10 sectors)
  router.get('/intelligence/sectors', (_req, res) => {
    res.setHeader('Cache-Control', buildSwrCacheHeader(600, 1200));
    return res.json({ sectors: INTELLIGENCE_SECTORS });
  });

  router.get('/intelligence/snapshot', async (req, res) => {
    try {
      const live = await fetchLiveVietnameseFeeds();
      const sector = typeof req.query.sector === 'string' ? req.query.sector : 'all';
      res.setHeader('Cache-Control', buildSwrCacheHeader(120, 300));
      return res.json(buildIntelligenceSnapshot(live.articles || [], sector));
    } catch {
      return res.status(503).json({
        error: 'Chưa thể tải nguồn RSS công khai tại thời điểm này.',
        sectors: INTELLIGENCE_SECTORS,
        signals: [],
      });
    }
  });

  // VISTA24 V5.0 — Centralized Master Data, Semantic Search, Trust & Compare, 16-Industry Radar Report
  router.get('/vista/master-data', (_req, res) => {
    res.setHeader('Cache-Control', buildSwrCacheHeader(300, 900));
    return res.json({
      version: VISTA_VERSION,
      categories: MASTER_CATEGORIES,
      industries: MASTER_INDUSTRIES,
      regions: MASTER_REGIONS,
      sourceReliabilityTiers: SOURCE_RELIABILITY_TIERS,
      contentRightsProfiles: CONTENT_RIGHTS_PROFILES,
      languages: SUPPORTED_LANGUAGES,
      roles: MASTER_ROLES,
      adFormats: AD_FORMAT_CATALOG,
      paymentStatuses: PAYMENT_STATUSES,
      editorialWorkflowStages: EDITORIAL_WORKFLOW_STAGES,
      notificationTemplates: NOTIFICATION_TEMPLATES,
      socialChannels: SOCIAL_CHANNEL_CATALOG,
      membershipPlans: MEMBERSHIP_PLANS,
      aseanExpansion: ASEAN_EXPANSION_CATALOG,
      contentTemplatesCount: listNewsroomTemplates().length,
      releaseFlags: getV5ReleaseFlags(),
    });
  });

  router.get('/intelligence/search', async (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 120) : '';
      const limitRaw = Number(req.query.limit || 20);
      const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(50, limitRaw)) : 20;
      const live = await fetchLiveVietnameseFeeds();
      res.setHeader('Cache-Control', buildSwrCacheHeader(60, 180));
      return res.json(semanticSearchArticles(live.articles || [], q, limit));
    } catch {
      return res.status(503).json({
        error: 'Chưa thể thực hiện tìm kiếm ngữ nghĩa do nguồn RSS tạm gián đoạn.',
        query: String(req.query.q || '').slice(0, 120),
        totalMatches: 0,
        results: [],
      });
    }
  });

  router.get('/intelligence/trust-compare', async (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 120) : '';
      const live = await fetchLiveVietnameseFeeds();
      res.setHeader('Cache-Control', buildSwrCacheHeader(60, 180));
      return res.json(compareAndVerifySources(live.articles || [], q));
    } catch {
      return res.status(503).json({
        error: 'Chưa thể đối chiếu đa nguồn tại thời điểm này.',
        query: String(req.query.q || '').slice(0, 120),
        totalMatched: 0,
        uniqueSourceCount: 0,
        items: [],
      });
    }
  });

  router.get('/intelligence/radar-report', async (req, res) => {
    try {
      const industryId = typeof req.query.industry === 'string' ? req.query.industry.trim() : 'banking';
      const periodParam = typeof req.query.period === 'string' ? req.query.period.trim() : 'daily';
      const period: 'daily' | 'weekly' | 'monthly' =
        periodParam === 'weekly' || periodParam === 'monthly' ? periodParam : 'daily';
      const extraKw = typeof req.query.keywords === 'string'
        ? req.query.keywords.split(',').map((k) => k.trim()).filter(Boolean).slice(0, 12)
        : [];
      const industryDef = MASTER_INDUSTRIES.find((i) => i.id === industryId);
      const industryKeywords = industryDef
        ? Array.from(new Set([...industryDef.keywords, ...extraKw]))
        : extraKw.length > 0
          ? extraKw
          : MASTER_INDUSTRIES[0].keywords;
      const industryLabel = industryDef ? industryDef.labelVi : (extraKw[0] || industryId || 'Tất cả ngành');
      const live = await fetchLiveVietnameseFeeds();
      res.setHeader('Cache-Control', buildSwrCacheHeader(120, 300));
      return res.json({
        industryId: industryDef?.id || industryId,
        ...buildRadarReport(live.articles || [], { industryKeywords, industryLabel, period }),
      });
    } catch {
      return res.status(503).json({
        error: 'Chưa thể tạo báo cáo radar tại thời điểm này.',
        items: [],
      });
    }
  });

  // Honest Market Intelligence catalog (no fabricated prices or synthetic quotes)
  router.get('/market-intelligence/catalog', (_req, res) => {
    res.setHeader('Cache-Control', buildSwrCacheHeader(300, 900));
    return res.json({
      liveFeedConnected: false,
      notice:
        'Các chỉ số giá thị trường trực tiếp chưa kết nối nhà cung cấp dữ liệu có bản quyền. Hệ thống giữ value=null để đảm bảo không tạo số liệu giả.',
      indicators: MARKET_INTELLIGENCE_CATALOG,
    });
  });

  // Membership plans catalog (billing strictly disabled until owner enables)
  router.get('/membership/plans', (_req, res) => {
    const flags = getV5ReleaseFlags();
    res.setHeader('Cache-Control', buildSwrCacheHeader(300, 900));
    return res.json({
      billingActive: false,
      billingEnvEnabled: flags.billingEnabled,
      note: 'Thanh toán tự động chưa kích hoạt. Các gói trả phí hiển thị ở chế độ liên hệ báo giá.',
      plans: MEMBERSHIP_PLANS,
    });
  });

  // Developer API key management (Firebase auth required, tenant-isolated by ownerUid)
  router.get('/developer/keys', requireAuth, (req, res) => {
    const user = getAuthenticatedUser(req)!;
    const isStaff = user.role === 'administrator' || user.role === 'super_admin';
    res.setHeader('Cache-Control', 'private, no-store');
    return res.json({
      allowedScopes: ALLOWED_DATA_API_SCOPES,
      persistenceNote: 'API keys lưu băm SHA-256 trên bộ nhớ phiên máy chủ cho đến khi kết nối kho bền vững Firestore/Redis.',
      keys: listDataApiKeys(user.uid, isStaff),
    });
  });

  router.post('/developer/keys', requireAuth, (req, res) => {
    const user = getAuthenticatedUser(req)!;
    const result = createDataApiKey({
      ownerUid: user.uid,
      label: String(req.body?.label || ''),
      scopes: Array.isArray(req.body?.scopes) ? req.body.scopes : undefined,
      dailyQuota: req.body?.dailyQuota,
    });
    if (!result.ok) {
      return res.status(result.status).json({ error: result.error });
    }
    appendServerAuditLog({
      event: 'developer.apikey.create',
      outcome: 'allowed',
      actorUid: user.uid,
      actorRole: user.role,
      route: '/api/developer/keys',
      method: 'POST',
      ip: getClientIpFromHeaders(req.headers),
      detail: `prefix=${result.record?.keyPrefix}`,
    });
    res.setHeader('Cache-Control', 'private, no-store');
    return res.status(201).json({
      ok: true,
      apiKey: result.apiKey,
      warning: 'Lưu trữ API key này ngay bây giờ. Hệ thống chỉ lưu bản băm SHA-256 và sẽ không hiển thị lại.',
      record: result.record,
    });
  });

  router.delete('/developer/keys/:id', requireAuth, (req, res) => {
    const user = getAuthenticatedUser(req)!;
    const isStaff = user.role === 'administrator' || user.role === 'super_admin';
    const result = revokeDataApiKey(String(req.params.id || ''), user.uid, isStaff);
    if (!result.ok) {
      return res.status(result.status).json({ error: result.error });
    }
    appendServerAuditLog({
      event: 'developer.apikey.revoke',
      outcome: 'allowed',
      actorUid: user.uid,
      actorRole: user.role,
      route: '/api/developer/keys/:id',
      method: 'DELETE',
      ip: getClientIpFromHeaders(req.headers),
      detail: `keyId=${req.params.id}`,
    });
    return res.json({ ok: true });
  });

  // B2B Data API v1 (metadata & attribution links ONLY — never full copyrighted article bodies)
  const requireDataApiKey = (scope: DataApiScope): express.RequestHandler => (req, res, next) => {
    const rawKey = String(req.headers['x-vista-api-key'] || '').trim();
    const check = verifyAndConsumeDataApiKey(rawKey, scope);
    if (!check.ok) {
      return res.status(check.status).json({ error: check.error });
    }
    res.setHeader('X-Vista-License', 'metadata-attribution-only');
    res.setHeader('X-Vista-Quota-Remaining', String(Math.max(0, (check.record?.dailyQuota || 0) - (check.record?.requestsToday || 0))));
    res.setHeader('Cache-Control', 'private, no-store');
    return next();
  };

  router.get('/v1/meta', (_req, res) => {
    res.setHeader('X-Vista-License', 'metadata-attribution-only');
    return res.json({
      service: 'VISTA24 Data API',
      apiVersion: 'v1',
      platformVersion: VISTA_VERSION,
      authHeader: 'X-Vista-API-Key',
      scopes: ALLOWED_DATA_API_SCOPES,
      licensingPolicy:
        'Chỉ cung cấp siêu dữ liệu, tín hiệu phân loại và đường dẫn nguồn gốc. Không tái phân phối toàn văn bài báo có bản quyền.',
      endpoints: ['/api/v1/meta', '/api/v1/intelligence', '/api/v1/industries', '/api/v1/market-status'],
    });
  });

  router.get('/v1/intelligence', requireDataApiKey('intelligence:read'), async (req, res) => {
    try {
      const live = await fetchLiveVietnameseFeeds();
      const sector = typeof req.query.sector === 'string' ? req.query.sector : 'all';
      const snap = buildIntelligenceSnapshot(live.articles || [], sector);
      return res.json({
        generatedAt: snap.generatedAt,
        dataLabel: snap.dataLabel,
        license: 'metadata-attribution-only',
        signals: snap.signals.map((s) => ({
          articleId: s.articleId,
          title: s.title,
          sourceName: s.sourceName,
          sourceUrl: s.sourceUrl,
          publishedAt: s.publishedAt,
          sectors: s.sectors,
        })),
      });
    } catch {
      return res.status(503).json({ error: 'Nguồn RSS công khai tạm gián đoạn.' });
    }
  });

  router.get('/v1/industries', requireDataApiKey('industries:read'), (_req, res) => {
    return res.json({
      count: MASTER_INDUSTRIES.length,
      industries: MASTER_INDUSTRIES.map((i) => ({ id: i.id, labelVi: i.labelVi, labelEn: i.labelEn })),
      regions: MASTER_REGIONS.map((r) => ({ id: r.id, labelVi: r.labelVi, labelEn: r.labelEn })),
    });
  });

  router.get('/v1/market-status', requireDataApiKey('market:status'), (_req, res) => {
    return res.json({
      liveFeedConnected: false,
      indicators: MARKET_INTELLIGENCE_CATALOG,
    });
  });

  // -------------------------------------------------------------------------
  // VISTA24 V5.3–V5.5 — Unified Operations Suite (RBAC Protected)
  // -------------------------------------------------------------------------
  const OPS_VIEWERS = ['editor', 'analyst', 'support', 'commercial_manager', 'administrator', 'super_admin'] as const;
  const OPS_EDITORS = ['editor', 'administrator', 'super_admin'] as const;
  const OPS_ADMINS = ['administrator', 'super_admin'] as const;
  const OPS_COMMERCIAL = ['commercial_manager', 'administrator', 'super_admin'] as const;

  router.get('/ops/executive', requireRole([...OPS_VIEWERS]), (_req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    return res.json(getExecutiveDashboard());
  });

  // V5.3 Automation Engine
  router.get('/ops/automation', requireRole([...OPS_VIEWERS]), (_req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    return res.json({
      workflows: listAutomationWorkflows(),
      logs: listAutomationLogs(50),
      deadLetter: listDeadLetterJobs(50),
    });
  });

  router.get('/ops/automation/dead-letter', requireRole([...OPS_ADMINS]), (_req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    return res.json({ jobs: listDeadLetterJobs(100) });
  });

  router.post('/ops/automation/pause-all', requireRole([...OPS_ADMINS]), (req, res) => {
    const pausedCount = pauseAllWorkflows();
    const user = getAuthenticatedUser(req);
    appendServerAuditLog({
      event: 'ops.automation.pause_all',
      outcome: 'allowed',
      actorUid: user?.uid || null,
      actorRole: user?.role || 'administrator',
      route: '/api/ops/automation/pause-all',
      method: 'POST',
      ip: getClientIpFromHeaders(req.headers),
      detail: `paused=${pausedCount}`,
    });
    return res.json({ ok: true, pausedCount });
  });

  router.post('/ops/automation/dead-letter/:id/retry', requireRole([...OPS_ADMINS]), async (req, res) => {
    const jobId = String(req.params.id || '');
    const user = getAuthenticatedUser(req);
    const out = await retryDeadLetterJob(
      jobId,
      user?.email || user?.uid || 'admin',
      async () => ({ summary: `Đã thử lại job Dead-Letter ${jobId}.` }),
      Boolean(req.body?.humanApproved),
    );
    appendServerAuditLog({
      event: 'ops.automation.dead_letter_retry',
      outcome: out.ok ? 'allowed' : 'error',
      actorUid: user?.uid || null,
      actorRole: user?.role || 'administrator',
      route: `/api/ops/automation/dead-letter/${jobId}/retry`,
      method: 'POST',
      ip: getClientIpFromHeaders(req.headers),
      detail: `status=${out.status}`,
    });
    return res.status(out.status).json(out);
  });

  router.put('/ops/automation/:id/toggle', requireRole([...OPS_ADMINS]), (req, res) => {
    const wfId = String(req.params.id || '') as WorkflowId;
    const out = setWorkflowEnabled(wfId, Boolean(req.body?.enabled));
    if (!out.ok) return res.status(out.status).json({ error: out.error });
    const user = getAuthenticatedUser(req);
    appendServerAuditLog({
      event: 'ops.automation.toggle',
      outcome: 'allowed',
      actorUid: user?.uid || null,
      actorRole: user?.role || 'administrator',
      route: `/api/ops/automation/${wfId}/toggle`,
      method: 'PUT',
      ip: getClientIpFromHeaders(req.headers),
      detail: `enabled=${Boolean(req.body?.enabled)}`,
    });
    return res.json({ ok: true, workflow: out.workflow });
  });

  router.post('/ops/automation/:id/run', requireRole([...OPS_ADMINS]), async (req, res) => {
    const wfId = String(req.params.id || '') as WorkflowId;
    const user = getAuthenticatedUser(req);
    const out = await runAutomationWorkflow({
      workflowId: wfId,
      trigger: 'manual',
      actor: user?.email || user?.uid || 'admin',
      idempotencyKey: req.body?.idempotencyKey ? String(req.body.idempotencyKey).slice(0, 80) : undefined,
      humanApproved: Boolean(req.body?.humanApproved),
      executor: async () => {
        if (wfId === 'rss_ingestion') {
          const live = await fetchLiveVietnameseFeeds();
          return { summary: `Đã làm mới ${(live.articles || []).length} bài viết RSS công khai.` };
        }
        if (wfId === 'source_health_check') {
          const rep = getSourceIntelligenceReport();
          return { summary: `Nguồn khỏe: ${rep.healthy}/${rep.totalSources}, suy giảm: ${rep.degraded}.` };
        }
        if (wfId === 'retention_cleanup') {
          const clean = runRetentionCleanup();
          return { summary: `Đã hoàn tất dọn dẹp dữ liệu hết hạn (${JSON.stringify(clean).slice(0, 100)}).` };
        }
        if (wfId === 'cost_budget_alert') {
          const cc = getCostControlSnapshot();
          return { summary: `AI utilization: ${cc.aiBudget.utilizationPct}% (${cc.aiBudget.requestsToday}/${cc.aiBudget.dailyRequestCap}).` };
        }
        return { summary: `Đã thực thi tác vụ ${wfId} (chờ rà soát biên tập nếu xuất bản).` };
      },
    });
    return res.status(out.status).json(out);
  });

  // V5.3 Newsroom 360 Assignments & V5.8 Reusable Content Templates (11 types)
  router.get('/ops/newsroom', requireRole([...OPS_VIEWERS]), (_req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    return res.json({
      assignments: listNewsroomAssignments(),
      templates: listNewsroomTemplates(),
    });
  });

  router.get('/ops/newsroom/templates', requireRole([...OPS_VIEWERS]), (_req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    return res.json({ templates: listNewsroomTemplates() });
  });

  router.get('/ops/persistence/report', requireRole([...OPS_ADMINS]), (_req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    return res.json(getDurableStoreReport());
  });

  router.get('/ops/demo-mode', requireRole([...OPS_ADMINS]), (_req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    return res.json(getDemoModeStatus());
  });

  router.get('/ops/demo-mode/fixtures', requireRole([...OPS_ADMINS]), (_req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const out = getSyntheticSandboxFixtures();
    return res.status(out.enabled ? 200 : 403).json(out);
  });

  router.post('/ops/demo-mode/reset', requireRole([...OPS_ADMINS]), (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const user = getAuthenticatedUser(req);
    const out = resetDemoSandboxState();
    appendServerAuditLog({
      event: 'demo_sandbox_reset',
      outcome: out.ok ? 'allowed' : 'denied',
      actorUid: user?.uid || null,
      actorRole: user?.role || 'guest',
      route: '/api/ops/demo-mode/reset',
      method: 'POST',
      ip: req.ip || 'unknown',
      detail: out.ok ? `Demo sandbox reset #${out.demoResetCount}` : out.error || 'blocked',
    });
    return res.status(out.status).json(out);
  });

  router.get('/ops/payments/payos/status', requireRole([...OPS_ADMINS]), (_req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    return res.json(getPayosAdapterStatus());
  });

  router.get('/ops/payments/payos/audit', requireRole([...OPS_ADMINS]), (_req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    return res.json({ entries: listPayosTransactionAudit(100) });
  });

  // Public server-to-server PayOS webhook (strictly verified by HMAC-SHA256 checksum key
  // AND authoritative server-side invoice lookup — never trusts client expectedAmountVnd).
  router.post('/ops/payments/payos/webhook', async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const body = (req.body || {}) as {
      data?: Record<string, unknown>;
      signature?: string;
      redirectOnly?: boolean;
      orderCode?: string;
    };
    if (body.redirectOnly) {
      const rej = rejectRedirectOnlyPaymentProof(String(body.orderCode || body.data?.orderCode || 'unknown'));
      return res.status(rej.status).json({ accepted: false, error: rej.error, audit: rej.audit });
    }
    const rawData = body.data || {};
    const out = await reconcilePayosWebhook({
      data: {
        orderCode: String(rawData.orderCode ?? ''),
        amount: rawData.amount as number | string,
        reference: String(rawData.reference ?? ''),
        code: String(rawData.code ?? ''),
        desc: rawData.desc ? String(rawData.desc) : '',
        transactionDateTime: rawData.transactionDateTime ? String(rawData.transactionDateTime) : '',
        currency: rawData.currency ? String(rawData.currency) : 'VND',
      },
      signature: String(body.signature || ''),
      mode: 'live_webhook',
      orderLookup: (code) => {
        const inv = findCommercialInvoiceByOrderCode(code);
        if (!inv) return { found: false, orderCode: code };
        const refMatch = inv.notes.match(/\[payos_ref:([^\]]+)\]/);
        return {
          found: true,
          orderCode: code,
          expectedAmountVnd: inv.totalVnd,
          currency: inv.currency,
          status: inv.status,
          settledReference: refMatch ? refMatch[1] : null,
        };
      },
    });
    if (out.ok && out.reconciled && !out.duplicate && out.audit.amountVnd !== null) {
      settleCommercialInvoiceFromWebhook({
        orderCode: out.audit.orderCode,
        amountVnd: out.audit.amountVnd,
        currency: out.audit.currency,
        reference: out.audit.reference,
      });
    }
    return res.status(out.status).json(out);
  });

  // Admin-only PayOS sandbox reconciliation check (safe while VISTA_ENABLE_BILLING=false)
  router.post('/ops/payments/payos/sandbox-verify', requireRole([...OPS_ADMINS]), async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const body = (req.body || {}) as {
      data?: Record<string, unknown>;
      signature?: string;
      expectedAmountVnd?: number | null;
      redirectOnly?: boolean;
      sandboxChecksumKey?: string;
    };
    if (body.redirectOnly) {
      const rej = rejectRedirectOnlyPaymentProof(String(body.data?.orderCode || 'sandbox'));
      return res.status(rej.status).json({ accepted: false, error: rej.error, audit: rej.audit });
    }
    const rawData = body.data || {};
    const out = await reconcilePayosWebhook({
      data: {
        orderCode: String(rawData.orderCode ?? ''),
        amount: Number(rawData.amount ?? 0),
        reference: String(rawData.reference ?? ''),
        code: String(rawData.code ?? ''),
        desc: rawData.desc ? String(rawData.desc) : '',
        transactionDateTime: rawData.transactionDateTime ? String(rawData.transactionDateTime) : '',
        currency: rawData.currency ? String(rawData.currency) : 'VND',
      },
      signature: String(body.signature || ''),
      expectedAmountVnd:
        body.expectedAmountVnd === null || body.expectedAmountVnd === undefined
          ? null
          : Number(body.expectedAmountVnd),
      mode: 'sandbox',
      sandboxChecksumKey: body.sandboxChecksumKey ? String(body.sandboxChecksumKey) : undefined,
    });
    const user = getAuthenticatedUser(req);
    appendServerAuditLog({
      event: 'payos.sandbox.verify',
      outcome: out.ok ? 'allowed' : 'denied',
      actorUid: user?.uid || null,
      actorRole: user?.role || 'administrator',
      route: '/api/ops/payments/payos/sandbox-verify',
      method: 'POST',
      ip: getClientIpFromHeaders(req.headers as Record<string, unknown>, req.ip),
      detail: out.audit.outcome,
    });
    return res.status(out.status).json(out);
  });

  router.post('/ops/newsroom', requireRole([...OPS_EDITORS]), (req, res) => {
    const out = createNewsroomAssignment(req.body || {});
    return res.status(out.status).json(out.ok ? { assignment: out.item } : { error: out.error });
  });

  router.put('/ops/newsroom/:id', requireRole([...OPS_EDITORS]), (req, res) => {
    const user = getAuthenticatedUser(req);
    const out = updateNewsroomAssignment(
      String(req.params.id || ''),
      req.body || {},
      user?.email || user?.uid || 'editor',
    );
    return res.status(out.status).json(out.ok ? { assignment: out.item } : { error: out.error });
  });

  // V5.3 Source Intelligence
  router.get('/ops/sources', requireRole([...OPS_VIEWERS]), (_req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    return res.json(getSourceIntelligenceReport());
  });

  router.post('/ops/sources', requireRole([...OPS_ADMINS]), (req, res) => {
    const out = registerApprovedSource(req.body || {});
    return res.status(out.status).json(out.ok ? { source: out.source } : { error: out.error });
  });

  router.put('/ops/sources/:id/governance', requireRole([...OPS_ADMINS]), (req, res) => {
    const out = setSourceGovernance(String(req.params.id || ''), req.body || {});
    return res.status(out.status).json(out);
  });

  // V5.3 Social Distribution & SOCIVI Webhook
  router.get('/ops/social', requireRole([...OPS_VIEWERS]), (_req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    return res.json({
      channels: getSocialChannelStatuses(),
      posts: listSocialPosts(),
    });
  });

  router.post('/ops/social', requireRole([...OPS_EDITORS]), (req, res) => {
    const out = createSocialPostDraft({
      channel: String(req.body?.channel || 'facebook') as SocialChannel,
      articleTitle: String(req.body?.articleTitle || ''),
      articleUrl: req.body?.articleUrl ? String(req.body.articleUrl) : undefined,
      caption: String(req.body?.caption || ''),
      imageUrl: req.body?.imageUrl ? String(req.body.imageUrl) : undefined,
      scheduledAt: req.body?.scheduledAt ? String(req.body.scheduledAt) : undefined,
    });
    return res.status(out.status).json(out.ok ? { post: out.post } : { error: out.error });
  });

  router.post('/ops/social/:id/approve', requireRole([...OPS_EDITORS]), (req, res) => {
    const user = getAuthenticatedUser(req);
    const out = approveSocialPost(String(req.params.id || ''), user?.email || user?.uid || 'editor');
    return res.status(out.status).json(out.ok ? { post: out.post } : { error: out.error });
  });

  router.post('/ops/social/:id/dispatch', requireRole([...OPS_ADMINS]), async (req, res) => {
    const out = await dispatchSocialPost(String(req.params.id || ''));
    return res.status(out.status).json(out);
  });

  // V5.4 Audience 360 & CRM
  router.get('/ops/audience', requireRole([...OPS_ADMINS]), (_req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    return res.json(getAudience360Overview());
  });

  router.get('/ops/crm', requireAuth, (req, res) => {
    const user = getAuthenticatedUser(req)!;
    const isStaff = ['commercial_manager', 'administrator', 'super_admin'].includes(user.role);
    res.setHeader('Cache-Control', 'private, no-store');
    return res.json({ records: listCrmRecords(user.uid, isStaff) });
  });

  router.post('/ops/crm', requireAuth, (req, res) => {
    const user = getAuthenticatedUser(req)!;
    const out = createCrmRecord({
      ownerUid: user.uid,
      kind: req.body?.kind,
      companyName: String(req.body?.companyName || ''),
      contactName: req.body?.contactName !== undefined ? String(req.body.contactName) : undefined,
      email: req.body?.email !== undefined ? String(req.body.email) : undefined,
      estimatedValueVnd: req.body?.estimatedValueVnd ?? null,
      followUpDate: req.body?.followUpDate !== undefined ? String(req.body.followUpDate) : null,
      notes: req.body?.notes !== undefined ? String(req.body.notes) : undefined,
    });
    return res.status(out.status).json(out.ok ? { record: out.item } : { error: out.error });
  });

  router.put('/ops/crm/:id/stage', requireAuth, (req, res) => {
    const user = getAuthenticatedUser(req)!;
    const isStaff = ['commercial_manager', 'administrator', 'super_admin'].includes(user.role);
    const out = updateCrmStage(
      String(req.params.id || ''),
      String(req.body?.stage || 'lead') as CrmStage,
      user.uid,
      isStaff,
    );
    return res.status(out.status).json(out.ok ? { record: out.item } : { error: out.error });
  });

  // V5.4 AI Agent Workspace (9 internal agents)
  router.get('/ops/agents', requireRole([...OPS_VIEWERS]), (_req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    return res.json(listAiAgents());
  });

  router.post('/ops/agents/:id/run', requireRole([...OPS_EDITORS]), (req, res) => {
    const user = getAuthenticatedUser(req);
    const out = triggerAiAgent({
      agentId: String(req.params.id || '') as AgentId,
      actor: user?.email || user?.uid || 'editor',
      humanApproved: Boolean(req.body?.humanApproved),
      cancel: Boolean(req.body?.cancel),
    });
    return res.status(out.status).json(out);
  });

  // V5.5 Finance, Integration Hub, Cost Control, Security Center & Disaster Recovery Export
  router.get('/ops/finance', requireRole([...OPS_COMMERCIAL]), (_req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    return res.json(getFinanceOverview());
  });

  router.post('/ops/finance/entries', requireRole([...OPS_ADMINS]), (req, res) => {
    const user = getAuthenticatedUser(req);
    const out = addFinanceEntry({
      type: req.body?.type === 'revenue' ? 'revenue' : 'expense',
      category: req.body?.category || 'operations',
      certainty: req.body?.certainty === 'actual' || req.body?.certainty === 'estimated' ? req.body.certainty : 'forecast',
      amountVnd: Number(req.body?.amountVnd),
      description: String(req.body?.description || ''),
      period: req.body?.period ? String(req.body.period) : undefined,
      createdBy: user?.email || user?.uid || 'admin',
      allowDegradedDraft: Boolean(req.body?.allowDegradedDraft),
    });
    return res.status(out.status).json(out.ok ? { entry: out.entry } : { error: out.error });
  });

  router.get('/ops/integrations', requireRole([...OPS_ADMINS]), (_req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    return res.json({ integrations: getIntegrationHub() });
  });

  router.post('/ops/integrations/:id/test', requireRole([...OPS_ADMINS]), async (req, res) => {
    const integrationId = String(req.params.id || '').slice(0, 40);
    const out = await testIntegrationConnection(integrationId);
    const user = getAuthenticatedUser(req);
    appendServerAuditLog({
      event: 'ops.integrations.test',
      outcome: out.ok ? 'allowed' : 'info',
      actorUid: user?.uid || null,
      actorRole: user?.role || 'administrator',
      route: `/api/ops/integrations/${integrationId}/test`,
      method: 'POST',
      ip: getClientIpFromHeaders(req.headers),
      detail: `outcome=${out.result?.outcome || 'error'}`,
    });
    return res.status(out.status).json(out);
  });

  router.get('/ops/cost-control', requireRole([...OPS_ADMINS]), (_req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    return res.json(getCostControlSnapshot());
  });

  router.get('/ops/security', requireRole([...OPS_ADMINS]), (_req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    return res.json(getSecurityCenterSnapshot());
  });

  router.get('/ops/export', requireRole([...OPS_ADMINS]), (req, res) => {
    const user = getAuthenticatedUser(req);
    appendServerAuditLog({
      event: 'ops.backup.export',
      outcome: 'allowed',
      actorUid: user?.uid || null,
      actorRole: user?.role || 'administrator',
      route: '/api/ops/export',
      method: 'GET',
      ip: getClientIpFromHeaders(req.headers),
      detail: 'Non-destructive config & metadata export',
    });
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Disposition', 'attachment; filename="vista24-ops-backup.json"');
    return res.json(buildNonDestructiveBackupExport());
  });

  // V6.0.0-RC.5 Unified Go-Live Control Center (Admin-only, zero secrets)
  router.get('/ops/go-live', requireRole([...OPS_ADMINS]), (_req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    return res.json(getGoLiveControlCenterSnapshot());
  });

  // V6.0.0-RC.5 SOCIVI & TIM Tech Hub Integration Contracts (Admin management)
  router.get('/ops/ecosystem/:platform', requireRole([...OPS_ADMINS]), (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const platform = String(req.params.platform || '').trim().toLowerCase();
    if (!isEcosystemPlatform(platform)) {
      return res.status(404).json({ error: 'Unknown ecosystem platform.' });
    }
    return res.json(getEcosystemSnapshot(platform));
  });

  router.post('/ops/ecosystem/:platform/dispatch', requireRole([...OPS_ADMINS]), async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const platform = String(req.params.platform || '').trim().toLowerCase();
    if (!isEcosystemPlatform(platform)) {
      return res.status(404).json({ error: 'Unknown ecosystem platform.' });
    }
    const user = getAuthenticatedUser(req);
    const out = await dispatchEcosystemItem({
      platform,
      title: String(req.body?.title || ''),
      summary: String(req.body?.summary || ''),
      humanApproved: Boolean(req.body?.humanApproved),
      actor: user?.email || user?.uid || 'admin',
    });
    appendServerAuditLog({
      event: `ops.ecosystem.${platform}.dispatch`,
      outcome: out.ok ? 'allowed' : 'denied',
      actorUid: user?.uid || null,
      actorRole: user?.role || 'administrator',
      route: `/api/ops/ecosystem/${platform}/dispatch`,
      method: 'POST',
      ip: getClientIpFromHeaders(req.headers),
      detail: `mode=${out.mode} status=${out.status}`,
    });
    return res.status(out.status).json(out);
  });

  router.post('/ops/ecosystem/:platform/incidents', requireRole([...OPS_ADMINS]), (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const platform = String(req.params.platform || '').trim().toLowerCase();
    if (!isEcosystemPlatform(platform)) {
      return res.status(404).json({ error: 'Unknown ecosystem platform.' });
    }
    const user = getAuthenticatedUser(req);
    const out = reportEcosystemIncident({
      platform,
      severity:
        req.body?.severity === 'critical' || req.body?.severity === 'warning'
          ? req.body.severity
          : 'info',
      summary: String(req.body?.summary || ''),
      source: 'internal',
      reportedBy: user?.email || user?.uid || 'admin',
    });
    return res.status(out.status).json(out);
  });

  // Public server-to-server ecosystem webhook (fails closed 503 if secret unset, 401 on bad HMAC)
  router.post('/ecosystem/:platform/webhook', (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const platform = String(req.params.platform || '').trim().toLowerCase();
    if (!isEcosystemPlatform(platform)) {
      return res.status(404).json({ error: 'Unknown ecosystem platform.' });
    }
    const rawBody =
      (req as express.Request & { rawBody?: string }).rawBody ?? JSON.stringify(req.body || {});
    const sig = String(
      req.headers['x-vista24-signature'] || req.headers['x-hub-signature-256'] || '',
    );
    const eventHeader = req.headers['x-vista24-event'] ? String(req.headers['x-vista24-event']) : undefined;
    const out = handleEcosystemInboundWebhook({
      platform,
      rawBody,
      signatureHeader: sig,
      eventHeader,
      parsedBody: (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>,
    });
    appendServerAuditLog({
      event: `ecosystem.${platform}.webhook`,
      outcome: out.ok ? 'allowed' : 'denied',
      actorUid: null,
      actorRole: 'guest',
      route: `/api/ecosystem/${platform}/webhook`,
      method: 'POST',
      ip: getClientIpFromHeaders(req.headers),
      detail: `status=${out.status} event=${out.event || 'rejected'}`,
    });
    return res.status(out.status).json(out);
  });

  // Public Media Kit & Campaign Inquiry intake
  router.get('/media-kit', (_req, res) => {
    const settings = getCommercialSettings();
    const persistence = getPersistenceStatus();
    const analytics = getAnalyticsSummary('30d');
    res.setHeader('Cache-Control', buildSwrCacheHeader(120, 300));
    return res.json({
      brand: 'VISTA24',
      taglineVi: 'Hiểu thế giới. Nắm cơ hội.',
      taglineEn: 'Understand the World. Seize the Opportunity.',
      siteUrl: 'https://vista24.asia',
      supportEmail: settings.supportEmail,
      defaultCurrency: settings.defaultCurrency,
      inventory: INVENTORY_CATALOG,
      packages: listPackages(true),
      audienceStats: {
        verified: false,
        status: analytics.pageViews > 0 ? 'PER_INSTANCE_PRELIMINARY' : 'PENDING_GA4_VERIFICATION',
        note: 'VISTA24 chỉ công bố số liệu độc giả đã xác minh. Kết nối GA4 / BigQuery hoặc Firestore multi-instance để xuất bản thống kê chính thức.',
      },
      policies: {
        sponsorDisclosureRequired: true,
        editorialIndependence: true,
        noFabricatedMetrics: true,
        adsTxtUrl: 'https://vista24.asia/ads.txt',
        publisherId: getMonetizationConfig().publisherId,
      },
      gscConfigured: persistence.gscConfigured,
    });
  });

  router.post('/media-kit/inquiries', (req, res) => {
    const result = submitCommercialInquiry(req.body || {});
    if (!result.ok) return res.status(400).json({ error: result.error });
    return res.status(201).json({ ok: true, inquiry: result.inquiry });
  });

  // Commercial Hub (Admin CMS — RBAC protected)
  const COMMERCIAL_STAFF = ['commercial_manager', 'administrator', 'super_admin'] as const;
  const COMMERCIAL_VIEWERS = ['analyst', 'support', 'commercial_manager', 'administrator', 'super_admin'] as const;

  router.get('/commercial/overview', requireRole([...COMMERCIAL_VIEWERS]), (_req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    return res.json(getCommercialOverview());
  });

  router.get('/commercial/settings', requireRole([...COMMERCIAL_VIEWERS]), (_req, res) => {
    return res.json({ settings: getCommercialSettings() });
  });

  router.put('/commercial/settings', requireRole([...COMMERCIAL_STAFF]), (req, res) => {
    const user = getAuthenticatedUser(req);
    const settings = updateCommercialSettings(req.body || {}, user?.email || user?.uid || 'admin');
    appendServerAuditLog({
      event: 'commercial.settings.update',
      outcome: 'allowed',
      actorUid: user?.uid || null,
      actorRole: user?.role || 'administrator',
      route: '/api/commercial/settings',
      method: 'PUT',
      ip: getClientIpFromHeaders(req.headers),
      detail: `currency=${settings.defaultCurrency}, tax=${settings.defaultTaxRatePct}%`,
    });
    return res.json({ ok: true, settings });
  });

  router.get('/commercial/packages', requireRole([...COMMERCIAL_VIEWERS]), (_req, res) => {
    return res.json({ packages: listPackages(false) });
  });

  router.post('/commercial/packages', requireRole([...COMMERCIAL_STAFF]), (req, res) => {
    const result = upsertPackage(req.body || {});
    if (!result.ok) return res.status(400).json({ error: result.error });
    return res.status(201).json({ ok: true, pkg: result.pkg });
  });

  router.delete('/commercial/packages/:id', requireRole([...COMMERCIAL_STAFF]), (req, res) => {
    const ok = deletePackage(String(req.params.id || ''));
    return res.status(ok ? 200 : 404).json({ ok });
  });

  router.get('/commercial/agencies', requireRole([...COMMERCIAL_VIEWERS]), (_req, res) => {
    return res.json({ agencies: listAgencies() });
  });

  router.post('/commercial/agencies', requireRole([...COMMERCIAL_STAFF]), (req, res) => {
    const result = upsertAgency(req.body || {});
    if (!result.ok) return res.status(400).json({ error: result.error });
    return res.status(201).json({ ok: true, agency: result.agency });
  });

  router.delete('/commercial/agencies/:id', requireRole([...COMMERCIAL_STAFF]), (req, res) => {
    const ok = deleteAgency(String(req.params.id || ''));
    return res.status(ok ? 200 : 404).json({ ok });
  });

  router.get('/commercial/inventory', (_req, res) => {
    res.setHeader('Cache-Control', buildSwrCacheHeader(120, 300));
    return res.json({ inventory: INVENTORY_CATALOG });
  });

  router.get('/commercial/inventory/availability', (req, res) => {
    const placementId = String(req.query.placementId || 'homepage_top') as InventorySlotId;
    const startDate = String(req.query.startDate || '').trim();
    const endDate = String(req.query.endDate || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
      return res.status(400).json({ error: 'Cần truyền startDate và endDate (YYYY-MM-DD).' });
    }
    return res.json(checkInventoryAvailability({ placementId, startDate, endDate }));
  });

  router.get('/commercial/bookings', requireRole([...COMMERCIAL_VIEWERS]), (_req, res) => {
    return res.json({ bookings: listBookings() });
  });

  router.get('/commercial/advertisers', requireRole([...COMMERCIAL_VIEWERS]), (_req, res) => {
    return res.json({ advertisers: listAdvertiserProfiles() });
  });

  router.put('/commercial/advertisers/:id/verify', requireRole([...COMMERCIAL_STAFF]), (req, res) => {
    const id = String(req.params.id || '');
    const target = listAdvertiserProfiles().find((p) => p.id === id);
    if (!target) return res.status(404).json({ error: 'Không tìm thấy hồ sơ nhà quảng cáo.' });
    const result = upsertAdvertiserProfile(
      target.ownerUid,
      {
        ...target,
        verificationStatus: req.body?.verificationStatus,
        verificationNote: req.body?.verificationNote,
      },
      true,
    );
    return res.status(result.ok ? 200 : 400).json(result);
  });

  router.get('/commercial/campaigns', requireRole([...COMMERCIAL_VIEWERS]), (_req, res) => {
    return res.json({ campaigns: listCampaignRequests({ isStaff: true }) });
  });

  router.put('/commercial/campaigns/:id/lifecycle', requireRole([...COMMERCIAL_STAFF]), (req, res) => {
    const user = getAuthenticatedUser(req);
    const result = transitionCampaignLifecycle(
      String(req.params.id || ''),
      String(req.body?.targetStage || '') as LifecycleStage,
      {
        uid: user?.uid || 'staff',
        name: user?.name || user?.email || 'Commercial Manager',
        isStaff: true,
      },
      String(req.body?.note || ''),
    );
    if (result.ok) {
      appendServerAuditLog({
        event: 'commercial.campaign.lifecycle',
        outcome: 'allowed',
        actorUid: user?.uid || null,
        actorRole: user?.role || 'commercial_manager',
        route: `/api/commercial/campaigns/${req.params.id}/lifecycle`,
        method: 'PUT',
        ip: getClientIpFromHeaders(req.headers),
        detail: `stage=${req.body?.targetStage}`,
      });
    }
    return res.status(result.status).json(result);
  });

  router.get('/commercial/invoices', requireRole([...COMMERCIAL_VIEWERS]), (_req, res) => {
    return res.json({ invoices: listCommercialInvoices({ isStaff: true }) });
  });

  router.post('/commercial/invoices', requireRole([...COMMERCIAL_STAFF]), (req, res) => {
    const result = createCommercialInvoice({
      ownerUid: String(req.body?.ownerUid || ''),
      advertiserId: String(req.body?.advertiserId || ''),
      advertiserName: String(req.body?.advertiserName || ''),
      campaignId: req.body?.campaignId || null,
      subtotalVnd: Number(req.body?.subtotalVnd) || 0,
      taxRatePct: req.body?.taxRatePct !== undefined ? Number(req.body.taxRatePct) : undefined,
      dueDate: req.body?.dueDate,
      notes: req.body?.notes,
      source: req.body?.source === 'client_firestore' ? 'client_firestore' : 'server_api',
      allowDegradedDraft: req.body?.allowDegradedDraft === true,
    });
    return res.status(result.status).json(result);
  });

  router.get('/commercial/affiliates', requireRole([...COMMERCIAL_VIEWERS]), (_req, res) => {
    return res.json({ affiliates: listAffiliates() });
  });

  router.post('/commercial/affiliates', requireRole([...COMMERCIAL_STAFF]), (req, res) => {
    const result = upsertAffiliate(req.body || {});
    if (!result.ok) return res.status(400).json({ error: result.error });
    return res.status(201).json({ ok: true, affiliate: result.affiliate });
  });

  router.get('/commercial/inquiries', requireRole([...COMMERCIAL_VIEWERS]), (_req, res) => {
    return res.json({ inquiries: listCommercialInquiries() });
  });

  // V6.0.0-rc.4 Coupons/Promotions & Refund Ledger (manual/fail-closed while VISTA_ENABLE_BILLING=false)
  router.get('/commercial/coupons', requireRole([...COMMERCIAL_STAFF]), (_req, res) => {
    return res.json({ coupons: listCoupons(), billingActive: String(process.env.VISTA_ENABLE_BILLING || '').toLowerCase() === 'true' });
  });

  router.post('/commercial/coupons', requireRole([...COMMERCIAL_STAFF]), (req, res) => {
    const out = upsertCoupon(req.body || {});
    return res.status(out.status).json(out);
  });

  router.post('/commercial/coupons/validate', requireAuth, (req, res) => {
    const out = validateCouponCode(String(req.body?.code || ''), Number(req.body?.subtotalVnd || 0));
    return res.status(out.valid ? 200 : 400).json(out);
  });

  router.get('/commercial/refunds', requireAuth, (req, res) => {
    const user = getAuthenticatedUser(req)!;
    const isStaff = ['finance_manager', 'commercial_manager', 'administrator', 'super_admin'].includes(user.role);
    return res.json({ refunds: listRefundRequests({ ownerUid: user.uid, isStaff }) });
  });

  router.post('/commercial/refunds', requireAuth, (req, res) => {
    const user = getAuthenticatedUser(req)!;
    const isStaff = ['finance_manager', 'commercial_manager', 'administrator', 'super_admin'].includes(user.role);
    const out = createRefundRequest({
      invoiceId: String(req.body?.invoiceId || ''),
      requestedByUid: user.uid,
      reason: String(req.body?.reason || ''),
      isStaff,
      source: 'server_api',
      allowDegradedDraft: req.body?.allowDegradedDraft === true,
    });
    return res.status(out.status).json(out);
  });

  router.put('/commercial/refunds/:id/status', requireRole([...COMMERCIAL_STAFF]), (req, res) => {
    const user = getAuthenticatedUser(req)!;
    const out = updateRefundRequestStatus(
      String(req.params.id || ''),
      String(req.body?.status || '') as Parameters<typeof updateRefundRequestStatus>[1],
      user.email || user.uid,
    );
    return res.status(out.status).json(out);
  });

  // Advertiser Self-Service Portal (strictly authenticated & tenant-isolated)
  const isCommercialStaff = (role?: string) =>
    role === 'commercial_manager' || role === 'administrator' || role === 'super_admin';

  router.get('/advertiser/packages', (_req, res) => {
    return res.json({
      packages: listPackages(true),
      inventory: INVENTORY_CATALOG,
      settings: {
        defaultCurrency: getCommercialSettings().defaultCurrency,
        defaultTaxRatePct: getCommercialSettings().defaultTaxRatePct,
        supportEmail: getCommercialSettings().supportEmail,
        autoPaymentEnabled: false,
      },
    });
  });

  router.get('/advertiser/profile', requireAuth, (req, res) => {
    const user = getAuthenticatedUser(req)!;
    const profile = getAdvertiserProfileByOwner(user.uid);
    return res.json({ profile });
  });

  router.put('/advertiser/profile', requireAuth, (req, res) => {
    const user = getAuthenticatedUser(req)!;
    const result = upsertAdvertiserProfile(user.uid, req.body || {}, isCommercialStaff(user.role));
    if (!result.ok) return res.status(400).json({ error: result.error });
    return res.json({ ok: true, profile: result.profile });
  });

  router.get('/advertiser/campaigns', requireAuth, (req, res) => {
    const user = getAuthenticatedUser(req)!;
    return res.json({
      campaigns: listCampaignRequests({
        ownerUid: user.uid,
        isStaff: isCommercialStaff(user.role),
      }),
    });
  });

  router.post('/advertiser/campaigns', requireAuth, (req, res) => {
    const user = getAuthenticatedUser(req)!;
    const result = createCampaignRequest(user.uid, req.body || {}, isCommercialStaff(user.role));
    return res.status(result.status || (result.ok ? 201 : 400)).json(result);
  });

  router.get('/advertiser/campaigns/:id', requireAuth, (req, res) => {
    const user = getAuthenticatedUser(req)!;
    const result = getCampaignRequestById(String(req.params.id || ''), {
      uid: user.uid,
      isStaff: isCommercialStaff(user.role),
    });
    return res.status(result.status).json(result.ok ? { campaign: result.item } : { error: result.error });
  });

  router.post('/advertiser/campaigns/:id/submit', requireAuth, (req, res) => {
    const user = getAuthenticatedUser(req)!;
    const result = transitionCampaignLifecycle(
      String(req.params.id || ''),
      'submitted',
      { uid: user.uid, name: user.name || user.email || 'Advertiser', isStaff: isCommercialStaff(user.role) },
      String(req.body?.note || 'Advertiser submitted for review'),
    );
    return res.status(result.status).json(result);
  });

  router.get('/advertiser/invoices', requireAuth, (req, res) => {
    const user = getAuthenticatedUser(req)!;
    return res.json({
      invoices: listCommercialInvoices({
        ownerUid: user.uid,
        isStaff: isCommercialStaff(user.role),
      }),
    });
  });

  app.get('/sitemap.xml', (req, res) => {
    handleSitemapIndexXml(req, res);
  });
  app.get('/sitemap-categories.xml', (req, res) => {
    handleSitemapCategoriesXml(req, res);
  });
  app.get('/sitemap-articles.xml', (req, res) => {
    void handleSitemapXml(req, res);
  });
  app.get('/sitemap-original.xml', (req, res) => {
    handleSitemapOriginalXml(req, res);
  });
  app.get('/sitemap-news.xml', (req, res) => {
    void handleSitemapNewsXml(req, res);
  });
  app.get('/rss.xml', (req, res) => {
    void handleRssXml(req, res);
  });

  app.use('/api', router);
  app.use('/api', (req, res) => {
    res.status(404).json({
      ok: false,
      code: 'API_NOT_FOUND',
      error: `Không tìm thấy API endpoint: ${req.originalUrl}`,
    });
  });

  if (isServerless) {
    app.use('/', router);
    app.use((req, res) => {
      res.status(404).json({
        ok: false,
        code: 'API_NOT_FOUND',
        error: `Không tìm thấy API endpoint: ${req.originalUrl}`,
      });
    });
  }

  // Centralized JSON error handler so API requests never fall back to Express HTML error pages
  const apiErrorMiddleware: express.ErrorRequestHandler = (err, req, res, next) => {
    if (res.headersSent) {
      return next(err);
    }
    const reqPath = req.originalUrl || req.url || '';
    if (!isServerless && !reqPath.startsWith('/api')) {
      return next(err);
    }
    const isJsonSyntaxError =
      err instanceof SyntaxError &&
      typeof (err as { status?: unknown }).status === 'number' &&
      (err as { status?: number }).status === 400;
    const status = isJsonSyntaxError
      ? 400
      : typeof (err as { status?: unknown }).status === 'number' &&
          (err as { status: number }).status >= 400 &&
          (err as { status: number }).status < 600
        ? (err as { status: number }).status
        : 500;
    if (status >= 500) {
      console.error(
        JSON.stringify({
          ts: new Date().toISOString(),
          level: 'error',
          scope: 'express-api-error',
          method: req.method,
          path: reqPath,
          status,
          message: err instanceof Error ? err.message : 'Unhandled API error',
        }),
      );
    }
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.status(status).json({
      ok: false,
      code: isJsonSyntaxError ? 'INVALID_JSON_BODY' : 'INTERNAL_API_ERROR',
      error: isJsonSyntaxError
        ? 'Dữ liệu JSON gửi lên không hợp lệ.'
        : 'Máy chủ API gặp lỗi xử lý. Vui lòng thử lại sau.',
    });
  };
  app.use(apiErrorMiddleware);

  return app;
}

export interface SsrMetaResult {
  httpStatus: number;
  title: string;
  description: string;
  canonicalUrl: string;
  ogType: 'website' | 'article';
  imageUrl: string;
  jsonLd: Record<string, unknown> | null;
  noscriptHtml: string;
}

const VALID_SSR_CATEGORIES = new Set([
  'thoi-su',
  'the-gioi',
  'kinh-doanh',
  'bat-dong-san',
  'cong-nghe',
  'xe',
  'the-thao',
  'giai-tri',
  'phap-luat',
  'giao-duc',
  'suc-khoe',
  'du-lich',
]);

function escapeHtmlAttr(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function resolveSsrMeta(rawPathname: string, origin = 'https://vista24.asia'): Promise<SsrMetaResult> {
  const cleanPath = String(rawPathname || '/').split('?')[0].replace(/\/+$/, '') || '/';
  const defaultMeta: SsrMetaResult = {
    httpStatus: 200,
    title: 'VISTA24 — Nền Tảng Thông Tin & Phân Tích AI Song Ngữ VI/EN',
    description:
      'VISTA24 tổng hợp tin tức thời gian thực từ các nguồn báo chí uy tín Việt Nam tích hợp AI phân tích, tóm tắt 60s, Business Radar và song ngữ VI/EN.',
    canonicalUrl: `${origin}/`,
    ogType: 'website',
    imageUrl: `${origin}/og-thumbnail.jpg`,
    jsonLd: null,
    noscriptHtml: '',
  };

  if (cleanPath === '/' || cleanPath === '/vi' || cleanPath === '/chinh-sach' || cleanPath === '/policies') {
    return {
      ...defaultMeta,
      canonicalUrl: `${origin}${cleanPath === '/' ? '/' : cleanPath}`,
    };
  }

  if (cleanPath === '/th') {
    return {
      ...defaultMeta,
      title: 'VISTA24 ประเทศไทย — ข่าวท้องถิ่นและระดับประเทศ',
      description: 'กำลังเตรียมแหล่งข่าวท้องถิ่นที่ตรวจสอบแล้วสำหรับประเทศไทย ไม่นำข่าวจากเวียดนามมาแสดงปน',
      canonicalUrl: `${origin}/th`,
    };
  }

  if (cleanPath === '/id') {
    return {
      ...defaultMeta,
      title: 'VISTA24 Indonesia — Berita Nasional & Daerah',
      description: 'Sedang menyiapkan sumber berita lokal terverifikasi untuk Indonesia tanpa mencampur berita Vietnam.',
      canonicalUrl: `${origin}/id`,
    };
  }

  if (cleanPath === '/media-kit') {
    return {
      ...defaultMeta,
      title: 'Media Kit & Hợp tác Quảng cáo — VISTA24',
      description: 'Thông tin vị trí quảng cáo, gói tài trợ minh bạch, chính sách nội dung tài trợ và biểu mẫu hợp tác cùng nền tảng VISTA24.',
      canonicalUrl: `${origin}/media-kit`,
    };
  }

  if (cleanPath === '/advertiser') {
    return {
      ...defaultMeta,
      title: 'Cổng Nhà quảng cáo (Self-Service) — VISTA24',
      description: 'Đăng ký doanh nghiệp, gửi yêu cầu chiến dịch, theo dõi lịch phát sóng và báo cáo hiệu suất trực tiếp trên VISTA24.',
      canonicalUrl: `${origin}/advertiser`,
    };
  }

  if (cleanPath === '/original') {
    return {
      ...defaultMeta,
      title: 'VISTA Original — Phân tích & Nghiên cứu chuyên sâu | VISTA24',
      description: 'Các bài phân tích, giải thích chuyên sâu, báo cáo ngành và điểm tin do đội ngũ biên tập VISTA24 thẩm định và trích dẫn nguồn rõ ràng.',
      canonicalUrl: `${origin}/original`,
    };
  }

  if (cleanPath === '/intelligence') {
    return {
      ...defaultMeta,
      title: 'VISTA Intelligence — Tín hiệu Kinh doanh & Thị trường | VISTA24',
      description: 'Theo dõi tín hiệu kinh tế, tài chính, tiêu dùng, bất động sản và công nghệ Việt Nam tổng hợp từ các nguồn tin công khai đã xác thực.',
      canonicalUrl: `${origin}/intelligence`,
    };
  }

  if (cleanPath === '/developers') {
    return {
      ...defaultMeta,
      title: 'VISTA Membership & Data API v1 — Developer Portal | VISTA24',
      description: 'Danh mục gói thành viên VISTA Membership, quản lý API key băm SHA-256 và tài liệu kỹ thuật B2B Data API v1.',
      canonicalUrl: `${origin}/developers`,
    };
  }

  if (cleanPath.startsWith('/chuyen-muc/')) {
    const cat = cleanPath.slice('/chuyen-muc/'.length).split('/')[0];
    if (!VALID_SSR_CATEGORIES.has(cat)) {
      return {
        ...defaultMeta,
        httpStatus: 404,
        title: 'Không tìm thấy chuyên mục — VISTA24',
        canonicalUrl: `${origin}/`,
      };
    }
    return {
      ...defaultMeta,
      title: `Chuyên mục ${cat} — Tin mới nhất 24h | VISTA24`,
      description: `Cập nhật nhanh tin tức chuyên mục ${cat} từ các báo uy tín Việt Nam kèm tóm tắt AI và dịch song ngữ VI/EN.`,
      canonicalUrl: `${origin}/chuyen-muc/${encodeURIComponent(cat)}`,
    };
  }

  if (cleanPath.startsWith('/tin/')) {
    const rest = cleanPath.slice('/tin/'.length);
    const sep = rest.lastIndexOf('--');
    const articleId = sep >= 0 ? decodeURIComponent(rest.slice(sep + 2)) : decodeURIComponent(rest);
    try {
      const cached = getCachedFeedsNonBlocking();
      const found = (cached.articles || []).find((a) => a.id === articleId);
      if (found) {
        const canonical = `${origin}/tin/${toServerSeoSlug(found.titleVi)}--${encodeURIComponent(found.id)}`;
        const imageUrl = found.imageUrl && /^https?:\/\//i.test(found.imageUrl) ? found.imageUrl : defaultMeta.imageUrl;
        const summary = (found.summaryVi || found.titleVi).slice(0, 160);
        return {
          httpStatus: 200,
          title: `${found.titleVi.slice(0, 62)} — VISTA24`,
          description: summary,
          canonicalUrl: canonical,
          ogType: 'article',
          imageUrl,
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'NewsArticle',
            mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
            headline: found.titleVi.slice(0, 110),
            description: summary,
            image: [imageUrl],
            datePublished: found.publishedAt,
            dateModified: found.publishedAt,
            author: { '@type': 'Organization', name: found.sourceName || 'VISTA24' },
            publisher: {
              '@type': 'Organization',
              name: 'VISTA24',
              url: `${origin}/`,
              logo: { '@type': 'ImageObject', url: `${origin}/logo-512.png`, width: 512, height: 512 },
            },
          },
          noscriptHtml: `<article><h1>${escapeHtmlAttr(found.titleVi)}</h1><p>${escapeHtmlAttr(summary)}</p><p>Nguồn: <a href="${escapeHtmlAttr(found.sourceUrl || origin)}">${escapeHtmlAttr(found.sourceName || 'VISTA24')}</a></p></article>`,
        };
      }
    } catch {
      // Keep graceful 200 fallback if feed cache is cold
      return defaultMeta;
    }
    return {
      ...defaultMeta,
      httpStatus: 404,
      title: 'Không tìm thấy bài viết — VISTA24',
      canonicalUrl: `${origin}/`,
    };
  }

  if (cleanPath.startsWith('/bai-viet/')) {
    const slug = decodeURIComponent(cleanPath.slice('/bai-viet/'.length).split('/')[0] || '');
    const original = getOriginalContentByIdOrSlug(slug);
    if (!original || original.stage !== 'published') {
      return {
        ...defaultMeta,
        httpStatus: 404,
        title: 'Không tìm thấy bài phân tích — VISTA24',
        canonicalUrl: `${origin}/`,
      };
    }
    const canonical = `${origin}/bai-viet/${encodeURIComponent(original.slug)}`;
    const imageUrl = original.ogImageUrl || defaultMeta.imageUrl;
    return {
      httpStatus: 200,
      title: `${(original.seoTitle || original.titleVi).slice(0, 62)} — VISTA24`,
      description: (original.seoDescription || original.summaryVi || original.titleVi).slice(0, 160),
      canonicalUrl: canonical,
      ogType: 'article',
      imageUrl,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': original.originKind === 'original' ? 'Article' : 'NewsArticle',
            mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
            headline: original.titleVi.slice(0, 110),
            description: (original.summaryVi || original.titleVi).slice(0, 160),
            image: [imageUrl],
            datePublished: original.publishedAt || original.createdAt,
            dateModified: original.updatedAt,
            author: { '@type': 'Person', name: original.authorName },
            publisher: {
              '@type': 'Organization',
              name: 'VISTA24',
              url: `${origin}/`,
              logo: { '@type': 'ImageObject', url: `${origin}/logo-512.png`, width: 512, height: 512 },
            },
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${origin}/` },
              { '@type': 'ListItem', position: 2, name: original.category, item: `${origin}/chuyen-muc/${encodeURIComponent(original.category)}` },
              { '@type': 'ListItem', position: 3, name: original.titleVi.slice(0, 80), item: canonical },
            ],
          },
        ],
      },
      noscriptHtml: `<article><h1>${escapeHtmlAttr(original.titleVi)}</h1><p>${escapeHtmlAttr(original.summaryVi)}</p></article>`,
    };
  }

  return defaultMeta;
}


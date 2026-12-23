/**
 * VISTA24 V4.0 — Unified AI Gateway & Cost Control
 *
 * Centralizes all structured LLM requests behind one gateway with:
 *  - Provider fallback chain: Gemini (`gemini-3.5-flash-lite` / `gemini-helium` via `interactions.create`)
 *    -> Groq OpenAI-compatible -> OpenRouter OpenAI-compatible
 *  - Per-user & global atomic quota reservation (explicitly labeled `per-instance`!)
 *  - Response caching (via `vistaMemoryCache`) & in-flight request deduplication
 *  - Input/output byte caps, request timeouts, prompt-injection boundary wrapping
 *  - Honest missing-key reporting (never fabricates fake AI text when no provider is available)
 */

import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';
import { estimateTokens, wrapUntrustedContent } from './vistaCore.js';
import { vistaMemoryCache } from './vistaCache.js';
import { redactSecrets } from './vistaAuth.js';

export type AiTaskModelTier = 'fast' | 'standard' | 'reasoning';

export interface AiGatewayRequest {
  route: string;
  userId?: string | null;
  systemInstruction: string;
  untrustedLabel?: string;
  untrustedData: string;
  modelTier?: AiTaskModelTier;
  maxInputChars?: number;
  maxOutputChars?: number;
  cacheTtlMs?: number;
  timeoutMs?: number;
  temperature?: number;
}

export interface AiGatewayResult<T> {
  ok: boolean;
  data: T | null;
  engine: string;
  provider: 'gemini' | 'groq' | 'openrouter' | 'cache' | 'none';
  cached: boolean;
  deduplicated: boolean;
  latencyMs: number;
  estimatedInputTokens: number;
  estimatedOutputTokens: number;
  quotaScope: 'per-instance';
  errorCode?: 'NO_PROVIDER' | 'QUOTA_EXCEEDED' | 'PROVIDER_ERROR' | 'INVALID_JSON';
  errorMessage?: string;
}

export interface AiGatewayQuotaState {
  dayKey: string;
  quotaScope: 'per-instance';
  globalDailyCap: number;
  globalUsed: number;
  perUserDailyCap: number;
  activeTrackedUsers: number;
  cacheHits: number;
  dedupHits: number;
  providerSuccess: Record<string, number>;
  providerErrors: Record<string, number>;
  totalInputTokensEst: number;
  totalOutputTokensEst: number;
  providersConfigured: {
    gemini: boolean;
    groq: boolean;
    openrouter: boolean;
  };
  note: string;
}

const GEMINI_MODEL_MAP: Record<AiTaskModelTier, string> = {
  fast: 'gemini-3.5-flash-lite',
  standard: 'gemini-helium',
  reasoning: 'gemini-helium',
};

let _geminiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!_geminiClient) {
    _geminiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return _geminiClient;
}

const inFlightRequests = new Map<string, Promise<AiGatewayResult<unknown>>>();

function currentDayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

const gatewayState = {
  dayKey: currentDayKey(),
  globalUsed: 0,
  perUserUsed: new Map<string, number>(),
  cacheHits: 0,
  dedupHits: 0,
  providerSuccess: { gemini: 0, groq: 0, openrouter: 0 } as Record<string, number>,
  providerErrors: { gemini: 0, groq: 0, openrouter: 0 } as Record<string, number>,
  totalInputTokensEst: 0,
  totalOutputTokensEst: 0,
};

function rolloverIfNeeded(): void {
  const today = currentDayKey();
  if (gatewayState.dayKey !== today) {
    gatewayState.dayKey = today;
    gatewayState.globalUsed = 0;
    gatewayState.perUserUsed.clear();
    gatewayState.cacheHits = 0;
    gatewayState.dedupHits = 0;
  }
}

function getGlobalCap(): number {
  const val = Number(process.env.VISTA_AI_DAILY_QUOTA);
  return Number.isFinite(val) && val > 0 ? Math.floor(val) : 800;
}

function getPerUserCap(): number {
  const val = Number(process.env.VISTA_AI_USER_DAILY_QUOTA);
  return Number.isFinite(val) && val > 0 ? Math.floor(val) : 120;
}

export function reserveAiQuota(userId?: string | null): { allowed: boolean; reason?: string } {
  rolloverIfNeeded();
  const globalCap = getGlobalCap();
  if (gatewayState.globalUsed >= globalCap) {
    return { allowed: false, reason: 'Global per-instance daily quota reached' };
  }
  const safeUser = (userId || 'anon').slice(0, 80);
  const userCap = getPerUserCap();
  const usedByUser = gatewayState.perUserUsed.get(safeUser) || 0;
  if (usedByUser >= userCap) {
    return { allowed: false, reason: 'Per-user per-instance daily quota reached' };
  }
  gatewayState.globalUsed += 1;
  if (gatewayState.perUserUsed.size > 2000 && !gatewayState.perUserUsed.has(safeUser)) {
    const first = gatewayState.perUserUsed.keys().next().value;
    if (first) gatewayState.perUserUsed.delete(first);
  }
  gatewayState.perUserUsed.set(safeUser, usedByUser + 1);
  return { allowed: true };
}

export function parseGatewayJson<T>(raw: unknown): T | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withoutFence = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(withoutFence) as T;
  } catch {
    const start = withoutFence.indexOf('{');
    const end = withoutFence.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(withoutFence.slice(start, end + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export function getAiGatewayStatus(): AiGatewayQuotaState {
  rolloverIfNeeded();
  return {
    dayKey: gatewayState.dayKey,
    quotaScope: 'per-instance',
    globalDailyCap: getGlobalCap(),
    globalUsed: gatewayState.globalUsed,
    perUserDailyCap: getPerUserCap(),
    activeTrackedUsers: gatewayState.perUserUsed.size,
    cacheHits: gatewayState.cacheHits,
    dedupHits: gatewayState.dedupHits,
    providerSuccess: { ...gatewayState.providerSuccess },
    providerErrors: { ...gatewayState.providerErrors },
    totalInputTokensEst: gatewayState.totalInputTokensEst,
    totalOutputTokensEst: gatewayState.totalOutputTokensEst,
    providersConfigured: {
      gemini: Boolean(process.env.GEMINI_API_KEY),
      groq: Boolean(process.env.GROQ_API_KEY),
      openrouter: Boolean(process.env.OPENROUTER_API_KEY),
    },
    note: 'Counters are tracked per server instance (not globally distributed across serverless containers).',
  };
}

export function resetAiGatewayStateForTests(): void {
  gatewayState.dayKey = currentDayKey();
  gatewayState.globalUsed = 0;
  gatewayState.perUserUsed.clear();
  gatewayState.cacheHits = 0;
  gatewayState.dedupHits = 0;
  gatewayState.providerSuccess = { gemini: 0, groq: 0, openrouter: 0 };
  gatewayState.providerErrors = { gemini: 0, groq: 0, openrouter: 0 };
  gatewayState.totalInputTokensEst = 0;
  gatewayState.totalOutputTokensEst = 0;
  inFlightRequests.clear();
}

async function callOpenAiCompatibleProvider(
  url: string,
  apiKey: string,
  model: string,
  systemInstruction: string,
  userPrompt: string,
  temperature: number,
  timeoutMs: number,
): Promise<string | null> {
  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: `${systemInstruction} Return strict JSON only.` },
        { role: 'user', content: userPrompt },
      ],
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status}`);
  }
  const data = (await resp.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  return data?.choices?.[0]?.message?.content || null;
}

export async function runAiGatewayJson<T>(
  req: AiGatewayRequest,
): Promise<AiGatewayResult<T>> {
  const started = Date.now();
  const maxInputChars = Math.min(12000, Math.max(200, req.maxInputChars ?? 6000));
  const maxOutputChars = Math.min(16000, Math.max(200, req.maxOutputChars ?? 8000));
  const timeoutMs = Math.min(25000, Math.max(2500, req.timeoutMs ?? 12000));
  const cacheTtlMs = req.cacheTtlMs ?? 15 * 60 * 1000;
  const temperature = typeof req.temperature === 'number' ? req.temperature : 0.2;
  const safeInput = wrapUntrustedContent(
    req.untrustedLabel || 'CONTENT',
    req.untrustedData,
    maxInputChars,
  );
  const inputTokens = estimateTokens(`${req.systemInstruction}\n${safeInput}`);

  const cacheHash = crypto
    .createHash('sha256')
    .update(`${req.route}|${req.modelTier || 'fast'}|${req.systemInstruction.slice(0, 200)}|${safeInput}`)
    .digest('hex')
    .slice(0, 24);
  const cacheKey = `aigw:${req.route}:${cacheHash}`;

  const cached = vistaMemoryCache.get<{ data: T; engine: string }>(cacheKey);
  if (cached?.value?.data) {
    gatewayState.cacheHits += 1;
    return {
      ok: true,
      data: cached.value.data,
      engine: cached.value.engine,
      provider: 'cache',
      cached: true,
      deduplicated: false,
      latencyMs: Date.now() - started,
      estimatedInputTokens: 0,
      estimatedOutputTokens: 0,
      quotaScope: 'per-instance',
    };
  }

  const hasAnyProvider = Boolean(
    process.env.GEMINI_API_KEY || process.env.GROQ_API_KEY || process.env.OPENROUTER_API_KEY,
  );
  if (!hasAnyProvider) {
    return {
      ok: false,
      data: null,
      engine: 'none',
      provider: 'none',
      cached: false,
      deduplicated: false,
      latencyMs: Date.now() - started,
      estimatedInputTokens: inputTokens,
      estimatedOutputTokens: 0,
      quotaScope: 'per-instance',
      errorCode: 'NO_PROVIDER',
      errorMessage:
        'No server-side AI provider key is configured (GEMINI_API_KEY, GROQ_API_KEY, or OPENROUTER_API_KEY).',
    };
  }

  const existingPromise = inFlightRequests.get(cacheKey);
  if (existingPromise) {
    gatewayState.dedupHits += 1;
    const shared = (await existingPromise) as AiGatewayResult<T>;
    return { ...shared, deduplicated: true };
  }

  const quota = reserveAiQuota(req.userId);
  if (!quota.allowed) {
    return {
      ok: false,
      data: null,
      engine: 'none',
      provider: 'none',
      cached: false,
      deduplicated: false,
      latencyMs: Date.now() - started,
      estimatedInputTokens: inputTokens,
      estimatedOutputTokens: 0,
      quotaScope: 'per-instance',
      errorCode: 'QUOTA_EXCEEDED',
      errorMessage: quota.reason || 'Daily AI quota exceeded',
    };
  }

  const execute = (async (): Promise<AiGatewayResult<T>> => {
    let lastError = 'AI request failed';

    // Provider 1: Gemini Interactions API (`store: false`, zero-retention)
    if (process.env.GEMINI_API_KEY) {
      const model = GEMINI_MODEL_MAP[req.modelTier || 'fast'];
      try {
        let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
        const aiRes = await Promise.race([
          getGeminiClient().interactions.create({
            model,
            system_instruction: req.systemInstruction,
            input: safeInput,
            generation_config: {
              thinking_level: req.modelTier === 'reasoning' ? 'low' : 'minimal',
              temperature,
            },
            response_format: { type: 'text', mime_type: 'application/json' },
            store: false,
          }),
          new Promise<never>((_, reject) => {
            timeoutHandle = setTimeout(() => reject(new Error('Gemini request timeout')), timeoutMs);
            if (typeof timeoutHandle.unref === 'function') timeoutHandle.unref();
          }),
        ]).finally(() => {
          if (timeoutHandle) clearTimeout(timeoutHandle);
        });
        const rawOut = String(aiRes?.output_text || '').slice(0, maxOutputChars);
        const parsed = parseGatewayJson<T>(rawOut);
        if (parsed) {
          const outTokens = estimateTokens(rawOut);
          gatewayState.providerSuccess.gemini += 1;
          gatewayState.totalInputTokensEst += inputTokens;
          gatewayState.totalOutputTokensEst += outTokens;
          vistaMemoryCache.set(cacheKey, { data: parsed, engine: model }, cacheTtlMs);
          return {
            ok: true,
            data: parsed,
            engine: model,
            provider: 'gemini',
            cached: false,
            deduplicated: false,
            latencyMs: Date.now() - started,
            estimatedInputTokens: inputTokens,
            estimatedOutputTokens: outTokens,
            quotaScope: 'per-instance',
          };
        }
        lastError = 'Gemini returned invalid JSON';
        gatewayState.providerErrors.gemini += 1;
      } catch (err) {
        lastError = redactSecrets(err);
        gatewayState.providerErrors.gemini += 1;
      }
    }

    // Provider 2: Groq Free-tier fallback
    if (process.env.GROQ_API_KEY) {
      const model = req.modelTier === 'fast' ? 'llama-3.1-8b-instant' : 'llama-3.3-70b-versatile';
      try {
        const rawOut = await callOpenAiCompatibleProvider(
          'https://api.groq.com/openai/v1/chat/completions',
          process.env.GROQ_API_KEY,
          model,
          req.systemInstruction,
          safeInput,
          temperature,
          timeoutMs,
        );
        const capped = String(rawOut || '').slice(0, maxOutputChars);
        const parsed = parseGatewayJson<T>(capped);
        if (parsed) {
          const outTokens = estimateTokens(capped);
          gatewayState.providerSuccess.groq += 1;
          gatewayState.totalInputTokensEst += inputTokens;
          gatewayState.totalOutputTokensEst += outTokens;
          vistaMemoryCache.set(cacheKey, { data: parsed, engine: `groq:${model}` }, cacheTtlMs);
          return {
            ok: true,
            data: parsed,
            engine: `groq:${model}`,
            provider: 'groq',
            cached: false,
            deduplicated: false,
            latencyMs: Date.now() - started,
            estimatedInputTokens: inputTokens,
            estimatedOutputTokens: outTokens,
            quotaScope: 'per-instance',
          };
        }
        lastError = 'Groq returned invalid JSON';
        gatewayState.providerErrors.groq += 1;
      } catch (err) {
        lastError = redactSecrets(err);
        gatewayState.providerErrors.groq += 1;
      }
    }

    // Provider 3: OpenRouter Free-tier fallback
    if (process.env.OPENROUTER_API_KEY) {
      const model = 'meta-llama/llama-3.3-70b-instruct:free';
      try {
        const rawOut = await callOpenAiCompatibleProvider(
          'https://openrouter.ai/api/v1/chat/completions',
          process.env.OPENROUTER_API_KEY,
          model,
          req.systemInstruction,
          safeInput,
          temperature,
          timeoutMs,
        );
        const capped = String(rawOut || '').slice(0, maxOutputChars);
        const parsed = parseGatewayJson<T>(capped);
        if (parsed) {
          const outTokens = estimateTokens(capped);
          gatewayState.providerSuccess.openrouter += 1;
          gatewayState.totalInputTokensEst += inputTokens;
          gatewayState.totalOutputTokensEst += outTokens;
          vistaMemoryCache.set(
            cacheKey,
            { data: parsed, engine: `openrouter:${model}` },
            cacheTtlMs,
          );
          return {
            ok: true,
            data: parsed,
            engine: `openrouter:${model}`,
            provider: 'openrouter',
            cached: false,
            deduplicated: false,
            latencyMs: Date.now() - started,
            estimatedInputTokens: inputTokens,
            estimatedOutputTokens: outTokens,
            quotaScope: 'per-instance',
          };
        }
        lastError = 'OpenRouter returned invalid JSON';
        gatewayState.providerErrors.openrouter += 1;
      } catch (err) {
        lastError = redactSecrets(err);
        gatewayState.providerErrors.openrouter += 1;
      }
    }

    return {
      ok: false,
      data: null,
      engine: 'none',
      provider: 'none',
      cached: false,
      deduplicated: false,
      latencyMs: Date.now() - started,
      estimatedInputTokens: inputTokens,
      estimatedOutputTokens: 0,
      quotaScope: 'per-instance',
      errorCode: 'PROVIDER_ERROR',
      errorMessage: lastError,
    };
  })();

  inFlightRequests.set(cacheKey, execute as Promise<AiGatewayResult<unknown>>);
  try {
    return await execute;
  } finally {
    inFlightRequests.delete(cacheKey);
  }
}

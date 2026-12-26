/* -------------------------------------------------------------------------- */
/* VISTA24 V6.0-rc.3 — Isolated Internal Demo / Sandbox Fixture Guard         */
/*                                                                            */
/* Guarantees:                                                                */
/*  - Demo/sandbox fixtures are STRICTLY disabled in production               */
/*    (NODE_ENV === 'production' always returns enabled: false).              */
/*  - Opt-in only via VISTA_DEMO_MODE=true for local QA & internal demos.     */
/*  - Every fixture carries explicit `synthetic: true` and `label: '[DEMO]'`  */
/*    so synthetic records can never be confused with live production data.   */
/* -------------------------------------------------------------------------- */

export interface DemoModeStatus {
  enabled: boolean;
  blockedInProduction: boolean;
  envFlagSet: boolean;
  mode: 'production_live_only' | 'isolated_internal_demo' | 'live_disabled_demo';
  adapters: Array<'ai' | 'email' | 'payments' | 'ads' | 'social' | 'market_data'>;
}

export function getDemoModeStatus(env = process.env): DemoModeStatus {
  const isProd = String(env.NODE_ENV || '').trim().toLowerCase() === 'production';
  const envFlagSet = String(env.VISTA_DEMO_MODE || '').trim().toLowerCase() === 'true';
  const enabled = !isProd && envFlagSet;

  return {
    enabled,
    blockedInProduction: isProd,
    envFlagSet,
    mode: isProd
      ? 'production_live_only'
      : enabled
        ? 'isolated_internal_demo'
        : 'live_disabled_demo',
    adapters: ['ai', 'email', 'payments', 'ads', 'social', 'market_data'],
  };
}

export function assertDemoFixtureAllowed(env = process.env): { allowed: boolean; reason?: string } {
  const status = getDemoModeStatus(env);
  if (status.blockedInProduction) {
    return {
      allowed: false,
      reason: 'Synthetic demo fixtures are strictly blocked in production environments.',
    };
  }
  if (!status.enabled) {
    return {
      allowed: false,
      reason: 'Set VISTA_DEMO_MODE=true in a non-production environment to enable synthetic sandbox fixtures.',
    };
  }
  return { allowed: true };
}

export function getDemoRobotsHeader(env = process.env): string | null {
  return getDemoModeStatus(env).enabled ? 'noindex, nofollow' : null;
}

let lastDemoResetAt: string | null = null;
let demoResetCount = 0;

export function getDemoResetMeta() {
  return { lastDemoResetAt, demoResetCount };
}

export function resetDemoSandboxState(env = process.env): {
  ok: boolean;
  status: number;
  error?: string;
  lastDemoResetAt?: string;
  demoResetCount?: number;
  syntheticOnly?: true;
} {
  const guard = assertDemoFixtureAllowed(env);
  if (!guard.allowed) {
    return { ok: false, status: 403, error: guard.reason };
  }
  lastDemoResetAt = new Date().toISOString();
  demoResetCount += 1;
  return {
    ok: true,
    status: 200,
    lastDemoResetAt,
    demoResetCount,
    syntheticOnly: true,
  };
}

export function getSyntheticSandboxFixtures(env = process.env) {
  const guard = assertDemoFixtureAllowed(env);
  if (!guard.allowed) {
    return { synthetic: false as const, enabled: false as const, reason: guard.reason, fixtures: null };
  }
  return {
    synthetic: true as const,
    enabled: true as const,
    robotsDirective: 'noindex, nofollow' as const,
    resetMeta: getDemoResetMeta(),
    fixtures: {
      ai: { label: '[DEMO] AI Summary Sandbox', provider: 'sandbox-deterministic', billingIncurred: false },
      email: { label: '[DEMO] Email Outbox Sink', deliveredExternally: false, mode: 'sink_only' },
      payments: { label: '[DEMO] PayOS Sandbox Fixture', orderCode: '999000111', amountVnd: 100000, currency: 'VND', realFunds: false },
      ads: { label: '[DEMO] Ad Creative Preview', slotId: null, billableImpression: false },
      social: { label: '[DEMO] Social Broadcast Dry-Run', publishedExternally: false },
      market_data: { label: '[DEMO] Synthetic Reference Feed', livePriceFeed: false },
    },
  };
}

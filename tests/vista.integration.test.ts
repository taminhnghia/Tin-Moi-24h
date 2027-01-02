import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {
  createApiApp,
  getCachedFeedsNonBlocking,
  hydrateLastGoodRssFromDurableStore,
  inferCategoryHeuristic,
  parseRssPublishedAt,
  resetRssCacheForTests,
} from '../server/apiApp.js';
import {
  isPrivateOrReservedIp,
  isOriginAllowed,
  redactSecrets,
  setCustomTokenVerifierForTests,
  setRevocationCheckerForTests,
  type VerifiedVistaUser,
} from '../server/vistaAuth.js';
import { setRedisFetchForTests } from '../server/vistaPersistence.js';
import {
  CircuitBreakerRegistry,
  MemoryLruCacheStore,
  runWithConcurrencyLimit,
  withExponentialBackoff,
} from '../server/vistaCache.js';
import {
  reserveAiQuota,
  resetAiGatewayStateForTests,
  runAiGatewayJson,
} from '../server/vistaAiGateway.js';
import {
  buildEventGraph,
  buildPulseSnapshot,
  extractEntitiesFromText,
  inferIndustriesFromText,
} from '../server/vistaInfoEngine.js';
import { buildCsvDocument } from '../src/lib/vistaEntities.js';
import { resetRateLimitsForTests } from '../server/vistaCore.js';
import { readFileSync } from 'node:fs';

let server: http.Server;
let baseUrl = '';

const mockAdminUser: VerifiedVistaUser = {
  uid: 'admin-test-1',
  email: 'keita2610.vn@gmail.com',
  emailVerified: true,
  name: 'Test Admin',
  role: 'administrator',
  workspaceId: null,
  workspaceRole: null,
  authTime: Math.floor(Date.now() / 1000),
  issuedAt: Math.floor(Date.now() / 1000),
  expiresAt: Math.floor(Date.now() / 1000) + 3600,
  source: 'test_verifier',
};

const mockRegularUser: VerifiedVistaUser = {
  ...mockAdminUser,
  uid: 'reader-test-2',
  email: 'reader@example.com',
  role: 'user',
};

const mockOtherUser: VerifiedVistaUser = {
  ...mockAdminUser,
  uid: 'advertiser-test-3',
  email: 'other-brand@example.com',
  role: 'advertiser',
};

before(async () => {
  const app = createApiApp({ isServerless: false });
  server = http.createServer((req, res) => {
    res.setHeader('Connection', 'close');
    app(req, res);
  });
  server.keepAliveTimeout = 0;
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  if (addr && typeof addr !== 'string') {
    baseUrl = `http://127.0.0.1:${addr.port}`;
  }
});

after(async () => {
  setCustomTokenVerifierForTests(null);
  if (typeof server.closeIdleConnections === 'function') server.closeIdleConnections();
  if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  server.unref();
});

beforeEach(() => {
  resetRateLimitsForTests();
  resetAiGatewayStateForTests();
  setCustomTokenVerifierForTests(async (token) => {
    if (token === 'valid-admin') return mockAdminUser;
    if (token === 'valid-user') return mockRegularUser;
    if (token === 'valid-user-2') return mockOtherUser;
    if (token === 'valid-editor-th') {
      return {
        ...mockAdminUser,
        uid: 'editor-th-1',
        email: 'editor-th@vista24.asia',
        name: 'TH Editor',
        role: 'editor',
        countryScope: 'TH',
      };
    }
    return null;
  });
});

describe('VISTA24 V4 Server Security & RBAC Integration', () => {
  it('public reading endpoints work without authentication token', async () => {
    const h = await fetch(`${baseUrl}/api/health`);
    assert.equal(h.status, 200);
    const hj = (await h.json()) as { version: string; brand: string; services: { auth: { serverAuthStrictMode: boolean } } };
    assert.equal(hj.brand, 'VISTA24');
    assert.equal(hj.version, '6.0.0-rc.5');
    assert.equal(hj.services.auth.serverAuthStrictMode, true);
    assert.equal(h.headers.get('permissions-policy'), 'camera=(), microphone=(), geolocation=(self)');
    assert.equal(h.headers.get('x-permitted-cross-domain-policies'), 'none');

    const st = await fetch(`${baseUrl}/api/vista/status`);
    assert.equal(st.status, 200);
    const stJson = (await st.json()) as {
      version: string;
      integrations: Record<string, string>;
    };
    assert.equal(stJson.version, '6.0.0-rc.5');
    assert.equal(stJson.integrations.billing, 'DISABLED');
    assert.equal(stJson.integrations.autoPublish, 'DISABLED');
    assert.equal(stJson.integrations.backgroundPush, 'DISABLED');
    assert.equal(stJson.integrations.firestorePersistentCache, 'NOT_CONFIGURED');

    const src = await fetch(`${baseUrl}/api/vista/sources`);
    assert.equal(src.status, 200);
  });

  it('protected endpoints fail with 401 when Bearer token is missing', async () => {
    const routes: { path: string; method: string; body?: unknown }[] = [
      { path: '/api/cms/auto-editorial', method: 'POST', body: { category: 'thoi-su' } },
      { path: '/api/cms/seo-titles', method: 'POST', body: { titleVi: 'Test' } },
      { path: '/api/editorial-pins/art-1', method: 'POST', body: { text: 'Pin note' } },
      { path: '/api/news/sync-sources', method: 'POST', body: {} },
      { path: '/api/vista/audit-logs', method: 'GET' },
      { path: '/api/account/delete-request', method: 'POST', body: { confirm: 'DELETE' } },
    ];
    for (const r of routes) {
      const resp = await fetch(`${baseUrl}${r.path}`, {
        method: r.method,
        headers: r.body ? { 'Content-Type': 'application/json' } : undefined,
        body: r.body ? JSON.stringify(r.body) : undefined,
      });
      assert.equal(resp.status, 401, `${r.method} ${r.path} should return 401`);
    }
  });

  it('protected admin/editor endpoints return 403 for regular user role', async () => {
    const headers = { Authorization: 'Bearer valid-user', 'Content-Type': 'application/json' };
    const r1 = await fetch(`${baseUrl}/api/vista/audit-logs`, { headers });
    assert.equal(r1.status, 403);

    const r2 = await fetch(`${baseUrl}/api/editorial-pins/art-1`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ text: 'Unauthorized pin' }),
    });
    assert.equal(r2.status, 403);
  });

  it('authorized administrator can access audit logs and manage editorial pins', async () => {
    const headers = { Authorization: 'Bearer valid-admin', 'Content-Type': 'application/json' };
    const pinResp = await fetch(`${baseUrl}/api/editorial-pins/art-test`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ text: 'Verified update note' }),
    });
    assert.equal(pinResp.status, 200);
    const pinBody = (await pinResp.json()) as { pins: { id: string }[] };
    assert.equal(pinBody.pins.length, 1);

    const auditResp = await fetch(`${baseUrl}/api/vista/audit-logs`, { headers });
    assert.equal(auditResp.status, 200);
    const auditBody = (await auditResp.json()) as { entries: unknown[] };
    assert.ok(auditBody.entries.length > 0);
  });

  it('CORS rejects untrusted origin and allows vista24.asia', async () => {
    assert.equal(isOriginAllowed('https://vista24.asia'), true);
    assert.equal(isOriginAllowed('https://evil.example.com'), false);

    const blocked = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'https://evil.example.com' },
    });
    assert.equal(blocked.status, 403);
  });

  it('corrections intake validates input and records valid requests', async () => {
    const bad = await fetch(`${baseUrl}/api/vista/corrections`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ summary: 'short' }),
    });
    assert.equal(bad.status, 400);

    const ok = await fetch(`${baseUrl}/api/vista/corrections`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'correction',
        sourceUrl: 'https://vnexpress.net/sample-123.html',
        summary: 'Timestamp discrepancy noted between excerpt and original article.',
      }),
    });
    assert.equal(ok.status, 201);
  });
});

describe('VISTA24 V4 SSRF, Redaction, Cache, Circuit Breaker & AI Gateway', () => {
  it('blocks private, loopback, metadata, and reserved IPs while allowing public IPs', () => {
    assert.equal(isPrivateOrReservedIp('127.0.0.1'), true);
    assert.equal(isPrivateOrReservedIp('10.0.0.5'), true);
    assert.equal(isPrivateOrReservedIp('169.254.169.254'), true);
    assert.equal(isPrivateOrReservedIp('192.168.1.10'), true);
    assert.equal(isPrivateOrReservedIp('172.16.0.1'), true);
    assert.equal(isPrivateOrReservedIp('::1'), true);
    assert.equal(isPrivateOrReservedIp('fd00::1'), true);
    assert.equal(isPrivateOrReservedIp('8.8.8.8'), false);
    assert.equal(isPrivateOrReservedIp('1.1.1.1'), false);
  });

  it('redacts sensitive tokens and API keys from error strings', () => {
    const leaked = 'Failed with key AIzaSyFAKEKEY12345678901234567890 and Bearer eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiIxIn0.sig123456';
    const clean = redactSecrets(leaked);
    assert.equal(clean.includes('AIzaSyFAKEKEY'), false);
    assert.equal(clean.includes('eyJhbGciOi'), false);
    assert.ok(clean.includes('[REDACTED]'));
  });

  it('MemoryLruCacheStore enforces TTL and entry eviction bounds', () => {
    const cache = new MemoryLruCacheStore(2, 1024 * 1024);
    cache.set('k1', { a: 1 }, 60_000);
    cache.set('k2', { a: 2 }, 60_000);
    cache.set('k3', { a: 3 }, 60_000);
    assert.equal(cache.get('k1'), null);
    assert.deepEqual(cache.get<{ a: number }>('k3')?.value, { a: 3 });
  });

  it('CircuitBreakerRegistry transitions closed -> open -> half-open -> closed', () => {
    const cb = new CircuitBreakerRegistry(2, 1000, 10);
    assert.equal(cb.canRequest('feed-a', 0), true);
    cb.recordFailure('feed-a', 'timeout', 10);
    assert.equal(cb.canRequest('feed-a', 20), true);
    cb.recordFailure('feed-a', 'timeout', 30);
    assert.equal(cb.canRequest('feed-a', 100), false);
    // After cooldown expires -> half-open allows probe
    assert.equal(cb.canRequest('feed-a', 1100), true);
    cb.recordSuccess('feed-a', 1150);
    assert.equal(cb.getSnapshots(1150)[0].state, 'closed');
  });

  it('withExponentialBackoff retries transient failure and succeeds', async () => {
    let calls = 0;
    const out = await withExponentialBackoff(
      async () => {
        calls += 1;
        if (calls < 2) throw new Error('transient');
        return 'ok';
      },
      { maxRetries: 2, baseDelayMs: 10, maxDelayMs: 30 },
    );
    assert.equal(out, 'ok');
    assert.equal(calls, 2);
  });

  it('AI Gateway enforces per-user quota and reports NO_PROVIDER honestly when unconfigured', async () => {
    const origG = process.env.GEMINI_API_KEY;
    const origQ = process.env.GROQ_API_KEY;
    const origO = process.env.OPENROUTER_API_KEY;
    const origCap = process.env.VISTA_AI_USER_DAILY_QUOTA;
    try {
      delete process.env.GEMINI_API_KEY;
      delete process.env.GROQ_API_KEY;
      delete process.env.OPENROUTER_API_KEY;
      process.env.VISTA_AI_USER_DAILY_QUOTA = '2';

      const noProv = await runAiGatewayJson({
        route: '/test',
        userId: 'u1',
        systemInstruction: 'Return JSON',
        untrustedData: 'hello',
      });
      assert.equal(noProv.ok, false);
      assert.equal(noProv.errorCode, 'NO_PROVIDER');
      assert.equal(noProv.quotaScope, 'per-instance');

      assert.equal(reserveAiQuota('u2').allowed, true);
      assert.equal(reserveAiQuota('u2').allowed, true);
      assert.equal(reserveAiQuota('u2').allowed, false);
    } finally {
      if (origG !== undefined) process.env.GEMINI_API_KEY = origG;
      if (origQ !== undefined) process.env.GROQ_API_KEY = origQ;
      if (origO !== undefined) process.env.OPENROUTER_API_KEY = origO;
      if (origCap !== undefined) process.env.VISTA_AI_USER_DAILY_QUOTA = origCap;
      else delete process.env.VISTA_AI_USER_DAILY_QUOTA;
    }
  });
});

describe('VISTA24 V4 Information Engine & Safe CSV Export', () => {
  it('clusters multi-source stories and attaches citations to every graph edge', () => {
    const entities = extractEntitiesFromText('Ngân hàng Nhà nước giữ ổn định tỷ giá tại Hà Nội và TP.HCM');
    assert.ok(entities.organizations.includes('Ngân hàng Nhà nước'));
    assert.ok(entities.locations.includes('Hà Nội'));
    assert.ok(entities.locations.includes('TP.HCM'));

    const graph = buildEventGraph([
      {
        id: '1',
        titleVi: 'Ngân hàng Nhà nước điều hành tỷ giá USD tại Hà Nội',
        summaryVi: 'Ổn định thị trường ngoại hối.',
        category: 'kinh-doanh',
        sourceName: 'VnExpress',
        sourceUrl: 'https://vnexpress.net/ty-gia-1.html?utm_source=fb',
        publishedAt: new Date().toISOString(),
      },
      {
        id: '2',
        titleVi: 'Ngân hàng Nhà nước giữ ổn định tỷ giá USD',
        summaryVi: 'Theo dõi diễn biến Fed.',
        category: 'kinh-doanh',
        sourceName: 'CafeF',
        sourceUrl: 'https://cafef.vn/ty-gia-2.chn',
        publishedAt: new Date().toISOString(),
      },
    ]);
    assert.equal(graph.events.length, 1);
    assert.equal(graph.events[0].sourceCount, 2);
    assert.ok(graph.events[0].edges.every((e) => e.evidence.length >= 1));
    assert.equal(graph.events[0].citations[0].sourceUrl.includes('utm_source'), false);
  });

  it('neutralizes spreadsheet formula injection in CSV exports', () => {
    const csv = buildCsvDocument(['Note'], [['=SUM(1,2)'], ['+cmd']]);
    assert.ok(csv.includes('"\'=SUM(1,2)"'));
    assert.ok(csv.includes('"\'+cmd"'));
  });
});

describe('VISTA24 V4.5 Concurrency, Pulse & Impact API', () => {
  it('runWithConcurrencyLimit strictly bounds active in-flight workers', async () => {
    let active = 0;
    let peak = 0;
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    const results = await runWithConcurrencyLimit(items, 3, async (n) => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((r) => setTimeout(r, 12));
      active -= 1;
      return n * 2;
    });
    assert.ok(peak <= 3, `Expected peak <= 3, got ${peak}`);
    assert.equal(results.length, 8);
    assert.equal(results[0].status, 'fulfilled');
  });

  it('withExponentialBackoff supports explicit jitter option', async () => {
    let attempts = 0;
    const value = await withExponentialBackoff(
      async () => {
        attempts += 1;
        if (attempts < 2) throw new Error('flaky');
        return 42;
      },
      { maxRetries: 2, baseDelayMs: 5, maxDelayMs: 20, jitter: true },
    );
    assert.equal(value, 42);
    assert.equal(attempts, 2);
  });

  it('buildPulseSnapshot returns transparent methodology & inferIndustriesFromText classifies domains', () => {
    const industries = inferIndustriesFromText('Xuất khẩu cà phê Việt Nam và nông sản tăng mạnh');
    assert.ok(industries.includes('Nông sản & Cà phê'));

    const pulse = buildPulseSnapshot(
      [
        {
          id: 'p1',
          titleVi: 'Ngân hàng Nhà nước giữ ổn định lãi suất và tỷ giá USD',
          summaryVi: 'Hỗ trợ doanh nghiệp sản xuất xuất khẩu.',
          category: 'kinh-doanh',
          sourceName: 'VnExpress',
          sourceUrl: 'https://vnexpress.net/p1.html',
          publishedAt: new Date().toISOString(),
        },
        {
          id: 'p2',
          titleVi: 'Ngân hàng Nhà nước điều hành lãi suất cho vay',
          summaryVi: 'Cơ quan điều hành theo dõi lạm phát.',
          category: 'kinh-doanh',
          sourceName: 'Tuổi Trẻ',
          sourceUrl: 'https://tuoitre.vn/p2.htm',
          publishedAt: new Date().toISOString(),
        },
      ],
      6,
    );
    assert.ok(pulse.methodologyNote.toLowerCase().includes('coverage'));
    assert.ok(pulse.topics.length >= 1);
    assert.ok(pulse.topics[0].momentumScore > 0);
  });

  it('POST /api/vista/impact validates title and reports NO_PROVIDER honestly without API keys', async () => {
    const origG = process.env.GEMINI_API_KEY;
    const origQ = process.env.GROQ_API_KEY;
    const origO = process.env.OPENROUTER_API_KEY;
    try {
      delete process.env.GEMINI_API_KEY;
      delete process.env.GROQ_API_KEY;
      delete process.env.OPENROUTER_API_KEY;

      const bad = await fetch(`${baseUrl}/api/vista/impact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ titleVi: 'Hi' }),
      });
      assert.equal(bad.status, 400);

      const res = await fetch(`${baseUrl}/api/vista/impact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titleVi: 'Ngân hàng Nhà nước điều hành tỷ giá ổn định trong quý mới',
          summaryVi: 'Hỗ trợ hoạt động xuất nhập khẩu.',
          sourceName: 'VnExpress',
          sourceUrl: 'https://vnexpress.net/sample-impact.html',
          lang: 'vi',
        }),
      });
      assert.equal(res.status, 503);
      const body = (await res.json()) as { errorCode: string };
      assert.equal(body.errorCode, 'NO_PROVIDER');
    } finally {
      if (origG !== undefined) process.env.GEMINI_API_KEY = origG;
      if (origQ !== undefined) process.env.GROQ_API_KEY = origQ;
      if (origO !== undefined) process.env.OPENROUTER_API_KEY = origO;
    }
  });
});

describe('VISTA24 Monetization & Google AdSense V1.0', () => {
  it('GET /ads.txt returns HTTP 200 text/plain with authorized publisher ID', async () => {
    const res = await fetch(`${baseUrl}/ads.txt`);
    assert.equal(res.status, 200);
    assert.ok((res.headers.get('content-type') || '').toLowerCase().includes('text/plain'));
    const body = await res.text();
    assert.ok(body.includes('google.com, pub-3643806559525282, DIRECT, f08c47fec0942fa0'));
  });

  it('admin monetization endpoints enforce 401/403 RBAC', async () => {
    const noAuth = await fetch(`${baseUrl}/api/monetization/admin`);
    assert.equal(noAuth.status, 401);

    const userAuth = await fetch(`${baseUrl}/api/monetization/admin`, {
      headers: { Authorization: 'Bearer valid-user' },
    });
    assert.equal(userAuth.status, 403);

    const adminAuth = await fetch(`${baseUrl}/api/monetization/admin`, {
      headers: { Authorization: 'Bearer valid-admin' },
    });
    assert.equal(adminAuth.status, 200);
    const json = (await adminAuth.json()) as {
      revenue: { adsenseManagementApi: { status: string; metrics: null } };
      diagnostics: { publisherIdValid: boolean; allowInPreview: boolean };
    };
    assert.equal(json.revenue.adsenseManagementApi.status, 'not_connected');
    assert.equal(json.revenue.adsenseManagementApi.metrics, null);
    assert.equal(json.diagnostics.publisherIdValid, true);
    assert.equal(json.diagnostics.allowInPreview, false);
  });

  it('rejects invalid Publisher ID and tracks real direct ad campaign impressions/clicks', async () => {
    const headers = { Authorization: 'Bearer valid-admin', 'Content-Type': 'application/json' };
    const badPub = await fetch(`${baseUrl}/api/monetization/settings`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ publisherId: 'ca-pub-invalid' }),
    });
    assert.equal(badPub.status, 400);

    const campRes = await fetch(`${baseUrl}/api/monetization/campaigns`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        title: 'Direct Sponsor Smoke Test',
        type: 'banner',
        status: 'active',
        placementId: 'homepage_top',
        targetUrl: 'https://example.com',
        budgetVnd: 1000000,
      }),
    });
    assert.equal(campRes.status, 201);
    const campJson = (await campRes.json()) as { campaign: { id: string } };
    const cid = campJson.campaign.id;

    const browserUa =
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

    const botImp = await fetch(`${baseUrl}/api/monetization/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'curl/8.0.0' },
      body: JSON.stringify({ campaignId: cid, event: 'impression', viewable: true }),
    });
    const botJson = (await botImp.json()) as { ok: boolean; status: string };
    assert.equal(botJson.ok, false);
    assert.equal(botJson.status, 'filtered_bot');

    const impRes = await fetch(`${baseUrl}/api/monetization/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': browserUa },
      body: JSON.stringify({ campaignId: cid, event: 'impression', viewable: true }),
    });
    assert.equal(impRes.status, 200);
    const impJson = (await impRes.json()) as { ok: boolean; status: string };
    assert.equal(impJson.ok, true);

    // Duplicate impression from same client within dedup window must not double-count
    const dupImp = await fetch(`${baseUrl}/api/monetization/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': browserUa },
      body: JSON.stringify({ campaignId: cid, event: 'impression', viewable: true }),
    });
    const dupJson = (await dupImp.json()) as { ok: boolean; status: string };
    assert.equal(dupJson.status, 'deduplicated');

    const clkRes = await fetch(`${baseUrl}/api/monetization/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': browserUa },
      body: JSON.stringify({ campaignId: cid, event: 'click' }),
    });
    assert.equal(clkRes.status, 200);

    const revRes = await fetch(`${baseUrl}/api/monetization/revenue`, { headers });
    const revJson = (await revRes.json()) as {
      directAdvertising: { totalImpressions: number; totalClicks: number; ctrPercent: number };
    };
    assert.equal(revJson.directAdvertising.totalImpressions, 1);
    assert.equal(revJson.directAdvertising.totalClicks, 1);
    assert.equal(revJson.directAdvertising.ctrPercent, 100);

    // Clean up smoke campaign
    await fetch(`${baseUrl}/api/monetization/campaigns/${cid}`, { method: 'DELETE', headers });
  });

  it('enforces RBAC and returns honest not_connected on GET /api/monetization/adsense/report without OAuth token', async () => {
    const noAuth = await fetch(`${baseUrl}/api/monetization/adsense/report`);
    assert.equal(noAuth.status, 401);

    const userAuth = await fetch(`${baseUrl}/api/monetization/adsense/report`, {
      headers: { Authorization: 'Bearer valid-user' },
    });
    assert.equal(userAuth.status, 403);

    const adminNoToken = await fetch(`${baseUrl}/api/monetization/adsense/report?dateRange=LAST_7_DAYS`, {
      headers: { Authorization: 'Bearer valid-admin' },
    });
    assert.equal(adminNoToken.status, 401);
    const json = (await adminNoToken.json()) as { status: string; metrics: null };
    assert.equal(json.status, 'not_connected');
    assert.equal(json.metrics, null);
  });

  it('supports contracts ledger RBAC and separates contracted/invoiced/collected revenue', async () => {
    const headers = { Authorization: 'Bearer valid-admin', 'Content-Type': 'application/json' };
    const noAuth = await fetch(`${baseUrl}/api/monetization/contracts`);
    assert.equal(noAuth.status, 401);

    const createdResp = await fetch(`${baseUrl}/api/monetization/contracts`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        contractNumber: 'HD-2026-TEST',
        title: 'Homepage Sponsor Q4',
        advertiserName: 'Acme VN',
        status: 'signed',
        invoiceStatus: 'partially_paid',
        contractedAmountVnd: 10000000,
        invoicedAmountVnd: 6000000,
        collectedAmountVnd: 3000000,
      }),
    });
    assert.equal(createdResp.status, 201);
    const { contract } = (await createdResp.json()) as { contract: { id: string } };

    const revResp = await fetch(`${baseUrl}/api/monetization/revenue`, { headers });
    const revJson = (await revResp.json()) as {
      directAdvertising: {
        contractedRevenueVnd: number;
        invoicedRevenueVnd: number;
        collectedRevenueVnd: number;
      };
    };
    assert.equal(revJson.directAdvertising.contractedRevenueVnd, 10000000);
    assert.equal(revJson.directAdvertising.invoicedRevenueVnd, 6000000);
    assert.equal(revJson.directAdvertising.collectedRevenueVnd, 3000000);

    await fetch(`${baseUrl}/api/monetization/contracts/${contract.id}`, { method: 'DELETE', headers });
  });
});

describe('VISTA24 V4.6 Analytics, Newsletter & SSR SEO', () => {
  it('gates new newsletter signups when delivery is OFF and enforces consent + admin RBAC when enabled', async () => {
    const prev = process.env.NEWSLETTER_SENDER_VERIFIED;
    try {
      delete process.env.NEWSLETTER_SENDER_VERIFIED;
      const disabledRes = await fetch(`${baseUrl}/api/vista/newsletter`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'reader@example.com', consentGiven: true, lang: 'vi' }),
      });
      assert.equal(disabledRes.status, 503);
      const disabledJson = (await disabledRes.json()) as { disabled?: boolean };
      assert.equal(disabledJson.disabled, true);

      const editionsRes = await fetch(`${baseUrl}/api/vista/newsletter/editions`);
      assert.equal(editionsRes.status, 200);
      assert.equal(((await editionsRes.json()) as { signupsEnabled?: boolean }).signupsEnabled, false);

      process.env.NEWSLETTER_SENDER_VERIFIED = 'true';
      const badConsent = await fetch(`${baseUrl}/api/vista/newsletter`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'reader@example.com', consentGiven: false, lang: 'vi' }),
      });
      assert.equal(badConsent.status, 400);

      const okSub = await fetch(`${baseUrl}/api/vista/newsletter`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'reader@example.com', consentGiven: true, lang: 'vi' }),
      });
      assert.equal(okSub.status, 201);
    } finally {
      if (prev === undefined) delete process.env.NEWSLETTER_SENDER_VERIFIED;
      else process.env.NEWSLETTER_SENDER_VERIFIED = prev;
    }

    const listNoAuth = await fetch(`${baseUrl}/api/vista/newsletter`);
    assert.equal(listNoAuth.status, 401);

    const listUser = await fetch(`${baseUrl}/api/vista/newsletter`, {
      headers: { Authorization: 'Bearer valid-user' },
    });
    assert.equal(listUser.status, 403);

    const listAdmin = await fetch(`${baseUrl}/api/vista/newsletter`, {
      headers: { Authorization: 'Bearer valid-admin' },
    });
    assert.equal(listAdmin.status, 200);
  });

  it('records first-party analytics events and restricts summary to admins', async () => {
    const ev = await fetch(`${baseUrl}/api/vista/analytics/event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'page_view',
        path: '/chuyen-muc/cong-nghe',
        category: 'cong-nghe',
        channel: 'direct',
        returning: true,
        engagementSec: 45,
      }),
    });
    assert.equal(ev.status, 202);

    const denied = await fetch(`${baseUrl}/api/vista/analytics/summary`, {
      headers: { Authorization: 'Bearer valid-user' },
    });
    assert.equal(denied.status, 403);

    const sumRes = await fetch(`${baseUrl}/api/vista/analytics/summary`, {
      headers: { Authorization: 'Bearer valid-admin' },
    });
    assert.equal(sumRes.status, 200);
    const sumJson = (await sumRes.json()) as { pageViews: number; returningVisits: number };
    assert.ok(sumJson.pageViews >= 1);
    assert.ok(sumJson.returningVisits >= 1);
  });

  it('serves sitemap index + categories sub-sitemap and returns 404 metadata status for invalid routes', async () => {
    const smIndex = await fetch(`${baseUrl}/sitemap.xml`);
    assert.equal(smIndex.status, 200);
    const idxXml = await smIndex.text();
    assert.ok(idxXml.includes('<sitemapindex'));
    assert.ok(idxXml.includes('/sitemap-categories.xml'));
    assert.ok(idxXml.includes('/sitemap-articles.xml'));
    assert.ok(idxXml.includes('/sitemap-original.xml'));

    const smCat = await fetch(`${baseUrl}/sitemap-categories.xml`);
    assert.equal(smCat.status, 200);
    const xml = await smCat.text();
    assert.ok(xml.includes('/chuyen-muc/phap-luat'));
    assert.equal(xml.includes('/chuyen-muc/doi-song'), false);

    const homeMeta = await fetch(`${baseUrl}/api/seo/meta?path=/`);
    assert.equal(homeMeta.status, 200);
    const homeJson = (await homeMeta.json()) as { httpStatus: number; canonicalUrl: string };
    assert.equal(homeJson.httpStatus, 200);
    assert.ok(homeJson.canonicalUrl.startsWith('https://vista24.asia'));

    const missingCat = await fetch(`${baseUrl}/api/seo/meta?path=/chuyen-muc/khong-ton-tai`);
    const missingCatJson = (await missingCat.json()) as { httpStatus: number };
    assert.equal(missingCatJson.httpStatus, 404);

    const missingArt = await fetch(`${baseUrl}/api/seo/meta?path=/tin/bai-viet-khong-ton-tai-xyz`);
    const missingArtJson = (await missingArt.json()) as { httpStatus: number };
    assert.equal(missingArtJson.httpStatus, 404);
  });
});

describe('VISTA24 V4.7 Content Studio, Readiness, Dedup & Newsletter V2', () => {
  it('exposes honest persistence degraded-mode status and Monetization Readiness endpoint', async () => {
    const ps = await fetch(`${baseUrl}/api/vista/persistence/status`);
    assert.equal(ps.status, 200);
    const psJson = (await ps.json()) as { mode: string; deliveryProviderStatus: string };
    assert.ok(['degraded_in_memory', 'redis_rest', 'firestore_rest'].includes(psJson.mode));
    assert.equal(psJson.deliveryProviderStatus, 'disabled_missing_credentials');

    const denied = await fetch(`${baseUrl}/api/monetization/readiness`, {
      headers: { Authorization: 'Bearer valid-user' },
    });
    assert.equal(denied.status, 403);

    const readyRes = await fetch(`${baseUrl}/api/monetization/readiness`, {
      headers: { Authorization: 'Bearer valid-admin' },
    });
    assert.equal(readyRes.status, 200);
    const readyJson = (await readyRes.json()) as { checks: unknown[]; revenueBuckets: Record<string, unknown> };
    assert.ok(Array.isArray(readyJson.checks) && readyJson.checks.length >= 6);
    assert.ok('collectedCashVnd' in readyJson.revenueBuckets);
  });

  it('deduplicates repeated analytics eventId and supports newsletter unsubscribe + deletion', async () => {
    const ev1 = await fetch(`${baseUrl}/api/vista/analytics/event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'page_view',
        eventId: 'dedup-test-evt-1',
        visitorHash: 'visitor-abc',
        device: 'mobile',
      }),
    });
    assert.equal(ev1.status, 202);
    const j1 = (await ev1.json()) as { ok: boolean; deduplicated: boolean };
    assert.equal(j1.ok, true);
    assert.equal(j1.deduplicated, false);

    const ev2 = await fetch(`${baseUrl}/api/vista/analytics/event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'page_view',
        eventId: 'dedup-test-evt-1',
        visitorHash: 'visitor-abc',
        device: 'mobile',
      }),
    });
    assert.equal(ev2.status, 202);
    const j2 = (await ev2.json()) as { ok: boolean; deduplicated: boolean };
    assert.equal(j2.deduplicated, true);

    const unsub = await fetch(`${baseUrl}/api/vista/newsletter/unsubscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'reader@example.com', suppress: true }),
    });
    assert.equal(unsub.status, 200);

    const del = await fetch(`${baseUrl}/api/vista/newsletter/deletion-request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'reader@example.com', note: 'test erasure' }),
    });
    assert.equal(del.status, 202);
  });

  it('enforces RBAC, citation checks, and disabled auto-publish on Original Content Studio', async () => {
    const denied = await fetch(`${baseUrl}/api/content-studio`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer valid-user' },
      body: JSON.stringify({ titleVi: 'Unauthorized draft', contentType: 'business_analysis' }),
    });
    assert.equal(denied.status, 403);

    const created = await fetch(`${baseUrl}/api/content-studio`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer valid-admin' },
      body: JSON.stringify({
        titleVi: 'Phan tich kinh te vi mo Q4',
        contentType: 'business_analysis',
        stage: 'published',
        summaryVi: 'Tom tat phan tich dua tren nguon kiem chung.',
      }),
    });
    assert.equal(created.status, 201);
    const createdJson = (await created.json()) as { item: { id: string; stage: string } };
    // Auto-publish is disabled, so requesting published on create stays in editorial_review
    assert.equal(createdJson.item.stage, 'editorial_review');

    // Publishing without verified citation must be blocked
    const noCit = await fetch(`${baseUrl}/api/content-studio/${createdJson.item.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer valid-admin' },
      body: JSON.stringify({ stage: 'published' }),
    });
    assert.equal(noCit.status, 400);

    // Adding valid citation allows publishing
    const pub = await fetch(`${baseUrl}/api/content-studio/${createdJson.item.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer valid-admin' },
      body: JSON.stringify({
        stage: 'published',
        citations: [{ title: 'SBV Report', publisher: 'SBV', url: 'https://sbv.gov.vn/report' }],
      }),
    });
    assert.equal(pub.status, 200);

    const del = await fetch(`${baseUrl}/api/content-studio/${createdJson.item.id}`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer valid-admin' },
    });
    assert.equal(del.status, 200);
  });
});

describe('VISTA24 V4.8 Commercial Ecosystem & Hardening', () => {
  it('enforces advertiser tenant isolation, lifecycle workflow, and inventory conflict checks', async () => {
    // Public media kit never exposes fabricated audience or unapproved prices
    const mkRes = await fetch(`${baseUrl}/api/media-kit`);
    assert.equal(mkRes.status, 200);
    const mk = (await mkRes.json()) as {
      inventory: unknown[];
      audienceStats: { verified: boolean };
      packages: { priceApproved: boolean; priceVnd: number | null }[];
    };
    assert.equal(mk.inventory.length, 11);
    assert.equal(mk.audienceStats.verified, false);
    assert.ok(mk.packages.every((p) => p.priceApproved === false && p.priceVnd === null));

    // Commercial hub requires auth & staff RBAC
    assert.equal((await fetch(`${baseUrl}/api/commercial/overview`)).status, 401);
    assert.equal(
      (await fetch(`${baseUrl}/api/commercial/overview`, { headers: { Authorization: 'Bearer valid-user' } })).status,
      403,
    );
    assert.equal(
      (await fetch(`${baseUrl}/api/commercial/overview`, { headers: { Authorization: 'Bearer valid-admin' } })).status,
      200,
    );

    // Advertiser 1 creates a draft campaign on exclusive newsletter_sponsorship (maxConcurrent=1)
    const c1 = await fetch(`${baseUrl}/api/advertiser/campaigns`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer valid-user' },
      body: JSON.stringify({
        title: 'Tenant A Newsletter Campaign',
        placementId: 'newsletter_sponsorship',
        startDate: '2026-08-01',
        endDate: '2026-08-10',
        budgetVnd: 5_000_000,
        targetUrl: 'https://example.com/a',
      }),
    });
    assert.equal(c1.status, 201);
    const c1Id = ((await c1.json()) as { item: { id: string } }).item.id;

    // Advertiser 2 CANNOT view or submit Advertiser 1's campaign
    assert.equal(
      (await fetch(`${baseUrl}/api/advertiser/campaigns/${c1Id}`, { headers: { Authorization: 'Bearer valid-user-2' } }))
        .status,
      403,
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/api/advertiser/campaigns/${c1Id}/submit`, {
          method: 'POST',
          headers: { Authorization: 'Bearer valid-user-2' },
        })
      ).status,
      403,
    );

    // Advertiser 1 submits; staff reviews & approves (reserving booking)
    assert.equal(
      (
        await fetch(`${baseUrl}/api/advertiser/campaigns/${c1Id}/submit`, {
          method: 'POST',
          headers: { Authorization: 'Bearer valid-user' },
        })
      ).status,
      200,
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/api/commercial/campaigns/${c1Id}/lifecycle`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer valid-admin' },
          body: JSON.stringify({ targetStage: 'under_review' }),
        })
      ).status,
      200,
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/api/commercial/campaigns/${c1Id}/lifecycle`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer valid-admin' },
          body: JSON.stringify({ targetStage: 'approved' }),
        })
      ).status,
      200,
    );

    // Advertiser 2 creates overlapping campaign -> MUST fail immediately with 409 conflict
    const c2 = await fetch(`${baseUrl}/api/advertiser/campaigns`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer valid-user-2' },
      body: JSON.stringify({
        title: 'Tenant B Overlapping Newsletter',
        placementId: 'newsletter_sponsorship',
        startDate: '2026-08-05',
        endDate: '2026-08-12',
        budgetVnd: 6_000_000,
        targetUrl: 'https://example.com/b',
      }),
    });
    assert.equal(c2.status, 409);
  });

  it('exposes persistence health, GSC meta tag in initial HTML, intelligence sectors, and newsletter bounce suppression', async () => {
    const html = readFileSync('index.html', 'utf8');
    assert.ok(html.includes('name="google-site-verification"'));
    assert.ok(html.includes('zJzxUqkpa9i20u5WUaAcJXFrh1z3ixDC0KbbQtRh6Ws'));

    const healthRes = await fetch(`${baseUrl}/api/vista/persistence/health`, {
      headers: { Authorization: 'Bearer valid-admin' },
    });
    assert.equal(healthRes.status, 200);
    const healthJson = (await healthRes.json()) as {
      status: { financialMemoryFallbackBlocked: boolean };
      health: { redis: { configured: boolean }; firestore: { configured: boolean } };
    };
    assert.equal(healthJson.status.financialMemoryFallbackBlocked, true);
    assert.equal(typeof healthJson.health.redis.configured, 'boolean');

    const sectorsRes = await fetch(`${baseUrl}/api/intelligence/sectors`);
    assert.equal(sectorsRes.status, 200);
    const sectorsJson = (await sectorsRes.json()) as { sectors: unknown[] };
    assert.equal(sectorsJson.sectors.length, 10);

    const inqRes = await fetch(`${baseUrl}/api/media-kit/inquiries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        companyName: 'Test Brand Co',
        contactName: 'Nguyen Van A',
        email: 'brand@example.com',
        budgetRange: '50-100tr VND',
      }),
    });
    assert.equal(inqRes.status, 201);

    const bounceRes = await fetch(`${baseUrl}/api/vista/newsletter/bounce`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer valid-admin' },
      body: JSON.stringify({ email: 'bounced@example.com', reason: 'bounce' }),
    });
    assert.equal(bounceRes.status, 200);
  });

  it('exposes X-Request-Id, /api/ready, /api/vista/integrations, honest newsletter test, /sitemap-news.xml, and zero fake debate counts', async () => {
    const readyRes = await fetch(`${baseUrl}/api/ready`);
    assert.equal(readyRes.status, 503);
    assert.ok(readyRes.headers.get('x-request-id'));
    const readyJson = (await readyRes.json()) as {
      ready: boolean;
      version: string;
      revocationCheckActive: boolean;
      checks: { persistenceDurable: boolean; rssReady: boolean };
      blockers: string[];
    };
    assert.equal(readyJson.ready, false);
    assert.equal(readyJson.version, '6.0.0-rc.5');
    assert.equal(readyJson.revocationCheckActive, false);
    assert.equal(readyJson.checks.persistenceDurable, false);
    assert.ok(readyJson.blockers.includes('persistence_not_durable'));

    assert.equal((await fetch(`${baseUrl}/api/vista/integrations`)).status, 401);
    assert.equal(
      (await fetch(`${baseUrl}/api/vista/integrations`, { headers: { Authorization: 'Bearer valid-user' } })).status,
      403,
    );
    const intRes = await fetch(`${baseUrl}/api/vista/integrations`, {
      headers: { Authorization: 'Bearer valid-admin' },
    });
    assert.equal(intRes.status, 200);
    const intJson = (await intRes.json()) as {
      integrations: Record<string, { status: string; detail: string }>;
    };
    const validStates = new Set(['CONNECTED', 'DEGRADED', 'NOT_CONFIGURED', 'FAILED']);
    for (const [k, v] of Object.entries(intJson.integrations)) {
      assert.ok(validStates.has(v.status), `Invalid status for ${k}: ${v.status}`);
    }

    const mailCfg = await fetch(`${baseUrl}/api/vista/newsletter/config`, {
      headers: { Authorization: 'Bearer valid-admin' },
    });
    assert.equal(mailCfg.status, 200);

    const mailTest = await fetch(`${baseUrl}/api/vista/newsletter/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer valid-admin' },
      body: JSON.stringify({ email: 'ops@vista24.asia' }),
    });
    // Without RESEND_API_KEY / SMTP + verified sender, test MUST return 503 with sent=false
    assert.equal(mailTest.status, 503);
    const mailTestJson = (await mailTest.json()) as { sent: boolean };
    assert.equal(mailTestJson.sent, false);

    const t0 = Date.now();
    const newsSm = await fetch(`${baseUrl}/sitemap-news.xml`);
    const newsMs = Date.now() - t0;
    assert.equal(newsSm.status, 200);
    assert.ok(newsMs < 2000, `Expected non-blocking sitemap-news.xml (<2s), got ${newsMs}ms`);
    assert.ok(['hit', 'stale-while-revalidate', 'empty-degraded'].includes(newsSm.headers.get('x-vista-feed-cache') || ''));
    const newsSmXml = await newsSm.text();
    assert.ok(newsSmXml.includes('xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"'));

    const debateRes = await fetch(`${baseUrl}/api/vista/debate/fresh-article-zero-seed-check`);
    if (debateRes.status === 200) {
      const debateJson = (await debateRes.json()) as { proCount?: number; conCount?: number };
      assert.equal(debateJson.proCount, 0);
      assert.equal(debateJson.conCount, 0);
    }
  });

  it('V5.0–V5.2 exposes master data, honest market catalog, disabled membership billing, tenant-isolated API keys, and Data API v1', async () => {
    const mdRes = await fetch(`${baseUrl}/api/vista/master-data`);
    assert.equal(mdRes.status, 200);
    const mdJson = (await mdRes.json()) as {
      version: string;
      categories: unknown[];
      industries: unknown[];
      regions: unknown[];
      roles: unknown[];
      editorialWorkflowStages: unknown[];
      socialChannels: unknown[];
      releaseFlags: { billingEnabled: boolean; autoPublishEnabled: boolean; v6MasterDataConsolidated: boolean };
    };
    assert.equal(mdJson.version, '6.0.0-rc.5');
    assert.equal(mdJson.categories.length, 12);
    assert.equal(mdJson.industries.length, 16);
    assert.equal(mdJson.regions.length, 5);
    assert.ok(mdJson.roles.length >= 11);
    assert.equal(mdJson.editorialWorkflowStages.length, 10);
    assert.equal(mdJson.socialChannels.length, 10);
    assert.equal(mdJson.releaseFlags.v6MasterDataConsolidated, true);
    assert.equal(mdJson.releaseFlags.billingEnabled, false);
    assert.equal(mdJson.releaseFlags.autoPublishEnabled, false);

    const marketRes = await fetch(`${baseUrl}/api/market-intelligence/catalog`);
    assert.equal(marketRes.status, 200);
    const marketJson = (await marketRes.json()) as {
      liveFeedConnected: boolean;
      indicators: { value: unknown }[];
    };
    assert.equal(marketJson.liveFeedConnected, false);
    assert.ok(marketJson.indicators.every((i) => i.value === null));

    const plansRes = await fetch(`${baseUrl}/api/membership/plans`);
    assert.equal(plansRes.status, 200);
    const plansJson = (await plansRes.json()) as { billingActive: boolean; plans: unknown[] };
    assert.equal(plansJson.billingActive, false);
    assert.equal(plansJson.plans.length, 4);

    // Public Data API v1 meta with license header
    const metaRes = await fetch(`${baseUrl}/api/v1/meta`);
    assert.equal(metaRes.status, 200);
    assert.equal(metaRes.headers.get('x-vista-license'), 'metadata-attribution-only');

    // Missing API key -> 401
    assert.equal((await fetch(`${baseUrl}/api/v1/industries`)).status, 401);

    // Unauthenticated developer key routes -> 401
    assert.equal((await fetch(`${baseUrl}/api/developer/keys`)).status, 401);

    // Tenant A creates a scoped API key
    const createRes = await fetch(`${baseUrl}/api/developer/keys`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer valid-user' },
      body: JSON.stringify({
        label: 'Tenant A Key',
        scopes: ['industries:read', 'market:status'],
        dailyQuota: 50,
      }),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()) as { apiKey: string; record: { id: string } };
    assert.ok(created.apiKey.startsWith('v24_'));

    // Authorized scope -> 200 + license header
    const indRes = await fetch(`${baseUrl}/api/v1/industries`, {
      headers: { 'X-Vista-API-Key': created.apiKey },
    });
    assert.equal(indRes.status, 200);
    assert.equal(indRes.headers.get('x-vista-license'), 'metadata-attribution-only');
    const indJson = (await indRes.json()) as { count: number };
    assert.equal(indJson.count, 16);

    // Missing scope (intelligence:read) -> 403
    assert.equal(
      (await fetch(`${baseUrl}/api/v1/intelligence`, { headers: { 'X-Vista-API-Key': created.apiKey } })).status,
      403,
    );

    // Tenant B cannot revoke Tenant A's key -> 403
    assert.equal(
      (
        await fetch(`${baseUrl}/api/developer/keys/${created.record.id}`, {
          method: 'DELETE',
          headers: { Authorization: 'Bearer valid-user-2' },
        })
      ).status,
      403,
    );

    // Tenant A revokes key -> 200, then key fails with 401
    assert.equal(
      (
        await fetch(`${baseUrl}/api/developer/keys/${created.record.id}`, {
          method: 'DELETE',
          headers: { Authorization: 'Bearer valid-user' },
        })
      ).status,
      200,
    );
    assert.equal(
      (await fetch(`${baseUrl}/api/v1/industries`, { headers: { 'X-Vista-API-Key': created.apiKey } })).status,
      401,
    );
  });

  it('V5.3–V5.5 enforces RBAC, human approvals, CRM tenant isolation, Finance, 9 AI Agents, Integration Hub & Backup Export', async () => {
    // Unauthenticated & standard user blocked from admin ops routes
    assert.equal((await fetch(`${baseUrl}/api/ops/executive`)).status, 401);
    assert.equal(
      (await fetch(`${baseUrl}/api/ops/integrations`, { headers: { Authorization: 'Bearer valid-user' } })).status,
      403,
    );
    assert.equal(
      (await fetch(`${baseUrl}/api/ops/export`, { headers: { Authorization: 'Bearer valid-user' } })).status,
      403,
    );

    // Admin sees 10 workflows, 9 agents, 14 integrations, honest executive dashboard, and backup export
    const autoRes = await fetch(`${baseUrl}/api/ops/automation`, {
      headers: { Authorization: 'Bearer valid-admin' },
    });
    assert.equal(autoRes.status, 200);
    assert.equal(((await autoRes.json()) as { workflows: unknown[] }).workflows.length, 10);

    // Social workflow requires human approval (409)
    const unapprovedRun = await fetch(`${baseUrl}/api/ops/automation/social_draft_queue/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer valid-admin' },
      body: JSON.stringify({ humanApproved: false }),
    });
    assert.equal(unapprovedRun.status, 409);

    const agentsRes = await fetch(`${baseUrl}/api/ops/agents`, {
      headers: { Authorization: 'Bearer valid-admin' },
    });
    assert.equal(((await agentsRes.json()) as { agents: unknown[] }).agents.length, 9);

    const hubRes = await fetch(`${baseUrl}/api/ops/integrations`, {
      headers: { Authorization: 'Bearer valid-admin' },
    });
    assert.equal(((await hubRes.json()) as { integrations: unknown[] }).integrations.length, 24);

    // CRM cross-tenant isolation
    const crmCreate = await fetch(`${baseUrl}/api/ops/crm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer valid-user' },
      body: JSON.stringify({ companyName: 'Partner Alpha', email: 'alpha@example.com' }),
    });
    assert.equal(crmCreate.status, 201);
    const crmId = ((await crmCreate.json()) as { record: { id: string } }).record.id;
    assert.equal(
      (
        await fetch(`${baseUrl}/api/ops/crm/${crmId}/stage`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer valid-user-2' },
          body: JSON.stringify({ stage: 'won' }),
        })
      ).status,
      403,
    );

    const exportRes = await fetch(`${baseUrl}/api/ops/export`, {
      headers: { Authorization: 'Bearer valid-admin' },
    });
    assert.equal(exportRes.status, 200);
    const expJson = (await exportRes.json()) as { schemaVersion: string };
    assert.equal(expJson.schemaVersion, 'vista24-ops-v6.0');

    // V5.6–V6.0 dead-letter, pause-all, templates, durable store report, PayOS status & unknown API 404
    assert.equal((await fetch(`${baseUrl}/api/ops/automation/dead-letter`)).status, 401);
    assert.equal(
      (await fetch(`${baseUrl}/api/ops/automation/dead-letter`, { headers: { Authorization: 'Bearer valid-user' } })).status,
      403,
    );
    const dlqRes = await fetch(`${baseUrl}/api/ops/automation/dead-letter`, {
      headers: { Authorization: 'Bearer valid-admin' },
    });
    assert.equal(dlqRes.status, 200);

    const pauseRes = await fetch(`${baseUrl}/api/ops/automation/pause-all`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-admin' },
    });
    assert.equal(pauseRes.status, 200);

    const tplRes = await fetch(`${baseUrl}/api/ops/newsroom/templates`, {
      headers: { Authorization: 'Bearer valid-admin' },
    });
    assert.equal(tplRes.status, 200);
    assert.equal(((await tplRes.json()) as { templates: unknown[] }).templates.length, 11);

    const persistRep = await fetch(`${baseUrl}/api/ops/persistence/report`, {
      headers: { Authorization: 'Bearer valid-admin' },
    });
    assert.equal(persistRep.status, 200);
    assert.equal(((await persistRep.json()) as { criticalProductionFailClosed: boolean }).criticalProductionFailClosed, true);

    const payosRes = await fetch(`${baseUrl}/api/ops/payments/payos/status`, {
      headers: { Authorization: 'Bearer valid-admin' },
    });
    assert.equal(payosRes.status, 200);
    assert.equal(((await payosRes.json()) as { status: string }).status, 'DISABLED');

    const intTestRes = await fetch(`${baseUrl}/api/ops/integrations/payos/test`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-admin' },
    });
    assert.equal(intTestRes.status, 200);
    const intTestJson = (await intTestRes.json()) as { ok: boolean; result: { outcome: string } };
    assert.equal(intTestJson.ok, true);
    assert.equal(intTestJson.result.outcome, 'DISABLED');

    const missingApiRes = await fetch(`${baseUrl}/api/does-not-exist-v56`);
    assert.equal(missingApiRes.status, 404);
    assert.ok((missingApiRes.headers.get('content-type') || '').includes('application/json'));

    // V6.0.0-rc.3 PayOS webhook fail-closed, redirect rejection, sandbox verify, demo-mode & audit RBAC
    assert.equal((await fetch(`${baseUrl}/api/ops/demo-mode`)).status, 401);
    const demoStatus = await fetch(`${baseUrl}/api/ops/demo-mode`, {
      headers: { Authorization: 'Bearer valid-admin' },
    });
    assert.equal(demoStatus.status, 200);
    const demoJson = (await demoStatus.json()) as { enabled: boolean };
    assert.equal(demoJson.enabled, false);

    const payosRedir = await fetch(`${baseUrl}/api/ops/payments/payos/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ redirectOnly: true, orderCode: 'ORD-TEST' }),
    });
    assert.equal(payosRedir.status, 400);

    const payosUnconf = await fetch(`${baseUrl}/api/ops/payments/payos/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: { orderCode: 'ORD-1', amount: 100000, reference: 'REF-1', code: '00' }, signature: 'a'.repeat(64) }),
    });
    assert.equal(payosUnconf.status, 503);

    assert.equal((await fetch(`${baseUrl}/api/ops/payments/payos/audit`)).status, 401);
    const payosAudit = await fetch(`${baseUrl}/api/ops/payments/payos/audit`, {
      headers: { Authorization: 'Bearer valid-admin' },
    });
    assert.equal(payosAudit.status, 200);
    assert.ok(Array.isArray(((await payosAudit.json()) as { entries: unknown[] }).entries));

    const sbDenied = await fetch(`${baseUrl}/api/ops/payments/payos/sandbox-verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer valid-user' },
      body: JSON.stringify({ redirectOnly: true }),
    });
    assert.equal(sbDenied.status, 403);

    const sbRedir = await fetch(`${baseUrl}/api/ops/payments/payos/sandbox-verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer valid-admin' },
      body: JSON.stringify({ redirectOnly: true, data: { orderCode: 'SB-1' } }),
    });
    assert.equal(sbRedir.status, 400);

    // V6.0.0-rc.4 demo fixtures/reset & coupon/refund RBAC guards
    assert.equal((await fetch(`${baseUrl}/api/ops/demo-mode/fixtures`)).status, 401);
    assert.equal(
      (await fetch(`${baseUrl}/api/ops/demo-mode/reset`, { method: 'POST' })).status,
      401,
    );
    const resetDenied = await fetch(`${baseUrl}/api/ops/demo-mode/reset`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-user' },
    });
    assert.equal(resetDenied.status, 403);
    const resetDisabled = await fetch(`${baseUrl}/api/ops/demo-mode/reset`, {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-admin' },
    });
    assert.equal(resetDisabled.status, 403);

    assert.equal((await fetch(`${baseUrl}/api/commercial/coupons`)).status, 401);
    assert.equal(
      (await fetch(`${baseUrl}/api/commercial/coupons`, { headers: { Authorization: 'Bearer valid-user' } })).status,
      403,
    );
    const couponsAdmin = await fetch(`${baseUrl}/api/commercial/coupons`, {
      headers: { Authorization: 'Bearer valid-admin' },
    });
    assert.equal(couponsAdmin.status, 200);
    assert.equal(((await couponsAdmin.json()) as { billingActive: boolean }).billingActive, false);
    assert.equal((await fetch(`${baseUrl}/api/commercial/refunds`)).status, 401);

    // V6.0.0-rc.5 Go-Live Control Center & Ecosystem integration contract guards
    assert.equal((await fetch(`${baseUrl}/api/ops/go-live`)).status, 401);
    assert.equal(
      (await fetch(`${baseUrl}/api/ops/go-live`, { headers: { Authorization: 'Bearer valid-user' } })).status,
      403,
    );
    const goLiveRes = await fetch(`${baseUrl}/api/ops/go-live`, {
      headers: { Authorization: 'Bearer valid-admin' },
    });
    assert.equal(goLiveRes.status, 200);
    const goLiveJson = (await goLiveRes.json()) as {
      releaseVersion: string;
      readiness: { totalProviders: number; p0: { total: number }; p1: { total: number }; p2: { total: number }; p3: { total: number } };
      costControl: { freeTierOnlyEnforced: boolean; autoSwitchToPaid: boolean };
    };
    assert.equal(goLiveJson.releaseVersion, '6.0.0-rc.5');
    assert.equal(goLiveJson.readiness.totalProviders, 24);
    assert.equal(goLiveJson.readiness.p0.total, 6);
    assert.equal(goLiveJson.readiness.p1.total, 6);
    assert.equal(goLiveJson.readiness.p2.total, 7);
    assert.equal(goLiveJson.readiness.p3.total, 5);
    assert.equal(goLiveJson.costControl.freeTierOnlyEnforced, true);
    assert.equal(goLiveJson.costControl.autoSwitchToPaid, false);

    assert.equal((await fetch(`${baseUrl}/api/ops/ecosystem/socivi`)).status, 401);
    const ecoAdmin = await fetch(`${baseUrl}/api/ops/ecosystem/tim_tech_hub`, {
      headers: { Authorization: 'Bearer valid-admin' },
    });
    assert.equal(ecoAdmin.status, 200);
    const ecoJson = (await ecoAdmin.json()) as { project: { deliveryMode: string; releaseVersion: string } };
    assert.equal(ecoJson.project.deliveryMode, 'dry_run_unconfigured');
    assert.equal(ecoJson.project.releaseVersion, '6.0.0-rc.5');

    const ecoHookUnconf = await fetch(`${baseUrl}/api/ecosystem/socivi/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: 'status.update' }),
    });
    assert.equal(ecoHookUnconf.status, 503);
  });

  it('RC4 Issue #2 closure: strict RSS timestamp parsing, chess/sport classification, durable snapshot hydration, and revocation deny-list', async () => {
    const fixedNow = Date.UTC(2026, 11, 30, 5, 0, 0);

    // 1. Tuoi Tre naive local ICT date with narrow no-break space \u202f
    assert.equal(
      parseRssPublishedAt('12/30/2026 10:48:00\u202fAM', undefined, { nowMs: fixedNow }),
      '2026-12-30T03:48:00.000Z',
    );
    // 2. Explicit GMT+7 and RFC-2822 +0700 (including 2-digit year from Thanh Nien)
    assert.equal(
      parseRssPublishedAt('Wed, 30 Dec 2026 06:05:00 GMT+7', undefined, { nowMs: fixedNow }),
      '2026-12-29T23:05:00.000Z',
    );
    assert.equal(
      parseRssPublishedAt('Wed, 30 Dec 26 11:11:00 +0700', undefined, { nowMs: fixedNow }),
      '2026-12-30T04:11:00.000Z',
    );
    // 3. Missing, malformed, and future dates NEVER fabricate "now"
    assert.equal(parseRssPublishedAt('', '', { nowMs: fixedNow }), null);
    assert.equal(parseRssPublishedAt('not-a-date', undefined, { nowMs: fixedNow }), null);
    assert.equal(parseRssPublishedAt('2026-12-31T10:00:00Z', undefined, { nowMs: fixedNow }), null);

    // 4. Tuoi Tre chess article & Vietnamese words containing "ai" must NOT misclassify as cong-nghe
    assert.equal(
      inferCategoryHeuristic(
        'Nữ đại kiện tướng Việt Nam đánh bại người thách thức ngôi nữ hoàng cờ vua',
        'Kỳ thủ Việt Nam giành chiến thắng quan trọng sau hai giai đoạn thi đấu.',
        'thoi-su',
      ),
      'the-thao',
    );
    assert.equal(
      inferCategoryHeuristic(
        'Hai doanh nghiệp xuất khẩu tăng trưởng trong giai đoạn cuối năm',
        'Không ai dự đoán mức lợi nhuận sai lệch so với kỳ vọng.',
        'thoi-su',
      ),
      'kinh-doanh',
    );
    assert.equal(
      inferCategoryHeuristic(
        'Việt Nam ra mắt mô hình AI mới cho lĩnh vực bán dẫn',
        'Nghiên cứu chip thế hệ mới.',
        'thoi-su',
      ),
      'cong-nghe',
    );

    // 5. Durable RSS snapshot hydrates across simulated cold start without starter fallback pollution
    const prevUrl = process.env.UPSTASH_REDIS_REST_URL;
    const prevTok = process.env.UPSTASH_REDIS_REST_TOKEN;
    const prevBg = process.env.VISTA_DISABLE_BG_RSS_REFRESH;
    try {
      process.env.VISTA_DISABLE_BG_RSS_REFRESH = 'true';
      resetRssCacheForTests();
      const cold = getCachedFeedsNonBlocking();
      assert.equal(cold.cacheState, 'empty-degraded');
      assert.equal(cold.articles.length, 0);

      process.env.UPSTASH_REDIS_REST_URL = 'https://mock-upstash.example';
      process.env.UPSTASH_REDIS_REST_TOKEN = 'mock-upstash-token-123456';
      const capturedAt = '2026-12-29T23:05:00.000Z';
      const snapshot = {
        capturedAt,
        version: 9,
        origin: 'live_rss',
        sources: [{ name: 'Tuổi Trẻ', count: 4, ok: true }],
        articles: [1, 2, 3, 4].map((n) => ({
          id: `rss-tuoitre-item-${n}`,
          titleVi: `Tin thật từ Tuổi Trẻ số ${n}`,
          titleEn: '',
          summaryVi: `Tóm tắt thật ${n}`,
          summaryEn: '',
          contentVi: `Nội dung ${n}`,
          contentEn: '',
          category: 'the-thao',
          sourceName: 'Tuổi Trẻ',
          sourceUrl: `https://tuoitre.vn/bai-viet-${n}.htm`,
          imageUrl: '',
          tags: ['Tuổi Trẻ'],
          isBreaking: n === 1,
          isFeatured: n === 1,
          aiClassified: false,
          publishedAt: capturedAt,
          viewsCount: 0,
        })),
      };
      setRedisFetchForTests(
        async () =>
          new Response(JSON.stringify({ result: JSON.stringify(snapshot) }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
      );

      const hydrated = await hydrateLastGoodRssFromDurableStore(true);
      assert.equal(hydrated, true);
      const afterHydrate = getCachedFeedsNonBlocking();
      assert.equal(afterHydrate.articles.length, 4);
      assert.equal(afterHydrate.lastGoodSnapshotAt, capturedAt);
      assert.equal(afterHydrate.articles[0].viewsCount, 0);
    } finally {
      setRedisFetchForTests(null);
      resetRssCacheForTests();
      if (prevUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
      else process.env.UPSTASH_REDIS_REST_URL = prevUrl;
      if (prevTok === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
      else process.env.UPSTASH_REDIS_REST_TOKEN = prevTok;
      if (prevBg === undefined) delete process.env.VISTA_DISABLE_BG_RSS_REFRESH;
      else process.env.VISTA_DISABLE_BG_RSS_REFRESH = prevBg;
    }

    // 6. Token revocation deny-list rejects revoked sessions with 401 AUTH_REVOKED
    try {
      setRevocationCheckerForTests(async (uid) => uid === mockRegularUser.uid);
      const revokedRes = await fetch(`${baseUrl}/api/vista/integrations`, {
        headers: { Authorization: 'Bearer valid-user' },
      });
      assert.equal(revokedRes.status, 401);
      const revokedBody = (await revokedRes.json()) as { code?: string };
      assert.equal(revokedBody.code, 'AUTH_REVOKED');
    } finally {
      setRevocationCheckerForTests(null);
    }
  });
});

describe('VISTA24 Native Editorial Engine API Flow', () => {
  it('supports meta, grounded draft, cross-country blocking, live QC, per-country RBAC, publish -> public read, and retraction', async () => {
    // 1. Meta exposes VN/TH/ID markets & local source registry
    const metaRes = await fetch(`${baseUrl}/api/content-studio/meta`);
    assert.equal(metaRes.status, 200);
    const meta = (await metaRes.json()) as {
      countries: { code: string }[];
      localSourceRegistry: { countryCode: string; outlet: string }[];
      autoPublishEnabled: boolean;
    };
    assert.equal(meta.autoPublishEnabled, false);
    assert.deepEqual(
      meta.countries.map((c) => c.code),
      ['VN', 'TH', 'ID'],
    );
    assert.ok(meta.localSourceRegistry.some((s) => s.countryCode === 'VN'));
    assert.ok(meta.localSourceRegistry.some((s) => s.countryCode === 'TH'));
    assert.ok(meta.localSourceRegistry.some((s) => s.countryCode === 'ID'));

    // 2. Unauthorized user blocked on draft-from-sources
    const unauthDraft = await fetch(`${baseUrl}/api/content-studio/draft-from-sources`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer valid-user' },
      body: JSON.stringify({
        countryCode: 'VN',
        sources: [{ outlet: 'VnExpress', title: 'Test', url: 'https://vnexpress.net/a', countryCode: 'VN' }],
      }),
    });
    assert.equal(unauthDraft.status, 403);

    // 3. Cross-country mixing (VN source -> TH edition) blocked with 400
    const crossRes = await fetch(`${baseUrl}/api/content-studio/draft-from-sources`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer valid-admin' },
      body: JSON.stringify({
        countryCode: 'TH',
        sources: [
          {
            outlet: 'Tuổi Trẻ',
            title: 'Tin địa phương Việt Nam',
            url: 'https://tuoitre.vn/tin-dia-phuong-2026',
            publishedAt: new Date(Date.now() - 3600_000).toISOString(),
            countryCode: 'VN',
            rightsStatus: 'verified_rss',
          },
        ],
      }),
    });
    assert.equal(crossRes.status, 400);

    // 4. Valid VN source -> draft (never auto-published)
    const draftRes = await fetch(`${baseUrl}/api/content-studio/draft-from-sources`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer valid-admin' },
      body: JSON.stringify({
        countryCode: 'VN',
        locality: 'Hà Nội',
        category: 'kinh-doanh',
        sources: [
          {
            outlet: 'VietnamPlus',
            title: 'Hà Nội bổ sung tuyến buýt điện mới phục vụ nội đô',
            url: 'https://vietnamplus.vn/buyt-dien-hanoi-2026',
            publishedAt: new Date(Date.now() - 3600_000).toISOString(),
            author: 'PV',
            excerptWithinRights: 'Thành phố dự kiến vận hành thêm tuyến buýt điện kết nối khu vực trung tâm và khu đô thị mới.',
            countryCode: 'VN',
            rightsStatus: 'verified_rss',
          },
        ],
      }),
    });
    assert.equal(draftRes.status, 201);
    const draftJson = (await draftRes.json()) as {
      item: { id: string; stage: string; byline: string; countryCode: string };
    };
    assert.equal(draftJson.item.stage, 'draft');
    assert.equal(draftJson.item.byline, 'VISTA24 biên tập');
    assert.equal(draftJson.item.countryCode, 'VN');

    // 5. TH-scoped editor cannot edit VN draft (403)
    const scopeDenied = await fetch(`${baseUrl}/api/content-studio/${draftJson.item.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer valid-editor-th' },
      body: JSON.stringify({ titleVi: 'Unauthorized TH edit' }),
    });
    assert.equal(scopeDenied.status, 403);

    // 6. Live QC check flags paywalled source blocker
    const qcRes = await fetch(`${baseUrl}/api/content-studio/qc-check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer valid-admin' },
      body: JSON.stringify({
        countryCode: 'VN',
        titleVi: 'Kiểm tra paywall',
        sourceSnapshots: [
          {
            outlet: 'Sample Press',
            url: 'https://example.com/paywalled',
            countryCode: 'VN',
            rightsStatus: 'paywalled_blocked',
          },
        ],
      }),
    });
    assert.equal(qcRes.status, 200);
    const qcJson = (await qcRes.json()) as { qcReport: { status: string; blockers: { code: string }[] } };
    assert.equal(qcJson.qcReport.status, 'blocked');
    assert.ok(qcJson.qcReport.blockers.some((b) => b.code === 'paywalled_source'));

    // 7. Rewrite originally & approve/publish -> visible on public VN endpoint, absent on TH
    const pubRes = await fetch(`${baseUrl}/api/content-studio/${draftJson.item.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer valid-admin' },
      body: JSON.stringify({
        titleVi: 'Hà Nội mở rộng mạng lưới buýt điện: Tác động ra sao tới giao thông nội đô?',
        summaryVi: 'Mạng lưới xe buýt điện mới tại Hà Nội giúp tăng kết nối giữa trung tâm và các khu đô thị vệ tinh.',
        bodyVi: 'Tổng hợp biên tập riêng của VISTA24 về kế hoạch bổ sung tuyến buýt điện và tác động trực tiếp đến hành khách đi làm hằng ngày.',
        reviewerName: 'Test Admin',
        stage: 'published',
        nativeEdition: {
          lead: 'Hà Nội chuẩn bị tăng cường tuyến buýt điện kết nối trung tâm với khu đô thị mới.',
          keyPoints: ['Tập trung tăng kết nối tuyến buýt điện vào nội đô'],
          context: 'Chuyển đổi giao thông xanh là ưu tiên trong quy hoạch đô thị.',
          readerImpact: 'Người dân có thêm lựa chọn di chuyển ít phát thải và đúng giờ hơn.',
          watchNext: 'Theo dõi lịch trình vận hành chính thức và danh sách điểm dừng.',
          factVsOpinion: {
            verifiedFacts: ['Theo VietnamPlus: kế hoạch bổ sung tuyến buýt điện tại Hà Nội.'],
            commentary: ['Kết nối thuận tiện hơn sẽ khuyến khích người dân giảm xe cá nhân.'],
            projections: [],
          },
        },
        revisionNote: 'Biên tập hoàn tất và duyệt xuất bản',
      }),
    });
    assert.equal(pubRes.status, 200);

    const publicVnRes = await fetch(`${baseUrl}/api/content-studio?publishedOnly=true&countryCode=VN`);
    assert.equal(publicVnRes.status, 200);
    const publicVn = (await publicVnRes.json()) as { items: { id: string; byline: string }[] };
    assert.ok(publicVn.items.some((x) => x.id === draftJson.item.id && x.byline === 'VISTA24 biên tập'));

    const publicThRes = await fetch(`${baseUrl}/api/content-studio?publishedOnly=true&countryCode=TH`);
    const publicTh = (await publicThRes.json()) as { items: { id: string }[] };
    assert.equal(publicTh.items.some((x) => x.id === draftJson.item.id), false);

    // 8. Retracting hides from public immediately
    const retractRes = await fetch(`${baseUrl}/api/content-studio/${draftJson.item.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer valid-admin' },
      body: JSON.stringify({ retracted: true, retractionReason: 'Test retraction' }),
    });
    assert.equal(retractRes.status, 200);
    const afterRetractRes = await fetch(`${baseUrl}/api/content-studio?publishedOnly=true&countryCode=VN`);
    const afterRetract = (await afterRetractRes.json()) as { items: { id: string }[] };
    assert.equal(afterRetract.items.some((x) => x.id === draftJson.item.id), false);

    // Cleanup
    await fetch(`${baseUrl}/api/content-studio/${draftJson.item.id}`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer valid-admin' },
    });
  });

  it('exposes read-only /api/vista/geo-hint, editorial persistence status, and /vi /th /id SEO metadata', async () => {
    const geoDefault = await fetch(`${baseUrl}/api/vista/geo-hint`);
    assert.equal(geoDefault.status, 200);
    const geoDefaultJson = (await geoDefault.json()) as { suggestedCountry: string; source: string };
    assert.equal(geoDefaultJson.suggestedCountry, 'VN');

    const geoTh = await fetch(`${baseUrl}/api/vista/geo-hint`, {
      headers: { 'Accept-Language': 'th-TH,th;q=0.9' },
    });
    assert.equal(geoTh.status, 200);
    const geoThJson = (await geoTh.json()) as { suggestedCountry: string; source: string };
    assert.equal(geoThJson.suggestedCountry, 'TH');
    assert.equal(geoThJson.source, 'accept_language');

    const geoId = await fetch(`${baseUrl}/api/vista/geo-hint`, {
      headers: { 'x-vercel-ip-country': 'ID', 'Accept-Language': 'vi-VN' },
    });
    assert.equal(geoId.status, 200);
    const geoIdJson = (await geoId.json()) as { suggestedCountry: string; source: string };
    assert.equal(geoIdJson.suggestedCountry, 'ID');
    assert.equal(geoIdJson.source, 'edge_geo');

    const metaRes = await fetch(`${baseUrl}/api/content-studio/meta`);
    assert.equal(metaRes.status, 200);
    const metaJson = (await metaRes.json()) as {
      persistence?: { mode: string; durable: boolean; itemCount: number };
    };
    assert.ok(metaJson.persistence);
    assert.ok(['redis_rest', 'local_file_store', 'in_memory_only'].includes(metaJson.persistence.mode));
    assert.equal(typeof metaJson.persistence.durable, 'boolean');
    assert.equal(typeof metaJson.persistence.itemCount, 'number');

    // Public read-only verified source registry omits rssUrl
    const regSrcRes = await fetch(`${baseUrl}/api/vista/regional-sources?countryCode=TH`);
    assert.equal(regSrcRes.status, 200);
    const regSrcJson = (await regSrcRes.json()) as {
      sources: { countryCode: string; rssUrl?: string; outlet: string }[];
    };
    assert.ok(regSrcJson.sources.length >= 4);
    assert.ok(regSrcJson.sources.every((s) => s.countryCode === 'TH' && !s.rssUrl));

    // Staff-only regional-feeds, check-duplicates, and ai-draft must remain locked down (401 for guests)
    const staffFeedsUnauth = await fetch(`${baseUrl}/api/content-studio/regional-feeds?countryCode=TH`);
    assert.equal(staffFeedsUnauth.status, 401);
    const dupUnauth = await fetch(`${baseUrl}/api/content-studio/check-duplicates`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ countryCode: 'ID', title: 'Berita uji' }),
    });
    assert.equal(dupUnauth.status, 401);
    const aiDraftUnauth = await fetch(`${baseUrl}/api/content-studio/ai-draft`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ countryCode: 'TH', sources: [] }),
    });
    assert.equal(aiDraftUnauth.status, 401);

    const viSeo = await fetch(`${baseUrl}/api/seo/meta?path=/vi`);
    assert.equal(viSeo.status, 200);
    const viSeoJson = (await viSeo.json()) as { httpStatus: number; canonicalUrl: string };
    assert.equal(viSeoJson.httpStatus, 200);
    assert.equal(viSeoJson.canonicalUrl, 'https://vista24.asia/vi');

    const thSeo = await fetch(`${baseUrl}/api/seo/meta?path=/th`);
    assert.equal(thSeo.status, 200);
    const thSeoJson = (await thSeo.json()) as { httpStatus: number; title: string; canonicalUrl: string };
    assert.equal(thSeoJson.httpStatus, 200);
    assert.ok(thSeoJson.title.includes('ประเทศไทย'));
    assert.equal(thSeoJson.canonicalUrl, 'https://vista24.asia/th');

    const idSeo = await fetch(`${baseUrl}/api/seo/meta?path=/id`);
    assert.equal(idSeo.status, 200);
    const idSeoJson = (await idSeo.json()) as { httpStatus: number; title: string; canonicalUrl: string };
    assert.equal(idSeoJson.httpStatus, 200);
    assert.ok(idSeoJson.title.includes('Indonesia'));
    assert.equal(idSeoJson.canonicalUrl, 'https://vista24.asia/id');
  });
});




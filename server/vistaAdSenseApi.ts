/* -------------------------------------------------------------------------- */
/* VISTA24 Google AdSense Management API v2 Client (Server-Side, Zero Secrets)*/
/* -------------------------------------------------------------------------- */

export type AdSenseDateRange = 'YESTERDAY' | 'LAST_7_DAYS' | 'LAST_30_DAYS' | 'THIS_MONTH';

export interface AdSenseAccountInfo {
  name: string;
  displayName: string;
  state: string;
  timeZone: string;
}

export interface AdSenseDailyRow {
  date: string;
  earnings: number;
  pageViews: number;
  impressions: number;
  pageRpm: number;
  impressionRpm: number;
  ctrPercent: number;
}

export type AdSenseLiveState =
  | 'connected'
  | 'pending_approval'
  | 'zero_revenue';

export interface AdSenseLiveReport {
  status: AdSenseLiveState;
  authSource: 'user_oauth' | 'server_refresh_token';
  dateRange: AdSenseDateRange;
  currencyCode: string;
  account: AdSenseAccountInfo;
  totals: {
    estimatedEarnings: number;
    pageViews: number;
    adImpressions: number;
    pageRpm: number;
    impressionRpm: number;
    ctrPercent: number;
  };
  byDate: AdSenseDailyRow[];
  fetchedAt: string;
  note?: string;
}

export type AdSenseFailureStatus =
  | 'not_connected'
  | 'unauthorized'
  | 'forbidden'
  | 'quota_exceeded'
  | 'account_mismatch'
  | 'unavailable'
  | 'error';

export type AdSenseReportResult =
  | { ok: true; report: AdSenseLiveReport }
  | {
      ok: false;
      httpStatus: number;
      status: AdSenseFailureStatus;
      error: string;
    };

const VALID_DATE_RANGES = new Set<AdSenseDateRange>([
  'YESTERDAY',
  'LAST_7_DAYS',
  'LAST_30_DAYS',
  'THIS_MONTH',
]);

const SAFE_ACCOUNT_NAME_RE = /^accounts\/pub-\d{16}$/;

let cachedRefreshAccessToken: { token: string; expiresAt: number } | null = null;

export function normalizeAdSenseDateRange(raw: unknown): AdSenseDateRange {
  const s = String(raw || 'LAST_30_DAYS').trim().toUpperCase() as AdSenseDateRange;
  return VALID_DATE_RANGES.has(s) ? s : 'LAST_30_DAYS';
}

export function hasServerAdSenseOAuthEnv(): boolean {
  return Boolean(
    process.env.ADSENSE_OAUTH_CLIENT_ID?.trim() &&
      process.env.ADSENSE_OAUTH_CLIENT_SECRET?.trim() &&
      process.env.ADSENSE_OAUTH_REFRESH_TOKEN?.trim(),
  );
}

async function fetchServerRefreshAccessToken(): Promise<string | null> {
  if (!hasServerAdSenseOAuthEnv()) return null;
  if (cachedRefreshAccessToken && Date.now() < cachedRefreshAccessToken.expiresAt) {
    return cachedRefreshAccessToken.token;
  }

  const body = new URLSearchParams({
    client_id: process.env.ADSENSE_OAUTH_CLIENT_ID!.trim(),
    client_secret: process.env.ADSENSE_OAUTH_CLIENT_SECRET!.trim(),
    refresh_token: process.env.ADSENSE_OAUTH_REFRESH_TOKEN!.trim(),
    grant_type: 'refresh_token',
  });

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) {
    throw new Error(`Token exchange failed with HTTP ${res.status}`);
  }
  const json = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!json.access_token) throw new Error('OAuth token response missing access_token');
  const ttlSec = Math.max(120, Number(json.expires_in) || 3600);
  cachedRefreshAccessToken = {
    token: json.access_token,
    expiresAt: Date.now() + (ttlSec - 60) * 1000,
  };
  return json.access_token;
}

function sanitizeErrorMessage(raw: string): string {
  return String(raw || '')
    .replace(/ya29\.[A-Za-z0-9._-]+/g, '[REDACTED]')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .slice(0, 260);
}

function parseGoogleApiError(status: number, body: unknown): {
  status: AdSenseFailureStatus;
  message: string;
} {
  const errMsg = sanitizeErrorMessage(
    body &&
      typeof body === 'object' &&
      'error' in body &&
      typeof (body as { error?: { message?: unknown } }).error?.message === 'string'
      ? String((body as { error: { message: string } }).error.message)
      : `Google AdSense API returned HTTP ${status}`,
  );

  if (status === 401) {
    return {
      status: 'unauthorized',
      message: 'Phiên kết nối Google AdSense đã hết hạn hoặc không hợp lệ. Vui lòng kết nối lại.',
    };
  }
  if (status === 429) {
    return {
      status: 'quota_exceeded',
      message: 'Đã chạm giới hạn quota Google AdSense API (HTTP 429). Vui lòng thử lại sau ít phút.',
    };
  }
  if (status === 403) {
    return {
      status: 'forbidden',
      message: `Không có quyền truy cập AdSense Management API (${errMsg}). Kiểm tra quyền tài khoản và bật AdSense Management API trong Google Cloud Console.`,
    };
  }
  if (status >= 500) {
    return {
      status: 'unavailable',
      message: `Google AdSense Management API tạm thời không phản hồi (HTTP ${status}).`,
    };
  }
  return { status: 'error', message: errMsg };
}

function numCell(val: string | undefined): number {
  const parsed = Number(val);
  return Number.isFinite(parsed) ? parsed : 0;
}

export async function fetchAdSenseLiveReport(options: {
  clientAccessToken?: string | null;
  preferredPublisherId?: string;
  dateRange?: AdSenseDateRange;
}): Promise<AdSenseReportResult> {
  const dateRange = normalizeAdSenseDateRange(options.dateRange);
  let accessToken = (options.clientAccessToken || '').trim();
  let authSource: 'user_oauth' | 'server_refresh_token' = 'user_oauth';

  if (!accessToken && hasServerAdSenseOAuthEnv()) {
    try {
      const exchanged = await fetchServerRefreshAccessToken();
      if (exchanged) {
        accessToken = exchanged;
        authSource = 'server_refresh_token';
      }
    } catch (err) {
      return {
        ok: false,
        httpStatus: 502,
        status: 'error',
        error: err instanceof Error ? err.message : 'Server OAuth token refresh failed',
      };
    }
  }

  if (!accessToken) {
    return {
      ok: false,
      httpStatus: 401,
      status: 'not_connected',
      error:
        'Chưa kết nối tài khoản Google AdSense. Vui lòng bấm "Kết nối Google AdSense" để xem báo cáo thực tế.',
    };
  }

  const authHeaders = {
    Authorization: `Bearer ${accessToken}`,
    Accept: 'application/json',
  };

  try {
    // 1. Discover AdSense account(s)
    const accountsRes = await fetch('https://adsense.googleapis.com/v2/accounts', {
      headers: authHeaders,
      signal: AbortSignal.timeout(10000),
    });
    const accountsJson = (await accountsRes.json().catch(() => null)) as {
      accounts?: { name?: string; displayName?: string; state?: string; timeZone?: { id?: string } }[];
      error?: { message?: string };
    } | null;

    if (!accountsRes.ok) {
      const parsed = parseGoogleApiError(accountsRes.status, accountsJson);
      return { ok: false, httpStatus: accountsRes.status, status: parsed.status, error: parsed.message };
    }

    const accounts = Array.isArray(accountsJson?.accounts) ? accountsJson!.accounts : [];
    const envAccountId = (process.env.ADSENSE_ACCOUNT_ID || '').trim();
    const normalizedEnvAccount = envAccountId
      ? envAccountId.startsWith('accounts/')
        ? envAccountId
        : `accounts/${envAccountId.replace(/^ca-/, '')}`
      : '';
    const expectedPubSuffix = (options.preferredPublisherId || '').replace(/^ca-/, '').trim();
    const expectedAccountName = normalizedEnvAccount || (expectedPubSuffix ? `accounts/${expectedPubSuffix}` : '');

    if (!expectedAccountName || !SAFE_ACCOUNT_NAME_RE.test(expectedAccountName)) {
      return {
        ok: false,
        httpStatus: 400,
        status: 'account_mismatch',
        error: 'Chưa cấu hình Publisher ID / ADSENSE_ACCOUNT_ID hợp lệ để xác minh quyền sở hữu tài khoản AdSense.',
      };
    }

    // Strict ownership verification: NEVER silently fall back to accounts[0]
    const selected = accounts.find((a) => a.name === expectedAccountName);

    if (!selected?.name || !SAFE_ACCOUNT_NAME_RE.test(selected.name)) {
      const foundList = accounts
        .map((a) => a.name)
        .filter((n): n is string => typeof n === 'string' && SAFE_ACCOUNT_NAME_RE.test(n))
        .slice(0, 3)
        .join(', ');
      return {
        ok: false,
        httpStatus: 403,
        status: 'account_mismatch',
        error: foundList
          ? `Tài khoản Google này không sở hữu ${expectedAccountName} (chỉ tìm thấy: ${foundList}). Đã chặn fallback sang tài khoản khác để bảo vệ tính toàn vẹn báo cáo.`
          : `Tài khoản Google này chưa có quyền truy cập ${expectedAccountName}. Hãy đăng nhập bằng email quản trị AdSense chính thức.`,
      };
    }

    const accountInfo: AdSenseAccountInfo = {
      name: selected.name,
      displayName: String(selected.displayName || selected.name),
      state: String(selected.state || 'UNKNOWN'),
      timeZone: String(selected.timeZone?.id || 'UTC'),
    };

    const normalizedState = accountInfo.state.toUpperCase();
    const isPendingApproval =
      normalizedState === 'GETTING_READY' ||
      normalizedState === 'NEEDS_ATTENTION' ||
      normalizedState === 'PENDING' ||
      normalizedState === 'REQUIRES_REVIEW';

    if (isPendingApproval) {
      return {
        ok: true,
        report: {
          status: 'pending_approval',
          authSource,
          dateRange,
          currencyCode: 'USD',
          account: accountInfo,
          totals: {
            estimatedEarnings: 0,
            pageViews: 0,
            adImpressions: 0,
            pageRpm: 0,
            impressionRpm: 0,
            ctrPercent: 0,
          },
          byDate: [],
          fetchedAt: new Date().toISOString(),
          note: `Tài khoản AdSense ${accountInfo.name} đang ở trạng thái ${accountInfo.state} (chưa sẵn sàng phát sinh doanh thu).`,
        },
      };
    }

    // 2. Generate verified report from AdSense Management API v2
    const params = new URLSearchParams({ dateRange });
    const metrics = [
      'ESTIMATED_EARNINGS',
      'PAGE_VIEWS',
      'IMPRESSIONS',
      'PAGE_VIEWS_RPM',
      'IMPRESSIONS_RPM',
      'PAGE_VIEWS_CTR',
    ];
    for (const m of metrics) params.append('metrics', m);
    params.append('dimensions', 'DATE');

    const reportUrl = `https://adsense.googleapis.com/v2/${selected.name}/reports:generate?${params.toString()}`;
    const reportRes = await fetch(reportUrl, {
      headers: authHeaders,
      signal: AbortSignal.timeout(10000),
    });
    const reportJson = (await reportRes.json().catch(() => null)) as {
      headers?: { name?: string; currencyCode?: string }[];
      rows?: { cells?: { value?: string }[] }[];
      totals?: { cells?: { value?: string }[] };
      error?: { message?: string };
    } | null;

    if (!reportRes.ok) {
      const parsed = parseGoogleApiError(reportRes.status, reportJson);
      return { ok: false, httpStatus: reportRes.status, status: parsed.status, error: parsed.message };
    }

    const headers = Array.isArray(reportJson?.headers) ? reportJson!.headers : [];
    const colIndex = (name: string) => headers.findIndex((h) => h.name === name);
    const earningsHeader = headers.find((h) => h.name === 'ESTIMATED_EARNINGS');
    const currencyCode = String(earningsHeader?.currencyCode || 'USD');

    const idxDate = colIndex('DATE');
    const idxEarnings = colIndex('ESTIMATED_EARNINGS');
    const idxPageViews = colIndex('PAGE_VIEWS');
    const idxImpressions = colIndex('IMPRESSIONS');
    const idxPageRpm = colIndex('PAGE_VIEWS_RPM');
    const idxImpRpm = colIndex('IMPRESSIONS_RPM');
    const idxCtr = colIndex('PAGE_VIEWS_CTR');

    const rawRows = Array.isArray(reportJson?.rows) ? reportJson!.rows : [];
    const byDate: AdSenseDailyRow[] = rawRows.slice(-60).map((row) => {
      const cells = Array.isArray(row.cells) ? row.cells : [];
      return {
        date: idxDate >= 0 ? String(cells[idxDate]?.value || '') : '',
        earnings: idxEarnings >= 0 ? numCell(cells[idxEarnings]?.value) : 0,
        pageViews: idxPageViews >= 0 ? Math.round(numCell(cells[idxPageViews]?.value)) : 0,
        impressions: idxImpressions >= 0 ? Math.round(numCell(cells[idxImpressions]?.value)) : 0,
        pageRpm: idxPageRpm >= 0 ? numCell(cells[idxPageRpm]?.value) : 0,
        impressionRpm: idxImpRpm >= 0 ? numCell(cells[idxImpRpm]?.value) : 0,
        ctrPercent: idxCtr >= 0 ? Number((numCell(cells[idxCtr]?.value) * 100).toFixed(2)) : 0,
      };
    });

    const totalCells = Array.isArray(reportJson?.totals?.cells) ? reportJson!.totals!.cells : [];
    const hasTotals = totalCells.length > 0;
    const sumEarnings = byDate.reduce((a, r) => a + r.earnings, 0);
    const sumViews = byDate.reduce((a, r) => a + r.pageViews, 0);
    const sumImp = byDate.reduce((a, r) => a + r.impressions, 0);

    const totals = {
      estimatedEarnings:
        hasTotals && idxEarnings >= 0 ? numCell(totalCells[idxEarnings]?.value) : Number(sumEarnings.toFixed(2)),
      pageViews:
        hasTotals && idxPageViews >= 0 ? Math.round(numCell(totalCells[idxPageViews]?.value)) : sumViews,
      adImpressions:
        hasTotals && idxImpressions >= 0 ? Math.round(numCell(totalCells[idxImpressions]?.value)) : sumImp,
      pageRpm:
        hasTotals && idxPageRpm >= 0
          ? numCell(totalCells[idxPageRpm]?.value)
          : sumViews > 0
            ? Number(((sumEarnings / sumViews) * 1000).toFixed(2))
            : 0,
      impressionRpm:
        hasTotals && idxImpRpm >= 0
          ? numCell(totalCells[idxImpRpm]?.value)
          : sumImp > 0
            ? Number(((sumEarnings / sumImp) * 1000).toFixed(2))
            : 0,
      ctrPercent:
        hasTotals && idxCtr >= 0
          ? Number((numCell(totalCells[idxCtr]?.value) * 100).toFixed(2))
          : 0,
    };

    const finalStatus: AdSenseLiveState =
      totals.adImpressions === 0 && totals.estimatedEarnings === 0 ? 'zero_revenue' : 'connected';

    return {
      ok: true,
      report: {
        status: finalStatus,
        authSource,
        dateRange,
        currencyCode,
        account: accountInfo,
        totals,
        byDate,
        fetchedAt: new Date().toISOString(),
        ...(finalStatus === 'zero_revenue'
          ? { note: 'Đã xác minh tài khoản AdSense nhưng chưa ghi nhận lượt hiển thị hoặc doanh thu trong giai đoạn này.' }
          : {}),
      },
    };
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'TimeoutError';
    return {
      ok: false,
      httpStatus: isTimeout ? 504 : 502,
      status: 'unavailable',
      error: isTimeout
        ? 'Google AdSense API phản hồi quá lâu (timeout 10s). Vui lòng thử lại.'
        : sanitizeErrorMessage(
            err instanceof Error
              ? err.message
              : 'Failed to reach Google AdSense Management API',
          ),
    };
  }
}

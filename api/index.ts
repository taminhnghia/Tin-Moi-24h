import type { IncomingMessage, ServerResponse } from 'http';
import { createApiApp } from '../server/apiApp.js';
import { sanitizeInternalRoutePath } from '../server/vistaCore.js';

type ExpressHandler = ReturnType<typeof createApiApp>;

let cachedApp: ExpressHandler | null = null;
let initError: unknown = null;

function getApp(): ExpressHandler {
  if (cachedApp) return cachedApp;
  if (initError) throw initError;
  try {
    cachedApp = createApiApp({ isServerless: true });
    return cachedApp;
  } catch (err) {
    initError = err;
    throw err;
  }
}

function sendJsonError(
  res: ServerResponse,
  status: number,
  code: string,
  message: string,
): void {
  if (res.headersSent || res.writableEnded) return;
  try {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.end(JSON.stringify({ ok: false, error: message, code }));
  } catch {
    // response socket already closed
  }
}

function normalizeServerlessUrl(rawUrl: string | undefined): string {
  if (!rawUrl) return '/api/health';
  try {
    const parsed = new URL(rawUrl, 'http://localhost');
    const route = parsed.searchParams.get('__route');
    if (route !== null) {
      parsed.searchParams.delete('__route');
      const normalizedRoute = sanitizeInternalRoutePath(route);
      const remainingQs = parsed.searchParams.toString();
      return remainingQs ? `${normalizedRoute}?${remainingQs}` : normalizedRoute;
    }
    if (parsed.pathname === '/api' || parsed.pathname === '/api/') {
      return `/api/health${parsed.search}`;
    }
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return '/api/health';
  }
}

export default function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    req.url = normalizeServerlessUrl(req.url);
    const app = getApp();
    return app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
  } catch (err) {
    console.error(
      JSON.stringify({
        ts: new Date().toISOString(),
        level: 'error',
        scope: 'vercel-serverless-handler',
        message: err instanceof Error ? err.message : 'Unhandled serverless invocation error',
      }),
    );
    sendJsonError(
      res,
      500,
      'SERVERLESS_INTERNAL_ERROR',
      'Máy chủ API gặp sự cố nội bộ. Vui lòng thử lại sau.',
    );
  }
}

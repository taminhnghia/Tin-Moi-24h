import type { IncomingMessage, ServerResponse } from 'http';
import { createApiApp } from '../server/apiApp.js';
import { sanitizeInternalRoutePath } from '../server/vistaCore.js';

const app = createApiApp({ isServerless: true });

export default function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.url) {
    const parsed = new URL(req.url, 'http://localhost');
    const route = parsed.searchParams.get('__route');
    if (route) {
      parsed.searchParams.delete('__route');
      const normalizedRoute = sanitizeInternalRoutePath(route);
      const remainingQs = parsed.searchParams.toString();
      req.url = remainingQs ? `${normalizedRoute}?${remainingQs}` : normalizedRoute;
    }
  }
  return app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
}

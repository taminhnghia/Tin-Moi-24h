import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { createApiApp, fetchLiveVietnameseFeeds } from './server/apiApp.js';
import { getDemoRobotsHeader } from './server/vistaDemoMode.js';
import { runRetentionCleanup } from './server/vistaPersistence.js';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = createApiApp();
  app.use((_req, res, next) => {
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    const demoRobots = getDemoRobotsHeader();
    if (demoRobots) {
      res.setHeader('X-Robots-Tag', demoRobots);
    }
    next();
  });

  // Pre-warm live Vietnamese RSS cache asynchronously at boot so first visitor gets instant response
  void fetchLiveVietnameseFeeds().catch(() => {
    // Will retry on request or periodic timer
  });

  // Periodic background RSS refresh (every 8 minutes, unref'd)
  const refreshTimer = setInterval(() => {
    fetchLiveVietnameseFeeds().catch(() => {
      // Keep previous cache on transient background fetch error
    });
  }, 8 * 60 * 1000);
  refreshTimer.unref();

  // Periodic retention cleanup (every 6 hours, unref'd so process exits cleanly)
  const retentionTimer = setInterval(() => {
    runRetentionCleanup();
  }, 6 * 60 * 60 * 1000);
  retentionTimer.unref();

  const httpServer = http.createServer(app);

  // Mount Vite middleware in dev or static dist in production
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const assetsDir = path.join(distDir, 'assets');
    // Hashed Vite assets can be cached forever safely
    app.use(
      '/assets',
      express.static(assetsDir, {
        maxAge: '1y',
        immutable: true,
        etag: true,
      })
    );
    app.use(
      express.static(distDir, {
        maxAge: '1d',
        etag: true,
        setHeaders(res, filePath) {
          if (filePath.endsWith('index.html') || filePath.endsWith('sw.js')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', async (req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (!fs.existsSync(indexFile)) {
        return res.status(404).send('Build output not found. Run npm run build first.');
      }
      try {
        const htmlRaw = fs.readFileSync(indexFile, 'utf8');
        const { resolveSsrMeta } = await import('./server/apiApp.js');
        const meta = await resolveSsrMeta(req.path, process.env.APP_URL || 'https://vista24.asia');
        const esc = (v: string) =>
          String(v || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
        let html = htmlRaw
          .replace(/<title>[^<]*<\/title>/i, `<title>${esc(meta.title)}</title>`)
          .replace(
            /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
            `<meta name="description" content="${esc(meta.description)}" />`,
          )
          .replace(
            /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
            `<link rel="canonical" href="${esc(meta.canonicalUrl)}" />`,
          )
          .replace(
            /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i,
            `<meta property="og:type" content="${meta.ogType}" />`,
          )
          .replace(
            /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
            `<meta property="og:url" content="${esc(meta.canonicalUrl)}" />`,
          )
          .replace(
            /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
            `<meta property="og:title" content="${esc(meta.title)}" />`,
          )
          .replace(
            /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
            `<meta property="og:description" content="${esc(meta.description)}" />`,
          )
          .replace(
            /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
            `<meta property="og:image" content="${esc(meta.imageUrl)}" />`,
          );
        const gscToken = String(
          process.env.GSC_VERIFICATION ||
            process.env.VITE_GSC_VERIFICATION ||
            'zJzxUqkpa9i20u5WUaAcJXFrh1z3ixDC0KbbQtRh6Ws',
        ).trim();
        if (gscToken) {
          if (/<meta\s+name="google-site-verification"/i.test(html)) {
            html = html.replace(
              /<meta\s+name="google-site-verification"\s+content="[^"]*"\s*\/?>/i,
              `<meta name="google-site-verification" content="${esc(gscToken)}" />`,
            );
          } else {
            html = html.replace(
              '</head>',
              `<meta name="google-site-verification" content="${esc(gscToken)}" /></head>`,
            );
          }
        }
        if (meta.jsonLd) {
          html = html.replace(
            '</head>',
            `<script type="application/ld+json">${JSON.stringify(meta.jsonLd).replace(/</g, '\\u003c')}</script></head>`,
          );
        }
        if (meta.noscriptHtml) {
          html = html.replace('<div id="root"></div>', `<div id="root"></div><noscript>${meta.noscriptHtml}</noscript>`);
        }
        const demoRobots = getDemoRobotsHeader();
        if (demoRobots) {
          if (/<meta\s+name="robots"/i.test(html)) {
            html = html.replace(
              /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
              `<meta name="robots" content="${demoRobots}" />`,
            );
          } else {
            html = html.replace('</head>', `<meta name="robots" content="${demoRobots}" /></head>`);
          }
          res.setHeader('X-Robots-Tag', demoRobots);
        }
        res.setHeader('Cache-Control', 'no-cache');
        return res.status(meta.httpStatus).type('text/html; charset=utf-8').send(html);
      } catch {
        res.setHeader('Cache-Control', 'no-cache');
        return res.sendFile(indexFile);
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`VISTA24 server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start VISTA24 server:', err);
  process.exit(1);
});

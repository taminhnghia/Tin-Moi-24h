import { getConsentSnapshot, readAnalyticsConsent } from './consent';

const VISITOR_FLAG_KEY = 'tm24_visitor_seen_v1';
const VISITOR_ID_KEY = 'tm24_anon_vid_v1';
const SESSION_ID_KEY = 'tm24_anon_sid_v1';
const GA4_LOADED_ATTR = 'data-vista24-ga4';

function getGa4MeasurementId(): string {
  try {
    const raw = (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_GA4_MEASUREMENT_ID;
    const cleaned = String(raw || '').trim();
    return /^G-[A-Z0-9]{6,14}$/i.test(cleaned) ? cleaned : '';
  } catch {
    return '';
  }
}

export function isGa4Configured(): boolean {
  return Boolean(getGa4MeasurementId());
}

function getOrCreateAnonId(storage: Storage | null, key: string): string {
  if (!storage) return '';
  try {
    const existing = storage.getItem(key);
    if (existing && existing.length >= 8) return existing;
    const next = `id_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    storage.setItem(key, next);
    return next;
  } catch {
    return '';
  }
}

function makeEventId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function detectDeviceCategory(): 'desktop' | 'mobile' | 'tablet' {
  if (typeof window === 'undefined') return 'desktop';
  const w = window.innerWidth;
  if (w < 640) return 'mobile';
  if (w < 1024) return 'tablet';
  return 'desktop';
}

/**
 * Loads GA4 strictly once and only when VITE_GA4_MEASUREMENT_ID is valid
 * and the user has explicitly granted analytics consent.
 */
export function ensureGa4LoadedWithConsent(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  const measurementId = getGa4MeasurementId();
  if (!measurementId) return false;

  // Initialize Consent Mode v2 defaults once before loading gtag.js
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    window.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer!.push(arguments);
    };
    const snap = getConsentSnapshot();
    window.gtag('consent', 'default', {
      ad_storage: snap.ads === 'all' ? 'granted' : 'denied',
      ad_user_data: snap.ads === 'all' ? 'granted' : 'denied',
      ad_personalization: snap.ads === 'all' ? 'granted' : 'denied',
      analytics_storage: snap.analytics ? 'granted' : 'denied',
      wait_for_update: 500,
    });
  }

  if (!readAnalyticsConsent()) return false;

  const existing = document.querySelector(`script[${GA4_LOADED_ATTR}="true"]`);
  if (existing) return true;

  const script = document.createElement('script');
  script.async = true;
  script.setAttribute(GA4_LOADED_ATTR, 'true');
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
  document.head.appendChild(script);

  window.gtag('js', new Date());
  window.gtag('config', measurementId, {
    anonymize_ip: true,
    send_page_view: false,
  });
  return true;
}

function detectReturningVisitor(): boolean {
  try {
    const seen = window.localStorage.getItem(VISITOR_FLAG_KEY);
    if (seen === '1') return true;
    window.localStorage.setItem(VISITOR_FLAG_KEY, '1');
    return false;
  } catch {
    return false;
  }
}

function detectChannel(): 'direct' | 'search' | 'social' | 'referral' {
  try {
    const ref = document.referrer;
    if (!ref) return 'direct';
    const host = new URL(ref).hostname.toLowerCase();
    if (host === window.location.hostname.toLowerCase()) return 'direct';
    if (/(google|bing|duckduckgo|yahoo|coccoc)\./i.test(host)) return 'search';
    if (/(facebook|fb|t\.co|x\.com|twitter|linkedin|zalo|threads|instagram|tiktok|reddit)\./i.test(host)) {
      return 'social';
    }
    return 'referral';
  } catch {
    return 'direct';
  }
}

function sendFirstPartyEvent(payload: {
  type: 'page_view' | 'article_read' | 'reading_complete' | 'search' | 'newsletter_signup';
  path?: string;
  articleId?: string;
  title?: string;
  category?: string;
  query?: string;
  engagementSec?: number;
  completionPct?: number;
}): void {
  if (typeof window === 'undefined') return;
  if (!readAnalyticsConsent()) return;

  const body = JSON.stringify({
    ...payload,
    eventId: makeEventId(payload.type),
    visitorHash: getOrCreateAnonId(window.localStorage, VISITOR_ID_KEY),
    sessionId: getOrCreateAnonId(window.sessionStorage, SESSION_ID_KEY),
    device: detectDeviceCategory(),
    channel: detectChannel(),
    returning: detectReturningVisitor(),
  });

  try {
    if (navigator.sendBeacon) {
      const blob = new Blob([body], { type: 'application/json' });
      if (navigator.sendBeacon('/api/vista/analytics/event', blob)) return;
    }
  } catch {
    // fallback to fetch
  }
  void fetch('/api/vista/analytics/event', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    keepalive: true,
  }).catch(() => {
    // ignore offline/network errors
  });
}

export function trackPageView(path: string, title?: string): void {
  if (!readAnalyticsConsent()) return;
  if (ensureGa4LoadedWithConsent() && typeof window.gtag === 'function') {
    window.gtag('event', 'page_view', {
      page_path: path.slice(0, 200),
      page_title: String(title || document.title || '').slice(0, 140),
    });
  }
  sendFirstPartyEvent({ type: 'page_view', path: path.slice(0, 200) });
}

export function trackArticleRead(params: {
  articleId: string;
  title: string;
  category: string;
  engagementSec?: number;
}): void {
  if (!readAnalyticsConsent()) return;
  if (ensureGa4LoadedWithConsent() && typeof window.gtag === 'function') {
    window.gtag('event', 'article_read', {
      article_id: params.articleId.slice(0, 100),
      content_category: params.category.slice(0, 40),
    });
  }
  sendFirstPartyEvent({
    type: 'article_read',
    articleId: params.articleId.slice(0, 100),
    title: params.title.slice(0, 160),
    category: params.category.slice(0, 40),
    engagementSec: Math.max(0, Math.min(3600, Math.round(params.engagementSec || 0))),
  });
}

export function trackReadingComplete(articleId: string, completionPct = 100): void {
  if (!readAnalyticsConsent()) return;
  sendFirstPartyEvent({
    type: 'reading_complete',
    articleId: articleId.slice(0, 100),
    completionPct: Math.max(0, Math.min(100, Math.round(completionPct))),
  });
}

export function trackNewsletterSignup(): void {
  if (!readAnalyticsConsent()) return;
  sendFirstPartyEvent({ type: 'newsletter_signup' });
}

export function trackSearchQuery(query: string): void {
  const clean = query.trim().slice(0, 80);
  if (clean.length < 2 || !readAnalyticsConsent()) return;
  if (ensureGa4LoadedWithConsent() && typeof window.gtag === 'function') {
    window.gtag('event', 'search', { search_term: clean });
  }
  sendFirstPartyEvent({ type: 'search', query: clean });
}

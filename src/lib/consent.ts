import { useEffect, useState } from 'react';
import {
  CONSENT_STORAGE_KEY,
  hasAdConsent,
  readConsentChoice,
  writeConsentChoice,
  type ConsentChoice,
} from './monetization';

export const ANALYTICS_CONSENT_KEY = 'tm24_consent_analytics';
export const CONSENT_OPEN_EVENT = 'vista24:open-consent';
export const CONSENT_CHANGED_EVENT = 'vista24:consent-changed';

export interface ConsentSnapshot {
  ads: ConsentChoice;
  analytics: boolean;
  adsAllowed: boolean;
  certifiedCmpDetected: boolean;
  updatedAt: string;
}

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    __tcfapi?: (...args: unknown[]) => void;
  }
}

export function isCertifiedCmpDetected(): boolean {
  if (typeof window === 'undefined') return false;
  return typeof window.__tcfapi === 'function';
}

export function readAnalyticsConsent(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(ANALYTICS_CONSENT_KEY) === 'true';
  } catch {
    return false;
  }
}

export function getConsentSnapshot(): ConsentSnapshot {
  const ads = readConsentChoice();
  const analytics = readAnalyticsConsent();
  return {
    ads,
    analytics,
    adsAllowed: hasAdConsent(ads),
    certifiedCmpDetected: isCertifiedCmpDetected(),
    updatedAt: typeof window !== 'undefined' ? String(window.localStorage.getItem(`${CONSENT_STORAGE_KEY}_at`) || '') : '',
  };
}

function pushGtagConsentUpdate(ads: ConsentChoice, analytics: boolean): void {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function') return;
  const adGranted = ads === 'all' ? 'granted' : 'denied';
  const adUserData = ads === 'all' ? 'granted' : 'denied';
  const adPersonalization = ads === 'all' ? 'granted' : 'denied';
  const analyticsStorage = analytics ? 'granted' : 'denied';
  window.gtag('consent', 'update', {
    ad_storage: adGranted,
    ad_user_data: adUserData,
    ad_personalization: adPersonalization,
    analytics_storage: analyticsStorage,
  });
}

function emitConsentChanged(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(CONSENT_CHANGED_EVENT, { detail: getConsentSnapshot() }));
}

export function setConsentChoices(next: { ads: Exclude<ConsentChoice, 'unset'>; analytics: boolean }): void {
  if (typeof window === 'undefined') return;
  writeConsentChoice(next.ads);
  try {
    window.localStorage.setItem(ANALYTICS_CONSENT_KEY, String(Boolean(next.analytics)));
    window.localStorage.setItem(`${CONSENT_STORAGE_KEY}_at`, new Date().toISOString());
  } catch {
    // ignore storage quota errors
  }
  pushGtagConsentUpdate(next.ads, Boolean(next.analytics));
  emitConsentChanged();
}

export function setAnalyticsConsentOnly(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ANALYTICS_CONSENT_KEY, String(Boolean(enabled)));
    window.localStorage.setItem(`${CONSENT_STORAGE_KEY}_at`, new Date().toISOString());
  } catch {
    // ignore
  }
  pushGtagConsentUpdate(readConsentChoice(), Boolean(enabled));
  emitConsentChanged();
}

export function withdrawAllConsent(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, 'rejected');
    window.localStorage.setItem(ANALYTICS_CONSENT_KEY, 'false');
    window.localStorage.setItem(`${CONSENT_STORAGE_KEY}_at`, new Date().toISOString());
  } catch {
    // ignore
  }
  pushGtagConsentUpdate('rejected', false);
  emitConsentChanged();
}

export function resetConsentToUnset(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(CONSENT_STORAGE_KEY);
    window.localStorage.removeItem(ANALYTICS_CONSENT_KEY);
    window.localStorage.removeItem(`${CONSENT_STORAGE_KEY}_at`);
  } catch {
    // ignore
  }
  pushGtagConsentUpdate('unset', false);
  emitConsentChanged();
}

export function openConsentPreferences(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(CONSENT_OPEN_EVENT));
}

export function useConsentState(): ConsentSnapshot {
  const [snapshot, setSnapshot] = useState<ConsentSnapshot>(() => getConsentSnapshot());

  useEffect(() => {
    const sync = () => setSnapshot(getConsentSnapshot());
    sync();
    window.addEventListener(CONSENT_CHANGED_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(CONSENT_CHANGED_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return snapshot;
}

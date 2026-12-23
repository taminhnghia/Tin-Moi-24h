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

export interface TcfConsentState {
  tcfApiPresent: boolean;
  gdprApplies: boolean | null;
  eventStatus: string | null;
  purpose1Storage: boolean | null;
  cmpId: number | null;
  /** Strictly true only when an actual TCF v2.2 event confirms consent (never mere API presence!) */
  hasValidTcfSignal: boolean;
}

export interface ConsentSnapshot {
  ads: ConsentChoice;
  analytics: boolean;
  adsAllowed: boolean;
  certifiedCmpDetected: boolean;
  tcf: TcfConsentState;
  storageAvailable: boolean;
  updatedAt: string;
}

interface TcfEventData {
  eventStatus?: string;
  gdprApplies?: boolean;
  cmpId?: number;
  purpose?: {
    consents?: Record<string, boolean>;
  };
}

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    __tcfapi?: (
      command: string,
      version: number,
      callback: (tcData: TcfEventData | null, success: boolean) => void,
      parameter?: unknown,
    ) => void;
  }
}

let lastTcfState: TcfConsentState = {
  tcfApiPresent: false,
  gdprApplies: null,
  eventStatus: null,
  purpose1Storage: null,
  cmpId: null,
  hasValidTcfSignal: false,
};
let tcfListenerAttached = false;

export function isStorageWritable(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const key = '__vista24_storage_test__';
    window.localStorage.setItem(key, '1');
    window.localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function isCertifiedCmpDetected(): boolean {
  if (typeof window === 'undefined') return false;
  return typeof window.__tcfapi === 'function';
}

export function shouldSuppressBuiltInBanner(): boolean {
  if (typeof window === 'undefined') return false;
  // Avoid displaying duplicate consent banners when Google Funding Choices script is actively loaded
  const hasFcScript = Boolean(document.querySelector('script[data-vista24-cmp="true"]'));
  return hasFcScript && lastTcfState.hasValidTcfSignal;
}

export function attachTcfEventListener(): void {
  if (typeof window === 'undefined' || tcfListenerAttached) return;
  if (typeof window.__tcfapi !== 'function') return;
  tcfListenerAttached = true;
  try {
    window.__tcfapi('addEventListener', 2, (tcData, success) => {
      if (!success || !tcData) return;
      const gdprApplies = typeof tcData.gdprApplies === 'boolean' ? tcData.gdprApplies : null;
      const purpose1 = tcData.purpose?.consents?.['1'];
      const hasValidSignal =
        (tcData.eventStatus === 'tcloaded' || tcData.eventStatus === 'useractioncomplete') &&
        (gdprApplies === false || purpose1 === true);
      lastTcfState = {
        tcfApiPresent: true,
        gdprApplies,
        eventStatus: tcData.eventStatus || null,
        purpose1Storage: typeof purpose1 === 'boolean' ? purpose1 : null,
        cmpId: typeof tcData.cmpId === 'number' ? tcData.cmpId : null,
        hasValidTcfSignal: hasValidSignal,
      };
      emitConsentChanged();
    });
  } catch {
    // Graceful degradation if a malformed CMP stub throws
  }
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
  const tcfApiPresent = isCertifiedCmpDetected();
  let updatedAt = '';
  try {
    updatedAt =
      typeof window !== 'undefined'
        ? String(window.localStorage.getItem(`${CONSENT_STORAGE_KEY}_at`) || '')
        : '';
  } catch {
    updatedAt = '';
  }
  const tcf: TcfConsentState = { ...lastTcfState, tcfApiPresent };
  // Strict gating: never grant ads solely because __tcfapi exists!
  // Either the user explicitly accepted via our local choice OR a real TCF v2.2 event explicitly authorized purpose 1 (or gdprApplies=false).
  const adsAllowed =
    ads === 'rejected'
      ? false
      : hasAdConsent(ads) || (tcfApiPresent && tcf.hasValidTcfSignal);

  return {
    ads,
    analytics,
    adsAllowed,
    certifiedCmpDetected: tcfApiPresent,
    tcf,
    storageAvailable: isStorageWritable(),
    updatedAt,
  };
}

function pushGtagConsentUpdate(ads: ConsentChoice, analytics: boolean): void {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function') return;
  const adGranted = ads === 'all' ? 'granted' : 'denied';
  const analyticsStorage = analytics ? 'granted' : 'denied';
  window.gtag('consent', 'update', {
    ad_storage: adGranted,
    ad_user_data: adGranted,
    ad_personalization: adGranted,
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
    attachTcfEventListener();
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

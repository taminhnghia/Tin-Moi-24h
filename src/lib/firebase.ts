import { initializeApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type UserCredential,
} from 'firebase/auth';
import {
  doc,
  type Firestore,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const REDIRECT_PENDING_KEY = 'tm24_auth_redirect_pending';
const PREFER_POPUP_KEY = 'tm24_auth_prefer_popup';

function resolveAuthDomain(): string {
  const customDomain = (import.meta.env.VITE_FIREBASE_CUSTOM_AUTH_DOMAIN || '').trim();
  if (
    customDomain &&
    typeof window !== 'undefined' &&
    window.location.hostname.toLowerCase() === customDomain.toLowerCase()
  ) {
    return customDomain;
  }
  return firebaseConfig.authDomain;
}

const resolvedFirebaseConfig = {
  ...firebaseConfig,
  authDomain: resolveAuthDomain(),
};

const app = initializeApp(resolvedFirebaseConfig);

function createResilientFirestore(): Firestore {
  const dbId = firebaseConfig.firestoreDatabaseId;
  // Force HTTP long-polling so proxies, firewalls, and preview iframes never stall
  // Firestore WebChannel streams into a 10s "client is offline" timeout.
  try {
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      dbId
    );
  } catch {
    try {
      return initializeFirestore(
        app,
        {
          experimentalForceLongPolling: true,
          localCache: memoryLocalCache(),
        },
        dbId
      );
    } catch {
      return getFirestore(app, dbId);
    }
  }
}

export const db = createResilientFirestore();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function getFirebaseErrorCode(err: unknown): string {
  return typeof err === 'object' && err !== null && 'code' in err
    ? String((err as { code: unknown }).code)
    : '';
}

function formatAuthError(err: unknown): Error {
  const code = getFirebaseErrorCode(err);
  if (code === 'auth/unauthorized-domain') {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'tin-moi-24h.vercel.app';
    return new Error(
      `Tên miền "${host}" chưa được cấp phép đăng nhập Google SSO trong Firebase Console. Vui lòng vào Firebase Console (gen-lang-client-0963983235) → Authentication → Settings → Authorized domains → thêm "${host}".`
    );
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return new Error('Bạn đã đóng cửa sổ đăng nhập Google trước khi hoàn tất.');
  }
  if (code === 'auth/network-request-failed') {
    return new Error('Kết nối mạng bị gián đoạn khi đăng nhập. Vui lòng thử lại.');
  }
  return err instanceof Error ? err : new Error('Đăng nhập Google không thành công.');
}

export function isEmbeddedIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function isInAppWebView(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /FBAN|FBAV|FB_IAB|Instagram|Zalo|Line\/|BytedanceWebview|musical_ly|Snapchat|Twitter|MicroMessenger/i.test(
    ua
  );
}

export function isMobileOrStandaloneBrowser(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const mobileUa = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(ua);
  const standalone =
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  return mobileUa || standalone;
}

export function hasPendingRedirectSignIn(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = sessionStorage.getItem(REDIRECT_PENDING_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    return Number.isFinite(ts) && Date.now() - ts < 3 * 60 * 1000;
  } catch {
    return false;
  }
}

export type RedirectSignInOutcome =
  | { status: 'signed_in'; credential: UserCredential }
  | { status: 'partitioned_fallback' }
  | { status: 'error'; message: string }
  | { status: 'none' };

export async function completeGoogleRedirectSignIn(): Promise<RedirectSignInOutcome> {
  const wasPending = hasPendingRedirectSignIn();
  try {
    const result = await getRedirectResult(auth);
    if (result?.user) {
      try {
        sessionStorage.removeItem(REDIRECT_PENDING_KEY);
        sessionStorage.removeItem(PREFER_POPUP_KEY);
      } catch {
        // Ignore storage errors
      }
      return { status: 'signed_in', credential: result };
    }
    if (wasPending) {
      try {
        sessionStorage.removeItem(REDIRECT_PENDING_KEY);
      } catch {
        // Ignore
      }
      // Wait briefly for auth state restoration before declaring storage-partition fallback
      if (!auth.currentUser) {
        try {
          sessionStorage.setItem(PREFER_POPUP_KEY, '1');
        } catch {
          // Ignore
        }
        return { status: 'partitioned_fallback' };
      }
    }
    return { status: 'none' };
  } catch (err) {
    try {
      sessionStorage.removeItem(REDIRECT_PENDING_KEY);
    } catch {
      // Ignore
    }
    return { status: 'error', message: formatAuthError(err).message };
  }
}

export async function signInWithGoogle(): Promise<UserCredential | null> {
  if (isInAppWebView()) {
    throw new Error(
      'Trình duyệt tích hợp (Zalo/Facebook/Messenger) chặn đăng nhập Google. Hãy bấm nút ⋯ ở góc trên và chọn "Mở bằng Chrome / Safari".'
    );
  }

  const embedded = isEmbeddedIframe();
  const mobile = isMobileOrStandaloneBrowser();
  let preferPopupOnMobile = false;
  try {
    preferPopupOnMobile = sessionStorage.getItem(PREFER_POPUP_KEY) === '1';
  } catch {
    preferPopupOnMobile = false;
  }

  // On top-level Mobile Chrome / Safari / PWA standalone, use full-page redirect first
  // so mobile browsers never freeze on a blank white __/auth/handler popup tab.
  if (mobile && !embedded && !preferPopupOnMobile) {
    try {
      sessionStorage.setItem(REDIRECT_PENDING_KEY, String(Date.now()));
    } catch {
      // Ignore storage errors
    }
    try {
      await signInWithRedirect(auth, googleProvider);
      return null;
    } catch (err) {
      try {
        sessionStorage.removeItem(REDIRECT_PENDING_KEY);
      } catch {
        // Ignore
      }
      throw formatAuthError(err);
    }
  }

  // Desktop, AI Studio embedded iframe, or explicit mobile popup fallback
  try {
    const res = await signInWithPopup(auth, googleProvider);
    try {
      sessionStorage.removeItem(PREFER_POPUP_KEY);
      sessionStorage.removeItem(REDIRECT_PENDING_KEY);
    } catch {
      // Ignore
    }
    return res;
  } catch (err: unknown) {
    const code = getFirebaseErrorCode(err);
    // Automatic fallback to redirect if popup is blocked on a top-level browser
    if (
      !embedded &&
      (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment')
    ) {
      try {
        sessionStorage.setItem(REDIRECT_PENDING_KEY, String(Date.now()));
      } catch {
        // Ignore
      }
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    throw formatAuthError(err);
  }
}

export const ADSENSE_OAUTH_SCOPES = ['https://www.googleapis.com/auth/adsense.readonly'] as const;

// Strictly in-memory OAuth access token cache (never persisted to localStorage/sessionStorage)
let cachedAdSenseAccessToken: string | null = null;
let cachedAdSenseEmail: string | null = null;
let cachedAdSenseExpiresAt = 0;

onAuthStateChanged(auth, (currentUser) => {
  if (!currentUser) {
    cachedAdSenseAccessToken = null;
    cachedAdSenseEmail = null;
    cachedAdSenseExpiresAt = 0;
  }
});

export function getCachedAdSenseAccessToken(): string | null {
  if (!cachedAdSenseAccessToken) return null;
  if (Date.now() > cachedAdSenseExpiresAt) {
    cachedAdSenseAccessToken = null;
    cachedAdSenseEmail = null;
    cachedAdSenseExpiresAt = 0;
    return null;
  }
  return cachedAdSenseAccessToken;
}

export function getCachedAdSenseEmail(): string | null {
  return getCachedAdSenseAccessToken() ? cachedAdSenseEmail : null;
}

export function clearAdSenseAccessToken(): void {
  cachedAdSenseAccessToken = null;
  cachedAdSenseEmail = null;
  cachedAdSenseExpiresAt = 0;
}

export async function connectAdSenseOAuth(): Promise<{ accessToken: string; email: string | null }> {
  if (isInAppWebView()) {
    throw new Error(
      'Trình duyệt tích hợp chặn kết nối Google AdSense. Vui lòng mở bằng Chrome hoặc Safari.'
    );
  }
  const provider = new GoogleAuthProvider();
  for (const scope of ADSENSE_OAUTH_SCOPES) {
    provider.addScope(scope);
  }
  provider.setCustomParameters({ prompt: 'consent select_account' });

  try {
    const result = auth.currentUser
      ? await reauthenticateWithPopup(auth.currentUser, provider)
      : await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Không nhận được quyền truy cập Google AdSense. Vui lòng thử lại.');
    }
    cachedAdSenseAccessToken = credential.accessToken;
    cachedAdSenseEmail = result.user.email || null;
    // Standard Google OAuth access token TTL ~1h; refresh slightly early
    cachedAdSenseExpiresAt = Date.now() + 50 * 60 * 1000;
    return { accessToken: cachedAdSenseAccessToken, email: cachedAdSenseEmail };
  } catch (err) {
    throw formatAuthError(err);
  }
}

export async function signOutUser() {
  clearAdSenseAccessToken();
  try {
    sessionStorage.removeItem(REDIRECT_PENDING_KEY);
    sessionStorage.removeItem(PREFER_POPUP_KEY);
  } catch {
    // Ignore
  }
  return signOut(auth);
}

// Mandatory startup connection check per firebase-integration-rpc guidelines
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

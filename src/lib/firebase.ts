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
import { REDIRECT_PENDING_KEY, REDIRECT_PENDING_MAX_AGE_MS, withAuthTimeout } from './firebaseLoader';

const PREFER_POPUP_KEY = 'tm24_auth_prefer_popup';
const REDIRECT_RESULT_TIMEOUT_MS = 10 * 1000;
const POPUP_SIGNIN_TIMEOUT_MS = 45 * 1000;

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
    const host = typeof window !== 'undefined' ? window.location.hostname : 'vista24.asia';
    return new Error(
      `Tên miền "${host}" chưa được cấp phép đăng nhập Google trong Firebase Console (project gen-lang-client-0963983235 → Authentication → Authorized domains).`,
    );
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return new Error('Bạn đã đóng cửa sổ đăng nhập Google trước khi hoàn tất.');
  }
  if (code === 'auth/popup-blocked') {
    return new Error('Trình duyệt đã chặn cửa sổ đăng nhập Google. Vui lòng cho phép popup và thử lại.');
  }
  if (code === 'auth/network-request-failed') {
    return new Error('Kết nối mạng bị gián đoạn khi đăng nhập. Vui lòng kiểm tra mạng và thử lại.');
  }
  if (code === 'auth/too-many-requests') {
    return new Error('Quá nhiều lần thử đăng nhập. Vui lòng đợi ít phút rồi thử lại.');
  }
  return err instanceof Error ? err : new Error('Đăng nhập Google không thành công. Vui lòng thử lại.');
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

function clearPendingRedirectFlag(): void {
  try {
    sessionStorage.removeItem(REDIRECT_PENDING_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function hasPendingRedirectSignIn(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = sessionStorage.getItem(REDIRECT_PENDING_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    if (!Number.isFinite(ts) || ts <= 0 || Date.now() - ts >= REDIRECT_PENDING_MAX_AGE_MS) {
      clearPendingRedirectFlag();
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export type RedirectSignInOutcome =
  | { status: 'signed_in'; credential: UserCredential }
  | { status: 'partitioned_fallback' }
  | { status: 'error'; message: string }
  | { status: 'none' };

export type SignInOutcome =
  | { status: 'signed_in'; credential: UserCredential }
  | { status: 'redirect_started' };

export async function completeGoogleRedirectSignIn(): Promise<RedirectSignInOutcome> {
  const wasPending = hasPendingRedirectSignIn();
  try {
    const result = await withAuthTimeout(
      getRedirectResult(auth),
      REDIRECT_RESULT_TIMEOUT_MS,
      'Phản hồi đăng nhập chuyển hướng quá thời gian chờ. Vui lòng thử lại bằng cửa sổ đăng nhập.',
    );
    clearPendingRedirectFlag();
    if (result?.user) {
      try {
        sessionStorage.removeItem(PREFER_POPUP_KEY);
      } catch {
        // Ignore storage errors
      }
      return { status: 'signed_in', credential: result };
    }
    if (wasPending && !auth.currentUser) {
      try {
        sessionStorage.setItem(PREFER_POPUP_KEY, '1');
      } catch {
        // Ignore
      }
      return { status: 'partitioned_fallback' };
    }
    return { status: 'none' };
  } catch (err) {
    clearPendingRedirectFlag();
    if (wasPending) {
      try {
        sessionStorage.setItem(PREFER_POPUP_KEY, '1');
      } catch {
        // Ignore
      }
    }
    // Suppress noisy timeout banner on normal signed-out visits that never started a redirect
    if (!wasPending && err instanceof Error && err.message.includes('quá thời gian chờ')) {
      return { status: 'none' };
    }
    return { status: 'error', message: formatAuthError(err).message };
  }
}

export async function signInWithGoogle(options?: { forcePopup?: boolean }): Promise<SignInOutcome> {
  if (isInAppWebView()) {
    throw new Error(
      'Trình duyệt tích hợp (Zalo/Facebook/Messenger) chặn đăng nhập Google. Hãy bấm nút ⋯ ở góc trên và chọn "Mở bằng Chrome / Safari".',
    );
  }

  const embedded = isEmbeddedIframe();
  const mobile = isMobileOrStandaloneBrowser();
  const forcePopup = Boolean(options?.forcePopup);
  let preferPopupOnMobile = false;
  try {
    preferPopupOnMobile = sessionStorage.getItem(PREFER_POPUP_KEY) === '1';
  } catch {
    preferPopupOnMobile = false;
  }

  // On top-level Mobile Chrome / Safari / PWA standalone, try redirect unless popup was requested or fallback latched
  if (mobile && !embedded && !preferPopupOnMobile && !forcePopup) {
    try {
      sessionStorage.setItem(REDIRECT_PENDING_KEY, String(Date.now()));
    } catch {
      // Ignore storage errors
    }
    try {
      await withAuthTimeout(
        signInWithRedirect(auth, googleProvider),
        10 * 1000,
        'Không thể chuyển hướng tới trang đăng nhập Google. Vui lòng thử lại.',
      );
      return { status: 'redirect_started' };
    } catch (err) {
      clearPendingRedirectFlag();
      try {
        sessionStorage.setItem(PREFER_POPUP_KEY, '1');
      } catch {
        // Ignore
      }
      throw formatAuthError(err);
    }
  }

  // Desktop, AI Studio embedded iframe, or explicit/fallback mobile popup
  try {
    const res = await withAuthTimeout(
      signInWithPopup(auth, googleProvider),
      POPUP_SIGNIN_TIMEOUT_MS,
      'Cửa sổ đăng nhập Google không phản hồi kịp thời. Vui lòng kiểm tra popup bị chặn và thử lại.',
    );
    clearPendingRedirectFlag();
    try {
      sessionStorage.removeItem(PREFER_POPUP_KEY);
    } catch {
      // Ignore
    }
    return { status: 'signed_in', credential: res };
  } catch (err: unknown) {
    clearPendingRedirectFlag();
    const code = getFirebaseErrorCode(err);
    // Automatic fallback to redirect if popup is blocked on a top-level browser (only when not already forcing popup)
    if (
      !embedded &&
      !forcePopup &&
      (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment')
    ) {
      try {
        sessionStorage.setItem(REDIRECT_PENDING_KEY, String(Date.now()));
      } catch {
        // Ignore
      }
      try {
        await withAuthTimeout(
          signInWithRedirect(auth, googleProvider),
          10 * 1000,
          'Trình duyệt chặn popup và không thể chuyển hướng. Vui lòng cho phép popup cho vista24.asia.',
        );
        return { status: 'redirect_started' };
      } catch (redirErr) {
        clearPendingRedirectFlag();
        throw formatAuthError(redirErr);
      }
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

// Non-blocking startup connection check (bounded timeout so it never slows down auth)
async function testConnection() {
  try {
    await withAuthTimeout(
      getDocFromServer(doc(db, 'test', 'connection')),
      5000,
      'connection_check_timeout',
    );
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore connection check: client offline.');
    }
  }
}
void testConnection();

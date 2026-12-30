// Zero-dependency lazy loader for Firebase Auth & Firestore SDKs.
// Keeps the ~1.7MB firebase-vendor bundle completely out of the initial critical render path,
// resets cached promises on failure/timeout so retries always recover cleanly,
// and bounds stale redirect-pending flags so page reloads never hang on "Đang đăng nhập...".

export const REDIRECT_PENDING_KEY = 'tm24_auth_redirect_pending';
export const REDIRECT_PENDING_MAX_AGE_MS = 60 * 1000;
export const FIREBASE_RUNTIME_TIMEOUT_MS = 12 * 1000;

export function withAuthTimeout<T>(promise: Promise<T>, timeoutMs: number, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return new Promise<T>((resolve, reject) => {
    timer = setTimeout(() => {
      reject(new Error(message));
    }, timeoutMs);
    promise.then(
      (val) => {
        if (timer !== undefined) clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        if (timer !== undefined) clearTimeout(timer);
        reject(err);
      },
    );
  });
}

export function clearPendingRedirectFlagFast(): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(REDIRECT_PENDING_KEY);
  } catch {
    // Ignore storage access errors
  }
}

export function hasPendingRedirectSignInFast(nowMs = Date.now()): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = sessionStorage.getItem(REDIRECT_PENDING_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    if (!Number.isFinite(ts) || ts <= 0 || nowMs - ts >= REDIRECT_PENDING_MAX_AGE_MS) {
      sessionStorage.removeItem(REDIRECT_PENDING_KEY);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function loadFirebaseRuntime() {
  const [lib, authMod, firestoreMod] = await Promise.all([
    import('./firebase'),
    import('firebase/auth'),
    import('firebase/firestore'),
  ]);
  return { lib, authMod, firestoreMod };
}

export type FirebaseRuntime = Awaited<ReturnType<typeof loadFirebaseRuntime>>;

let cachedRuntimePromise: Promise<FirebaseRuntime> | null = null;
let runtimeLoaderOverrideForTests: (() => Promise<FirebaseRuntime>) | null = null;

export function resetFirebaseRuntimeCache(): void {
  cachedRuntimePromise = null;
}

export function setRuntimeLoaderForTests(fn: (() => Promise<FirebaseRuntime>) | null): void {
  runtimeLoaderOverrideForTests = fn;
  cachedRuntimePromise = null;
}

export function getFirebaseRuntime(timeoutMs = FIREBASE_RUNTIME_TIMEOUT_MS): Promise<FirebaseRuntime> {
  if (!cachedRuntimePromise) {
    const loader = runtimeLoaderOverrideForTests || loadFirebaseRuntime;
    let wrapped: Promise<FirebaseRuntime>;
    wrapped = withAuthTimeout(
      loader(),
      timeoutMs,
      'Kết nối dịch vụ đăng nhập quá thời gian chờ. Vui lòng thử lại.',
    ).catch((err) => {
      // Critical P0 fix: never permanently memoize a rejected or timed-out runtime import!
      if (cachedRuntimePromise === wrapped) {
        cachedRuntimePromise = null;
      }
      throw err;
    });
    cachedRuntimePromise = wrapped;
  }
  return cachedRuntimePromise;
}

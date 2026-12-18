// Zero-dependency lazy loader for Firebase Auth & Firestore SDKs.
// Keeps the ~1.5MB firebase-vendor bundle completely out of the initial critical render path.

const REDIRECT_PENDING_KEY = 'tm24_auth_redirect_pending';

export function hasPendingRedirectSignInFast(): boolean {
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

export function getFirebaseRuntime(): Promise<FirebaseRuntime> {
  if (!cachedRuntimePromise) {
    cachedRuntimePromise = loadFirebaseRuntime();
  }
  return cachedRuntimePromise;
}

/**
 * إعدادات Firebase Realtime Database
 * -------------------------------------------------------------------
 * يستخدم التطبيق إعدادات مشروع Firebase Realtime Database المرفقة
 * (مع أولوية لمتغيرات البيئة VITE_FIREBASE_* في حال ضبطها).
 */

import { getAnalytics, isSupported as isAnalyticsSupported, type Analytics } from 'firebase/analytics';
import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getDatabase, onValue, ref, type Database } from 'firebase/database';
import { setServerTimeOffsetMs } from './serverTime';

function readEnv(value: string | undefined, fallback: string): string {
  const trimmed = (value ?? '').trim();
  if (!trimmed || trimmed.startsWith('MY_')) return fallback;
  return trimmed;
}

export const firebaseConfig = {
  apiKey: readEnv(import.meta.env.VITE_FIREBASE_API_KEY, ''),
  authDomain: readEnv(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN, ''),
  databaseURL: readEnv(import.meta.env.VITE_FIREBASE_DATABASE_URL, ''),
  projectId: readEnv(import.meta.env.VITE_FIREBASE_PROJECT_ID, ''),
  storageBucket: readEnv(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET, ''),
  messagingSenderId: readEnv(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID, ''),
  appId: readEnv(import.meta.env.VITE_FIREBASE_APP_ID, ''),
  measurementId: readEnv(import.meta.env.VITE_FIREBASE_MEASUREMENT_ID, ''),
};

export function isFirebaseConfigured(): boolean {
  const hasCoreKeys = Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.databaseURL &&
      firebaseConfig.projectId,
  );
  if (!hasCoreKeys) return false;

  try {
    const parsed = new URL(firebaseConfig.databaseURL);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

let cachedApp: FirebaseApp | null = null;
let cachedDb: Database | null = null;
let cachedAnalytics: Analytics | null = null;
let analyticsInitStarted = false;
let serverTimeSyncStarted = false;

function initServerTimeOffsetSync(db: Database) {
  if (serverTimeSyncStarted || typeof window === 'undefined') return;
  serverTimeSyncStarted = true;
  try {
    const offsetRef = ref(db, '.info/serverTimeOffset');
    onValue(
      offsetRef,
      (snap) => {
        const val = snap.val();
        if (typeof val === 'number' && Number.isFinite(val)) {
          setServerTimeOffsetMs(val);
        }
      },
      () => {
        // Ignore transient serverTimeOffset errors
      },
    );
  } catch {
    // Ignore in restricted environments
  }
}

function initAnalyticsSafely(app: FirebaseApp) {
  if (analyticsInitStarted || typeof window === 'undefined' || !firebaseConfig.measurementId) {
    return;
  }
  analyticsInitStarted = true;
  void isAnalyticsSupported()
    .then((supported) => {
      if (supported && !cachedAnalytics) {
        cachedAnalytics = getAnalytics(app);
      }
    })
    .catch(() => {
      // Ignore analytics errors in restricted browsers/iframes
    });
}

export function getFirebaseDatabase(): Database | null {
  if (!isFirebaseConfigured()) {
    return null;
  }

  try {
    if (!cachedApp) {
      cachedApp = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
      initAnalyticsSafely(cachedApp);
    }

    if (!cachedDb) {
      cachedDb = getDatabase(cachedApp, firebaseConfig.databaseURL);
      initServerTimeOffsetSync(cachedDb);
    }

    return cachedDb;
  } catch (err) {
    console.warn('[Lametna] تعذر تهيئة Firebase Realtime Database — التبديل للوضع المحلي:', err);
    return null;
  }
}

export type RealtimeConnectionStatus = 'local' | 'connecting' | 'connected' | 'disconnected';

/**
 * Monitors Firebase Realtime Database's `.info/connected` socket state.
 * Returns an unsubscribe function.
 */
export function subscribeToFirebaseConnection(
  onStatusChange: (status: RealtimeConnectionStatus) => void,
): () => void {
  const db = getFirebaseDatabase();
  if (!db) {
    onStatusChange('local');
    return () => {};
  }

  let hasEverConnected = false;
  let lastSocketConnected = false;

  const emitBrowserState = () => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      onStatusChange('disconnected');
      return true;
    }
    return false;
  };

  if (!emitBrowserState()) {
    onStatusChange('connecting');
  }

  const connectedRef = ref(db, '.info/connected');

  const unsubscribe = onValue(
    connectedRef,
    (snap) => {
      const isConnected = snap.val() === true;
      lastSocketConnected = isConnected;
      if (isConnected) {
        hasEverConnected = true;
        onStatusChange('connected');
      } else if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        onStatusChange('disconnected');
      } else {
        onStatusChange(hasEverConnected ? 'disconnected' : 'connecting');
      }
    },
    () => {
      lastSocketConnected = false;
      onStatusChange('disconnected');
    },
  );

  const handleOffline = () => {
    onStatusChange('disconnected');
  };

  const handleOnline = () => {
    onStatusChange(lastSocketConnected ? 'connected' : 'connecting');
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
  }

  return () => {
    unsubscribe();
    if (typeof window !== 'undefined') {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    }
  };
}

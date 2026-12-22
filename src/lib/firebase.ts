import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
} from 'firebase/auth';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  getFirestore,
  doc,
  getDocFromServer,
  Firestore,
} from 'firebase/firestore';
import defaultFirebaseConfig from '../../firebase-applet-config.json';

const env = (import.meta.env ?? {}) as Record<string, string | undefined>;
const pickValidEnvOrJson = (
  envVal: string | undefined,
  jsonVal: string | undefined,
  isValid: (val: string) => boolean
): string => {
  const trimmed = typeof envVal === 'string' ? envVal.trim() : '';
  if (trimmed.length > 0 && isValid(trimmed)) {
    return trimmed;
  }
  return jsonVal ?? '';
};

export const firebaseConfig = {
  ...defaultFirebaseConfig,
  apiKey: pickValidEnvOrJson(
    env.VITE_FIREBASE_API_KEY,
    defaultFirebaseConfig.apiKey,
    (v) => /^AIza[0-9A-Za-z_-]{20,}$/.test(v)
  ),
  authDomain: pickValidEnvOrJson(
    env.VITE_FIREBASE_AUTH_DOMAIN,
    defaultFirebaseConfig.authDomain,
    (v) => /^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+$/.test(v)
  ),
  projectId: pickValidEnvOrJson(
    env.VITE_FIREBASE_PROJECT_ID,
    defaultFirebaseConfig.projectId,
    (v) => /^[a-z][a-z0-9-]{4,30}$/.test(v)
  ),
  storageBucket: pickValidEnvOrJson(
    env.VITE_FIREBASE_STORAGE_BUCKET,
    defaultFirebaseConfig.storageBucket,
    (v) => /^[a-zA-Z0-9._-]+\.[a-zA-Z]{2,}$/.test(v) && !v.includes('..')
  ),
  messagingSenderId: pickValidEnvOrJson(
    env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    defaultFirebaseConfig.messagingSenderId,
    (v) => /^\d{6,20}$/.test(v)
  ),
  appId: pickValidEnvOrJson(
    env.VITE_FIREBASE_APP_ID,
    defaultFirebaseConfig.appId,
    (v) => /^\d+:\d+:(web|android|ios):[a-fA-F0-9]+$/.test(v)
  ),
  measurementId: pickValidEnvOrJson(
    env.VITE_FIREBASE_MEASUREMENT_ID,
    defaultFirebaseConfig.measurementId,
    (v) => /^(G|UA)-[A-Z0-9-]+$/.test(v)
  ),
  firestoreDatabaseId: pickValidEnvOrJson(
    env.VITE_FIREBASE_FIRESTORE_DATABASE_ID,
    defaultFirebaseConfig.firestoreDatabaseId,
    (v) => v === '(default)' || (/^[a-z][a-z0-9-]{2,62}$/.test(v) && !v.endsWith('-'))
  ),
};

const app = initializeApp(firebaseConfig);

let dbInstance: Firestore;
try {
  dbInstance = initializeFirestore(
    app,
    {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    },
    firebaseConfig.firestoreDatabaseId
  );
} catch {
  dbInstance = getFirestore(app, firebaseConfig.firestoreDatabaseId);
}

export const db = dbInstance;
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export async function setAuthPersistenceMode(rememberMe: boolean) {
  await setPersistence(
    auth,
    rememberMe ? browserLocalPersistence : browserSessionPersistence
  );
}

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

export function isQuotaExceededError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return msg.includes('resource-exhausted') || msg.includes('quota exceeded');
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const rawMessage = error instanceof Error ? error.message : String(error);
  const errInfo: FirestoreErrorInfo = {
    error: rawMessage,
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
  if (isQuotaExceededError(error)) {
    throw new Error('Service daily limit temporarily reached. Please try again shortly.');
  }
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

testConnection();

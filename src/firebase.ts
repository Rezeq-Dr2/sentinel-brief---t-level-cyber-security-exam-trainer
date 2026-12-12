import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, Auth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('email');
googleProvider.addScope('profile');
googleProvider.setCustomParameters({ prompt: 'select_account' });
export const firebaseProjectId = firebaseConfig.projectId;

let secondaryApp: FirebaseApp | null = null;

/**
 * Secondary Firebase App used strictly by the Tutor Admin to batch-provision
 * or reset student credentials without signing the Tutor out of the primary session.
 */
export function getProvisioningAuth(): Auth {
  const existing = getApps().find((a) => a.name === 'student-provisioner');
  if (existing) {
    return getAuth(existing);
  }
  if (!secondaryApp) {
    secondaryApp = initializeApp(firebaseConfig, 'student-provisioner');
  }
  return getAuth(secondaryApp);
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
  console.error('Firestore Error:', JSON.stringify(errInfo));

  const code = (error as { code?: string })?.code ?? '';
  if (code === 'permission-denied' || /PERMISSION_DENIED/i.test(rawMessage)) {
    throw new Error(
      `Permission denied during ${operationType}${path ? ` (${path})` : ''}. Check your sign-in session or account permissions.`
    );
  }
  if (code === 'unavailable' || /offline/i.test(rawMessage)) {
    throw new Error(
      'Unable to reach the cloud database right now. Check your internet connection and retry.'
    );
  }
  throw new Error(rawMessage || `Cloud ${operationType} failed.`);
}

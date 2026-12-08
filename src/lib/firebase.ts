import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const storage = getStorage(app);

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'settings', 'global'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface SafeFirestoreErrorInfo {
  code: string;
  operationType: OperationType;
  path: string | null;
}

export function getFriendlyFirebaseError(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (!error) return fallback;
  const code = (error as any)?.code as string | undefined;
  const msg = error instanceof Error ? error.message : String(error);

  if (code === 'permission-denied' || msg.includes('Missing or insufficient permissions') || msg.includes('do not have permission')) {
    return 'You do not have permission to perform this action.';
  }
  if (code === 'unavailable' || msg.includes('the client is offline') || msg.includes('Failed to get document because the client is offline')) {
    return 'Unable to reach the store database. Please check your internet connection and retry.';
  }
  if (code === 'not-found') {
    return 'The requested record could not be found.';
  }
  if (code === 'auth/unauthorized-domain') {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
    return `Google Sign-In is not yet authorized for "${host}" in Firebase Authentication. Add "${host}" under Firebase Console → Authentication → Settings → Authorized domains, or sign in with Email & Password below.`;
  }
  if (code === 'auth/popup-blocked') {
    return 'Sign-in popup was blocked by your browser. Please allow popups for this site or sign in with Email & Password below.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Google sign-in was cancelled before completion.';
  }
  return msg || fallback;
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const safeInfo: SafeFirestoreErrorInfo = {
    code: String((error as any)?.code || 'firestore-error'),
    operationType,
    path
  };
  // Log only non-sensitive operational context (no user email, UID, or provider details)
  console.error('Firestore operation failed:', safeInfo);
  throw new Error(getFriendlyFirebaseError(error));
}

import { initializeApp, getApp, getApps } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, enableIndexedDbPersistence } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { environment } from '../../environments/environment';

// Initialize Firebase dynamically if the configuration keys are present
const isFirebaseConfigured = environment.firebase && environment.firebase.apiKey !== 'YOUR_FIREBASE_API_KEY';

let appInstance: any = null;
let authInstance: any = null;
let dbInstance: any = null;
let storageInstance: any = null;

if (isFirebaseConfigured) {
  try {
    appInstance = getApps().length === 0 ? initializeApp(environment.firebase) : getApp();
    authInstance = getAuth(appInstance);
    dbInstance = getFirestore(appInstance);
    storageInstance = getStorage(appInstance);

    // Enable offline persistence
    if (typeof window !== 'undefined') {
      enableIndexedDbPersistence(dbInstance).catch((err) => {
        if (err.code === 'failed-precondition') {
          console.warn('Firestore persistence failed: Multiple tabs open');
        } else if (err.code === 'unimplemented') {
          console.warn('Firestore persistence failed: Browser not supported');
        }
      });
    }
  } catch (error) {
    console.error('Failed to initialize Firebase SDK:', error);
  }
}

export const fbApp = appInstance;
export const fbAuth = authInstance;
export const fbDb = dbInstance;
export const fbStorage = storageInstance;

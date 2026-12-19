'use client';

import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getAuth, browserLocalPersistence, setPersistence, Auth } from 'firebase/auth';
import { getDatabase, Database } from 'firebase/database';
import { getFirestore, Firestore } from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: 'AIzaSyDpk4ObC_7Z3ZXL9D79u4wZzHNjy610-wQ',
  authDomain: 'udsob-ccff9.firebaseapp.com',
  databaseURL: 'https://udsob-ccff9-default-rtdb.firebaseio.com',
  projectId: 'udsob-ccff9',
  storageBucket: 'udsob-ccff9.firebasestorage.app',
  messagingSenderId: '913929802038',
  appId: '1:913929802038:web:24f0f87ef147842ab96397',
};

export const firebaseApp: FirebaseApp =
  getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

export const auth: Auth = getAuth(firebaseApp);
export const rtdb: Database = getDatabase(firebaseApp);
export const firestoreDb: Firestore = getFirestore(firebaseApp);

let persistenceReadyPromise: Promise<void> | null = null;

export function ensureAuthPersistence(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (!persistenceReadyPromise) {
    persistenceReadyPromise = setPersistence(auth, browserLocalPersistence).catch(() => {
      // Fallback gracefully if browser blocks storage persistence
    });
  }
  return persistenceReadyPromise;
}

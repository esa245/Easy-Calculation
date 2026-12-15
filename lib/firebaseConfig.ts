'use client';

import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getAuth, browserLocalPersistence, setPersistence, Auth } from 'firebase/auth';

export const firebaseConfig = {
  apiKey: 'AIzaSyBOJVhGhne56dt9Z2wkxzBK1qOk9IgLX1o',
  authDomain: 'payment-c5701.firebaseapp.com',
  databaseURL: 'https://payment-c5701-default-rtdb.firebaseio.com',
  projectId: 'payment-c5701',
  storageBucket: 'payment-c5701.firebasestorage.app',
  messagingSenderId: '469232945665',
  appId: '1:469232945665:web:14df50087df09c18868e00',
};

export const firebaseApp: FirebaseApp =
  getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

export const auth: Auth = getAuth(firebaseApp);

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

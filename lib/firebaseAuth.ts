'use client';

import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInAnonymously,
  EmailAuthProvider,
  linkWithCredential,
  signOut,
  sendPasswordResetEmail,
  updateProfile,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import { auth, ensureAuthPersistence } from '@/lib/firebaseConfig';

export { auth };

const MANUAL_LOGOUT_KEY = 'sohojhisab_manual_logout_v1';

const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('https://www.googleapis.com/auth/drive.file');

let cachedGoogleAccessToken: string | null = null;
let autoLoginAttempted = false;
let autoLoginInFlight: Promise<User | null> | null = null;
let autoLoginBlocked = false;

function isManualLogoutSet(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(MANUAL_LOGOUT_KEY) === '1';
  } catch {
    return false;
  }
}

function setManualLogoutFlag(loggedOut: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (loggedOut) {
      window.localStorage.setItem(MANUAL_LOGOUT_KEY, '1');
    } else {
      window.localStorage.removeItem(MANUAL_LOGOUT_KEY);
    }
  } catch {
    // ignore storage access issues
  }
}

export function isAutoLoginBlocked(): boolean {
  return autoLoginBlocked;
}

/**
 * Automatically sign in via Firebase Anonymous Auth if no user session exists
 * and the user did not manually log out.
 */
export async function attemptAutoLogin(force = false): Promise<User | null> {
  if (typeof window === 'undefined') return null;

  await ensureAuthPersistence();

  if (auth.currentUser) {
    setManualLogoutFlag(false);
    return auth.currentUser;
  }

  if (!force && (isManualLogoutSet() || autoLoginAttempted || autoLoginBlocked)) {
    return null;
  }

  if (autoLoginInFlight) {
    return autoLoginInFlight;
  }

  autoLoginAttempted = true;
  if (force) {
    setManualLogoutFlag(false);
    autoLoginBlocked = false;
  }

  autoLoginInFlight = signInAnonymously(auth)
    .then((credential) => {
      autoLoginBlocked = false;
      setManualLogoutFlag(false);
      return credential.user;
    })
    .catch((err: unknown) => {
      const code = (err as { code?: string })?.code || '';
      if (
        code === 'auth/operation-not-allowed' ||
        code === 'auth/admin-restricted-operation'
      ) {
        autoLoginBlocked = true;
      }
      return null;
    })
    .finally(() => {
      autoLoginInFlight = null;
    });

  return autoLoginInFlight;
}

/**
 * Listen to Firebase Auth state changes and optionally trigger silent auto-login
 * when no active session is present.
 */
export function subscribeToAuth(
  callback: (user: User | null) => void,
  options?: { autoLogin?: boolean }
) {
  const enableAuto = options?.autoLogin ?? false;

  void ensureAuthPersistence();

  return onAuthStateChanged(auth, (user) => {
    if (user) {
      setManualLogoutFlag(false);
      callback(user);
      return;
    }

    if (enableAuto && !isManualLogoutSet() && !autoLoginAttempted && !autoLoginBlocked) {
      void attemptAutoLogin(false).then((autoUser) => {
        if (!autoUser) {
          callback(null);
        }
      });
      return;
    }

    callback(null);
  });
}

/**
 * Sign in with Email and Password (persists automatically in browser)
 */
export async function loginWithEmail(email: string, pass: string): Promise<User> {
  const cleanEmail = email.trim();
  if (!cleanEmail || !pass) {
    throw new Error('দয়া করে আপনার ইমেইল এবং পাসওয়ার্ড সঠিকভাবে দিন।');
  }
  await ensureAuthPersistence();
  setManualLogoutFlag(false);
  const credential = await signInWithEmailAndPassword(auth, cleanEmail, pass);
  return credential.user;
}

/**
 * Register new user with Email and Password (upgrades anonymous auto-login session if active)
 */
export async function registerWithEmail(
  email: string,
  pass: string,
  displayName?: string
): Promise<User> {
  const cleanEmail = email.trim();
  if (!cleanEmail) {
    throw new Error('দয়া করে একটি সঠিক ইমেইল এড্রেস লিখুন।');
  }
  if (!pass || pass.length < 6) {
    throw new Error('পাসওয়ার্ডটি অন্তত ৬ অক্ষরের হতে হবে।');
  }
  await ensureAuthPersistence();
  setManualLogoutFlag(false);

  let user: User;
  if (auth.currentUser && auth.currentUser.isAnonymous) {
    try {
      const emailCred = EmailAuthProvider.credential(cleanEmail, pass);
      const linked = await linkWithCredential(auth.currentUser, emailCred);
      user = linked.user;
    } catch (linkErr: unknown) {
      const code = (linkErr as { code?: string })?.code || '';
      if (code === 'auth/credential-already-in-use' || code === 'auth/email-already-in-use') {
        throw linkErr;
      }
      const created = await createUserWithEmailAndPassword(auth, cleanEmail, pass);
      user = created.user;
    }
  } else {
    const credential = await createUserWithEmailAndPassword(auth, cleanEmail, pass);
    user = credential.user;
  }

  if (displayName && displayName.trim()) {
    try {
      await updateProfile(user, { displayName: displayName.trim() });
    } catch {
      // non-fatal
    }
  }
  return user;
}

/**
 * Sign in with Google (persists automatically and captures Google Drive access token)
 */
export async function loginWithGoogleAuth(): Promise<{ user: User; accessToken: string | null }> {
  await ensureAuthPersistence();
  setManualLogoutFlag(false);
  const result = await signInWithPopup(auth, googleProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  cachedGoogleAccessToken = credential?.accessToken || null;
  return { user: result.user, accessToken: cachedGoogleAccessToken };
}

/**
 * Logout current user (marks manual logout so auto-login won't immediately re-sign-in)
 */
export async function logoutUser(): Promise<void> {
  setManualLogoutFlag(true);
  autoLoginAttempted = true;
  await signOut(auth);
  cachedGoogleAccessToken = null;
}

/**
 * Send password reset email
 */
export async function sendResetPassword(email: string): Promise<void> {
  const cleanEmail = email.trim();
  if (!cleanEmail) {
    throw new Error('পাসওয়ার্ড রিসেট করতে আপনার ইমেইল এড্রেসটি লিখুন।');
  }
  await sendPasswordResetEmail(auth, cleanEmail);
}

export function getCachedGoogleToken(): string | null {
  return cachedGoogleAccessToken;
}

/**
 * Human friendly Bengali error messages for Firebase Auth errors
 */
export function getBengaliAuthError(error: unknown): string {
  const errObj = error as { code?: string; message?: string } | null | undefined;
  const code = errObj?.code || '';
  const msg = String(errObj?.message || '');

  switch (code) {
    case 'auth/user-not-found':
      return 'এই ইমেইল দিয়ে কোনো অ্যাকাউন্ট পাওয়া যায়নি। দয়া করে সঠিক ইমেইল দিন অথবা নতুন একাউন্ট খুলুন।';
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'ইমেইল অথবা পাসওয়ার্ড সঠিক নয়। অনুগ্রহ করে পুনরায় যাচাই করুন।';
    case 'auth/email-already-in-use':
    case 'auth/credential-already-in-use':
      return 'এই ইমেইল দিয়ে ইতিমধ্যেই একটি অ্যাকাউন্ট রয়েছে। দয়া করে লগইন করুন।';
    case 'auth/weak-password':
      return 'পাসওয়ার্ডটি খুবই দুর্বল। অন্তত ৬ অক্ষরের শক্তিশালী পাসওয়ার্ড দিন।';
    case 'auth/invalid-email':
      return 'ইমেইল এড্রেসের ফরম্যাটটি সঠিক নয়। যেমন: name@example.com';
    case 'auth/network-request-failed':
      return 'নেটওয়ার্কের সমস্যা হয়েছে। অনুগ্রহ করে ইন্টারনেট সংযোগ পরীক্ষা করুন।';
    case 'auth/too-many-requests':
      return 'অনেকবার ভুল চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।';
    case 'auth/popup-closed-by-user':
      return 'লগইন উইন্ডোটি বন্ধ করে দেওয়া হয়েছে।';
    case 'auth/operation-not-allowed':
    case 'auth/admin-restricted-operation':
      return 'Firebase Console-এ এই লগইন পদ্ধতি চালু করা নেই। Firebase Console > Authentication > Sign-in method থেকে এটি চালু করুন।';
    default:
      if (msg.includes('network') || msg.includes('offline')) {
        return 'ইন্টারনেট সংযোগ পাওয়া যায়নি।';
      }
      return msg || 'লগইন প্রক্রিয়ায় সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।';
  }
}

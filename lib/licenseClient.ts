'use client';

import { formatNumber } from '@/lib/ledger';

export const TRIAL_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export const LICENSE_STORAGE_KEY = 'mmp_pro_license_v1';
export const DEVICE_ID_STORAGE_KEY = 'mmp_pro_device_id_v1';
export const DEVICE_ID_COOKIE = 'sohoj_device_id';
export const PENDING_REF_STORAGE_KEY = 'mmp_pro_referred_by_v1';

export interface ContactLinksState {
  telegram: string;
  telegramLabel: string;
  whatsappChat: string;
  whatsappGroup: string;
  email: string;
}

export const CONTACT_LINKS: ContactLinksState = {
  telegram: 'https://t.me/Isahakali32',
  telegramLabel: 't.me/Isahakali32',
  whatsappChat: 'https://wa.me/isahakalli',
  whatsappGroup: 'https://chat.whatsapp.com/CdEldB3Dl0xK7LD4oTjJVU?s=cl&p=a&iam=2',
  email: 'itsesa544@gmail.com',
};

export const OFFER_PRICING = {
  originalPrice: 500,
  offerPrice: 250,
  discountPercent: 50,
} as const;

export type WithdrawMethod = 'bkash' | 'nagad';
export type WithdrawStatus = 'pending' | 'paid' | 'rejected';

export interface ClientWithdrawRequest {
  id: string;
  referrerDeviceId: string;
  referrerCode: string;
  method: WithdrawMethod;
  walletNumber: string;
  amount: number;
  status: WithdrawStatus;
  createdAt: number;
  updatedAt: number;
  note?: string;
}

export interface ClientReferralSummary {
  myCode: string;
  referredByCode: string | null;
  joinedCount: number;
  pendingTrialCount: number;
  paidCount: number;
  rewardPerPaidTaka: number;
  totalEarnedTaka: number;
  pendingWithdrawTaka: number;
  paidOutTaka: number;
  availableBalanceTaka: number;
  withdrawals: ClientWithdrawRequest[];
}

const DEFAULT_REFERRAL_SUMMARY: ClientReferralSummary = {
  myCode: '',
  referredByCode: null,
  joinedCount: 0,
  pendingTrialCount: 0,
  paidCount: 0,
  rewardPerPaidTaka: 100,
  totalEarnedTaka: 0,
  pendingWithdrawTaka: 0,
  paidOutTaka: 0,
  availableBalanceTaka: 0,
  withdrawals: [],
};

export interface ClientLicenseState {
  deviceId: string;
  activated: boolean;
  maskedCode: string | null;
  activatedAt: number | null;
  trialStartedAt: number;
  trialExpiresAt: number;
  trialEntered: boolean;
  lastSyncedAt: number | null;
  contactSettings: ContactLinksState;
  referral: ClientReferralSummary;
}

const SERVER_LICENSE_SNAPSHOT: ClientLicenseState = {
  deviceId: '',
  activated: false,
  maskedCode: null,
  activatedAt: null,
  trialStartedAt: 0,
  trialExpiresAt: 0,
  trialEntered: false,
  lastSyncedAt: null,
  contactSettings: CONTACT_LINKS,
  referral: DEFAULT_REFERRAL_SUMMARY,
};

let cachedLicenseSnapshot: ClientLicenseState | null = null;
const licenseListeners = new Set<() => void>();

function emitLicenseChange(): void {
  for (const listener of licenseListeners) {
    listener();
  }
}

export function subscribeLicense(listener: () => void): () => void {
  licenseListeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === LICENSE_STORAGE_KEY) {
      cachedLicenseSnapshot = null;
      listener();
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage);
  }
  return () => {
    licenseListeners.delete(listener);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage);
    }
  };
}

export function getServerLicenseSnapshot(): ClientLicenseState {
  return SERVER_LICENSE_SNAPSHOT;
}

function readDeviceCookie(): string | null {
  if (typeof document === 'undefined') return null;
  try {
    const parts = document.cookie.split(';');
    for (const part of parts) {
      const [rawName, ...rest] = part.trim().split('=');
      if (rawName === DEVICE_ID_COOKIE) {
        const val = decodeURIComponent(rest.join('=')).trim();
        if (val.length >= 8) return val;
      }
    }
  } catch {
    // ignore cookie errors
  }
  return null;
}

function writeDeviceCookie(id: string): void {
  if (typeof document === 'undefined') return;
  try {
    const maxAge = 60 * 60 * 24 * 365 * 5; // 5 years
    document.cookie = `${DEVICE_ID_COOKIE}=${encodeURIComponent(id)}; Path=/; Max-Age=${maxAge}; SameSite=Lax`;
  } catch {
    // ignore cookie errors
  }
}

function generateDeviceId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `dev_${crypto.randomUUID().replace(/-/g, '')}`;
  }
  const randA = Math.random().toString(36).slice(2, 10);
  const randB = Math.random().toString(36).slice(2, 10);
  return `dev_${Date.now().toString(36)}${randA}${randB}`;
}

export function getOrCreateDeviceId(): string {
  if (typeof window === 'undefined') return '';
  try {
    const fromStorage = window.localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (fromStorage && fromStorage.length >= 8) {
      writeDeviceCookie(fromStorage);
      return fromStorage;
    }
    const fromCookie = readDeviceCookie();
    if (fromCookie && fromCookie.length >= 8) {
      window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, fromCookie);
      return fromCookie;
    }
    const created = generateDeviceId();
    window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, created);
    writeDeviceCookie(created);
    return created;
  } catch {
    return readDeviceCookie() || generateDeviceId();
  }
}

export function captureReferralCodeFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const url = new URL(window.location.href);
    const refParam = url.searchParams.get('ref');
    if (refParam) {
      const converted = refParam.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));
      const digits = converted.replace(/\D/g, '');
      if (digits.length === 6) {
        window.localStorage.setItem(PENDING_REF_STORAGE_KEY, digits);
        return digits;
      }
    }
    const saved = window.localStorage.getItem(PENDING_REF_STORAGE_KEY);
    if (saved && /^\d{6}$/.test(saved)) return saved;
  } catch {
    // ignore URL/storage errors
  }
  return null;
}

export function getSavedPendingReferralCode(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const saved = window.localStorage.getItem(PENDING_REF_STORAGE_KEY);
    if (saved && /^\d{6}$/.test(saved)) return saved;
  } catch {
    // ignore
  }
  return null;
}

function saveLicenseState(next: ClientLicenseState): ClientLicenseState {
  cachedLicenseSnapshot = next;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LICENSE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }
  emitLicenseChange();
  return next;
}

function normalizeContactLinks(raw: unknown): ContactLinksState {
  const obj = raw && typeof raw === 'object' ? (raw as Partial<ContactLinksState>) : {};
  return {
    telegram: typeof obj.telegram === 'string' && obj.telegram ? obj.telegram : CONTACT_LINKS.telegram,
    telegramLabel:
      typeof obj.telegramLabel === 'string' && obj.telegramLabel
        ? obj.telegramLabel
        : CONTACT_LINKS.telegramLabel,
    whatsappChat:
      typeof obj.whatsappChat === 'string' && obj.whatsappChat
        ? obj.whatsappChat
        : CONTACT_LINKS.whatsappChat,
    whatsappGroup:
      typeof obj.whatsappGroup === 'string' && obj.whatsappGroup
        ? obj.whatsappGroup
        : CONTACT_LINKS.whatsappGroup,
    email: typeof obj.email === 'string' && obj.email ? obj.email : CONTACT_LINKS.email,
  };
}

function normalizeReferralSummary(raw: unknown): ClientReferralSummary {
  const obj = raw && typeof raw === 'object' ? (raw as Partial<ClientReferralSummary>) : {};
  return {
    myCode: typeof obj.myCode === 'string' ? obj.myCode : '',
    referredByCode: typeof obj.referredByCode === 'string' ? obj.referredByCode : null,
    joinedCount: typeof obj.joinedCount === 'number' ? obj.joinedCount : 0,
    pendingTrialCount: typeof obj.pendingTrialCount === 'number' ? obj.pendingTrialCount : 0,
    paidCount: typeof obj.paidCount === 'number' ? obj.paidCount : 0,
    rewardPerPaidTaka: typeof obj.rewardPerPaidTaka === 'number' ? obj.rewardPerPaidTaka : 100,
    totalEarnedTaka: typeof obj.totalEarnedTaka === 'number' ? obj.totalEarnedTaka : 0,
    pendingWithdrawTaka: typeof obj.pendingWithdrawTaka === 'number' ? obj.pendingWithdrawTaka : 0,
    paidOutTaka: typeof obj.paidOutTaka === 'number' ? obj.paidOutTaka : 0,
    availableBalanceTaka: typeof obj.availableBalanceTaka === 'number' ? obj.availableBalanceTaka : 0,
    withdrawals: Array.isArray(obj.withdrawals) ? obj.withdrawals : [],
  };
}

export function loadLicenseSnapshot(): ClientLicenseState {
  if (typeof window === 'undefined') return SERVER_LICENSE_SNAPSHOT;
  if (cachedLicenseSnapshot) return cachedLicenseSnapshot;

  const deviceId = getOrCreateDeviceId();
  const now = Date.now();

  try {
    const raw = window.localStorage.getItem(LICENSE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ClientLicenseState>;
      const validStart =
        typeof parsed.trialStartedAt === 'number' &&
        Number.isFinite(parsed.trialStartedAt) &&
        parsed.trialStartedAt > Date.UTC(2024, 0, 1)
          ? Math.min(parsed.trialStartedAt, now)
          : now;
      const validExpires =
        typeof parsed.trialExpiresAt === 'number' &&
        Number.isFinite(parsed.trialExpiresAt) &&
        parsed.trialExpiresAt >= validStart
          ? parsed.trialExpiresAt
          : validStart + TRIAL_DURATION_MS;

      const normalized: ClientLicenseState = {
        deviceId:
          typeof parsed.deviceId === 'string' && parsed.deviceId.length >= 8
            ? parsed.deviceId
            : deviceId,
        activated: Boolean(parsed.activated),
        maskedCode: typeof parsed.maskedCode === 'string' ? parsed.maskedCode : null,
        activatedAt: typeof parsed.activatedAt === 'number' ? parsed.activatedAt : null,
        trialStartedAt: validStart,
        trialExpiresAt: validExpires,
        trialEntered: Boolean(parsed.trialEntered),
        lastSyncedAt: typeof parsed.lastSyncedAt === 'number' ? parsed.lastSyncedAt : null,
        contactSettings: normalizeContactLinks(parsed.contactSettings),
        referral: normalizeReferralSummary(parsed.referral),
      };
      cachedLicenseSnapshot = normalized;
      return normalized;
    }
  } catch {
    // ignore malformed json
  }

  const initial: ClientLicenseState = {
    deviceId,
    activated: false,
    maskedCode: null,
    activatedAt: null,
    trialStartedAt: now,
    trialExpiresAt: now + TRIAL_DURATION_MS,
    trialEntered: false,
    lastSyncedAt: null,
    contactSettings: CONTACT_LINKS,
    referral: DEFAULT_REFERRAL_SUMMARY,
  };

  try {
    window.localStorage.setItem(LICENSE_STORAGE_KEY, JSON.stringify(initial));
  } catch {
    // ignore storage errors
  }
  cachedLicenseSnapshot = initial;
  return initial;
}

export function markTrialEntered(): ClientLicenseState {
  const current = loadLicenseSnapshot();
  if (current.trialEntered) return current;
  return saveLicenseState({
    ...current,
    trialEntered: true,
  });
}

export function updateLocalContactSettings(nextContacts: ContactLinksState): ClientLicenseState {
  const current = loadLicenseSnapshot();
  return saveLicenseState({
    ...current,
    contactSettings: normalizeContactLinks(nextContacts),
  });
}

export async function syncLicenseWithServer(): Promise<ClientLicenseState> {
  const current = loadLicenseSnapshot();
  if (typeof window === 'undefined' || !current.deviceId) return current;

  const pendingRef = captureReferralCodeFromUrl();

  try {
    const res = await fetch('/api/license/status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deviceId: current.deviceId,
        trialStartedAt: current.trialStartedAt,
        referredByCode: pendingRef,
      }),
      cache: 'no-store',
    });

    if (!res.ok) return current;
    const data = (await res.json()) as {
      activated?: boolean;
      maskedCode?: string | null;
      activatedAt?: number | null;
      trialStartedAt?: number;
      trialExpiresAt?: number;
      contactSettings?: ContactLinksState;
      referral?: ClientReferralSummary;
    };

    const serverActivated = Boolean(data.activated);
    const next: ClientLicenseState = {
      deviceId: current.deviceId,
      activated: serverActivated,
      maskedCode: serverActivated ? (data.maskedCode ?? current.maskedCode) : null,
      activatedAt: serverActivated ? (data.activatedAt ?? current.activatedAt) : null,
      trialStartedAt:
        typeof data.trialStartedAt === 'number' ? data.trialStartedAt : current.trialStartedAt,
      trialExpiresAt:
        typeof data.trialExpiresAt === 'number' ? data.trialExpiresAt : current.trialExpiresAt,
      trialEntered: current.trialEntered,
      lastSyncedAt: Date.now(),
      contactSettings: data.contactSettings
        ? normalizeContactLinks(data.contactSettings)
        : current.contactSettings,
      referral: data.referral
        ? normalizeReferralSummary(data.referral)
        : current.referral,
    };

    return saveLicenseState(next);
  } catch {
    // Offline fallback: keep local snapshot intact
    return current;
  }
}

export interface ActivateAttemptResult {
  ok: boolean;
  message: string;
  state?: ClientLicenseState;
}

export async function submitActivationCode(
  rawCode: string,
  optionalReferralCode?: string,
  profile?: { ownerName?: string; businessName?: string }
): Promise<ActivateAttemptResult> {
  const current = loadLicenseSnapshot();
  const compactLen = rawCode.replace(/[^a-z0-9]/gi, '').length;

  if (compactLen !== 20) {
    return {
      ok: false,
      message: 'কোডটি অবশ্যই ২০ অক্ষর/সংখ্যার হতে হবে (যেমন: kfxmqtprbv-jnhzdwc-001)।',
    };
  }

  const pendingRef = optionalReferralCode?.trim() || getSavedPendingReferralCode();

  try {
    const deviceLabel =
      typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 80) : 'Web Device';

    const res = await fetch('/api/license/activate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: rawCode,
        deviceId: current.deviceId,
        deviceLabel,
        trialStartedAt: current.trialStartedAt,
        referredByCode: pendingRef,
        ownerName: profile?.ownerName?.trim() || undefined,
        businessName: profile?.businessName?.trim() || undefined,
      }),
      cache: 'no-store',
    });

    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      alreadyActivatedOnThisDevice?: boolean;
      activated?: boolean;
      maskedCode?: string | null;
      activatedAt?: number | null;
      trialStartedAt?: number;
      trialExpiresAt?: number;
      contactSettings?: ContactLinksState;
      referral?: ClientReferralSummary;
      message?: string;
    };

    if (!res.ok || !data.ok) {
      return {
        ok: false,
        message:
          data.message ||
          'কোডটি যাচাই করা যায়নি। অনুগ্রহ করে সঠিক ২০ অক্ষরের কোডটি পুনরায় লিখুন।',
      };
    }

    const next = saveLicenseState({
      deviceId: current.deviceId,
      activated: true,
      maskedCode: data.maskedCode ?? current.maskedCode,
      activatedAt: data.activatedAt ?? Date.now(),
      trialStartedAt:
        typeof data.trialStartedAt === 'number' ? data.trialStartedAt : current.trialStartedAt,
      trialExpiresAt:
        typeof data.trialExpiresAt === 'number' ? data.trialExpiresAt : current.trialExpiresAt,
      trialEntered: true,
      lastSyncedAt: Date.now(),
      contactSettings: data.contactSettings
        ? normalizeContactLinks(data.contactSettings)
        : current.contactSettings,
      referral: data.referral
        ? normalizeReferralSummary(data.referral)
        : current.referral,
    });

    return {
      ok: true,
      message: data.alreadyActivatedOnThisDevice
        ? 'এই ডিভাইসটি ইতিমধ্যেই এই কোড দিয়ে স্থায়ীভাবে অ্যাক্টিভ করা আছে।'
        : 'অভিনন্দন! আপনার ডিভাইসে অ্যাপটি স্থায়ীভাবে অ্যাক্টিভ হয়েছে এবং আগের সব হিসাব নিরাপদ আছে।',
      state: next,
    };
  } catch {
    return {
      ok: false,
      message:
        'অ্যাক্টিভেশন যাচাই করতে ইন্টারনেট সংযোগ প্রয়োজন। নেটওয়ার্ক চালু করে আবার চেষ্টা করুন।',
    };
  }
}

export async function releaseCurrentDeviceLicense(): Promise<ActivateAttemptResult> {
  const current = loadLicenseSnapshot();
  if (!current.deviceId) {
    return {
      ok: false,
      message: 'ডিভাইস শনাক্ত করা যায়নি। অনুগ্রহ করে পেজটি রিলোড করুন।',
    };
  }

  try {
    const res = await fetch('/api/license/release', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deviceId: current.deviceId,
      }),
      cache: 'no-store',
    });

    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      trialStartedAt?: number;
      trialExpiresAt?: number;
      contactSettings?: ContactLinksState;
      referral?: ClientReferralSummary;
      message?: string;
    };

    if (!res.ok || !data.ok) {
      return {
        ok: false,
        message:
          data.message ||
          'কোডটি লগআউট/ক্যানসেল করা যায়নি। ইন্টারনেট সংযোগ যাচাই করে আবার চেষ্টা করুন।',
      };
    }

    const next = saveLicenseState({
      deviceId: current.deviceId,
      activated: false,
      maskedCode: null,
      activatedAt: null,
      trialStartedAt:
        typeof data.trialStartedAt === 'number' ? data.trialStartedAt : current.trialStartedAt,
      trialExpiresAt:
        typeof data.trialExpiresAt === 'number' ? data.trialExpiresAt : current.trialExpiresAt,
      trialEntered: false,
      lastSyncedAt: Date.now(),
      contactSettings: data.contactSettings
        ? normalizeContactLinks(data.contactSettings)
        : current.contactSettings,
      referral: data.referral
        ? normalizeReferralSummary(data.referral)
        : current.referral,
    });

    return {
      ok: true,
      message:
        'এই মোবাইল থেকে কোডটি লগআউট/ক্যানসেল করা হয়েছে। এখন আপনার কোডটি অন্য মোবাইলে বা এখানে পুনরায় ব্যবহার করতে পারবেন।',
      state: next,
    };
  } catch {
    return {
      ok: false,
      message:
        'কোডটি লগআউট/ক্যানসেল করে অন্য মোবাইলের জন্য মুক্ত করতে ইন্টারনেট সংযোগ প্রয়োজন।',
    };
  }
}

export async function bindReferralCode(referralCode: string): Promise<ActivateAttemptResult> {
  const current = loadLicenseSnapshot();
  try {
    const res = await fetch('/api/referral/bind', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deviceId: current.deviceId,
        referralCode,
      }),
      cache: 'no-store',
    });

    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      message?: string;
      referral?: ClientReferralSummary;
    };

    if (!res.ok || !data.ok) {
      return {
        ok: false,
        message: data.message || 'রেফার কোড যুক্ত করা যায়নি।',
      };
    }

    const next = saveLicenseState({
      ...current,
      referral: data.referral ? normalizeReferralSummary(data.referral) : current.referral,
    });

    return {
      ok: true,
      message: data.message || 'রেফার কোড যুক্ত হয়েছে!',
      state: next,
    };
  } catch {
    return {
      ok: false,
      message: 'ইন্টারনেট সংযোগ ছাড়া রেফার কোড যাচাই করা যায়নি।',
    };
  }
}

export async function submitWithdrawRequest(params: {
  method: WithdrawMethod;
  walletNumber: string;
  amount: number;
}): Promise<ActivateAttemptResult> {
  const current = loadLicenseSnapshot();
  try {
    const res = await fetch('/api/referral/withdraw', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deviceId: current.deviceId,
        method: params.method,
        walletNumber: params.walletNumber,
        amount: params.amount,
      }),
      cache: 'no-store',
    });

    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      message?: string;
      referral?: ClientReferralSummary;
    };

    if (!res.ok || !data.ok) {
      return {
        ok: false,
        message: data.message || 'টাকা উত্তোলনের অনুরোধ পাঠানো যায়নি।',
      };
    }

    const next = saveLicenseState({
      ...current,
      referral: data.referral ? normalizeReferralSummary(data.referral) : current.referral,
    });

    return {
      ok: true,
      message: data.message || 'টাকা উত্তোলনের অনুরোধ অ্যাডমিনের কাছে পাঠানো হয়েছে!',
      state: next,
    };
  } catch {
    return {
      ok: false,
      message: 'টাকা উত্তোলনের অনুরোধ পাঠাতে ইন্টারনেট সংযোগ প্রয়োজন।',
    };
  }
}

export async function syncUserBasicProfileToServer(payload: {
  ownerName?: string;
  businessName?: string;
  referredByCode?: string;
}): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const current = loadLicenseSnapshot();
  const deviceId = getOrCreateDeviceId();
  if (!deviceId) return false;

  const ownerName = payload.ownerName?.trim() || '';
  const businessName = payload.businessName?.trim() || '';
  const referredByCode = payload.referredByCode?.trim() || getSavedPendingReferralCode() || '';

  try {
    const res = await fetch('/api/license/status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deviceId,
        trialStartedAt: current.trialStartedAt,
        referredByCode: referredByCode || undefined,
        ownerName: ownerName || undefined,
        businessName: businessName || undefined,
      }),
      cache: 'no-store',
    });
    if (!res.ok) return false;
    const data = (await res.json().catch(() => ({}))) as {
      referral?: ClientReferralSummary;
      contactSettings?: ContactLinksState;
    };
    saveLicenseState({
      ...current,
      contactSettings: data.contactSettings
        ? normalizeContactLinks(data.contactSettings)
        : current.contactSettings,
      referral: data.referral ? normalizeReferralSummary(data.referral) : current.referral,
    });
    return true;
  } catch {
    return false;
  }
}

export function getTrialProgressInfo(state: ClientLicenseState, nowMs: number) {
  const remainingMs = state.trialExpiresAt > 0 ? Math.max(0, state.trialExpiresAt - nowMs) : TRIAL_DURATION_MS;
  const expired = !state.activated && state.trialExpiresAt > 0 && nowMs >= state.trialExpiresAt;
  const elapsedMs = Math.min(TRIAL_DURATION_MS, Math.max(0, TRIAL_DURATION_MS - remainingMs));
  const usedPercent = Math.min(100, Math.max(0, Math.round((elapsedMs / TRIAL_DURATION_MS) * 100)));

  return {
    remainingMs,
    expired,
    usedPercent,
  };
}

export function formatRemainingTrialBengali(remainingMs: number, useBn: boolean): string {
  if (remainingMs <= 0) return 'ফ্রি ট্রায়াল শেষ';

  const totalMinutes = Math.ceil(remainingMs / (60 * 1000));
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;

  if (days >= 1) {
    if (hours > 0) {
      return `${formatNumber(days, useBn, 0)} দিন ${formatNumber(hours, useBn, 0)} ঘণ্টা বাকি`;
    }
    return `${formatNumber(days, useBn, 0)} দিন বাকি`;
  }

  if (hours >= 1) {
    return `${formatNumber(hours, useBn, 0)} ঘণ্টা ${formatNumber(mins, useBn, 0)} মিনিট বাকি`;
  }

  return `${formatNumber(Math.max(1, mins), useBn, 0)} মিনিট বাকি`;
}

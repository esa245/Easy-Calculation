import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export const TRIAL_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
export const REFERRAL_REWARD_TAKA = 100;
export const MIN_WITHDRAW_TAKA = 100;

export const VALID_ACTIVATION_CODES: readonly string[] = [
  'kfxmqtprbv-jnhzdwc-001',
  'glvpwhkydn-csfmrjt-002',
  'rtqbxmzfkp-vnwyghd-003',
  'wdjyncvskl-pzmhqbx-004',
  'hpmzrktwqf-ydcgbvn-005',
  'cyfqlxnkgv-btrwjds-006',
  'vnbdjsmrtx-kqgphfw-007',
  'zpgwkhfydc-mxlqtvb-008',
  'tqrmvlpnxj-sfkwygc-009',
  'jxcwkbhszp-dvyfmqn-010',
  'mshydqrfkp-twzcvnb-011',
  'bkznwtgvcx-jprmhfd-012',
  'fdvxpqmklw-rynhstj-013',
  'nlcrgyjtpz-vhxwkbm-014',
  'spwhfqmxdv-kcbzyrn-015',
  'xgyktbrnjm-qdfwlpc-016',
  'wqvcmzphks-gndfbxt-017',
  'pfjdbnwxqy-lmtcrhk-018',
  'drtmkshfvc-xwpzjyn-019',
  'yzhcnlqwgb-mvkpdsr-020',
];

const COMPACT_TO_CANONICAL = new Map<string, string>(
  VALID_ACTIVATION_CODES.map((code) => [code.replace(/[^a-z0-9]/gi, '').toLowerCase(), code])
);

export interface ContactSettings {
  telegram: string;
  telegramLabel: string;
  whatsappChat: string;
  whatsappGroup: string;
  email: string;
}

export const DEFAULT_CONTACT_SETTINGS: ContactSettings = {
  telegram: 'https://t.me/Isahakali32',
  telegramLabel: 't.me/Isahakali32',
  whatsappChat: 'https://wa.me/isahakalli',
  whatsappGroup: 'https://chat.whatsapp.com/CdEldB3Dl0xK7LD4oTjJVU?s=cl&p=a&iam=2',
  email: 'itsesa544@gmail.com',
};

export interface CodeClaimRecord {
  code: string;
  deviceId: string;
  activatedAt: number;
  deviceLabel?: string;
}

export interface TrialRecord {
  deviceId: string;
  startedAt: number;
  expiresAt: number;
}

export interface ReferralProfile {
  deviceId: string;
  code: string; // 6-digit numeric code e.g. '482915'
  createdAt: number;
  referredByCode: string | null;
  rewardGrantedToReferrer: boolean;
  rewardedAt: number | null;
}

export type WithdrawMethod = 'bkash' | 'nagad';
export type WithdrawStatus = 'pending' | 'paid' | 'rejected';

export interface WithdrawRequest {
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

export interface AdminCredential {
  salt: string;
  hash: string;
  createdAt: number;
}

export interface UserBasicProfile {
  ownerName: string;
  businessName: string;
  updatedAt: number;
}

interface LicenseStoreData {
  claims: Record<string, CodeClaimRecord>; // keyed by canonical code
  trials: Record<string, TrialRecord>; // keyed by deviceId
  referrals: Record<string, ReferralProfile>; // keyed by deviceId
  referralCodeIndex: Record<string, string>; // 6-digit code -> deviceId
  rewardedCodes: Record<string, boolean>; // canonical code -> rewarded once
  withdrawals: WithdrawRequest[];
  contactSettings: ContactSettings;
  adminCredential: AdminCredential | null;
  userProfiles: Record<string, UserBasicProfile>; // ONLY name & business name (no expense/ledger data)
}

export interface ReferralSummary {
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
  withdrawals: WithdrawRequest[];
}

export interface LicenseStatusResponse {
  activated: boolean;
  status: 'activated' | 'trial' | 'blocked';
  maskedCode: string | null;
  activatedAt: number | null;
  trialStartedAt: number;
  trialExpiresAt: number;
  remainingMs: number;
  trialExpired: boolean;
  serverNow: number;
  contactSettings: ContactSettings;
  referral: ReferralSummary;
}

// Process-wide fallback signing secret in RAM (shared across Next.js route bundles)
const globalForAdminSession = globalThis as typeof globalThis & {
  __sohojAdminSessionSecret?: string;
};
if (!globalForAdminSession.__sohojAdminSessionSecret) {
  globalForAdminSession.__sohojAdminSessionSecret = crypto.randomBytes(32).toString('hex');
}

function getSessionSecret(): string {
  const envSecret = process.env.ADMIN_SESSION_SECRET?.trim();
  return envSecret && envSecret.length >= 16
    ? envSecret
    : globalForAdminSession.__sohojAdminSessionSecret!;
}

let storeMutex: Promise<unknown> = Promise.resolve();

function runSerialized<T>(fn: () => Promise<T>): Promise<T> {
  const next = storeMutex.then(fn, fn);
  storeMutex = next.catch(() => undefined);
  return next;
}

function getStorePath(): string {
  return path.join(process.cwd(), '.data', 'license-store.json');
}

function getFallbackStorePath(): string {
  return '/tmp/sohoj-hisab-license-store.json';
}

function normalizeContactSettings(raw: unknown): ContactSettings {
  const obj = raw && typeof raw === 'object' ? (raw as Partial<ContactSettings>) : {};
  return {
    telegram:
      sanitizeHttpUrl(obj.telegram) || DEFAULT_CONTACT_SETTINGS.telegram,
    telegramLabel:
      typeof obj.telegramLabel === 'string' && obj.telegramLabel.trim().length > 0
        ? obj.telegramLabel.trim().slice(0, 80)
        : DEFAULT_CONTACT_SETTINGS.telegramLabel,
    whatsappChat:
      sanitizeHttpUrl(obj.whatsappChat) || DEFAULT_CONTACT_SETTINGS.whatsappChat,
    whatsappGroup:
      sanitizeHttpUrl(obj.whatsappGroup) || DEFAULT_CONTACT_SETTINGS.whatsappGroup,
    email:
      sanitizeEmail(obj.email) || DEFAULT_CONTACT_SETTINGS.email,
  };
}

const DEFAULT_FIREBASE_RTDB_URL = 'https://udsob-ccff9-default-rtdb.firebaseio.com';

function sanitizeProfileField(raw: unknown, maxLen = 80): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, maxLen);
}

function normalizeFirebaseRtdbBaseUrl(rawValue: string | undefined): string | null {
  const trimmed = (rawValue || '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol === 'https:' &&
      (parsed.hostname.endsWith('.firebaseio.com') ||
        parsed.hostname.endsWith('.firebasedatabase.app'))
    ) {
      return parsed.toString().replace(/\/+$/, '');
    }
  } catch {
    // Handle cases where a full firebaseConfig snippet was pasted into the env var
  }
  const match = trimmed.match(
    /https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:firebaseio\.com|firebasedatabase\.app)/i
  );
  if (match) {
    return match[0].replace(/\/+$/, '');
  }
  return null;
}

function getFirebaseDatabaseAuthToken(): string | null {
  const rawToken = (process.env.FIREBASE_DATABASE_AUTH || '').trim();
  if (!rawToken) return null;
  // Ignore accidentally pasted JS config snippets or whitespace-containing text
  if (/\s|firebaseConfig|[{}]/i.test(rawToken)) return null;
  return rawToken;
}

function getFirebaseRtdbEndpoint(): string | null {
  const base =
    normalizeFirebaseRtdbBaseUrl(process.env.FIREBASE_DATABASE_URL) ||
    normalizeFirebaseRtdbBaseUrl(DEFAULT_FIREBASE_RTDB_URL);
  if (!base) return null;
  const authToken = getFirebaseDatabaseAuthToken();
  const qs = authToken ? `?auth=${encodeURIComponent(authToken)}` : '';
  return `${base}/sohojHisabStore.json${qs}`;
}

function normalizeStoreData(parsed: Partial<LicenseStoreData> | null | undefined): LicenseStoreData {
  const data = parsed && typeof parsed === 'object' ? parsed : {};
  return {
    claims: data.claims && typeof data.claims === 'object' ? data.claims : {},
    trials: data.trials && typeof data.trials === 'object' ? data.trials : {},
    referrals: data.referrals && typeof data.referrals === 'object' ? data.referrals : {},
    referralCodeIndex:
      data.referralCodeIndex && typeof data.referralCodeIndex === 'object'
        ? data.referralCodeIndex
        : {},
    rewardedCodes:
      data.rewardedCodes && typeof data.rewardedCodes === 'object' ? data.rewardedCodes : {},
    withdrawals: Array.isArray(data.withdrawals) ? data.withdrawals : [],
    contactSettings: normalizeContactSettings(data.contactSettings),
    adminCredential:
      data.adminCredential &&
      typeof data.adminCredential === 'object' &&
      typeof data.adminCredential.salt === 'string' &&
      typeof data.adminCredential.hash === 'string'
        ? data.adminCredential
        : null,
    userProfiles:
      data.userProfiles && typeof data.userProfiles === 'object' ? data.userProfiles : {},
  };
}

async function readStore(): Promise<LicenseStoreData> {
  const rtdbUrl = getFirebaseRtdbEndpoint();
  if (rtdbUrl) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(rtdbUrl, { cache: 'no-store', signal: controller.signal });
      clearTimeout(timeoutId);
      if (res.ok) {
        const remote = (await res.json()) as Partial<LicenseStoreData> | null;
        if (remote && typeof remote === 'object') {
          return normalizeStoreData(remote);
        }
      }
    } catch {
      // Fallback gracefully to local store when RTDB is unreachable or deactivated
    }
  }

  const paths = [getStorePath(), getFallbackStorePath()];
  for (const filePath of paths) {
    try {
      const raw = await fs.readFile(filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<LicenseStoreData>;
      return normalizeStoreData(parsed);
    } catch {
      // try next path
    }
  }
  return normalizeStoreData(null);
}

async function writeStore(data: LicenseStoreData): Promise<void> {
  const clean = normalizeStoreData(data);
  const serialized = JSON.stringify(clean, null, 2);

  // Best-effort sync to Firebase Realtime Database (no user expense/ledger data included)
  const rtdbUrl = getFirebaseRtdbEndpoint();
  if (rtdbUrl) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);
      await fetch(rtdbUrl, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: serialized,
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
    } catch {
      // Keep local backup authoritative if RTDB is unavailable or deactivated
    }
  }

  const primary = getStorePath();
  try {
    await fs.mkdir(path.dirname(primary), { recursive: true });
    const tmpFile = `${primary}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tmpFile, serialized, 'utf8');
    await fs.rename(tmpFile, primary);
    return;
  } catch {
    const fallback = getFallbackStorePath();
    await fs.writeFile(fallback, serialized, 'utf8');
  }
}

export function normalizeCompactCode(rawInput: string): string {
  return String(rawInput || '')
    .replace(/[^a-z0-9]/gi, '')
    .toLowerCase();
}

export function resolveCanonicalCode(rawInput: string): string | null {
  const compact = normalizeCompactCode(rawInput);
  if (compact.length !== 20) return null;
  return COMPACT_TO_CANONICAL.get(compact) ?? null;
}

export function maskLicenseCode(canonicalCode: string): string {
  const parts = canonicalCode.split('-');
  if (parts.length === 3) {
    return `${parts[0].slice(0, 4)}••••••-•••••••-${parts[2]}`;
  }
  return `${canonicalCode.slice(0, 4)}••••••••••••${canonicalCode.slice(-3)}`;
}

export function sanitizeDeviceId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  if (cleaned.length < 8 || cleaned.length > 128) return null;
  return cleaned;
}

export function sanitizeReferralCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  // Convert Bengali digits to ASCII first if someone types Bengali digits
  const converted = raw.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));
  const digitsOnly = converted.replace(/\D/g, '');
  if (digitsOnly.length !== 6) return null;
  return digitsOnly;
}

export function sanitizeBDMobile(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const converted = raw.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));
  const digits = converted.replace(/\D/g, '');
  if (/^01[3-9]\d{8}$/.test(digits)) return digits;
  return null;
}

export function sanitizeHttpUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 400) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function sanitizeEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().toLowerCase();
  if (trimmed.length < 5 || trimmed.length > 120) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return null;
  return trimmed;
}

function clampClientTrialStart(clientTrialStartedAt: unknown, now: number): number | null {
  if (typeof clientTrialStartedAt !== 'number' || !Number.isFinite(clientTrialStartedAt)) {
    return null;
  }
  const minValid = Date.UTC(2024, 0, 1);
  if (clientTrialStartedAt < minValid) return null;
  return Math.min(clientTrialStartedAt, now);
}

function findDeviceClaim(store: LicenseStoreData, deviceId: string): CodeClaimRecord | null {
  for (const claim of Object.values(store.claims)) {
    if (claim && claim.deviceId === deviceId) {
      return claim;
    }
  }
  return null;
}

function generateUnique6DigitCode(store: LicenseStoreData, deviceId: string): string {
  // Deterministic first candidate from sha256(deviceId), falling back to random if collision
  const hashHex = crypto.createHash('sha256').update(deviceId).digest('hex');
  const firstNum = 100000 + (parseInt(hashHex.slice(0, 8), 16) % 900000);
  const firstStr = String(firstNum);
  if (!store.referralCodeIndex[firstStr]) {
    return firstStr;
  }
  for (let i = 0; i < 100; i++) {
    const candidate = String(crypto.randomInt(100000, 1000000));
    if (!store.referralCodeIndex[candidate]) {
      return candidate;
    }
  }
  return String(crypto.randomInt(100000, 1000000));
}

function ensureReferralProfile(
  store: LicenseStoreData,
  deviceId: string,
  now: number,
  candidateReferrerCode?: string | null
): { profile: ReferralProfile; dirty: boolean } {
  let dirty = false;
  let profile = store.referrals[deviceId];

  if (!profile) {
    const code = generateUnique6DigitCode(store, deviceId);
    profile = {
      deviceId,
      code,
      createdAt: now,
      referredByCode: null,
      rewardGrantedToReferrer: false,
      rewardedAt: null,
    };
    store.referrals[deviceId] = profile;
    store.referralCodeIndex[code] = deviceId;
    dirty = true;
  } else if (!store.referralCodeIndex[profile.code]) {
    store.referralCodeIndex[profile.code] = deviceId;
    dirty = true;
  }

  // Bind referredByCode if provided, valid, not self, and not already bound
  if (candidateReferrerCode && !profile.referredByCode && !profile.rewardGrantedToReferrer) {
    const referrerDeviceId = store.referralCodeIndex[candidateReferrerCode];
    if (referrerDeviceId && referrerDeviceId !== deviceId && candidateReferrerCode !== profile.code) {
      profile.referredByCode = candidateReferrerCode;
      dirty = true;
    }
  }

  return { profile, dirty };
}

function computeReferralSummary(store: LicenseStoreData, profile: ReferralProfile): ReferralSummary {
  const myCode = profile.code;
  let joinedCount = 0;
  let paidCount = 0;

  for (const other of Object.values(store.referrals)) {
    if (other && other.referredByCode === myCode && other.deviceId !== profile.deviceId) {
      joinedCount += 1;
      if (other.rewardGrantedToReferrer) {
        paidCount += 1;
      }
    }
  }

  const pendingTrialCount = Math.max(0, joinedCount - paidCount);
  const totalEarnedTaka = paidCount * REFERRAL_REWARD_TAKA;

  const myWithdrawals = store.withdrawals
    .filter((w) => w.referrerDeviceId === profile.deviceId)
    .sort((a, b) => b.createdAt - a.createdAt);

  let pendingWithdrawTaka = 0;
  let paidOutTaka = 0;
  for (const w of myWithdrawals) {
    if (w.status === 'pending') pendingWithdrawTaka += w.amount;
    else if (w.status === 'paid') paidOutTaka += w.amount;
  }

  const availableBalanceTaka = Math.max(0, totalEarnedTaka - pendingWithdrawTaka - paidOutTaka);

  return {
    myCode,
    referredByCode: profile.referredByCode,
    joinedCount,
    pendingTrialCount,
    paidCount,
    rewardPerPaidTaka: REFERRAL_REWARD_TAKA,
    totalEarnedTaka,
    pendingWithdrawTaka,
    paidOutTaka,
    availableBalanceTaka,
    withdrawals: myWithdrawals,
  };
}

export async function getOrInitDeviceStatus(params: {
  deviceId: string;
  clientTrialStartedAt?: unknown;
  referredByCode?: unknown;
  ownerName?: unknown;
  businessName?: unknown;
}): Promise<LicenseStatusResponse> {
  return runSerialized(async () => {
    const store = await readStore();
    const now = Date.now();
    const { deviceId } = params;

    let trial = store.trials[deviceId];
    const validClientStart = clampClientTrialStart(params.clientTrialStartedAt, now);
    let dirty = false;

    if (!trial) {
      const startedAt = validClientStart ?? now;
      trial = {
        deviceId,
        startedAt,
        expiresAt: startedAt + TRIAL_DURATION_MS,
      };
      store.trials[deviceId] = trial;
      dirty = true;
    } else if (validClientStart !== null && validClientStart < trial.startedAt) {
      trial = {
        deviceId,
        startedAt: validClientStart,
        expiresAt: validClientStart + TRIAL_DURATION_MS,
      };
      store.trials[deviceId] = trial;
      dirty = true;
    }

    const sanitizedRefCode = sanitizeReferralCode(params.referredByCode);
    const { profile, dirty: refDirty } = ensureReferralProfile(store, deviceId, now, sanitizedRefCode);
    if (refDirty) dirty = true;

    const cleanOwner = sanitizeProfileField(params.ownerName, 80);
    const cleanBusiness = sanitizeProfileField(params.businessName, 80);
    if (cleanOwner || cleanBusiness) {
      const existingProfile = store.userProfiles[deviceId];
      const nextOwner = cleanOwner || existingProfile?.ownerName || '';
      const nextBusiness = cleanBusiness || existingProfile?.businessName || '';
      if (
        !existingProfile ||
        existingProfile.ownerName !== nextOwner ||
        existingProfile.businessName !== nextBusiness
      ) {
        store.userProfiles[deviceId] = {
          ownerName: nextOwner,
          businessName: nextBusiness,
          updatedAt: now,
        };
        dirty = true;
      }
    }

    if (dirty) {
      await writeStore(store);
    }

    const claim = findDeviceClaim(store, deviceId);
    const remainingMs = Math.max(0, trial.expiresAt - now);
    const trialExpired = now >= trial.expiresAt;
    const referral = computeReferralSummary(store, profile);

    if (claim) {
      return {
        activated: true,
        status: 'activated',
        maskedCode: maskLicenseCode(claim.code),
        activatedAt: claim.activatedAt,
        trialStartedAt: trial.startedAt,
        trialExpiresAt: trial.expiresAt,
        remainingMs,
        trialExpired,
        serverNow: now,
        contactSettings: store.contactSettings,
        referral,
      };
    }

    return {
      activated: false,
      status: trialExpired ? 'blocked' : 'trial',
      maskedCode: null,
      activatedAt: null,
      trialStartedAt: trial.startedAt,
      trialExpiresAt: trial.expiresAt,
      remainingMs,
      trialExpired,
      serverNow: now,
      contactSettings: store.contactSettings,
      referral,
    };
  });
}

export type ActivateCodeResult =
  | {
      ok: true;
      alreadyActivatedOnThisDevice: boolean;
      status: LicenseStatusResponse;
    }
  | {
      ok: false;
      httpStatus: 400 | 409;
      errorCode: 'INVALID_FORMAT' | 'INVALID_CODE' | 'CODE_ALREADY_USED';
      message: string;
    };

export async function activateLicenseCode(params: {
  rawCode: string;
  deviceId: string;
  deviceLabel?: string;
  clientTrialStartedAt?: unknown;
  referredByCode?: unknown;
  ownerName?: unknown;
  businessName?: unknown;
}): Promise<ActivateCodeResult> {
  return runSerialized(async () => {
    const compact = normalizeCompactCode(params.rawCode);
    if (compact.length !== 20) {
      return {
        ok: false,
        httpStatus: 400,
        errorCode: 'INVALID_FORMAT',
        message: 'কোডটি অবশ্যই ২০ অক্ষর/সংখ্যার হতে হবে (যেমন: kfxmqtprbv-jnhzdwc-001)।',
      };
    }

    const canonicalCode = resolveCanonicalCode(params.rawCode);
    if (!canonicalCode) {
      return {
        ok: false,
        httpStatus: 400,
        errorCode: 'INVALID_CODE',
        message: 'এই অ্যাক্টিভেশন কোডটি সঠিক নয়। অনুগ্রহ করে সঠিক ২০ অক্ষরের কোডটি যাচাই করুন।',
      };
    }

    const store = await readStore();
    const now = Date.now();
    const { deviceId } = params;

    const existingClaim = store.claims[canonicalCode];
    if (existingClaim && existingClaim.deviceId !== deviceId) {
      return {
        ok: false,
        httpStatus: 409,
        errorCode: 'CODE_ALREADY_USED',
        message:
          'এই অ্যাক্টিভেশন কোডটি বর্তমানে অন্য একটি মোবাইলে চালু রয়েছে। ওই মোবাইল থেকে কোডটি লগআউট/ক্যানসেল না করা পর্যন্ত এখানে চালু করা যাবে না।',
      };
    }

    const validClientStart = clampClientTrialStart(params.clientTrialStartedAt, now);
    let trial = store.trials[deviceId];
    if (!trial) {
      const startedAt = validClientStart ?? now;
      trial = {
        deviceId,
        startedAt,
        expiresAt: startedAt + TRIAL_DURATION_MS,
      };
      store.trials[deviceId] = trial;
    }

    const sanitizedRefCode = sanitizeReferralCode(params.referredByCode);
    const { profile } = ensureReferralProfile(store, deviceId, now, sanitizedRefCode);

    const cleanOwner = sanitizeProfileField(params.ownerName, 80);
    const cleanBusiness = sanitizeProfileField(params.businessName, 80);
    if (cleanOwner || cleanBusiness) {
      const existingProfile = store.userProfiles[deviceId];
      store.userProfiles[deviceId] = {
        ownerName: cleanOwner || existingProfile?.ownerName || '',
        businessName: cleanBusiness || existingProfile?.businessName || '',
        updatedAt: now,
      };
    }

    const alreadyActivatedOnThisDevice = Boolean(
      existingClaim && existingClaim.deviceId === deviceId
    );

    const claimRecord: CodeClaimRecord = existingClaim ?? {
      code: canonicalCode,
      deviceId,
      activatedAt: now,
      deviceLabel: params.deviceLabel ? String(params.deviceLabel).slice(0, 80) : undefined,
    };

    if (!existingClaim) {
      store.claims[canonicalCode] = claimRecord;
    }

    // Grant ৳100 referral bonus ONLY when buyer purchases/activates a paid code
    // and only once per buyer device & once per canonical license code
    if (
      profile.referredByCode &&
      !profile.rewardGrantedToReferrer &&
      !store.rewardedCodes[canonicalCode]
    ) {
      const referrerDeviceId = store.referralCodeIndex[profile.referredByCode];
      if (referrerDeviceId && referrerDeviceId !== deviceId) {
        profile.rewardGrantedToReferrer = true;
        profile.rewardedAt = now;
        store.rewardedCodes[canonicalCode] = true;
      }
    }

    await writeStore(store);

    const remainingMs = Math.max(0, trial.expiresAt - now);
    return {
      ok: true,
      alreadyActivatedOnThisDevice,
      status: {
        activated: true,
        status: 'activated',
        maskedCode: maskLicenseCode(claimRecord.code),
        activatedAt: claimRecord.activatedAt,
        trialStartedAt: trial.startedAt,
        trialExpiresAt: trial.expiresAt,
        remainingMs,
        trialExpired: now >= trial.expiresAt,
        serverNow: now,
        contactSettings: store.contactSettings,
        referral: computeReferralSummary(store, profile),
      },
    };
  });
}

export async function releaseLicenseForDevice(params: {
  deviceId: string;
}): Promise<{
  ok: true;
  released: boolean;
  status: LicenseStatusResponse;
}> {
  return runSerialized(async () => {
    const store = await readStore();
    const now = Date.now();
    const { deviceId } = params;

    let released = false;
    for (const [codeKey, claim] of Object.entries(store.claims)) {
      if (claim && claim.deviceId === deviceId) {
        delete store.claims[codeKey];
        released = true;
      }
    }

    let trial = store.trials[deviceId];
    if (!trial) {
      trial = {
        deviceId,
        startedAt: now,
        expiresAt: now + TRIAL_DURATION_MS,
      };
      store.trials[deviceId] = trial;
    }

    const { profile } = ensureReferralProfile(store, deviceId, now, null);

    await writeStore(store);

    const remainingMs = Math.max(0, trial.expiresAt - now);
    const trialExpired = now >= trial.expiresAt;

    return {
      ok: true,
      released,
      status: {
        activated: false,
        status: trialExpired ? 'blocked' : 'trial',
        maskedCode: null,
        activatedAt: null,
        trialStartedAt: trial.startedAt,
        trialExpiresAt: trial.expiresAt,
        remainingMs,
        trialExpired,
        serverNow: now,
        contactSettings: store.contactSettings,
        referral: computeReferralSummary(store, profile),
      },
    };
  });
}

export async function bindReferralCodeForDevice(params: {
  deviceId: string;
  referralCode: string;
}): Promise<{
  ok: boolean;
  message: string;
  referral?: ReferralSummary;
}> {
  return runSerialized(async () => {
    const cleanCode = sanitizeReferralCode(params.referralCode);
    if (!cleanCode) {
      return {
        ok: false,
        message: 'সঠিক ৬ সংখ্যার রেফার কোড দিন।',
      };
    }

    const store = await readStore();
    const now = Date.now();
    const { profile } = ensureReferralProfile(store, params.deviceId, now, null);

    if (profile.code === cleanCode) {
      return {
        ok: false,
        message: 'নিজের রেফার কোড নিজে ব্যবহার করা যাবে না।',
      };
    }

    const ownerDeviceId = store.referralCodeIndex[cleanCode];
    if (!ownerDeviceId) {
      return {
        ok: false,
        message: 'এই ৬ সংখ্যার রেফার কোডটি খুঁজে পাওয়া যায়নি।',
      };
    }

    if (profile.referredByCode && profile.referredByCode !== cleanCode) {
      return {
        ok: false,
        message: `আপনি ইতিমধ্যেই রেফার কোড (${profile.referredByCode}) যুক্ত করেছেন।`,
      };
    }

    profile.referredByCode = cleanCode;
    await writeStore(store);

    return {
      ok: true,
      message: 'রেফার কোড সফলভাবে যুক্ত হয়েছে! পেইড অ্যাক্টিভ করলে আপনার বন্ধুর একাউন্টে ৳১০০ যোগ হবে।',
      referral: computeReferralSummary(store, profile),
    };
  });
}

export async function createWithdrawRequest(params: {
  deviceId: string;
  method: unknown;
  walletNumber: unknown;
  amount: unknown;
}): Promise<{
  ok: boolean;
  httpStatus: 200 | 400;
  message: string;
  referral?: ReferralSummary;
  withdrawRequest?: WithdrawRequest;
}> {
  return runSerialized(async () => {
    const method: WithdrawMethod | null =
      params.method === 'bkash' || params.method === 'nagad' ? params.method : null;
    if (!method) {
      return {
        ok: false,
        httpStatus: 400,
        message: 'অনুগ্রহ করে বিকাশ অথবা নগদ মাধ্যম নির্বাচন করুন।',
      };
    }

    const walletNumber = sanitizeBDMobile(params.walletNumber);
    if (!walletNumber) {
      return {
        ok: false,
        httpStatus: 400,
        message: 'সঠিক ১১ সংখ্যার বিকাশ/নগদ মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।',
      };
    }

    const parsedAmount = Math.floor(Number(params.amount));
    if (!Number.isFinite(parsedAmount) || parsedAmount < MIN_WITHDRAW_TAKA) {
      return {
        ok: false,
        httpStatus: 400,
        message: `সর্বনিম্ন উত্তোলনযোগ্য পরিমাণ ৳${MIN_WITHDRAW_TAKA} টাকা।`,
      };
    }

    const store = await readStore();
    const now = Date.now();
    const { profile } = ensureReferralProfile(store, params.deviceId, now, null);
    const summary = computeReferralSummary(store, profile);

    if (parsedAmount > summary.availableBalanceTaka) {
      return {
        ok: false,
        httpStatus: 400,
        message: `আপনার উত্তোলনযোগ্য ব্যালেন্স আছে ৳${summary.availableBalanceTaka} টাকা। রেফার করা ব্যবহারকারী পেইড কোড কিনলে প্রতি জনে ৳১০০ করে চালু হবে।`,
      };
    }

    const reqRecord: WithdrawRequest = {
      id: `wd_${crypto.randomUUID().slice(0, 12)}`,
      referrerDeviceId: params.deviceId,
      referrerCode: profile.code,
      method,
      walletNumber,
      amount: parsedAmount,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    };

    store.withdrawals.unshift(reqRecord);
    await writeStore(store);

    return {
      ok: true,
      httpStatus: 200,
      message: `${method === 'bkash' ? 'বিকাশ' : 'নগদ'} নম্বরে ৳${parsedAmount} টাকা উত্তোলনের অনুরোধ অ্যাডমিনের কাছে পাঠানো হয়েছে!`,
      referral: computeReferralSummary(store, profile),
      withdrawRequest: reqRecord,
    };
  });
}

// ==================== ADMIN AUTH & OPERATIONS ====================

function hashPasscodeWithSalt(passcode: string, salt: string): string {
  return crypto.scryptSync(passcode, salt, 64).toString('hex');
}

function timingSafeMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function createAdminSessionToken(): string {
  const payload = {
    role: 'admin',
    iat: Date.now(),
    exp: Date.now() + 12 * 60 * 60 * 1000, // 12 hours
    nonce: crypto.randomBytes(8).toString('hex'),
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAdminSessionToken(authHeader: string | null): boolean {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  if (!timingSafeMatch(sig, expectedSig)) return false;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    if (parsed.role !== 'admin') return false;
    if (typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return false;
    return true;
  } catch {
    return false;
  }
}

export async function getAdminAuthSetupState(): Promise<{
  needsFirstTimeSetup: boolean;
  envPasscodeConfigured: boolean;
}> {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass && envPass.length > 0) {
    return {
      needsFirstTimeSetup: false,
      envPasscodeConfigured: true,
    };
  }
  const store = await readStore();
  return {
    needsFirstTimeSetup: !store.adminCredential,
    envPasscodeConfigured: false,
  };
}

export async function authenticateOrSetupAdmin(params: {
  passcode: string;
  mode: 'login' | 'setup';
}): Promise<{
  ok: boolean;
  httpStatus: 200 | 400 | 401 | 409;
  message: string;
  token?: string;
}> {
  return runSerialized(async () => {
    const cleanPass = typeof params.passcode === 'string' ? params.passcode.trim() : '';
    if (cleanPass.length < 4 || cleanPass.length > 64) {
      return {
        ok: false,
        httpStatus: 400,
        message: 'পাসকোড কমপক্ষে ৪ অক্ষর বা সংখ্যার হতে হবে।',
      };
    }

    const envPass = process.env.ADMIN_PASSCODE?.trim();
    if (envPass && envPass.length > 0) {
      if (params.mode === 'setup') {
        return {
          ok: false,
          httpStatus: 409,
          message: 'অ্যাডমিন পাসকোড ইতিমধ্যেই সেট করা আছে।',
        };
      }
      if (!timingSafeMatch(cleanPass, envPass)) {
        return {
          ok: false,
          httpStatus: 401,
          message: 'অ্যাডমিন পাসকোড সঠিক নয়।',
        };
      }
      return {
        ok: true,
        httpStatus: 200,
        message: 'অ্যাডমিন প্যানেল আনলক হয়েছে।',
        token: createAdminSessionToken(),
      };
    }

    const store = await readStore();
    if (params.mode === 'setup') {
      if (store.adminCredential) {
        return {
          ok: false,
          httpStatus: 409,
          message: 'অ্যাডমিন পাসকোড আগেই সেট করা হয়েছে। লগইন করতে আপনার পাসকোড দিন।',
        };
      }
      const salt = crypto.randomBytes(16).toString('hex');
      store.adminCredential = {
        salt,
        hash: hashPasscodeWithSalt(cleanPass, salt),
        createdAt: Date.now(),
      };
      await writeStore(store);
      return {
        ok: true,
        httpStatus: 200,
        message: 'অ্যাডমিন পাসকোড সেট করা হয়েছে এবং প্যানেল আনলক হয়েছে!',
        token: createAdminSessionToken(),
      };
    }

    if (!store.adminCredential) {
      return {
        ok: false,
        httpStatus: 400,
        message: 'প্রথমে আপনার নিজের অ্যাডমিন পাসকোড সেট করুন।',
      };
    }

    const candidateHash = hashPasscodeWithSalt(cleanPass, store.adminCredential.salt);
    if (!timingSafeMatch(candidateHash, store.adminCredential.hash)) {
      return {
        ok: false,
        httpStatus: 401,
        message: 'অ্যাডমিন পাসকোড সঠিক নয়।',
      };
    }

    return {
      ok: true,
      httpStatus: 200,
      message: 'অ্যাডমিন প্যানেল আনলক হয়েছে।',
      token: createAdminSessionToken(),
    };
  });
}

export interface AdminReferrerRow {
  code: string;
  deviceId: string;
  joinedCount: number;
  paidCount: number;
  earnedTaka: number;
  pendingWithdrawTaka: number;
  paidOutTaka: number;
  availableBalanceTaka: number;
}

export interface AdminUserRow {
  deviceId: string;
  ownerName: string | null;
  businessName: string | null;
  referralCode: string | null;
  referredByCode: string | null;
  referralCount: number;
  paid: boolean;
  maskedCode: string | null;
  activatedAt: number | null;
  trialStartedAt: number | null;
  trialExpiresAt: number | null;
  trialExpired: boolean;
  deviceLabel?: string;
}

export interface AdminDashboardData {
  stats: {
    activePaidDevices: number;
    totalDevices: number;
    totalPaidReferrals: number;
    pendingWithdrawCount: number;
    pendingWithdrawTaka: number;
    totalPaidOutTaka: number;
  };
  users: AdminUserRow[];
  withdrawals: WithdrawRequest[];
  referrers: AdminReferrerRow[];
  contactSettings: ContactSettings;
}

export async function getAdminDashboardData(): Promise<AdminDashboardData> {
  const store = await readStore();
  const now = Date.now();

  const activePaidDevices = Object.keys(store.claims).length;
  const totalDevices = Math.max(
    Object.keys(store.trials).length,
    Object.keys(store.referrals).length,
    activePaidDevices
  );

  let totalPaidReferrals = 0;
  const refStatsMap = new Map<
    string,
    { joined: number; paid: number }
  >();

  for (const prof of Object.values(store.referrals)) {
    if (!prof) continue;
    if (!refStatsMap.has(prof.code)) {
      refStatsMap.set(prof.code, { joined: 0, paid: 0 });
    }
    if (prof.referredByCode) {
      const parent = refStatsMap.get(prof.referredByCode) ?? { joined: 0, paid: 0 };
      parent.joined += 1;
      if (prof.rewardGrantedToReferrer) {
        parent.paid += 1;
        totalPaidReferrals += 1;
      }
      refStatsMap.set(prof.referredByCode, parent);
    }
  }

  let pendingWithdrawCount = 0;
  let pendingWithdrawTaka = 0;
  let totalPaidOutTaka = 0;

  const wdByCode = new Map<string, { pending: number; paid: number }>();
  for (const w of store.withdrawals) {
    const entry = wdByCode.get(w.referrerCode) ?? { pending: 0, paid: 0 };
    if (w.status === 'pending') {
      pendingWithdrawCount += 1;
      pendingWithdrawTaka += w.amount;
      entry.pending += w.amount;
    } else if (w.status === 'paid') {
      totalPaidOutTaka += w.amount;
      entry.paid += w.amount;
    }
    wdByCode.set(w.referrerCode, entry);
  }

  const referrers: AdminReferrerRow[] = [];
  for (const [code, counts] of refStatsMap.entries()) {
    if (counts.joined === 0 && !wdByCode.has(code)) continue;
    const wd = wdByCode.get(code) ?? { pending: 0, paid: 0 };
    const earnedTaka = counts.paid * REFERRAL_REWARD_TAKA;
    referrers.push({
      code,
      deviceId: store.referralCodeIndex[code] || '',
      joinedCount: counts.joined,
      paidCount: counts.paid,
      earnedTaka,
      pendingWithdrawTaka: wd.pending,
      paidOutTaka: wd.paid,
      availableBalanceTaka: Math.max(0, earnedTaka - wd.pending - wd.paid),
    });
  }

  referrers.sort((a, b) => b.paidCount - a.paidCount || b.joinedCount - a.joinedCount);

  // Build unified users list (Paid = active valid 20-character code, Unpaid = trial/no active code)
  const claimByDevice = new Map<string, CodeClaimRecord>();
  for (const claim of Object.values(store.claims)) {
    if (
      claim &&
      claim.deviceId &&
      normalizeCompactCode(claim.code).length === 20 &&
      resolveCanonicalCode(claim.code)
    ) {
      claimByDevice.set(claim.deviceId, claim);
    }
  }

  const allDeviceIds = new Set<string>([
    ...Object.keys(store.trials),
    ...Object.keys(store.referrals),
    ...Object.keys(store.userProfiles),
    ...Array.from(claimByDevice.keys()),
  ]);

  const users: AdminUserRow[] = [];
  for (const deviceId of allDeviceIds) {
    const claim = claimByDevice.get(deviceId) ?? null;
    const trial = store.trials[deviceId] ?? null;
    const ref = store.referrals[deviceId] ?? null;
    const basicProfile = store.userProfiles[deviceId] ?? null;
    const trialExpired = trial ? now >= trial.expiresAt : false;
    const referralCount = ref ? (refStatsMap.get(ref.code)?.joined ?? 0) : 0;

    users.push({
      deviceId,
      ownerName: basicProfile?.ownerName || null,
      businessName: basicProfile?.businessName || null,
      referralCode: ref ? ref.code : null,
      referredByCode: ref ? ref.referredByCode : null,
      referralCount,
      paid: Boolean(claim),
      maskedCode: claim ? maskLicenseCode(claim.code) : null,
      activatedAt: claim ? claim.activatedAt : null,
      trialStartedAt: trial ? trial.startedAt : ref ? ref.createdAt : null,
      trialExpiresAt: trial ? trial.expiresAt : null,
      trialExpired,
      deviceLabel: claim?.deviceLabel,
    });
  }

  users.sort(
    (a, b) =>
      Number(b.paid) - Number(a.paid) ||
      b.referralCount - a.referralCount ||
      (b.activatedAt ?? b.trialStartedAt ?? 0) - (a.activatedAt ?? a.trialStartedAt ?? 0)
  );

  return {
    stats: {
      activePaidDevices,
      totalDevices,
      totalPaidReferrals,
      pendingWithdrawCount,
      pendingWithdrawTaka,
      totalPaidOutTaka,
    },
    users,
    withdrawals: [...store.withdrawals].sort((a, b) => b.createdAt - a.createdAt),
    referrers,
    contactSettings: store.contactSettings,
  };
}

export async function updateWithdrawStatusByAdmin(params: {
  id: string;
  status: 'paid' | 'rejected';
  note?: string;
}): Promise<{ ok: boolean; message: string }> {
  return runSerialized(async () => {
    const store = await readStore();
    const target = store.withdrawals.find((w) => w.id === params.id);
    if (!target) {
      return { ok: false, message: 'উত্তোলন অনুরোধটি পাওয়া যায়নি।' };
    }
    if (target.status !== 'pending') {
      return { ok: false, message: 'এই অনুরোধটি ইতিমধ্যেই প্রক্রিয়াকরণ করা হয়েছে।' };
    }

    target.status = params.status;
    target.updatedAt = Date.now();
    if (typeof params.note === 'string' && params.note.trim()) {
      target.note = params.note.trim().slice(0, 120);
    }

    await writeStore(store);

    return {
      ok: true,
      message:
        params.status === 'paid'
          ? `৳${target.amount} (${target.method === 'bkash' ? 'বিকাশ' : 'নগদ'}: ${target.walletNumber}) পরিশোধিত হিসেবে সেভ হয়েছে।`
          : 'উত্তোলন অনুরোধটি বাতিল করা হয়েছে এবং ব্যালেন্স ফেরত দেওয়া হয়েছে।',
    };
  });
}

export async function updateContactSettingsByAdmin(params: {
  telegram?: unknown;
  telegramLabel?: unknown;
  whatsappChat?: unknown;
  whatsappGroup?: unknown;
  email?: unknown;
}): Promise<{ ok: boolean; message: string; contactSettings?: ContactSettings }> {
  return runSerialized(async () => {
    const telegram = sanitizeHttpUrl(params.telegram);
    const whatsappChat = sanitizeHttpUrl(params.whatsappChat);
    const whatsappGroup = sanitizeHttpUrl(params.whatsappGroup);
    const email = sanitizeEmail(params.email);

    if (!telegram || !whatsappChat || !whatsappGroup) {
      return {
        ok: false,
        message: 'সকল লিংক অবশ্যই সঠিক http:// বা https:// ঠিকানা হতে হবে।',
      };
    }

    if (!email) {
      return {
        ok: false,
        message: 'সঠিক ইমেইল ঠিকানা লিখুন।',
      };
    }

    const rawLabel =
      typeof params.telegramLabel === 'string' ? params.telegramLabel.trim().slice(0, 80) : '';
    const telegramLabel =
      rawLabel || telegram.replace(/^https?:\/\//i, '').replace(/\/+$/, '');

    const store = await readStore();
    store.contactSettings = {
      telegram,
      telegramLabel,
      whatsappChat,
      whatsappGroup,
      email,
    };
    await writeStore(store);

    return {
      ok: true,
      message: 'যোগাযোগের তথ্য সফলভাবে হালনাগাদ হয়েছে! অ্যাক্টিভেশন পেজে সাথে সাথে নতুন তথ্য দেখাবে।',
      contactSettings: store.contactSettings,
    };
  });
}


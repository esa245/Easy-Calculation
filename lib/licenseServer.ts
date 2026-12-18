import fs from 'node:fs/promises';
import path from 'node:path';

export const TRIAL_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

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

interface LicenseStoreData {
  claims: Record<string, CodeClaimRecord>; // keyed by canonical code
  trials: Record<string, TrialRecord>;     // keyed by deviceId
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
}

const DEFAULT_STORE: LicenseStoreData = {
  claims: {},
  trials: {},
};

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

async function readStore(): Promise<LicenseStoreData> {
  const paths = [getStorePath(), getFallbackStorePath()];
  for (const filePath of paths) {
    try {
      const raw = await fs.readFile(filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<LicenseStoreData>;
      return {
        claims: parsed.claims && typeof parsed.claims === 'object' ? parsed.claims : {},
        trials: parsed.trials && typeof parsed.trials === 'object' ? parsed.trials : {},
      };
    } catch {
      // try next path
    }
  }
  return {
    claims: {},
    trials: {},
  };
}

async function writeStore(data: LicenseStoreData): Promise<void> {
  const serialized = JSON.stringify(data, null, 2);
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

export async function getOrInitDeviceStatus(params: {
  deviceId: string;
  clientTrialStartedAt?: unknown;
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

    if (dirty) {
      await writeStore(store);
    }

    const claim = findDeviceClaim(store, deviceId);
    const remainingMs = Math.max(0, trial.expiresAt - now);
    const trialExpired = now >= trial.expiresAt;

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
      },
    };
  });
}

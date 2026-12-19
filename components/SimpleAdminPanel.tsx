'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  RefreshCw,
  Save,
  Search,
  Send,
  ShieldCheck,
  Smartphone,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import { formatNumber } from '@/lib/ledger';
import {
  ContactLinksState,
  WithdrawMethod,
  WithdrawStatus,
  updateLocalContactSettings,
} from '@/lib/licenseClient';

interface AdminUserItem {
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

interface AdminWithdrawItem {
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

interface SimpleAdminPanelProps {
  useBengaliDigits: boolean;
  onToast: (msg: string) => void;
}

export default function SimpleAdminPanel({
  useBengaliDigits,
  onToast,
}: SimpleAdminPanelProps) {
  // In-memory session token (never persisted in localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [checkingSetup, setCheckingSetup] = useState(true);
  const [needsFirstTimeSetup, setNeedsFirstTimeSetup] = useState(false);

  // Auth form state
  const [passcodeInput, setPasscodeInput] = useState('');
  const [confirmPasscodeInput, setConfirmPasscodeInput] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Clean tabs: Users (Paid/Unpaid) | Withdrawals | Contacts
  const [activeTab, setActiveTab] = useState<'users' | 'withdrawals' | 'contacts'>('users');
  const [userFilter, setUserFilter] = useState<'all' | 'paid' | 'unpaid'>('all');
  const [userSearch, setUserSearch] = useState('');
  const [loadingDashboard, setLoadingDashboard] = useState(false);
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [withdrawals, setWithdrawals] = useState<AdminWithdrawItem[]>([]);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  // Contact settings form state
  const [contactsForm, setContactsForm] = useState<ContactLinksState>({
    telegram: '',
    telegramLabel: '',
    whatsappChat: '',
    whatsappGroup: '',
    email: '',
  });
  const [savingContacts, setSavingContacts] = useState(false);
  const [contactMsg, setContactMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/auth', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data: { needsFirstTimeSetup?: boolean }) => {
        if (!active) return;
        setNeedsFirstTimeSetup(Boolean(data.needsFirstTimeSetup));
      })
      .catch(() => {
        // ignore
      })
      .finally(() => {
        if (active) setCheckingSetup(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const loadDashboard = useCallback(async (token: string) => {
    setLoadingDashboard(true);
    try {
      const res = await fetch('/api/admin/dashboard', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: 'no-store',
      });
      if (res.status === 401) {
        setAdminToken(null);
        setAuthError('সেশনের সময় শেষ হয়েছে, অনুগ্রহ করে আবার পাসকোড দিন।');
        return;
      }
      const data = (await res.json()) as {
        ok?: boolean;
        users?: AdminUserItem[];
        withdrawals?: AdminWithdrawItem[];
        contactSettings?: ContactLinksState;
      };
      if (data.ok) {
        if (Array.isArray(data.users)) setUsers(data.users);
        if (Array.isArray(data.withdrawals)) setWithdrawals(data.withdrawals);
        if (data.contactSettings) setContactsForm(data.contactSettings);
      }
    } finally {
      setLoadingDashboard(false);
    }
  }, []);

  const paidUsersCount = useMemo(() => users.filter((u) => u.paid).length, [users]);
  const unpaidUsersCount = useMemo(() => users.filter((u) => !u.paid).length, [users]);
  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (userFilter === 'paid' && !u.paid) return false;
      if (userFilter === 'unpaid' && u.paid) return false;
      if (!q) return true;
      const fields = [
        u.deviceId,
        u.ownerName || '',
        u.businessName || '',
        u.referralCode || '',
        u.referredByCode || '',
        u.maskedCode || '',
      ];
      return fields.some((f) => f.toLowerCase().includes(q));
    });
  }, [users, userFilter, userSearch]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (passcodeInput.trim().length < 4) {
      setAuthError('পাসকোড কমপক্ষে ৪ অক্ষর বা সংখ্যার হতে হবে।');
      return;
    }

    if (needsFirstTimeSetup && passcodeInput.trim() !== confirmPasscodeInput.trim()) {
      setAuthError('দুটি পাসকোড একরকম নয়। আবার যাচাই করুন।');
      return;
    }

    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          passcode: passcodeInput.trim(),
          mode: needsFirstTimeSetup ? 'setup' : 'login',
        }),
        cache: 'no-store',
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        token?: string;
      };
      if (!res.ok || !data.ok || !data.token) {
        setAuthError(data.message || 'অ্যাডমিন আনলক করা যায়নি।');
        return;
      }

      setAdminToken(data.token);
      setNeedsFirstTimeSetup(false);
      setPasscodeInput('');
      setConfirmPasscodeInput('');
      onToast(data.message || 'অ্যাডমিন প্যানেল চালু হয়েছে');
      void loadDashboard(data.token);
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleWithdrawAction = async (id: string, status: 'paid' | 'rejected') => {
    if (!adminToken) return;
    setActionBusyId(id);
    try {
      const res = await fetch('/api/admin/withdrawals', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ id, status }),
        cache: 'no-store',
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
      };
      if (res.status === 401) {
        setAdminToken(null);
        return;
      }
      onToast(data.message || (data.ok ? 'সম্পন্ন হয়েছে' : 'সমস্যা হয়েছে'));
      if (data.ok) {
        await loadDashboard(adminToken);
      }
    } finally {
      setActionBusyId(null);
    }
  };

  const handleSaveContacts = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setContactMsg(null);
    setSavingContacts(true);
    try {
      const res = await fetch('/api/admin/contacts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(contactsForm),
        cache: 'no-store',
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        contactSettings?: ContactLinksState;
      };
      if (res.status === 401) {
        setAdminToken(null);
        return;
      }
      if (!res.ok || !data.ok) {
        setContactMsg({
          type: 'err',
          text: data.message || 'যোগাযোগের তথ্য সংরক্ষণ করা যায়নি।',
        });
        return;
      }
      if (data.contactSettings) {
        setContactsForm(data.contactSettings);
        updateLocalContactSettings(data.contactSettings);
      }
      setContactMsg({
        type: 'ok',
        text: data.message || 'যোগাযোগের তথ্য হালনাগাদ হয়েছে!',
      });
      onToast('যোগাযোগের তথ্য পরিবর্তন করা হয়েছে');
    } finally {
      setSavingContacts(false);
    }
  };

  if (checkingSetup) {
    return (
      <div className="bg-white border border-slate-200/90 rounded-2xl p-6 text-center text-sm text-slate-600">
        অ্যাডমিন প্যানেল প্রস্তুত হচ্ছে...
      </div>
    );
  }

  // Locked View (First-time setup OR Login with passcode)
  if (!adminToken) {
    return (
      <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 space-y-5 shadow-2xs">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              {needsFirstTimeSetup
                ? 'অ্যাডমিন পাসকোড সেট করুন (প্রথমবার)'
                : 'অ্যাডমিন প্যানেল খুলুন'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-relaxed">
              {needsFirstTimeSetup
                ? 'আপনার নিজের জন্য একটি গোপন অ্যাডমিন পাসকোড সেট করুন।'
                : 'ব্যবহারকারী তালিকা, টাকা উত্তোলন ও যোগাযোগের তথ্য দেখতে পাসকোড দিন।'}
            </p>
          </div>
        </div>

        <form onSubmit={handleAuthSubmit} className="space-y-3.5">
          <div>
            <label
              htmlFor="admin-passcode-input"
              className="block text-xs font-bold text-slate-700 mb-1"
            >
              {needsFirstTimeSetup ? 'নতুন অ্যাডমিন পাসকোড (কমপক্ষে ৪ অক্ষর)' : 'অ্যাডমিন পাসকোড'}
            </label>
            <input
              id="admin-passcode-input"
              type="password"
              value={passcodeInput}
              onChange={(e) => {
                setPasscodeInput(e.target.value);
                if (authError) setAuthError(null);
              }}
              placeholder="••••••••"
              autoComplete="off"
              className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-slate-200 focus:border-[#137C50] text-sm text-slate-900 outline-none"
            />
          </div>

          {needsFirstTimeSetup && (
            <div>
              <label
                htmlFor="admin-passcode-confirm"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                পাসকোড পুনরায় লিখুন
              </label>
              <input
                id="admin-passcode-confirm"
                type="password"
                value={confirmPasscodeInput}
                onChange={(e) => {
                  setConfirmPasscodeInput(e.target.value);
                  if (authError) setAuthError(null);
                }}
                placeholder="••••••••"
                autoComplete="off"
                className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-slate-200 focus:border-[#137C50] text-sm text-slate-900 outline-none"
              />
            </div>
          )}

          {authError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <p className="font-medium">{authError}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={authSubmitting}
            className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {authSubmitting ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <KeyRound className="w-4 h-4" />
            )}
            <span>
              {authSubmitting
                ? 'যাচাই হচ্ছে...'
                : needsFirstTimeSetup
                ? 'পাসকোড সেট ও প্যানেল খুলুন'
                : 'অ্যাডমিন প্যানেল খুলুন'}
            </span>
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {/* Minimal Tab Strip + Refresh & Lock */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-1.5 flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex-1 grid grid-cols-3 gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`min-h-[40px] px-2.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'users'
                ? 'bg-[#137C50] text-white'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Users className="w-4 h-4 shrink-0" />
            <span className="truncate">ব্যবহারকারী</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('withdrawals')}
            className={`min-h-[40px] px-2.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'withdrawals'
                ? 'bg-[#137C50] text-white'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Wallet className="w-4 h-4 shrink-0" />
            <span className="truncate">টাকা উত্তোলন</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('contacts')}
            className={`min-h-[40px] px-2.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'contacts'
                ? 'bg-[#137C50] text-white'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span className="truncate">যোগাযোগ</span>
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => void loadDashboard(adminToken)}
            disabled={loadingDashboard}
            aria-label="রিফ্রেশ"
            title="রিফ্রেশ"
            className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 inline-flex items-center justify-center cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loadingDashboard ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => setAdminToken(null)}
            aria-label="লক করুন"
            title="লক করুন"
            className="min-h-[40px] min-w-[40px] rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-[#DC2626] inline-flex items-center justify-center cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Tab 1: Users List (Paid vs Unpaid) */}
      {activeTab === 'users' && (
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                ব্যবহারকারীদের তালিকা
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                যারা ২০ সংখ্যার কোড অ্যাক্টিভ করেছে, শুধু তারাই পেমেন্ট ইউজার হিসেবে গণ্য হবে।
              </p>
            </div>

            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => setUserFilter('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  userFilter === 'all'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                সবাই ({formatNumber(users.length, useBengaliDigits, 0)})
              </button>
              <button
                type="button"
                onClick={() => setUserFilter('paid')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  userFilter === 'paid'
                    ? 'bg-[#137C50] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                পেমেন্ট করেছে ({formatNumber(paidUsersCount, useBengaliDigits, 0)})
              </button>
              <button
                type="button"
                onClick={() => setUserFilter('unpaid')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  userFilter === 'unpaid'
                    ? 'bg-amber-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                পেমেন্ট করেনি ({formatNumber(unpaidUsersCount, useBengaliDigits, 0)})
              </button>
            </div>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="নাম, ব্যবসার নাম, আইডি বা রেফার কোড দিয়ে খুঁজুন..."
              className="w-full min-h-[40px] pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 focus:border-[#137C50] text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 outline-none"
            />
          </div>

          {filteredUsers.length === 0 ? (
            <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-6 text-center text-xs sm:text-sm text-slate-500">
              {userSearch.trim()
                ? 'খোঁজার সাথে মিলিয়ে কোনো ব্যবহারকারী পাওয়া যায়নি।'
                : userFilter === 'paid'
                ? 'এখনো কেউ পেমেন্ট করে কোড অ্যাক্টিভ করেনি।'
                : userFilter === 'unpaid'
                ? 'পেমেন্ট ছাড়া কোনো ব্যবহারকারী নেই।'
                : 'এখনো কোনো ব্যবহারকারী পাওয়া যায়নি।'}
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredUsers.map((u) => (
                <div
                  key={u.deviceId}
                  className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                    u.paid
                      ? 'border-emerald-200 bg-emerald-50/35'
                      : 'border-slate-200/90 bg-white'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                          u.paid
                            ? 'bg-emerald-100 text-[#0F5E3C]'
                            : u.trialExpired
                            ? 'bg-red-100 text-red-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {u.paid ? (
                          <>
                            <ShieldCheck className="w-3 h-3" />
                            <span>পেমেন্ট করেছে</span>
                          </>
                        ) : u.trialExpired ? (
                          <>
                            <Clock className="w-3 h-3" />
                            <span>পেমেন্ট করেনি (মেয়াদ শেষ)</span>
                          </>
                        ) : (
                          <>
                            <Clock className="w-3 h-3" />
                            <span>পেমেন্ট করেনি (ট্রায়াল)</span>
                          </>
                        )}
                      </span>

                      {u.ownerName && (
                        <span className="text-xs sm:text-sm font-bold text-slate-900">
                          {u.ownerName}
                        </span>
                      )}

                      {u.businessName && (
                        <span className="text-[11px] font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md">
                          {u.businessName}
                        </span>
                      )}

                      {u.referralCode && (
                        <span className="text-[11px] font-mono font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md">
                          রেফার কোড: {u.referralCode}
                        </span>
                      )}

                      {u.referredByCode && (
                        <span className="text-[11px] text-slate-500">
                          আমন্ত্রিত: <strong className="font-mono">{u.referredByCode}</strong>
                        </span>
                      )}
                    </div>

                    <p className="text-[11px] text-slate-500 font-mono truncate">
                      আইডি: {u.deviceId}
                      {u.maskedCode ? ` · কোড: ${u.maskedCode}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center sm:flex-col sm:items-end justify-between gap-1 shrink-0">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#137C50] bg-[#E7F6EE] px-3 py-1 rounded-full tabular-nums">
                      <Users className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        রেফার: {formatNumber(u.referralCount ?? 0, useBengaliDigits, 0)} জন
                      </span>
                    </span>

                    <div className="text-[11px] text-slate-500">
                      {u.paid && u.activatedAt ? (
                        <span>অ্যাক্টিভ: {new Date(u.activatedAt).toLocaleDateString('bn-BD')}</span>
                      ) : u.trialExpiresAt ? (
                        <span>
                          ট্রায়াল শেষ: {new Date(u.trialExpiresAt).toLocaleDateString('bn-BD')}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Withdraw Requests (bKash / Nagad) */}
      {activeTab === 'withdrawals' && (
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">
            বিকাশ ও নগদ উত্তোলনের অনুরোধসমূহ
          </h3>

          {withdrawals.length === 0 ? (
            <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-6 text-center text-xs sm:text-sm text-slate-500">
              এখনো কোনো টাকা উত্তোলনের অনুরোধ আসেনি।
            </div>
          ) : (
            <div className="space-y-2.5">
              {withdrawals.map((w) => (
                <div
                  key={w.id}
                  className="rounded-xl border border-slate-200/90 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-lg ${
                          w.method === 'bkash'
                            ? 'bg-pink-100 text-pink-800'
                            : 'bg-orange-100 text-orange-800'
                        }`}
                      >
                        {w.method === 'bkash' ? 'বিকাশ' : 'নগদ'}
                      </span>
                      <span className="font-mono text-sm font-bold text-slate-900">
                        {w.walletNumber}
                      </span>
                      <span className="text-xs font-extrabold text-[#137C50] tabular-nums">
                        ৳{formatNumber(w.amount, useBengaliDigits, 0)}
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-500">
                      রেফার কোড: <strong className="font-mono text-slate-700">{w.referrerCode}</strong> ·{' '}
                      {new Date(w.createdAt).toLocaleString('bn-BD')}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {w.status === 'pending' ? (
                      <>
                        <button
                          type="button"
                          disabled={actionBusyId === w.id}
                          onClick={() => void handleWithdrawAction(w.id, 'paid')}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#137C50] hover:bg-[#0F6842] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>টাকা পাঠিয়েছি</span>
                        </button>
                        <button
                          type="button"
                          disabled={actionBusyId === w.id}
                          onClick={() => void handleWithdrawAction(w.id, 'rejected')}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 disabled:opacity-50 text-[#DC2626] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>বাতিল</span>
                        </button>
                      </>
                    ) : (
                      <span
                        className={`text-xs font-bold px-3 py-1 rounded-full ${
                          w.status === 'paid'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {w.status === 'paid' ? 'পরিশোধিত' : 'বাতিল'}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Change Contact Links */}
      {activeTab === 'contacts' && (
        <form
          onSubmit={handleSaveContacts}
          className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-6 space-y-4"
        >
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900">
              যোগাযোগের তথ্য পরিবর্তন করুন
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              এখানে পরিবর্তন করলে অ্যাক্টিভেশন কোড পেজের হোয়াটসঅ্যাপ, টেলিগ্রাম ও ইমেইল আপডেট হবে।
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label
                htmlFor="admin-contact-whatsapp"
                className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#137C50]" />
                <span>হোয়াটসঅ্যাপ চ্যাট লিংক</span>
              </label>
              <input
                id="admin-contact-whatsapp"
                type="url"
                required
                value={contactsForm.whatsappChat}
                onChange={(e) =>
                  setContactsForm({ ...contactsForm, whatsappChat: e.target.value })
                }
                placeholder="https://wa.me/8801XXXXXXXXX"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 focus:border-[#137C50] text-xs sm:text-sm font-mono text-slate-900 outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="admin-contact-telegram"
                  className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1"
                >
                  <Send className="w-3.5 h-3.5 text-sky-600" />
                  <span>টেলিগ্রাম লিংক</span>
                </label>
                <input
                  id="admin-contact-telegram"
                  type="url"
                  required
                  value={contactsForm.telegram}
                  onChange={(e) =>
                    setContactsForm({ ...contactsForm, telegram: e.target.value })
                  }
                  placeholder="https://t.me/username"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 focus:border-[#137C50] text-xs sm:text-sm font-mono text-slate-900 outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-contact-telegram-label"
                  className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1"
                >
                  <Smartphone className="w-3.5 h-3.5 text-sky-600" />
                  <span>টেলিগ্রাম নাম / আইডি</span>
                </label>
                <input
                  id="admin-contact-telegram-label"
                  type="text"
                  value={contactsForm.telegramLabel}
                  onChange={(e) =>
                    setContactsForm({ ...contactsForm, telegramLabel: e.target.value })
                  }
                  placeholder="t.me/Isahakali32"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 focus:border-[#137C50] text-xs sm:text-sm text-slate-900 outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-contact-group"
                className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1"
              >
                <Users className="w-3.5 h-3.5 text-emerald-700" />
                <span>অফিশিয়াল হোয়াটসঅ্যাপ গ্রুপ লিংক</span>
              </label>
              <input
                id="admin-contact-group"
                type="url"
                required
                value={contactsForm.whatsappGroup}
                onChange={(e) =>
                  setContactsForm({ ...contactsForm, whatsappGroup: e.target.value })
                }
                placeholder="https://chat.whatsapp.com/..."
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 focus:border-[#137C50] text-xs sm:text-sm font-mono text-slate-900 outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="admin-contact-email"
                className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1"
              >
                <Mail className="w-3.5 h-3.5 text-slate-600" />
                <span>যোগাযোগের ইমেইল</span>
              </label>
              <input
                id="admin-contact-email"
                type="email"
                required
                value={contactsForm.email}
                onChange={(e) => setContactsForm({ ...contactsForm, email: e.target.value })}
                placeholder="example@gmail.com"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 focus:border-[#137C50] text-xs sm:text-sm text-slate-900 outline-none"
              />
            </div>
          </div>

          {contactMsg && (
            <div
              className={`p-3 rounded-xl text-xs flex items-start gap-2 border ${
                contactMsg.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {contactMsg.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              )}
              <p className="font-medium leading-relaxed">{contactMsg.text}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={savingContacts}
            className="w-full sm:w-auto min-h-[46px] px-6 py-2.5 rounded-xl bg-[#137C50] hover:bg-[#0F6842] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {savingContacts ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>{savingContacts ? 'সেভ হচ্ছে...' : 'যোগাযোগের তথ্য সেভ করুন'}</span>
          </button>
        </form>
      )}
    </div>
  );
}

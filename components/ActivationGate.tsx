'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  Clock,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import ConfirmDialog from '@/components/ConfirmDialog';
import { formatNumber } from '@/lib/ledger';
import {
  CONTACT_LINKS,
  ClientLicenseState,
  OFFER_PRICING,
  formatRemainingTrialBengali,
  getSavedPendingReferralCode,
  getTrialProgressInfo,
  releaseCurrentDeviceLicense,
  submitActivationCode,
  syncUserBasicProfileToServer,
} from '@/lib/licenseClient';

interface ActivationGateProps {
  licenseState: ClientLicenseState;
  nowMs: number;
  isBlocked: boolean;
  useBengaliDigits: boolean;
  savedTransactionCount: number;
  defaultBusinessName?: string;
  onBusinessNameSet?: (name: string) => void;
  onEnterTrial?: () => void;
  onBackToSettings?: () => void;
  onActivated: (nextState: ClientLicenseState, message: string) => void;
  onReleased?: (nextState: ClientLicenseState, message: string) => void;
}

export default function ActivationGate({
  licenseState,
  nowMs,
  isBlocked,
  useBengaliDigits,
  savedTransactionCount,
  defaultBusinessName,
  onBusinessNameSet,
  onEnterTrial,
  onBackToSettings,
  onActivated,
  onReleased,
}: ActivationGateProps) {
  const [ownerNameInput, setOwnerNameInput] = useState('');
  const [businessNameInput, setBusinessNameInput] = useState(() => defaultBusinessName || '');
  const [codeInput, setCodeInput] = useState('');
  const [referralInput, setReferralInput] = useState(() => getSavedPendingReferralCode() ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [releasing, setReleasing] = useState(false);
  const [releaseConfirmOpen, setReleaseConfirmOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const contacts = licenseState.contactSettings || CONTACT_LINKS;
  const boundReferralCode = licenseState.referral?.referredByCode;
  const trialInfo = getTrialProgressInfo(licenseState, nowMs);
  const compactLength = codeInput.replace(/[^a-z0-9]/gi, '').length;
  const remainingLabel = formatRemainingTrialBengali(trialInfo.remainingMs, useBengaliDigits);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (compactLength !== 20) {
      setErrorMsg(
        'অনুগ্রহ করে ২০ অক্ষর/সংখ্যার সম্পূর্ণ অ্যাক্টিভেশন কোডটি লিখুন (যেমন: kfxmqtprbv-jnhzdwc-001)।'
      );
      return;
    }

    setSubmitting(true);
    try {
      const cleanOwner = ownerNameInput.trim();
      const cleanBusiness = businessNameInput.trim();
      const result = await submitActivationCode(codeInput, referralInput, {
        ownerName: cleanOwner,
        businessName: cleanBusiness,
      });
      if (!result.ok || !result.state) {
        setErrorMsg(result.message);
        return;
      }
      if (cleanBusiness) {
        onBusinessNameSet?.(cleanBusiness);
      }
      setSuccessMsg(result.message);
      setCodeInput('');
      onActivated(result.state, result.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleEnterTrialClick = () => {
    const cleanOwner = ownerNameInput.trim();
    const cleanBusiness = businessNameInput.trim();
    if (cleanBusiness) {
      onBusinessNameSet?.(cleanBusiness);
    }
    if (cleanOwner || cleanBusiness || referralInput.trim()) {
      void syncUserBasicProfileToServer({
        ownerName: cleanOwner,
        businessName: cleanBusiness,
        referredByCode: referralInput,
      });
    }
    onEnterTrial?.();
  };

  const handleReleaseCode = async () => {
    setReleaseConfirmOpen(false);
    setErrorMsg(null);
    setSuccessMsg(null);
    setReleasing(true);
    try {
      const result = await releaseCurrentDeviceLicense();
      if (!result.ok || !result.state) {
        setErrorMsg(result.message);
        return;
      }
      setSuccessMsg(result.message);
      onReleased?.(result.state, result.message);
    } finally {
      setReleasing(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8FA] text-[#0F172A] flex flex-col justify-center py-6 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-2xl mx-auto space-y-5">
        {/* Top Navigation Back to Settings (when opened from inside app) */}
        {!isBlocked && onBackToSettings && (
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onBackToSettings}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs sm:text-sm font-semibold text-slate-700 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer shadow-2xs"
            >
              <ChevronLeft className="w-4 h-4 shrink-0" />
              <span>সেটিংসে ফিরে যান</span>
            </button>

            <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
              {licenseState.activated ? 'স্থায়ী লাইসেন্স সক্রিয়' : remainingLabel}
            </span>
          </div>
        )}

        {/* Main Activation Card */}
        <div className="bg-white border border-slate-200/90 rounded-3xl shadow-sm overflow-hidden">
          {/* Header Banner */}
          <div className="bg-gradient-to-br from-[#0F5E3C] via-[#137C50] to-[#158E5B] text-white p-6 sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-xs border border-white/20 flex items-center justify-center font-bold text-2xl shrink-0">
                  ৳
                </div>
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-balance">
                    সহজ হিসাব — ২০ অক্ষরের অ্যাক্টিভেশন কোড
                  </h1>
                  <p className="text-xs sm:text-sm text-emerald-50/90 mt-1">
                    {licenseState.activated
                      ? 'এই মোবাইলে আপনার কোড স্থায়ীভাবে সক্রিয় রয়েছে'
                      : isBlocked
                      ? 'আপনার ৭ দিনের ফ্রি ট্রায়াল শেষ হয়েছে — আনলক করতে ২০ অক্ষরের কোড দিন'
                      : 'অ্যাক্টিভেশন কোড দিন অথবা ৭ দিন ফ্রি ট্রায়াল দিয়ে হিসাব শুরু করুন'}
                  </p>
                </div>
              </div>
            </div>

            {/* Trial / Lock / Active Status Summary Bar */}
            <div className="mt-5 pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
              {licenseState.activated ? (
                <div className="flex items-center gap-2 text-emerald-50 font-medium">
                  <ShieldCheck className="w-4 h-4 text-emerald-200 shrink-0" />
                  <span>
                    কোড: <strong className="font-mono">{licenseState.maskedCode || 'সক্রিয়'}</strong> · এই মোবাইলে আর কখনো কোড লাগবে না
                  </span>
                </div>
              ) : isBlocked ? (
                <div className="flex items-center gap-2 text-amber-100 font-medium">
                  <Lock className="w-4 h-4 text-amber-200 shrink-0" />
                  <span>
                    আপনার সংরক্ষিত{' '}
                    <strong className="tabular-nums">
                      {formatNumber(savedTransactionCount, useBengaliDigits, 0)}টি
                    </strong>{' '}
                    হিসাব ও সব ডেটা সুরক্ষিত আছে — কোড দিলেই চালু হবে
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-emerald-50 font-medium">
                  <Clock className="w-4 h-4 text-emerald-200 shrink-0" />
                  <span>
                    ফ্রি ট্রায়াল বাকি: <strong className="tabular-nums">{remainingLabel}</strong>
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="p-5 sm:p-8 space-y-6">
            {/* 50% Discount Glowing Offer Card (৳500 strikethrough -> ৳250 glowing) */}
            {!licenseState.activated && (
              <div className="rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 text-white p-5 sm:p-6 border border-emerald-500/30">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-amber-300 tracking-wide">
                      বিশেষ সীমিত অফার · {formatNumber(OFFER_PRICING.discountPercent, useBengaliDigits, 0)}% ছাড়
                    </p>
                    <h2 className="text-base sm:text-lg font-bold text-white">
                      একবার অ্যাক্টিভ করলে আজীবন ব্যবহার
                    </h2>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      একটি কোড একসাথে শুধু একটি মোবাইলেই চালু থাকবে। মোবাইল বদলাতে চাইলে সেটিংস থেকে কোড লগআউট/ক্যানসেল করে নিজের ওই কোড দিয়েই অন্য মোবাইলে চালাতে পারবেন।
                    </p>
                  </div>

                  <div className="flex items-center sm:flex-col sm:items-end justify-between gap-3 shrink-0">
                    <div className="flex items-center gap-2.5">
                      <span className="text-xs text-slate-400">আগের দাম</span>
                      <del className="text-lg sm:text-xl font-bold text-slate-400 line-through decoration-red-500 decoration-2 tabular-nums">
                        ৳{formatNumber(OFFER_PRICING.originalPrice, useBengaliDigits, 0)}
                      </del>
                    </div>

                    <div className="offer-price-glow rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-300 text-slate-950 px-5 py-2.5 flex items-baseline gap-1.5 font-extrabold">
                      <span className="text-xs font-bold">মাত্র</span>
                      <span className="text-2xl sm:text-3xl tracking-tight tabular-nums">
                        ৳{formatNumber(OFFER_PRICING.offerPrice, useBengaliDigits, 0)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Critical Secrecy Warning: এই কোডটি কাউকে দিবেন না */}
            <div className="rounded-2xl bg-amber-50 border border-amber-200/90 p-4 flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs sm:text-sm">
                <p className="font-bold text-amber-950">
                  গুরুত্বপূর্ণ সতর্কতা: আপনার অ্যাক্টিভেশন কোডটি কখনোই কাউকে দিবেন না!
                </p>
                <p className="text-amber-800 leading-relaxed">
                  একটি কোড একবারে একটি মোবাইলে চালু থাকলে অন্য মোবাইলে চলবে না। কেবল বর্তমান মোবাইল থেকে{' '}
                  <strong className="text-amber-950">কোড লগআউট / ক্যানসেল</strong> করলে তবেই নিজের কোডটি দিয়ে অন্য মোবাইলে অ্যাক্টিভ করতে পারবেন।
                </p>
              </div>
            </div>

            {/* Already Activated Confirmation + Logout/Cancel Code Button */}
            {licenseState.activated && (
              <div className="rounded-2xl bg-[#E7F6EE] border border-[#137C50]/30 p-5 space-y-4">
                <div className="flex items-start gap-3.5">
                  <CheckCircle2 className="w-6 h-6 text-[#137C50] shrink-0 mt-0.5" />
                  <div className="space-y-1.5">
                    <h2 className="text-sm sm:text-base font-bold text-slate-900">
                      অ্যাক্টিভেশন সম্পন্ন ও স্থায়ীভাবে আনলক করা আছে
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                      আপনার কোড ({licenseState.maskedCode || 'যাচাইকৃত'}) এই মোবাইলে চালু রয়েছে। আপনি চাইলে নিচের বাটনে চাপ দিয়ে এই মোবাইল থেকে কোডটি লগআউট / ক্যানসেল করে নিজের অন্য মোবাইলে ব্যবহার করতে পারবেন।
                    </p>
                  </div>
                </div>

                {errorMsg && (
                  <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-700 flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <p className="font-medium leading-relaxed">{errorMsg}</p>
                  </div>
                )}

                <button
                  type="button"
                  disabled={releasing}
                  onClick={() => setReleaseConfirmOpen(true)}
                  className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-white hover:bg-red-50 border border-red-200 text-[#DC2626] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {releasing ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <LogOut className="w-4 h-4" />
                  )}
                  <span>
                    {releasing ? 'কোড লগআউট হচ্ছে...' : 'এই মোবাইল থেকে কোড লগআউট / ক্যানসেল করুন'}
                  </span>
                </button>
              </div>
            )}

            {/* Trial Expired Alert (when blocked) */}
            {isBlocked && !licenseState.activated && (
              <div className="rounded-2xl bg-red-50 border border-red-200 p-4 flex items-start gap-3 text-red-900">
                <AlertCircle className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs sm:text-sm">
                  <p className="font-bold">৭ দিনের ফ্রি ট্রায়ালের সময় শেষ হয়েছে</p>
                  <p className="text-red-700 leading-relaxed">
                    আপনার সংরক্ষিত সব হিসাব-নিকাশ নিরাপদে জমা আছে। কোড সংগ্রহ করে নিচের বক্সে দিলেই সাথে সাথে আগের সব ডেটা সহ অ্যাপটি আনলক হয়ে যাবে।
                  </p>
                </div>
              </div>
            )}

            {/* Activation Code Form */}
            {!licenseState.activated && (
              <form onSubmit={handleSubmit} className="space-y-4">
                {/* 1. Name & 2. Business Name */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="activation-owner-name"
                      className="block text-xs font-bold text-slate-700 mb-1"
                    >
                      আপনার নাম
                    </label>
                    <input
                      id="activation-owner-name"
                      type="text"
                      maxLength={80}
                      value={ownerNameInput}
                      onChange={(e) => setOwnerNameInput(e.target.value)}
                      placeholder="যেমন: মোঃ রহিম"
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 focus:border-[#137C50] bg-slate-50/60 focus:bg-white text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="activation-business-name"
                      className="block text-xs font-bold text-slate-700 mb-1"
                    >
                      ব্যবসার নাম
                    </label>
                    <input
                      id="activation-business-name"
                      type="text"
                      maxLength={80}
                      value={businessNameInput}
                      onChange={(e) => setBusinessNameInput(e.target.value)}
                      placeholder="যেমন: রহিমের দোকান"
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 focus:border-[#137C50] bg-slate-50/60 focus:bg-white text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all"
                    />
                  </div>
                </div>

                {/* 3. Optional 6-Digit Referral Code (before 20-char code) */}
                {boundReferralCode ? (
                  <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                    <span className="text-emerald-900 font-medium">
                      রেফার কোড যুক্ত আছে:{' '}
                      <strong className="font-mono">{boundReferralCode}</strong>
                    </span>
                    <span className="text-emerald-700 font-semibold">
                      অ্যাক্টিভ করলে বন্ধুর ৳১০০ চালু হবে
                    </span>
                  </div>
                ) : (
                  <div>
                    <label
                      htmlFor="activation-referral-input"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      রেফার কোড (যদি থাকে — ঐচ্ছিক)
                    </label>
                    <input
                      id="activation-referral-input"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={referralInput}
                      onChange={(e) =>
                        setReferralInput(e.target.value.replace(/[^0-9০-৯]/g, '').slice(0, 6))
                      }
                      placeholder="৬ সংখ্যার রেফার কোড (যেমন: 482915)"
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 focus:border-[#137C50] bg-slate-50/60 focus:bg-white text-sm font-mono tracking-widest text-slate-900 placeholder:text-slate-400 outline-none transition-all"
                    />
                  </div>
                )}

                {/* 4. 20-Character Activation Code */}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label
                      htmlFor="activation-code-input"
                      className="text-xs sm:text-sm font-bold text-slate-800 flex items-center gap-1.5"
                    >
                      <KeyRound className="w-4 h-4 text-[#137C50]" />
                      <span>২০ অক্ষরের অ্যাক্টিভেশন কোড দিন</span>
                    </label>
                    <span
                      className={`text-xs font-mono tabular-nums ${
                        compactLength === 20 ? 'text-[#137C50] font-bold' : 'text-slate-500'
                      }`}
                    >
                      {formatNumber(compactLength, useBengaliDigits, 0)} /{' '}
                      {formatNumber(20, useBengaliDigits, 0)} অক্ষর
                    </span>
                  </div>

                  <input
                    id="activation-code-input"
                    type="text"
                    value={codeInput}
                    onChange={(e) => {
                      setCodeInput(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="উদাহরণ: kfxmqtprbv-jnhzdwc-001"
                    autoComplete="off"
                    spellCheck={false}
                    className="w-full min-h-[50px] px-4 py-3 rounded-xl border-2 border-slate-200 focus:border-[#137C50] focus:ring-2 focus:ring-[#137C50]/20 bg-slate-50/70 focus:bg-white text-sm sm:text-base font-mono tracking-wide text-slate-900 placeholder:text-slate-400 outline-none transition-all"
                  />

                  <p className="text-[11px] sm:text-xs text-slate-500 mt-2 leading-relaxed">
                    কেনার পর এই ২০ অক্ষরের কোডটি দিয়ে অ্যাক্টিভ করলে এই ডিভাইসে আর কখনো কোড চাইবে না। কোডটি গোপন রাখুন, কাউকে দিবেন না।
                  </p>
                </div>

                {errorMsg && (
                  <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-700 flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <p className="font-medium leading-relaxed">{errorMsg}</p>
                  </div>
                )}

                {successMsg && (
                  <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs sm:text-sm text-emerald-800 flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <p className="font-semibold leading-relaxed">{successMsg}</p>
                  </div>
                )}

                <div className="space-y-2.5">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-[#137C50] hover:bg-[#0F6842] disabled:opacity-60 text-white text-sm sm:text-base font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
                  >
                    {submitting ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <ShieldCheck className="w-5 h-5" />
                    )}
                    <span>{submitting ? 'কোড যাচাই হচ্ছে...' : 'অ্যাপ অ্যাক্টিভ করুন'}</span>
                  </button>

                  {!isBlocked && onEnterTrial && (
                    <button
                      type="button"
                      onClick={handleEnterTrialClick}
                      className="w-full min-h-[46px] px-5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Clock className="w-4 h-4 text-[#137C50]" />
                      <span>
                        {licenseState.trialEntered
                          ? `ফ্রি ট্রায়ালে ফিরে যান (${remainingLabel})`
                          : `৭ দিন ফ্রি ট্রায়াল দিয়ে ব্যবহার শুরু করুন (${remainingLabel})`}
                      </span>
                      <ArrowRight className="w-4 h-4 text-slate-500" />
                    </button>
                  )}
                </div>
              </form>
            )}

            {/* Contact Channels Section */}
            <div className="pt-5 border-t border-slate-100 space-y-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  অ্যাক্টিভেশন কোড নিতে ও সহায়তার জন্য যোগাযোগ করুন
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  মাত্র ৳{formatNumber(OFFER_PRICING.offerPrice, useBengaliDigits, 0)} টাকায় স্থায়ী কোড পেতে নিচের যেকোনো মাধ্যমে মেসেজ দিন বা গ্রুপে যুক্ত হোন
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <a
                  href={contacts.whatsappChat}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#E7F6EE] hover:bg-[#D5EFE1] border border-[#137C50]/25 text-[#0F5E3C] text-xs sm:text-sm font-bold flex items-center justify-between gap-2 transition-colors"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <MessageCircle className="w-4 h-4 text-[#137C50] shrink-0" />
                    <span className="truncate">হোয়াটসঅ্যাপে মেসেজ দিন</span>
                  </span>
                  <span className="text-[11px] font-medium text-[#137C50]/80 shrink-0">WhatsApp</span>
                </a>

                <a
                  href={contacts.telegram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[48px] px-4 py-2.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 text-xs sm:text-sm font-bold flex items-center justify-between gap-2 transition-colors"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Send className="w-4 h-4 text-sky-600 shrink-0" />
                    <span className="truncate">টেলিগ্রাম ({contacts.telegramLabel})</span>
                  </span>
                  <span className="text-[11px] font-medium text-sky-700 shrink-0">Telegram</span>
                </a>

                <a
                  href={contacts.whatsappGroup}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[48px] px-4 py-2.5 rounded-xl bg-emerald-50/70 hover:bg-emerald-100/80 border border-emerald-200 text-emerald-950 text-xs sm:text-sm font-bold flex items-center justify-between gap-2 transition-colors"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Users className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span className="truncate">অফিশিয়াল হোয়াটসঅ্যাপ গ্রুপ</span>
                  </span>
                  <span className="text-[11px] font-medium text-emerald-700 shrink-0">যুক্ত হোন</span>
                </a>

                <a
                  href={`mailto:${contacts.email}`}
                  className="min-h-[48px] px-4 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-800 text-xs sm:text-sm font-semibold flex items-center justify-between gap-2 transition-colors"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Mail className="w-4 h-4 text-slate-600 shrink-0" />
                    <span className="truncate">{contacts.email}</span>
                  </span>
                  <span className="text-[11px] font-medium text-slate-500 shrink-0">Email</span>
                </a>
              </div>
            </div>

            {!isBlocked && onBackToSettings && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={onBackToSettings}
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs sm:text-sm font-semibold text-slate-700 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>অ্যাপের সেটিংসে ফিরে যান</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={releaseConfirmOpen}
        title="কোড লগআউট / ক্যানসেল করবেন?"
        description="এই মোবাইল থেকে কোডটি লগআউট করলে কোডটি মুক্ত হয়ে যাবে এবং আপনি আপনার ওই কোড দিয়েই অন্য মোবাইলে বা এখানে আবার অ্যাক্টিভ করতে পারবেন। আপনার সব হিসাব-নিকাশ নিরাপদ থাকবে।"
        confirmLabel="হ্যাঁ, কোড লগআউট করুন"
        cancelLabel="বাতিল"
        destructive
        onConfirm={() => void handleReleaseCode()}
        onCancel={() => setReleaseConfirmOpen(false)}
      />
    </div>
  );
}

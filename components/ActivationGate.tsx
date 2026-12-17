'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  Clock,
  KeyRound,
  Lock,
  Mail,
  MessageCircle,
  RefreshCw,
  Send,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { formatNumber } from '@/lib/ledger';
import {
  CONTACT_LINKS,
  ClientLicenseState,
  OFFER_PRICING,
  formatRemainingTrialBengali,
  getTrialProgressInfo,
  submitActivationCode,
} from '@/lib/licenseClient';

interface ActivationGateProps {
  licenseState: ClientLicenseState;
  nowMs: number;
  isBlocked: boolean;
  useBengaliDigits: boolean;
  savedTransactionCount: number;
  onBackToSettings?: () => void;
  onActivated: (nextState: ClientLicenseState, message: string) => void;
}

export default function ActivationGate({
  licenseState,
  nowMs,
  isBlocked,
  useBengaliDigits,
  savedTransactionCount,
  onBackToSettings,
  onActivated,
}: ActivationGateProps) {
  const [codeInput, setCodeInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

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
      const result = await submitActivationCode(codeInput);
      if (!result.ok || !result.state) {
        setErrorMsg(result.message);
        return;
      }
      setSuccessMsg(result.message);
      setCodeInput('');
      onActivated(result.state, result.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8FA] text-[#0F172A] flex flex-col justify-center py-6 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-2xl mx-auto space-y-5">
        {/* Top Navigation Back to Settings (only when not trial-blocked) */}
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
                    সহজ হিসাব — অ্যাপ অ্যাক্টিভেশন
                  </h1>
                  <p className="text-xs sm:text-sm text-emerald-50/90 mt-1">
                    {licenseState.activated
                      ? 'এই ডিভাইসে লাইসেন্স স্থায়ীভাবে সক্রিয় রয়েছে'
                      : isBlocked
                      ? 'আপনার ৭ দিনের ফ্রি ট্রায়াল শেষ হয়েছে — আনলক করতে কোড দিন'
                      : '৭ দিনের ফ্রি ট্রায়াল চলছে · যেকোনো সময় কোড দিয়ে স্থায়ী করুন'}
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
                      একটি কোড শুধুমাত্র একটি মোবাইলে ব্যবহার করা যাবে। অ্যাক্টিভ করার পর আপনার আগের সব হিসাব, অ্যাসেট ও সেটিংস অক্ষুণ্ণ থাকবে।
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

            {/* Already Activated Confirmation */}
            {licenseState.activated && (
              <div className="rounded-2xl bg-[#E7F6EE] border border-[#137C50]/30 p-5 flex items-start gap-3.5">
                <CheckCircle2 className="w-6 h-6 text-[#137C50] shrink-0 mt-0.5" />
                <div className="space-y-1.5">
                  <h2 className="text-sm sm:text-base font-bold text-slate-900">
                    অ্যাক্টিভেশন সম্পন্ন ও স্থায়ীভাবে আনলক করা আছে
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                    আপনার ব্যবহৃত কোড ({licenseState.maskedCode || 'যাচাইকৃত'}) এই ডিভাইসের সাথে স্থায়ীভাবে যুক্ত হয়েছে। এই কোড আর অন্য কোনো মোবাইলে কাজ করবে না এবং আপনার ডিভাইসেও পুনরায় কোড লাগবে না।
                  </p>
                </div>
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
                    প্রতিটি কোড শুধু একজনের একটি মোবাইলেই কার্যকর হবে। একবার অ্যাক্টিভ করলে এই ডিভাইসে আর কখনো কোড চাইবে না।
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
                  href={CONTACT_LINKS.whatsappChat}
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
                  href={CONTACT_LINKS.telegram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[48px] px-4 py-2.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 text-xs sm:text-sm font-bold flex items-center justify-between gap-2 transition-colors"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Send className="w-4 h-4 text-sky-600 shrink-0" />
                    <span className="truncate">টেলিগ্রাম ({CONTACT_LINKS.telegramLabel})</span>
                  </span>
                  <span className="text-[11px] font-medium text-sky-700 shrink-0">Telegram</span>
                </a>

                <a
                  href={CONTACT_LINKS.whatsappGroup}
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
                  href={`mailto:${CONTACT_LINKS.email}`}
                  className="min-h-[48px] px-4 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-800 text-xs sm:text-sm font-semibold flex items-center justify-between gap-2 transition-colors"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Mail className="w-4 h-4 text-slate-600 shrink-0" />
                    <span className="truncate">{CONTACT_LINKS.email}</span>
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
    </div>
  );
}

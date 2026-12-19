'use client';

import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Gift,
  Heart,
  MessageCircle,
  RefreshCw,
  Send,
  Share2,
  Smartphone,
  Sparkles,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { formatNumber } from '@/lib/ledger';
import {
  ClientReferralSummary,
  WithdrawMethod,
  submitWithdrawRequest,
  syncLicenseWithServer,
} from '@/lib/licenseClient';

interface AppShareSectionProps {
  referral: ClientReferralSummary;
  useBengaliDigits: boolean;
  onToast: (msg: string) => void;
  onSecretAdminTrigger?: () => void;
}

export default function AppShareSection({
  referral,
  useBengaliDigits,
  onToast,
  onSecretAdminTrigger,
}: AppShareSectionProps) {
  const logoTapRef = useRef<{ count: number; lastTs: number }>({ count: 0, lastTs: 0 });
  const handleSecretRefLogoTap = () => {
    if (!onSecretAdminTrigger) return;
    const now = Date.now();
    if (now - logoTapRef.current.lastTs > 2500) {
      logoTapRef.current = { count: 1, lastTs: now };
      return;
    }
    const next = logoTapRef.current.count + 1;
    logoTapRef.current = { count: next, lastTs: now };
    if (next >= 3) {
      logoTapRef.current = { count: 0, lastTs: 0 };
      onSecretAdminTrigger();
    }
  };
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [withdrawModalOpen, setWithdrawModalOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // Withdraw form state
  const [method, setMethod] = useState<WithdrawMethod>('bkash');
  const [walletNumber, setWalletNumber] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [submittingWithdraw, setSubmittingWithdraw] = useState(false);
  const [withdrawError, setWithdrawError] = useState<string | null>(null);
  const [withdrawSuccess, setWithdrawSuccess] = useState<string | null>(null);

  const myCode = referral.myCode || '------';

  const getShareUrl = (): string => {
    const base =
      typeof window !== 'undefined'
        ? window.location.origin
        : 'https://ais-pre-hcxelqpflo3he2sbnjnsqc-678246194470.asia-southeast1.run.app';
    return referral.myCode ? `${base}/?ref=${referral.myCode}` : base;
  };

  const shareTitle = 'সহজ হিসাব — মাসিক, সাপ্তাহিক ও দৈনিক টাকার হিসাব খাতা';
  const shareText = referral.myCode
    ? `সহজ হিসাব — দোকান, সংসার ও ব্যবসার আয়-ব্যয়ের সেরা অ্যাপ!\nআমার রেফার কোড: ${referral.myCode}`
    : 'সহজ হিসাব — দোকান, সংসার ও ব্যবসার আয়-ব্যয়ের সেরা অ্যাপ!';

  const handleCopyCode = async () => {
    if (!referral.myCode) return;
    try {
      await navigator.clipboard.writeText(referral.myCode);
      setCopiedCode(true);
      onToast(`আপনার ৬ সংখ্যার রেফার কোড (${referral.myCode}) কপি হয়েছে!`);
      setTimeout(() => setCopiedCode(false), 2500);
    } catch {
      onToast('কোড কপি করতে সমস্যা হয়েছে');
    }
  };

  const handleNativeShare = async () => {
    const url = getShareUrl();
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url,
        });
        onToast('রেফার লিংক শেয়ার করার জন্য ধন্যবাদ!');
        return;
      } catch (err: unknown) {
        if ((err as { name?: string })?.name === 'AbortError') return;
      }
    }
    setShareModalOpen(true);
  };

  const handleCopyLink = async () => {
    const url = getShareUrl();
    const fullContent = `${shareTitle}\n${shareText}\nলিংক: ${url}`;

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(fullContent);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = fullContent;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopiedLink(true);
      onToast('রেফার লিংক ও কোড কপি করা হয়েছে!');
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      onToast('লিংক কপি করতে সমস্যা হয়েছে');
    }
  };

  const handleWhatsAppShare = () => {
    const url = getShareUrl();
    const message = encodeURIComponent(`${shareText}\n\nঅ্যাপ লিংক: ${url}`);
    window.open(`https://api.whatsapp.com/send?text=${message}`, '_blank');
  };

  const handleTelegramShare = () => {
    const url = encodeURIComponent(getShareUrl());
    const text = encodeURIComponent(shareText);
    window.open(`https://t.me/share/url?url=${url}&text=${text}`, '_blank');
  };

  const handleFacebookShare = () => {
    const url = encodeURIComponent(getShareUrl());
    window.open(`https://www.facebook.com/sharer/sharer.php?u=${url}`, '_blank');
  };

  const openWithdrawModal = () => {
    setWithdrawError(null);
    setWithdrawSuccess(null);
    setAmountInput(
      referral.availableBalanceTaka >= 100 ? String(referral.availableBalanceTaka) : '100'
    );
    setWithdrawModalOpen(true);
    void syncLicenseWithServer();
  };

  const handleWithdrawSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setWithdrawError(null);
    setWithdrawSuccess(null);

    const parsedAmount = Math.floor(Number(amountInput));
    if (!Number.isFinite(parsedAmount) || parsedAmount < 100) {
      setWithdrawError('সর্বনিম্ন উত্তোলনযোগ্য পরিমাণ ৳১০০ টাকা।');
      return;
    }

    if (parsedAmount > referral.availableBalanceTaka) {
      setWithdrawError(
        `আপনার চালু থাকা ব্যালেন্স ৳${formatNumber(referral.availableBalanceTaka, useBengaliDigits, 0)} টাকা। বাইয়ার পেইড কোড কিনলেই ৳১০০ করে চালু হবে।`
      );
      return;
    }

    setSubmittingWithdraw(true);
    try {
      const result = await submitWithdrawRequest({
        method,
        walletNumber,
        amount: parsedAmount,
      });
      if (!result.ok) {
        setWithdrawError(result.message);
        return;
      }
      setWithdrawSuccess(result.message);
      setWalletNumber('');
      onToast(result.message);
    } finally {
      setSubmittingWithdraw(false);
    }
  };

  return (
    <>
      {/* Referral & Share Card in Settings */}
      <div className="bg-gradient-to-br from-emerald-50/85 via-white to-teal-50/70 border-2 border-[#137C50]/25 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-4 relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#137C50] via-[#10B981] to-[#34D399]" />

        {/* Header & Share CTA */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
          <div className="flex items-start gap-3.5 min-w-0">
            <button
              type="button"
              onClick={handleSecretRefLogoTap}
              aria-label="রেফার"
              className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#137C50] to-[#0E5C3B] text-white flex items-center justify-center shadow-xs shrink-0 ring-4 ring-[#137C50]/10 cursor-pointer select-none"
            >
              <Gift className="w-6 h-6" />
            </button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm sm:text-base font-bold text-slate-900">
                  রেফার ও শেয়ার করুন — প্রতি পেইড রেফারে ৳১০০
                </h2>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-[#137C50]">
                  <Sparkles className="w-3 h-3" />
                  ৳১০০ / রেফার
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                আপনার ৬ সংখ্যার রেফার কোড দিয়ে কেউ পেইড অ্যাপ কিনলেই সাথে সাথে আপনার একাউন্টে{' '}
                <strong className="text-[#137C50]">৳১০০ টাকা</strong> চালু হবে।
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-stretch sm:self-center">
            <button
              type="button"
              onClick={handleNativeShare}
              className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-xl bg-[#137C50] hover:bg-[#0F6842] active:scale-[0.98] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 shadow-xs transition-all cursor-pointer whitespace-nowrap"
            >
              <Share2 className="w-4 h-4 shrink-0" />
              <span>রেফার শেয়ার করুন</span>
            </button>

            <button
              type="button"
              onClick={() => setShareModalOpen(true)}
              aria-label="শেয়ার অপশন দেখুন"
              title="অন্যান্য শেয়ার অপশন"
              className="min-h-[44px] min-w-[44px] px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <ExternalLink className="w-4 h-4 text-slate-600" />
            </button>
          </div>
        </div>

        {/* 6-Digit Referral Code Box */}
        <div className="rounded-xl bg-white border border-emerald-200/80 p-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-xs font-semibold text-slate-600">আপনার ৬ সংখ্যার রেফার কোড:</span>
            <span className="px-3 py-1 rounded-lg bg-[#E7F6EE] border border-[#137C50]/25 font-mono text-base sm:text-lg font-extrabold tracking-widest text-[#0F5E3C] tabular-nums">
              {myCode}
            </span>
          </div>

          <button
            type="button"
            onClick={handleCopyCode}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {copiedCode ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#137C50]" />
                <span>কপি হয়েছে</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-slate-600" />
                <span>কোড কপি</span>
              </>
            )}
          </button>
        </div>

        {/* Referral Metrics Grid + Clickable Withdraw Balance Card */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="rounded-xl bg-white border border-slate-200/80 p-3 flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-slate-500">মোট রেফার করেছেন</p>
              <p className="text-base font-extrabold text-slate-900 tabular-nums">
                {formatNumber(referral.joinedCount, useBengaliDigits, 0)} জন
              </p>
              {referral.pendingTrialCount > 0 && (
                <p className="text-[10px] text-amber-700 font-medium">
                  ট্রায়ালে: {formatNumber(referral.pendingTrialCount, useBengaliDigits, 0)} জন
                </p>
              )}
            </div>
          </div>

          <div className="rounded-xl bg-white border border-slate-200/80 p-3 flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#E7F6EE] text-[#137C50] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-slate-500">পেইড কিনেছে (সফল)</p>
              <p className="text-base font-extrabold text-[#137C50] tabular-nums">
                {formatNumber(referral.paidCount, useBengaliDigits, 0)} জন
              </p>
              <p className="text-[10px] text-slate-500 tabular-nums">
                মোট আয়: ৳{formatNumber(referral.totalEarnedTaka, useBengaliDigits, 0)}
              </p>
            </div>
          </div>

          {/* Clickable Earnings Card -> Opens bKash / Nagad Withdraw Modal */}
          <button
            type="button"
            onClick={openWithdrawModal}
            className="rounded-xl bg-gradient-to-br from-[#137C50] to-[#0E5C3B] hover:from-[#0F6842] hover:to-[#0A492E] text-white p-3 flex items-center justify-between gap-2 text-left transition-all cursor-pointer shadow-xs group"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                <Wallet className="w-4 h-4 text-amber-300" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-emerald-100 font-medium">টাকা তুলুন (বিকাশ/নগদ)</p>
                <p className="text-lg font-extrabold tabular-nums">
                  ৳{formatNumber(referral.availableBalanceTaka, useBengaliDigits, 0)}
                </p>
              </div>
            </div>
            <ArrowUpRight className="w-4 h-4 text-emerald-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform shrink-0" />
          </button>
        </div>

        {/* Status note about pending withdrawals if any */}
        {referral.pendingWithdrawTaka > 0 && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2 flex items-center justify-between gap-2 text-xs text-amber-900">
            <span className="flex items-center gap-1.5 font-medium">
              <Clock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              অ্যাডমিনের কাছে অপেক্ষমাণ উত্তোলন:
            </span>
            <strong className="tabular-nums">
              ৳{formatNumber(referral.pendingWithdrawTaka, useBengaliDigits, 0)}
            </strong>
          </div>
        )}
      </div>

      {/* Share Modal Dialog */}
      {shareModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-app-modal-title"
        >
          <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-2xl p-5 sm:p-6 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#E7F6EE] text-[#137C50] flex items-center justify-center shrink-0">
                  <Heart className="w-5 h-5 fill-[#137C50]/20 text-[#137C50]" />
                </div>
                <div>
                  <h3 id="share-app-modal-title" className="text-base font-bold text-slate-900">
                    রেফার ও শেয়ার করুন
                  </h3>
                  <p className="text-xs text-slate-500">
                    আপনার কোড <strong className="font-mono text-[#137C50]">{myCode}</strong> দিয়ে কেউ পেইড নিলে ৳১০০ পাবেন
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShareModalOpen(false)}
                aria-label="বন্ধ করুন"
                className="min-w-[36px] min-h-[36px] -mr-1 -mt-1 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleWhatsAppShare}
                className="min-h-[48px] px-4 py-2.5 rounded-2xl bg-[#E7F6EE] hover:bg-[#D5EFE1] border border-[#137C50]/25 text-[#0F5E3C] text-xs sm:text-sm font-bold flex items-center justify-between gap-2.5 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <MessageCircle className="w-4 h-4 text-[#137C50] shrink-0" />
                  <span className="truncate">হোয়াটসঅ্যাপে পাঠান</span>
                </span>
                <span className="text-[11px] font-medium text-[#137C50]/80 shrink-0">WhatsApp</span>
              </button>

              <button
                type="button"
                onClick={handleTelegramShare}
                className="min-h-[48px] px-4 py-2.5 rounded-2xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 text-xs sm:text-sm font-bold flex items-center justify-between gap-2.5 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Send className="w-4 h-4 text-sky-600 shrink-0" />
                  <span className="truncate">টেলিগ্রামে শেয়ার</span>
                </span>
                <span className="text-[11px] font-medium text-sky-700 shrink-0">Telegram</span>
              </button>

              <button
                type="button"
                onClick={handleFacebookShare}
                className="min-h-[48px] px-4 py-2.5 rounded-2xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-900 text-xs sm:text-sm font-bold flex items-center justify-between gap-2.5 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <ExternalLink className="w-4 h-4 text-blue-600 shrink-0" />
                  <span className="truncate">ফেসবুকে শেয়ার</span>
                </span>
                <span className="text-[11px] font-medium text-blue-700 shrink-0">Facebook</span>
              </button>

              <button
                type="button"
                onClick={handleNativeShare}
                className="min-h-[48px] px-4 py-2.5 rounded-2xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#137C50] text-xs sm:text-sm font-bold flex items-center justify-between gap-2.5 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Share2 className="w-4 h-4 text-[#137C50] shrink-0" />
                  <span className="truncate">সিস্টেম শেয়ার মেনু</span>
                </span>
                <span className="text-[11px] font-medium text-[#137C50]/80 shrink-0">Mobile</span>
              </button>
            </div>

            <div className="space-y-1.5 pt-2">
              <label className="block text-xs font-semibold text-slate-700">
                আপনার রেফার লিংক কপি করুন
              </label>
              <div className="flex items-center gap-2 p-1.5 rounded-2xl bg-slate-50 border border-slate-200 focus-within:border-[#137C50]">
                <input
                  type="text"
                  readOnly
                  value={getShareUrl()}
                  className="flex-1 bg-transparent px-2.5 text-xs sm:text-sm font-mono text-slate-700 outline-none select-all truncate"
                />
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className={`min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                    copiedLink
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[#137C50] hover:bg-[#0F6842] text-white shadow-2xs'
                  }`}
                >
                  {copiedLink ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>কপি হয়েছে</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>কপি করুন</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShareModalOpen(false)}
              className="w-full min-h-[42px] rounded-xl bg-slate-100 hover:bg-slate-200 text-xs sm:text-sm font-semibold text-slate-700 transition-colors cursor-pointer"
            >
              বন্ধ করুন
            </button>
          </div>
        </div>
      )}

      {/* bKash / Nagad Withdraw Modal */}
      {withdrawModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="withdraw-modal-title"
        >
          <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-2xl p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#E7F6EE] text-[#137C50] flex items-center justify-center shrink-0">
                  <Wallet className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="withdraw-modal-title" className="text-base font-bold text-slate-900">
                    রেফার আয় উত্তোলন (বিকাশ / নগদ)
                  </h3>
                  <p className="text-xs text-slate-500">
                    প্রতি পেইড রেফারে ৳১০০ টাকা করে চালু হয়
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setWithdrawModalOpen(false)}
                aria-label="বন্ধ করুন"
                className="min-w-[36px] min-h-[36px] -mr-1 -mt-1 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Balance Breakdown */}
            <div className="rounded-2xl bg-gradient-to-br from-[#0F5E3C] to-[#137C50] text-white p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-emerald-100">উত্তোলনযোগ্য ব্যালেন্স</span>
                <span className="text-2xl font-extrabold tabular-nums">
                  ৳{formatNumber(referral.availableBalanceTaka, useBengaliDigits, 0)}
                </span>
              </div>
              <div className="pt-2 border-t border-white/15 grid grid-cols-3 gap-2 text-[11px] text-emerald-50">
                <div>
                  <span className="block text-emerald-200">মোট আয়</span>
                  <strong className="tabular-nums">
                    ৳{formatNumber(referral.totalEarnedTaka, useBengaliDigits, 0)}
                  </strong>
                </div>
                <div>
                  <span className="block text-emerald-200">অপেক্ষমাণ</span>
                  <strong className="tabular-nums">
                    ৳{formatNumber(referral.pendingWithdrawTaka, useBengaliDigits, 0)}
                  </strong>
                </div>
                <div>
                  <span className="block text-emerald-200">পরিশোধিত</span>
                  <strong className="tabular-nums">
                    ৳{formatNumber(referral.paidOutTaka, useBengaliDigits, 0)}
                  </strong>
                </div>
              </div>
            </div>

            <form onSubmit={handleWithdrawSubmit} className="space-y-3.5">
              {/* Method Picker: bKash or Nagad */}
              <div>
                <span className="block text-xs font-bold text-slate-700 mb-1.5">
                  টাকা নেওয়ার মাধ্যম বেছে নিন
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setMethod('bkash')}
                    className={`min-h-[46px] px-3 py-2 rounded-xl border-2 text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      method === 'bkash'
                        ? 'border-pink-600 bg-pink-50 text-pink-800'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Smartphone className="w-4 h-4" />
                    <span>বিকাশ (bKash)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMethod('nagad')}
                    className={`min-h-[46px] px-3 py-2 rounded-xl border-2 text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      method === 'nagad'
                        ? 'border-orange-600 bg-orange-50 text-orange-800'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Smartphone className="w-4 h-4" />
                    <span>নগদ (Nagad)</span>
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="withdraw-wallet-number"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  {method === 'bkash' ? 'বিকাশ' : 'নগদ'} পার্সোনাল নম্বর (১১ সংখ্যা)
                </label>
                <input
                  id="withdraw-wallet-number"
                  type="tel"
                  inputMode="numeric"
                  maxLength={11}
                  value={walletNumber}
                  onChange={(e) => {
                    setWalletNumber(e.target.value.replace(/[^0-9০-৯]/g, '').slice(0, 11));
                    if (withdrawError) setWithdrawError(null);
                  }}
                  placeholder="017XXXXXXXX"
                  className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-slate-200 focus:border-[#137C50] text-sm font-mono text-slate-900 outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="withdraw-amount-input"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  টাকার পরিমাণ (সর্বনিম্ন ৳১০০)
                </label>
                <input
                  id="withdraw-amount-input"
                  type="number"
                  min={100}
                  step={1}
                  value={amountInput}
                  onChange={(e) => {
                    setAmountInput(e.target.value);
                    if (withdrawError) setWithdrawError(null);
                  }}
                  className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-slate-200 focus:border-[#137C50] text-sm font-bold tabular-nums text-slate-900 outline-none"
                />
              </div>

              {withdrawError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <p className="font-medium leading-relaxed">{withdrawError}</p>
                </div>
              )}

              {withdrawSuccess && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <p className="font-semibold leading-relaxed">{withdrawSuccess}</p>
                </div>
              )}

              <button
                type="submit"
                disabled={submittingWithdraw || referral.availableBalanceTaka < 100}
                className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#137C50] hover:bg-[#0F6842] disabled:opacity-50 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {submittingWithdraw ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span>
                  {referral.availableBalanceTaka < 100
                    ? 'উত্তোলনের জন্য কমপক্ষে ৳১০০ প্রয়োজন'
                    : submittingWithdraw
                    ? 'অনুরোধ পাঠানো হচ্ছে...'
                    : 'টাকা উত্তোলনের অনুরোধ পাঠান'}
                </span>
              </button>
            </form>

            {/* User Withdrawal History */}
            {referral.withdrawals.length > 0 && (
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <h4 className="text-xs font-bold text-slate-700">আপনার উত্তোলনের ইতিহাস</h4>
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {referral.withdrawals.map((w) => (
                    <div
                      key={w.id}
                      className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-800">
                          {w.method === 'bkash' ? 'বিকাশ' : 'নগদ'} ·{' '}
                          <span className="font-mono">{w.walletNumber}</span>
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {new Date(w.createdAt).toLocaleDateString('bn-BD')}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-extrabold text-slate-900 tabular-nums">
                          ৳{formatNumber(w.amount, useBengaliDigits, 0)}
                        </p>
                        <span
                          className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            w.status === 'paid'
                              ? 'bg-emerald-100 text-emerald-800'
                              : w.status === 'rejected'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {w.status === 'paid'
                            ? 'পরিশোধিত'
                            : w.status === 'rejected'
                            ? 'বাতিল'
                            : 'অপেক্ষমাণ'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

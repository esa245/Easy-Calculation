'use client';

import React, { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Heart,
  MessageCircle,
  Send,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';

interface AppShareSectionProps {
  onToast: (msg: string) => void;
}

export default function AppShareSection({ onToast }: AppShareSectionProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const getShareUrl = (): string => {
    if (typeof window !== 'undefined') {
      return window.location.origin;
    }
    return 'https://ais-pre-hcxelqpflo3he2sbnjnsqc-678246194470.asia-southeast1.run.app';
  };

  const shareTitle = 'সহজ হিসাব — মাসিক, সাপ্তাহিক ও দৈনিক টাকার হিসাব খাতা';
  const shareText =
    'সহজ হিসাব — দোকান, সংসার ও ব্যবসার আয়-ব্যয় এবং দৈনিক খরচের হিসাব রাখার সেরা অ্যাপ। অফলাইনেও চলে!';

  const handleNativeShare = async () => {
    const url = getShareUrl();
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url,
        });
        onToast('শেয়ার করার জন্য ধন্যবাদ!');
        return;
      } catch (err: unknown) {
        // User cancelled or share failed, open fallback modal
        if ((err as { name?: string })?.name === 'AbortError') return;
      }
    }
    setModalOpen(true);
  };

  const handleCopyLink = async () => {
    const url = getShareUrl();
    const fullContent = `${shareTitle}\n${shareText}\n${url}`;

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
      setCopied(true);
      onToast('অ্যাপের লিংক ও বিবরণ কপি করা হয়েছে!');
      setTimeout(() => setCopied(false), 2500);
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

  return (
    <>
      {/* Beautiful Highlighted Share Card in Settings */}
      <div className="bg-gradient-to-br from-emerald-50/80 via-white to-teal-50/70 border-2 border-[#137C50]/25 hover:border-[#137C50]/45 rounded-2xl p-4 sm:p-5 shadow-2xs transition-all relative overflow-hidden">
        {/* Decorative Top Accent Stripe */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#137C50] via-[#10B981] to-[#34D399]" />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#137C50] to-[#0E5C3B] text-white flex items-center justify-center shadow-xs shrink-0 ring-4 ring-[#137C50]/10">
              <Share2 className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                  সহজ হিসাব অ্যাপ শেয়ার করুন
                </h2>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-[#137C50]">
                  <Sparkles className="w-3 h-3" />
                  শেয়ার
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                আপনার বন্ধু-বান্ধব, পরিবার বা সহকর্মীদের সাথে শেয়ার করুন, যাতে তারাও সহজে হিসাব রাখতে পারেন।
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-stretch sm:self-center">
            <button
              type="button"
              onClick={handleNativeShare}
              className="flex-1 sm:flex-initial min-h-[44px] px-5 py-2.5 rounded-xl bg-[#137C50] hover:bg-[#0F6842] active:scale-[0.98] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 shadow-xs transition-all cursor-pointer"
            >
              <Share2 className="w-4 h-4 shrink-0" />
              <span>অ্যাপ শেয়ার করুন</span>
            </button>

            <button
              type="button"
              onClick={() => setModalOpen(true)}
              aria-label="অন্যান্য শেয়ার অপশন"
              title="অন্যান্য মাধ্যমে শেয়ার করুন"
              className="min-h-[44px] min-w-[44px] px-3 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <ExternalLink className="w-4 h-4 text-slate-600" />
            </button>
          </div>
        </div>
      </div>

      {/* Share Modal Dialog */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-app-modal-title"
        >
          <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-2xl p-5 sm:p-6 space-y-5">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#E7F6EE] text-[#137C50] flex items-center justify-center shrink-0">
                  <Heart className="w-5 h-5 fill-[#137C50]/20 text-[#137C50]" />
                </div>
                <div>
                  <h3 id="share-app-modal-title" className="text-base font-bold text-slate-900">
                    সহজ হিসাব শেয়ার করুন
                  </h3>
                  <p className="text-xs text-slate-500">পছন্দের যেকোনো মাধ্যমে বন্ধুদের পাঠান</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="বন্ধ করুন"
                className="min-w-[36px] min-h-[36px] -mr-1 -mt-1 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Share Buttons Grid */}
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

            {/* Link Copy Box */}
            <div className="space-y-1.5 pt-2">
              <label className="block text-xs font-semibold text-slate-700">
                অ্যাপের লিঙ্ক সরাসরি কপি করুন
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
                    copied
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[#137C50] hover:bg-[#0F6842] text-white shadow-2xs'
                  }`}
                >
                  {copied ? (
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

            {/* Bottom Dismiss */}
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="w-full min-h-[42px] rounded-xl bg-slate-100 hover:bg-slate-200 text-xs sm:text-sm font-semibold text-slate-700 transition-colors cursor-pointer"
            >
              বন্ধ করুন
            </button>
          </div>
        </div>
      )}
    </>
  );
}

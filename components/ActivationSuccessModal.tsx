'use client';

import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, LockKeyhole, ShieldAlert, Smartphone, Sparkles } from 'lucide-react';

interface ActivationSuccessModalProps {
  open: boolean;
  maskedCode: string | null;
  onClose: () => void;
}

export default function ActivationSuccessModal({
  open,
  maskedCode,
  onClose,
}: ActivationSuccessModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="activation-congrats-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-md bg-white rounded-3xl border border-emerald-200 shadow-2xl overflow-hidden"
          >
            {/* Celebratory Header */}
            <div className="bg-gradient-to-br from-[#0F5E3C] via-[#137C50] to-[#16915E] px-6 py-6 text-white text-center relative">
              <div className="w-16 h-16 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center mx-auto mb-3 shadow-inner">
                <Sparkles className="w-8 h-8 text-amber-300" />
              </div>
              <h2
                id="activation-congrats-title"
                className="text-xl sm:text-2xl font-extrabold tracking-tight"
              >
                অভিনন্দন!
              </h2>
              <p className="text-sm font-medium text-emerald-50 mt-1">
                আপনার সহজ হিসাব অ্যাপটি স্থায়ীভাবে অ্যাক্টিভ হয়েছে
              </p>
              {maskedCode && (
                <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/15 border border-white/20 text-xs font-mono">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-200" />
                  <span>{maskedCode}</span>
                </div>
              )}
            </div>

            <div className="p-5 sm:p-6 space-y-4">
              {/* Data Safety Note */}
              <div className="rounded-2xl bg-[#E7F6EE] border border-[#137C50]/25 p-3.5 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-[#137C50] shrink-0 mt-0.5" />
                <p className="text-xs sm:text-sm text-slate-800 leading-relaxed font-medium">
                  এই মোবাইলে আর কখনো কোড লাগবে না এবং আপনার সংরক্ষিত সব হিসাব-নিকাশ, সম্পদ ও সেটিংস সম্পূর্ণ নিরাপদ রয়েছে।
                </p>
              </div>

              {/* Critical Anti-Share Warning */}
              <div className="rounded-2xl bg-red-50 border border-red-200 p-3.5 flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="text-xs sm:text-sm font-bold text-red-900">
                    এই কোডটি কাউকে দিবেন না!
                  </p>
                  <p className="text-xs text-red-700 leading-relaxed">
                    আপনার ২০ অক্ষরের অ্যাক্টিভেশন কোডটি ব্যক্তিগত ও গোপন রাখুন—কারো সাথে শেয়ার করবেন না।
                  </p>
                </div>
              </div>

              {/* Device Transferability Info */}
              <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 flex items-start gap-3">
                <Smartphone className="w-5 h-5 text-slate-700 shrink-0 mt-0.5" />
                <p className="text-xs text-slate-600 leading-relaxed">
                  <strong className="text-slate-800">অন্য মোবাইলে নিতে চাইলে:</strong> সেটিংস থেকে{' '}
                  <span className="font-semibold text-slate-800">“কোড লগআউট / ক্যানসেল”</span> করলে এই কোডটি মুক্ত হয়ে যাবে, তখন আপনার নিজের কোড দিয়েই নতুন মোবাইলে চালু করতে পারবেন।
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#137C50] hover:bg-[#0F6842] text-white text-sm sm:text-base font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
              >
                <LockKeyhole className="w-4 h-4" />
                <span>বুঝেছি, হিসাব শুরু করুন</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

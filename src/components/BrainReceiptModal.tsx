import { useEffect, useState } from 'react';
import { Check, Copy, MessageCircle, ReceiptText, Sparkles, X } from 'lucide-react';
import type { BrainDumpEntry } from '../types/braindump';
import {
  buildWhatsAppUrl,
  formatReceiptWhatsAppText,
} from '../utils/braindumpHelpers';

interface BrainReceiptModalProps {
  entry: BrainDumpEntry;
  onClose: () => void;
}

export function BrainReceiptModal({ entry, onClose }: BrainReceiptModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const formattedDate = new Date(entry.createdAt).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const receiptSummaryText = formatReceiptWhatsAppText(entry);
  const waUrl = buildWhatsAppUrl(receiptSummaryText);

  const handleCopyWhatsApp = async () => {
    try {
      await navigator.clipboard.writeText(receiptSummaryText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="brain-receipt-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-[#0B1020] p-4 shadow-2xl sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400">
            <ReceiptText className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
            <span>Screenshot-ready receipt</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Mental Clarity Receipt"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-emerald-400"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Stylish Screenshot-Ready Digital Receipt */}
        <div
          data-testid="brain-receipt-card"
          className="relative overflow-hidden rounded-2xl border border-emerald-400/25 bg-gradient-to-b from-[#131C35] via-[#0F162B] to-[#111528] p-6 shadow-xl"
        >
          {/* Receipt Header */}
          <div className="text-center">
            <p className="font-mono text-[11px] font-semibold tracking-[0.2em] text-emerald-300 uppercase">
              BRAINDUMP · OFFICIAL RESET
            </p>
            <h2
              id="brain-receipt-title"
              className="mt-1.5 font-display text-xl font-bold tracking-tight text-slate-50"
            >
              🧾 Mental Clarity Receipt
            </h2>
          </div>

          <div className="my-4 border-t border-dashed border-slate-700/80" />

          {/* Receipt Line Items */}
          <dl className="space-y-3 font-mono text-xs sm:text-sm">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate-400">Date</dt>
              <dd className="font-medium tabular-nums text-slate-100 whitespace-nowrap">
                {formattedDate}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate-400">Overthinking Saved</dt>
              <dd className="font-semibold tabular-nums text-emerald-300 whitespace-nowrap">
                ~25 mins
              </dd>
            </div>

            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate-400">Stress Drop</dt>
              <dd className="font-semibold tabular-nums text-violet-200 whitespace-nowrap">
                85% → 15%
              </dd>
            </div>
          </dl>

          <div className="my-4 border-t border-dashed border-slate-700/80" />

          {/* #1 Quick Win Highlight */}
          <div className="rounded-xl border border-emerald-400/20 bg-[#0A1020]/80 p-3.5">
            <p className="font-mono text-[11px] font-semibold tracking-wide text-emerald-300 uppercase">
              #1 Quick Win
            </p>
            <p className="mt-1 text-sm font-medium leading-snug text-slate-100">
              {entry.plan.quickWin.task}
            </p>
          </div>

          <div className="my-4 border-t border-dashed border-slate-700/80" />

          {/* Verified Reset Badge */}
          <div className="flex items-center justify-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-semibold text-emerald-200">
              <Sparkles className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
              <span>Cleared in 5s with BrainDump</span>
            </span>
          </div>
        </div>

        {/* Copy Summary for WhatsApp & Quick Share */}
        <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={handleCopyWhatsApp}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-400 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-300 focus-visible:outline-2 focus-visible:outline-emerald-300"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>Copied for WhatsApp!</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                <span>Copy Summary for WhatsApp</span>
              </>
            )}
          </button>

          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open summary in WhatsApp"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-100 transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-emerald-400"
          >
            <MessageCircle className="h-4 w-4 text-emerald-300" aria-hidden="true" />
            <span>WhatsApp</span>
          </a>
        </div>
      </div>
    </div>
  );
}

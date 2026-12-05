import { useEffect, useState } from 'react';
import { Check, Copy, MessageCircle, Sparkles, X } from 'lucide-react';
import type { BrainDumpEntry } from '../types/braindump';
import { buildWhatsAppUrl, computeResetStats } from '../utils/braindumpHelpers';

interface ResetSummaryModalProps {
  entry: BrainDumpEntry;
  onClose: () => void;
}

export function ResetSummaryModal({ entry, onClose }: ResetSummaryModalProps) {
  const [copied, setCopied] = useState(false);
  const stats = computeResetStats(entry);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const shareText = `${stats.headline}.\n\nFirst quick win: ${entry.plan.quickWin.task}\n\n— Organized in ${stats.durationSeconds}s with BrainDump ✨`;
  const waUrl = buildWhatsAppUrl(shareText);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const formattedDate = new Date(entry.createdAt).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-card-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-[#0B1020] p-4 shadow-2xl sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs font-medium text-slate-400">
            Screenshot-ready summary card
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Brain Reset card"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-emerald-400"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Screenshot-ready Card */}
        <div
          data-testid="brain-reset-card"
          className="relative overflow-hidden rounded-2xl border border-emerald-400/25 bg-gradient-to-br from-[#131B33] via-[#0F162A] to-[#171633] p-6 shadow-xl"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-display font-semibold text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>BrainDump Reset</span>
            </span>
            <span className="font-mono tabular-nums">{formattedDate}</span>
          </div>

          <h2
            id="reset-card-title"
            className="mt-4 font-display text-xl font-bold leading-snug text-slate-50 [text-wrap:balance]"
          >
            {stats.headline}
          </h2>

          {/* Stats Row */}
          <div className="mt-5 grid grid-cols-3 gap-2.5 border-y border-slate-800/80 py-4">
            <div>
              <p className="font-mono text-2xl font-bold tabular-nums text-slate-50">
                {stats.wordCount}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">Messy words</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-bold tabular-nums text-emerald-300">
                {stats.actionCount}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">Clear actions</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-bold tabular-nums text-violet-300">
                {stats.replyCount}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">Drafted replies</p>
            </div>
          </div>

          {/* Highlighted Quick Win */}
          <div className="mt-4">
            <p className="text-[11px] font-medium text-emerald-300">
              First 2-minute win
            </p>
            <p className="mt-1 text-sm font-medium leading-snug text-slate-100">
              {entry.plan.quickWin.task}
            </p>
          </div>

          <p className="mt-5 text-[11px] text-slate-500">
            BrainDump · Clear your mind in 15 seconds
          </p>
        </div>

        {/* Actions */}
        <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-100 transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-emerald-400"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span className="text-emerald-300">Copied Summary</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 text-slate-400" aria-hidden="true" />
                <span>Copy Caption</span>
              </>
            )}
          </button>

          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-400 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-300 focus-visible:outline-2 focus-visible:outline-emerald-300"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <span>Share to WhatsApp</span>
          </a>
        </div>
      </div>
    </div>
  );
}

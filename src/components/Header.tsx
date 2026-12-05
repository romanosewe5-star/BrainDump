import { History, Plus, Sparkles } from 'lucide-react';
import type { MindClarityState } from '../utils/braindumpHelpers';

interface HeaderProps {
  hasActivePlan: boolean;
  historyCount: number;
  mindClarity: MindClarityState | null;
  onNewDump: () => void;
  onOpenHistory: () => void;
}

export function Header({
  hasActivePlan,
  historyCount,
  mindClarity,
  onNewDump,
  onOpenHistory,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#0B1020]/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6">
        <button
          type="button"
          onClick={onNewDump}
          className="flex min-h-[44px] items-center gap-2 text-left font-display text-base font-bold tracking-tight text-slate-100 transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 whitespace-nowrap shrink-0 sm:gap-2.5 sm:text-lg"
        >
          <span
            aria-hidden="true"
            className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-400/20 to-violet-400/25 ring-1 ring-emerald-400/30"
          >
            <Sparkles className="h-4 w-4 text-emerald-300" />
          </span>
          <span>BrainDump</span>
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {hasActivePlan && (
            <button
              type="button"
              onClick={onNewDump}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-700/80 bg-slate-900/70 px-2.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 whitespace-nowrap shrink-0 sm:min-h-[44px] sm:gap-1.5 sm:px-3.5"
            >
              <Plus className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              <span>New Dump</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenHistory}
            aria-label={`Open history drawer (${historyCount} saved)`}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-800 bg-[#131B2E] px-2.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-700 hover:bg-[#19233B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400 whitespace-nowrap shrink-0 sm:min-h-[44px] sm:gap-2 sm:px-3.5"
          >
            <History className="h-4 w-4 text-violet-300" aria-hidden="true" />
            <span>History</span>
            {historyCount > 0 && (
              <span className="font-mono text-[11px] tabular-nums text-slate-400">
                ({historyCount})
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Mind Clarity Header Progress Bar */}
      {mindClarity && (
        <div
          data-testid="mind-clarity-bar"
          className="border-t border-slate-800/60 bg-[#0D1325]/90"
        >
          <div className="mx-auto flex max-w-5xl items-center gap-3 px-3 py-2 sm:px-6">
            <span className="text-xs font-semibold text-slate-200 whitespace-nowrap shrink-0">
              Mind Clarity
            </span>
            <div
              role="progressbar"
              aria-label="Mind Clarity"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={mindClarity.percentage}
              className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800"
            >
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  mindClarity.isCrystalClear
                    ? 'bg-emerald-400'
                    : 'bg-gradient-to-r from-violet-400 to-emerald-400'
                }`}
                style={{ width: `${mindClarity.percentage}%` }}
              />
            </div>
            <span
              className={`font-mono text-xs font-semibold tabular-nums whitespace-nowrap shrink-0 ${
                mindClarity.isCrystalClear ? 'text-emerald-300' : 'text-slate-300'
              }`}
            >
              {mindClarity.percentage}%
              {mindClarity.isCrystalClear ? ' · 🧘 Crystal Clear' : ''}
            </span>
          </div>
        </div>
      )}
    </header>
  );
}

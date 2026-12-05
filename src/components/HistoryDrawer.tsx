import { useEffect, useState } from 'react';
import { Clock, Trash2, X } from 'lucide-react';
import type { BrainDumpEntry } from '../types/braindump';
import { computeResetStats } from '../utils/braindumpHelpers';

interface HistoryDrawerProps {
  isOpen: boolean;
  entries: BrainDumpEntry[];
  activeEntryId: string | null;
  onSelectEntry: (entry: BrainDumpEntry) => void;
  onDeleteEntry: (id: string) => void;
  onClearAll: () => void;
  onClose: () => void;
}

export function HistoryDrawer({
  isOpen,
  entries,
  activeEntryId,
  onSelectEntry,
  onDeleteEntry,
  onClearAll,
  onClose,
}: HistoryDrawerProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setConfirmClear(false);
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="history-drawer-title"
      className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="flex h-full w-full max-w-md flex-col border-l border-slate-800 bg-[#0D1326] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div>
            <h2
              id="history-drawer-title"
              className="font-display text-lg font-bold text-slate-50"
            >
              Past Brain Dumps
            </h2>
            <p className="text-xs text-slate-400">
              Saved locally in your browser
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close history drawer"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-emerald-400"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {entries.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <Clock className="h-8 w-8 text-slate-600" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium text-slate-200">
                No saved brain dumps yet
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Once you organize a thought dump, it stays right here so you never lose your tasks.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {entries.map((entry) => {
                const stats = computeResetStats(entry);
                const isActive = entry.id === activeEntryId;
                const dateLabel = new Date(entry.createdAt).toLocaleString(
                  undefined,
                  {
                    month: 'short',
                    day: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                  }
                );
                const snippet =
                  entry.rawText.length > 96
                    ? `${entry.rawText.slice(0, 96).trim()}…`
                    : entry.rawText;

                return (
                  <li
                    key={entry.id}
                    className={`flex items-stretch gap-2 rounded-2xl border p-2 transition-colors ${
                      isActive
                        ? 'border-emerald-400/40 bg-emerald-950/20'
                        : 'border-slate-800 bg-[#12192D]/80 hover:border-slate-700'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectEntry(entry);
                        onClose();
                      }}
                      className="min-w-0 flex-1 rounded-xl p-2 text-left focus-visible:outline-2 focus-visible:outline-emerald-400"
                    >
                      <div className="flex items-center gap-2 text-xs text-slate-400">
                        <span className="font-mono tabular-nums">{dateLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-emerald-300">
                          {stats.completedCount}/{stats.actionCount} done
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm font-medium text-slate-100 line-clamp-2">
                        {entry.plan.quickWin.task}
                      </p>
                      <p className="mt-1 text-xs text-slate-400 line-clamp-2">
                        {snippet}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteEntry(entry.id)}
                      aria-label={`Delete brain dump from ${dateLabel}`}
                      className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center self-center rounded-xl text-slate-500 transition-colors hover:bg-rose-500/15 hover:text-rose-300 focus-visible:outline-2 focus-visible:outline-rose-400"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {entries.length > 0 && (
          <div className="border-t border-slate-800 px-5 py-3.5">
            {confirmClear ? (
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-rose-200">
                  Clear all saved history?
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="min-h-[40px] rounded-xl border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClearAll();
                      setConfirmClear(false);
                    }}
                    className="min-h-[40px] rounded-xl bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-400"
                  >
                    Confirm Clear
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="min-h-[44px] w-full rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-2 text-xs font-medium text-slate-400 transition-colors hover:border-rose-500/30 hover:text-rose-300"
              >
                Clear All History
              </button>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}

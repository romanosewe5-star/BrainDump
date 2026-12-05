import { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import type { DumpMode } from '../types/braindump';

interface TopUtilityBarProps {
  mode: DumpMode;
  onChangeMode: (mode: DumpMode) => void;
  streakCount: number;
  showInstallTip: boolean;
  onDismissInstallTip: () => void;
  showModeToggle: boolean;
  isInstallable: boolean;
  isInstalled: boolean;
  onInstallApp: () => void;
  isOnline: boolean;
}

export function TopUtilityBar({
  mode,
  onChangeMode,
  streakCount,
  showInstallTip,
  onDismissInstallTip,
  showModeToggle,
  isInstallable,
  isInstalled,
  onInstallApp,
  isOnline,
}: TopUtilityBarProps) {
  const [isInstallOpen, setIsInstallOpen] = useState(false);

  return (
    <div className="mx-auto w-full max-w-5xl px-3 pt-4 sm:px-6">
      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="mb-3 flex items-center gap-2 rounded-xl border border-amber-400/25 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-100"
        >
          <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
          <span>
            Offline mode — your cached BrainDump workspace and saved history are still available.
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* Morning vs Night Mode Segmented Toggle */}
        {showModeToggle ? (
          <div
            role="group"
            aria-label="BrainDump mode"
            className="inline-flex items-center rounded-xl border border-slate-800 bg-[#11182C] p-1"
          >
            <button
              type="button"
              aria-pressed={mode === 'morning'}
              onClick={() => onChangeMode('morning')}
              className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-emerald-400 ${
                mode === 'morning'
                  ? 'bg-emerald-400/15 text-emerald-200 ring-1 ring-emerald-400/35'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              ☀️ Morning Plan
            </button>
            <button
              type="button"
              aria-pressed={mode === 'night'}
              onClick={() => onChangeMode('night')}
              className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-violet-400 ${
                mode === 'night'
                  ? 'bg-violet-400/20 text-violet-100 ring-1 ring-violet-400/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              🌙 Night Unwind
            </button>
          </div>
        ) : (
          <div className="text-xs font-medium text-slate-400">
            {mode === 'night' ? '🌙 Night Unwind' : '☀️ Morning Plan'}
          </div>
        )}

        {/* Streak Badge + Native PWA Install Button / Home Screen Tip Trigger */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            data-testid="streak-badge"
            className="inline-flex min-h-[36px] items-center rounded-xl border border-amber-400/25 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-200 whitespace-nowrap"
          >
            <span className="font-mono tabular-nums">
              🔥 {streakCount}-Day Clear Mind Streak
            </span>
          </div>

          {!isInstalled && !isInstallable && showInstallTip && (
            <button
              type="button"
              aria-expanded={isInstallOpen}
              onClick={() => setIsInstallOpen((prev) => !prev)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#12192D] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-emerald-400 whitespace-nowrap"
            >
              <span>📲 Save to Phone Home Screen</span>
            </button>
          )}
        </div>
      </div>

      {/* Native PWA Interactive Install Banner when beforeinstallprompt is captured */}
      {!isInstalled && isInstallable && showInstallTip && (
        <div
          role="region"
          data-testid="pwa-install-banner"
          aria-label="Install BrainDump app"
          className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/25 bg-[#121B30]/95 px-4 py-3 text-xs text-slate-200 shadow-lg"
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
              <Download className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <p className="font-semibold text-slate-100">
                Install BrainDump for 1-tap voice resets
              </p>
              <p className="text-slate-400">
                Launches full-screen from your home screen with offline history access.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onInstallApp}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-emerald-400 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-300 focus-visible:outline-2 focus-visible:outline-emerald-300 whitespace-nowrap"
            >
              <span>📲 Install App</span>
            </button>
            <button
              type="button"
              onClick={onDismissInstallTip}
              aria-label="Dismiss install banner"
              className="flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Expandable, Dismissible Home Screen Instructions (iOS / Fallback) */}
      {!isInstalled && !isInstallable && showInstallTip && isInstallOpen && (
        <div
          role="region"
          aria-label="Add BrainDump to your phone home screen"
          className="mt-3 flex items-start justify-between gap-3 rounded-2xl border border-slate-800 bg-[#12192D]/95 p-3.5 text-xs text-slate-300 shadow-lg"
        >
          <div className="flex items-start gap-2.5">
            <Smartphone
              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p>
                <strong className="font-semibold text-slate-100">Android Chrome:</strong>{' '}
                Tap the <span className="font-mono">⋮</span> menu at top-right, then tap{' '}
                <span className="text-emerald-300">&quot;Add to Home screen&quot;</span>.
              </p>
              <p>
                <strong className="font-semibold text-slate-100">iPhone Safari:</strong>{' '}
                Tap <span className="font-mono">Share ↑</span> at the bottom bar, then tap{' '}
                <span className="text-emerald-300">&quot;Add to Home Screen&quot;</span>.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setIsInstallOpen(false);
              onDismissInstallTip();
            }}
            aria-label="Dismiss home screen install tip"
            className="flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

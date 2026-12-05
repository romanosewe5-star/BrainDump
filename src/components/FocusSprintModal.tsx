import { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw, Sparkles, X } from 'lucide-react';

interface FocusSprintModalProps {
  task: string;
  onComplete: () => void;
  onClose: () => void;
}

const SPRINT_SECONDS = 5 * 60; // 300 seconds

export function FocusSprintModal({
  task,
  onComplete,
  onClose,
}: FocusSprintModalProps) {
  const [secondsLeft, setSecondsLeft] = useState(SPRINT_SECONDS);
  const [isRunning, setIsRunning] = useState(true);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  useEffect(() => {
    if (!isRunning) return;
    if (secondsLeft <= 0) {
      onComplete();
      return;
    }
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRunning, secondsLeft, onComplete]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const radius = 86;
  const circumference = 2 * Math.PI * radius;
  const progress = secondsLeft / SPRINT_SECONDS;
  const dashOffset = circumference * (1 - progress);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="focus-sprint-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-3xl border border-emerald-400/25 bg-[#0D1326] p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>5-Minute Focus Sprint</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Focus Sprint timer"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-emerald-400"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <h2
          id="focus-sprint-title"
          className="mt-2 font-display text-lg font-bold leading-snug text-slate-50 [text-wrap:balance]"
        >
          {task}
        </h2>

        {/* Circular Countdown Ring */}
        <div className="my-6 flex items-center justify-center">
          <div className="relative flex h-52 w-52 items-center justify-center">
            <svg
              className="h-full w-full -rotate-90"
              viewBox="0 0 200 200"
              aria-hidden="true"
            >
              <circle
                cx="100"
                cy="100"
                r={radius}
                fill="none"
                stroke="rgba(30, 41, 59, 0.9)"
                strokeWidth="10"
              />
              <circle
                cx="100"
                cy="100"
                r={radius}
                fill="none"
                stroke="#34D399"
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-[stroke-dashoffset] duration-500 ease-linear"
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span
                data-testid="sprint-countdown"
                className="font-mono text-4xl font-bold tabular-nums tracking-tight text-slate-50"
              >
                {mins}:{secs}
              </span>
              <span className="mt-1 text-xs text-slate-400">
                {isRunning ? 'Stay with just this step' : 'Paused'}
              </span>
            </div>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsRunning((prev) => !prev)}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm font-medium text-slate-100 transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-emerald-400"
          >
            {isRunning ? (
              <>
                <Pause className="h-4 w-4 text-slate-300" aria-hidden="true" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                <span>Resume</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setSecondsLeft(SPRINT_SECONDS);
              setIsRunning(false);
            }}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-emerald-400"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onComplete}
          className="mt-3 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-400 px-4 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition-colors hover:bg-emerald-300 focus-visible:outline-2 focus-visible:outline-emerald-300"
        >
          <span>I Did It! 🎉</span>
        </button>
      </div>
    </div>
  );
}

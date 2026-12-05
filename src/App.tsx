import { useEffect, useState } from 'react';
import { BrainReceiptModal } from './components/BrainReceiptModal';
import { CaptureView } from './components/CaptureView';
import { ConfettiBurst } from './components/ConfettiBurst';
import { FocusSprintModal } from './components/FocusSprintModal';
import { Header } from './components/Header';
import { HistoryDrawer } from './components/HistoryDrawer';
import { ResetSummaryModal } from './components/ResetSummaryModal';
import { ResultsView } from './components/ResultsView';
import { TopUtilityBar } from './components/TopUtilityBar';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWAInstall';
import type {
  AttachedImage,
  BrainDumpEntry,
  BrainDumpPlan,
  ChecklistSubstep,
  DumpMode,
  ReplyTone,
  StreakState,
} from './types/braindump';
import {
  advanceStreakOnDump,
  computeMindClarity,
  countWords,
  getVisibleStreak,
} from './utils/braindumpHelpers';

const HISTORY_STORAGE_KEY = 'braindump_history_v1';
const STREAK_STORAGE_KEY = 'braindump_streak_v1';
const INSTALL_DISMISSED_KEY = 'braindump_install_tip_dismissed_v1';

function loadHistory(): BrainDumpEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as BrainDumpEntry[]) : [];
  } catch {
    return [];
  }
}

function loadStreak(): StreakState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STREAK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StreakState;
    if (
      parsed &&
      typeof parsed.count === 'number' &&
      typeof parsed.lastActiveDate === 'string'
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function loadInstallTipDismissed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(INSTALL_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

export default function App() {
  const [mode, setMode] = useState<DumpMode>('morning');
  const [inputText, setInputText] = useState('');
  const [attachedImage, setAttachedImage] = useState<AttachedImage | null>(null);
  const [isOrganizing, setIsOrganizing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [history, setHistory] = useState<BrainDumpEntry[]>(() => loadHistory());
  const [streakState, setStreakState] = useState<StreakState | null>(() => loadStreak());
  const [installDismissed, setInstallDismissed] = useState<boolean>(() =>
    loadInstallTipDismissed()
  );
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const isOnline = useOnlineStatus();

  const [activeEntryId, setActiveEntryId] = useState<string | null>(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [isSprintOpen, setIsSprintOpen] = useState(false);
  const [confettiKey, setConfettiKey] = useState(0);

  const [breakingDownItemId, setBreakingDownItemId] = useState<string | null>(null);
  const [breakdownError, setBreakdownError] = useState<{
    itemId: string;
    message: string;
  } | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
    } catch {
      // Ignore storage quota errors
    }
  }, [history]);

  useEffect(() => {
    if (!streakState) return;
    try {
      window.localStorage.setItem(STREAK_STORAGE_KEY, JSON.stringify(streakState));
    } catch {
      // Ignore storage errors
    }
  }, [streakState]);

  const activeEntry =
    activeEntryId !== null
      ? history.find((item) => item.id === activeEntryId) ?? null
      : null;

  const mindClarity = activeEntry ? computeMindClarity(activeEntry) : null;
  const visibleStreak = getVisibleStreak(streakState);

  const triggerConfetti = () => {
    setConfettiKey((prev) => prev + 1);
  };

  const maybeCelebrateFullCompletion = (
    prevEntry: BrainDumpEntry,
    nextEntry: BrainDumpEntry
  ) => {
    const prevClarity = computeMindClarity(prevEntry);
    const nextClarity = computeMindClarity(nextEntry);
    if (!prevClarity.isCrystalClear && nextClarity.isCrystalClear) {
      triggerConfetti();
    }
  };

  const handleOrganize = async () => {
    const trimmed = inputText.trim();
    if (!trimmed && !attachedImage) {
      setErrorMessage(
        'Speak, type, or attach a photo/screenshot first so BrainDump can organize it.'
      );
      return;
    }

    setErrorMessage(null);
    setIsOrganizing(true);

    try {
      const response = await fetch('/api/organize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: trimmed,
          ...(attachedImage
            ? {
                image: {
                  mimeType: attachedImage.mimeType,
                  data: attachedImage.base64Data,
                },
              }
            : {}),
          mode,
          nowIso: new Date().toISOString(),
        }),
      });

      const data = (await response.json()) as {
        plan?: BrainDumpPlan;
        mode?: DumpMode;
        durationSeconds?: number;
        error?: string;
      };

      if (!response.ok || !data.plan) {
        throw new Error(
          data.error || 'Could not organize your thoughts right now. Please try again.'
        );
      }

      const newEntry: BrainDumpEntry = {
        id:
          typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `dump-${Date.now()}`,
        createdAt: new Date().toISOString(),
        mode: data.mode === 'night' ? 'night' : mode,
        rawText: trimmed,
        ...(attachedImage ? { imageName: attachedImage.name } : {}),
        wordCount: countWords(trimmed),
        durationSeconds: data.durationSeconds ?? 3,
        plan: data.plan,
      };

      setHistory((prev) => [newEntry, ...prev].slice(0, 40));
      setStreakState((prev) => advanceStreakOnDump(prev));
      setActiveEntryId(newEntry.id);
      setAttachedImage(null);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Something went wrong while organizing. Please try again.'
      );
    } finally {
      setIsOrganizing(false);
    }
  };

  const handleToggleQuickWin = (forceComplete?: boolean) => {
    if (!activeEntry) return;
    const nextCompleted =
      typeof forceComplete === 'boolean'
        ? forceComplete
        : !activeEntry.plan.quickWin.completed;

    const updatedEntry: BrainDumpEntry = {
      ...activeEntry,
      plan: {
        ...activeEntry.plan,
        quickWin: {
          ...activeEntry.plan.quickWin,
          completed: nextCompleted,
        },
      },
    };

    setHistory((prev) =>
      prev.map((entry) => (entry.id === activeEntry.id ? updatedEntry : entry))
    );
    maybeCelebrateFullCompletion(activeEntry, updatedEntry);
  };

  const handleCompleteFocusSprint = () => {
    setIsSprintOpen(false);
    handleToggleQuickWin(true);
    triggerConfetti();
  };

  const handleToggleChecklistItem = (itemId: string) => {
    if (!activeEntry) return;
    const updatedEntry: BrainDumpEntry = {
      ...activeEntry,
      plan: {
        ...activeEntry.plan,
        checklist: activeEntry.plan.checklist.map((item) =>
          item.id === itemId ? { ...item, completed: !item.completed } : item
        ),
      },
    };

    setHistory((prev) =>
      prev.map((entry) => (entry.id === activeEntry.id ? updatedEntry : entry))
    );
    maybeCelebrateFullCompletion(activeEntry, updatedEntry);
  };

  const handleBreakDownItem = async (itemId: string) => {
    if (!activeEntry) return;
    const targetItem = activeEntry.plan.checklist.find((i) => i.id === itemId);
    if (!targetItem) return;

    setBreakdownError(null);
    setBreakingDownItemId(itemId);

    try {
      const response = await fetch('/api/breakdown', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task: targetItem.text,
          taskId: itemId,
          context: activeEntry.rawText,
        }),
      });

      const data = (await response.json()) as {
        substeps?: ChecklistSubstep[];
        error?: string;
      };

      if (!response.ok || !Array.isArray(data.substeps)) {
        throw new Error(data.error || 'Could not break down this task right now.');
      }

      setHistory((prev) =>
        prev.map((entry) =>
          entry.id === activeEntry.id
            ? {
                ...entry,
                plan: {
                  ...entry.plan,
                  checklist: entry.plan.checklist.map((item) =>
                    item.id === itemId
                      ? { ...item, substeps: data.substeps }
                      : item
                  ),
                },
              }
            : entry
        )
      );
    } catch (err: unknown) {
      setBreakdownError({
        itemId,
        message:
          err instanceof Error
            ? err.message
            : 'Could not break down task. Please try again.',
      });
    } finally {
      setBreakingDownItemId(null);
    }
  };

  const handleToggleSubstep = (itemId: string, substepId: string) => {
    if (!activeEntry) return;
    setHistory((prev) =>
      prev.map((entry) =>
        entry.id === activeEntry.id
          ? {
              ...entry,
              plan: {
                ...entry.plan,
                checklist: entry.plan.checklist.map((item) =>
                  item.id === itemId && item.substeps
                    ? {
                        ...item,
                        substeps: item.substeps.map((sub) =>
                          sub.id === substepId
                            ? { ...sub, completed: !sub.completed }
                            : sub
                        ),
                      }
                    : item
                ),
              },
            }
          : entry
      )
    );
  };

  const handleChangeReplyTone = (replyId: string, tone: ReplyTone) => {
    if (!activeEntry) return;
    setHistory((prev) =>
      prev.map((entry) =>
        entry.id === activeEntry.id
          ? {
              ...entry,
              plan: {
                ...entry.plan,
                replies: entry.plan.replies.map((reply) =>
                  reply.id === replyId
                    ? {
                        ...reply,
                        selectedTone: tone,
                        message: reply.tones?.[tone] || reply.message,
                      }
                    : reply
                ),
              },
            }
          : entry
      )
    );
  };

  const handleDeleteEntry = (id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
    if (activeEntryId === id) {
      setActiveEntryId(null);
    }
  };

  const handleClearAllHistory = () => {
    setHistory([]);
    setActiveEntryId(null);
  };

  const handleNewDump = () => {
    setActiveEntryId(null);
    setErrorMessage(null);
    setBreakdownError(null);
  };

  const handleDismissInstallTip = () => {
    setInstallDismissed(true);
    try {
      window.localStorage.setItem(INSTALL_DISMISSED_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  };

  const activeMode = activeEntry ? activeEntry.mode : mode;

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#0B1020] text-slate-100">
      {/* Subtle calming radial background glow adapted to Morning / Night mode */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 -z-0 transition-opacity duration-500 ${
          activeMode === 'night'
            ? 'bg-[radial-gradient(ellipse_75%_50%_at_50%_-10%,rgba(167,139,250,0.14),transparent),radial-gradient(ellipse_60%_45%_at_85%_15%,rgba(56,189,248,0.08),transparent)]'
            : 'bg-[radial-gradient(ellipse_75%_50%_at_50%_-10%,rgba(52,211,153,0.1),transparent),radial-gradient(ellipse_60%_45%_at_85%_15%,rgba(167,139,250,0.08),transparent)]'
        }`}
      />

      <ConfettiBurst burstKey={confettiKey} />

      <div className="relative z-10 flex min-h-screen flex-col">
        <Header
          hasActivePlan={activeEntry !== null}
          historyCount={history.length}
          mindClarity={mindClarity}
          onNewDump={handleNewDump}
          onOpenHistory={() => setIsHistoryOpen(true)}
        />

        <main className="flex-1">
          <TopUtilityBar
            mode={activeMode}
            onChangeMode={setMode}
            streakCount={visibleStreak}
            showInstallTip={!installDismissed}
            onDismissInstallTip={handleDismissInstallTip}
            showModeToggle={activeEntry === null}
            isInstallable={isInstallable}
            isInstalled={isInstalled}
            onInstallApp={() => {
              void install();
            }}
            isOnline={isOnline}
          />

          {activeEntry ? (
            <ResultsView
              entry={activeEntry}
              breakingDownItemId={breakingDownItemId}
              breakdownError={breakdownError}
              onToggleQuickWin={() => handleToggleQuickWin()}
              onStartFocusSprint={() => setIsSprintOpen(true)}
              onToggleChecklistItem={handleToggleChecklistItem}
              onBreakDownItem={handleBreakDownItem}
              onToggleSubstep={handleToggleSubstep}
              onChangeReplyTone={handleChangeReplyTone}
              onOpenResetCard={() => setIsResetModalOpen(true)}
              onOpenReceipt={() => setIsReceiptModalOpen(true)}
            />
          ) : (
            <CaptureView
              mode={mode}
              text={inputText}
              onChangeText={(val) => {
                setInputText(val);
                if (errorMessage) setErrorMessage(null);
              }}
              attachedImage={attachedImage}
              onChangeImage={(img) => {
                setAttachedImage(img);
                if (errorMessage) setErrorMessage(null);
              }}
              onOrganize={handleOrganize}
              isOrganizing={isOrganizing}
              errorMessage={errorMessage}
            />
          )}
        </main>
      </div>

      <HistoryDrawer
        isOpen={isHistoryOpen}
        entries={history}
        activeEntryId={activeEntryId}
        onSelectEntry={(entry) => {
          setActiveEntryId(entry.id);
          setErrorMessage(null);
          setBreakdownError(null);
        }}
        onDeleteEntry={handleDeleteEntry}
        onClearAll={handleClearAllHistory}
        onClose={() => setIsHistoryOpen(false)}
      />

      {isResetModalOpen && activeEntry && (
        <ResetSummaryModal
          entry={activeEntry}
          onClose={() => setIsResetModalOpen(false)}
        />
      )}

      {isReceiptModalOpen && activeEntry && (
        <BrainReceiptModal
          entry={activeEntry}
          onClose={() => setIsReceiptModalOpen(false)}
        />
      )}

      {isSprintOpen && activeEntry && (
        <FocusSprintModal
          task={activeEntry.plan.quickWin.task}
          onComplete={handleCompleteFocusSprint}
          onClose={() => setIsSprintOpen(false)}
        />
      )}
    </div>
  );
}

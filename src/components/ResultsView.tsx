import { useState } from 'react';
import {
  CalendarPlus,
  Camera,
  Check,
  Copy,
  Loader2,
  MessageCircle,
  Moon,
  Share2,
  Sparkles,
} from 'lucide-react';
import type {
  BrainDumpEntry,
  Priority,
  ReminderItem,
  ReplyTone,
} from '../types/braindump';
import {
  buildWhatsAppUrl,
  computeResetStats,
  formatWhatsAppPlanText,
  generateIcsContent,
  getActiveReplyMessage,
  groupChecklistByCategory,
} from '../utils/braindumpHelpers';
import { CollapsibleCard } from './CollapsibleCard';

interface ResultsViewProps {
  entry: BrainDumpEntry;
  breakingDownItemId: string | null;
  breakdownError: { itemId: string; message: string } | null;
  onToggleQuickWin: () => void;
  onStartFocusSprint: () => void;
  onToggleChecklistItem: (itemId: string) => void;
  onBreakDownItem: (itemId: string) => void;
  onToggleSubstep: (itemId: string, substepId: string) => void;
  onChangeReplyTone: (replyId: string, tone: ReplyTone) => void;
  onOpenResetCard: () => void;
  onOpenReceipt: () => void;
}

const PRIORITY_STYLES: Record<Priority, { label: string; className: string }> = {
  high: {
    label: 'High priority',
    className: 'border-rose-400/30 bg-rose-500/10 text-rose-200',
  },
  medium: {
    label: 'Medium',
    className: 'border-violet-400/30 bg-violet-500/10 text-violet-200',
  },
  low: {
    label: 'Low',
    className: 'border-slate-700 bg-slate-800/70 text-slate-300',
  },
};

const TONE_OPTIONS: Array<{ id: ReplyTone; label: string }> = [
  { id: 'casual', label: 'Casual' },
  { id: 'polite', label: 'Polite' },
  { id: 'firm', label: 'Firm' },
];

export function ResultsView({
  entry,
  breakingDownItemId,
  breakdownError,
  onToggleQuickWin,
  onStartFocusSprint,
  onToggleChecklistItem,
  onBreakDownItem,
  onToggleSubstep,
  onChangeReplyTone,
  onOpenResetCard,
  onOpenReceipt,
}: ResultsViewProps) {
  const [copiedReplyId, setCopiedReplyId] = useState<string | null>(null);
  const [downloadedReminderId, setDownloadedReminderId] = useState<string | null>(
    null
  );
  const [collapsedSubsteps, setCollapsedSubsteps] = useState<Record<string, boolean>>({});

  const { plan } = entry;
  const stats = computeResetStats(entry);
  const groupedChecklist = groupChecklistByCategory(plan.checklist);
  const whatsAppPlanUrl = buildWhatsAppUrl(formatWhatsAppPlanText(entry));

  const progressPct =
    stats.actionCount > 0
      ? Math.round((stats.completedCount / stats.actionCount) * 100)
      : 0;

  const handleCopyReply = async (replyId: string, message: string) => {
    try {
      await navigator.clipboard.writeText(message);
      setCopiedReplyId(replyId);
      setTimeout(() => {
        setCopiedReplyId((prev) => (prev === replyId ? null : prev));
      }, 2000);
    } catch {
      // Clipboard fallback
    }
  };

  const handleDownloadIcs = (reminder: ReminderItem) => {
    const ics = generateIcsContent(reminder);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeSlug = reminder.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40);
    link.href = url;
    link.download = `${safeSlug || 'braindump-reminder'}.ics`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setDownloadedReminderId(reminder.id);
    setTimeout(() => {
      setDownloadedReminderId((prev) => (prev === reminder.id ? null : prev));
    }, 2200);
  };

  const handleBreakDownClick = (itemId: string, hasSubsteps: boolean) => {
    if (hasSubsteps) {
      setCollapsedSubsteps((prev) => ({ ...prev, [itemId]: !prev[itemId] }));
      return;
    }
    setCollapsedSubsteps((prev) => ({ ...prev, [itemId]: false }));
    onBreakDownItem(itemId);
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-16 pt-4 sm:px-6 sm:pt-6">
      {/* Top Action & Viral Share Bar */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#12192D]/95 p-4 shadow-lg shadow-black/20 sm:p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-medium text-emerald-300">
                Organized in{' '}
                <span className="font-mono tabular-nums">{stats.durationSeconds}s</span>
                <span aria-hidden="true"> · </span>
                <span className="font-mono tabular-nums">{stats.wordCount}</span> words cleared
              </p>
              {entry.imageName && (
                <span className="inline-flex items-center gap-1 rounded-md border border-violet-400/30 bg-violet-500/15 px-2 py-0.5 text-[11px] font-medium text-violet-200">
                  <Camera className="h-3 w-3" aria-hidden="true" />
                  <span className="max-w-[160px] truncate">{entry.imageName}</span>
                </span>
              )}
            </div>
            <h1 className="mt-1 font-display text-xl font-bold text-slate-50 sm:text-2xl">
              {entry.mode === 'night'
                ? 'Your Calm Night Unwind'
                : 'Your Calm Action Plan'}
            </h1>
            <p className="mt-1 text-sm text-slate-300">
              <span className="font-mono tabular-nums text-emerald-300">
                {stats.completedCount}
              </span>{' '}
              of{' '}
              <span className="font-mono tabular-nums">{stats.actionCount}</span>{' '}
              actions completed ({progressPct}%)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={whatsAppPlanUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-400 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 whitespace-nowrap sm:flex-none"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>Share Plan to WhatsApp</span>
            </a>

            <button
              type="button"
              onClick={onOpenResetCard}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-violet-400/35 bg-violet-500/15 px-4 py-2.5 text-sm font-medium text-violet-100 transition-colors hover:bg-violet-500/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400 whitespace-nowrap sm:flex-none"
            >
              <Share2 className="h-4 w-4 text-violet-300" aria-hidden="true" />
              <span>Share My Brain Reset</span>
            </button>
          </div>
        </div>
      </div>

      {/* Night Unwind Reassurance Banner (when mode === 'night') */}
      {entry.mode === 'night' && plan.nightUnwind && (
        <section
          aria-label="Night Unwind Reflection"
          className="mt-5 rounded-2xl border border-violet-400/30 bg-gradient-to-br from-[#171B36] via-[#12172C] to-[#1A1633] p-5 shadow-lg shadow-black/25"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-violet-200">
            <Moon className="h-4 w-4 text-violet-300" aria-hidden="true" />
            <span>🌙 Night Unwind · Safe to Rest</span>
          </div>
          <p className="mt-2.5 text-base leading-relaxed text-slate-100">
            {plan.nightUnwind.validation}
          </p>

          {plan.nightUnwind.canWaitUntilTomorrow.length > 0 && (
            <div className="mt-4 rounded-xl border border-violet-400/20 bg-[#0B1020]/60 p-3.5">
              <h2 className="text-xs font-semibold tracking-wide text-violet-300">
                What Can Wait Until Tomorrow
              </h2>
              <ul className="mt-2 space-y-1.5 text-sm text-slate-300">
                {plan.nightUnwind.canWaitUntilTomorrow.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span aria-hidden="true" className="text-violet-300">
                      ·
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="mt-4 text-sm italic leading-relaxed text-emerald-200/90">
            {plan.nightUnwind.closingNote}
          </p>
        </section>
      )}

      {/* 4 Collapsible Cards Grid */}
      <div className="mt-5 grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Left Primary Column: Quick Win + Smart Checklist */}
        <div className="flex flex-col gap-5 lg:col-span-7">
          {/* Card 1: Do This First */}
          <CollapsibleCard
            title="⚡ Do This First (2-Minute Quick Win)"
            subtitle={`Estimated ${plan.quickWin.estimatedMinutes} min · Immediate momentum`}
            accent="emerald"
            defaultOpen
          >
            <div className="space-y-4">
              <div>
                <p
                  className={`text-base font-medium leading-snug ${
                    plan.quickWin.completed
                      ? 'text-slate-400 line-through'
                      : 'text-slate-50'
                  }`}
                >
                  {plan.quickWin.task}
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                  {plan.quickWin.reason}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={onStartFocusSprint}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2 text-sm font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 whitespace-nowrap sm:flex-none"
                >
                  <span>▶ Start 5-Min Focus Sprint</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleQuickWin}
                  aria-pressed={plan.quickWin.completed}
                  className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 whitespace-nowrap sm:flex-none ${
                    plan.quickWin.completed
                      ? 'border border-emerald-400/40 bg-emerald-500/20 text-emerald-200'
                      : 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
                  }`}
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>{plan.quickWin.completed ? 'Done!' : 'Mark Done'}</span>
                </button>
              </div>
            </div>
          </CollapsibleCard>

          {/* Highlighted Honest Coach & Excuse Buster Card right above Checklist */}
          {plan.coachInsight && (
            <section
              data-testid="coach-insight-card"
              aria-label="Honest Coach & Excuse Buster"
              className="rounded-2xl border border-amber-400/30 bg-gradient-to-br from-[#1B1D33] via-[#13182B] to-[#1A162B] p-4 shadow-lg shadow-black/25 sm:p-5"
            >
              <h2 className="font-display text-base font-semibold text-slate-50">
                🧠 Honest Coach &amp; Excuse Buster
              </h2>

              <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-amber-400/20 bg-[#0B1020]/70 p-3.5">
                  <p className="text-[11px] font-semibold tracking-wide text-amber-300 uppercase">
                    What&apos;s Really Blocking You
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-200">
                    {plan.coachInsight.hiddenBlocker}
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-400/20 bg-[#0B1020]/70 p-3.5">
                  <p className="text-[11px] font-semibold tracking-wide text-emerald-300 uppercase">
                    Instant Reframe
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-100">
                    {plan.coachInsight.reframe}
                  </p>
                </div>
              </div>
            </section>
          )}

          {/* Card 2: Smart Action & Shopping Checklist */}
          <CollapsibleCard
            title="✅ Smart Action & Shopping Checklist"
            subtitle={`${plan.checklist.length} organized ${
              plan.checklist.length === 1 ? 'item' : 'items'
            } across ${groupedChecklist.length || 1} ${
              groupedChecklist.length === 1 ? 'group' : 'groups'
            }`}
            defaultOpen
          >
            {groupedChecklist.length === 0 ? (
              <p className="text-sm text-slate-400">
                Everything in this dump was captured in your quick win, replies, or reminders.
              </p>
            ) : (
              <div className="space-y-5">
                {groupedChecklist.map((group) => (
                  <div key={group.category}>
                    <h3 className="mb-2 text-xs font-semibold tracking-wide text-violet-300">
                      {group.category}
                    </h3>
                    <ul className="divide-y divide-slate-800/70 rounded-xl border border-slate-800/80 bg-[#0D1326]/70">
                      {group.items.map((item) => {
                        const priorityMeta = PRIORITY_STYLES[item.priority];
                        const isBreakingDown = breakingDownItemId === item.id;
                        const substeps = item.substeps ?? [];
                        const hasSubsteps = substeps.length > 0;
                        const showSubsteps = hasSubsteps && !collapsedSubsteps[item.id];
                        const itemError =
                          breakdownError && breakdownError.itemId === item.id
                            ? breakdownError.message
                            : null;

                        return (
                          <li key={item.id} className="px-3.5 py-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2.5">
                              <label className="flex min-h-[44px] min-w-[210px] flex-1 cursor-pointer items-center gap-3">
                                <input
                                  type="checkbox"
                                  checked={item.completed}
                                  onChange={() => onToggleChecklistItem(item.id)}
                                  className="h-5 w-5 shrink-0 cursor-pointer rounded-md border-slate-600 bg-slate-900 text-emerald-400 accent-emerald-400 focus:ring-2 focus:ring-emerald-400/40"
                                />
                                <span
                                  className={`text-sm leading-snug ${
                                    item.completed
                                      ? 'text-slate-500 line-through'
                                      : 'text-slate-100'
                                  }`}
                                >
                                  {item.text}
                                </span>
                              </label>

                              <div className="flex items-center gap-2 pl-8 sm:pl-0 shrink-0">
                                <span
                                  className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${priorityMeta.className}`}
                                >
                                  {priorityMeta.label}
                                </span>

                                <button
                                  type="button"
                                  disabled={isBreakingDown}
                                  aria-expanded={hasSubsteps ? showSubsteps : undefined}
                                  aria-label={`Break down "${item.text}" into micro-steps`}
                                  onClick={() => handleBreakDownClick(item.id, hasSubsteps)}
                                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900/90 px-2.5 py-1 text-[11px] font-medium text-violet-200 transition-colors hover:border-violet-400/45 hover:bg-violet-500/15 focus-visible:outline-2 focus-visible:outline-violet-400 disabled:opacity-60 whitespace-nowrap"
                                >
                                  {isBreakingDown ? (
                                    <>
                                      <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                                      <span>Breaking…</span>
                                    </>
                                  ) : (
                                    <span>
                                      {hasSubsteps
                                        ? showSubsteps
                                          ? '🪄 Hide Steps'
                                          : '🪄 Show Steps'
                                        : '🪄 Break Down'}
                                    </span>
                                  )}
                                </button>
                              </div>
                            </div>

                            {itemError && (
                              <p className="mt-1.5 pl-8 text-xs text-rose-300">
                                {itemError}
                              </p>
                            )}

                            {showSubsteps && (
                              <ul className="mt-2 space-y-1.5 pl-8">
                                {substeps.map((sub) => (
                                  <li key={sub.id}>
                                    <label className="flex min-h-[36px] cursor-pointer items-center gap-2.5 rounded-lg bg-[#090E1C]/80 px-3 py-1.5 text-xs transition-colors hover:bg-[#0E1529]">
                                      <input
                                        type="checkbox"
                                        checked={sub.completed}
                                        onChange={() => onToggleSubstep(item.id, sub.id)}
                                        className="h-4 w-4 shrink-0 cursor-pointer rounded border-slate-600 bg-slate-900 text-violet-400 accent-violet-400"
                                      />
                                      <span
                                        className={
                                          sub.completed
                                            ? 'text-slate-500 line-through'
                                            : 'text-slate-300'
                                        }
                                      >
                                        {sub.text}
                                      </span>
                                    </label>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </CollapsibleCard>
        </div>

        {/* Right Secondary Column: Drafted Replies + Reminders */}
        <div className="flex flex-col gap-5 lg:col-span-5">
          {/* Card 3: Ready-to-Send Messages with Tone-Switcher */}
          <CollapsibleCard
            title="💬 Ready-to-Send Messages"
            subtitle={
              plan.replies.length > 0
                ? `${plan.replies.length} drafted ${
                    plan.replies.length === 1 ? 'reply' : 'replies'
                  } · Switch tone in 1 tap`
                : 'No messages needed for this dump'
            }
            accent="lavender"
            defaultOpen
          >
            {plan.replies.length === 0 ? (
              <p className="text-sm text-slate-400">
                No texts, emails, or apologies were detected in this brain dump.
              </p>
            ) : (
              <div className="space-y-3.5">
                {plan.replies.map((reply) => {
                  const activeTone: ReplyTone = reply.selectedTone || 'polite';
                  const activeMessage = getActiveReplyMessage(reply);
                  const isCopied = copiedReplyId === reply.id;
                  const waReplyUrl = buildWhatsAppUrl(activeMessage);

                  return (
                    <article
                      key={reply.id}
                      className="rounded-xl border border-slate-800 bg-[#0D1326]/80 p-3.5"
                    >
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-100">
                          To: {reply.recipient}
                        </span>
                        {reply.context && (
                          <span className="text-slate-400">{reply.context}</span>
                        )}
                      </div>

                      {/* 3 Clickable Tone Pills */}
                      <div
                        role="group"
                        aria-label={`Tone for reply to ${reply.recipient}`}
                        className="mt-2.5 flex items-center gap-1.5"
                      >
                        {TONE_OPTIONS.map((toneOpt) => {
                          const isSelected = activeTone === toneOpt.id;
                          return (
                            <button
                              key={toneOpt.id}
                              type="button"
                              aria-pressed={isSelected}
                              onClick={() => onChangeReplyTone(reply.id, toneOpt.id)}
                              className={`min-h-[34px] flex-1 rounded-full px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-violet-400 ${
                                isSelected
                                  ? 'bg-violet-400/25 text-violet-100 ring-1 ring-violet-400/50'
                                  : 'bg-slate-900/90 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                              }`}
                            >
                              {toneOpt.label}
                            </button>
                          );
                        })}
                      </div>

                      <p className="mt-2.5 rounded-lg bg-[#090E1C] p-3 text-sm leading-relaxed text-slate-200">
                        {activeMessage}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopyReply(reply.id, activeMessage)}
                          aria-label={`Copy message to ${reply.recipient}`}
                          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-100 transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-emerald-400 whitespace-nowrap"
                        >
                          {isCopied ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                              <span className="text-emerald-300">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>

                        <a
                          href={waReplyUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Send message to ${reply.recipient} on WhatsApp`}
                          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-400/30 transition-colors hover:bg-emerald-500/25 focus-visible:outline-2 focus-visible:outline-emerald-400 whitespace-nowrap"
                        >
                          <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Send on WhatsApp</span>
                        </a>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </CollapsibleCard>

          {/* Card 4: Reminders & Deadlines */}
          <CollapsibleCard
            title="⏰ Reminders & Deadlines"
            subtitle={
              plan.reminders.length > 0
                ? `${plan.reminders.length} time-sensitive ${
                    plan.reminders.length === 1 ? 'item' : 'items'
                  }`
                : 'No fixed deadlines found'
            }
            defaultOpen
          >
            {plan.reminders.length === 0 ? (
              <p className="text-sm text-slate-400">
                No specific dates or deadlines were mentioned in this brain dump.
              </p>
            ) : (
              <div className="space-y-3">
                {plan.reminders.map((reminder) => {
                  const isDownloaded = downloadedReminderId === reminder.id;
                  return (
                    <article
                      key={reminder.id}
                      className="rounded-xl border border-slate-800 bg-[#0D1326]/80 p-3.5"
                    >
                      <h3 className="text-sm font-semibold text-slate-100">
                        {reminder.title}
                      </h3>
                      <p className="mt-1 font-mono text-xs tabular-nums text-violet-300">
                        {reminder.suggestedTime}
                      </p>
                      {reminder.notes && (
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                          {reminder.notes}
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDownloadIcs(reminder)}
                        aria-label={`Add ${reminder.title} to calendar (.ics download)`}
                        className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-100 transition-colors hover:border-violet-400/40 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-violet-400"
                      >
                        {isDownloaded ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                            <span className="text-emerald-300">Downloaded .ics</span>
                          </>
                        ) : (
                          <>
                            <CalendarPlus className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
                            <span>Add to Calendar (.ics)</span>
                          </>
                        )}
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </CollapsibleCard>
        </div>
      </div>

      {/* Bottom Share Brain Receipt Callout */}
      <div className="mt-6 flex flex-col items-start justify-between gap-4 rounded-2xl border border-emerald-400/25 bg-gradient-to-r from-[#121C33] via-[#10182B] to-[#161933] p-4 shadow-lg sm:flex-row sm:items-center sm:p-5">
        <div>
          <p className="font-display text-base font-semibold text-slate-50">
            Ready to celebrate your reset?
          </p>
          <p className="mt-0.5 text-xs text-slate-300">
            Generate a screenshot-ready Mental Clarity Receipt or copy a quick summary for WhatsApp.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenReceipt}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-400 px-5 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/15 transition-colors hover:bg-emerald-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 whitespace-nowrap sm:w-auto"
        >
          <span>🧾 Share Brain Receipt</span>
        </button>
      </div>

      {/* Original Raw Dump Disclosure */}
      <details className="mt-4 rounded-2xl border border-slate-800/80 bg-[#10172A]/80 px-5 py-3.5">
        <summary className="flex min-h-[40px] cursor-pointer list-none items-center justify-between text-xs font-medium text-slate-400 hover:text-slate-200">
          <span className="inline-flex items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <span>
              View original brain dump ({stats.wordCount} words
              {entry.imageName ? ` + ${entry.imageName}` : ''})
            </span>
          </span>
          <span className="text-slate-500">Toggle</span>
        </summary>
        <p className="mt-3 border-t border-slate-800/70 pt-3 text-sm leading-relaxed text-slate-300">
          {entry.rawText ||
            (entry.imageName
              ? `Extracted directly from attached image: ${entry.imageName}`
              : '')}
        </p>
      </details>
    </div>
  );
}

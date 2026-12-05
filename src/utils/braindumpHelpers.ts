import type {
  BrainDumpEntry,
  BrainDumpPlan,
  ChecklistItem,
  ChecklistSubstep,
  CoachInsight,
  DraftReply,
  DumpMode,
  NightUnwindData,
  Priority,
  ReminderItem,
  ReplyTone,
  StreakState,
} from '../types/braindump';

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatIcsUtc(date: Date): string {
  return (
    date.getUTCFullYear().toString() +
    pad2(date.getUTCMonth() + 1) +
    pad2(date.getUTCDate()) +
    'T' +
    pad2(date.getUTCHours()) +
    pad2(date.getUTCMinutes()) +
    pad2(date.getUTCSeconds()) +
    'Z'
  );
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

export function generateIcsContent(
  reminder: ReminderItem,
  fallbackNow: Date = new Date()
): string {
  let start = new Date(reminder.isoDateTime);
  if (Number.isNaN(start.getTime())) {
    start = new Date(fallbackNow.getTime() + 24 * 60 * 60 * 1000);
    start.setHours(9, 0, 0, 0);
  }
  const end = new Date(start.getTime() + 30 * 60 * 1000);
  const stamp = formatIcsUtc(fallbackNow);
  const uid = `${reminder.id || 'reminder'}-${start.getTime()}@braindump.app`;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//BrainDump//Life Organizer//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${formatIcsUtc(start)}`,
    `DTEND:${formatIcsUtc(end)}`,
    `SUMMARY:${escapeIcsText(reminder.title)}`,
    `DESCRIPTION:${escapeIcsText(
      reminder.notes
        ? `${reminder.notes} (Suggested: ${reminder.suggestedTime})`
        : `Suggested time: ${reminder.suggestedTime}`
    )}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return lines.join('\r\n');
}

export function groupChecklistByCategory(
  items: ChecklistItem[]
): Array<{ category: string; items: ChecklistItem[] }> {
  const map = new Map<string, ChecklistItem[]>();
  for (const item of items) {
    const category = item.category.trim() || 'General';
    const existing = map.get(category);
    if (existing) {
      existing.push(item);
    } else {
      map.set(category, [item]);
    }
  }
  return Array.from(map.entries()).map(([category, groupItems]) => ({
    category,
    items: groupItems,
  }));
}

export function getActiveReplyMessage(reply: DraftReply): string {
  const tone: ReplyTone = reply.selectedTone || 'polite';
  if (reply.tones && typeof reply.tones[tone] === 'string' && reply.tones[tone].trim()) {
    return reply.tones[tone].trim();
  }
  return reply.message;
}

export function buildWhatsAppUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function formatWhatsAppPlanText(entry: BrainDumpEntry): string {
  const { plan } = entry;
  const sections: string[] = [];

  sections.push(
    entry.mode === 'night'
      ? '🌙 *My BrainDump Night Unwind*'
      : '🧠 *My BrainDump Action Plan*'
  );

  if (plan.quickWin.task) {
    const mark = plan.quickWin.completed ? '✅' : '⚡';
    sections.push(
      `\n*Do This First (${plan.quickWin.estimatedMinutes} min)*\n${mark} ${plan.quickWin.task}`
    );
  }

  if (plan.checklist.length > 0) {
    const groups = groupChecklistByCategory(plan.checklist);
    const checklistLines: string[] = ['\n*Action Checklist*'];
    for (const group of groups) {
      checklistLines.push(`\n_${group.category}_`);
      for (const item of group.items) {
        const box = item.completed ? '☑' : '☐';
        checklistLines.push(`${box} ${item.text}`);
      }
    }
    sections.push(checklistLines.join('\n'));
  }

  if (plan.nightUnwind && plan.nightUnwind.canWaitUntilTomorrow.length > 0) {
    const tomorrowLines = ['\n*Can Wait Until Tomorrow*'];
    for (const item of plan.nightUnwind.canWaitUntilTomorrow) {
      tomorrowLines.push(`🛌 ${item}`);
    }
    sections.push(tomorrowLines.join('\n'));
  }

  if (plan.reminders.length > 0) {
    const reminderLines = ['\n*Reminders & Deadlines*'];
    for (const rem of plan.reminders) {
      reminderLines.push(`⏰ ${rem.title} — ${rem.suggestedTime}`);
    }
    sections.push(reminderLines.join('\n'));
  }

  return `${sections.join('\n')}\n\n— Organized in 5s with BrainDump ✨`;
}

export function formatReceiptWhatsAppText(entry: BrainDumpEntry): string {
  const dateLabel = new Date(entry.createdAt).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const stats = computeResetStats(entry);
  const lines = [
    '🧾 *MENTAL CLARITY RECEIPT*',
    `Date: ${dateLabel}`,
    'Overthinking Saved: ~25 mins',
    'Stress Drop: 85% → 15%',
    `Clear Actions: ${stats.actionCount}${
      stats.replyCount > 0 ? ` · Drafted Replies: ${stats.replyCount}` : ''
    }`,
    '',
    `⚡ *#1 Quick Win:* ${entry.plan.quickWin.task}`,
  ];

  if (entry.plan.coachInsight?.reframe) {
    lines.push(`🧠 *Coach Reframe:* ${entry.plan.coachInsight.reframe}`);
  }

  lines.push('', '✨ Cleared in 5s with BrainDump');
  return lines.join('\n');
}

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

export interface NormalizedImageInput {
  mimeType: string;
  data: string;
}

export function normalizeImagePayload(raw: unknown): NormalizedImageInput | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const mimeType =
    typeof obj.mimeType === 'string' ? obj.mimeType.trim().toLowerCase() : '';
  let data = typeof obj.data === 'string' ? obj.data.trim() : '';

  if (!ALLOWED_IMAGE_MIME_TYPES.has(mimeType) || !data) {
    return null;
  }

  const prefixMatch = data.match(/^data:image\/[a-z0-9.+-]+;base64,(.+)$/i);
  if (prefixMatch) {
    data = prefixMatch[1].trim();
  }

  // Reject oversized (> ~7MB base64) or invalid characters
  if (data.length === 0 || data.length > 9_500_000 || !/^[A-Za-z0-9+/=]+$/.test(data)) {
    return null;
  }

  return { mimeType, data };
}

export interface ResetStats {
  wordCount: number;
  actionCount: number;
  completedCount: number;
  replyCount: number;
  reminderCount: number;
  durationSeconds: number;
  headline: string;
}

export function computeResetStats(entry: BrainDumpEntry): ResetStats {
  const hasQuickWin = Boolean(entry.plan.quickWin.task.trim());
  const actionCount = entry.plan.checklist.length + (hasQuickWin ? 1 : 0);
  const completedCount =
    entry.plan.checklist.filter((item) => item.completed).length +
    (hasQuickWin && entry.plan.quickWin.completed ? 1 : 0);
  const replyCount = entry.plan.replies.length;
  const reminderCount = entry.plan.reminders.length;
  const durationSeconds = Math.max(1, Math.round(entry.durationSeconds || 3));

  const actionLabel = actionCount === 1 ? 'clear action' : 'clear actions';
  const replyPart =
    replyCount > 0
      ? ` & ${replyCount} drafted ${replyCount === 1 ? 'reply' : 'replies'}`
      : '';
  const wordLabel = entry.wordCount === 1 ? 'messy word' : 'messy words';

  const headline = `Turned ${entry.wordCount} ${wordLabel} into ${actionCount} ${actionLabel}${replyPart} in ${durationSeconds}s`;

  return {
    wordCount: entry.wordCount,
    actionCount,
    completedCount,
    replyCount,
    reminderCount,
    durationSeconds,
    headline,
  };
}

export interface MindClarityState {
  percentage: number;
  label: string;
  isCrystalClear: boolean;
}

export function computeMindClarity(entry: BrainDumpEntry): MindClarityState {
  const stats = computeResetStats(entry);
  if (stats.actionCount === 0) {
    return {
      percentage: 100,
      label: '🧘 Crystal Clear',
      isCrystalClear: true,
    };
  }

  const ratio = stats.completedCount / stats.actionCount;
  const percentage = Math.min(100, Math.max(20, 20 + Math.round(ratio * 80)));
  const isCrystalClear = stats.completedCount >= stats.actionCount || percentage >= 100;

  let label = 'Clearing the fog';
  if (isCrystalClear) {
    label = '🧘 Crystal Clear';
  } else if (percentage >= 70) {
    label = 'Almost clear';
  } else if (percentage >= 45) {
    label = 'Gaining momentum';
  }

  return {
    percentage,
    label,
    isCrystalClear,
  };
}

export function getLocalDateKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function getPreviousDateKey(date: Date = new Date()): string {
  const prev = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1);
  return getLocalDateKey(prev);
}

export function getVisibleStreak(
  state: StreakState | null,
  today: Date = new Date()
): number {
  if (!state || !state.lastActiveDate || state.count <= 0) return 0;
  const todayKey = getLocalDateKey(today);
  const yesterdayKey = getPreviousDateKey(today);
  if (state.lastActiveDate === todayKey || state.lastActiveDate === yesterdayKey) {
    return state.count;
  }
  return 0;
}

export function advanceStreakOnDump(
  state: StreakState | null,
  today: Date = new Date()
): StreakState {
  const todayKey = getLocalDateKey(today);
  const yesterdayKey = getPreviousDateKey(today);

  if (!state || !state.lastActiveDate || state.count <= 0) {
    return { count: 1, lastActiveDate: todayKey };
  }

  if (state.lastActiveDate === todayKey) {
    return state;
  }

  if (state.lastActiveDate === yesterdayKey) {
    return { count: state.count + 1, lastActiveDate: todayKey };
  }

  return { count: 1, lastActiveDate: todayKey };
}

function normalizePriority(value: unknown): Priority {
  if (typeof value === 'string') {
    const lower = value.toLowerCase().trim();
    if (lower === 'high' || lower === 'medium' || lower === 'low') {
      return lower;
    }
  }
  return 'medium';
}

export function normalizeSubsteps(
  raw: unknown,
  prefix: string = 'step'
): ChecklistSubstep[] {
  const list = Array.isArray(raw) ? raw : [];
  return list
    .map((item, idx) => {
      if (typeof item === 'string') {
        const text = item.trim();
        return text ? { id: `${prefix}-${idx + 1}`, text, completed: false } : null;
      }
      if (item && typeof item === 'object') {
        const obj = item as Record<string, unknown>;
        const text = typeof obj.text === 'string' ? obj.text.trim() : '';
        if (!text) return null;
        return {
          id:
            typeof obj.id === 'string' && obj.id.trim()
              ? obj.id.trim()
              : `${prefix}-${idx + 1}`,
          text,
          completed: Boolean(obj.completed),
        };
      }
      return null;
    })
    .filter((s): s is ChecklistSubstep => s !== null)
    .slice(0, 3);
}

export function normalizeGeminiPlan(
  raw: unknown,
  mode: DumpMode = 'morning'
): BrainDumpPlan {
  const data = (raw && typeof raw === 'object' ? raw : {}) as Record<
    string,
    unknown
  >;

  const rawQuickWin = (
    data.quickWin && typeof data.quickWin === 'object' ? data.quickWin : {}
  ) as Record<string, unknown>;

  const rawMinutes = Number(rawQuickWin.estimatedMinutes);
  const estimatedMinutes = Number.isFinite(rawMinutes)
    ? Math.min(10, Math.max(1, Math.round(rawMinutes)))
    : 2;

  const quickWin = {
    task:
      typeof rawQuickWin.task === 'string' && rawQuickWin.task.trim()
        ? rawQuickWin.task.trim()
        : mode === 'night'
        ? 'Write down one worry to leave on paper before resting.'
        : 'Take one deep breath and pick your top priority below.',
    reason:
      typeof rawQuickWin.reason === 'string' && rawQuickWin.reason.trim()
        ? rawQuickWin.reason.trim()
        : 'Starting with one small, concrete step builds instant momentum.',
    estimatedMinutes,
    completed: false,
  };

  const rawCoach = (
    data.coachInsight && typeof data.coachInsight === 'object'
      ? data.coachInsight
      : {}
  ) as Record<string, unknown>;

  const coachInsight: CoachInsight = {
    hiddenBlocker:
      typeof rawCoach.hiddenBlocker === 'string' && rawCoach.hiddenBlocker.trim()
        ? rawCoach.hiddenBlocker.trim()
        : 'Everything feels heavy right now because several unrelated tasks are competing for attention at once.',
    reframe:
      typeof rawCoach.reframe === 'string' && rawCoach.reframe.trim()
        ? rawCoach.reframe.trim()
        : 'You do not have to finish everything in one sitting—just clear the 2-minute win above first.',
  };

  const rawChecklist = Array.isArray(data.checklist) ? data.checklist : [];
  const checklist: ChecklistItem[] = rawChecklist
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => {
      const id =
        typeof item.id === 'string' && item.id.trim()
          ? item.id.trim()
          : `task-${idx + 1}`;
      const substeps = Array.isArray(item.substeps)
        ? normalizeSubsteps(item.substeps, `${id}-sub`)
        : undefined;
      return {
        id,
        text: typeof item.text === 'string' ? item.text.trim() : '',
        category:
          typeof item.category === 'string' && item.category.trim()
            ? item.category.trim()
            : 'General',
        priority: normalizePriority(item.priority),
        completed: false,
        ...(substeps && substeps.length > 0 ? { substeps } : {}),
      };
    })
    .filter((item) => item.text.length > 0);

  const rawReplies = Array.isArray(data.replies) ? data.replies : [];
  const replies: DraftReply[] = rawReplies
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => {
      const fallbackMessage =
        typeof item.message === 'string' ? item.message.trim() : '';
      const rawTones =
        item.tones && typeof item.tones === 'object'
          ? (item.tones as Record<string, unknown>)
          : item;

      const polite =
        typeof rawTones.polite === 'string' && rawTones.polite.trim()
          ? rawTones.polite.trim()
          : fallbackMessage;
      const casual =
        typeof rawTones.casual === 'string' && rawTones.casual.trim()
          ? rawTones.casual.trim()
          : polite;
      const firm =
        typeof rawTones.firm === 'string' && rawTones.firm.trim()
          ? rawTones.firm.trim()
          : polite;

      const selectedTone: ReplyTone =
        item.selectedTone === 'casual' ||
        item.selectedTone === 'polite' ||
        item.selectedTone === 'firm'
          ? item.selectedTone
          : 'polite';

      const activeMsg =
        selectedTone === 'casual'
          ? casual
          : selectedTone === 'firm'
          ? firm
          : polite;

      return {
        id:
          typeof item.id === 'string' && item.id.trim()
            ? item.id.trim()
            : `reply-${idx + 1}`,
        recipient:
          typeof item.recipient === 'string' && item.recipient.trim()
            ? item.recipient.trim()
            : 'Recipient',
        context: typeof item.context === 'string' ? item.context.trim() : '',
        message: activeMsg,
        tones: {
          casual,
          polite,
          firm,
        },
        selectedTone,
      };
    })
    .filter((item) => item.message.length > 0);

  const rawReminders = Array.isArray(data.reminders) ? data.reminders : [];
  const reminders: ReminderItem[] = rawReminders
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => ({
      id:
        typeof item.id === 'string' && item.id.trim()
          ? item.id.trim()
          : `rem-${idx + 1}`,
      title: typeof item.title === 'string' ? item.title.trim() : '',
      suggestedTime:
        typeof item.suggestedTime === 'string' && item.suggestedTime.trim()
          ? item.suggestedTime.trim()
          : 'Tomorrow at 9:00 AM',
      isoDateTime:
        typeof item.isoDateTime === 'string' ? item.isoDateTime.trim() : '',
      notes: typeof item.notes === 'string' ? item.notes.trim() : '',
    }))
    .filter((item) => item.title.length > 0);

  let nightUnwind: NightUnwindData | undefined;
  const rawNight =
    data.nightUnwind && typeof data.nightUnwind === 'object'
      ? (data.nightUnwind as Record<string, unknown>)
      : null;

  if (mode === 'night' || rawNight) {
    const validation =
      rawNight && typeof rawNight.validation === 'string' && rawNight.validation.trim()
        ? rawNight.validation.trim()
        : 'It makes total sense that your mind is still spinning after everything on your plate today.';
    const canWaitUntilTomorrow =
      rawNight && Array.isArray(rawNight.canWaitUntilTomorrow)
        ? rawNight.canWaitUntilTomorrow
            .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
            .map((v) => v.trim())
        : [];
    const closingNote =
      rawNight && typeof rawNight.closingNote === 'string' && rawNight.closingNote.trim()
        ? rawNight.closingNote.trim()
        : 'Everything is safely captured here. You can let go for tonight and pick this up with fresh energy tomorrow.';

    nightUnwind = {
      validation,
      canWaitUntilTomorrow,
      closingNote,
    };
  }

  return {
    quickWin,
    coachInsight,
    checklist,
    replies,
    reminders,
    ...(nightUnwind ? { nightUnwind } : {}),
  };
}

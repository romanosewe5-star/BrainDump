export type Priority = 'high' | 'medium' | 'low';

export type DumpMode = 'morning' | 'night';

export type ReplyTone = 'casual' | 'polite' | 'firm';

export interface QuickWin {
  task: string;
  reason: string;
  estimatedMinutes: number;
  completed: boolean;
}

export interface ChecklistSubstep {
  id: string;
  text: string;
  completed: boolean;
}

export interface ChecklistItem {
  id: string;
  text: string;
  category: string;
  priority: Priority;
  completed: boolean;
  substeps?: ChecklistSubstep[];
}

export interface ReplyTones {
  casual: string;
  polite: string;
  firm: string;
}

export interface DraftReply {
  id: string;
  recipient: string;
  context: string;
  message: string;
  tones: ReplyTones;
  selectedTone: ReplyTone;
}

export interface ReminderItem {
  id: string;
  title: string;
  suggestedTime: string;
  isoDateTime: string;
  notes: string;
}

export interface NightUnwindData {
  validation: string;
  canWaitUntilTomorrow: string[];
  closingNote: string;
}

export interface CoachInsight {
  hiddenBlocker: string;
  reframe: string;
}

export interface BrainDumpPlan {
  quickWin: QuickWin;
  coachInsight: CoachInsight;
  checklist: ChecklistItem[];
  replies: DraftReply[];
  reminders: ReminderItem[];
  nightUnwind?: NightUnwindData;
}

export interface AttachedImage {
  name: string;
  mimeType: string;
  base64Data: string;
  previewUrl: string;
}

export interface BrainDumpEntry {
  id: string;
  createdAt: string;
  mode: DumpMode;
  rawText: string;
  imageName?: string;
  wordCount: number;
  durationSeconds: number;
  plan: BrainDumpPlan;
}

export interface StreakState {
  count: number;
  lastActiveDate: string; // YYYY-MM-DD local date
}

export interface SampleDump {
  id: string;
  label: string;
  subtitle: string;
  text: string;
}

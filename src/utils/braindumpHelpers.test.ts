import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceStreakOnDump,
  buildWhatsAppUrl,
  computeMindClarity,
  computeResetStats,
  countWords,
  formatReceiptWhatsAppText,
  formatWhatsAppPlanText,
  generateIcsContent,
  getActiveReplyMessage,
  getVisibleStreak,
  groupChecklistByCategory,
  normalizeGeminiPlan,
  normalizeImagePayload,
  normalizeSubsteps,
} from './braindumpHelpers';
import type { BrainDumpEntry, DraftReply } from '../types/braindump';

function makeSampleEntry(overrides?: Partial<BrainDumpEntry>): BrainDumpEntry {
  return {
    id: 'entry-1',
    createdAt: '2026-12-05T09:00:00.000Z',
    mode: 'morning',
    rawText: 'Need to buy milk and finish slides before 4pm',
    wordCount: 9,
    durationSeconds: 3,
    plan: {
      quickWin: {
        task: 'Open slide deck and title slide 1',
        reason: 'Gets you past blank-page inertia',
        estimatedMinutes: 2,
        completed: false,
      },
      coachInsight: {
        hiddenBlocker: 'You are waiting to feel 100% ready before opening the file.',
        reframe: 'An ugly first slide beats staring at a blank screen—just title slide 1.',
      },
      checklist: [
        { id: '1', text: 'Buy milk', category: 'Errands', priority: 'medium', completed: false },
        { id: '2', text: 'Send deck', category: 'Work', priority: 'high', completed: false },
      ],
      replies: [
        {
          id: 'r1',
          recipient: 'Boss',
          context: 'Deck update',
          message: 'Sending slides by 4pm.',
          tones: {
            casual: 'Hey! Sending the slides over by 4pm.',
            polite: 'Hi, I will have the slides sent over to you by 4:00 PM.',
            firm: 'The finalized deck will be delivered by 4:00 PM today.',
          },
          selectedTone: 'polite',
        },
      ],
      reminders: [
        {
          id: 'rem-1',
          title: 'Send slides',
          suggestedTime: 'Today 4:00 PM',
          isoDateTime: '2026-12-05T16:00:00.000Z',
          notes: '',
        },
      ],
    },
    ...overrides,
  };
}

test('countWords handles empty, spaces, and newlines accurately', () => {
  assert.equal(countWords(''), 0);
  assert.equal(countWords('   \n\t  '), 0);
  assert.equal(countWords('Buy milk, text mom, finish essay'), 6);
  assert.equal(countWords('  one   two\nthree  '), 3);
});

test('generateIcsContent creates valid VCALENDAR with escaped characters and 30m duration', () => {
  const now = new Date('2026-12-05T10:00:00.000Z');
  const ics = generateIcsContent(
    {
      id: 'rem-1',
      title: 'Submit lab report, Physics 101',
      suggestedTime: 'Tomorrow at 5:00 PM',
      isoDateTime: '2026-12-06T17:00:00.000Z',
      notes: 'Upload PDF; check appendix',
    },
    now
  );

  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /DTSTART:20261206T170000Z/);
  assert.match(ics, /DTEND:20261206T173000Z/);
  assert.match(ics, /SUMMARY:Submit lab report\\, Physics 101/);
  assert.match(ics, /DESCRIPTION:Upload PDF\\; check appendix/);
  assert.match(ics, /END:VCALENDAR$/);
});

test('groupChecklistByCategory preserves category insertion order', () => {
  const grouped = groupChecklistByCategory([
    { id: '1', text: 'Buy oats', category: 'Errands', priority: 'low', completed: false },
    { id: '2', text: 'Email Prof', category: 'Study', priority: 'high', completed: true },
    { id: '3', text: 'Pick up meds', category: 'Errands', priority: 'high', completed: false },
  ]);

  assert.equal(grouped.length, 2);
  assert.equal(grouped[0].category, 'Errands');
  assert.equal(grouped[0].items.length, 2);
  assert.equal(grouped[1].category, 'Study');
  assert.equal(grouped[1].items.length, 1);
});

test('formatWhatsAppPlanText includes footer and Night Unwind section when present', () => {
  const entry = makeSampleEntry({
    mode: 'night',
    plan: {
      ...makeSampleEntry().plan,
      quickWin: {
        ...makeSampleEntry().plan.quickWin,
        completed: true,
      },
      nightUnwind: {
        validation: 'Long day.',
        canWaitUntilTomorrow: ['Reply to newsletter'],
        closingNote: 'Sleep well.',
      },
    },
  });

  const text = formatWhatsAppPlanText(entry);
  assert.ok(text.endsWith('\n\n— Organized in 5s with BrainDump ✨'));
  assert.match(text, /Night Unwind/);
  assert.match(text, /Can Wait Until Tomorrow/);
  assert.match(text, /Reply to newsletter/);

  const url = buildWhatsAppUrl(text);
  assert.ok(url.startsWith('https://wa.me/?text='));
});

test('computeMindClarity starts at 20% and reaches 100% Crystal Clear on full completion', () => {
  const entry = makeSampleEntry();
  const initial = computeMindClarity(entry);
  assert.equal(initial.percentage, 20);
  assert.equal(initial.isCrystalClear, false);

  entry.plan.quickWin.completed = true;
  const partial = computeMindClarity(entry);
  assert.ok(partial.percentage > 20 && partial.percentage < 100);

  entry.plan.checklist[0].completed = true;
  entry.plan.checklist[1].completed = true;
  const complete = computeMindClarity(entry);
  assert.equal(complete.percentage, 100);
  assert.equal(complete.label, '🧘 Crystal Clear');
  assert.equal(complete.isCrystalClear, true);
});

test('streak helpers track consecutive days, same-day idempotence, and reset after gaps', () => {
  const day1 = new Date(2026, 11, 5, 10, 0, 0);
  const day2 = new Date(2026, 11, 6, 9, 0, 0);
  const day4 = new Date(2026, 11, 8, 9, 0, 0);

  const s1 = advanceStreakOnDump(null, day1);
  assert.deepEqual(s1, { count: 1, lastActiveDate: '2026-12-05' });
  assert.equal(getVisibleStreak(s1, day1), 1);

  const s1Again = advanceStreakOnDump(s1, day1);
  assert.deepEqual(s1Again, { count: 1, lastActiveDate: '2026-12-05' });

  const s2 = advanceStreakOnDump(s1, day2);
  assert.deepEqual(s2, { count: 2, lastActiveDate: '2026-12-06' });
  assert.equal(getVisibleStreak(s2, day2), 2);

  // Gap of 2 days: visible streak drops to 0 until next dump, which restarts at 1
  assert.equal(getVisibleStreak(s2, day4), 0);
  const sReset = advanceStreakOnDump(s2, day4);
  assert.deepEqual(sReset, { count: 1, lastActiveDate: '2026-12-08' });
});

test('getActiveReplyMessage switches cleanly across casual, polite, and firm tones', () => {
  const reply: DraftReply = makeSampleEntry().plan.replies[0];
  assert.equal(getActiveReplyMessage({ ...reply, selectedTone: 'casual' }), 'Hey! Sending the slides over by 4pm.');
  assert.equal(getActiveReplyMessage({ ...reply, selectedTone: 'polite' }), 'Hi, I will have the slides sent over to you by 4:00 PM.');
  assert.equal(getActiveReplyMessage({ ...reply, selectedTone: 'firm' }), 'The finalized deck will be delivered by 4:00 PM today.');
});

test('normalizeGeminiPlan parses 3 tone variations and nightUnwind cleanly', () => {
  const plan = normalizeGeminiPlan(
    {
      quickWin: { task: 'Drink water', estimatedMinutes: 2 },
      checklist: [{ text: 'Prep notes', category: 'Study', priority: 'high' }],
      replies: [
        {
          recipient: 'Dr. Lee',
          context: 'Seminar slides',
          casual: 'Hey Dr. Lee, any chance you could share the slides?',
          polite: 'Dear Dr. Lee, apologies for missing seminar. Could you share the slides?',
          firm: 'Hello Dr. Lee, I missed Tuesday seminar and would appreciate access to the slides.',
        },
      ],
      reminders: [],
      nightUnwind: {
        validation: 'You worked hard today.',
        canWaitUntilTomorrow: ['Sort inbox'],
        closingNote: 'Rest easy tonight.',
      },
    },
    'night'
  );

  assert.equal(plan.replies[0].tones.casual, 'Hey Dr. Lee, any chance you could share the slides?');
  assert.equal(plan.replies[0].tones.polite, 'Dear Dr. Lee, apologies for missing seminar. Could you share the slides?');
  assert.equal(plan.replies[0].tones.firm, 'Hello Dr. Lee, I missed Tuesday seminar and would appreciate access to the slides.');
  assert.equal(plan.nightUnwind?.closingNote, 'Rest easy tonight.');
  assert.deepEqual(plan.nightUnwind?.canWaitUntilTomorrow, ['Sort inbox']);
});

test('normalizeSubsteps limits to 3 clean micro-steps', () => {
  const steps = normalizeSubsteps(
    ['Open notebook', 'Write 1 header', 'List 2 bullets', 'Extra step'],
    'task-1-sub'
  );
  assert.equal(steps.length, 3);
  assert.equal(steps[0].id, 'task-1-sub-1');
  assert.equal(steps[0].completed, false);
});

test('computeResetStats produces clear human summary headline', () => {
  const entry = makeSampleEntry({ wordCount: 48, durationSeconds: 3 });
  const stats = computeResetStats(entry);
  assert.equal(stats.actionCount, 3);
  assert.equal(stats.replyCount, 1);
  assert.equal(
    stats.headline,
    'Turned 48 messy words into 3 clear actions & 1 drafted reply in 3s'
  );
});

test('normalizeGeminiPlan preserves coachInsight hiddenBlocker and reframe', () => {
  const plan = normalizeGeminiPlan({
    quickWin: { task: 'Draft 2 bullet points', estimatedMinutes: 2 },
    coachInsight: {
      hiddenBlocker: 'Perfectionism around the intro email is keeping everything stalled.',
      reframe: 'Send a rough 2-line update now—clarity comes after starting.',
    },
    checklist: [],
    replies: [],
    reminders: [],
  });

  assert.equal(
    plan.coachInsight.hiddenBlocker,
    'Perfectionism around the intro email is keeping everything stalled.'
  );
  assert.equal(
    plan.coachInsight.reframe,
    'Send a rough 2-line update now—clarity comes after starting.'
  );
});

test('formatReceiptWhatsAppText includes key receipt metrics and badge', () => {
  const text = formatReceiptWhatsAppText(makeSampleEntry());
  assert.match(text, /MENTAL CLARITY RECEIPT/);
  assert.match(text, /Overthinking Saved: ~25 mins/);
  assert.match(text, /Stress Drop: 85% → 15%/);
  assert.match(text, /Open slide deck and title slide 1/);
  assert.match(text, /Cleared in 5s with BrainDump/);
});

test('normalizeImagePayload validates MIME types and strips base64 data URL prefix', () => {
  const valid = normalizeImagePayload({
    mimeType: 'image/png',
    data: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  });
  assert.ok(valid);
  assert.equal(valid.mimeType, 'image/png');
  assert.ok(!valid.data.startsWith('data:'));

  assert.equal(normalizeImagePayload({ mimeType: 'application/pdf', data: 'abcd' }), null);
  assert.equal(normalizeImagePayload({ mimeType: 'image/png', data: 'not valid base64!!' }), null);
});

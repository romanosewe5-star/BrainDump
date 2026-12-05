import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  normalizeGeminiPlan,
  normalizeImagePayload,
  normalizeSubsteps,
} from './src/utils/braindumpHelpers';
import type { DumpMode } from './src/types/braindump';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const PLAN_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    quickWin: {
      type: Type.OBJECT,
      description:
        'The single easiest, lowest-stress task (1-5 minutes) to build immediate momentum.',
      properties: {
        task: { type: Type.STRING, description: 'Clear actionable quick win task.' },
        reason: {
          type: Type.STRING,
          description: 'Brief encouraging reason why doing this first reduces overwhelm.',
        },
        estimatedMinutes: {
          type: Type.INTEGER,
          description: 'Estimated minutes (typically 1 to 5).',
        },
      },
      required: ['task', 'reason', 'estimatedMinutes'],
    },
    coachInsight: {
      type: Type.OBJECT,
      description:
        'Honest Coach & Excuse Buster: identifies the real root cause of stress/procrastination and offers a practical reframe.',
      properties: {
        hiddenBlocker: {
          type: Type.STRING,
          description:
            '1 short, candid sentence identifying what is actually causing the user stress, overwhelm, or procrastination.',
        },
        reframe: {
          type: Type.STRING,
          description:
            '1 encouraging, practical sentence to bust the excuse and help them start immediately.',
        },
      },
      required: ['hiddenBlocker', 'reframe'],
    },
    checklist: {
      type: Type.ARRAY,
      description: 'Remaining actionable tasks and shopping items grouped by logical category.',
      items: {
        type: Type.OBJECT,
        properties: {
          text: { type: Type.STRING, description: 'Concise action or shopping item.' },
          category: {
            type: Type.STRING,
            description: 'Logical group such as Study, Work, Errands, Shopping, Home, or Personal.',
          },
          priority: {
            type: Type.STRING,
            description: 'One of: high, medium, low.',
          },
        },
        required: ['text', 'category', 'priority'],
      },
    },
    replies: {
      type: Type.ARRAY,
      description:
        'Ready-to-send message drafts ONLY if the user mentioned replying, texting, emailing, or apologizing to someone. Empty array if none mentioned.',
      items: {
        type: Type.OBJECT,
        properties: {
          recipient: {
            type: Type.STRING,
            description: 'Name or role of person (e.g. Dr. Patel, Landlord Mark, Maya).',
          },
          context: {
            type: Type.STRING,
            description: 'Short 2-5 word summary of why this message is needed.',
          },
          casual: {
            type: Type.STRING,
            description: 'Warm, everyday, natural casual message variation.',
          },
          polite: {
            type: Type.STRING,
            description: 'Respectful, thoughtful, appreciative polite message variation.',
          },
          firm: {
            type: Type.STRING,
            description: 'Clear, confident, concise professional firm message variation.',
          },
        },
        required: ['recipient', 'context', 'casual', 'polite', 'firm'],
      },
    },
    reminders: {
      type: Type.ARRAY,
      description:
        'Time-sensitive deadlines, appointments, or events extracted from the dump. Empty array if none.',
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING, description: 'Short calendar event title.' },
          suggestedTime: {
            type: Type.STRING,
            description: 'Human-readable suggested reminder time (e.g. Tomorrow at 5:00 PM).',
          },
          isoDateTime: {
            type: Type.STRING,
            description: 'ISO 8601 UTC or offset timestamp for the suggested reminder time.',
          },
          notes: {
            type: Type.STRING,
            description: 'Optional helpful context for the calendar event.',
          },
        },
        required: ['title', 'suggestedTime', 'isoDateTime', 'notes'],
      },
    },
    nightUnwind: {
      type: Type.OBJECT,
      description:
        'Populated in night mode to validate worries, list what can wait until tomorrow, and offer a calming closing note.',
      properties: {
        validation: {
          type: Type.STRING,
          description: 'Warm, empathetic sentence validating the user\'s feelings and stress.',
        },
        canWaitUntilTomorrow: {
          type: Type.ARRAY,
          description: 'Tasks or worries from the dump that can safely wait until tomorrow.',
          items: { type: Type.STRING },
        },
        closingNote: {
          type: Type.STRING,
          description: 'Soothing closing note helping the user release mental load and rest.',
        },
      },
      required: ['validation', 'canWaitUntilTomorrow', 'closingNote'],
    },
  },
  required: ['quickWin', 'coachInsight', 'checklist', 'replies', 'reminders'],
};

const BREAKDOWN_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    steps: {
      type: Type.ARRAY,
      description: 'Exactly 3 tiny, ultra-easy 5-minute micro-steps to overcome procrastination.',
      items: { type: Type.STRING },
    },
  },
  required: ['steps'],
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.post('/api/organize', async (req, res) => {
    const startedAt = Date.now();
    try {
      const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
      const hasRawImage = req.body?.image !== undefined && req.body?.image !== null;
      const normalizedImage = hasRawImage
        ? normalizeImagePayload(req.body.image)
        : null;
      const mode: DumpMode = req.body?.mode === 'night' ? 'night' : 'morning';
      const clientNowIso =
        typeof req.body?.nowIso === 'string' && req.body.nowIso.trim()
          ? req.body.nowIso.trim()
          : new Date().toISOString();

      if (hasRawImage && !normalizedImage) {
        return res.status(400).json({
          error: 'Unsupported or oversized image attachment. Please upload a PNG, JPG, or WebP photo under 7 MB.',
        });
      }

      if (!rawText && !normalizedImage) {
        return res.status(400).json({
          error: 'Please speak, type, or attach a photo/screenshot before organizing.',
        });
      }

      if (rawText.length > 8000) {
        return res.status(400).json({
          error: 'Input is too long. Please keep a single brain dump under 8,000 characters.',
        });
      }

      const ai = getGeminiClient();

      const modeInstruction =
        mode === 'night'
          ? 'MODE: NIGHT UNWIND. Reframe the plan to soothe nighttime overthinking:\n' +
            '- Validate the user\'s worries empathetically in nightUnwind.validation.\n' +
            '- Put non-urgent items into nightUnwind.canWaitUntilTomorrow so they feel safe resting.\n' +
            '- Make quickWin a calming 2-minute closure step (e.g. prepping tomorrow\'s bag or sending one quick scheduling text).\n' +
            '- End with a warm, reassuring sleep-friendly nightUnwind.closingNote.\n'
          : 'MODE: MORNING PLAN. Focus on crisp daytime momentum, clear priority ordering, and immediate actionability.\n' +
            '- Omit or leave nightUnwind empty unless needed.\n';

      const promptText = `Current reference date/time: ${clientNowIso}\nMode: ${mode}\n\n${
        rawText
          ? `User's messy brain dump:\n"""\n${rawText}\n"""`
          : 'The user attached an image (such as a timetable, handwritten note, or chat screenshot) with no extra typed text. Extract every actionable task, reply needed, deadline/reminder, quick win, and coach insight from the image.'
      }${
        normalizedImage && rawText
          ? '\n\nAlso inspect the attached image (timetable, note, or chat screenshot) and merge any tasks, deadlines, or replies into the plan.'
          : ''
      }`;

      const contents = normalizedImage
        ? {
            parts: [
              {
                inlineData: {
                  mimeType: normalizedImage.mimeType,
                  data: normalizedImage.data,
                },
              },
              { text: promptText },
            ],
          }
        : promptText;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'You are BrainDump, a calm, practical executive-function organizer. ' +
            'Turn the user\'s messy spoken, typed, or photographed thoughts (notes, timetables, chat screenshots) into a clear, low-stress JSON action plan.\n' +
            modeInstruction +
            'Rules:\n' +
            '1. quickWin: Pick the single easiest, lowest-friction task (1-5 minutes) that builds instant momentum. Do not duplicate it inside checklist.\n' +
            '2. coachInsight: Provide a candid, empathetic "Honest Coach & Excuse Buster" insight:\n' +
            '   - hiddenBlocker: 1 short sentence identifying what is really causing their stress, overwhelm, or procrastination (e.g., perfectionism, context switching, or avoiding an awkward reply).\n' +
            '   - reframe: 1 encouraging, practical sentence that busts the excuse and nudges them to start right now.\n' +
            '3. checklist: Extract all remaining actionable tasks and shopping items from both text and any attached image. Group them cleanly using concise category labels (e.g., Errands, Shopping, Work, Study, Personal, Home) and assign priority ("high", "medium", or "low").\n' +
            '4. replies: If the user or an attached screenshot mentions needing to text, email, reply, or apologize to someone, generate 3 distinct ready-to-send tone variations for each reply: "casual" (warm, everyday, natural), "polite" (respectful and appreciative), and "firm" (clear, confident, professional). Do not invent replies if nobody needs to be contacted.\n' +
            '5. reminders: Extract any deadlines, appointments, or timetable events with realistic suggested times and valid ISO-8601 timestamps relative to the current reference date/time.',
          responseMimeType: 'application/json',
          responseSchema: PLAN_SCHEMA,
        },
      });

      const rawJson = (response.text ?? '').trim();
      if (!rawJson) {
        return res.status(502).json({
          error: 'The organizer returned an empty response. Please try again.',
        });
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(rawJson);
      } catch {
        return res.status(502).json({
          error: 'Could not parse the organized plan. Please try again.',
        });
      }

      const plan = normalizeGeminiPlan(parsed, mode);
      const durationSeconds = Math.max(1, Math.round((Date.now() - startedAt) / 1000));

      return res.json({
        plan,
        mode,
        durationSeconds,
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unexpected error organizing your thoughts.';
      const status =
        typeof (err as { status?: number })?.status === 'number'
          ? (err as { status: number }).status
          : 500;
      console.error('Error in /api/organize:', err);
      return res.status(status >= 400 && status < 600 ? status : 500).json({
        error: message,
      });
    }
  });

  app.post('/api/breakdown', async (req, res) => {
    try {
      const task = typeof req.body?.task === 'string' ? req.body.task.trim() : '';
      const taskId = typeof req.body?.taskId === 'string' ? req.body.taskId.trim() : 'task';
      const context = typeof req.body?.context === 'string' ? req.body.context.trim() : '';

      if (!task) {
        return res.status(400).json({ error: 'Task text is required to break down.' });
      }

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Break down this task into 3 tiny, ultra-easy 5-minute micro-steps so someone feeling stuck can start effortlessly:\nTask: "${task}"${
          context ? `\nOverall context: "${context.slice(0, 500)}"` : ''
        }`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'You are an anti-procrastination coach. Given a single task, return exactly 3 concrete, low-friction 5-minute micro-steps starting with action verbs. Keep each step under 12 words.',
          responseMimeType: 'application/json',
          responseSchema: BREAKDOWN_SCHEMA,
        },
      });

      const rawJson = (response.text ?? '').trim();
      if (!rawJson) {
        return res.status(502).json({ error: 'Could not generate micro-steps.' });
      }

      const parsed = JSON.parse(rawJson) as { steps?: unknown };
      const substeps = normalizeSubsteps(parsed.steps, `${taskId}-sub`);

      if (substeps.length === 0) {
        return res.status(502).json({ error: 'No micro-steps were returned.' });
      }

      return res.json({ substeps });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unexpected error breaking down task.';
      console.error('Error in /api/breakdown:', err);
      return res.status(500).json({ error: message });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BrainDump server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();

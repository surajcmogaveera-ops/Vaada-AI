import dotenv from 'dotenv';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { AuthRequest, requireAuth } from './src/middleware/auth.ts';
import { getOrCreateUser } from './src/db/users.ts';
import {
  deleteUserAgreement,
  listUserAgreements,
  recordSqlPayment,
  upsertUserAgreement,
} from './src/db/agreements.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_CHAT_MODELS = new Set([
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
]);

const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/webm',
  'audio/mp3',
  'audio/mpeg',
  'audio/wav',
  'audio/ogg',
  'audio/mp4',
  'audio/x-m4a',
]);

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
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

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'vaada' });
  });

  // ---------------------------------------------------------------------------
  // Cloud SQL PostgreSQL Protected Routes (Firebase Auth Verified)
  // ---------------------------------------------------------------------------

  app.get('/api/sql/agreements', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email || `${uid}@firebase.user`;
      await getOrCreateUser(uid, email, req.user!.name);
      const records = await listUserAgreements(uid);
      res.json({ agreements: records });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to load agreements';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/sql/agreements', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email || `${uid}@firebase.user`;
      await getOrCreateUser(uid, email, req.user!.name);

      const body = req.body as Record<string, unknown>;
      const externalId = String(body.id || '').trim();
      const agreementCode = String(body.agreementCode || '').trim();
      const workerName = String(body.workerName || '').trim();
      const employerName = String(body.employerName || '').trim();
      const workCategory = String(body.workCategory || 'other').trim();
      const workDescription = String(body.workDescription || '').trim();
      const wageAmount = Number(body.wageAmount);
      const wageType = String(body.wageType || 'daily').trim();
      const workingUnits = Number(body.workingUnits);
      const startDate = String(body.startDate || '').trim();
      const endDate = String(body.endDate || '').trim();
      const paymentFrequency = String(body.paymentFrequency || 'weekly').trim();
      const paymentDueDate = String(body.paymentDueDate || '').trim();
      const paymentMethod = String(body.paymentMethod || 'cash').trim();
      const status = String(body.status || 'draft').trim();
      const createdByRole = String(body.createdByRole || 'worker').trim();

      if (
        !externalId ||
        !agreementCode ||
        !workerName ||
        !employerName ||
        !workDescription ||
        !Number.isFinite(wageAmount) ||
        wageAmount <= 0 ||
        !Number.isFinite(workingUnits) ||
        workingUnits <= 0
      ) {
        return res.status(400).json({ error: 'Invalid agreement payload fields.' });
      }

      const saved = await upsertUserAgreement({
        externalId: externalId.slice(0, 128),
        agreementCode: agreementCode.slice(0, 32),
        ownerUid: uid,
        workerName: workerName.slice(0, 120),
        employerName: employerName.slice(0, 120),
        workCategory: workCategory.slice(0, 64),
        workDescription: workDescription.slice(0, 500),
        wageAmount: Math.round(wageAmount),
        wageType: wageType.slice(0, 32),
        workingUnits: Math.round(workingUnits),
        startDate: startDate.slice(0, 16),
        endDate: endDate.slice(0, 16),
        paymentFrequency: paymentFrequency.slice(0, 32),
        paymentDueDate: paymentDueDate.slice(0, 16),
        paymentMethod: paymentMethod.slice(0, 32),
        location: typeof body.location === 'string' ? body.location.slice(0, 200) : null,
        latitude: typeof body.latitude === 'number' ? body.latitude : null,
        longitude: typeof body.longitude === 'number' ? body.longitude : null,
        additionalConditions:
          typeof body.additionalConditions === 'string'
            ? body.additionalConditions.slice(0, 500)
            : null,
        status: status.slice(0, 64),
        workerConfirmedAt:
          typeof body.workerConfirmedAt === 'string' ? body.workerConfirmedAt.slice(0, 64) : null,
        employerConfirmedAt:
          typeof body.employerConfirmedAt === 'string'
            ? body.employerConfirmedAt.slice(0, 64)
            : null,
        modificationNote:
          typeof body.modificationNote === 'string' ? body.modificationNote.slice(0, 400) : null,
        cancelledAt: typeof body.cancelledAt === 'string' ? body.cancelledAt.slice(0, 64) : null,
        voiceTranscript:
          typeof body.voiceTranscript === 'string' ? body.voiceTranscript.slice(0, 1000) : null,
        createdByRole: createdByRole.slice(0, 32),
      });

      res.status(200).json({ agreement: saved });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to save agreement';
      const statusCode = msg.startsWith('Forbidden:') ? 403 : 500;
      res.status(statusCode).json({ error: msg });
    }
  });

  app.post(
    '/api/sql/agreements/:externalId/payments',
    requireAuth,
    async (req: AuthRequest, res) => {
      try {
        const uid = req.user!.uid;
        const agreementExternalId = String(req.params.externalId || '').trim();
        const body = req.body as Record<string, unknown>;
        const externalId = String(body.id || '').trim();
        const amount = Number(body.amount);
        const date = String(body.date || '').trim();
        const method = String(body.method || 'cash').trim();
        const notes = typeof body.notes === 'string' ? body.notes.slice(0, 300) : '';
        const recordedBy = String(body.recordedBy || 'worker').trim();

        if (!agreementExternalId || !externalId || !Number.isFinite(amount) || amount <= 0 || !date) {
          return res.status(400).json({ error: 'Invalid payment details.' });
        }

        const inserted = await recordSqlPayment({
          externalId: externalId.slice(0, 128),
          agreementExternalId: agreementExternalId.slice(0, 128),
          ownerUid: uid,
          amount: Math.round(amount),
          date: date.slice(0, 16),
          method: method.slice(0, 32),
          notes,
          recordedBy: recordedBy.slice(0, 32),
        });

        res.json({ payment: inserted });
      } catch (error: unknown) {
        const msg = error instanceof Error ? error.message : 'Failed to record payment';
        const statusCode = msg.includes('access denied') ? 404 : 500;
        res.status(statusCode).json({ error: msg });
      }
    }
  );

  app.delete('/api/sql/agreements/:externalId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const agreementExternalId = String(req.params.externalId || '').trim();
      if (!agreementExternalId) {
        return res.status(400).json({ error: 'Agreement ID is required.' });
      }
      const deleted = await deleteUserAgreement(agreementExternalId, uid);
      res.json({ deleted });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to delete agreement';
      res.status(500).json({ error: msg });
    }
  });

  // ---------------------------------------------------------------------------
  // Server-Side Gemini AI Routes (@google/genai)
  // ---------------------------------------------------------------------------

  app.post('/api/ai/chat', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Gemini API key not configured. Add GEMINI_API_KEY in Settings > Secrets.',
        code: 'API_KEY_MISSING',
      });
    }

    try {
      const body = req.body as {
        model?: string;
        language?: string;
        role?: string;
        messages?: Array<{ role: 'user' | 'model'; text: string }>;
      };

      const requestedModel =
        typeof body.model === 'string' && ALLOWED_CHAT_MODELS.has(body.model)
          ? body.model
          : 'gemini-4-hydrogen';

      const incomingMessages = Array.isArray(body.messages) ? body.messages : [];
      if (incomingMessages.length === 0) {
        return res.status(400).json({ error: 'At least one message is required.' });
      }

      const sanitized = incomingMessages
        .slice(-20)
        .filter((m) => m && (m.role === 'user' || m.role === 'model') && typeof m.text === 'string' && m.text.trim().length > 0)
        .map((m) => ({
          role: m.role,
          text: m.text.trim().slice(0, 4000),
        }));

      const lastTurn = sanitized[sanitized.length - 1];
      if (!lastTurn || lastTurn.role !== 'user') {
        return res.status(400).json({ error: 'Latest turn must be a user message.' });
      }

      const history = sanitized.slice(0, -1).map((m) => ({
        role: m.role,
        parts: [{ text: m.text }],
      }));

      const langLabel =
        body.language === 'hi'
          ? 'Hindi (Devanagari, simple everyday phrasing)'
          : body.language === 'kn'
          ? 'Kannada (simple everyday phrasing)'
          : 'clear, simple Indian English';

      const systemInstruction = `You are VAADA's Wage Clarity & Labour Support Assistant for India's informal workforce (construction, domestic work, driving, agriculture, delivery, and small employers).
Current user role: ${body.role === 'employer' ? 'Employer / Contractor' : 'Worker'}.
Respond in ${langLabel} unless the user explicitly writes in another language.
Help users structure fair daily or hourly wage agreements, verify wage math in ₹ (INR), explain payment schedules, compose polite payment reminders, and understand general labour dispute documentation steps. Be concise, practical, respectful, and never invent legal guarantees or statutory rates unless qualified as general guidance.`;

      const chat = ai.chats.create({
        model: requestedModel,
        history,
        config: { systemInstruction },
      });

      const response = await chat.sendMessage({ message: lastTurn.text });
      res.json({
        text: response.text || '',
        model: requestedModel,
      });
    } catch (error: unknown) {
      console.error('Gemini chat error:', error);
      const message = error instanceof Error ? error.message : 'Gemini chat failed.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/maps-grounding', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Gemini API key not configured. Add GEMINI_API_KEY in Settings > Secrets.',
        code: 'API_KEY_MISSING',
      });
    }

    try {
      const body = req.body as {
        query?: string;
        latitude?: number;
        longitude?: number;
      };
      const query = typeof body.query === 'string' ? body.query.trim().slice(0, 400) : '';
      if (!query) {
        return res.status(400).json({ error: 'Search query is required.' });
      }

      const hasCoords =
        typeof body.latitude === 'number' &&
        Number.isFinite(body.latitude) &&
        typeof body.longitude === 'number' &&
        Number.isFinite(body.longitude);

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: query,
        config: {
          tools: [{ googleMaps: {} }],
          ...(hasCoords
            ? {
                toolConfig: {
                  retrievalConfig: {
                    latLng: {
                      latitude: body.latitude!,
                      longitude: body.longitude!,
                    },
                  },
                },
              }
            : {}),
        },
      });

      const groundingChunks =
        response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];

      res.json({
        text: response.text || '',
        groundingChunks,
      });
    } catch (error: unknown) {
      console.error('Gemini maps grounding error:', error);
      const message = error instanceof Error ? error.message : 'Maps grounding lookup failed.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/transcribe', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Gemini API key not configured. Add GEMINI_API_KEY in Settings > Secrets.',
        code: 'API_KEY_MISSING',
      });
    }

    try {
      const body = req.body as {
        audioBase64?: string;
        mimeType?: string;
        language?: string;
      };

      const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
      const rawMime = typeof body.mimeType === 'string' ? body.mimeType.split(';')[0].trim() : 'audio/webm';
      const mimeType = ALLOWED_AUDIO_MIME_TYPES.has(rawMime) ? rawMime : 'audio/webm';

      if (!audioBase64 || audioBase64.length > 12_000_000) {
        return res.status(400).json({ error: 'Invalid or oversized audio payload.' });
      }

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: audioBase64,
              },
            },
            {
              text: 'Transcribe this spoken wage agreement audio verbatim. Preserve numbers, rupees, days, hours, worker/employer names, and payment methods across English, Hindi, or Kannada.',
            },
          ],
        },
      });

      res.json({
        transcript: (response.text || '').trim(),
      });
    } catch (error: unknown) {
      console.error('Gemini audio transcription error:', error);
      const message = error instanceof Error ? error.message : 'Audio transcription failed.';
      res.status(500).json({ error: message });
    }
  });

  // ---------------------------------------------------------------------------
  // Vite Dev Middleware or Production Static Bundle
  // ---------------------------------------------------------------------------
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VAADA server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start VAADA server:', err);
  process.exit(1);
});

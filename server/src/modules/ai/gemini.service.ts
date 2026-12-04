import { GoogleGenAI, Type, type Schema } from '@google/genai';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { SYSTEM_PROMPT } from './triage.prompt.js';
import { CATEGORY_SLUGS, sanitizeTriageOutput, TriageSchema, type Triage } from './triage.schema.js';

const PER_ATTEMPT_TIMEOUT_MS = 8_000;
const CIRCUIT_FAILURE_THRESHOLD = 5;
const CIRCUIT_COOLDOWN_MS = 60_000;

interface GeminiGuardState {
  dateKey: string;
  dailyCount: number;
  consecutiveFailures: number;
  circuitOpenUntil: number;
}

const guardState: GeminiGuardState = {
  dateKey: new Date().toISOString().slice(0, 10),
  dailyCount: 0,
  consecutiveFailures: 0,
  circuitOpenUntil: 0,
};

export function resetGeminiGuardForTests(): void {
  guardState.dateKey = new Date().toISOString().slice(0, 10);
  guardState.dailyCount = 0;
  guardState.consecutiveFailures = 0;
  guardState.circuitOpenUntil = 0;
}

function checkAndReserveQuota(nowMs = Date.now()): void {
  if (guardState.circuitOpenUntil > nowMs) {
    throw new Error('AI_CIRCUIT_OPEN');
  }

  const todayKey = new Date(nowMs).toISOString().slice(0, 10);
  if (guardState.dateKey !== todayKey) {
    guardState.dateKey = todayKey;
    guardState.dailyCount = 0;
  }

  if (guardState.dailyCount >= env.GEMINI_DAILY_LIMIT) {
    throw new Error('AI_DAILY_QUOTA_EXCEEDED');
  }

  guardState.dailyCount += 1;
}

function recordSuccess(): void {
  guardState.consecutiveFailures = 0;
  guardState.circuitOpenUntil = 0;
}

function recordFailure(nowMs = Date.now()): void {
  guardState.consecutiveFailures += 1;
  if (guardState.consecutiveFailures >= CIRCUIT_FAILURE_THRESHOLD) {
    guardState.circuitOpenUntil = nowMs + CIRCUIT_COOLDOWN_MS;
    logger.warn(
      { openForMs: CIRCUIT_COOLDOWN_MS, failures: guardState.consecutiveFailures },
      'Circuit breaker Gemini aktif sementara',
    );
  }
}

const responseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    isProblem: { type: Type.BOOLEAN },
    category: { type: Type.STRING, enum: [...CATEGORY_SLUGS] },
    urgency: { type: Type.STRING, enum: ['RENDAH', 'SEDANG', 'TINGGI', 'KRITIS'] },
    confidence: { type: Type.NUMBER },
    reason: { type: Type.STRING },
    title: { type: Type.STRING },
    summary: { type: Type.STRING },
  },
  required: ['isProblem', 'category', 'urgency', 'confidence', 'reason', 'title', 'summary'],
};

export interface TriagePhotosOptions {
  images: Array<{ mimeType: string; base64: string }>;
  description?: string;
  lat: number;
  lng: number;
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('AI_TIMEOUT')), timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

/**
 * Mengirim foto laporan ke Gemini API dengan timeout 8 detik/percobaan, 1x retry,
 * kuota harian global, dan circuit breaker.
 */
export async function triagePhotos(opts: TriagePhotosOptions): Promise<Triage> {
  if (!env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY belum dikonfigurasi');
  }

  checkAndReserveQuota();

  const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  const userText =
    `Konteks laporan:\n- Deskripsi warga: "${(opts.description ?? '').slice(0, 300) || '(kosong)'}"\n` +
    `- Koordinat: ${opts.lat}, ${opts.lng}\n- Jumlah foto: ${opts.images.length}\n` +
    `Analisis foto-foto terlampir dan keluarkan JSON.`;

  const parts = [
    ...opts.images.map((img) => ({
      inlineData: { mimeType: img.mimeType, data: img.base64 },
    })),
    { text: userText },
  ];

  const attempt = async (attemptNumber: number): Promise<Triage> => {
    const startedAt = Date.now();
    const call = ai.models.generateContent({
      model: env.GEMINI_MODEL,
      contents: [{ role: 'user', parts }],
      config: {
        systemInstruction: SYSTEM_PROMPT,
        responseMimeType: 'application/json',
        responseSchema,
        temperature: 0.2,
      },
    });

    const res = await withTimeout(call, PER_ATTEMPT_TIMEOUT_MS);

    const durationMs = Date.now() - startedAt;
    logger.info(
      {
        model: env.GEMINI_MODEL,
        attempt: attemptNumber,
        durationMs,
        usageMetadata: res.usageMetadata,
      },
      'Triase Gemini selesai',
    );

    const parsed = TriageSchema.parse(JSON.parse(res.text ?? '{}'));
    return sanitizeTriageOutput(parsed);
  };

  try {
    const result = await attempt(1);
    recordSuccess();
    return result;
  } catch (firstErr) {
    logger.warn({ err: firstErr }, 'Percobaan pertama triase Gemini gagal, mengulang 1x');
    try {
      const retryResult = await attempt(2);
      recordSuccess();
      return retryResult;
    } catch (secondErr) {
      recordFailure();
      throw secondErr;
    }
  }
}

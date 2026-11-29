import { GoogleGenAI, Type, type Schema } from '@google/genai';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { SYSTEM_PROMPT } from './triage.prompt.js';
import { CATEGORY_SLUGS, sanitizeTriageOutput, TriageSchema, type Triage } from './triage.schema.js';

const TIMEOUT_MS = 10_000;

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

/**
 * Mengirim foto laporan ke Gemini API dengan timeout 10 detik dan 1x percobaan ulang.
 */
export async function triagePhotos(opts: TriagePhotosOptions): Promise<Triage> {
  if (!env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY belum dikonfigurasi');
  }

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

    const res = await Promise.race([
      call,
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('AI_TIMEOUT')), TIMEOUT_MS),
      ),
    ]);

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
    return await attempt(1);
  } catch (firstErr) {
    logger.warn({ err: firstErr }, 'Percobaan pertama triase Gemini gagal, mengulang 1x');
    return await attempt(2);
  }
}

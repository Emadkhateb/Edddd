import {
  callGeminiInteractionDirect,
  getStoredGeminiApiKey,
} from './audioAnalysis';

export interface VoiceoverPersona {
  id: string;
  label: string; // e.g. "Brian · رجالي · عميق"
  shortName: string;
  geminiVoice: 'Charon' | 'Fenrir' | 'Puck' | 'Kore' | 'Aoede' | 'Zephyr';
  styleHint: string;
}

export const VOICEOVER_PERSONAS: VoiceoverPersona[] = [
  // Row 1 — Male voices
  {
    id: 'brian',
    label: 'Brian · رجالي · عميق',
    shortName: 'Brian',
    geminiVoice: 'Charon',
    styleHint: 'Deep, calm, authoritative documentary narrator',
  },
  {
    id: 'george',
    label: 'George · رجالي · دافئ',
    shortName: 'George',
    geminiVoice: 'Fenrir',
    styleHint: 'Warm, confident, rich storytelling voice',
  },
  {
    id: 'liam',
    label: 'Liam · رجالي · شبابي',
    shortName: 'Liam',
    geminiVoice: 'Puck',
    styleHint: 'Youthful, upbeat, energetic social creator voice',
  },
  // Row 2 — Female voices
  {
    id: 'sarah',
    label: 'Sarah · نسائي · هادئ',
    shortName: 'Sarah',
    geminiVoice: 'Kore',
    styleHint: 'Calm, gentle, serene female narrator',
  },
  {
    id: 'alice',
    label: 'Alice · نسائي · واضح',
    shortName: 'Alice',
    geminiVoice: 'Aoede',
    styleHint: 'Clear, crisp, articulate studio presenter',
  },
  {
    id: 'jessica',
    label: 'Jessica · نسائي · مشرق',
    shortName: 'Jessica',
    geminiVoice: 'Zephyr',
    styleHint: 'Bright, friendly, expressive female voice',
  },
];

export interface GeminiTtsResult {
  ok: boolean;
  blobUrl?: string;
  duration?: number;
  peaks?: number[];
  error?: string;
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const clean = base64.replace(/^data:[^;]+;base64,/, '');
  const binary = atob(clean);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

async function decodeWavInfo(blob: Blob): Promise<{ duration: number; peaks: number[] }> {
  const fallbackPeaks = Array.from({ length: 72 }, (_, i) =>
    Math.min(0.95, 0.25 + Math.abs(Math.sin(i * 0.43)) * 0.55)
  );
  try {
    const arr = await blob.arrayBuffer();
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      const ctx = new AudioCtx();
      try {
        const decoded = await ctx.decodeAudioData(arr.slice(0));
        const ch = decoded.getChannelData(0);
        const barCount = 72;
        const blockSize = Math.max(1, Math.floor(ch.length / barCount));
        const rawPeaks: number[] = [];
        let maxPeak = 0.01;
        for (let i = 0; i < barCount; i++) {
          let sum = 0;
          const start = i * blockSize;
          const end = Math.min(ch.length, start + blockSize);
          for (let j = start; j < end; j++) {
            const abs = Math.abs(ch[j]);
            if (abs > sum) sum = abs;
          }
          rawPeaks.push(sum);
          if (sum > maxPeak) maxPeak = sum;
        }
        const normPeaks = rawPeaks.map((p) => Math.max(0.12, Math.min(1, p / maxPeak)));
        return {
          duration: Number(Math.max(0.5, decoded.duration).toFixed(2)),
          peaks: normPeaks.length > 0 ? normPeaks : fallbackPeaks,
        };
      } finally {
        ctx.close().catch(() => undefined);
      }
    }
  } catch {
    // Fallback below to HTMLAudioElement metadata
  }

  const tempUrl = URL.createObjectURL(blob);
  const dur = await new Promise<number>((resolve) => {
    const el = document.createElement('audio');
    el.preload = 'metadata';
    const done = (v: number) => {
      resolve(Number.isFinite(v) && v > 0 ? Number(v.toFixed(2)) : 3);
      URL.revokeObjectURL(tempUrl);
    };
    el.onloadedmetadata = () => done(el.duration);
    el.onerror = () => done(3);
    el.src = tempUrl;
  });
  return { duration: dur, peaks: fallbackPeaks };
}

/**
 * Generates real spoken voiceover audio via Gemini TTS (`gemini-3.8-flash-lite-tts`)
 * using the user's saved Gemini API key from Settings.
 */
export async function generateGeminiVoiceover(
  text: string,
  persona: VoiceoverPersona,
  isAr: boolean
): Promise<GeminiTtsResult> {
  const cleanText = text.trim().slice(0, 2500);
  if (!cleanText) {
    return {
      ok: false,
      error: isAr ? 'يرجى كتابة النص أولاً.' : 'Please enter text first.',
    };
  }

  const apiKey = getStoredGeminiApiKey().trim();
  if (!apiKey) {
    return {
      ok: false,
      error: isAr
        ? 'يرجى إدخال مفتاح Gemini API في الإعدادات أولاً لتوليد التعليق الصوتي.'
        : 'Please add your Gemini API key in Settings first.',
    };
  }

  // Detect whether script is primarily Arabic or English for natural pronunciation
  const hasArabic = /[\u0600-\u06FF]/.test(cleanText);
  const language = hasArabic ? 'ar-XA' : 'en-US';

  const res = await callGeminiInteractionDirect(
    apiKey,
    {
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text: cleanText,
          annotations: [
            {
              type: 'speech_metadata',
              style: persona.styleHint,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language,
            voice: persona.geminiVoice,
          },
        ],
      },
      store: false,
    },
    45000
  );

  if (!res.ok) {
    return {
      ok: false,
      error:
        res.error ||
        (isAr
          ? 'تعذّر توليد التعليق الصوتي. تحقّق من مفتاح API واتصال الإنترنت.'
          : 'Failed to generate voiceover. Check your API key and connection.'),
    };
  }

  const ttsObj = res.data as {
    output_audio?: { data?: string; mime_type?: string };
    steps?: Array<{
      type?: string;
      content?: Array<{ type?: string; data?: string; mime_type?: string }>;
    }>;
  } | null;

  const stepAudio = ttsObj?.steps
    ?.filter((s) => s.type === 'model_output' && Array.isArray(s.content))
    .flatMap((s) => s.content || [])
    .find((c) => c.type === 'audio' && typeof c.data === 'string');

  const outAudio = ttsObj?.output_audio?.data ? ttsObj.output_audio : stepAudio;
  if (!outAudio?.data) {
    return {
      ok: false,
      error: isAr
        ? 'لم يُعِد محرك الصوت ملفاً صوتياً. يرجى المحاولة مرة أخرى.'
        : 'TTS engine did not return audio data. Please try again.',
    };
  }

  const mimeType = outAudio.mime_type || 'audio/wav';
  const blob = base64ToBlob(outAudio.data, mimeType);
  const { duration, peaks } = await decodeWavInfo(blob);
  const blobUrl = URL.createObjectURL(blob);

  return {
    ok: true,
    blobUrl,
    duration,
    peaks,
  };
}

/**
 * Splits voiceover text into evenly balanced subtitle segments spanning [startAt, startAt + totalDur]
 * proportional to word character weights so captions track spoken pacing accurately.
 */
export function buildVoiceoverCaptionLines(
  text: string,
  startAt: number,
  totalDur: number,
  wordsPerLine = 5
): { text: string; start: number; end: number }[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const chunks: string[] = [];
  for (let i = 0; i < words.length; i += wordsPerLine) {
    chunks.push(words.slice(i, i + wordsPerLine).join(' '));
  }

  const safeDur = Math.max(0.6, totalDur);
  const weights = chunks.map((c) => Math.max(2, c.length));
  const totalWeight = weights.reduce((a, b) => a + b, 0);

  let cursor = startAt;
  return chunks.map((chunk, idx) => {
    const share = (weights[idx] / totalWeight) * safeDur;
    const end = idx === chunks.length - 1 ? startAt + safeDur : cursor + share;
    const line = {
      text: chunk,
      start: Number(cursor.toFixed(2)),
      end: Number(Math.max(cursor + 0.25, end).toFixed(2)),
    };
    cursor = end;
    return line;
  });
}

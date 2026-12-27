import { SilenceRegion, TimelineMarker } from '../types/editor';

function withTimeout<T>(promise: Promise<T>, ms: number, label = 'TIMEOUT'): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const id = window.setTimeout(() => reject(new Error(label)), ms);
    promise.then(
      (val) => {
        window.clearTimeout(id);
        resolve(val);
      },
      (err) => {
        window.clearTimeout(id);
        reject(err);
      }
    );
  });
}

async function fetchBlobWithTimeout(url: string, ms: number): Promise<Blob> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const id = controller ? window.setTimeout(() => controller.abort(), ms) : null;
  try {
    const resp = await withTimeout(
      fetch(url, controller ? { signal: controller.signal } : undefined),
      ms,
      'FETCH_TIMEOUT'
    );
    return await withTimeout(resp.blob(), ms, 'BLOB_TIMEOUT');
  } finally {
    if (id !== null) window.clearTimeout(id);
  }
}

async function fetchArrayBufferWithTimeout(url: string, ms: number): Promise<ArrayBuffer> {
  const blob = await fetchBlobWithTimeout(url, ms);
  return await withTimeout(blob.arrayBuffer(), ms, 'ARRAYBUF_TIMEOUT');
}

function closeAudioCtxSafe(ctx: AudioContext | null) {
  if (!ctx) return;
  try {
    // Never await ctx.close() on mobile WebViews / suspended contexts — it can hang forever.
    const p = ctx.close();
    if (p && typeof p.catch === 'function') p.catch(() => undefined);
  } catch {
    // ignore close errors
  }
}

export async function analyzeAudioBuffer(url: string, barCount = 108): Promise<{
  duration: number;
  peaks: number[];
  beatTimes: number[];
  silences: SilenceRegion[];
}> {
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) throw new Error('AUDIO_CTX_UNAVAILABLE');
  const ctx = new AudioCtx();
  try {
    const arrayBuf = await fetchArrayBufferWithTimeout(url, 6000);
    const audioBuf = await withTimeout(ctx.decodeAudioData(arrayBuf), 4500, 'DECODE_TIMEOUT');
    const channel = audioBuf.getChannelData(0);
    const duration = audioBuf.duration;

    // 1. Waveform peak extraction
    const blockSize = Math.max(1, Math.floor(channel.length / barCount));
    const peaks: number[] = [];
    for (let i = 0; i < barCount; i++) {
      let max = 0;
      const start = i * blockSize;
      const end = Math.min(channel.length, start + blockSize);
      for (let j = start; j < end; j += 4) {
        const v = Math.abs(channel[j]);
        if (v > max) max = v;
      }
      peaks.push(Math.max(0.05, Math.min(1, max)));
    }

    // 2. Energy-onset beat detection in 100ms windows
    const windowSize = Math.floor(audioBuf.sampleRate * 0.1);
    const energies: number[] = [];
    for (let i = 0; i < channel.length; i += windowSize) {
      let sum = 0;
      const end = Math.min(channel.length, i + windowSize);
      for (let j = i; j < end; j += 4) {
        sum += channel[j] * channel[j];
      }
      energies.push(Math.sqrt(sum / Math.max(1, (end - i) / 4)));
    }

    const avgEnergy = energies.reduce((a, b) => a + b, 0) / Math.max(1, energies.length);
    const beatTimes: number[] = [];
    let lastBeat = -1;
    for (let i = 1; i < energies.length - 1; i++) {
      const localAvg =
        energies
          .slice(Math.max(0, i - 6), Math.min(energies.length, i + 6))
          .reduce((a, b) => a + b, 0) / 12;
      const time = i * 0.1;
      if (
        energies[i] > Math.max(avgEnergy * 1.15, localAvg * 1.32) &&
        energies[i] >= energies[i - 1] &&
        energies[i] >= energies[i + 1] &&
        time - lastBeat >= 0.45
      ) {
        beatTimes.push(Number(time.toFixed(2)));
        lastBeat = time;
      }
    }

    // 3. RMS Silence detection (< 12% of average RMS for >= 0.5s)
    const silenceThreshold = Math.max(0.012, avgEnergy * 0.22);
    const silences: SilenceRegion[] = [];
    let silenceStart: number | null = null;
    for (let i = 0; i < energies.length; i++) {
      const t = i * 0.1;
      if (energies[i] < silenceThreshold) {
        if (silenceStart === null) silenceStart = t;
      } else if (silenceStart !== null) {
        if (t - silenceStart >= 0.5) {
          silences.push({ start: Number(silenceStart.toFixed(2)), end: Number(t.toFixed(2)) });
        }
        silenceStart = null;
      }
    }
    if (silenceStart !== null && duration - silenceStart >= 0.5) {
      silences.push({ start: Number(silenceStart.toFixed(2)), end: Number(duration.toFixed(2)) });
    }

    return { duration, peaks, beatTimes, silences };
  } finally {
    closeAudioCtxSafe(ctx);
  }
}

/**
 * Generates beat markers from existing waveform peaks when no uploaded audio file is present.
 */
export function detectBeatMarkersFromPeaks(
  peaks: number[],
  totalDuration: number,
  labelPrefix = 'إيقاع'
): TimelineMarker[] {
  if (!peaks.length || totalDuration <= 0) return [];
  const avg = peaks.reduce((a, b) => a + b, 0) / peaks.length;
  const markers: TimelineMarker[] = [];
  let lastTime = -1;
  for (let i = 1; i < peaks.length - 1; i++) {
    const t = (i / peaks.length) * totalDuration;
    if (
      peaks[i] > avg * 1.18 &&
      peaks[i] >= peaks[i - 1] &&
      peaks[i] >= peaks[i + 1] &&
      t - lastTime >= 0.9
    ) {
      markers.push({
        id: `beat-${i}-${Math.round(t * 100)}`,
        time: Number(t.toFixed(2)),
        label: `${labelPrefix} ${markers.length + 1}`,
        kind: 'beat',
      });
      lastTime = t;
    }
  }
  return markers.slice(0, 24);
}

export interface ExtractedSpeechAudio {
  base64: string;
  mimeType: string;
  duration: number;
  analyzedDuration: number;
  silences: SilenceRegion[];
  speechRanges: { start: number; end: number }[];
}

function encodeWavMono16Bit(samples: Float32Array, sampleRate: number): Uint8Array {
  const dataBytes = samples.length * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);
  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // Byte rate
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // Bits per sample
  writeStr(36, 'data');
  view.setUint32(40, dataBytes, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }
  return new Uint8Array(buffer);
}

function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(bytes.length, i + chunkSize));
    binary += String.fromCharCode.apply(null, Array.from(slice));
  }
  return btoa(binary);
}

/**
 * Decodes a video or audio blob URL in-browser, detects real silences & speech regions,
 * and encodes a compact mono WAV base64 payload ready for /api/ai/transcribe.
 * Uses strict timeouts so mobile browsers never stall before falling back to server ffmpeg.
 */
export async function extractAudioForTranscription(
  url: string,
  maxDurationSec = 95
): Promise<ExtractedSpeechAudio | null> {
  const AudioCtx =
    window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  let ctx: AudioContext | null = null;
  try {
    const arrayBuf = await fetchArrayBufferWithTimeout(url, 6000);
    // Skip very large raw buffers in browser decode so mobile devices jump straight to server ffmpeg
    if (arrayBuf.byteLength > 22 * 1024 * 1024) return null;

    ctx = new AudioCtx();
    const audioBuf = await withTimeout(ctx.decodeAudioData(arrayBuf.slice(0)), 7500, 'DECODE_TIMEOUT');
    const fullDur = audioBuf.duration;
    if (!Number.isFinite(fullDur) || fullDur < 0.3) return null;

    const analyzedDuration = Math.min(fullDur, maxDurationSec);
    // Use compact 8-12kHz mono PCM so 40-95s mobile videos upload fast (<1MB) over cellular JSON
    const sampleRate = analyzedDuration > 60 ? 8000 : analyzedDuration > 30 ? 10000 : 16000;
    const srcRate = audioBuf.sampleRate;
    const srcLen = Math.min(audioBuf.length, Math.floor(analyzedDuration * srcRate));
    const channels = audioBuf.numberOfChannels;

    // Mix to mono and downsample via linear averaging
    const outLen = Math.max(1, Math.floor(analyzedDuration * sampleRate));
    const mono = new Float32Array(outLen);
    const step = srcLen / outLen;
    const chData: Float32Array[] = [];
    for (let c = 0; c < channels; c++) chData.push(audioBuf.getChannelData(c));

    let peakAmp = 0;
    for (let i = 0; i < outLen; i++) {
      const start = Math.floor(i * step);
      const end = Math.min(srcLen, Math.max(start + 1, Math.floor((i + 1) * step)));
      let sum = 0;
      for (let j = start; j < end; j++) {
        let s = 0;
        for (let c = 0; c < channels; c++) s += chData[c][j];
        sum += s / channels;
      }
      const val = sum / (end - start);
      mono[i] = val;
      const abs = Math.abs(val);
      if (abs > peakAmp) peakAmp = abs;
    }

    // If audio is truly dead silence, skip transcription
    if (peakAmp < 0.0008) return null;

    // Normalize quiet phone/social videos so speech is clear for STT
    if (peakAmp < 0.5) {
      const gain = Math.min(12.0, 0.72 / peakAmp);
      for (let i = 0; i < mono.length; i++) {
        mono[i] = Math.max(-1, Math.min(1, mono[i] * gain));
      }
    }

    // Detect RMS silences & speech windows in 100ms frames
    const win = Math.max(1, Math.floor(sampleRate * 0.1));
    const energies: number[] = [];
    for (let i = 0; i < mono.length; i += win) {
      let sumSq = 0;
      const end = Math.min(mono.length, i + win);
      for (let j = i; j < end; j++) sumSq += mono[j] * mono[j];
      energies.push(Math.sqrt(sumSq / Math.max(1, end - i)));
    }
    const avgE = energies.reduce((a, b) => a + b, 0) / Math.max(1, energies.length);
    const silThresh = Math.max(0.015, avgE * 0.24);
    const silences: SilenceRegion[] = [];
    let silStart: number | null = null;
    for (let i = 0; i < energies.length; i++) {
      const t = i * 0.1;
      if (energies[i] < silThresh) {
        if (silStart === null) silStart = t;
      } else if (silStart !== null) {
        if (t - silStart >= 0.48) {
          silences.push({ start: Number(silStart.toFixed(2)), end: Number(t.toFixed(2)) });
        }
        silStart = null;
      }
    }
    if (silStart !== null && analyzedDuration - silStart >= 0.48) {
      silences.push({ start: Number(silStart.toFixed(2)), end: Number(analyzedDuration.toFixed(2)) });
    }

    // Build complementary speech ranges
    const speechRanges: { start: number; end: number }[] = [];
    let cur = 0;
    for (const s of silences) {
      if (s.start - cur >= 0.25) {
        speechRanges.push({ start: Number(cur.toFixed(2)), end: Number(s.start.toFixed(2)) });
      }
      cur = Math.max(cur, s.end);
    }
    if (analyzedDuration - cur >= 0.25) {
      speechRanges.push({ start: Number(cur.toFixed(2)), end: Number(analyzedDuration.toFixed(2)) });
    }

    const wavBytes = encodeWavMono16Bit(mono, sampleRate);
    return {
      base64: bytesToBase64(wavBytes),
      mimeType: 'audio/wav',
      duration: fullDur,
      analyzedDuration,
      silences,
      speechRanges,
    };
  } catch {
    return null;
  } finally {
    closeAudioCtxSafe(ctx);
  }
}

export interface MediaTranscriptionResult {
  text: string;
  duration: number;
  silences: SilenceRegion[];
  speechRanges: { start: number; end: number }[];
  error: string | null;
  noAudio?: boolean;
}

export const GEMINI_API_KEY_STORAGE = 'GEMINI_API_KEY';

export function getStoredGeminiApiKey(): string {
  try {
    return (localStorage.getItem(GEMINI_API_KEY_STORAGE) || '').trim();
  } catch {
    return '';
  }
}

export function extractInteractionText(data: unknown): string {
  if (!data || typeof data !== 'object') return '';
  const obj = data as {
    output_text?: string;
    steps?: Array<{
      type?: string;
      content?: Array<{ type?: string; text?: string }>;
    }>;
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };
  if (typeof obj.output_text === 'string' && obj.output_text.trim()) {
    return obj.output_text.trim();
  }
  if (Array.isArray(obj.steps)) {
    const out = obj.steps
      .filter((s) => s.type === 'model_output' && Array.isArray(s.content))
      .flatMap((s) => s.content || [])
      .filter((c) => c.type === 'text' && typeof c.text === 'string')
      .map((c) => c.text as string)
      .join('')
      .trim();
    if (out) return out;
  }
  const candText = obj.candidates?.[0]?.content?.parts?.[0]?.text;
  if (typeof candText === 'string' && candText.trim()) {
    return candText.trim();
  }
  return '';
}

function cleanTranscriptReply(raw: string): string {
  const cleaned = raw.replace(/^["'«»]+|["'«»]+$/g, '').trim();
  if (
    !cleaned ||
    /^(\[.*\]|\(.*\)|لا يوجد كلام.*|لا يوجد أي كلام.*|فارغ|نص فارغ|بدون كلام|موسيقى فقط|صمت)$/i.test(
      cleaned
    )
  ) {
    return '';
  }
  return cleaned;
}

export async function callGeminiInteractionDirect(
  apiKey: string,
  body: Record<string, unknown>,
  timeoutMs = 60000
): Promise<{ ok: boolean; status: number; data: Record<string, unknown> | null; error: string | null }> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey.trim(),
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const raw = await res.text();
    let parsed: Record<string, unknown> | null = null;
    try {
      parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
    } catch {
      parsed = null;
    }
    if (!res.ok) {
      const errObj = parsed?.error as { message?: string } | undefined;
      return {
        ok: false,
        status: res.status,
        data: parsed,
        error: errObj?.message || `Gemini API Error (${res.status})`,
      };
    }
    return { ok: true, status: res.status, data: parsed, error: null };
  } catch (e) {
    const msg =
      (e as Error).name === 'AbortError'
        ? 'TIMEOUT'
        : (e as Error).message || 'NETWORK_ERROR';
    return { ok: false, status: 0, data: null, error: msg };
  } finally {
    window.clearTimeout(timer);
  }
}

function formatGeminiRestError(errMsg: string | null, status: number, isAr: boolean): string {
  const raw = errMsg || '';
  if (raw === 'TIMEOUT') {
    return isAr ? 'انتهت مهلة الاتصال بخدمة Gemini.' : 'Gemini request timed out.';
  }
  if (status === 429 || raw.includes('RESOURCE_EXHAUSTED')) {
    return isAr
      ? 'تم تجاوز حد الطلبات المؤقت لمفتاح Gemini. حاول بعد قليل.'
      : 'Gemini API quota exceeded. Please try again shortly.';
  }
  if (
    status === 403 ||
    raw.includes('API_KEY_INVALID') ||
    raw.includes('API key not valid') ||
    raw.includes('PERMISSION_DENIED')
  ) {
    return isAr
      ? 'مفتاح Gemini API غير صالح أو لا يملك الصلاحية المطلوبة. تحقّق من المفتاح.'
      : 'Invalid Gemini API key or missing permission.';
  }
  if (raw.includes('no longer available') || status === 404) {
    return isAr
      ? 'النموذج غير متاح لهذا المفتاح حالياً.'
      : 'Requested model is not available for this key.';
  }
  if (raw === 'NETWORK_ERROR') {
    return isAr
      ? 'تعذّر الاتصال بـ Gemini. تأكد من اتصال الإنترنت.'
      : 'Network error connecting to Gemini.';
  }
  return raw || (isAr ? `تعذّر تفريغ الصوت (${status}).` : `Transcription failed (${status}).`);
}

/**
 * Standalone direct-to-Gemini speech extractor for APK & Web (zero backend required):
 * 1) Fast browser AudioContext -> ultra-compact 8-16kHz mono WAV -> gemini-3.5-transcribe (fallback: gemini-3.5-flash-lite).
 * 2) Raw video/audio blob (<= 18MB) -> gemini-3.5-flash-lite directly (handles codecs that fail browser decode).
 */
export async function transcribeMediaUrl(
  url: string,
  locale: 'ar' | 'en',
  onStatus?: (msg: string) => void,
  apiKeyOverride?: string
): Promise<MediaTranscriptionResult> {
  const isAr = locale === 'ar';
  let silences: SilenceRegion[] = [];
  let speechRanges: { start: number; end: number }[] = [];
  let duration = 0;
  let lastError: string | null = null;

  const key = (apiKeyOverride ?? getStoredGeminiApiKey()).trim();
  if (!key) {
    return {
      text: '',
      duration,
      silences,
      speechRanges,
      error: isAr
        ? 'أدخل مفتاح Google Gemini API في نافذة المونتاج الذكي أولاً.'
        : 'Enter your Google Gemini API key in the AI Auto-Montage modal first.',
    };
  }

  const promptPrimary = isAr
    ? 'فرّغ جميع الكلمات المنطوقة أو المغنّاة في هذا الصوت بدقة تامة وبنفس لغة المتكلم مع علامات الترقيم، حتى لو كانت هناك موسيقى في الخلفية. أخرج النص المفرّغ فقط دون أي مقدمات أو شرح.'
    : 'Transcribe all spoken words or sung lyrics in this audio accurately with natural punctuation. Ignore background music and output only the transcribed text.';

  const promptFallback = isAr
    ? 'استمع جيداً وفرّغ حرفياً كل كلمة منطوقة أو تُقال أو تُغنّى بنفس لغتها. أخرج النص فقط دون أي شرح أو وصف للموسيقى. إذا لم يوجد أي كلام نهائياً أخرج نصاً فارغاً.'
    : 'Listen carefully and transcribe verbatim every spoken word or lyric. Output ONLY the exact transcript. If there is truly zero speech, output an empty string.';

  try {
    // Tier 1: compact browser WAV (fastest & works for long videos!)
    onStatus?.(
      isAr
        ? 'جاري استخراج الصوت من الفيديو وتفريغ الكلام…'
        : 'Extracting audio from video and transcribing…'
    );
    const extracted = await extractAudioForTranscription(url, 95);
    if (extracted) {
      silences = extracted.silences;
      speechRanges = extracted.speechRanges;
      duration = extracted.analyzedDuration || extracted.duration || 0;

      if (extracted.base64) {
        // Primary: dedicated speech model
        const primary = await callGeminiInteractionDirect(
          key,
          {
            model: 'gemini-3.5-transcribe',
            input: [
              { type: 'audio', data: extracted.base64, mime_type: extracted.mimeType },
              { type: 'text', text: promptPrimary },
            ],
            store: false,
          },
          55000
        );
        if (primary.ok && primary.data) {
          const text = cleanTranscriptReply(extractInteractionText(primary.data));
          if (text) {
            return { text, duration, silences, speechRanges, error: null };
          }
        } else if (primary.status === 403 || primary.status === 429 || (primary.error || '').includes('API_KEY_INVALID')) {
          return {
            text: '',
            duration,
            silences,
            speechRanges,
            error: formatGeminiRestError(primary.error, primary.status, isAr),
          };
        } else {
          lastError = formatGeminiRestError(primary.error, primary.status, isAr);
        }

        // Secondary on same compact WAV: multimodal gemini-3.5-flash-lite
        const fallback = await callGeminiInteractionDirect(
          key,
          {
            model: 'gemini-3.5-flash-lite',
            input: [
              { type: 'audio', data: extracted.base64, mime_type: extracted.mimeType },
              { type: 'text', text: promptFallback },
            ],
            store: false,
          },
          55000
        );
        if (fallback.ok && fallback.data) {
          const text = cleanTranscriptReply(extractInteractionText(fallback.data));
          return {
            text,
            duration,
            silences,
            speechRanges,
            error: text
              ? null
              : isAr
                ? 'لم يتم رصد كلام واضح داخل الفيديو.'
                : 'No clear speech detected in this video.',
          };
        }
        lastError = formatGeminiRestError(fallback.error, fallback.status, isAr);
      }
    }

    // Tier 2: direct raw video/audio inline upload (handles Android codecs where decodeAudioData fails)
    onStatus?.(
      isAr
        ? 'جاري إرسال الفيديو مباشرة إلى Gemini لتفريغ الكلمات…'
        : 'Sending video directly to Gemini to transcribe words…'
    );
    const blob = await fetchBlobWithTimeout(url, 8000);
    if (blob.size === 0) {
      return {
        text: '',
        duration,
        silences,
        speechRanges,
        error: isAr ? 'تعذّر قراءة ملف الفيديو.' : 'Could not read video file.',
      };
    }
    if (blob.size > 18 * 1024 * 1024) {
      return {
        text: '',
        duration,
        silences,
        speechRanges,
        error:
          lastError ||
          (isAr
            ? 'حجم الفيديو كبير جداً (> 18 ميجابايت) للإرسال المباشر من التطبيق. جرّب مقطعاً أصغر أو استخرج الصوت أولاً.'
            : 'Video exceeds 18 MB for direct upload. Try a shorter clip.'),
      };
    }

    const ab = await withTimeout(blob.arrayBuffer(), 8000, 'ARRAYBUF_TIMEOUT');
    const b64 = bytesToBase64(new Uint8Array(ab));
    const isAudio = (blob.type || '').startsWith('audio/');
    const mimeType =
      blob.type && (blob.type.startsWith('video/') || blob.type.startsWith('audio/'))
        ? blob.type
        : 'video/mp4';

    const direct = await callGeminiInteractionDirect(
      key,
      {
        model: 'gemini-3.5-flash-lite',
        input: [
          { type: isAudio ? 'audio' : 'video', data: b64, mime_type: mimeType },
          { type: 'text', text: promptFallback },
        ],
        store: false,
      },
      75000
    );

    if (direct.ok && direct.data) {
      const text = cleanTranscriptReply(extractInteractionText(direct.data));
      return {
        text,
        duration,
        silences,
        speechRanges,
        error: text
          ? null
          : isAr
            ? 'لم يتم رصد كلام واضح داخل الفيديو.'
            : 'No clear speech detected in this video.',
      };
    }

    return {
      text: '',
      duration,
      silences,
      speechRanges,
      error: formatGeminiRestError(direct.error, direct.status, isAr) || lastError,
    };
  } catch (err) {
    return {
      text: '',
      duration,
      silences,
      speechRanges,
      error:
        (err as Error)?.message ||
        (isAr ? 'حدث خطأ أثناء تفريغ الصوت.' : 'Unexpected error while extracting audio.'),
    };
  }
}

/**
 * Splits a real spoken transcript into crisp Reels-style phrases (3-5 words each)
 * and maps them proportionally onto detected spoken time regions.
 */
export function buildCaptionSegmentsFromTranscript(
  transcript: string,
  totalDuration: number,
  speechRanges?: { start: number; end: number }[],
  maxWordsPerPhrase = 4
): { text: string; start: number; end: number }[] {
  const clean = transcript.replace(/\s+/g, ' ').trim();
  if (!clean || totalDuration <= 0.5) return [];

  const clauses = clean
    .split(/(?<=[.!?؟؛،,;:])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const phrases: string[] = [];
  for (const clause of clauses) {
    const words = clause.split(/\s+/).filter(Boolean);
    if (words.length <= maxWordsPerPhrase + 1) {
      phrases.push(words.join(' '));
    } else {
      for (let i = 0; i < words.length; i += maxWordsPerPhrase) {
        const chunk = words.slice(i, i + maxWordsPerPhrase).join(' ').trim();
        if (chunk) phrases.push(chunk);
      }
    }
  }
  if (!phrases.length) return [];

  // Map across active speech ranges when available so captions don't sit on silence
  const validRanges = (speechRanges || []).filter((r) => r.end > r.start + 0.15 && r.start < totalDuration);
  const effectiveRanges =
    validRanges.length > 0
      ? validRanges.map((r) => ({ start: Math.max(0, r.start), end: Math.min(totalDuration, r.end) }))
      : [{ start: 0.08, end: Math.max(0.8, totalDuration - 0.1) }];

  const totalSpeechTime = effectiveRanges.reduce((sum, r) => sum + (r.end - r.start), 0);
  const weights = phrases.map((p) => Math.max(3, p.length));
  const totalWeight = weights.reduce((a, b) => a + b, 0);

  const mapSpeechPos = (posSec: number): number => {
    let rem = Math.max(0, Math.min(totalSpeechTime, posSec));
    for (const r of effectiveRanges) {
      const len = r.end - r.start;
      if (rem <= len) return r.start + rem;
      rem -= len;
    }
    return effectiveRanges[effectiveRanges.length - 1].end;
  };

  let acc = 0;
  return phrases.map((text, idx) => {
    const span = (weights[idx] / totalWeight) * totalSpeechTime;
    const start = Number(mapSpeechPos(acc).toFixed(2));
    acc += span;
    const rawEnd = mapSpeechPos(Math.max(0, acc - 0.04));
    const end = Number(Math.max(start + 0.45, Math.min(totalDuration, rawEnd)).toFixed(2));
    return { text, start, end };
  });
}

/**
 * Soft ambient chord pulse synthesizer for the built-in sample timeline soundtrack.
 */
export class AmbientSynthEngine {
  private ctx: AudioContext | null = null;
  private gain: GainNode | null = null;
  private oscillators: OscillatorNode[] = [];
  private active = false;

  start(volume: number) {
    if (this.active) {
      this.setVolume(volume);
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    try {
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.value = Math.max(0, Math.min(0.18, volume * 0.14));

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 520;
      master.connect(filter);
      filter.connect(ctx.destination);

      // Warm cinema A-minor add9 pad
      const freqs = [110, 164.81, 220, 246.94];
      const oscs = freqs.map((f, idx) => {
        const osc = ctx.createOscillator();
        osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.value = f;
        osc.detune.value = (idx - 1.5) * 4;
        const g = ctx.createGain();
        g.gain.value = idx === 0 ? 0.45 : 0.2;
        osc.connect(g);
        g.connect(master);
        osc.start();
        return osc;
      });

      this.ctx = ctx;
      this.gain = master;
      this.oscillators = oscs;
      this.active = true;
    } catch {
      this.active = false;
    }
  }

  setVolume(volume: number) {
    if (this.gain && this.ctx) {
      this.gain.gain.setTargetAtTime(Math.max(0, Math.min(0.18, volume * 0.14)), this.ctx.currentTime, 0.08);
    }
  }

  stop() {
    if (!this.active) return;
    this.oscillators.forEach((o) => {
      try {
        o.stop();
        o.disconnect();
      } catch {
        // ignore stopped oscillators
      }
    });
    this.oscillators = [];
    this.gain = null;
    if (this.ctx) {
      this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
    this.active = false;
  }
}

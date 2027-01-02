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
 * Decodes a video or audio blob URL in-browser, detects real silences & fine-grained speech regions,
 * and encodes a compact mono WAV base64 payload ready for direct Gemini REST transcription.
 * Uses strict timeouts so mobile WebViews never stall before falling back to direct media upload.
 */
export async function extractAudioForTranscription(
  url: string,
  maxDurationSec = 95,
  keptRanges?: { start: number; end: number }[]
): Promise<ExtractedSpeechAudio | null> {
  const AudioCtx =
    window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  let ctx: AudioContext | null = null;
  try {
    const arrayBuf = await fetchArrayBufferWithTimeout(url, 8000);
    // Allow larger mobile videos (up to 45MB) for crisp 16kHz Mono voice extraction
    if (arrayBuf.byteLength > 45 * 1024 * 1024) return null;

    ctx = new AudioCtx();
    const audioBuf = await withTimeout(ctx.decodeAudioData(arrayBuf.slice(0)), 9500, 'DECODE_TIMEOUT');
    const fullDur = audioBuf.duration;
    if (!Number.isFinite(fullDur) || fullDur < 0.3) return null;

    const analyzedDuration = Math.min(fullDur, maxDurationSec);
    // Crisp 16kHz Mono captures full Arabic consonant clarity & sung vocals over music
    // (only step down to 12kHz for very long clips > 180s to stay well inside inline limits)
    const sampleRate = analyzedDuration > 180 ? 12000 : 16000;
    const outLen = Math.max(1, Math.floor(analyzedDuration * sampleRate));
    let mono: Float32Array;
    let peakAmp = 0;

    // Prefer OfflineAudioContext 16kHz Mono render with mild 80Hz high-pass filter for crisp vocal clarity
    const OfflineCtx =
      window.OfflineAudioContext ||
      (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext })
        .webkitOfflineAudioContext;
    if (OfflineCtx) {
      const offline = new OfflineCtx(1, outLen, sampleRate);
      const source = offline.createBufferSource();
      source.buffer = audioBuf;
      const highpass = offline.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.value = 80;
      highpass.Q.value = 0.707;
      source.connect(highpass);
      highpass.connect(offline.destination);
      source.start(0, 0, analyzedDuration);
      const rendered = await withTimeout(offline.startRendering(), 9000, 'OFFLINE_RENDER_TIMEOUT');
      mono = new Float32Array(rendered.getChannelData(0));
      for (let i = 0; i < mono.length; i++) {
        const abs = Math.abs(mono[i]);
        if (abs > peakAmp) peakAmp = abs;
      }
    } else {
      const srcRate = audioBuf.sampleRate;
      const srcLen = Math.min(audioBuf.length, Math.floor(analyzedDuration * srcRate));
      const channels = audioBuf.numberOfChannels;
      mono = new Float32Array(outLen);
      const step = srcLen / outLen;
      const chData: Float32Array[] = [];
      for (let c = 0; c < channels; c++) chData.push(audioBuf.getChannelData(c));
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
    }

    // If audio is truly dead silence, skip transcription
    if (peakAmp < 0.0008) return null;

    // Optional post-cut slicing: concatenate kept clip ranges in exact timeline order
    // so Gemini 2.5 Flash hears 0.00s..totalLen directly with ZERO timestamp drift!
    let effectiveDuration = analyzedDuration;
    if (Array.isArray(keptRanges) && keptRanges.length > 0) {
      const slices: Float32Array[] = [];
      let totalSlicedSamples = 0;
      for (const kr of keptRanges) {
        const sIdx = Math.max(0, Math.min(mono.length, Math.floor(kr.start * sampleRate)));
        const eIdx = Math.max(sIdx, Math.min(mono.length, Math.floor(kr.end * sampleRate)));
        if (eIdx - sIdx > 0) {
          slices.push(mono.subarray(sIdx, eIdx));
          totalSlicedSamples += eIdx - sIdx;
        }
      }
      if (totalSlicedSamples > Math.floor(sampleRate * 0.4)) {
        const stitched = new Float32Array(totalSlicedSamples);
        let writePos = 0;
        for (const sl of slices) {
          stitched.set(sl, writePos);
          writePos += sl.length;
        }
        mono = stitched;
        effectiveDuration = totalSlicedSamples / sampleRate;
      }
    }

    // Normalize quiet phone/social videos so speech is clear for STT
    if (peakAmp < 0.5) {
      const gain = Math.min(12.0, 0.72 / peakAmp);
      for (let i = 0; i < mono.length; i++) {
        mono[i] = Math.max(-1, Math.min(1, mono[i] * gain));
      }
    }

    // Detect RMS silences & voice activity in fine 50ms frames so leading silence is never missed
    const frameSec = 0.05;
    const win = Math.max(1, Math.floor(sampleRate * frameSec));
    const energies: number[] = [];
    let maxFrameE = 0;
    for (let i = 0; i < mono.length; i += win) {
      let sumSq = 0;
      const end = Math.min(mono.length, i + win);
      for (let j = i; j < end; j++) sumSq += mono[j] * mono[j];
      const rms = Math.sqrt(sumSq / Math.max(1, end - i));
      energies.push(rms);
      if (rms > maxFrameE) maxFrameE = rms;
    }

    const avgE = energies.reduce((a, b) => a + b, 0) / Math.max(1, energies.length);
    const sortedE = [...energies].sort((a, b) => a - b);
    const p15 = sortedE[Math.floor(sortedE.length * 0.15)] ?? 0;
    const p90 = sortedE[Math.floor(sortedE.length * 0.9)] ?? maxFrameE;

    // Threshold tuned so quiet room tone / intro music stays below speech onset
    const speechThresh = Math.max(
      0.018,
      Math.min(avgE * 0.34, Math.max(p15 * 2.0, p90 * 0.16))
    );
    const onsetThresh = Math.max(speechThresh, Math.min(avgE * 0.38, p90 * 0.18));

    // Find exact leading silence duration (require 2 consecutive voiced frames >= onsetThresh)
    let firstVoicedIdx = 0;
    for (let i = 0; i < energies.length; i++) {
      const curVoiced = energies[i] >= onsetThresh;
      const nextVoiced = i + 1 >= energies.length || energies[i + 1] >= speechThresh * 0.85;
      if (curVoiced && nextVoiced) {
        firstVoicedIdx = i;
        break;
      }
      firstVoicedIdx = energies.length;
    }
    const leadingSilenceEnd = Math.min(effectiveDuration, firstVoicedIdx * frameSec);

    // Coarse silences (>= 0.45s) for clean video auto-cutting
    const silences: SilenceRegion[] = [];
    let silStart: number | null = null;
    for (let i = 0; i < energies.length; i++) {
      const t = i * frameSec;
      const isQuiet = i < firstVoicedIdx || energies[i] < speechThresh;
      if (isQuiet) {
        if (silStart === null) silStart = t;
      } else if (silStart !== null) {
        if (t - silStart >= 0.45) {
          silences.push({ start: Number(silStart.toFixed(2)), end: Number(t.toFixed(2)) });
        }
        silStart = null;
      }
    }
    if (silStart !== null && effectiveDuration - silStart >= 0.45) {
      silences.push({ start: Number(silStart.toFixed(2)), end: Number(effectiveDuration.toFixed(2)) });
    }

    // Fine-grained speech ranges for caption alignment (catches leading silence >= 0.12s & pauses >= 0.30s)
    const fineSilences: SilenceRegion[] = [];
    if (leadingSilenceEnd >= 0.12) {
      fineSilences.push({ start: 0, end: Number(leadingSilenceEnd.toFixed(2)) });
    }
    let fSilStart: number | null = null;
    for (let i = firstVoicedIdx; i < energies.length; i++) {
      const t = i * frameSec;
      if (energies[i] < speechThresh) {
        if (fSilStart === null) fSilStart = t;
      } else if (fSilStart !== null) {
        if (t - fSilStart >= 0.3) {
          fineSilences.push({ start: Number(fSilStart.toFixed(2)), end: Number(t.toFixed(2)) });
        }
        fSilStart = null;
      }
    }
    if (fSilStart !== null && effectiveDuration - fSilStart >= 0.25) {
      fineSilences.push({ start: Number(fSilStart.toFixed(2)), end: Number(effectiveDuration.toFixed(2)) });
    }

    const speechRanges: { start: number; end: number }[] = [];
    let cur = 0;
    for (const s of fineSilences) {
      if (s.start - cur >= 0.16) {
        speechRanges.push({ start: Number(cur.toFixed(2)), end: Number(s.start.toFixed(2)) });
      }
      cur = Math.max(cur, s.end);
    }
    if (effectiveDuration - cur >= 0.16) {
      speechRanges.push({ start: Number(cur.toFixed(2)), end: Number(effectiveDuration.toFixed(2)) });
    }

    const wavBytes = encodeWavMono16Bit(mono, sampleRate);
    return {
      base64: bytesToBase64(wavBytes),
      mimeType: 'audio/wav',
      duration: fullDur,
      analyzedDuration: effectiveDuration,
      silences,
      speechRanges,
    };
  } catch {
    return null;
  } finally {
    closeAudioCtxSafe(ctx);
  }
}

export interface TimedCaptionSegment {
  text: string;
  start: number;
  end: number;
}

export interface MediaTranscriptionResult {
  text: string;
  captions: TimedCaptionSegment[];
  segments: TimedCaptionSegment[];
  duration: number;
  silences: SilenceRegion[];
  speechRanges: { start: number; end: number }[];
  error: string | null;
  noAudio?: boolean;
}

export const GEMINI_API_KEY_STORAGE = 'GEMINI_API_KEY';
export const CAPTION_OFFSET_STORAGE = 'CAPTION_OFFSET_SEC';

export function getStoredCaptionOffset(): number {
  try {
    const raw = Number(localStorage.getItem(CAPTION_OFFSET_STORAGE) || '0');
    return Number.isFinite(raw) ? Math.max(-2, Math.min(2, Number(raw.toFixed(2)))) : 0;
  } catch {
    return 0;
  }
}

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
  const cleaned = raw
    .replace(/[\[(](?:موسيقى|تصفيق|صمت|عزف|ضوضاء|music|applause|silence|instrumental|laughter|noise)[\])]/gi, ' ')
    .replace(/[♪♫]+/g, ' ')
    .replace(/^["'«»]+|["'«»]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (
    !cleaned ||
    /^(\[.*\]|\(.*\)|لا يوجد كلام.*|لا يوجد أي كلام.*|فارغ|نص فارغ|بدون كلام|موسيقى فقط|موسيقى|تصفيق|صمت|music|applause|silence|instrumental)$/i.test(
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

function parseTimedTranscriptJson(
  raw: string
): { text: string; captions: TimedCaptionSegment[] } | null {
  const stripped = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();

  let parsedUnknown: unknown = null;
  // Support strict JSON Array ([{ start, end, text }]) as well as object wrappers ({ captions: [...] })
  try {
    parsedUnknown = JSON.parse(stripped);
  } catch {
    const arrMatch = stripped.match(/\[[\s\S]*\]/);
    const objMatch = stripped.match(/\{[\s\S]*\}/);
    const candidate =
      arrMatch && (!objMatch || (arrMatch.index ?? 0) < (objMatch.index ?? 0))
        ? arrMatch[0]
        : objMatch?.[0];
    if (!candidate) return null;
    try {
      parsedUnknown = JSON.parse(candidate);
    } catch {
      return null;
    }
  }

  let rawList: Array<{ text?: unknown; start?: unknown; end?: unknown }> = [];
  let rawText = '';

  if (Array.isArray(parsedUnknown)) {
    rawList = parsedUnknown as Array<{ text?: unknown; start?: unknown; end?: unknown }>;
  } else if (parsedUnknown && typeof parsedUnknown === 'object') {
    const parsed = parsedUnknown as {
      text?: unknown;
      captions?: Array<{ text?: unknown; start?: unknown; end?: unknown }>;
      segments?: Array<{ text?: unknown; start?: unknown; end?: unknown }>;
    };
    rawList = Array.isArray(parsed.captions)
      ? parsed.captions
      : Array.isArray(parsed.segments)
        ? parsed.segments
        : [];
    rawText = typeof parsed.text === 'string' ? cleanTranscriptReply(parsed.text) : '';
  } else {
    return null;
  }

  const captions: TimedCaptionSegment[] = [];
  for (const s of rawList) {
    const text = typeof s?.text === 'string' ? cleanTranscriptReply(s.text) : '';
    const start = Number(s?.start);
    const end = Number(s?.end);
    if (text && Number.isFinite(start) && Number.isFinite(end) && end > start + 0.05) {
      captions.push({
        text,
        start: Math.max(0, Number(start.toFixed(3))),
        end: Math.max(0, Number(end.toFixed(3))),
      });
    }
  }
  const joined = captions.map((s) => s.text).join(' ').trim();
  const text = rawText || joined;
  if (!text && captions.length === 0) return null;
  return { text, captions };
}

/**
 * Splits any overly long caption line (> maxWords) into balanced 1-3 word chunks
 * while proportionally preserving exact audio start/end timing.
 */
export function splitLongCaptionSegments(
  segments: TimedCaptionSegment[],
  maxWords = 3
): TimedCaptionSegment[] {
  const out: TimedCaptionSegment[] = [];
  for (const seg of segments) {
    const words = (seg.text || '').trim().split(/\s+/).filter(Boolean);
    if (!words.length) continue;
    const totalDur = Math.max(0.2, seg.end - seg.start);
    if (words.length <= maxWords) {
      out.push({
        text: words.join(' '),
        start: Number(seg.start.toFixed(3)),
        end: Number(seg.end.toFixed(3)),
      });
      continue;
    }

    const chunkCount = Math.ceil(words.length / maxWords);
    const baseSize = Math.floor(words.length / chunkCount);
    const remainder = words.length % chunkCount;
    const chunks: string[][] = [];
    let wCursor = 0;
    for (let i = 0; i < chunkCount; i++) {
      const sz = baseSize + (i < remainder ? 1 : 0);
      chunks.push(words.slice(wCursor, wCursor + sz));
      wCursor += sz;
    }

    const chunkWeights = chunks.map((ch) => Math.max(1, ch.join(' ').length));
    const totalWeight = chunkWeights.reduce((sum, w) => sum + w, 0);
    const span = Math.max(0.05, seg.end - seg.start);
    let cumWeight = 0;
    chunks.forEach((ch, idx) => {
      const cStart = Number((seg.start + (cumWeight / totalWeight) * span).toFixed(3));
      cumWeight += chunkWeights[idx];
      const isLast = idx === chunks.length - 1;
      const cEnd = Number(
        (isLast ? seg.end : seg.start + (cumWeight / totalWeight) * span).toFixed(3)
      );
      out.push({
        text: ch.join(' '),
        start: cStart,
        end: Math.max(Number((cStart + 0.05).toFixed(3)), cEnd),
      });
    });
  }
  return out;
}

/**
 * Groups consecutive timed words/slices into balanced 3-word slices (targetWords = 3),
 * preserving exact word 1 start and word 3 end timestamps, while starting a fresh slice
 * whenever a silence or instrumental break > maxGapSec (default 1.5s) separates two words.
 */
export function groupCaptionsIntoThreeWordSlices(
  segments: TimedCaptionSegment[],
  maxGapSec = 1.5,
  targetWords = 3
): TimedCaptionSegment[] {
  const sorted = [...segments]
    .filter(
      (s) =>
        s &&
        typeof s.text === 'string' &&
        s.text.trim().length > 0 &&
        Number.isFinite(s.start) &&
        Number.isFinite(s.end) &&
        s.end > s.start + 0.03
    )
    .sort((a, b) => a.start - b.start);

  if (!sorted.length) return [];

  const tokens: { text: string; start: number; end: number }[] = [];
  for (const seg of sorted) {
    const words = seg.text.trim().split(/\s+/).filter(Boolean);
    if (!words.length) continue;
    if (words.length === 1) {
      tokens.push({
        text: words[0],
        start: Number(seg.start.toFixed(3)),
        end: Number(Math.max(seg.start + 0.04, seg.end).toFixed(3)),
      });
      continue;
    }

    // If an incoming segment has > targetWords or needs token alignment, distribute weights accurately
    const weights = words.map((w) => Math.max(1, w.length));
    const totalW = weights.reduce((a, b) => a + b, 0);
    const span = Math.max(0.05, seg.end - seg.start);
    let cumW = 0;
    words.forEach((w, idx) => {
      const wStart = Number((seg.start + (cumW / totalW) * span).toFixed(3));
      cumW += weights[idx];
      const isLast = idx === words.length - 1;
      const wEnd = Number((isLast ? seg.end : seg.start + (cumW / totalW) * span).toFixed(3));
      tokens.push({
        text: w,
        start: wStart,
        end: Math.max(Number((wStart + 0.03).toFixed(3)), wEnd),
      });
    });
  }

  if (!tokens.length) return [];

  const grouped: TimedCaptionSegment[] = [];
  let bucket: { text: string; start: number; end: number }[] = [];

  const flushBucket = () => {
    if (!bucket.length) return;
    const start = Number(bucket[0].start.toFixed(3));
    const end = Number(Math.max(start + 0.08, bucket[bucket.length - 1].end).toFixed(3));
    grouped.push({
      text: bucket.map((b) => b.text).join(' '),
      start,
      end,
    });
    bucket = [];
  };

  for (const tok of tokens) {
    if (bucket.length > 0) {
      const prevEnd = bucket[bucket.length - 1].end;
      const gap = tok.start - prevEnd;
      if (gap > maxGapSec || bucket.length >= targetWords) {
        flushBucket();
      }
    }
    bucket.push(tok);
  }
  flushBucket();

  for (let i = 1; i < grouped.length; i++) {
    if (grouped[i - 1].end > grouped[i].start) {
      grouped[i - 1].end = Number(
        Math.max(grouped[i - 1].start + 0.05, grouped[i].start).toFixed(3)
      );
    }
  }
  return grouped;
}

/**
 * Merges existing timeline CaptionItem entries (e.g., 1-word slices) into consecutive 3-word
 * synced slices without changing audio timestamps or losing the leading item's visual styling.
 * Respects > maxGapSec (1.5s) pauses and never merges distinct vertical overlay zones (e.g., top hooks).
 */
export function mergeCaptionItemsIntoThreeWords<
  T extends { id: string; text: string; start: number; end: number; positionY?: number },
>(items: T[], maxGapSec = 1.5, targetWords = 3): T[] {
  const sorted = [...items]
    .filter((c) => c && typeof c.text === 'string' && c.text.trim().length > 0)
    .sort((a, b) => a.start - b.start);

  if (sorted.length <= 1) return sorted;

  interface WordToken {
    text: string;
    start: number;
    end: number;
    source: T;
  }

  const tokens: WordToken[] = [];
  for (const item of sorted) {
    const words = item.text.trim().split(/\s+/).filter(Boolean);
    if (!words.length) continue;
    if (words.length === 1) {
      tokens.push({
        text: words[0],
        start: Number(Math.max(0, item.start).toFixed(3)),
        end: Number(Math.max(item.start + 0.05, item.end).toFixed(3)),
        source: item,
      });
      continue;
    }
    const weights = words.map((w) => Math.max(1, w.length));
    const totalW = weights.reduce((a, b) => a + b, 0);
    const span = Math.max(0.05, item.end - item.start);
    let cumW = 0;
    words.forEach((w, idx) => {
      const wStart = Number((item.start + (cumW / totalW) * span).toFixed(3));
      cumW += weights[idx];
      const isLast = idx === words.length - 1;
      const wEnd = Number((isLast ? item.end : item.start + (cumW / totalW) * span).toFixed(3));
      tokens.push({
        text: w,
        start: wStart,
        end: Math.max(Number((wStart + 0.04).toFixed(3)), wEnd),
        source: item,
      });
    });
  }

  if (!tokens.length) return sorted;

  const out: T[] = [];
  let bucket: WordToken[] = [];

  const flushBucket = () => {
    if (!bucket.length) return;
    const head = bucket[0].source;
    const start = Number(bucket[0].start.toFixed(3));
    const end = Number(Math.max(start + 0.08, bucket[bucket.length - 1].end).toFixed(3));
    out.push({
      ...head,
      text: bucket.map((b) => b.text).join(' '),
      start,
      end,
    });
    bucket = [];
  };

  for (const tok of tokens) {
    if (bucket.length > 0) {
      const prev = bucket[bucket.length - 1];
      const gap = tok.start - prev.end;
      const prevY = prev.source.positionY ?? 82;
      const curY = tok.source.positionY ?? 82;
      const sameZone = Math.abs(prevY - curY) <= 18;
      if (!sameZone || gap > maxGapSec || bucket.length >= targetWords) {
        flushBucket();
      }
    }
    bucket.push(tok);
  }
  flushBucket();

  // Ensure unique IDs in case one multi-word item got subdivided into two groups
  const seenIds = new Set<string>();
  const deduped = out.map((item, idx) => {
    let nextId = item.id;
    if (seenIds.has(nextId)) {
      nextId = `${item.id}-g3-${idx}`;
    }
    seenIds.add(nextId);
    return nextId === item.id ? item : { ...item, id: nextId };
  });

  for (let i = 1; i < deduped.length; i++) {
    if (deduped[i - 1].end > deduped[i].start) {
      deduped[i - 1].end = Number(
        Math.max(deduped[i - 1].start + 0.05, deduped[i].start).toFixed(3)
      );
    }
  }
  return deduped;
}

/**
 * Bridges short gaps (< 2.5s) between consecutive timed segments so each slice
 * remains visible until 0.05s before the next slice starts, and guarantees a
 * comfortable minimum duration of at least 1.8s whenever space allows without overlapping.
 */
export function extendCaptionSegmentsSmartDuration(
  segments: TimedCaptionSegment[],
  totalDuration?: number,
  options?: {
    minDurationSec?: number;
    bridgeGapMaxSec?: number;
    tailPadSec?: number;
    maxLastDurationSec?: number;
    lastSpeechEndSec?: number;
  }
): TimedCaptionSegment[] {
  const minDur = options?.minDurationSec ?? 1.8;
  const bridgeGapMax = options?.bridgeGapMaxSec ?? 2.5;
  const tailPad = options?.tailPadSec ?? 0.05;
  const maxLastDur = options?.maxLastDurationSec ?? 2.5;

  const sorted = [...segments]
    .filter(
      (s) =>
        s &&
        typeof s.text === 'string' &&
        s.text.trim().length > 0 &&
        Number.isFinite(s.start) &&
        Number.isFinite(s.end)
    )
    .map((s) => ({
      text: s.text.trim(),
      start: Number(Math.max(0, s.start).toFixed(3)),
      end: Number(Math.max(s.start + 0.08, s.end).toFixed(3)),
    }))
    .sort((a, b) => a.start - b.start);

  if (!sorted.length) return [];

  const maxEndOverall =
    typeof totalDuration === 'number' && Number.isFinite(totalDuration) && totalDuration > 0.3
      ? totalDuration
      : Math.max(...sorted.map((s) => Math.max(s.end, s.start + minDur)));

  const speechTail =
    typeof options?.lastSpeechEndSec === 'number' && Number.isFinite(options.lastSpeechEndSec)
      ? options.lastSpeechEndSec + 0.08
      : maxEndOverall;

  const out = sorted.map((s) => ({ ...s }));
  for (let i = 0; i < out.length; i++) {
    const cur = out[i];
    const next = i < out.length - 1 ? out[i + 1] : null;
    if (next) {
      const hardCap = Number(Math.max(cur.start + 0.08, next.start - tailPad).toFixed(3));
      const gap = next.start - cur.end;
      if (gap > 0 && gap < bridgeGapMax) {
        cur.end = Math.max(cur.end, hardCap);
      }
      if (cur.end - cur.start < minDur) {
        const desired = Number((cur.start + minDur).toFixed(3));
        cur.end = Math.min(hardCap, Math.max(cur.end, desired));
      }
      cur.end = Number(Math.min(hardCap, Math.max(cur.start + 0.08, cur.end)).toFixed(3));
    } else {
      // End the final caption right when the last spoken word ends (max 2.5s), never extending onto a silent closing logo screen
      const lastHardCap = Number(
        Math.min(maxEndOverall, speechTail, cur.start + maxLastDur).toFixed(3)
      );
      cur.end = Number(Math.min(lastHardCap, Math.max(cur.start + 0.08, cur.end)).toFixed(3));
    }
  }
  return out;
}

/**
 * Extends timeline CaptionItem durations for singing & slow pacing:
 * bridges gaps < 2.5s cleanly up to (next.start - 0.05s) within the same vertical zone
 * and applies a minimum readable display duration of 1.8s without stretching the final
 * caption beyond the end of speech / max 2.5s into a silent closing logo screen.
 */
export function extendCaptionItemsForSinging<
  T extends { id: string; text: string; start: number; end: number; positionY?: number },
>(
  items: T[],
  totalDuration?: number,
  options?: {
    minDurationSec?: number;
    bridgeGapMaxSec?: number;
    tailPadSec?: number;
    maxLastDurationSec?: number;
  }
): T[] {
  if (!items.length) return [];
  const minDur = options?.minDurationSec ?? 1.8;
  const bridgeGapMax = options?.bridgeGapMaxSec ?? 2.5;
  const tailPad = options?.tailPadSec ?? 0.05;
  const maxLastDur = options?.maxLastDurationSec ?? 2.5;

  const sorted = [...items].sort((a, b) => a.start - b.start);
  const maxEndOverall =
    typeof totalDuration === 'number' && Number.isFinite(totalDuration) && totalDuration > 0.3
      ? totalDuration
      : Math.max(...sorted.map((s) => Math.max(s.end, s.start + minDur)));

  const out = sorted.map((item) => ({ ...item }));

  for (let i = 0; i < out.length; i++) {
    const cur = out[i];
    if (cur.id.startsWith('ai-hook-') || cur.id.startsWith('ai-cta-')) {
      continue;
    }
    const curY = cur.positionY ?? 82;
    let nextSameZone: (typeof out)[number] | null = null;
    for (let j = i + 1; j < out.length; j++) {
      const cand = out[j];
      if (cand.id.startsWith('ai-hook-') || cand.id.startsWith('ai-cta-')) continue;
      const candY = cand.positionY ?? 82;
      if (Math.abs(curY - candY) <= 18) {
        nextSameZone = cand;
        break;
      }
    }

    if (nextSameZone) {
      const hardCap = Number(Math.max(cur.start + 0.08, nextSameZone.start - tailPad).toFixed(3));
      let nextEnd = cur.end;
      const gap = nextSameZone.start - cur.end;
      if (gap > 0 && gap < bridgeGapMax) {
        nextEnd = Math.max(nextEnd, hardCap);
      }
      if (nextEnd - cur.start < minDur) {
        const desired = Number((cur.start + minDur).toFixed(3));
        nextEnd = Math.min(hardCap, Math.max(nextEnd, desired));
      }
      cur.end = Number(Math.min(hardCap, Math.max(cur.start + 0.08, nextEnd)).toFixed(3));
    } else {
      const lastHardCap = Number(Math.min(maxEndOverall, cur.start + maxLastDur).toFixed(3));
      cur.end = Number(Math.min(lastHardCap, Math.max(cur.start + 0.08, cur.end)).toFixed(3));
    }
  }

  return out;
}

/**
 * Splits caption items strictly into 1-3 word chunks (never 4+ words)
 * with proportionally weighted non-overlapping start/end timestamps derived
 * directly from each segment's actual (end - start) span.
 */
export function splitCaptionItemsForWordPop<
  T extends { id: string; text: string; start: number; end: number },
>(items: T[], maxWords = 3, targetMaxDur = 1.9): T[] {
  const out: T[] = [];
  const sorted = [...items].sort((a, b) => a.start - b.start);

  for (const item of sorted) {
    const words = (item.text || '').trim().split(/\s+/).filter(Boolean);
    const totalDur = Math.max(0.05, item.end - item.start);
    if (!words.length) continue;

    const minChunksForWords = Math.ceil(words.length / maxWords);
    const minChunksForDur = words.length >= 4 && totalDur > targetMaxDur + 0.35 ? Math.ceil(totalDur / targetMaxDur) : 1;
    const chunkCount = Math.min(words.length, Math.max(minChunksForWords, minChunksForDur));

    if (chunkCount <= 1 || words.length <= 2) {
      out.push({
        ...item,
        text: words.join(' '),
        start: Number(item.start.toFixed(3)),
        end: Number(item.end.toFixed(3)),
      });
      continue;
    }

    const baseSize = Math.floor(words.length / chunkCount);
    const remainder = words.length % chunkCount;
    const chunks: string[][] = [];
    let wCursor = 0;
    for (let i = 0; i < chunkCount; i++) {
      const sz = baseSize + (i < remainder ? 1 : 0);
      const slice = words.slice(wCursor, wCursor + sz);
      if (slice.length) chunks.push(slice);
      wCursor += sz;
    }

    const chunkWeights = chunks.map((ch) => Math.max(1, ch.join(' ').length));
    const totalWeight = chunkWeights.reduce((sum, w) => sum + w, 0);
    let cumWeight = 0;
    chunks.forEach((ch, idx) => {
      const cStart = Number((item.start + (cumWeight / totalWeight) * totalDur).toFixed(3));
      cumWeight += chunkWeights[idx];
      const isLast = idx === chunks.length - 1;
      const cEnd = Number(
        (isLast ? item.end : item.start + (cumWeight / totalWeight) * totalDur).toFixed(3)
      );
      out.push({
        ...item,
        id: idx === 0 ? item.id : `${item.id}-wp-${idx}`,
        text: ch.join(' '),
        start: cStart,
        end: Math.max(Number((cStart + 0.05).toFixed(3)), cEnd),
      });
    });
  }

  for (let i = 1; i < out.length; i++) {
    const prev = out[i - 1];
    const cur = out[i];
    if (cur.start < prev.end) {
      prev.end = Number(Math.max(prev.start + 0.05, cur.start).toFixed(3));
    }
  }
  return out;
}

/**
 * Snaps caption timestamps to detected active speechRanges so captions NEVER appear
 * during leading silence or jump early inside pauses between spoken phrases.
 */
export function alignCaptionsToSpeechRanges(
  segments: TimedCaptionSegment[],
  speechRanges?: { start: number; end: number }[],
  totalDuration?: number,
  options?: { isLyrics?: boolean }
): TimedCaptionSegment[] {
  const validSegs = segments
    .filter(
      (s) =>
        s &&
        typeof s.text === 'string' &&
        s.text.trim().length > 0 &&
        Number.isFinite(s.start) &&
        Number.isFinite(s.end) &&
        s.end > s.start + 0.05
    )
    .map((s) => ({
      text: s.text.trim(),
      start: Math.max(0, s.start),
      end: Math.max(s.start + 0.1, s.end),
    }))
    .sort((a, b) => a.start - b.start);

  if (!validSegs.length) return [];

  const maxDur =
    typeof totalDuration === 'number' && totalDuration > 0.3
      ? totalDuration
      : Math.max(...validSegs.map((s) => s.end)) + 0.25;

  const isLyrics = Boolean(options?.isLyrics);

  const validRanges = isLyrics
    ? []
    : (speechRanges || [])
        .filter(
          (r) =>
            Number.isFinite(r.start) &&
            Number.isFinite(r.end) &&
            r.end > r.start + 0.12 &&
            r.start < maxDur
        )
        .map((r) => ({
          start: Math.max(0, r.start),
          end: Math.min(maxDur, r.end),
        }))
        .sort((a, b) => a.start - b.start);

  if (!validRanges.length) {
    // Clamp strictly within [0, maxDur] and prevent literal overlap only
    // (In Lyrics Mode, this preserves Gemini 2.5 Flash's exact vocal onset & sustained vocal end
    // while leaving instrumental pauses completely caption-free.)
    const clamped: TimedCaptionSegment[] = [];
    for (let i = 0; i < validSegs.length; i++) {
      const cur = { ...validSegs[i] };
      cur.start = Math.max(0, Math.min(maxDur - 0.05, cur.start));
      cur.end = Math.max(cur.start + 0.08, Math.min(maxDur, cur.end));
      if (clamped.length > 0 && clamped[clamped.length - 1].end > cur.start) {
        clamped[clamped.length - 1].end = Number(
          Math.max(clamped[clamped.length - 1].start + 0.05, cur.start).toFixed(3)
        );
      }
      clamped.push({
        text: cur.text,
        start: Number(cur.start.toFixed(3)),
        end: Number(cur.end.toFixed(3)),
      });
    }
    return extendCaptionSegmentsSmartDuration(
      groupCaptionsIntoThreeWordSlices(clamped, 1.5, 3),
      maxDur,
      { maxLastDurationSec: 2.5 }
    );
  }

  const firstSpeechStart = validRanges[0].start;
  const lastSpeechEnd = validRanges[validRanges.length - 1].end;

  const aligned: TimedCaptionSegment[] = validSegs.map((seg) => {
    let start = seg.start;
    let end = seg.end;
    const origDur = Math.max(0.08, end - start);

    // 1. Only snap forward if caption literally starts inside leading silence before real speech onset
    if (start < firstSpeechStart - 0.02) {
      start = firstSpeechStart;
      if (end < start + origDur * 0.75) {
        end = Math.min(maxDur, start + origDur);
      }
    }

    // 2. If start lands inside an internal silence gap, snap forward to the next speech onset
    //    so words never pop onto the screen early during a pause.
    const containing = validRanges.find((r) => start >= r.start - 0.02 && start <= r.end + 0.02);
    if (!containing) {
      const nextRange = validRanges.find((r) => r.start > start);
      if (nextRange && end > nextRange.start + 0.04) {
        start = nextRange.start;
        if (end < start + 0.08) {
          end = Math.min(nextRange.end, start + origDur);
        }
      }
    }

    // 3. Keep end strictly inside active audio bounds without bleeding onto silent closing logo screen
    const hardEnd = Math.min(maxDur, lastSpeechEnd + 0.08);
    end = Math.min(hardEnd, Math.max(start + 0.08, end));

    return {
      text: seg.text,
      start: Number(Math.max(0, start).toFixed(3)),
      end: Number(Math.max(start + 0.08, end).toFixed(3)),
    };
  });

  // 4. Preserve Gemini's exact spoken timestamps; only prevent literal overlap
  for (let i = 1; i < aligned.length; i++) {
    const prev = aligned[i - 1];
    const cur = aligned[i];
    if (cur.start < prev.start) {
      cur.start = prev.start;
    }
    if (prev.end > cur.start) {
      prev.end = Number(Math.max(prev.start + 0.05, cur.start).toFixed(3));
    }
    if (cur.end < cur.start + 0.05) {
      cur.end = Number(Math.min(maxDur, cur.start + 0.08).toFixed(3));
    }
  }

  // 5. Group consecutive words into 3-word slices, bridge < 2.5s internal gaps, and cap final caption at speech end (<= 2.5s)
  return extendCaptionSegmentsSmartDuration(
    groupCaptionsIntoThreeWordSlices(aligned, 1.5, 3),
    maxDur,
    { maxLastDurationSec: 2.5, lastSpeechEndSec: lastSpeechEnd }
  );
}

const TIMED_TRANSCRIPT_SCHEMA = {
  type: 'array',
  items: {
    type: 'object',
    properties: {
      start: { type: 'number' },
      end: { type: 'number' },
      text: { type: 'string' },
    },
    required: ['start', 'end', 'text'],
  },
};

export type CaptionDialectMode =
  | 'auto'
  | 'msa'
  | 'levantine'
  | 'egyptian'
  | 'gulf'
  | 'lyrics';

export interface CaptionDialectOption {
  id: CaptionDialectMode;
  labelAr: string;
  labelEn: string;
}

export const CAPTION_DIALECT_OPTIONS: CaptionDialectOption[] = [
  { id: 'auto', labelAr: 'تلقائي (Auto-detect)', labelEn: 'Auto-detect' },
  { id: 'msa', labelAr: 'عربية فصحى', labelEn: 'Modern Standard Arabic' },
  { id: 'levantine', labelAr: 'لهجة شامية / لبنانية', labelEn: 'Levantine / Lebanese' },
  { id: 'egyptian', labelAr: 'لهجة مصرية', labelEn: 'Egyptian' },
  { id: 'gulf', labelAr: 'لهجة خليجية', labelEn: 'Gulf' },
  { id: 'lyrics', labelAr: 'كلمات أغنية (Lyrics)', labelEn: 'Song Lyrics' },
];

const ARABIC_SLOW_SINGING_PACING_RULE =
  'هذا المقطع قد يحتوي على غناء أو إلقاء بطيء مع مدّ في الحروف وفواصل موسيقية. لا تكدّس التوقيتات في أول الفيديو؛ التزم بالوقت الفعلي الدقيق بالثواني من بداية الملف الصوتي (0:00) حتى نهايته، واجعل نهاية كل شريحة (end) تمتد حتى ينتهي نطق ومدّ الكلمة الثالثة فعلياً.';

const EN_SLOW_SINGING_PACING_RULE =
  'This clip may contain slow singing or deliberate delivery with sustained vowels and musical pauses. NEVER crowd timestamps at the start of the video; follow exact real-world seconds from 0:00 to the end of the audio, and extend each slice end until pronunciation and vocal sustain of the 3rd word actually finish.';

const ARABIC_NO_HALLUCINATION_RULE =
  'فرّغ الكلام البشري المنطوق بوضوح فقط. إذا كان هناك مقطع يحتوي على موسيقى فقط أو تصفيق أو صمت بدون صوت متحدث، لا تكتب أي نص ولا تؤلف عبارات من عندك.';

const EN_NO_HALLUCINATION_RULE =
  'Transcribe clearly spoken human speech ONLY. If any section contains only music, applause, or silence without a speaker, write zero text and NEVER fabricate phrases.';

const ARABIC_FINAL_CAPTION_END_RULE =
  'اجعل نهاية (end) آخر شريحة ترجمة تنتهي فور انتهاء نطق الكلمة الأخيرة (بحد أقصى 2.5 ثانية) ولا تمتد حتى نهاية شاشة الشعار الختامي الصامتة.';

const EN_FINAL_CAPTION_END_RULE =
  'End the final caption slice (end) immediately when the last spoken word finishes (maximum 2.5 seconds duration) and NEVER extend it across a silent closing logo screen.';

const ARABIC_TRANSCRIPTION_SYSTEM_PROMPT =
  `أنت خبير تفريغ صوتي عربي محترف. ${ARABIC_NO_HALLUCINATION_RULE} افهم اللهجات العربية (الشامية، المصرية، الخليجية، الفصحى) وصحّح الأخطاء الإملائية. ${ARABIC_SLOW_SINGING_PACING_RULE} ${ARABIC_FINAL_CAPTION_END_RULE} قسّم الكلام إلى شرائح متصلة تتكون كل شريحة من 3 كلمات متتالية معاً في سطر واحد (وليس كلمة واحدة منفصلة في كل شريحة)، إلا إذا وُجد فاصل صمت أطول من 1.5 ثانية فابدأ شريحة جديدة بعد الفاصل. أرجع النتيجة بصيغة JSON Array تحتوي على start و end بالثواني بدقة أجزاء الثانية مطابقة تماماً لبداية الكلمة الأولى ونهاية نطق الكلمة الثالثة.`;

function getDialectHint(dialect: CaptionDialectMode, isAr: boolean): string {
  switch (dialect) {
    case 'msa':
      return isAr
        ? 'اللغة المستهدفة: العربية الفصحى. دقّق في الهمزات والتاء المربوطة والهاء وعلامات الترقيم، وصحّح الأخطاء الإملائية مع إبقاء الصياغة مطابقة لما نُطق.'
        : 'Target language: Modern Standard Arabic (MSA). Ensure accurate hamza, spelling, and punctuation matching spoken words.';
    case 'levantine':
      return isAr
        ? 'اللهجة المستهدفة: شامية / لبنانية. حافظ على المفردات الشامية/اللبنانية المنطوقة كما هي دون تحويلها إلى الفصحى، مع تصحيح الإملاء فقط.'
        : 'Target dialect: Levantine / Lebanese Arabic. Preserve natural spoken phrasing faithfully without converting to MSA; fix spelling only.';
    case 'egyptian':
      return isAr
        ? 'اللهجة المستهدفة: مصرية. حافظ على الكلمات المصرية المنطوقة كما هي دون تحويلها إلى الفصحى، مع تصحيح الإملاء فقط.'
        : 'Target dialect: Egyptian Arabic. Preserve natural spoken phrasing faithfully without converting to MSA; fix spelling only.';
    case 'gulf':
      return isAr
        ? 'اللهجة المستهدفة: خليجية. حافظ على المفردات الخليجية المنطوقة كما هي دون تحويلها إلى الفصحى، مع تصحيح الإملاء فقط.'
        : 'Target dialect: Gulf Arabic. Preserve natural spoken phrasing faithfully without converting to MSA; fix spelling only.';
    case 'lyrics':
      return isAr
        ? `وضع تفريغ كلمات الأغاني الذكي (Lyrics Mode Sync): ${ARABIC_NO_HALLUCINATION_RULE} ${ARABIC_SLOW_SINGING_PACING_RULE} استمع بدقة متناهية لغناء المطرب فوق الآلات الموسيقية. اكتشف فترات الموسيقى الصامتة والفواصل والمقدمات والانتقالات الخالية من الغناء (Instrumental Pauses) ولا تضع أي شرائح ترجمة أثناء الموسيقى فقط مطلقاً. اجمع كل 3 كلمات مغناة متتالية في شريحة واحدة (ما لم يفصل بينها فاصل موسيقي > 1.5 ثانية)، بحيث يطابق start بداية غناء الكلمة الأولى ويمتد end لنهاية مدّ الصوت في الكلمة الثالثة فقط.`
        : `Smart Lyrics Mode Sync: ${EN_NO_HALLUCINATION_RULE} ${EN_SLOW_SINGING_PACING_RULE} Focus carefully on sung vocals over background instruments. Accurately detect pure instrumental pauses (intros, interludes, solos, outros with no singing) and NEVER place any caption slice during instrumental-only music. Group every 3 consecutive sung words into one line (unless separated by a >1.5s instrumental pause), locking start to the first word onset and extending end across sustained singing notes until the 3rd word finishes.`;
    case 'auto':
    default:
      return isAr
        ? `اكتشف اللغة أو اللهجة تلقائياً (فصحى، مصرية، شامية/لبنانية، خليجية، إنجليزية، أو أغنية). ${ARABIC_NO_HALLUCINATION_RULE} ${ARABIC_SLOW_SINGING_PACING_RULE}`
        : `Auto-detect the language or Arabic dialect (MSA, Egyptian, Levantine, Gulf, English, or song lyrics). ${EN_NO_HALLUCINATION_RULE} ${EN_SLOW_SINGING_PACING_RULE}`;
  }
}

function buildTranscriptionSystemPrompt(
  isAr: boolean,
  dialect: CaptionDialectMode,
  contextHint?: string
): string {
  const base = isAr
    ? ARABIC_TRANSCRIPTION_SYSTEM_PROMPT
    : `You are an expert audio transcriptionist. ${EN_NO_HALLUCINATION_RULE} Fix spelling errors, understand Arabic dialects (Levantine, Egyptian, Gulf, MSA). ${EN_SLOW_SINGING_PACING_RULE} ${EN_FINAL_CAPTION_END_RULE} STRICT MANDATORY RULE: group consecutive words into balanced 3-word phrases per slice (NOT single words one by one, and NEVER 4+ words), splitting before any silence or instrumental pause > 1.5s, where start equals word 1 onset and end equals word 3 offset. Return strictly a JSON Array of objects containing: start (seconds), end (seconds), text.`;
  const cleanCtx = (contextHint || '').trim();
  const ctxLine = cleanCtx
    ? isAr
      ? `\nتلميح السياق / موضوع الفيديو والكلمات المفتاحية (لضمان صحة الأسماء والمصطلحات): ${cleanCtx}`
      : `\nVideo context / keywords hint (for accurate spelling of names and terms): ${cleanCtx}`
    : '';
  return `${base}\n${getDialectHint(dialect, isAr)}${ctxLine}`;
}

function buildTimedTranscriptPrompt(
  isAr: boolean,
  durationSec: number,
  speechRanges: { start: number; end: number }[],
  dialect: CaptionDialectMode = 'auto',
  contextHint?: string
): string {
  const durHint = durationSec > 0.3 ? ` (المدة الكلية للصوت: ${durationSec.toFixed(2)} ثانية)` : '';
  const durHintEn = durationSec > 0.3 ? ` (total audio duration: ${durationSec.toFixed(2)} seconds)` : '';
  const isLyrics = dialect === 'lyrics';
  // In Lyrics Mode, raw RMS speechRanges include instrumental-only drums/music, so omit them
  // and let Gemini 2.5 Flash isolate vocal entries vs instrumental pauses directly by ear.
  const rangesHint =
    !isLyrics && speechRanges.length > 0
      ? `\nDetected active voice energy windows (seconds): ${speechRanges
          .slice(0, 28)
          .map((r) => `[${r.start.toFixed(2)}-${r.end.toFixed(2)}]`)
          .join(', ')}. Align start and end timestamps precisely to these spoken onset/offset windows so there is zero delay and zero caption during silence.`
      : '';
  const lyricsRulesAr = isLyrics
    ? `\nقواعد وضع الأغاني الإلزامية (Lyrics Mode Sync):
- اكتشف جميع فترات الموسيقى الصامتة والفواصل والمقدمات بدون غناء (Instrumental Pauses) واتركها فارغة تماماً بدون أي شرائح.
- اربط start باللحظة الدقيقة لبدء غناء المطرب فقط (لا تبدأ مع العزف قبل صوته).
- مدّد وقت النهاية (end) لكل شريحة ليغطي كامل مدّ الصوت في الغناء والنبرة الممدودة (Vocal Sustain) ولا تقص الشريحة قبل انقطاع صوت المطرب.`
    : '';
  const lyricsRulesEn = isLyrics
    ? `\nMandatory Song Lyrics Sync Rules:
- Detect all instrumental-only intros, interludes, solos, and pauses with zero singing and emit NO captions during them.
- Anchor start precisely to vocal onset when the singer starts singing (never during music-only lead-in).
- Extend end smoothly across sustained vocals and held notes until singing stops or breathes.`
    : '';
  const dialectLine = getDialectHint(dialect, isAr);
  const cleanCtx = (contextHint || '').trim();
  const ctxLine = cleanCtx
    ? isAr
      ? `\nموضوع الفيديو / كلمات مفتاحية: ${cleanCtx}`
      : `\nContext / keywords hint: ${cleanCtx}`
    : '';

  if (isAr) {
    return `${ARABIC_TRANSCRIPTION_SYSTEM_PROMPT}${durHint}
${dialectLine}${ctxLine}${lyricsRulesAr}
تعليمات التوقيت الإلزامية:
- ${ARABIC_NO_HALLUCINATION_RULE}
- ${ARABIC_FINAL_CAPTION_END_RULE}
- ${ARABIC_SLOW_SINGING_PACING_RULE}
- أرجع النتيجة حصراً بصيغة JSON Array مثل: [{"start": 0.45, "end": 2.35, "text": "اليوم راح نتعلم"}].
- اجمع كل 3 كلمات متتالية معاً في شريحة واحدة (لا تُخرج كلمة واحدة منفردة لكل شريحة إلا قبل فاصل صمت > 1.5 ثانية أو في نهاية المقطع).
- طابِق start و end بالثواني وأجزاء الثانية بدقة متناهية عبر كامل مدة الصوت من 0:00 حتى نهايته بحيث start = بداية الكلمة الأولى و end = نهاية مدّ ونطق الكلمة الثالثة.
- ممنوع البدء من 0.0 إذا كان هناك صمت أو مقدمة موسيقية قبل أول كلمة.
- إذا لم يوجد أي كلام منطوق أو مغنى أرجع مصفوفة فارغة [].${rangesHint}`;
  }

  return `Listen carefully to this audio file${durHintEn} and return strictly a JSON Array of { start, end, text } objects.
${dialectLine}${ctxLine}${lyricsRulesEn}
Timing requirements:
- ${EN_NO_HALLUCINATION_RULE}
- ${EN_FINAL_CAPTION_END_RULE}
- ${EN_SLOW_SINGING_PACING_RULE}
- Return strictly JSON Array format: [{"start": 0.45, "end": 2.35, "text": "Welcome back everyone"}].
- Group every 3 consecutive words into ONE slice (never 1 word per slice unless separated by a silence/instrumental pause > 1.5s; never 4+ words), verbatim with zero fabricated words.
- Match start to word 1 onset and end to the full completion/sustain of word 3 across the entire audio duration (0:00 to end), never bunching timestamps early.
- Do NOT start at 0.0 if there is leading silence or music before voice begins.
- Non-overlapping chronological order. If zero speech/vocals, return [].${rangesHint}`;
}

function isFatalGeminiAuthOrQuotaError(status: number, error: string | null): boolean {
  return (
    status === 403 ||
    status === 429 ||
    (error || '').includes('API_KEY_INVALID')
  );
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

/**
 * High-precision Gemini 2.5 Flash audio transcriber:
 * 1) Extracts crisp 16kHz Mono WAV via OfflineAudioContext (+ 80Hz high-pass clarity filter) + 50ms voice windows.
 * 2) Sends inlineData Base64 directly to gemini-2.5-flash with user API key (or server /api/ai/photo-video-transcribe if no client key is stored).
 * 3) Aligns returned JSON Array [{ start, end, text }] cleanly to real speech onsets/offsets with zero delay.
 */
export async function transcribeMediaUrl(
  url: string,
  locale: 'ar' | 'en',
  onStatus?: (msg: string) => void,
  apiKeyOverride?: string,
  dialect: CaptionDialectMode = 'auto',
  keptRanges?: { start: number; end: number }[],
  contextHint?: string
): Promise<MediaTranscriptionResult & { alignedToKeptRanges?: boolean }> {
  const isAr = locale === 'ar';
  let silences: SilenceRegion[] = [];
  let speechRanges: { start: number; end: number }[] = [];
  let duration = 0;
  let lastError: string | null = null;

  const key = (apiKeyOverride ?? getStoredGeminiApiKey()).trim();
  const cleanCtx = (contextHint || '').trim();
  const systemInstruction = buildTranscriptionSystemPrompt(isAr, dialect, cleanCtx);
  const dialectLine = getDialectHint(dialect, isAr);
  const promptPlainFallback = isAr
    ? `${ARABIC_TRANSCRIPTION_SYSTEM_PROMPT}\n${dialectLine}${cleanCtx ? `\nموضوع الفيديو / كلمات مفتاحية: ${cleanCtx}` : ''}\n${ARABIC_NO_HALLUCINATION_RULE} أخرج النص المفرّغ فقط دون أي مقدمات أو شرح.`
    : `${systemInstruction}\n${EN_NO_HALLUCINATION_RULE} Output only the transcribed text.`;

  const tryServerTranscribe = async (
    audioBytes: Uint8Array | Blob,
    contentType: string,
    durHint: number
  ): Promise<MediaTranscriptionResult | null> => {
    try {
      const qs = new URLSearchParams({
        locale,
        dialect,
      });
      if (cleanCtx) qs.set('contextHint', cleanCtx);
      const res = await fetch(`/api/ai/photo-video-transcribe?${qs.toString()}`, {
        method: 'POST',
        headers: { 'Content-Type': contentType || 'audio/wav' },
        body: audioBytes as BodyInit,
      });
      if (!res.ok) {
        const errJson = (await res.json().catch(() => null)) as { error?: string } | null;
        lastError = errJson?.error || (isAr ? `تعذّر تفريغ الصوت (${res.status}).` : `Transcription failed (${res.status}).`);
        return null;
      }
      const data = (await res.json()) as {
        text?: string;
        captions?: TimedCaptionSegment[];
        duration?: number;
        silences?: SilenceRegion[];
        speechRanges?: { start: number; end: number }[];
        noAudio?: boolean;
      };
      const effDur = data.duration && data.duration > 0.3 ? data.duration : durHint;
      const effRanges =
        Array.isArray(data.speechRanges) && data.speechRanges.length > 0
          ? data.speechRanges
          : speechRanges;
      const effSilences =
        Array.isArray(data.silences) && data.silences.length > 0 ? data.silences : silences;
      if (data.noAudio || (!data.captions?.length && !data.text?.trim())) {
        return {
          text: '',
          captions: [],
          segments: [],
          duration: effDur,
          silences: effSilences,
          speechRanges: effRanges,
          error: isAr
            ? 'لم يتم رصد كلام واضح داخل الفيديو.'
            : 'No clear speech detected in this video.',
        };
      }
      const aligned =
        Array.isArray(data.captions) && data.captions.length > 0
          ? alignCaptionsToSpeechRanges(data.captions, effRanges, effDur, {
              isLyrics: dialect === 'lyrics',
            })
          : buildCaptionSegmentsFromTranscript(data.text || '', effDur, effRanges, 3);
      return {
        text: data.text || aligned.map((c) => c.text).join(' ').trim(),
        captions: aligned,
        segments: aligned,
        duration: effDur,
        silences: effSilences,
        speechRanges: effRanges,
        error: null,
      };
    } catch (e) {
      lastError = (e as Error)?.message || (isAr ? 'تعذّر الاتصال بخادم التفريغ.' : 'Server connection error.');
      return null;
    }
  };

  const timedModels = ['gemini-2.5-flash', 'gemini-3.5-flash-lite'] as const;

  const runTimedTranscription = async (
    mediaPart: { type: 'audio' | 'video'; data: string; mime_type: string },
    promptText: string,
    timeoutMs: number
  ): Promise<MediaTranscriptionResult | null> => {
    for (let i = 0; i < timedModels.length; i++) {
      const model = timedModels[i];
      if (i > 0) {
        onStatus?.(
          isAr
            ? 'جاري تجربة المحرك الاحتياطي لتفريغ الصوت بدقة…'
            : 'Trying fallback transcription model…'
        );
      }
      const timedRes = await callGeminiInteractionDirect(
        key,
        {
          model,
          system_instruction: systemInstruction,
          input: [mediaPart, { type: 'text', text: promptText }],
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: TIMED_TRANSCRIPT_SCHEMA,
          },
          store: false,
        },
        timeoutMs
      );

      if (timedRes.ok && timedRes.data) {
        const parsed = parseTimedTranscriptJson(extractInteractionText(timedRes.data));
        if (parsed && (parsed.captions.length > 0 || parsed.text)) {
          const inferredDur =
            duration > 0.3
              ? duration
              : parsed.captions.length > 0
                ? Math.max(...parsed.captions.map((s) => s.end))
                : 0;
          const aligned =
            parsed.captions.length > 0
              ? alignCaptionsToSpeechRanges(parsed.captions, speechRanges, inferredDur, {
                  isLyrics: dialect === 'lyrics',
                })
              : buildCaptionSegmentsFromTranscript(parsed.text, inferredDur, speechRanges, 3);
          return {
            text: parsed.text,
            captions: aligned,
            segments: aligned,
            duration: inferredDur,
            silences,
            speechRanges,
            error: null,
          };
        }
        // Valid empty reply from model
        return {
          text: '',
          captions: [],
          segments: [],
          duration,
          silences,
          speechRanges,
          error: isAr
            ? 'لم يتم رصد كلام واضح داخل الفيديو.'
            : 'No clear speech detected in this video.',
        };
      }

      if (isFatalGeminiAuthOrQuotaError(timedRes.status, timedRes.error)) {
        return {
          text: '',
          captions: [],
          segments: [],
          duration,
          silences,
          speechRanges,
          error: formatGeminiRestError(timedRes.error, timedRes.status, isAr),
        };
      }

      lastError = formatGeminiRestError(timedRes.error, timedRes.status, isAr);
    }
    return null;
  };

  try {
    // Tier 1: compact browser WAV (fastest & yields accurate 50ms waveform speechRanges!)
    onStatus?.(
      isAr
        ? 'جاري استخراج الصوت وإرساله إلى Gemini 2.5 Flash لتفريغ الكلمات…'
        : 'Extracting audio and analyzing speech with Gemini 2.5 Flash…'
    );
    const extracted = await extractAudioForTranscription(url, 95, keptRanges);
    const alignedToKeptRanges = Boolean(keptRanges && keptRanges.length > 0 && extracted);
    if (extracted) {
      silences = extracted.silences;
      speechRanges = extracted.speechRanges;
      duration = extracted.analyzedDuration || extracted.duration || 0;

      if (extracted.base64) {
        if (!key) {
          onStatus?.(
            isAr
              ? 'جاري التفريغ السمعي الدقيق عبر Gemini 2.5 Flash…'
              : 'Transcribing audio accurately with Gemini 2.5 Flash…'
          );
          const srvRes = await tryServerTranscribe(
            base64ToBytes(extracted.base64),
            extracted.mimeType,
            duration
          );
          if (srvRes) return { ...srvRes, alignedToKeptRanges };
        } else {
          const timedPrompt = buildTimedTranscriptPrompt(
            isAr,
            duration,
            speechRanges,
            dialect,
            cleanCtx
          );

          const timedResult = await runTimedTranscription(
            { type: 'audio', data: extracted.base64, mime_type: extracted.mimeType },
            timedPrompt,
            65000
          );
          if (timedResult && (timedResult.captions.length > 0 || timedResult.error)) {
            if (timedResult.captions.length > 0) {
              return { ...timedResult, alignedToKeptRanges };
            }
            if (
              timedResult.error &&
              !timedResult.error.includes('لم يتم رصد') &&
              !timedResult.error.includes('No clear speech')
            ) {
              return { ...timedResult, alignedToKeptRanges };
            }
          }
        }

        // Secondary on same compact WAV: dedicated speech model (plain text fallback only if JSON fails)
        if (key) {
          const primaryPlain = await callGeminiInteractionDirect(
            key,
            {
              model: 'gemini-3.5-transcribe',
              system_instruction: systemInstruction,
              input: [
                { type: 'audio', data: extracted.base64, mime_type: extracted.mimeType },
                { type: 'text', text: promptPlainFallback },
              ],
              store: false,
            },
            55000
          );
          if (primaryPlain.ok && primaryPlain.data) {
            const text = cleanTranscriptReply(extractInteractionText(primaryPlain.data));
            if (text) {
              const fallbackCaps = buildCaptionSegmentsFromTranscript(text, duration, speechRanges, 3);
              return {
                text,
                captions: fallbackCaps,
                segments: fallbackCaps,
                duration,
                silences,
                speechRanges,
                error: null,
              };
            }
            return {
              text: '',
              captions: [],
              segments: [],
              duration,
              silences,
              speechRanges,
              error: isAr
                ? 'لم يتم رصد كلام واضح داخل الفيديو.'
                : 'No clear speech detected in this video.',
            };
          }
          lastError = formatGeminiRestError(primaryPlain.error, primaryPlain.status, isAr);
        }
      }
    }

    // Tier 2: direct raw video/audio inline upload (handles Android codecs where decodeAudioData fails)
    onStatus?.(
      isAr
        ? 'جاري إرسال الفيديو مباشرة إلى Gemini 2.5 Flash لتفريغ الكلمات مع التوقيت…'
        : 'Sending video directly to Gemini 2.5 Flash for timestamped transcription…'
    );
    const blob = await fetchBlobWithTimeout(url, 8000);
    if (blob.size === 0) {
      return {
        text: '',
        captions: [],
        segments: [],
        duration,
        silences,
        speechRanges,
        error: isAr ? 'تعذّر قراءة ملف الفيديو.' : 'Could not read video file.',
      };
    }
    if (blob.size > 18 * 1024 * 1024) {
      return {
        text: '',
        captions: [],
        segments: [],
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

    if (!key) {
      const srvRaw = await tryServerTranscribe(blob, blob.type || 'video/mp4', duration);
      if (srvRaw) return srvRaw;
      return {
        text: '',
        captions: [],
        segments: [],
        duration,
        silences,
        speechRanges,
        error:
          lastError ||
          (isAr
            ? 'أدخل مفتاح Google Gemini API في نافذة الإعدادات أو المونتاج الذكي أولاً.'
            : 'Please configure your Gemini API key in Settings first.'),
      };
    }

    const ab = await withTimeout(blob.arrayBuffer(), 8000, 'ARRAYBUF_TIMEOUT');
    const b64 = bytesToBase64(new Uint8Array(ab));
    const isAudio = (blob.type || '').startsWith('audio/');
    const mimeType =
      blob.type && (blob.type.startsWith('video/') || blob.type.startsWith('audio/'))
        ? blob.type
        : 'video/mp4';

    const directResult = await runTimedTranscription(
      { type: isAudio ? 'audio' : 'video', data: b64, mime_type: mimeType },
      buildTimedTranscriptPrompt(isAr, duration, speechRanges, dialect, cleanCtx),
      75000
    );
    if (directResult) {
      return directResult;
    }

    return {
      text: '',
      captions: [],
      segments: [],
      duration,
      silences,
      speechRanges,
      error: lastError || (isAr ? 'حدث خطأ أثناء تفريغ الصوت.' : 'Could not transcribe audio.'),
    };
  } catch (err) {
    return {
      text: '',
      captions: [],
      segments: [],
      duration,
      silences,
      speechRanges,
      error:
        (err as Error)?.message ||
        (isAr ? 'حدث خطأ أثناء تفريغ الصوت.' : 'Unexpected error while extracting audio.'),
    };
  }
}

const PROOFREAD_CAPTIONS_SCHEMA = {
  type: 'object',
  properties: {
    captions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          text: { type: 'string' },
        },
        required: ['id', 'text'],
      },
    },
  },
  required: ['captions'],
};

export interface ProofreadCaptionsResult {
  ok: boolean;
  updated: { id: string; text: string }[];
  changedCount: number;
  error: string | null;
}

/**
 * Reviews and contextually corrects spelling/grammar errors across existing caption lines
 * using Gemini while strictly preserving each caption's ID and never modifying timestamps.
 */
export async function proofreadCaptionsWithGemini(
  captions: { id: string; text: string }[],
  dialect: CaptionDialectMode = 'auto',
  locale: 'ar' | 'en' = 'ar',
  apiKeyOverride?: string
): Promise<ProofreadCaptionsResult> {
  const isAr = locale === 'ar';
  if (!captions.length) {
    return {
      ok: true,
      updated: [],
      changedCount: 0,
      error: null,
    };
  }

  const key = (apiKeyOverride ?? getStoredGeminiApiKey()).trim();
  if (!key) {
    return {
      ok: false,
      updated: [],
      changedCount: 0,
      error: isAr
        ? 'أدخل مفتاح Google Gemini API في نافذة المونتاج الذكي أولاً.'
        : 'Enter your Google Gemini API key in the AI Auto-Montage modal first.',
    };
  }

  const dialectLine = getDialectHint(dialect, isAr);
  const systemInstruction = isAr
    ? `أنت مدقق لغوي محترف للنصوص والترجمات العربية على الفيديو (Reels/TikTok).
راجع جميع الجمل في مصفوفة JSON وفق السياق العام للنص المتسلسل، وصحّح الأخطاء الإملائية والمطبعية والنحوية الواضحة فقط.
${dialectLine}
قواعد صارمة:
- حافظ على نفس معرّف id ونفس عدد الجمل وترتيبها بالضبط دون حذف أو دمج أو تقسيم أي جملة.
- لا تغيّر أسلوب المتحدث أو اللهجة المنطوقة إذا كانت مقصودة وطبيعية.
- أرجع فقط JSON مطابقاً للمخطط المطلوب.`
    : `You are a professional subtitle proofreader. Review all caption lines in sequence for context, and fix clear spelling, typo, and grammar errors only.
${dialectLine}
Strict rules:
- Preserve every exact id, line count, and order. Never merge, split, or delete any line.
- Keep the speaker's natural phrasing and dialect intact.
- Return JSON strictly matching the required schema.`;

  const payloadText = JSON.stringify({
    captions: captions.map((c) => ({ id: c.id, text: c.text })),
  });

  const models = ['gemini-2.5-flash', 'gemini-helium', 'gemini-3.5-flash-lite'] as const;
  let lastError: string | null = null;

  for (const model of models) {
    try {
      const res = await callGeminiInteractionDirect(
        key,
        {
          model,
          system_instruction: systemInstruction,
          input: [{ type: 'text', text: payloadText }],
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: PROOFREAD_CAPTIONS_SCHEMA,
          },
          store: false,
        },
        45000
      );

      if (res.ok && res.data) {
        const raw = extractInteractionText(res.data)
          .trim()
          .replace(/^```(?:json)?\s*/i, '')
          .replace(/\s*```$/i, '')
          .trim();
        const jsonStart = raw.indexOf('{');
        const jsonEnd = raw.lastIndexOf('}');
        if (jsonStart < 0 || jsonEnd <= jsonStart) {
          lastError = isAr
            ? 'لم يُرجِع الذكاء الاصطناعي صيغة JSON صالحة.'
            : 'Model did not return valid JSON.';
          continue;
        }
        const parsed = JSON.parse(raw.slice(jsonStart, jsonEnd + 1)) as {
          captions?: { id?: unknown; text?: unknown }[];
        };
        if (!Array.isArray(parsed.captions)) {
          lastError = isAr
            ? 'تعذّرت قراءة الجمل المصححة.'
            : 'Could not read corrected caption lines.';
          continue;
        }
        const origMap = new Map(captions.map((c) => [c.id, c.text]));
        const updated: { id: string; text: string }[] = [];
        let changedCount = 0;

        for (const item of parsed.captions) {
          const id = typeof item?.id === 'string' ? item.id : '';
          const text =
            typeof item?.text === 'string' ? item.text.replace(/\s+/g, ' ').trim() : '';
          if (!id || !origMap.has(id) || !text) continue;
          const prevText = (origMap.get(id) || '').replace(/\s+/g, ' ').trim();
          if (text !== prevText) {
            changedCount += 1;
          }
          updated.push({ id, text });
        }

        return {
          ok: true,
          updated,
          changedCount,
          error: null,
        };
      }

      if (isFatalGeminiAuthOrQuotaError(res.status, res.error)) {
        return {
          ok: false,
          updated: [],
          changedCount: 0,
          error: formatGeminiRestError(res.error, res.status, isAr),
        };
      }

      lastError = formatGeminiRestError(res.error, res.status, isAr);
    } catch (err) {
      lastError =
        (err as Error)?.message ||
        (isAr ? 'حدث خطأ أثناء تصحيح النصوص.' : 'Error while proofreading captions.');
    }
  }

  return {
    ok: false,
    updated: [],
    changedCount: 0,
    error: lastError || (isAr ? 'تعذّر تصحيح النصوص الآن.' : 'Could not proofread captions right now.'),
  };
}

/**
 * Fallback helper: splits a plain spoken transcript into crisp Reels-style phrases (3-5 words each)
 * and maps them strictly onto detected active speechRanges so captions never appear during silence.
 */
export function buildCaptionSegmentsFromTranscript(
  transcript: string,
  totalDuration: number,
  speechRanges?: { start: number; end: number }[],
  maxWordsPerPhrase = 3
): TimedCaptionSegment[] {
  const clean = transcript.replace(/\s+/g, ' ').trim();
  if (!clean || totalDuration <= 0.5) return [];

  const clauses = clean
    .split(/(?<=[.!?؟؛،,;:])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const phrases: string[] = [];
  for (const clause of clauses) {
    const words = clause.split(/\s+/).filter(Boolean);
    if (words.length <= maxWordsPerPhrase) {
      phrases.push(words.join(' '));
    } else {
      const count = Math.ceil(words.length / maxWordsPerPhrase);
      const base = Math.floor(words.length / count);
      const rem = words.length % count;
      let wi = 0;
      for (let i = 0; i < count; i++) {
        const sz = base + (i < rem ? 1 : 0);
        const chunk = words.slice(wi, wi + sz).join(' ').trim();
        if (chunk) phrases.push(chunk);
        wi += sz;
      }
    }
  }
  if (!phrases.length) return [];

  // Map strictly across active speech ranges when available so captions never sit on leading silence
  const validRanges = (speechRanges || []).filter((r) => r.end > r.start + 0.14 && r.start < totalDuration);
  const effectiveRanges =
    validRanges.length > 0
      ? validRanges.map((r) => ({ start: Math.max(0, r.start), end: Math.min(totalDuration, r.end) }))
      : [{ start: 0.1, end: Math.max(0.8, totalDuration - 0.1) }];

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
  const built = phrases.map((text, idx) => {
    const span = (weights[idx] / totalWeight) * totalSpeechTime;
    const start = Number(mapSpeechPos(acc).toFixed(3));
    acc += span;
    const rawEnd = mapSpeechPos(Math.max(0, acc - 0.03));
    const end = Number(Math.max(start + 0.35, Math.min(totalDuration, rawEnd)).toFixed(3));
    return { text, start, end };
  });

  return alignCaptionsToSpeechRanges(built, effectiveRanges, totalDuration);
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

      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => undefined);
      }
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
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => undefined);
      }
      this.gain.gain.setTargetAtTime(Math.max(0, Math.min(0.18, volume * 0.14)), this.ctx.currentTime, 0.08);
    }
  }

  stop() {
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
      const ctxToStop = this.ctx;
      this.ctx = null;
      try {
        if (ctxToStop.state === 'running') {
          ctxToStop.suspend().catch(() => undefined);
        }
        if (ctxToStop.state !== 'closed') {
          ctxToStop.close().catch(() => undefined);
        }
      } catch {
        // ignore close errors
      }
    }
    this.active = false;
  }
}

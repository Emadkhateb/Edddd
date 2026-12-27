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

/**
 * Rock-solid three-tier speech extractor for any video/audio URL:
 * 1) Fast browser AudioContext -> ultra-compact 8-16kHz mono WAV JSON -> /api/ai/transcribe.
 * 2) Server ffmpeg extraction on raw binary video/audio blob -> /api/ai/extract-and-transcribe.
 * 3) Base64 JSON fallback -> /api/ai/transcribe (for proxies/WebViews that drop octet-stream bodies).
 */
export async function transcribeMediaUrl(
  url: string,
  locale: 'ar' | 'en',
  onStatus?: (msg: string) => void
): Promise<MediaTranscriptionResult> {
  const isAr = locale === 'ar';
  let silences: SilenceRegion[] = [];
  let speechRanges: { start: number; end: number }[] = [];
  let duration = 0;
  let lastError: string | null = null;

  try {
    const parseJsonRes = async (res: Response) => {
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      const txt = await res.text();
      const trimmed = txt.trimStart();
      if (trimmed.startsWith('<') || ct.includes('text/html')) {
        return {
          ok: false,
          data: null as Record<string, unknown> | null,
          status: res.status,
          isHtml: true,
          contentType: ct || 'text/html',
        };
      }
      if (!trimmed) {
        return {
          ok: false,
          data: null as Record<string, unknown> | null,
          status: res.status,
          isHtml: false,
          contentType: ct || 'empty',
        };
      }
      try {
        const parsed = JSON.parse(trimmed) as Record<string, unknown>;
        return {
          ok: res.ok,
          data: parsed,
          status: res.status,
          isHtml: false,
          contentType: ct || 'application/json',
        };
      } catch {
        return {
          ok: false,
          data: null as Record<string, unknown> | null,
          status: res.status,
          isHtml: false,
          contentType: ct || 'non-json',
        };
      }
    };

    const apiBase = (
      (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE_URL || ''
    ).replace(/\/+$/, '');
    const apiUrl = (path: string) => `${apiBase}${path}`;

    const isCapacitorLocal =
      typeof window !== 'undefined' &&
      (window.location.origin === 'https://localhost' ||
        window.location.origin === 'capacitor://localhost' ||
        Boolean((window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()));

    const htmlFallbackMsg = (status: number) =>
      isAr
        ? isCapacitorLocal
          ? 'نسخة تطبيق الجوال (APK) لا تحتوي على خادم ذكاء اصطناعي محلي لتفريغ الصوت. افتح التطبيق من رابط الويب المباشر المحدّث لاستخراج الكلمات المنطوقة فوق الفيديو.'
          : `الطلب وصل إلى صفحة ويب بدلاً من خادم الذكاء الاصطناعي (${status}). يرجى فتح التطبيق من الرابط المباشر المحدّث.`
        : isCapacitorLocal
          ? 'The standalone APK build has no local AI server for transcription. Open the live updated web app URL to transcribe spoken words.'
          : `Request returned an HTML page instead of the AI server (${status}). Open the live updated app URL.`;

    // Tier 1: compact browser WAV (fastest & smallest upload!)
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
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 50000);
        try {
          const res = await fetch(apiUrl('/api/ai/transcribe'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              audioBase64: extracted.base64,
              mimeType: extracted.mimeType,
              locale,
            }),
          });
          const parsed = await parseJsonRes(res);
          if (parsed.ok && parsed.data && typeof parsed.data.text === 'string' && parsed.data.text.trim()) {
            return {
              text: parsed.data.text.trim(),
              duration,
              silences,
              speechRanges,
              error: null,
            };
          }
          if (parsed.ok && parsed.data && parsed.data.text === '') {
            return {
              text: '',
              duration,
              silences,
              speechRanges,
              error: isAr ? 'لم يتم رصد كلام واضح داخل الفيديو.' : 'No clear speech detected in this video.',
            };
          }
          if (parsed.data && typeof parsed.data.error === 'string') {
            lastError = parsed.data.error;
          } else if (parsed.isHtml) {
            lastError = htmlFallbackMsg(parsed.status);
          } else if (!parsed.ok) {
            lastError = isAr
              ? `تعذّر تفريغ الصوت (${parsed.status} - ${parsed.contentType}).`
              : `Transcription failed (${parsed.status} - ${parsed.contentType}).`;
          }
        } catch (e) {
          lastError =
            (e as Error).name === 'AbortError'
              ? isAr
                ? 'انتهت مهلة تفريغ الكلام.'
                : 'Transcription timed out.'
              : isAr
                ? 'تعذّر الاتصال بخدمة تفريغ الكلام.'
                : 'Network error during transcription.';
        } finally {
          window.clearTimeout(timer);
        }
      }
    }

    // Tier 2: server-side ffmpeg extraction on raw video/audio blob (handles mobile codecs!)
    onStatus?.(
      isAr
        ? 'جاري استخراج الصوت مباشرة عبر الخادم وتفريغ الكلمات…'
        : 'Extracting audio on server and transcribing words…'
    );
    try {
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
      if (blob.size > 55 * 1024 * 1024) {
        return {
          text: '',
          duration,
          silences,
          speechRanges,
          error:
            lastError ||
            (isAr
              ? 'حجم الفيديو كبير جداً (> 55 ميجابايت). جرّب مقطعاً أصغر أو ارفع الصوت في تبويب تفريغ الصوت.'
              : 'Video is over 55 MB. Try a smaller clip or upload audio in Transcribe tab.'),
        };
      }

      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 75000);
      let needJsonFallback = false;
      try {
        const res = await fetch(apiUrl(`/api/ai/extract-and-transcribe?locale=${encodeURIComponent(locale)}`), {
          method: 'POST',
          headers: { 'Content-Type': 'application/octet-stream' },
          body: blob,
          signal: controller.signal,
        });
        const parsed = await parseJsonRes(res);
        if (parsed.ok && parsed.data) {
          const text = typeof parsed.data.text === 'string' ? parsed.data.text.trim() : '';
          const srvSil = Array.isArray(parsed.data.silences)
            ? (parsed.data.silences as SilenceRegion[])
            : silences;
          const srvRanges = Array.isArray(parsed.data.speechRanges)
            ? (parsed.data.speechRanges as { start: number; end: number }[])
            : speechRanges;
          const srvDur =
            typeof parsed.data.duration === 'number' && parsed.data.duration > 0.2
              ? parsed.data.duration
              : duration;
          return {
            text,
            duration: srvDur,
            silences: srvSil,
            speechRanges: srvRanges,
            noAudio: Boolean(parsed.data.noAudio),
            error: text
              ? null
              : parsed.data.noAudio
                ? isAr
                  ? 'لا يوجد مسار صوتي واضح في هذا الفيديو.'
                  : 'No audio track found in this video.'
                : isAr
                  ? 'لم يتم رصد كلام واضح داخل الفيديو.'
                  : 'No clear speech detected in this video.',
          };
        }
        if (parsed.data && typeof parsed.data.error === 'string') {
          lastError = parsed.data.error;
        } else {
          needJsonFallback = true;
          lastError = parsed.isHtml
            ? htmlFallbackMsg(parsed.status)
            : isAr
              ? `فشل استخراج الصوت من الخادم (${parsed.status} - ${parsed.contentType}).`
              : `Server audio extraction failed (${parsed.status} - ${parsed.contentType}).`;
        }
      } finally {
        window.clearTimeout(timer);
      }

      // Tier 3: if raw octet-stream returned non-JSON (proxy/WebView quirk), retry via JSON base64
      if (needJsonFallback && blob.size <= 14 * 1024 * 1024) {
        onStatus?.(
          isAr
            ? 'إعادة المحاولة بصيغة متوافقة لتفريغ الكلمات…'
            : 'Retrying transcription in compatible format…'
        );
        const ab = await withTimeout(blob.arrayBuffer(), 8000, 'ARRAYBUF_TIMEOUT');
        const b64 = bytesToBase64(new Uint8Array(ab));
        const jCtrl = new AbortController();
        const jTimer = window.setTimeout(() => jCtrl.abort(), 75000);
        try {
          const res = await fetch(apiUrl('/api/ai/transcribe'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: jCtrl.signal,
            body: JSON.stringify({
              audioBase64: b64,
              mimeType: blob.type || 'video/mp4',
              locale,
            }),
          });
          const parsed = await parseJsonRes(res);
          if (parsed.ok && parsed.data && typeof parsed.data.text === 'string' && parsed.data.text.trim()) {
            return {
              text: parsed.data.text.trim(),
              duration,
              silences,
              speechRanges,
              error: null,
            };
          }
          if (parsed.data && typeof parsed.data.error === 'string') {
            lastError = parsed.data.error;
          } else if (parsed.isHtml) {
            lastError = htmlFallbackMsg(parsed.status);
          }
        } finally {
          window.clearTimeout(jTimer);
        }
      }
    } catch (e) {
      if (!lastError) {
        lastError =
          (e as Error).name === 'AbortError' || (e as Error).message.includes('TIMEOUT')
            ? isAr
              ? 'انتهت مهلة معالجة الفيديو.'
              : 'Video processing timed out.'
            : isAr
              ? 'تعذّر إرسال الفيديو للخادم.'
              : 'Could not upload video to server.';
      }
    }

    return {
      text: '',
      duration,
      silences,
      speechRanges,
      error:
        lastError ||
        (isAr ? 'تعذّر استخراج الكلام من هذا الفيديو.' : 'Could not transcribe speech from this video.'),
    };
  } catch (err) {
    return {
      text: '',
      duration,
      silences,
      speechRanges,
      error:
        (err as Error)?.message ||
        (isAr ? 'حدث خطأ أثناء استخراج الصوت.' : 'Unexpected error while extracting audio.'),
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

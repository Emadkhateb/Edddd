import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import os from 'os';
import crypto from 'crypto';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const execFileAsync = promisify(execFile);

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const app = express();
app.use(express.json({ limit: '20mb' }));

// Allow Capacitor Android WebView origins to call server-side /api/* routes cleanly
app.use('/api', (req, res, next) => {
  const origin = req.headers.origin;
  if (
    origin &&
    (origin === 'https://localhost' ||
      origin === 'http://localhost' ||
      origin === 'capacitor://localhost' ||
      origin.startsWith('http://localhost:') ||
      origin.startsWith('https://localhost:'))
  ) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

// Shared Gemini client for text & multimodal tasks
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// Dedicated v1beta client for TTS & Audio Transcription models
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

function ensureApiKey(res: express.Response): boolean {
  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({
      error: 'مفتاح الذكاء الاصطناعي غير مضبوط على الخادم. يرجى التحقق من لوحة الإعدادات والأسرار.',
    });
    return false;
  }
  return true;
}

function formatApiError(err: unknown): { status: number; message: string } {
  const e = err as { status?: number; message?: string };
  const msg = e?.message || 'حدث خطأ أثناء الاتصال بخدمة الذكاء الاصطناعي.';
  if (e?.status === 429 || msg.includes('RESOURCE_EXHAUSTED')) {
    return { status: 429, message: 'تم تجاوز حد الطلبات المؤقت. يرجى المحاولة بعد قليل.' };
  }
  if (e?.status === 403 || msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
    return { status: e?.status || 403, message: 'تعذّر التحقق من صلاحية مفتاح الذكاء الاصطناعي.' };
  }
  if (e?.status === 404 || msg.includes('no longer available') || msg.includes('NOT_FOUND')) {
    return {
      status: e?.status || 404,
      message: 'النموذج المطلوب غير متاح حالياً. يرجى تحديث الصفحة وإعادة نشر التطبيق بأحدث نسخة.',
    };
  }
  if (e?.status === 400) {
    return { status: 400, message: 'تعذّر تحليل الملف الصوتي أو البيانات المرسلة. يرجى المحاولة بمقطع آخر.' };
  }
  return { status: e?.status && e.status >= 400 ? e.status : 500, message: msg };
}

function splitTranscriptIntoPhrases(rawText: string, maxWords = 4): string[] {
  const clean = rawText.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const clauses = clean
    .split(/(?<=[.!?؟؛،,;:])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const phrases: string[] = [];
  for (const clause of clauses) {
    const words = clause.split(/\s+/).filter(Boolean);
    if (words.length <= maxWords) {
      phrases.push(words.join(' '));
    } else {
      const count = Math.ceil(words.length / maxWords);
      const base = Math.floor(words.length / count);
      const rem = words.length % count;
      let idx = 0;
      for (let i = 0; i < count; i++) {
        const sz = base + (i < rem ? 1 : 0);
        const chunk = words.slice(idx, idx + sz).join(' ').trim();
        if (chunk) phrases.push(chunk);
        idx += sz;
      }
    }
  }
  return phrases;
}

function parseJsonClean(raw: string | undefined): Record<string, unknown> {
  const cleaned = (raw || '{}')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  return JSON.parse(cleaned || '{}') as Record<string, unknown>;
}

// 1. AI Script & Scene Planner
app.post('/api/ai/script', async (req, res) => {
  if (!ensureApiKey(res)) return;
  const { topic, tone, platform, durationSec, locale } = req.body || {};
  if (!topic || typeof topic !== 'string' || topic.trim().length < 2) {
    res.status(400).json({ error: 'يرجى كتابة موضوع الفيديو أولاً.' });
    return;
  }

  const targetDur = Math.max(8, Math.min(180, Number(durationSec) || 18));
  const langLabel = locale === 'en' ? 'English' : 'Arabic (Modern Standard, crisp and natural)';

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      system_instruction: `You are a senior video director and scriptwriter. Write engaging, tight, ready-to-record video scripts in ${langLabel}. Keep narration punchy and fit cleanly within ${targetDur} seconds. Output strictly valid JSON matching the schema.`,
      input: `Topic: ${topic.trim()}\nTone: ${String(tone || 'سينمائي')}\nPlatform: ${String(platform || 'ريلز / تيك توك')}\nTarget Duration: ${targetDur} seconds`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'Short catchy video title' },
            hook: { type: 'string', description: 'Strong opening hook for the first 3 seconds' },
            voiceoverText: {
              type: 'string',
              description: 'Complete natural voiceover script ready for narration',
            },
            scenes: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  start: { type: 'number', description: 'Start time in seconds' },
                  end: { type: 'number', description: 'End time in seconds' },
                  caption: { type: 'string', description: 'Short on-screen caption text' },
                  visualNote: { type: 'string', description: 'Brief camera/editing direction' },
                },
                required: ['start', 'end', 'caption', 'visualNote'],
              },
            },
          },
          required: ['title', 'hook', 'voiceoverText', 'scenes'],
        },
      },
      store: false,
    });

    res.json(parseJsonClean(interaction.output_text));
  } catch (err) {
    const info = formatApiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 2. AI Voiceover Generator (TTS -> complete WAV file)
app.post('/api/ai/voiceover', async (req, res) => {
  if (!ensureApiKey(res)) return;
  const { text, voice, style, locale } = req.body || {};
  if (!text || typeof text !== 'string' || text.trim().length < 2) {
    res.status(400).json({ error: 'يرجى إدخال نص التعليق الصوتي أولاً.' });
    return;
  }

  const allowedVoices = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'];
  const selectedVoice = allowedVoices.includes(voice) ? voice : 'Charon';
  const styleDesc =
    typeof style === 'string' && style.trim()
      ? style.trim()
      : 'Clear, warm, expressive Arabic documentary narrator with natural pacing';

  try {
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text: text.trim().slice(0, 2200),
          annotations: [
            {
              type: 'speech_metadata',
              style: styleDesc,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: locale === 'en' ? 'en-US' : 'ar-XA',
            voice: selectedVoice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: 'لم يتم إرجاع ملف صوتي من الخدمة. حاول صياغة النص مجدداً.' });
      return;
    }

    res.json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || 'audio/wav',
    });
  } catch (err) {
    const info = formatApiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 3. AI Smart Color Director (multimodal frame analysis -> exact grading sliders)
app.post('/api/ai/auto-color', async (req, res) => {
  if (!ensureApiKey(res)) return;
  const { imageBase64, mood, locale } = req.body || {};
  if (!imageBase64 || typeof imageBase64 !== 'string') {
    res.status(400).json({ error: 'لم تتوفّر لقطة إطار لتحليلها.' });
    return;
  }

  const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, '');
  const langLabel = locale === 'en' ? 'English' : 'Arabic';

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      system_instruction: `You are a professional DaVinci Resolve colorist. Analyze the video frame and return refined, cinematic color-grading adjustments matching the requested mood. Keep values subtle and tasteful. Write "note" in ${langLabel}.`,
      input: [
        {
          type: 'image',
          mime_type: 'image/jpeg',
          data: cleanBase64,
        },
        {
          type: 'text',
          text: `Target mood: ${String(mood || 'سينمائي متوازن')}`,
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            exposure: { type: 'integer' },
            contrast: { type: 'integer' },
            highlights: { type: 'integer' },
            shadows: { type: 'integer' },
            saturation: { type: 'integer' },
            temperature: { type: 'integer' },
            tint: { type: 'integer' },
            fade: { type: 'integer' },
            vignette: { type: 'integer' },
            grain: { type: 'integer' },
            note: { type: 'string', description: 'Short explanation of the look applied' },
          },
          required: [
            'exposure',
            'contrast',
            'highlights',
            'shadows',
            'saturation',
            'temperature',
            'tint',
            'fade',
            'vignette',
            'grain',
            'note',
          ],
        },
      },
      store: false,
    });

    const parsed = parseJsonClean(interaction.output_text);
    const clamp = (n: unknown, min: number, max: number) =>
      Math.max(min, Math.min(max, Math.round(Number(n) || 0)));

    res.json({
      exposure: clamp(parsed.exposure, -45, 45),
      contrast: clamp(parsed.contrast, -30, 50),
      highlights: clamp(parsed.highlights, -50, 40),
      shadows: clamp(parsed.shadows, -40, 50),
      saturation: clamp(parsed.saturation, -100, 50),
      temperature: clamp(parsed.temperature, -50, 50),
      tint: clamp(parsed.tint, -35, 35),
      fade: clamp(parsed.fade, 0, 45),
      vignette: clamp(parsed.vignette, 0, 60),
      grain: clamp(parsed.grain, 0, 45),
      note: String(parsed.note || ''),
    });
  } catch (err) {
    const info = formatApiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 4. AI Publishing Pack (Titles, Description, Hashtags, Editing Tips)
app.post('/api/ai/viral-pack', async (req, res) => {
  if (!ensureApiKey(res)) return;
  const { projectTitle, captions, platform, locale } = req.body || {};
  const captionText = Array.isArray(captions) ? captions.join(' | ') : '';
  const langLabel = locale === 'en' ? 'English' : 'Arabic';

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      system_instruction: `You are a social video packaging specialist. Create high-retention titles, description, hashtags, and practical editing tips in ${langLabel}. Output strictly valid JSON.`,
      input: `Project Title: ${String(projectTitle || '')}\nPlatform: ${String(platform || 'ريلز / يوتيوب')}\nTimeline Captions: ${captionText}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            titles: { type: 'array', items: { type: 'string' } },
            description: { type: 'string' },
            hashtags: { type: 'array', items: { type: 'string' } },
            pinnedComment: { type: 'string' },
            editingTips: { type: 'array', items: { type: 'string' } },
          },
          required: ['titles', 'description', 'hashtags', 'pinnedComment', 'editingTips'],
        },
      },
      store: false,
    });

    res.json(parseJsonClean(interaction.output_text));
  } catch (err) {
    const info = formatApiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

async function runFfmpegToWav(inPath: string, outPath: string, withFilters: boolean): Promise<void> {
  const args = ['-y', '-i', inPath, '-map', '0:a:0?', '-vn', '-ac', '1', '-ar', '16000', '-t', '120'];
  if (withFilters) {
    args.push('-af', 'highpass=f=80,lowpass=f=8000,dynaudnorm=f=150:g=15');
  }
  args.push('-c:a', 'pcm_s16le', outPath);
  await execFileAsync('ffmpeg', args, { timeout: 30000, maxBuffer: 4 * 1024 * 1024 });
}

async function extractCleanWavWithFfmpeg(inputBuffer: Buffer, extHint = '.bin'): Promise<Buffer> {
  const safeExt = /^[a-z0-9.]{1,10}$/i.test(extHint) ? extHint : '.bin';
  const id = crypto.randomUUID();
  const inPath = path.join(os.tmpdir(), `cc-in-${id}${safeExt}`);
  const outPath = path.join(os.tmpdir(), `cc-out-${id}.wav`);
  try {
    await fs.promises.writeFile(inPath, inputBuffer);
    try {
      await runFfmpegToWav(inPath, outPath, true);
    } catch {
      // Retry without audio filtergraph for unusual codecs/layouts
      await runFfmpegToWav(inPath, outPath, false);
    }
    return await fs.promises.readFile(outPath);
  } finally {
    await fs.promises.unlink(inPath).catch(() => undefined);
    await fs.promises.unlink(outPath).catch(() => undefined);
  }
}

function readRawRequestBody(req: express.Request, maxBytes = 60 * 1024 * 1024): Promise<Buffer> {
  if (Buffer.isBuffer(req.body)) {
    return Promise.resolve(req.body);
  }
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer | string) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      total += buf.length;
      if (total > maxBytes) {
        req.destroy();
        reject(new Error('FILE_TOO_LARGE'));
        return;
      }
      chunks.push(buf);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function analyzePcmWav(wavBuf: Buffer): {
  duration: number;
  silences: { start: number; end: number }[];
  speechRanges: { start: number; end: number }[];
  peakAmp: number;
} {
  // Locate the 'data' subchunk safely (ffmpeg can add INFO/LIST chunks before data)
  let dataOffset = 44;
  let dataSize = Math.max(0, wavBuf.length - 44);
  if (wavBuf.length > 12 && wavBuf.toString('ascii', 0, 4) === 'RIFF') {
    let off = 12;
    while (off + 8 <= wavBuf.length) {
      const chunkId = wavBuf.toString('ascii', off, off + 4);
      const chunkSize = wavBuf.readUInt32LE(off + 4);
      if (chunkId === 'data') {
        dataOffset = off + 8;
        dataSize = Math.min(chunkSize, wavBuf.length - dataOffset);
        break;
      }
      off += 8 + chunkSize + (chunkSize % 2);
    }
  }
  const sampleRate = wavBuf.length >= 28 ? wavBuf.readUInt32LE(24) || 16000 : 16000;
  const totalSamples = Math.floor(dataSize / 2);
  const duration = totalSamples / sampleRate;
  if (totalSamples < 100 || !Number.isFinite(duration)) {
    return { duration: 0, silences: [], speechRanges: [], peakAmp: 0 };
  }

  const win = Math.max(1, Math.floor(sampleRate * 0.1));
  const energies: number[] = [];
  let peakAmp = 0;
  for (let i = 0; i < totalSamples; i += win) {
    const end = Math.min(totalSamples, i + win);
    let sumSq = 0;
    for (let j = i; j < end; j++) {
      const s = wavBuf.readInt16LE(dataOffset + j * 2) / 32768;
      sumSq += s * s;
      const abs = Math.abs(s);
      if (abs > peakAmp) peakAmp = abs;
    }
    energies.push(Math.sqrt(sumSq / Math.max(1, end - i)));
  }

  const avgE = energies.reduce((a, b) => a + b, 0) / Math.max(1, energies.length);
  const silThresh = Math.max(0.014, avgE * 0.24);
  const silences: { start: number; end: number }[] = [];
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
  if (silStart !== null && duration - silStart >= 0.48) {
    silences.push({ start: Number(silStart.toFixed(2)), end: Number(duration.toFixed(2)) });
  }

  const speechRanges: { start: number; end: number }[] = [];
  let cur = 0;
  for (const s of silences) {
    if (s.start - cur >= 0.25) {
      speechRanges.push({ start: Number(cur.toFixed(2)), end: Number(s.start.toFixed(2)) });
    }
    cur = Math.max(cur, s.end);
  }
  if (duration - cur >= 0.25) {
    speechRanges.push({ start: Number(cur.toFixed(2)), end: Number(duration.toFixed(2)) });
  }

  return { duration: Number(duration.toFixed(2)), silences, speechRanges, peakAmp };
}

async function transcribeWavWithFallback(wavBuf: Buffer, locale: string): Promise<{ text: string; engine: string }> {
  const wavBase64 = wavBuf.toString('base64');
  const primaryPrompt =
    locale === 'en'
      ? 'You are an expert audio transcriptionist. Transcribe clearly spoken human speech ONLY. If a section contains only music, applause, or silence with no speaker, emit zero text and NEVER invent phrases. Fix spelling errors and understand Arabic dialects (Levantine, Egyptian, Gulf, MSA). Output only the transcribed text.'
      : 'أنت خبير تفريغ صوتي عربي محترف. فرّغ الكلام البشري المنطوق بوضوح فقط. إذا كان هناك مقطع يحتوي على موسيقى فقط أو تصفيق أو صمت بدون صوت متحدث، لا تكتب أي نص ولا تؤلف عبارات من عندك. افهم اللهجات العربية (الشامية، المصرية، الخليجية، الفصحى) وصحّح الأخطاء الإملائية. أخرج النص المفرّغ فقط دون أي مقدمات أو شرح.';

  // Primary engine: dedicated speech transcription model
  try {
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.5-transcribe',
      input: [
        { type: 'audio', data: wavBase64, mime_type: 'audio/wav' },
        { type: 'text', text: primaryPrompt },
      ],
      store: false,
    });
    const text = interaction.output_text?.trim() || '';
    if (text.length > 0) {
      return { text, engine: 'gemini-3.5-transcribe' };
    }
  } catch (err) {
    const e = err as { status?: number; message?: string };
    console.error('[transcribe] primary failed:', e?.status, e?.message);
    // Only fail fast on auth/quota errors; otherwise fall through to multimodal fallback
    if (e?.status === 403 || e?.status === 429 || (e?.message || '').includes('API_KEY_INVALID')) {
      throw err;
    }
  }

  // Fallback engine: multimodal flash-lite handles heavy music + dialect speech cleanly
  const fbPrompt =
    locale === 'en'
      ? 'Transcribe clearly spoken human speech ONLY. If any section contains only music, applause, or silence without a speaker, emit zero text and NEVER invent or guess phrases. Output ONLY the exact transcript, or an empty string if there is no speech.'
      : 'فرّغ الكلام البشري المنطوق بوضوح فقط. إذا كان هناك مقطع يحتوي على موسيقى فقط أو تصفيق أو صمت بدون صوت متحدث، لا تكتب أي نص ولا تؤلف عبارات من عندك. أخرج النص الحقيقي فقط دون أي شرح أو وصف للموسيقى، وإذا لم يوجد كلام أخرج نصاً فارغاً.';
  const fb = await ai.interactions.create({
    model: 'gemini-3.5-flash-lite',
    input: [
      { type: 'audio', data: wavBase64, mime_type: 'audio/wav' },
      { type: 'text', text: fbPrompt },
    ],
    store: false,
  });
  const rawFallback = (fb.output_text || '').replace(/^["'«»]+|["'«»]+$/g, '').trim();
  const isEmptyMarker =
    !rawFallback ||
    /^(\[.*\]|\(.*\)|لا يوجد كلام.*|لا يوجد أي كلام.*|فارغ|نص فارغ|بدون كلام|موسيقى فقط|صمت)$/i.test(
      rawFallback
    );
  return {
    text: isEmptyMarker ? '' : rawFallback,
    engine: 'gemini-3.5-flash-lite',
  };
}

// 5a. Direct Raw Video/Audio Upload -> server ffmpeg extraction -> real speech transcription
app.post(
  '/api/ai/extract-and-transcribe',
  express.raw({ type: '*/*', limit: '60mb' }),
  async (req, res) => {
    if (!ensureApiKey(res)) return;
    let body: Buffer;
    try {
      body = await readRawRequestBody(req, 60 * 1024 * 1024);
    } catch (e) {
      const tooBig = (e as Error).message === 'FILE_TOO_LARGE';
      res.status(tooBig ? 413 : 400).json({
        error: tooBig
          ? 'حجم الفيديو كبير جداً. جرّب مقطعاً أصغر من 30 ميجابايت.'
          : 'لم يصل ملف فيديو أو صوت صالح للاستخراج.',
      });
      return;
    }
    if (!Buffer.isBuffer(body) || body.length < 64) {
      res.status(400).json({ error: 'لم يصل ملف فيديو أو صوت صالح للاستخراج.' });
      return;
    }
    const locale = String(req.query.locale || 'ar');
    const contentType = String(req.headers['content-type'] || '').toLowerCase();
    const ext = contentType.includes('webm')
      ? '.webm'
      : contentType.includes('quicktime') || contentType.includes('mov')
        ? '.mov'
        : contentType.includes('mpeg') || contentType.includes('mp3')
          ? '.mp3'
          : contentType.includes('wav')
            ? '.wav'
            : contentType.includes('ogg')
              ? '.ogg'
              : contentType.includes('m4a')
                ? '.m4a'
                : '.mp4';

    try {
      const wavBuf = await extractCleanWavWithFfmpeg(body, ext);
      const pcm = analyzePcmWav(wavBuf);
      if (pcm.duration < 0.25 || pcm.peakAmp < 0.0005) {
        res.json({
          text: '',
          phrases: [],
          duration: pcm.duration,
          silences: pcm.silences,
          speechRanges: pcm.speechRanges,
          noAudio: true,
        });
        return;
      }
      const { text, engine } = await transcribeWavWithFallback(wavBuf, locale);
      res.json({
        text,
        phrases: splitTranscriptIntoPhrases(text, 3),
        duration: pcm.duration,
        silences: pcm.silences,
        speechRanges: pcm.speechRanges,
        engine,
      });
    } catch (err) {
      const msg = (err as { message?: string })?.message || '';
      console.error('[extract-and-transcribe] error:', msg);
      if (msg.includes('does not contain any stream') || msg.includes('Output file is empty') || msg.includes('matches no streams')) {
        res.json({
          text: '',
          phrases: [],
          duration: 0,
          silences: [],
          speechRanges: [],
          noAudio: true,
        });
        return;
      }
      if (msg.includes('Invalid data found') || msg.includes('moov atom not found')) {
        res.status(400).json({
          error: 'تعذّر قراءة صيغة هذا الفيديو على الخادم. جرّب تصديره أو إعادة حفظه بصيغة MP4 عادية.',
        });
        return;
      }
      const info = formatApiError(err);
      res.status(info.status).json({ error: info.message });
    }
  }
);

// 5b. AI Audio Transcription -> Timeline Captions (accepts WAV/MP3/MP4 base64 & converts via ffmpeg if needed)
app.post('/api/ai/transcribe', async (req, res) => {
  if (!ensureApiKey(res)) return;
  const { audioBase64, mimeType, locale } = req.body || {};
  if (!audioBase64 || typeof audioBase64 !== 'string') {
    res.status(400).json({ error: 'يرجى اختيار ملف صوتي للتفريغ.' });
    return;
  }

  const cleanBase64 = audioBase64.replace(/^data:[^;]+;base64,/, '');
  const mime = String(mimeType || 'audio/wav').toLowerCase();

  try {
    let wavBuf: Buffer = Buffer.from(cleanBase64, 'base64');
    if (wavBuf.length < 100) {
      res.status(400).json({ error: 'تعذّر تحليل الملف الصوتي أو البيانات المرسلة. يرجى المحاولة بمقطع آخر.' });
      return;
    }
    const isDirectWav = mime === 'audio/wav' || mime === 'audio/wave' || mime === 'audio/x-wav';
    if (!isDirectWav) {
      const ext = mime.includes('mp4') ? '.mp4' : mime.includes('webm') ? '.webm' : mime.includes('mp3') || mime.includes('mpeg') ? '.mp3' : '.bin';
      wavBuf = await extractCleanWavWithFfmpeg(wavBuf, ext);
    }
    const { text, engine } = await transcribeWavWithFallback(wavBuf, String(locale || 'ar'));
    res.json({
      text,
      phrases: splitTranscriptIntoPhrases(text, 3),
      engine,
    });
  } catch (err) {
    const info = formatApiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

// 5c. Photo-to-Video Audio Transcription via gemini-2.5-flash with timestamped Arabic segments
app.post(
  '/api/ai/photo-video-transcribe',
  express.raw({ type: '*/*', limit: '45mb' }),
  async (req, res) => {
    if (!ensureApiKey(res)) return;
    let body: Buffer;
    try {
      body = await readRawRequestBody(req, 45 * 1024 * 1024);
    } catch (e) {
      const tooBig = (e as Error).message === 'FILE_TOO_LARGE';
      res.status(tooBig ? 413 : 400).json({
        error: tooBig
          ? 'حجم الملف الصوتي كبير جداً. جرّب ملفاً أصغر من 35 ميجابايت.'
          : 'لم يصل ملف صوتي صالح للتفريغ.',
      });
      return;
    }
    if (!Buffer.isBuffer(body) || body.length < 64) {
      res.status(400).json({ error: 'لم يصل ملف صوتي صالح للتفريغ.' });
      return;
    }

    const locale = String(req.query.locale || 'ar');
    const dialect = String(req.query.dialect || 'auto');
    const contextHint = String(req.query.contextHint || '').trim().slice(0, 300);
    const isAr = locale !== 'en';
    const contentType = String(req.headers['content-type'] || '').toLowerCase();
    const ext = contentType.includes('webm')
      ? '.webm'
      : contentType.includes('ogg')
        ? '.ogg'
        : contentType.includes('wav')
          ? '.wav'
          : contentType.includes('m4a') || contentType.includes('mp4')
            ? '.m4a'
            : '.mp3';

    try {
      const wavBuf = await extractCleanWavWithFfmpeg(body, ext);
      const pcm = analyzePcmWav(wavBuf);
      if (pcm.duration < 0.25 || pcm.peakAmp < 0.0005) {
        res.json({
          text: '',
          captions: [],
          duration: pcm.duration,
          silences: pcm.silences,
          speechRanges: pcm.speechRanges,
          noAudio: true,
        });
        return;
      }

      const wavBase64 = wavBuf.toString('base64');
      const noHallucinationRuleAr =
        'فرّغ الكلام البشري المنطوق بوضوح فقط. إذا كان هناك مقطع يحتوي على موسيقى فقط أو تصفيق أو صمت بدون صوت متحدث، لا تكتب أي نص ولا تؤلف عبارات من عندك.';
      const noHallucinationRuleEn =
        'Transcribe clearly spoken human speech ONLY. If any segment contains only music, applause, or silence without a speaker, write NO text and NEVER fabricate phrases.';
      const lastCaptionRuleAr =
        'اجعل نهاية (end) آخر شريحة ترجمة تنتهي فور انتهاء نطق الكلمة الأخيرة (بحد أقصى 2.5 ثانية) ولا تمتد حتى نهاية شاشة الشعار الختامي الصامتة.';
      const lastCaptionRuleEn =
        'End the final caption slice (end) immediately when the last spoken word finishes (maximum 2.5 seconds duration) and NEVER extend it across a silent closing logo screen.';
      const slowSingingRuleAr =
        'هذا المقطع قد يحتوي على غناء أو إلقاء بطيء مع مدّ في الحروف وفواصل موسيقية. لا تكدّس التوقيتات في أول الفيديو؛ التزم بالوقت الفعلي الدقيق بالثواني من بداية الملف الصوتي (0:00) حتى نهايته، واجعل نهاية كل شريحة (end) تمتد حتى ينتهي نطق ومدّ الكلمة الثالثة فعلياً.';
      const slowSingingRuleEn =
        'This clip may contain slow singing or deliberate delivery with sustained vowels and musical pauses. NEVER crowd timestamps at the start; follow exact real-world seconds from 0:00 to audio end and extend end until pronunciation & sustain of word 3 finish.';
      const precisionSystemPrompt = isAr
        ? `أنت خبير تفريغ صوتي عربي محترف. ${noHallucinationRuleAr} افهم اللهجات العربية (الشامية، المصرية، الخليجية، الفصحى) وصحّح الأخطاء الإملائية. ${slowSingingRuleAr} ${lastCaptionRuleAr} قسّم الكلام إلى شرائح متصلة تتكون كل شريحة من 3 كلمات متتالية معاً في سطر واحد (وليس كلمة واحدة منفردة في كل شريحة)، إلا عند وجود صمت أطول من 1.5 ثانية فابدأ شريحة جديدة بعد الفاصل، وأرجع النتيجة بصيغة JSON Array تحتوي على start و end بالثواني بدقة أجزاء الثانية مطابقة لبداية الكلمة الأولى ونهاية نطق الكلمة الثالثة.`
        : `You are an expert Arabic & multilingual audio transcriptionist. ${noHallucinationRuleEn} Understand Arabic dialects (Levantine, Egyptian, Gulf, MSA) and fix spelling errors. ${slowSingingRuleEn} ${lastCaptionRuleEn} Group consecutive words into 3-word phrases per slice (NOT single words one by one, splitting on pauses > 1.5s), and return strictly a JSON Array containing start (word 1 onset), end (word 3 offset), and text.`;
      const isLyrics = dialect === 'lyrics';
      const dialectHint = isLyrics
        ? isAr
          ? `وضع تفريغ كلمات الأغاني الذكي (Lyrics Mode Sync): ${noHallucinationRuleAr} ${slowSingingRuleAr} استمع لصوت المطرب فوق الموسيقى، واكتشف بدقة فترات الموسيقى الصامتة والفواصل والمقدمات بدون غناء (Instrumental Pauses) ولا تضع أي شرائح نصية أثناء الموسيقى فقط. اجمع كل 3 كلمات مغناة متتالية في شريحة واحدة (ما لم يفصل بينها فاصل > 1.5 ثانية)، بحيث يطابق start بداية غناء الكلمة الأولى ويمتد end لنهاية مدّ الصوت في الكلمة الثالثة فقط.`
          : `Smart Lyrics Mode Sync: ${noHallucinationRuleEn} ${slowSingingRuleEn} Detect pure instrumental pauses (intros, interludes, solos, outros without singing) and emit ZERO caption slices during them. Group every 3 consecutive sung words per line (unless gap > 1.5s), locking start to vocal onset and extending end through sustained sung notes.`
        : dialect === 'msa'
          ? 'اللغة المستهدفة: العربية الفصحى مع دقة الهمزات والتاء المربوطة والهاء.'
          : dialect === 'levantine'
            ? 'اللهجة المستهدفة: شامية / لبنانية كما تُنطق.'
            : dialect === 'egyptian'
              ? 'اللهجة المستهدفة: مصرية كما تُنطق.'
              : dialect === 'gulf'
                ? 'اللهجة المستهدفة: خليجية كما تُنطق.'
                : `اكتشف اللغة أو اللهجة تلقائياً (فصحى، شامية، مصرية، خليجية، أو كلمات أغنية — ${slowSingingRuleAr}).`;
      const ctxLine = contextHint
        ? isAr
          ? `\nموضوع الفيديو / كلمات مفتاحية (لزيادة دقة الأسماء والمصطلحات): ${contextHint}`
          : `\nVideo context / keywords hint: ${contextHint}`
        : '';
      const rangesHint =
        !isLyrics && pcm.speechRanges.length > 0
          ? `\nActive voice windows (seconds): ${pcm.speechRanges
              .slice(0, 28)
              .map((r) => `[${r.start.toFixed(2)}-${r.end.toFixed(2)}]`)
              .join(', ')}. Align start and end timestamps precisely to these spoken onset/offset windows with zero delay.`
          : '';
      const lyricsRulesAr = isLyrics
        ? `\nقواعد وضع الأغاني الإلزامية (Lyrics Mode Sync):
- ممنوع وضع أي شريحة أثناء العزف الموسيقي أو المقدمات والفواصل الخالية من الغناء (Instrumental Pauses).
- اربط start بلحظة دخول صوت المطرب فقط، ويمتد end ليغطي مدّ الصوت في الغناء والنبرة الممدودة بالكامل دون قطع مبكر.`
        : '';
      const lyricsRulesEn = isLyrics
        ? `\nMandatory Lyrics Sync Rules:
- Skip instrumental-only pauses completely (emit zero slices during music breaks).
- Anchor start to exact vocal entry and extend end to cover full vocal sustain/held notes.`
        : '';

      const promptText = isAr
        ? `${precisionSystemPrompt} (المدة الكلية: ${pcm.duration.toFixed(2)} ثانية).
${dialectHint}${ctxLine}${lyricsRulesAr}
تعليمات التوقيت الإلزامية:
- ${noHallucinationRuleAr}
- ${lastCaptionRuleAr}
- ${slowSingingRuleAr}
- اجمع كل 3 كلمات متتالية في شريحة واحدة واضحة (ممنوع كلمة واحدة منفصلة لكل شريحة إلا قبل صمت > 1.5 ثانية).
- طابِق start و end بالثواني وأجزاء الثانية بدقة متناهية عبر كامل المدة بحيث start = بداية الكلمة الأولى و end = نهاية نطق الكلمة الثالثة.
- ممنوع البدء من 0.0 إذا كان هناك صمت أو مقدمة موسيقية.
- أعد النتيجة حصراً بصيغة JSON Array مثل [{"start": 0.45, "end": 2.35, "text": "اليوم راح نتعلم"}].${rangesHint}`
        : `${precisionSystemPrompt} (total duration: ${pcm.duration.toFixed(2)}s).
${dialectHint}${ctxLine}${lyricsRulesEn}
- ${noHallucinationRuleEn}
- ${lastCaptionRuleEn}
${slowSingingRuleEn}
Return strictly a JSON Array like [{"start": 0.45, "end": 2.35, "text": "Welcome back everyone"}]. Group every 3 consecutive words per slice (NEVER 1 word per slice unless separated by pause > 1.5s; NEVER 4+ words) with exact decimal start/end timestamps matching word 1 onset and word 3 completion across 0:00 to audio end.${rangesHint}`;

      const schema = {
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

      const candidateModels = ['gemini-2.5-flash', 'gemini-3.5-flash-lite'] as const;
      for (const model of candidateModels) {
        try {
          const interaction = await ai.interactions.create({
            model,
            system_instruction: `${precisionSystemPrompt}\n${dialectHint}${ctxLine}`,
            input: [
              { type: 'audio', data: wavBase64, mime_type: 'audio/wav' },
              { type: 'text', text: promptText },
            ],
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema,
            },
            store: false,
          });
          const parsedUnknown = parseJsonClean(interaction.output_text) as
            | Array<{ text?: unknown; start?: unknown; end?: unknown }>
            | {
                text?: unknown;
                captions?: Array<{ text?: unknown; start?: unknown; end?: unknown }>;
              };
          const rawCaps = Array.isArray(parsedUnknown)
            ? parsedUnknown
            : Array.isArray(parsedUnknown?.captions)
              ? parsedUnknown.captions
              : [];
          const wordTokens: Array<{ text: string; start: number; end: number }> = [];
          for (const c of rawCaps) {
            const rawText = typeof c?.text === 'string'
              ? c.text
                  .replace(/[\[(](?:موسيقى|تصفيق|صمت|عزف|ضوضاء|music|applause|silence|instrumental|laughter|noise)[\])]/gi, ' ')
                  .replace(/[♪♫]+/g, ' ')
                  .trim()
                  .replace(/\s+/g, ' ')
              : '';
            const st = Math.max(0, Number(c?.start) || 0);
            const en = Math.min(pcm.duration, Math.max(0, Number(c?.end) || 0));
            const isStageNoiseOnly =
              !rawText ||
              /^(?:موسيقى فقط|موسيقى|تصفيق|صمت|لا يوجد كلام.*|بدون كلام|music|applause|silence|instrumental)$/i.test(
                rawText
              );
            if (isStageNoiseOnly || en <= st + 0.04) continue;
            const words = rawText.split(/\s+/).filter(Boolean);
            if (words.length === 1) {
              wordTokens.push({
                text: words[0],
                start: Number(st.toFixed(3)),
                end: Number(Math.max(st + 0.04, en).toFixed(3)),
              });
            } else {
              const weights = words.map((w) => Math.max(1, w.length));
              const totalW = weights.reduce((s, v) => s + v, 0);
              const span = Math.max(0.05, en - st);
              let cumW = 0;
              words.forEach((w, idx) => {
                const cStart = Number((st + (cumW / totalW) * span).toFixed(3));
                cumW += weights[idx];
                const isLast = idx === words.length - 1;
                const cEnd = Number((isLast ? en : st + (cumW / totalW) * span).toFixed(3));
                wordTokens.push({
                  text: w,
                  start: cStart,
                  end: Math.max(Number((cStart + 0.03).toFixed(3)), cEnd),
                });
              });
            }
          }
          wordTokens.sort((a, b) => a.start - b.start);

          // Group consecutive tokens into 3-word slices; break early if gap > 1.5s
          const cleanCaps: Array<{ text: string; start: number; end: number }> = [];
          let bucket: Array<{ text: string; start: number; end: number }> = [];
          const flushBucket = () => {
            if (!bucket.length) return;
            const start = Number(bucket[0].start.toFixed(3));
            const end = Number(Math.max(start + 0.08, bucket[bucket.length - 1].end).toFixed(3));
            cleanCaps.push({
              text: bucket.map((b) => b.text).join(' '),
              start,
              end,
            });
            bucket = [];
          };
          for (const tok of wordTokens) {
            if (bucket.length > 0) {
              const gap = tok.start - bucket[bucket.length - 1].end;
              if (gap > 1.5 || bucket.length >= 3) {
                flushBucket();
              }
            }
            bucket.push(tok);
          }
          flushBucket();

          for (let i = 1; i < cleanCaps.length; i++) {
            if (cleanCaps[i - 1].end > cleanCaps[i].start) {
              cleanCaps[i - 1].end = Number(
                Math.max(cleanCaps[i - 1].start + 0.05, cleanCaps[i].start).toFixed(3)
              );
            }
          }

          // Smart Duration Extension: bridge short gaps (< 2.5s) between slices,
          // and end the final caption immediately after the last spoken word (max 2.5s, never onto silent logo outro)
          const lastVoiceEndCap =
            !isLyrics && pcm.speechRanges.length > 0
              ? pcm.speechRanges[pcm.speechRanges.length - 1].end + 0.08
              : pcm.duration;
          for (let i = 0; i < cleanCaps.length; i++) {
            const cur = cleanCaps[i];
            const next = i < cleanCaps.length - 1 ? cleanCaps[i + 1] : null;
            if (next) {
              const hardCap = Number(Math.max(cur.start + 0.08, next.start - 0.05).toFixed(3));
              const gap = next.start - cur.end;
              if (gap > 0 && gap < 2.5) {
                cur.end = Math.max(cur.end, hardCap);
              }
              if (cur.end - cur.start < 1.8) {
                cur.end = Math.min(hardCap, Math.max(cur.end, Number((cur.start + 1.8).toFixed(3))));
              }
              cur.end = Number(Math.min(hardCap, Math.max(cur.start + 0.08, cur.end)).toFixed(3));
            } else {
              const lastHardCap = Number(
                Math.min(pcm.duration, lastVoiceEndCap, cur.start + 2.5).toFixed(3)
              );
              cur.end = Number(
                Math.min(lastHardCap, Math.max(cur.start + 0.08, cur.end)).toFixed(3)
              );
            }
          }

          const text =
            !Array.isArray(parsedUnknown) &&
            typeof parsedUnknown?.text === 'string' &&
            parsedUnknown.text.trim()
              ? parsedUnknown.text.trim()
              : cleanCaps.map((c) => c.text).join(' ').trim();
          res.json({
            text,
            captions: cleanCaps,
            phrases: splitTranscriptIntoPhrases(text, 3),
            duration: pcm.duration,
            silences: pcm.silences,
            speechRanges: pcm.speechRanges,
            engine: model,
          });
          return;
        } catch (err) {
          const e = err as { status?: number; message?: string };
          console.error(`[photo-video-transcribe] ${model} failed:`, e?.status, e?.message);
          if (e?.status === 403 || e?.status === 429 || (e?.message || '').includes('API_KEY_INVALID')) {
            throw err;
          }
        }
      }

      // Final fallback to dedicated transcribe model
      const { text, engine } = await transcribeWavWithFallback(wavBuf, locale);
      res.json({
        text,
        captions: [],
        phrases: splitTranscriptIntoPhrases(text, 3),
        duration: pcm.duration,
        silences: pcm.silences,
        speechRanges: pcm.speechRanges,
        engine,
      });
    } catch (err) {
      const info = formatApiError(err);
      res.status(info.status).json({ error: info.message });
    }
  }
);

// 6. AI Auto-Montage Director (One-click complete timeline edit plan)
app.post('/api/ai/auto-edit', async (req, res) => {
  if (!ensureApiKey(res)) return;
  const { prompt, clips, features, mood, pacing, locale, transcript } = req.body || {};
  if (!Array.isArray(clips) || clips.length === 0) {
    res.status(400).json({ error: 'يرجى إضافة مقطع فيديو أو صورة واحدة على الأقل إلى المخطط الزمني أولاً.' });
    return;
  }

  const realTranscript = typeof transcript === 'string' ? transcript.trim().slice(0, 6000) : '';
  const langLabel = locale === 'en' ? 'English' : 'Arabic (Modern Standard, crisp and natural)';
  const clipSummary = clips
    .map(
      (c: { id: string; name: string; kind: string; duration: number }, idx: number) =>
        `${idx + 1}. id="${c.id}" name="${c.name}" kind="${c.kind}" currentDuration=${Number(c.duration || 4).toFixed(1)}s`
    )
    .join('\n');

  const requested = {
    pacing: Boolean(features?.autoPacing),
    transitions: Boolean(features?.autoTransitions),
    motion: Boolean(features?.autoMotion),
    color: Boolean(features?.autoColor),
    captions: Boolean(features?.autoCaptions),
    voiceover: Boolean(features?.autoVoiceover),
    markers: Boolean(features?.autoMarkers),
  };

  const transcriptInstruction = realTranscript
    ? `- CRITICAL NO-HALLUCINATION RULE: The video's REAL spoken transcript is provided below. Base projectTitle, summary, markers labels, and captions strictly on what the speaker ACTUALLY says in the video!
- During instrumental music-only segments, applause, silence, or closing logo screens with no speaker, NEVER invent or hallucinate sentences, commentary, or generic descriptions.
- NEVER write generic editing-feature descriptions (like "opening shot in cinematic style", "dynamic pacing", or "balanced colors") as captions.`
    : `- CRITICAL NO-HALLUCINATION RULE: No clear human speech was detected (the audio may contain only music, applause, ambient sound, or silent closing logos). Leave the captions array STRICTLY EMPTY ([]). NEVER invent, guess, or fabricate sentences or generic descriptions as captions.`;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      system_instruction: `You are an elite film editor and creative director performing an automatic full montage.
Analyze the provided timeline clips, the real spoken transcript (if present), and user instructions, then return STRICTLY valid JSON matching the schema.
Language for all human text (projectTitle, summary, captions, voiceoverScript, markers labels): ${langLabel}.
Allowed transitionIn values: "none", "crossfade", "dip-black", "dip-white", "wipe-right", "wipe-up", "zoom-in", "slide-left".
Allowed speedRamp values: "normal", "slow-mo", "hyper", "flash-in", "hero-slow", "ease-out", "montage".
Allowed caption style values: "cinema", "bold-pop", "lower-third", "minimal".
Rules:
- Keep clipEdits containing EVERY clip id from the input list in the best order.
- Each clip duration must be between 2.2 and 8.0 seconds for images/short clips (for a single long video, keep duration closer to its natural length up to 18s or let the editor split it into scenes).
- Use noticeable percentage pan values for panXStart/panXEnd between -6 and 6 (NOT tiny decimals like 0.05).
- Use dynamic scale zoom (scaleStart 1.0 to 1.04, scaleEnd 1.18 to 1.26).
- Keep color grading clearly visible and cinematic across all clips (exposure -8..12, contrast 18..30, saturation 14..28, temperature -12..18, fade 0..10, vignette 18..30).
${transcriptInstruction}
- Write voiceoverScript only if there is NO spoken transcript in the video; otherwise set voiceoverScript to "".
- Place 3 to 8 concise scene markers reflecting the real topic/pacing of the video.`,
      input: `Clips on timeline:\n${clipSummary}\n\n${
        realTranscript ? `ACTUAL SPOKEN TRANSCRIPT FROM VIDEO:\n"""\n${realTranscript}\n"""\n\n` : 'No speech transcript was detected in the video.\n\n'
      }Target mood: ${String(mood || 'سينمائي متوازن')}\nTarget pacing: ${String(pacing || 'medium')}\nEnabled features: ${JSON.stringify(requested)}\nUser instructions: ${String(prompt || 'اصنع مونتاجاً سينمائياً جذاباً ومتناسقاً جاهزاً للنشر.')}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            projectTitle: { type: 'string' },
            summary: { type: 'string' },
            clipEdits: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  clipId: { type: 'string' },
                  duration: { type: 'number' },
                  transitionIn: { type: 'string' },
                  transitionDuration: { type: 'number' },
                  scaleStart: { type: 'number' },
                  scaleEnd: { type: 'number' },
                  panXStart: { type: 'number' },
                  panXEnd: { type: 'number' },
                  speedRamp: { type: 'string' },
                  exposure: { type: 'integer' },
                  contrast: { type: 'integer' },
                  saturation: { type: 'integer' },
                  temperature: { type: 'integer' },
                  fade: { type: 'integer' },
                  vignette: { type: 'integer' },
                },
                required: [
                  'clipId',
                  'duration',
                  'transitionIn',
                  'transitionDuration',
                  'scaleStart',
                  'scaleEnd',
                  'panXStart',
                  'panXEnd',
                  'speedRamp',
                  'exposure',
                  'contrast',
                  'saturation',
                  'temperature',
                  'fade',
                  'vignette',
                ],
              },
            },
            captions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  text: { type: 'string' },
                  start: { type: 'number' },
                  end: { type: 'number' },
                  style: { type: 'string' },
                },
                required: ['text', 'start', 'end', 'style'],
              },
            },
            voiceoverScript: { type: 'string' },
            markers: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  time: { type: 'number' },
                  label: { type: 'string' },
                },
                required: ['time', 'label'],
              },
            },
          },
          required: ['projectTitle', 'summary', 'clipEdits', 'captions', 'voiceoverScript', 'markers'],
        },
      },
      store: false,
    });

    const rawText = (interaction.output_text || '{}')
      .trim()
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    const parsed = JSON.parse(rawText || '{}');
    if (!realTranscript) {
      parsed.captions = [];
    }
    res.json(parsed);
  } catch (err) {
    const info = formatApiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

// Always return JSON (never HTML) for unknown /api/* routes or body-parser errors
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API route not found' });
});

app.use((err: { status?: number; type?: string; message?: string }, req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (req.path.startsWith('/api/')) {
    const status = err?.type === 'entity.too.large' ? 413 : err?.status && err.status >= 400 ? err.status : 500;
    const message =
      err?.type === 'entity.too.large'
        ? 'حجم الملف المرسل أكبر من الحد المسموح. جرّب مقطعاً أصغر.'
        : err?.message || 'حدث خطأ في الخادم.';
    res.status(status).json({ error: message });
    return;
  }
  next(err);
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  if (isProd) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);

    app.get('*', async (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      try {
        const indexPath = path.resolve(__dirname, 'index.html');
        let html = fs.readFileSync(indexPath, 'utf-8');
        html = await vite.transformIndexHtml(req.originalUrl, html);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (e) {
        next(e);
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Edit.Adel server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();

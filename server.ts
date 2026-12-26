import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const app = express();
app.use(express.json({ limit: '20mb' }));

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
    if (words.length <= maxWords + 1) {
      phrases.push(words.join(' '));
    } else {
      for (let i = 0; i < words.length; i += maxWords) {
        const chunk = words.slice(i, i + maxWords).join(' ').trim();
        if (chunk) phrases.push(chunk);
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

// 5. AI Audio Transcription -> Timeline Captions
app.post('/api/ai/transcribe', async (req, res) => {
  if (!ensureApiKey(res)) return;
  const { audioBase64, mimeType, locale } = req.body || {};
  if (!audioBase64 || typeof audioBase64 !== 'string') {
    res.status(400).json({ error: 'يرجى اختيار ملف صوتي للتفريغ.' });
    return;
  }

  const cleanBase64 = audioBase64.replace(/^data:[^;]+;base64,/, '');
  const prompt =
    locale === 'en'
      ? 'Transcribe this audio accurately with natural punctuation.'
      : 'فرّغ هذا المقطع الصوتي بدقّة تامة وباللغة التي يتحدث بها المتكلم مع علامات الترقيم.';

  try {
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.5-transcribe',
      input: [
        {
          type: 'audio',
          data: cleanBase64,
          mime_type: String(mimeType || 'audio/wav'),
        },
        {
          type: 'text',
          text: prompt,
        },
      ],
      store: false,
    });

    const text = interaction.output_text?.trim() || '';
    res.json({
      text,
      phrases: splitTranscriptIntoPhrases(text, 4),
    });
  } catch (err) {
    const info = formatApiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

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
    ? `- CRITICAL: The video's REAL spoken transcript is provided below. Base projectTitle, summary, markers labels, and captions strictly on what the speaker ACTUALLY says in the video!
- NEVER write generic editing-feature descriptions (like "opening shot in cinematic style", "dynamic pacing", or "balanced colors") as captions.`
    : `- If no transcript is available, leave the captions array EMPTY ([]). NEVER invent fake generic marketing or editing-feature descriptions as captions.`;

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
    res.json(parsed);
  } catch (err) {
    const info = formatApiError(err);
    res.status(info.status).json({ error: info.message });
  }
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
    console.log(`ClearCut Studio server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();

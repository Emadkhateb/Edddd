import { Capacitor } from '@capacitor/core';
import {
  PhotoToVideoTemplate,
  getPhotoMotionParams,
} from '../data/photoToVideoTemplates';
import {
  AspectRatio,
  AudioTrackState,
  CaptionItem,
  Locale,
  MediaAsset,
  MotionGraphicItem,
  ProjectState,
  TimelineMarker,
  VideoClip,
} from '../types/editor';
import {
  CaptionDialectMode,
  TimedCaptionSegment,
  alignCaptionsToSpeechRanges,
  analyzeAudioBuffer,
  getStoredGeminiApiKey,
  splitCaptionItemsForWordPop,
  transcribeMediaUrl,
} from './audioAnalysis';
import {
  VoiceoverPersona,
  buildVoiceoverCaptionLines,
  generateGeminiVoiceover,
} from './geminiTts';

export interface SelectedPhotoItem {
  id: string;
  file: File;
  name: string;
  blobUrl: string;
  width?: number;
  height?: number;
}

export interface SelectedAudioItem {
  file?: File;
  blobUrl: string;
  name: string;
  duration: number;
  peaks: number[];
  beatTimes: number[];
  source: 'upload' | 'voiceover';
  voiceoverScript?: string;
}

export interface PhotoToVideoBuildResult {
  assets: MediaAsset[];
  project: ProjectState;
  captionCount: number;
  transcriptionWarning?: string;
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const clean = base64.replace(/^data:[^;]+;base64,/, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

export async function inspectAudioBlob(blobUrl: string): Promise<{
  duration: number;
  peaks: number[];
  beatTimes: number[];
}> {
  const fallbackPeaks = Array.from({ length: 72 }, (_, i) =>
    Math.max(0.14, Math.min(0.95, 0.32 + Math.abs(Math.sin(i * 0.41)) * 0.55))
  );
  try {
    const analysis = await analyzeAudioBuffer(blobUrl, 108);
    if (analysis.duration > 0.2) {
      return {
        duration: Number(analysis.duration.toFixed(2)),
        peaks: analysis.peaks.length > 0 ? analysis.peaks : fallbackPeaks,
        beatTimes: analysis.beatTimes,
      };
    }
  } catch {
    // Fallback below to <audio> element metadata
  }

  const dur = await new Promise<number>((resolve) => {
    const el = document.createElement('audio');
    el.preload = 'metadata';
    const done = (v: number) => {
      el.onloadedmetadata = null;
      el.onerror = null;
      resolve(Number.isFinite(v) && v > 0.2 ? Number(v.toFixed(2)) : 12);
    };
    el.onloadedmetadata = () => done(el.duration);
    el.onerror = () => done(12);
    el.src = blobUrl;
  });

  return { duration: dur, peaks: fallbackPeaks, beatTimes: [] };
}

/**
 * Generates Arabic AI Voiceover via server route `/api/ai/voiceover` first (uses attached server key),
 * falling back cleanly to direct `generateGeminiVoiceover` (for standalone Android APK / client key).
 */
export async function synthesizePhotoVideoVoiceover(
  text: string,
  persona: VoiceoverPersona,
  locale: Locale
): Promise<{
  ok: boolean;
  audio?: SelectedAudioItem;
  error?: string;
}> {
  const cleanText = text.trim().slice(0, 2200);
  const isAr = locale === 'ar';
  if (cleanText.length < 2) {
    return {
      ok: false,
      error: isAr ? 'يرجى كتابة نص التعليق الصوتي أولاً.' : 'Please enter voiceover text first.',
    };
  }

  // 1) Try server-side proxy on Web
  if (!Capacitor.isNativePlatform()) {
    try {
      const resp = await fetch('/api/ai/voiceover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: cleanText,
          voice: persona.geminiVoice,
          style: persona.styleHint,
          locale,
        }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as { audioBase64?: string; mimeType?: string };
        if (data.audioBase64) {
          const blob = base64ToBlob(data.audioBase64, data.mimeType || 'audio/wav');
          const blobUrl = URL.createObjectURL(blob);
          const info = await inspectAudioBlob(blobUrl);
          const file = new File([blob], 'ai_voiceover.wav', { type: data.mimeType || 'audio/wav' });
          return {
            ok: true,
            audio: {
              file,
              blobUrl,
              name: isAr ? `تعليق صوتي (${persona.shortName})` : `AI Voiceover (${persona.shortName})`,
              duration: info.duration,
              peaks: info.peaks,
              beatTimes: info.beatTimes,
              source: 'voiceover',
              voiceoverScript: cleanText,
            },
          };
        }
      }
    } catch {
      // Fall through to client-side Gemini TTS if server route is unavailable
    }
  }

  // 2) Fallback: direct Gemini TTS using saved API key (APK or client key)
  const clientRes = await generateGeminiVoiceover(cleanText, persona, isAr);
  if (clientRes.ok && clientRes.blobUrl) {
    const info = await inspectAudioBlob(clientRes.blobUrl);
    return {
      ok: true,
      audio: {
        blobUrl: clientRes.blobUrl,
        name: isAr ? `تعليق صوتي (${persona.shortName})` : `AI Voiceover (${persona.shortName})`,
        duration: clientRes.duration || info.duration,
        peaks: clientRes.peaks || info.peaks,
        beatTimes: info.beatTimes,
        source: 'voiceover',
        voiceoverScript: cleanText,
      },
    };
  }

  return {
    ok: false,
    error:
      clientRes.error ||
      (isAr
        ? 'تعذّر توليد التعليق الصوتي حالياً. تأكد من الاتصال أو إعداد مفتاح API.'
        : 'Could not generate voiceover right now.'),
  };
}

/**
 * Splits total audio duration cleanly across N photos with ZERO black gaps.
 * In `beat-sync` mode, aligns clip boundaries to real detected audio beats.
 */
function computePhotoSegments(
  count: number,
  totalDur: number,
  beatTimes: number[],
  syncMode: 'even' | 'beat-sync'
): Array<{ start: number; duration: number }> {
  const safeCount = Math.max(1, count);
  const safeDur = Math.max(1, totalDur);

  if (safeCount === 1) {
    return [{ start: 0, duration: Number(safeDur.toFixed(3)) }];
  }

  if (syncMode === 'beat-sync' && beatTimes.length >= 2) {
    const usableBeats = beatTimes
      .filter((b) => b > 0.65 && b < safeDur - 0.65)
      .sort((a, b) => a - b);

    // Pick (safeCount - 1) well-spaced beat cuts covering [0, safeDur]
    if (usableBeats.length >= safeCount - 1) {
      const cuts: number[] = [];
      const minGap = Math.max(0.65, Math.min(1.6, safeDur / (safeCount * 1.9)));
      let prevCut = 0;

      for (let i = 1; i < safeCount; i++) {
        const ideal = (i / safeCount) * safeDur;
        let bestBeat = -1;
        let bestDiff = Infinity;
        for (const b of usableBeats) {
          if (b - prevCut < minGap) continue;
          const remainingPhotos = safeCount - i;
          if (safeDur - b < remainingPhotos * 0.55) continue;
          const diff = Math.abs(b - ideal);
          if (diff < bestDiff) {
            bestDiff = diff;
            bestBeat = b;
          }
        }
        if (bestBeat > prevCut) {
          cuts.push(bestBeat);
          prevCut = bestBeat;
        } else {
          // Safe fallback cut if beat spacing was too tight
          const fallbackCut = Number(Math.max(prevCut + 0.55, ideal).toFixed(3));
          cuts.push(Math.min(safeDur - 0.5, fallbackCut));
          prevCut = cuts[cuts.length - 1];
        }
      }

      const boundaries = [0, ...cuts, safeDur];
      const segments: Array<{ start: number; duration: number }> = [];
      for (let i = 0; i < boundaries.length - 1; i++) {
        const s = boundaries[i];
        const e = boundaries[i + 1];
        segments.push({
          start: Number(s.toFixed(3)),
          duration: Number(Math.max(0.4, e - s).toFixed(3)),
        });
      }
      return segments;
    }
  }

  // Exact equal split covering 0.00s..totalDur with zero gaps (supports up to 30+ photos accurately)
  const step = safeDur / safeCount;
  const segments: Array<{ start: number; duration: number }> = [];
  let cursor = 0;
  for (let i = 0; i < safeCount; i++) {
    const end = i === safeCount - 1 ? safeDur : Number(((i + 1) * step).toFixed(3));
    const dur = Number(Math.max(0.15, end - cursor).toFixed(3));
    segments.push({ start: Number(cursor.toFixed(3)), duration: dur });
    cursor = Number((cursor + dur).toFixed(3));
  }
  return segments;
}

async function transcribeAudioViaGemini25(
  audio: SelectedAudioItem,
  locale: Locale,
  dialect: CaptionDialectMode,
  onStatus?: (msg: string) => void
): Promise<{ segments: TimedCaptionSegment[]; warning?: string }> {
  const isAr = locale === 'ar';

  // 1) Try server endpoint (/api/ai/photo-video-transcribe using gemini-2.5-flash)
  if (!Capacitor.isNativePlatform()) {
    try {
      let rawBlob: Blob | null = audio.file ?? null;
      if (!rawBlob) {
        const r = await fetch(audio.blobUrl);
        if (r.ok) rawBlob = await r.blob();
      }
      if (rawBlob && rawBlob.size > 64 && rawBlob.size <= 40 * 1024 * 1024) {
        onStatus?.(
          isAr
            ? 'جاري إرسال الصوت إلى Gemini 2.5 Flash لتفريغ الكلمات والترجمة…'
            : 'Sending audio to Gemini 2.5 Flash for synced captions…'
        );
        const resp = await fetch(
          `/api/ai/photo-video-transcribe?locale=${encodeURIComponent(locale)}&dialect=${encodeURIComponent(dialect)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': rawBlob.type || 'audio/mpeg' },
            body: rawBlob,
          }
        );
        if (resp.ok) {
          const data = (await resp.json()) as {
            text?: string;
            captions?: TimedCaptionSegment[];
            phrases?: string[];
            speechRanges?: { start: number; end: number }[];
            duration?: number;
            noAudio?: boolean;
          };
          const inferredDur = data.duration && data.duration > 0.2 ? data.duration : audio.duration;
          if (Array.isArray(data.captions) && data.captions.length > 0) {
            return {
              segments: alignCaptionsToSpeechRanges(data.captions, data.speechRanges, inferredDur),
            };
          }
          if (data.text && data.text.trim()) {
            const built = buildVoiceoverCaptionLines(data.text.trim(), 0, inferredDur, 4);
            return { segments: built };
          }
          if (data.noAudio) {
            return { segments: [] };
          }
        }
      }
    } catch {
      // Fall through to direct client transcription below
    }
  }

  // 2) Fallback: direct Gemini 2.5 Flash client transcription (works in Android APK with saved key)
  const storedKey = getStoredGeminiApiKey();
  if (storedKey) {
    const res = await transcribeMediaUrl(
      audio.blobUrl,
      locale,
      onStatus,
      storedKey,
      dialect
    );
    if (res.captions.length > 0) {
      return { segments: res.captions };
    }
    if (res.error) {
      return { segments: [], warning: res.error };
    }
  }

  // 3) Final fallback: if the user typed an AI Voiceover script, sync exact script lines directly
  if (audio.source === 'voiceover' && audio.voiceoverScript?.trim()) {
    return {
      segments: buildVoiceoverCaptionLines(audio.voiceoverScript.trim(), 0, audio.duration, 4),
    };
  }

  return {
    segments: [],
    warning: isAr
      ? 'تم تجميع الصور والصوت بنجاح! لتفريغ كلمات الصوت تلقائياً أضف مفتاح Gemini API أو جرّب لاحقاً.'
      : 'Video assembled! Add a Gemini API key to auto-transcribe audio lyrics/speech.',
  };
}

/**
 * Full Photo-to-Video Auto-Assembly Engine:
 * - Splits audio duration cleanly across all photos (even or beat-sync) with ZERO black gaps
 * - Applies varied Ken Burns motion (zoom-in, zoom-out, pan-left, pan-right) to every photo
 * - Applies template transitions, color grading, and optional golden motion graphics
 * - Transcribes audio via Gemini 2.5 Flash into synced Arabic captions styled for the template
 */
export async function assemblePhotoToVideoProject(params: {
  photos: SelectedPhotoItem[];
  audio: SelectedAudioItem;
  template: PhotoToVideoTemplate;
  aspectRatio: AspectRatio;
  projectTitle: string;
  autoCaptions: boolean;
  dialect: CaptionDialectMode;
  locale: Locale;
  onStatus?: (msg: string, progressPct: number) => void;
}): Promise<PhotoToVideoBuildResult> {
  const {
    photos,
    audio,
    template,
    aspectRatio,
    projectTitle,
    autoCaptions,
    dialect,
    locale,
    onStatus,
  } = params;

  const isAr = locale === 'ar';
  const now = Date.now();
  const cappedPhotos = photos.slice(0, 30);
  const totalDur = Math.max(2, Number(audio.duration) || cappedPhotos.length * 3);

  onStatus?.(
    isAr
      ? `جاري توزيع ${cappedPhotos.length} صورة بدقة على طول الصوت (${(totalDur / Math.max(1, cappedPhotos.length)).toFixed(1)}ث لكل صورة)…`
      : `Pacing ${cappedPhotos.length} photos evenly across audio…`,
    18
  );

  // Build exact photo clip slices covering 0..totalDur
  const slices = computePhotoSegments(
    cappedPhotos.length,
    totalDur,
    audio.beatTimes,
    template.syncMode
  );

  const assets: MediaAsset[] = [];
  const clips: VideoClip[] = [];

  for (let i = 0; i < cappedPhotos.length; i++) {
    const p = cappedPhotos[i];
    const slice = slices[i];
    const assetId = `asset-p2v-${now}-${i}`;
    assets.push({
      id: assetId,
      name: p.name,
      kind: 'image',
      src: p.blobUrl,
      duration: slice.duration,
      width: p.width,
      height: p.height,
      thumbnail: p.blobUrl,
      isBlob: true,
    });

    // Varied camera motion per photo so no two adjacent photos repeat the same direction
    const motionEffect = template.motionPattern[i % template.motionPattern.length];
    const motionParams = getPhotoMotionParams(motionEffect, template.motionIntensity);
    const transitionIn =
      i === 0 ? 'none' : template.transitions[(i - 1) % template.transitions.length];
    const safeTransDur = Math.min(template.transitionDuration, slice.duration * 0.42);

    clips.push({
      id: `clip-p2v-${now}-${i}`,
      assetId,
      name: p.name,
      kind: 'image',
      src: p.blobUrl,
      start: slice.start,
      duration: slice.duration,
      sourceIn: 0,
      sourceDuration: slice.duration,
      opacity: 1,
      blendMode: 'source-over',
      transitionIn,
      transitionDuration: Number(Math.max(0.18, safeTransDur).toFixed(2)),
      grade: { ...template.grade },
      chromaKey: {
        enabled: false,
        color: '#00ff00',
        tolerance: 28,
        softness: 18,
        spill: 30,
        backdropColor: '#090A0F',
      },
      motion: {
        ...motionParams,
        rotation: 0,
        fitMode: 'cover',
        speed: 1,
        speedRamp: 'normal',
      },
      volume: 1,
      muted: true,
      track: 1,
    });
  }

  // Beat markers for Beat-Sync Reels template
  const markers: TimelineMarker[] =
    template.syncMode === 'beat-sync'
      ? clips.slice(1).map((c, idx) => ({
          id: `mk-p2v-${now}-${idx}`,
          time: c.start,
          label: isAr ? `نبضة ${idx + 1}` : `Beat ${idx + 1}`,
          kind: 'beat' as const,
        }))
      : [];

  // Audio asset + Audio track spanning exact audio duration
  const audioAssetId = `asset-audio-p2v-${now}`;
  assets.push({
    id: audioAssetId,
    name: audio.name,
    kind: 'audio',
    src: audio.blobUrl,
    duration: totalDur,
    isBlob: true,
  });

  const audioTrack: AudioTrackState = {
    id: `audio-p2v-${now}`,
    name: audio.name,
    src: audio.blobUrl,
    isAmbientSynth: false,
    start: 0,
    duration: totalDur,
    volume: 1,
    fadeIn: 0.25,
    fadeOut: Math.min(1.0, totalDur * 0.12),
    muted: false,
    peaks: audio.peaks,
  };

  // Optional AI transcription via Gemini 2.5 Flash
  let captions: CaptionItem[] = [];
  let transcriptionWarning: string | undefined;

  if (autoCaptions) {
    onStatus?.(
      isAr
        ? 'جاري تفريغ الصوت عبر Gemini 2.5 Flash ومزامنة الترجمة مع الصور…'
        : 'Transcribing audio with Gemini 2.5 Flash…',
      55
    );
    const trans = await transcribeAudioViaGemini25(audio, locale, dialect, (msg) =>
      onStatus?.(msg, 68)
    );
    transcriptionWarning = trans.warning;

    let segs = trans.segments;
    // Guarantee accurate script captions if user typed a voiceover script and STT came back empty
    if (segs.length === 0 && audio.source === 'voiceover' && audio.voiceoverScript?.trim()) {
      segs = buildVoiceoverCaptionLines(audio.voiceoverScript.trim(), 0, totalDur, 3);
      transcriptionWarning = undefined;
    }

    const mappedCaptions: CaptionItem[] = segs
      .filter((s) => s.text.trim().length > 0 && s.start < totalDur - 0.1)
      .sort((a, b) => a.start - b.start)
      .map((s, idx) => ({
        id: `cap-p2v-${now}-${idx}`,
        text: s.text.trim(),
        start: Number(Math.max(0, s.start).toFixed(2)),
        end: Number(Math.min(totalDur, Math.max(s.start + 0.35, s.end)).toFixed(2)),
        style: template.captionStyle,
        positionX: 50,
        positionY: Math.max(76, Math.min(88, template.captionPosY || 84)),
        fontScale: Math.max(0.84, Math.min(1.0, template.captionFontScale || 0.92)),
        color: template.captionColor,
        highlightColor: template.captionHighlightColor,
        animationId: template.captionAnim,
      }));

    // Enforce strict non-overlapping bottom captions so sentences never collide or stack
    for (let i = 1; i < mappedCaptions.length; i++) {
      const prev = mappedCaptions[i - 1];
      const cur = mappedCaptions[i];
      if (prev.end > cur.start - 0.04) {
        prev.end = Number(Math.max(prev.start + 0.18, cur.start - 0.04).toFixed(2));
      }
      if (cur.start < prev.end + 0.02) {
        cur.start = Number(Math.min(totalDur - 0.15, prev.end + 0.02).toFixed(2));
      }
      if (cur.end < cur.start + 0.2) {
        cur.end = Number(Math.min(totalDur, cur.start + 0.25).toFixed(2));
      }
    }
    const strictlyChunked = splitCaptionItemsForWordPop(mappedCaptions, 3, 1.9);
    captions = strictlyChunked.filter((c) => c.end > c.start + 0.1);
  }

  onStatus?.(
    isAr ? 'جاري تجميع المشهد وتجهيز القالب الذكي في المحرر…' : 'Assembling timeline & opening editor…',
    92
  );

  // Optional opening Motion Graphic for Showcase, Documentary, and Celebration templates
  const motionGraphics: MotionGraphicItem[] = [];
  if (template.introMotionGraphic) {
    const mg = template.introMotionGraphic;
    motionGraphics.push({
      id: `mg-p2v-${now}`,
      templateId: mg.templateId,
      text: projectTitle.trim() || (isAr ? mg.defaultTextAr : mg.defaultTextEn),
      subText: isAr ? mg.subTextAr : mg.subTextEn,
      accentColor: template.accentColor,
      start: 0.15,
      duration: Math.min(mg.duration, Math.max(1.5, totalDur * 0.45)),
      sfxId: mg.sfxId,
    });
  }

  const project: ProjectState = {
    title: projectTitle.trim() || (isAr ? `${template.titleAr} (صور + صوت)` : template.titleEn),
    aspectRatio,
    safeZone: 'none',
    fps: 30,
    clips,
    captions,
    audio: audioTrack,
    audio2: null,
    primaryAudioVisible: true,
    secondaryVideoEnabled: false,
    secondaryVideoVisible: true,
    captionSfx:
      template.captionSfxType !== 'none'
        ? {
            enabled: true,
            type: template.captionSfxType,
            volume: 0.45,
            trigger: 'line',
          }
        : undefined,
    sfxEvents: [],
    motionGraphics,
    markers,
  };

  onStatus?.(isAr ? 'اكتمل الإنشاء!' : 'Ready!', 100);

  return {
    assets,
    project,
    captionCount: captions.length,
    transcriptionWarning,
  };
}

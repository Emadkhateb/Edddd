import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  Clapperboard,
  Flag,
  KeyRound,
  LayoutGrid,
  Lightbulb,
  ListChecks,
  Loader2,
  Lock,
  Mic,
  MicOff,
  Music2,
  Palette,
  Plus,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Subtitles,
  Type,
  Volume2,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import {
  AI_VOICES,
  CAPTION_ACCENT_SWATCHES,
  CAPTION_SFX_OPTIONS,
  CAPTION_STYLES,
} from '../data/presets';
import { AI_EDIT_PRESETS, AiEditPreset, AiPresetCameraMotion } from '../data/aiPresets';
import { AiPresetGallery } from './AiPresetGallery';
import {
  AspectRatio,
  CaptionSfxType,
  CaptionStyleId,
  ColorFilterId,
  Locale,
  MotionEffectId,
  ProjectState,
  SilenceRegion,
  SpeedRampId,
  TextAnimationId,
  TransitionType,
} from '../types/editor';
import {
  CAPTION_DIALECT_OPTIONS,
  CAPTION_OFFSET_STORAGE,
  CaptionDialectMode,
  GEMINI_API_KEY_STORAGE,
  TimedCaptionSegment,
  analyzeAudioBuffer,
  callGeminiInteractionDirect,
  extractInteractionText,
  getStoredCaptionOffset,
  getStoredGeminiApiKey,
  transcribeMediaUrl,
} from '../utils/audioAnalysis';
import { previewCaptionSfx } from '../utils/captionSfx';
import { getLatestMasterVideo, resolveClipSourceUrl } from '../utils/projectMediaStore';

export interface AutoEditFeatures {
  autoPacing: boolean;
  autoCutSilence: boolean;
  autoTransitions: boolean;
  autoTransitionSfx: boolean;
  autoMotion: boolean;
  autoColor: boolean;
  autoCaptions: boolean;
  wordByWord: boolean;
  autoVoiceover: boolean;
  autoMusic: boolean;
  autoMarkers: boolean;
  addCtaCard: boolean;
  captionStyle?: CaptionStyleId | 'auto';
  captionHighlight?: string;
  captionColor?: string;
  captionAnimation?: TextAnimationId;
  cameraMotion?: AiPresetCameraMotion;
  colorLut?: string;
  colorFilter?: ColorFilterId;
  transitionStyle?: TransitionType;
  musicVolume?: number;
  captionSfxEnabled?: boolean;
  captionSfxType?: CaptionSfxType;
  captionSfxVolume?: number;
  captionSfxTrigger?: 'line' | 'word';
  wordPopAutoZoom?: boolean;
  editorialNewsMode?: boolean;
  editorialSpeakerName?: string;
}

export interface AutoEditPlan {
  projectTitle?: string;
  hookTitle?: string;
  summary?: string;
  clipEdits?: {
    clipId: string;
    duration?: number;
    transitionIn?: TransitionType;
    transitionDuration?: number;
    motionEffect?: MotionEffectId;
    scaleStart?: number;
    scaleEnd?: number;
    panXStart?: number;
    panXEnd?: number;
    speedRamp?: SpeedRampId;
    exposure?: number;
    contrast?: number;
    saturation?: number;
    temperature?: number;
    fade?: number;
    vignette?: number;
  }[];
  captions?: {
    text: string;
    start: number;
    end: number;
    style?: CaptionStyleId;
    highlightColor?: string;
  }[];
  voiceoverScript?: string;
  markers?: {
    time: number;
    label: string;
  }[];
  transcript?: string;
  speechDetected?: boolean;
  speechRanges?: { start: number; end: number }[];
  sourceAnalyzedDuration?: number;
  captionsAlreadyPostCut?: boolean;
  transcribeError?: string | null;
}

interface AiAutoEditModalProps {
  open: boolean;
  project: ProjectState;
  locale: Locale;
  initialPrompt?: string;
  initialPresetId?: string | null;
  onClose: () => void;
  onImportClick: () => void;
  onImportVideoDirect?: (file: File) => Promise<void>;
  onAspectChange?: (ratio: AspectRatio) => void;
  onGoManual?: () => void;
  onApplyAutoEdit: (
    plan: AutoEditPlan,
    features: AutoEditFeatures,
    voiceover?: { audioBase64: string; mimeType: string; script: string },
    pacing?: 'fast' | 'medium' | 'cinematic',
    detectedSilences?: SilenceRegion[]
  ) => Promise<void>;
}

const MOODS_AR = [
  'سينمائي فخم',
  'حماسي وسريع للريلز',
  'وثائقي هادئ',
  'دافئ وجذاب',
  'عصري وحيوي',
];
const MOODS_EN = [
  'Cinematic Luxury',
  'Energetic Reels',
  'Calm Documentary',
  'Warm & Inviting',
  'Modern & Punchy',
];

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

export function AiAutoEditModal({
  open,
  project,
  locale,
  initialPrompt,
  initialPresetId = null,
  onClose,
  onImportClick,
  onImportVideoDirect,
  onAspectChange,
  onGoManual,
  onApplyAutoEdit,
}: AiAutoEditModalProps) {
  const isAr = locale === 'ar';
  const moods = isAr ? MOODS_AR : MOODS_EN;

  const [apiKey, setApiKey] = useState<string>(() => getStoredGeminiApiKey());
  const [captionOffset, setCaptionOffset] = useState<number>(() => getStoredCaptionOffset());
  const [prompt, setPrompt] = useState('');
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null);
  const [mood, setMood] = useState(moods[1]);
  const [pacing, setPacing] = useState<'fast' | 'medium' | 'cinematic'>('fast');
  const [voice, setVoice] = useState(AI_VOICES[0].id);
  const [captionDialect, setCaptionDialect] = useState<CaptionDialectMode>('auto');
  const [showStylePanel, setShowStylePanel] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showKeyPanel, setShowKeyPanel] = useState(false);
  const [features, setFeatures] = useState<AutoEditFeatures>({
    autoPacing: true,
    autoCutSilence: true,
    autoTransitions: true,
    autoTransitionSfx: false,
    autoMotion: true,
    autoColor: true,
    autoCaptions: true,
    wordByWord: true,
    autoVoiceover: true,
    autoMusic: true,
    autoMarkers: true,
    addCtaCard: true,
    captionStyle: 'auto',
    captionHighlight: '#E2C275',
    captionSfxEnabled: false,
    captionSfxType: 'soft-pop',
    captionSfxVolume: 1.0,
    captionSfxTrigger: 'line',
    wordPopAutoZoom: false,
    editorialNewsMode: false,
    editorialSpeakerName: '',
  });

  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stepText, setStepText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const applyPresetToForm = (preset: AiEditPreset) => {
    setSelectedPresetId(preset.id);
    setCaptionDialect(preset.category === 'lyrics' ? 'lyrics' : 'auto');
    setPrompt(isAr ? preset.promptAr : preset.promptEn);
    setMood(isAr ? preset.config.moodAr : preset.config.moodEn);
    setPacing(preset.config.pacing);
    if (preset.aspectRatio && preset.aspectRatio !== project.aspectRatio) {
      onAspectChange?.(preset.aspectRatio);
    }
    setFeatures((prev) => ({
      ...prev,
      autoCutSilence: preset.config.autoCutSilence,
      wordByWord: preset.config.wordByWord,
      autoPacing: preset.config.autoPacing,
      autoTransitions: preset.config.autoTransitions,
      autoTransitionSfx: preset.config.autoTransitionSfx,
      autoMotion: preset.config.autoMotion,
      autoColor: preset.config.autoColor,
      autoCaptions: preset.config.autoCaptions,
      autoMusic: preset.config.autoMusic,
      autoVoiceover: preset.config.autoVoiceover,
      addCtaCard: preset.config.addCtaCard,
      captionStyle: preset.config.captionStyle,
      captionHighlight: preset.config.captionHighlight,
      captionColor: preset.config.captionColor,
      captionAnimation: preset.config.captionAnimation,
      cameraMotion: preset.config.cameraMotion,
      colorLut: preset.config.colorLut,
      colorFilter: preset.config.colorFilter,
      transitionStyle: preset.config.transitionStyle,
      musicVolume: preset.config.musicVolume,
      wordPopAutoZoom:
        preset.config.cameraMotion === 'punch-zoom' || preset.config.captionStyle === 'word-pop',
      editorialNewsMode: Boolean(preset.config.editorialNewsMode),
    }));
  };

  useEffect(() => {
    if (open) {
      const storedKey = getStoredGeminiApiKey();
      setApiKey(storedKey);
      setCaptionOffset(getStoredCaptionOffset());
      setError(null);
      setStepText('');
      setMood(isAr ? MOODS_AR[1] : MOODS_EN[1]);
      setShowKeyPanel(!storedKey);
      if (initialPresetId) {
        const matched = AI_EDIT_PRESETS.find((p) => p.id === initialPresetId);
        if (matched) {
          applyPresetToForm(matched);
        }
      } else if (initialPrompt && initialPrompt.trim()) {
        setSelectedPresetId(null);
        setCaptionDialect(/أغنية|كلمات|طرب|lyrics|song/i.test(initialPrompt) ? 'lyrics' : 'auto');
        setPrompt(initialPrompt.trim());
      } else {
        setSelectedPresetId(null);
        setCaptionDialect('auto');
      }
    } else {
      recRef.current?.stop();
      setListening(false);
      setShowStylePanel(false);
      setShowAdvanced(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, isAr, initialPrompt, initialPresetId]);

  useEffect(() => {
    if (!open || busy) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, busy, onClose]);

  if (!open) return null;

  const track1Clips = project.clips.filter((c) => (c.track ?? 1) === 1);
  const preservedMasterVideo = getLatestMasterVideo();
  const hasExistingProjectVideo =
    track1Clips.some((c) => c.kind === 'video') ||
    project.clips.some((c) => c.kind === 'video') ||
    Boolean(preservedMasterVideo?.blobUrl);

  const toggleFeature = (key: keyof AutoEditFeatures) => {
    setFeatures((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const updateCaptionOffset = (next: number) => {
    const clamped = Math.max(-2, Math.min(2, Number(next.toFixed(2))));
    setCaptionOffset(clamped);
    try {
      localStorage.setItem(CAPTION_OFFSET_STORAGE, String(clamped));
    } catch {
      // ignore storage errors
    }
  };

  const handleVoiceCommand = () => {
    if (listening && recRef.current) {
      recRef.current.stop();
      setListening(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      setError(
        isAr
          ? 'المتصفح الحالي لا يدعم الأوامر الصوتية — يمكنك الكتابة مباشرة أو اختيار أمر سريع.'
          : 'Voice commands are not supported in this browser — type or pick a quick command.'
      );
      return;
    }
    setError(null);
    const rec = new SR();
    rec.lang = isAr ? 'ar-SA' : 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (ev) => {
      const spoken = ev.results?.[0]?.[0]?.transcript?.trim();
      if (spoken) {
        setPrompt((prev) => (prev ? `${prev} ${spoken}` : spoken));
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    try {
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const resolveAutoCaptionTemplate = (): { style: CaptionStyleId; highlightColor: string } => {
    const selected = features.captionStyle;
    if (selected && selected !== 'auto') {
      const meta = CAPTION_STYLES.find((s) => s.id === selected);
      return {
        style: selected,
        highlightColor: features.captionHighlight || meta?.defaultHighlight || '#FACC15',
      };
    }
    const lowerMood = mood.toLowerCase();
    if (mood.includes('حماسي') || lowerMood.includes('energetic')) {
      return { style: 'bold-pop', highlightColor: '#FACC15' };
    }
    if (mood.includes('سينمائي') || lowerMood.includes('cinematic')) {
      return { style: 'cinema', highlightColor: '#FFFFFF' };
    }
    if (mood.includes('عصري') || lowerMood.includes('modern') || lowerMood.includes('punchy')) {
      return { style: 'neon-glow', highlightColor: '#A855F7' };
    }
    if (
      mood.includes('دافئ') ||
      lowerMood.includes('warm') ||
      mood.includes('وثائقي') ||
      lowerMood.includes('calm') ||
      lowerMood.includes('documentary')
    ) {
      return { style: 'modern-pill', highlightColor: '#FFFFFF' };
    }
    return {
      style: features.wordByWord ? 'bold-pop' : 'cinema',
      highlightColor: features.wordByWord ? '#E2C275' : '#FFFFFF',
    };
  };

  // Use Gemini's real timestamped captions DIRECTLY — never pass them through linear redistribution!
  const applyOffsetToGeminiCaptions = (
    geminiCaptions: TimedCaptionSegment[],
    analyzedDur: number
  ) => {
    const { style, highlightColor } = resolveAutoCaptionTemplate();
    if (!geminiCaptions.length) return [];
    const maxDur = analyzedDur > 0.5 ? analyzedDur : Math.max(...geminiCaptions.map((c) => c.end)) + 2;
    return geminiCaptions
      .filter(
        (c) =>
          c &&
          typeof c.text === 'string' &&
          c.text.trim().length > 0 &&
          Number.isFinite(c.start) &&
          Number.isFinite(c.end)
      )
      .map((seg) => {
        const start = Math.max(0, Number((seg.start + captionOffset).toFixed(3)));
        const rawEnd = Number((seg.end + captionOffset).toFixed(3));
        const end = Math.max(start + 0.08, Math.min(maxDur + Math.max(0, captionOffset), rawEnd));
        return {
          text: seg.text.trim(),
          start,
          end: Number(end.toFixed(3)),
          style,
          highlightColor,
        };
      });
  };

  const buildLocalAutoEditPlan = (
    realTranscript: string,
    geminiCaptions: TimedCaptionSegment[],
    speechRanges: { start: number; end: number }[],
    analyzedDur: number
  ): AutoEditPlan => {
    const isFast = pacing === 'fast';
    const isCalm = pacing === 'cinematic';
    const transitions: TransitionType[] = [
      'zoom-in',
      'whip-right',
      'crossfade',
      'whip-left',
      'wipe-right',
      'slide-left',
      'dip-black',
    ];
    const ramps: SpeedRampId[] = isFast
      ? ['flash-in', 'montage', 'hyper']
      : isCalm
        ? ['hero-slow', 'slow-mo']
        : ['ease-out', 'normal'];

    const isWarm = mood.includes('دافئ') || mood.toLowerCase().includes('warm');
    const isEnergetic = mood.includes('حماسي') || mood.toLowerCase().includes('energetic') || mood.includes('عصري');

    const motionVariety: MotionEffectId[] = isFast
      ? ['punch-zoom', 'zoom-in', 'handheld', 'zoom-out', 'pan-right', 'pan-left']
      : isCalm
        ? ['zoom-in', 'pan-right', 'zoom-out', 'pan-left']
        : ['zoom-in', 'zoom-out', 'punch-zoom', 'pan-right', 'pan-left'];

    const clipEdits = track1Clips.map((c, idx) => ({
      clipId: c.id,
      duration: c.duration,
      transitionIn: idx === 0 ? ('none' as TransitionType) : transitions[idx % transitions.length],
      transitionDuration: isFast ? 0.34 : isCalm ? 0.6 : 0.46,
      motionEffect: motionVariety[idx % motionVariety.length],
      scaleStart: idx % 2 === 0 ? 1.0 : 1.24,
      scaleEnd: idx % 2 === 0 ? 1.22 : 1.03,
      panXStart: idx % 2 === 0 ? -5 : 5,
      panXEnd: idx % 2 === 0 ? 5 : -5,
      speedRamp: ramps[idx % ramps.length],
      exposure: isEnergetic ? 6 : 4,
      contrast: isEnergetic ? 26 : 20,
      saturation: isEnergetic ? 22 : 16,
      temperature: isWarm ? 14 : isEnergetic ? 8 : -2,
      fade: isCalm ? 10 : 4,
      vignette: 24,
    }));

    const realCaptions = applyOffsetToGeminiCaptions(geminiCaptions, analyzedDur);
    const derivedHook = (() => {
      const fromSpeech = realTranscript.trim().split(/\s+/).filter(Boolean).slice(0, 5).join(' ');
      if (fromSpeech.length >= 4) return fromSpeech.length > 36 ? `${fromSpeech.slice(0, 34).trim()}…` : fromSpeech;
      const fromPrompt = prompt.trim().split(/\s+/).filter(Boolean).slice(0, 5).join(' ');
      if (fromPrompt.length >= 4) return fromPrompt.length > 36 ? `${fromPrompt.slice(0, 34).trim()}…` : fromPrompt;
      const fromTitle = (project.title || '').trim();
      if (fromTitle && fromTitle !== 'مشروع جديد' && fromTitle !== 'Untitled Project') {
        return fromTitle.length > 36 ? `${fromTitle.slice(0, 34).trim()}…` : fromTitle;
      }
      return isAr ? 'اكتشف التفاصيل ✨' : 'Watch This ✨';
    })();

    return {
      projectTitle: project.title,
      hookTitle: derivedHook,
      summary:
        realCaptions.length > 0
          ? isAr
            ? 'تم تفريغ كلام الفيديو وتنفيذ المونتاج والحركات والألوان والترجمة المتزامنة.'
            : 'Video speech transcribed and full montage applied with synced captions.'
          : isAr
            ? 'تم تنفيذ المونتاج والحركات والألوان والانتقالات (لم يُرصد كلام واضح في الفيديو).'
            : 'Montage applied with cuts, motion, and color (no clear speech detected).',
      clipEdits,
      captions: realCaptions,
      voiceoverScript: '',
      markers: [],
      transcript: realTranscript,
      speechDetected: realCaptions.length > 0,
      speechRanges,
      sourceAnalyzedDuration: analyzedDur,
    };
  };

  const handleRunAutoEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (track1Clips.length === 0 && !preservedMasterVideo?.blobUrl) {
      if (onImportVideoDirect) {
        fileInputRef.current?.click();
      } else {
        onClose();
        onImportClick();
      }
      return;
    }

    const cleanKey = apiKey.trim();
    if (!cleanKey) {
      setShowKeyPanel(true);
      setError(
        isAr
          ? 'يرجى إدخال مفتاح Google Gemini API أولاً (يُحفظ تلقائياً على جهازك).'
          : 'Please enter your Google Gemini API key first (saved locally on your device).'
      );
      return;
    }

    setBusy(true);
    setError(null);
    setStepText(
      isAr
        ? '1/4 — جاري استخراج الصوت من الفيديو وتحليل الصمت والإيقاع…'
        : '1/4 — Extracting video audio and analyzing silence & pacing…'
    );

    try {
      let detectedSilences: SilenceRegion[] = [];
      let speechRanges: { start: number; end: number }[] = [];
      let geminiCaptions: TimedCaptionSegment[] = [];
      let analyzedDuration = track1Clips.reduce((s, c) => s + c.duration, 0);
      let realTranscript = '';

      const firstVideo =
        track1Clips.find((c) => c.kind === 'video') ||
        project.clips.find((c) => c.kind === 'video');
      const resolvedFirstVideoSrc = firstVideo ? resolveClipSourceUrl(firstVideo) : '';
      const analyzeSrc =
        resolvedFirstVideoSrc ||
        preservedMasterVideo?.blobUrl ||
        (project.audio.src && !project.audio.isAmbientSynth ? project.audio.src : null) ||
        (project.audio2?.src && !project.audio2.isAmbientSynth ? project.audio2.src : null);

      let transcribeWarning: string | null = null;
      let captionsAlreadyPostCut = false;
      let precomputedKeptRanges: { start: number; end: number }[] | undefined = undefined;

      // Step 1: Detect real silences BEFORE transcription so Gemini 2.5 Flash transcribes the post-cut timeline 1:1
      if (analyzeSrc && features.autoCutSilence && firstVideo && firstVideo.duration >= 4) {
        try {
          setStepText(
            isAr
              ? '1/4 — جاري تحليل الصمت وبناء نقاط القص الدقيقة…'
              : '1/4 — Detecting silence and computing cut points…'
          );
          const preAnalysis = await analyzeAudioBuffer(analyzeSrc, 96);
          detectedSilences = preAnalysis.silences;

          const clipStart = firstVideo.sourceIn || 0;
          const clipEnd = clipStart + firstVideo.duration;
          const sortedSil = [...detectedSilences]
            .filter((s) => s.end > clipStart + 0.1 && s.start < clipEnd - 0.1 && s.end - s.start >= 0.55)
            .sort((a, b) => a.start - b.start);

          const voiced: { start: number; end: number }[] = [];
          let pos = clipStart;
          for (const sil of sortedSil) {
            const segEnd = Math.max(pos, Math.min(clipEnd, sil.start + 0.08));
            if (segEnd - pos >= 0.8) {
              voiced.push({ start: Number(pos.toFixed(2)), end: Number(segEnd.toFixed(2)) });
            }
            pos = Math.max(pos, sil.end - 0.06);
          }
          if (clipEnd - pos >= 0.8) {
            voiced.push({ start: Number(pos.toFixed(2)), end: Number(clipEnd.toFixed(2)) });
          }

          if (voiced.length >= 2) {
            precomputedKeptRanges = voiced;
          }
        } catch {
          detectedSilences = [];
        }
      }

      // Step 2: Run Gemini 2.5 Flash transcription AFTER computing silence cuts so timestamps match 100%
      const activePreset = selectedPresetId
        ? AI_EDIT_PRESETS.find((p) => p.id === selectedPresetId)
        : null;
      const effectiveDialect: CaptionDialectMode =
        captionDialect !== 'auto'
          ? captionDialect
          : activePreset?.category === 'lyrics' || /أغنية|كلمات|طرب|lyrics|song/i.test(prompt)
            ? 'lyrics'
            : 'auto';

      if (analyzeSrc && (features.autoCaptions || features.wordByWord)) {
        const result = await transcribeMediaUrl(
          analyzeSrc,
          locale,
          (status) => {
            setStepText(isAr ? `2/4 — ${status}` : `2/4 — ${status}`);
          },
          cleanKey,
          effectiveDialect,
          precomputedKeptRanges
        );
        realTranscript = result.text;
        geminiCaptions = result.captions?.length ? result.captions : result.segments || [];
        if (detectedSilences.length === 0) {
          detectedSilences = result.silences;
        }
        speechRanges = result.speechRanges;
        if (result.duration > 0.3) analyzedDuration = result.duration;
        captionsAlreadyPostCut = Boolean(result.alignedToKeptRanges);
        transcribeWarning = result.error;
      }

      if (transcribeWarning && !realTranscript) {
        setError(transcribeWarning);
      }

      setStepText(
        isAr
          ? '3/4 — جاري تصميم التقطيع والحركات والألوان والانتقالات…'
          : '3/4 — Building cuts, motion, color grading and transitions…'
      );

      let plan: AutoEditPlan | null = null;
      const langLabel = locale === 'en' ? 'English' : 'Arabic (Modern Standard, crisp and natural)';
      const clipSummary = track1Clips
        .map(
          (c, idx) =>
            `${idx + 1}. id="${c.id}" name="${c.name}" kind="${c.kind}" currentDuration=${Number(c.duration || 4).toFixed(1)}s`
        )
        .join('\n');

      const transcriptInstruction = realTranscript
        ? `- CRITICAL NO-HALLUCINATION RULE: Base projectTitle, summary, and marker labels strictly on the REAL spoken transcript below. During instrumental music-only intervals, applause, silence, or closing logo screens with no speaker, NEVER invent or fabricate caption sentences.
- NEVER invent generic editing-feature descriptions as captions.`
        : `- CRITICAL NO-HALLUCINATION RULE: No clear human speech was detected (music-only, ambient noise, or silent logo screen). Leave captions strictly EMPTY ([]). NEVER invent, guess, or fabricate fake sentences or descriptions as captions.`;

      const lowerPrompt = prompt.trim().toLowerCase();
      const promptRequestsVoiceover =
        /(تعليق صوتي|فويس اوفر|فويس أوفر|voiceover|voice over|narrat|راوي)/i.test(lowerPrompt);

      const planRes = await callGeminiInteractionDirect(
        cleanKey,
        {
          model: 'gemini-3.5-flash-lite',
          system_instruction: `You are an elite film editor performing an automatic full montage. Return STRICTLY valid JSON matching the schema. Language: ${langLabel}.
Allowed transitionIn: "none", "crossfade", "dip-black", "dip-white", "wipe-right", "wipe-up", "zoom-in", "slide-left", "whip-right", "whip-left".
Allowed motionEffect: "zoom-in", "zoom-out", "punch-zoom", "pan-left", "pan-right", "handheld". Vary motionEffect dynamically across scenes (slow zoom-in/pan for calm shots, punch-zoom/handheld for energetic or opening shots).
Allowed speedRamp: "normal", "slow-mo", "hyper", "flash-in", "hero-slow", "ease-out", "montage".
Use noticeable panXStart/panXEnd (-6..6), scaleStart (1.0..1.04), scaleEnd (1.18..1.26), and visible color grading (contrast 18..30, saturation 14..28, vignette 18..30).
Also generate a catchy, short 2-5 word "hookTitle" to display during the first 2 seconds of the video as an opening title hook.
${transcriptInstruction}
${
  promptRequestsVoiceover
    ? 'The user explicitly requested a voiceover — ALWAYS write a concise, engaging voiceoverScript matching the video topic.'
    : 'Write voiceoverScript only if there is NO spoken transcript; otherwise set voiceoverScript to "".'
}`,
          input: `Clips:\n${clipSummary}\n\n${
            realTranscript
              ? `ACTUAL SPOKEN TRANSCRIPT:\n"""\n${realTranscript.slice(0, 6000)}\n"""\n\n`
              : 'No speech transcript was detected.\n\n'
          }Mood: ${mood}\nPacing: ${pacing}\nUser instructions: ${prompt.trim() || 'اصنع مونتاجاً سينمائياً جذاباً.'}`,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                projectTitle: { type: 'string' },
                hookTitle: { type: 'string' },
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
                      motionEffect: { type: 'string' },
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
                    required: ['clipId', 'duration', 'transitionIn', 'transitionDuration'],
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
                    required: ['text', 'start', 'end'],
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
              required: ['projectTitle', 'hookTitle', 'summary', 'clipEdits', 'captions', 'voiceoverScript', 'markers'],
            },
          },
          store: false,
        },
        35000
      );

      if (planRes.ok && planRes.data) {
        try {
          const rawText = extractInteractionText(planRes.data)
            .replace(/^```json\s*/i, '')
            .replace(/^```\s*/i, '')
            .replace(/```$/i, '')
            .trim();
          const parsed = JSON.parse(rawText || '{}') as AutoEditPlan;
          if (Array.isArray(parsed.clipEdits)) {
            plan = parsed;
          }
        } catch {
          plan = null;
        }
      }

      const fallbackPlan = buildLocalAutoEditPlan(realTranscript, geminiCaptions, speechRanges, analyzedDuration);
      const syncedCaptions =
        realTranscript.trim().length > 0
          ? applyOffsetToGeminiCaptions(geminiCaptions, analyzedDuration)
          : [];
      const finalPlan: AutoEditPlan = plan
        ? {
            ...plan,
            hookTitle: (plan.hookTitle && plan.hookTitle.trim()) || fallbackPlan.hookTitle,
            captions: syncedCaptions,
            transcript: realTranscript,
            speechDetected: syncedCaptions.length > 0 || realTranscript.trim().length > 0,
            speechRanges,
            sourceAnalyzedDuration: analyzedDuration,
            captionsAlreadyPostCut,
            transcribeError: transcribeWarning,
          }
        : {
            ...fallbackPlan,
            captionsAlreadyPostCut,
            transcribeError: transcribeWarning,
          };

      let voiceoverResult: { audioBase64: string; mimeType: string; script: string } | undefined;

      const hasRealSpeech = realTranscript.length > 2;
      if (
        (!hasRealSpeech || promptRequestsVoiceover) &&
        features.autoVoiceover &&
        finalPlan.voiceoverScript &&
        finalPlan.voiceoverScript.trim().length > 3
      ) {
        setStepText(
          isAr
            ? '4/4 — جاري توليد التعليق الصوتي الذكي…'
            : '4/4 — Generating AI voiceover narration…'
        );
        const vRes = await callGeminiInteractionDirect(
          cleanKey,
          {
            model: 'gemini-3.8-flash-lite-tts',
            input: [
              {
                type: 'text',
                text: finalPlan.voiceoverScript.trim().slice(0, 2000),
                annotations: [{ type: 'speech_metadata', style: mood }],
              },
            ],
            response_format: { type: 'audio' },
            generation_config: {
              speech_config: [
                {
                  language: locale === 'en' ? 'en-US' : 'ar-XA',
                  voice,
                },
              ],
            },
            store: false,
          },
          28000
        );
        const ttsObj = vRes.data as {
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
        if (vRes.ok && outAudio?.data) {
          voiceoverResult = {
            audioBase64: outAudio.data,
            mimeType: outAudio.mime_type || 'audio/wav',
            script: finalPlan.voiceoverScript,
          };
        }
      }

      const promptRequestsTransitionSfx =
        /(ووش|whoosh|مؤثرات صوتي|مؤثر صوتي|أصوات انتقال|صوت انتقال|اصوات انتقال|sfx|transition sound|sound effect)/i.test(
          lowerPrompt
        );
      const effectiveFeatures: AutoEditFeatures = {
        ...features,
        autoTransitionSfx: Boolean(features.autoTransitionSfx || promptRequestsTransitionSfx),
      };

      setStepText(
        isAr
          ? '4/4 — جاري تطبيق المونتاج والترجمات والموسيقى على الخط الزمني…'
          : '4/4 — Applying cuts, captions, color and music onto timeline…'
      );
      await onApplyAutoEdit(finalPlan, effectiveFeatures, voiceoverResult, pacing, detectedSilences);
      onClose();
    } catch (err) {
      setError((err as Error).message || (isAr ? 'حدث خطأ غير متوقع.' : 'Unexpected error.'));
    } finally {
      setBusy(false);
    }
  };

  const featureItems: {
    key: keyof AutoEditFeatures;
    label: string;
    icon: React.ReactNode;
  }[] = [
    { key: 'autoCutSilence', label: isAr ? 'حذف الصمت والتكرار' : 'Cut Silence', icon: <Zap className="w-3.5 h-3.5 text-[#E2C275]" /> },
    { key: 'wordByWord', label: isAr ? 'ترجمة كلمة بكلمة' : 'Word Highlight', icon: <Subtitles className="w-3.5 h-3.5 text-[#4FD1C5]" /> },
    { key: 'autoPacing', label: isAr ? 'تقطيع حسب الإيقاع' : 'Smart Pacing', icon: <Scissors className="w-3.5 h-3.5 text-[#EC4899]" /> },
    { key: 'autoTransitions', label: isAr ? 'انتقالات بصرية (بدون صوت)' : 'Visual Transitions', icon: <Clapperboard className="w-3.5 h-3.5 text-[#60A5FA]" /> },
    { key: 'autoTransitionSfx', label: isAr ? 'أصوات انتقالات (SFX)' : 'Transition SFX', icon: <Volume2 className="w-3.5 h-3.5 text-[#FDE68A]" /> },
    { key: 'autoMotion', label: isAr ? 'حركة وتكبير' : 'Motion & Zoom', icon: <Sparkles className="w-3.5 h-3.5 text-[#A855F7]" /> },
    { key: 'autoColor', label: isAr ? 'تنسيق الألوان' : 'Color Grade', icon: <Palette className="w-3.5 h-3.5 text-[#F472B6]" /> },
    { key: 'autoCaptions', label: isAr ? 'إدراج النصوص تلقائياً' : 'Auto Captions', icon: <Type className="w-3.5 h-3.5 text-[#4FD1C5]" /> },
    { key: 'autoMusic', label: isAr ? 'موسيقى خلفية' : 'Music Bed', icon: <Music2 className="w-3.5 h-3.5 text-[#38BDF8]" /> },
    { key: 'autoVoiceover', label: isAr ? 'تعليق صوتي ذكي' : 'AI Voiceover', icon: <Mic className="w-3.5 h-3.5 text-[#E2C275]" /> },
    { key: 'addCtaCard', label: isAr ? 'بطاقة متابعة بالنهاية' : 'CTA Card', icon: <Flag className="w-3.5 h-3.5 text-[#34D399]" /> },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
      onClick={() => !busy && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-auto-edit-title"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*,image/*"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (file && onImportVideoDirect) {
            await onImportVideoDirect(file);
            e.target.value = '';
          }
        }}
      />

      <form
        onSubmit={handleRunAutoEdit}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-xl h-[96dvh] sm:h-auto sm:max-h-[92dvh] rounded-t-3xl sm:rounded-3xl modal-aura-bg border border-white/10 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Top Row: Close & API Key Trigger */}
        <div className="px-4 pt-3.5 pb-1 flex items-center justify-between shrink-0">
          <button
            type="button"
            disabled={busy}
            onClick={() => setShowKeyPanel((v) => !v)}
            className={`h-9 px-3 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
              apiKey.trim()
                ? 'bg-[#13151D]/80 border-white/10 text-[#B8BFCE] hover:text-white'
                : 'bg-[#E2C275]/15 border-[#E2C275]/50 text-[#E2C275]'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>
              {apiKey.trim()
                ? isAr
                  ? 'مفتاح API محفوظ'
                  : 'API Key Ready'
                : isAr
                  ? 'أضف مفتاح API'
                  : 'Add API Key'}
            </span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="w-9 h-9 rounded-full bg-white/8 hover:bg-white/15 flex items-center justify-center text-[#D4D8E1] disabled:opacity-40 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto studio-scroll px-5 pb-4 space-y-4">
          {/* Glowing Circular AI Orb + Headline (matching screenshot 2) */}
          <div className="flex flex-col items-center text-center pt-1 pb-1 space-y-2.5">
            <div className="w-20 h-20 rounded-full p-[3px] ai-orb-ring ai-orb-glow flex items-center justify-center">
              <div className="w-full h-full rounded-full bg-[#191426] flex items-center justify-center">
                <Sparkles className="w-8 h-8 text-white" strokeWidth={2.1} />
              </div>
            </div>
            <div className="space-y-1">
              <h2
                id="ai-auto-edit-title"
                className="text-xl font-extrabold bg-gradient-to-l from-[#4FD1C5] via-[#C084FC] to-[#F472B6] bg-clip-text text-transparent"
              >
                {isAr ? 'المساعد الذكي Edit.Adel AI' : 'Edit.Adel AI'}
              </h2>
              <p className="text-xs sm:text-sm text-[#B8BFCE] max-w-sm leading-relaxed">
                {isAr
                  ? 'أخبرني بما تريد، وسأنفذه على الخط الزمني أمامك — مع إمكانية التراجع في أي خطوة'
                  : 'Tell me what you want and I will edit it on your timeline — undoable at any step'}
              </p>
            </div>
          </div>

          {/* Gemini API Key Drawer (auto-opens when key is missing) */}
          {showKeyPanel && (
            <div className="p-3 rounded-2xl bg-[#13151D] border border-[#E2C275]/40 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <label htmlFor="gemini-api-key-input" className="font-bold text-[#E2C275]">
                  {isAr ? 'مفتاح Google Gemini API (يُحفظ تلقائياً):' : 'Google Gemini API Key (auto-saved):'}
                </label>
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] text-[#4FD1C5] hover:underline shrink-0"
                >
                  {isAr ? 'احصل على مفتاح' : 'Get Key'}
                </a>
              </div>
              <input
                id="gemini-api-key-input"
                type="password"
                dir="ltr"
                autoComplete="off"
                value={apiKey}
                disabled={busy}
                onChange={(e) => {
                  const v = e.target.value;
                  setApiKey(v);
                  try {
                    localStorage.setItem(GEMINI_API_KEY_STORAGE, v.trim());
                  } catch {
                    // ignore storage errors
                  }
                }}
                placeholder="AIzaSy..."
                className="w-full h-10 px-3 rounded-xl bg-[#090A0F] border border-white/10 text-white text-xs font-mono focus:outline-none focus:border-[#E2C275]"
              />
            </div>
          )}

          {/* Large "اختر مقاطع الفيديو" Import Card (matching screenshot 2) */}
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (onImportVideoDirect) {
                fileInputRef.current?.click();
              } else {
                onClose();
                onImportClick();
              }
            }}
            className="w-full p-4 rounded-2xl bg-[#1B1321]/85 hover:bg-[#23192B] border border-[#EC4899]/35 flex items-center justify-between gap-3 text-start transition-colors"
          >
            <span className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#4FD1C5]/25 to-[#EC4899]/25 border border-white/15 flex items-center justify-center text-white shrink-0">
              <Plus className="w-6 h-6" />
            </span>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-extrabold text-white">
                {isAr ? 'اختر مقاطع الفيديو' : 'Choose video clips'}
              </div>
              <div className="text-xs text-[#98A0B3] flex items-center gap-1.5 mt-0.5 truncate">
                <Lock className="w-3 h-3 shrink-0" />
                <span>
                  {hasExistingProjectVideo
                    ? isAr
                      ? 'الفيديو الأصلي محفوظ — سيتم تطبيق التعديلات الجديدة عليه مباشرة'
                      : 'Original video preserved — new edits will apply directly to it'
                    : track1Clips.length > 0
                      ? isAr
                        ? `${track1Clips.length} لقطة جاهزة على الخط الزمني — اضغط لإضافة المزيد`
                        : `${track1Clips.length} clip(s) loaded — tap to add more`
                      : isAr
                        ? 'فيديو واحد أو أكثر من جهازك'
                        : 'One or more videos from your device'}
                </span>
              </div>
            </div>
          </button>

          {/* Command Prompt Box with bottom action chips: مرجع، النمط، اسألني */}
          <div className="rounded-2xl bg-[#0D0F16]/95 border border-white/10 focus-within:border-[#A855F7]/60 p-3.5 space-y-3 transition-colors">
            <textarea
              id="ai-auto-prompt"
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              disabled={busy}
              placeholder={
                isAr
                  ? 'مثال: اجعله مقطع ريلز 30 ثانية مع ترجمة وتكبير وموسيقى هادئة'
                  : 'Example: Make it a 30s Reel with captions, zoom, and calm music'
              }
              className="w-full bg-transparent text-sm text-white placeholder-[#7C8497] focus:outline-none resize-none leading-relaxed"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  onClose();
                  onImportClick();
                }}
                className="h-8 px-3 rounded-xl bg-[#181B25] hover:bg-[#222634] border border-white/10 text-xs font-semibold text-[#D4D8E1] inline-flex items-center gap-1.5"
              >
                <Palette className="w-3.5 h-3.5 text-[#4FD1C5]" />
                <span>{isAr ? 'مرجع' : 'Reference'}</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => setShowStylePanel((v) => !v)}
                className={`h-8 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                  showStylePanel
                    ? 'bg-[#E2C275]/15 border-[#E2C275]/50 text-[#E2C275]'
                    : 'bg-[#181B25] hover:bg-[#222634] border-white/10 text-[#D4D8E1]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>{isAr ? 'النمط' : 'Style'}</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={handleVoiceCommand}
                className={`h-8 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                  listening
                    ? 'bg-rose-500/20 border-rose-500 text-rose-200'
                    : 'bg-[#181B25] hover:bg-[#222634] border-white/10 text-[#D4D8E1]'
                }`}
              >
                {listening ? (
                  <MicOff className="w-3.5 h-3.5" />
                ) : (
                  <ListChecks className="w-3.5 h-3.5 text-[#C084FC]" />
                )}
                <span>{listening ? (isAr ? 'جاري الاستماع…' : 'Listening…') : isAr ? 'اسألني' : 'Ask / Voice'}</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => setShowAdvanced((v) => !v)}
                className="h-8 px-3 rounded-xl bg-[#181B25] hover:bg-[#222634] border border-white/10 text-xs font-semibold text-[#98A0B3] hover:text-white inline-flex items-center gap-1.5 ms-auto"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>{isAr ? 'الميزات والتوقيت' : 'Options'}</span>
              </button>
            </div>
          </div>

          {/* Style / Mood / Pace / Caption Template & SFX Panel */}
          {showStylePanel && (
            <div className="p-3.5 rounded-2xl bg-[#13151D] border border-white/10 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="space-y-1.5">
                  <span className="text-[#98A0B3] font-semibold block">{isAr ? 'المزاج اللوني' : 'Mood'}</span>
                  <select
                    value={mood}
                    disabled={busy}
                    onChange={(e) => setMood(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-xl bg-[#090A0F] border border-white/10 text-white"
                  >
                    {moods.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="space-y-1.5">
                  <span className="text-[#98A0B3] font-semibold block">{isAr ? 'سرعة الإيقاع' : 'Pace'}</span>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'fast', label: isAr ? 'سريع' : 'Fast' },
                        { id: 'medium', label: isAr ? 'وسط' : 'Mid' },
                        { id: 'cinematic', label: isAr ? 'هادئ' : 'Slow' },
                      ] as const
                    ).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        disabled={busy}
                        onClick={() => setPacing(p.id)}
                        className={`h-9 rounded-xl border font-bold ${
                          pacing === p.id
                            ? 'bg-[#E2C275] border-[#E2C275] text-[#090A0F]'
                            : 'bg-[#090A0F] border-white/10 text-[#B8BFCE]'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="space-y-1.5">
                  <span className="text-[#98A0B3] font-semibold block">{isAr ? 'صوت المعلّق' : 'Voice'}</span>
                  <select
                    value={voice}
                    disabled={busy || !features.autoVoiceover}
                    onChange={(e) => setVoice(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-xl bg-[#090A0F] border border-white/10 text-white disabled:opacity-40"
                  >
                    {AI_VOICES.map((v) => (
                      <option key={v.id} value={v.id}>
                        {isAr ? v.labelAr : v.labelEn}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Caption Template Picker */}
              <div className="pt-2.5 border-t border-white/8 space-y-2">
                <span className="text-[#98A0B3] font-semibold block">
                  {isAr ? 'قالب الترجمة:' : 'Caption Template:'}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      setFeatures((prev) => ({
                        ...prev,
                        captionStyle: 'auto',
                        editorialNewsMode: false,
                      }))
                    }
                    className={`h-8 px-2.5 rounded-xl border font-semibold transition-colors ${
                      (features.captionStyle || 'auto') === 'auto'
                        ? 'bg-[#E2C275] border-[#E2C275] text-[#090A0F]'
                        : 'bg-[#090A0F] border-white/10 text-[#B8BFCE]'
                    }`}
                  >
                    {isAr ? 'تلقائي حسب المزاج' : 'Auto (Mood)'}
                  </button>
                  {CAPTION_STYLES.filter(
                    (s) => s.id !== 'lower-third' && s.id !== 'minimal'
                  ).map((st) => {
                    const active = features.captionStyle === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          setFeatures((prev) => ({
                            ...prev,
                            captionStyle: st.id,
                            captionHighlight: st.defaultHighlight,
                            editorialNewsMode: st.id === 'editorial-news',
                            ...(st.id === 'word-pop'
                              ? { wordByWord: true, wordPopAutoZoom: true }
                              : {}),
                            ...(st.id === 'editorial-news'
                              ? {
                                  wordByWord: false,
                                  wordPopAutoZoom: false,
                                  autoTransitionSfx: true,
                                  autoMusic: true,
                                  addCtaCard: false,
                                }
                              : {}),
                          }))
                        }
                        className={`h-8 px-2.5 rounded-xl border font-semibold transition-colors ${
                          active
                            ? 'bg-[#E2C275]/20 border-[#E2C275] text-[#E2C275]'
                            : 'bg-[#090A0F] border-white/10 text-[#B8BFCE]'
                        }`}
                      >
                        {isAr ? st.labelAr : st.labelEn}
                      </button>
                    );
                  })}
                </div>
                {features.captionStyle &&
                  features.captionStyle !== 'auto' &&
                  CAPTION_ACCENT_SWATCHES[features.captionStyle] && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {(CAPTION_ACCENT_SWATCHES[features.captionStyle] || []).map((sw) => {
                      const active =
                        (features.captionHighlight || '').toLowerCase() === sw.color.toLowerCase();
                      return (
                        <button
                          key={sw.color}
                          type="button"
                          onClick={() =>
                            setFeatures((prev) => ({ ...prev, captionHighlight: sw.color }))
                          }
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] ${
                            active
                              ? 'bg-[#1A212C] border-[#E2C275] text-white'
                              : 'bg-[#090A0F] border-white/10 text-[#98A0B3]'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: sw.color }}
                          />
                          <span>{sw.labelAr}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    setFeatures((prev) => ({
                      ...prev,
                      wordPopAutoZoom: !prev.wordPopAutoZoom,
                    }))
                  }
                  className={`w-full mt-1 px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-start transition-colors disabled:opacity-50 ${
                    features.wordPopAutoZoom
                      ? 'bg-[#E2C275]/15 border-[#E2C275]'
                      : 'bg-[#090A0F] border-white/10 hover:border-[#E2C275]/45'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-extrabold text-white">
                      {isAr ? 'زووم تلقائي متقطع (1.0 ← 1.12)' : 'Pulsed Auto-Zoom (1.0 → 1.12)'}
                    </div>
                    <div className="text-[10px] text-[#98A0B3] truncate">
                      {isAr
                        ? 'تكبير سريع للقطات بالتزامن مع ظهور الكلمات البارزة'
                        : 'Quick punch zoom synced with highlighted words'}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 px-2.5 py-1 rounded-lg text-[10px] font-extrabold ${
                      features.wordPopAutoZoom
                        ? 'bg-[#E2C275] text-[#090A0F]'
                        : 'bg-white/10 text-[#B8BFCE]'
                    }`}
                  >
                    {features.wordPopAutoZoom ? (isAr ? 'مفعّل' : 'ON') : isAr ? 'تفعيل' : 'Enable'}
                  </span>
                </button>

                {(features.captionStyle === 'editorial-news' || features.editorialNewsMode) && (
                  <div className="mt-2 p-3 rounded-xl bg-[#13151D] border border-[#EF4444]/40 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold text-white flex items-center gap-1.5">
                        <Mic className="w-3.5 h-3.5 text-[#EF4444]" />
                        <span>
                          {isAr
                            ? 'إعدادات القالب الإخباري والوثائقي'
                            : 'Editorial News Style Setup'}
                        </span>
                      </span>
                      <span
                        dir="ltr"
                        className="text-[10px] font-mono text-[#38BDF8] font-bold"
                      >
                        1.0→1.06 · 12%
                      </span>
                    </div>
                    <input
                      type="text"
                      value={features.editorialSpeakerName || ''}
                      disabled={busy}
                      onChange={(e) =>
                        setFeatures((prev) => ({
                          ...prev,
                          editorialSpeakerName: e.target.value,
                        }))
                      }
                      placeholder={
                        isAr
                          ? 'اسم المتحدث للشارة السفلية (اختياري)'
                          : 'Speaker name for lower-third badge (optional)'
                      }
                      className="w-full h-9 px-3 rounded-lg bg-[#090A0F] border border-white/10 text-xs text-white placeholder-[#7C8497] focus:outline-none focus:border-[#38BDF8]"
                    />
                    <p className="text-[10px] text-[#98A0B3] leading-relaxed">
                      {isAr
                        ? 'يشمل تلقائياً: زووم هادئ (1.0→1.06)، موسيقى وثائقية 12% مع خفض ذكي وقت الكلام، مؤثر هواء ناعم 25% مع البطاقات والانتقالات، وترجمة ذكية (أبيض / أحمر / سماوي).'
                        : 'Automatically applies slow zoom (1.0→1.06), 12% auto-ducked documentary music, 25% soft whoosh SFX, and white/red/sky-blue smart captions.'}
                    </p>
                  </div>
                )}
              </div>

              {/* Caption Motion SFX Controls */}
              <div className="pt-2.5 border-t border-white/8 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[#98A0B3] font-semibold">
                    <Volume2 className="w-3.5 h-3.5 text-[#E2C275]" />
                    <span>{isAr ? 'صوت حركي مع ظهور الكتابة' : 'Caption Motion SFX'}</span>
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      const next = !features.captionSfxEnabled;
                      setFeatures((prev) => ({ ...prev, captionSfxEnabled: next }));
                      if (next) {
                        previewCaptionSfx(
                          features.captionSfxType || 'soft-pop',
                          features.captionSfxVolume ?? 1.0
                        );
                      }
                    }}
                    className={`h-7 px-2.5 rounded-lg border text-[11px] font-bold ${
                      features.captionSfxEnabled
                        ? 'bg-[#E2C275] border-[#E2C275] text-[#090A0F]'
                        : 'bg-[#090A0F] border-white/10 text-[#98A0B3]'
                    }`}
                  >
                    {features.captionSfxEnabled ? (isAr ? 'مفعّل' : 'On') : isAr ? 'معطّل' : 'Off'}
                  </button>
                </div>

                {features.captionSfxEnabled && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-1.5">
                      {CAPTION_SFX_OPTIONS.map((opt) => {
                        const active = (features.captionSfxType || 'soft-pop') === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setFeatures((prev) => ({
                                ...prev,
                                captionSfxType: opt.id,
                                captionSfxEnabled: true,
                              }));
                              previewCaptionSfx(opt.id, features.captionSfxVolume ?? 1.0);
                            }}
                            className={`h-7 px-2.5 rounded-lg border text-[11px] font-semibold ${
                              active
                                ? 'bg-[#E2C275]/20 border-[#E2C275] text-[#E2C275]'
                                : 'bg-[#090A0F] border-white/10 text-[#B8BFCE]'
                            }`}
                          >
                            {isAr ? opt.labelAr : opt.labelEn}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="inline-flex rounded-lg bg-[#090A0F] border border-white/10 p-0.5">
                        {(
                          [
                            { id: 'line', label: isAr ? 'كل جملة' : 'Line' },
                            { id: 'word', label: isAr ? 'كل كلمة' : 'Word' },
                          ] as const
                        ).map((mode) => (
                          <button
                            key={mode.id}
                            type="button"
                            onClick={() =>
                              setFeatures((prev) => ({ ...prev, captionSfxTrigger: mode.id }))
                            }
                            className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                              (features.captionSfxTrigger || 'line') === mode.id
                                ? 'bg-[#E2C275] text-[#090A0F]'
                                : 'text-[#8B949E]'
                            }`}
                          >
                            {mode.label}
                          </button>
                        ))}
                      </div>
                      <label className="flex items-center gap-2 flex-1 min-w-[140px]">
                        <span className="text-[11px] text-[#8B949E]">
                          {isAr ? 'الصوت' : 'Vol'}
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={1.5}
                          step={0.05}
                          value={features.captionSfxVolume ?? 1.0}
                          onChange={(e) =>
                            setFeatures((prev) => ({
                              ...prev,
                              captionSfxVolume: Number(e.target.value),
                            }))
                          }
                          className="studio-range flex-1"
                        />
                        <span dir="ltr" className="font-mono text-[11px] text-[#E2C275] w-10 text-end">
                          {Math.round((features.captionSfxVolume ?? 1.0) * 100)}%
                        </span>
                      </label>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Advanced Features + Caption Offset Slider */}
          {showAdvanced && (
            <div className="p-3.5 rounded-2xl bg-[#13151D] border border-white/10 space-y-3 text-xs">
              <div className="flex flex-wrap gap-1.5">
                {featureItems.map((item) => {
                  const checked = features[item.key];
                  return (
                    <button
                      key={item.key}
                      type="button"
                      disabled={busy}
                      onClick={() => toggleFeature(item.key)}
                      className={`h-8 px-2.5 rounded-xl border inline-flex items-center gap-1.5 font-semibold transition-colors ${
                        checked
                          ? 'bg-[#E2C275]/15 border-[#E2C275]/55 text-white'
                          : 'bg-[#090A0F] border-white/10 text-[#8890A4]'
                      }`}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                      {checked && <CheckCircle2 className="w-3 h-3 text-[#E2C275]" />}
                    </button>
                  );
                })}
              </div>

              <div className="pt-2.5 border-t border-white/8 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                  <label htmlFor="modal-caption-dialect" className="text-[#E6E8EE] font-semibold">
                    {isAr ? 'نوع الصوت / اللهجة (التفريغ الصوتي)' : 'Audio Mode / Dialect'}
                  </label>
                  <select
                    id="modal-caption-dialect"
                    value={captionDialect}
                    disabled={busy}
                    onChange={(e) => setCaptionDialect(e.target.value as CaptionDialectMode)}
                    className="h-8 px-2.5 rounded-xl bg-[#090A0F] border border-[#E2C275]/35 text-xs text-white focus:outline-none focus:border-[#E2C275]"
                  >
                    {CAPTION_DIALECT_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {isAr ? opt.labelAr : opt.labelEn}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center justify-between">
                  <label htmlFor="modal-caption-offset" className="text-[#E6E8EE] font-semibold">
                    {isAr ? 'إزاحة توقيت الترجمة (Caption Offset)' : 'Caption Offset'}
                  </label>
                  <span dir="ltr" className="font-mono tabular-nums text-[#E2C275] font-bold">
                    {captionOffset > 0 ? `+${captionOffset.toFixed(2)}s` : `${captionOffset.toFixed(2)}s`}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => updateCaptionOffset(captionOffset - 0.2)}
                    className="h-8 px-2 rounded-xl bg-[#1B1E29] text-white font-mono text-[11px]"
                  >
                    -0.2
                  </button>
                  <input
                    id="modal-caption-offset"
                    type="range"
                    min={-2}
                    max={2}
                    step={0.05}
                    disabled={busy}
                    value={captionOffset}
                    onChange={(e) => updateCaptionOffset(Number(e.target.value))}
                    className="studio-range flex-1"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => updateCaptionOffset(captionOffset + 0.2)}
                    className="h-8 px-2 rounded-xl bg-[#1B1E29] text-white font-mono text-[11px]"
                  >
                    +0.2
                  </button>
                  <button
                    type="button"
                    disabled={busy || captionOffset === 0}
                    onClick={() => updateCaptionOffset(0)}
                    className="h-8 px-2.5 rounded-xl bg-[#090A0F] border border-white/10 text-[#98A0B3] text-[11px] disabled:opacity-40"
                  >
                    {isAr ? 'تصفير' : 'Reset'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Subtle Hint + Manual Mode Switch Banner (matching screenshot 2) */}
          <div className="space-y-2.5">
            <p className="text-[11px] text-[#98A0B3] flex items-center gap-1.5 justify-center text-center">
              <Lightbulb className="w-3.5 h-3.5 text-[#E2C275] shrink-0" />
              <span>
                {isAr
                  ? 'لا تملك فيديو جاهزاً؟ يمكنك استيراد مقطع من جهازك وتنفيذ المونتاج كاملاً تلقائياً.'
                  : 'Import a clip from your device to apply automated editing with undo support.'}
              </span>
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                onClose();
                onGoManual?.();
              }}
              className="w-full h-11 px-4 rounded-2xl bg-[#1B170E] hover:bg-[#241E12] border border-[#E2C275]/35 text-[#E2C275] text-xs font-bold flex items-center justify-between gap-2 transition-colors"
            >
              <span className="inline-flex items-center gap-2">
                <Scissors className="w-4 h-4" />
                <span>
                  {isAr
                    ? 'لا ترغب في الذكاء الاصطناعي؟ نفّذ المونتاج يدوياً مجاناً'
                    : 'Prefer manual editing? Open the free editor'}
                </span>
              </span>
              <ChevronLeft className={`w-4 h-4 ${isAr ? '' : 'rotate-180'}`} />
            </button>
          </div>

          {/* Categorized One-Click Smart AI Presets Library */}
          <div className="pt-1">
            <AiPresetGallery
              locale={locale}
              selectedPresetId={selectedPresetId}
              disabled={busy}
              compact
              onSelectPreset={applyPresetToForm}
            />
          </div>

          {busy && (
            <div className="p-3 rounded-2xl bg-[#4FD1C5]/12 border border-[#4FD1C5]/35 text-[#A6F2E8] flex items-center gap-2.5 text-xs font-semibold">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              <span>{stepText}</span>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs leading-relaxed">
              {error}
            </div>
          )}
        </div>

        {/* Wide Bottom Gradient CTA Button (matching screenshot 2) */}
        <div className="p-4 pt-3 bg-[#090A0F]/95 border-t border-white/8 pb-safe shrink-0">
          <button
            type="submit"
            disabled={busy}
            className={`w-full h-13 rounded-2xl text-sm font-extrabold flex items-center justify-center gap-2 transition-all active:scale-[0.99] disabled:opacity-60 ${
              track1Clips.length > 0 || hasExistingProjectVideo
                ? 'ai-cta-gradient text-white shadow-lg shadow-[#8B5CF6]/25'
                : 'bg-[#E2C275] hover:bg-[#ECD08B] text-[#090A0F]'
            }`}
          >
            {busy ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : track1Clips.length > 0 || hasExistingProjectVideo ? (
              <Wand2 className="w-4 h-4" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            <span>
              {busy
                ? isAr
                  ? 'جاري تنفيذ المونتاج…'
                  : 'Editing…'
                : track1Clips.length > 0 || hasExistingProjectVideo
                  ? isAr
                    ? 'ابدأ المونتاج'
                    : 'Start Montage'
                  : isAr
                    ? 'اختر فيديو للبدء'
                    : 'Choose Video to Start'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}

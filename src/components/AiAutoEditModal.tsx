import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Check,
  Film,
  Loader2,
  Mic,
  MicOff,
  Music2,
  Scissors,
  Sparkles,
  Subtitles,
  Upload,
  X,
} from 'lucide-react';
import { AI_VOICES } from '../data/presets';
import {
  CaptionStyleId,
  Locale,
  ProjectState,
  SilenceRegion,
  SpeedRampId,
  TransitionType,
} from '../types/editor';
import { analyzeAudioBuffer } from '../utils/audioAnalysis';

export interface AutoEditFeatures {
  autoPacing: boolean;
  autoCutSilence: boolean;
  autoTransitions: boolean;
  autoMotion: boolean;
  autoColor: boolean;
  autoCaptions: boolean;
  wordByWord: boolean;
  autoVoiceover: boolean;
  autoMusic: boolean;
  autoMarkers: boolean;
  addCtaCard: boolean;
}

export interface AutoEditPlan {
  projectTitle?: string;
  summary?: string;
  clipEdits?: {
    clipId: string;
    duration?: number;
    transitionIn?: TransitionType;
    transitionDuration?: number;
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
  }[];
  voiceoverScript?: string;
  markers?: {
    time: number;
    label: string;
  }[];
}

interface AiAutoEditModalProps {
  open: boolean;
  project: ProjectState;
  locale: Locale;
  onClose: () => void;
  onImportClick: () => void;
  onImportVideoDirect?: (file: File) => Promise<void>;
  onApplyAutoEdit: (
    plan: AutoEditPlan,
    features: AutoEditFeatures,
    voiceover?: { audioBase64: string; mimeType: string; script: string },
    pacing?: 'fast' | 'medium' | 'cinematic',
    detectedSilences?: SilenceRegion[]
  ) => Promise<void>;
}

const QUICK_COMMANDS_AR = [
  'ريلز سريع مع كابشن كلمة بكلمة',
  'قص السكتات وأضف مزيكا هادئة',
  'موشن وزووم سينمائي وتعليق صوتي',
  'ستايل وثائقي دافئ مع كرت متابعة',
];
const QUICK_COMMANDS_EN = [
  'Fast Reels with word-by-word captions',
  'Cut pauses and add warm music bed',
  'Cinema zoom motion and AI voiceover',
  'Warm documentary with follow badge',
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

type FeatureGroupId = 'cuts' | 'captions' | 'motion' | 'audio';

export function AiAutoEditModal({
  open,
  project,
  locale,
  onClose,
  onImportClick,
  onImportVideoDirect,
  onApplyAutoEdit,
}: AiAutoEditModalProps) {
  const isAr = locale === 'ar';
  const quickCommands = isAr ? QUICK_COMMANDS_AR : QUICK_COMMANDS_EN;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);

  // 'intro' mirrors the user's attached screenshot; 'studio' is the interactive prompt & live execution screen
  const [view, setView] = useState<'intro' | 'studio'>('intro');
  const [groups, setGroups] = useState<Record<FeatureGroupId, boolean>>({
    cuts: true,
    captions: true,
    motion: true,
    audio: true,
  });
  const [includeVoiceover, setIncludeVoiceover] = useState(true);
  const [includeCtaCard, setIncludeCtaCard] = useState(true);
  const [prompt, setPrompt] = useState('');
  const [pacing, setPacing] = useState<'fast' | 'medium' | 'cinematic'>('fast');
  const [voice, setVoice] = useState(AI_VOICES[0].id);

  const [listening, setListening] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [activeStep, setActiveStep] = useState<0 | 1 | 2 | 3>(0);
  const [stepText, setStepText] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setView('intro');
      setError(null);
      setStepText('');
      setActiveStep(0);
    } else {
      recRef.current?.stop();
      setListening(false);
    }
  }, [open]);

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
  const hasMedia = track1Clips.length > 0;

  const toggleGroup = (id: FeatureGroupId) => {
    if (busy) return;
    setGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const buildFeatures = (): AutoEditFeatures => ({
    autoCutSilence: groups.cuts,
    autoPacing: groups.cuts,
    autoCaptions: groups.captions,
    wordByWord: groups.captions,
    addCtaCard: groups.captions && includeCtaCard,
    autoMotion: groups.motion,
    autoTransitions: groups.motion,
    autoColor: groups.motion,
    autoMarkers: groups.motion || groups.cuts,
    autoMusic: groups.audio,
    autoVoiceover: groups.audio && includeVoiceover,
  });

  const handleDirectUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    if (!onImportVideoDirect) {
      onClose();
      onImportClick();
      return;
    }
    setUploading(true);
    setError(null);
    try {
      await onImportVideoDirect(file);
    } catch {
      setError(isAr ? 'تعذّر قراءة الملف، جرّب فيديو آخر.' : 'Could not load file.');
    } finally {
      setUploading(false);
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
          ? 'المتصفح الحالي لا يدعم المايكروفون — اكتب طلبك أو اختر أمراً سريعاً.'
          : 'Speech recognition unavailable — type or pick a quick command.'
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
      if (spoken) setPrompt((prev) => (prev ? `${prev} ${spoken}` : spoken));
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

  const readJsonSafely = async (res: Response): Promise<{ ok: boolean; data: Record<string, unknown> | null }> => {
    const contentType = res.headers.get('content-type') || '';
    const text = await res.text();
    if (!contentType.includes('application/json') || text.trimStart().startsWith('<')) {
      return { ok: false, data: null };
    }
    try {
      return { ok: res.ok, data: JSON.parse(text) as Record<string, unknown> };
    } catch {
      return { ok: false, data: null };
    }
  };

  const buildLocalAutoEditPlan = (features: AutoEditFeatures): AutoEditPlan => {
    const isFast = pacing === 'fast';
    const isCalm = pacing === 'cinematic';
    const transitions: TransitionType[] = ['zoom-in', 'wipe-right', 'slide-left', 'crossfade', 'dip-black'];
    const ramps: SpeedRampId[] = isFast
      ? ['flash-in', 'montage', 'hyper']
      : isCalm
        ? ['hero-slow', 'slow-mo']
        : ['ease-out', 'normal'];

    const clipEdits = track1Clips.map((c, idx) => ({
      clipId: c.id,
      duration: c.duration,
      transitionIn: idx === 0 ? ('none' as TransitionType) : transitions[idx % transitions.length],
      transitionDuration: isFast ? 0.38 : isCalm ? 0.68 : 0.5,
      scaleStart: idx % 2 === 0 ? 1.0 : 1.14,
      scaleEnd: idx % 2 === 0 ? 1.15 : 1.02,
      panXStart: idx % 2 === 0 ? -4 : 4,
      panXEnd: idx % 2 === 0 ? 4 : -4,
      speedRamp: ramps[idx % ramps.length],
      exposure: 5,
      contrast: isFast ? 20 : 14,
      saturation: isFast ? 18 : 12,
      temperature: isCalm ? -4 : 8,
      fade: isCalm ? 10 : 4,
      vignette: 18,
    }));

    const captions = [
      {
        text: isAr ? 'لقطة البداية بأسلوب ريلز جذاب' : 'Opening shot crafted for Reels',
        start: 0.1,
        end: 3,
        style: (features.wordByWord ? 'bold-pop' : 'cinema') as CaptionStyleId,
      },
      {
        text: isAr ? 'قصّ السكتات وحركة زووم متناسقة' : 'Clean cuts with smooth zoom motion',
        start: 3.1,
        end: 6,
        style: (features.wordByWord ? 'bold-pop' : 'cinema') as CaptionStyleId,
      },
      {
        text: isAr ? 'ألوان سينمائية ومزيكا وصوت نضيف' : 'Cinematic grade & crisp clean audio',
        start: 6.1,
        end: 9,
        style: (features.wordByWord ? 'bold-pop' : 'cinema') as CaptionStyleId,
      },
    ];

    return {
      projectTitle: project.title,
      summary: isAr
        ? 'تم تنفيذ المونتاج الذكي كاملاً على التايم لاين.'
        : 'Smart AI montage applied directly onto the timeline.',
      clipEdits,
      captions,
      voiceoverScript: isAr
        ? 'شاهد هذا الفيديو بمونتاج ذكي سريع مع ألوان سينمائية وموسيقى هادئة.'
        : 'Watch this video crafted with fast pacing, crisp cuts, and clean audio.',
      markers: [],
    };
  };

  const handleRunAutoEdit = async () => {
    if (!hasMedia) {
      fileInputRef.current?.click();
      return;
    }

    const features = buildFeatures();
    const moodLabel =
      pacing === 'fast'
        ? isAr
          ? 'حماسي وسريع للريلز'
          : 'Energetic Reels'
        : pacing === 'cinematic'
          ? isAr
            ? 'سينمائي فخم وهادئ'
            : 'Calm Cinematic'
          : isAr
            ? 'دافئ وعصري متوازن'
            : 'Warm & Modern';

    setBusy(true);
    setError(null);
    setActiveStep(1);
    setStepText(
      isAr
        ? '1/3 — جاري فحص الفيديو واكتشاف السكتات والتكرار…'
        : '1/3 — Analyzing video & detecting pauses…'
    );

    try {
      // 1. Real client-side audio silence detection on the video/audio track
      let detectedSilences: SilenceRegion[] = [];
      const firstVideo = track1Clips.find((c) => c.kind === 'video');
      const analyzeSrc = project.audio.src || firstVideo?.src || null;
      if (features.autoCutSilence && analyzeSrc) {
        try {
          const analysis = await analyzeAudioBuffer(analyzeSrc, 96);
          detectedSilences = analysis.silences;
        } catch {
          detectedSilences = [];
        }
      }

      // 2. Build AI Montage Plan & generate optional AI Voiceover
      setActiveStep(2);
      setStepText(
        isAr
          ? '2/3 — جاري تنفيذ طلبك وبناء الكابشن والموشن والألوان…'
          : '2/3 — Building captions, zoom motion, transitions & color…'
      );

      let plan: AutoEditPlan | null = null;
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 25000);
      try {
        const res = await fetch('/api/ai/auto-edit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            prompt: prompt.trim(),
            mood: moodLabel,
            pacing,
            locale,
            features,
            clips: track1Clips.map((c) => ({
              id: c.id,
              name: c.name,
              kind: c.kind,
              duration: c.duration,
            })),
          }),
        });
        const parsed = await readJsonSafely(res);
        if (parsed.ok && parsed.data && Array.isArray(parsed.data.clipEdits)) {
          plan = parsed.data as AutoEditPlan;
        }
      } catch {
        // graceful fallback
      } finally {
        window.clearTimeout(timeoutId);
      }

      const finalPlan: AutoEditPlan = plan || buildLocalAutoEditPlan(features);
      let voiceoverResult: { audioBase64: string; mimeType: string; script: string } | undefined;

      if (
        features.autoVoiceover &&
        finalPlan.voiceoverScript &&
        finalPlan.voiceoverScript.trim().length > 3
      ) {
        setStepText(
          isAr
            ? '2/3 — جاري توليد التعليق الصوتي وإعداد المزيكا…'
            : '2/3 — Generating AI voiceover & music bed…'
        );
        const vController = new AbortController();
        const vTimeout = window.setTimeout(() => vController.abort(), 22000);
        try {
          const vRes = await fetch('/api/ai/voiceover', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: vController.signal,
            body: JSON.stringify({
              text: finalPlan.voiceoverScript,
              voice,
              style: moodLabel,
              locale,
            }),
          });
          const vParsed = await readJsonSafely(vRes);
          if (vParsed.ok && typeof vParsed.data?.audioBase64 === 'string') {
            voiceoverResult = {
              audioBase64: vParsed.data.audioBase64,
              mimeType: typeof vParsed.data.mimeType === 'string' ? vParsed.data.mimeType : 'audio/wav',
              script: finalPlan.voiceoverScript,
            };
          }
        } catch {
          // continue even if TTS fails
        } finally {
          window.clearTimeout(vTimeout);
        }
      }

      // 3. Apply everything straight to the live timeline
      setActiveStep(3);
      setStepText(
        isAr
          ? '3/3 — جاري تجميع الفيديو وتجهيزه للعرض أمامك…'
          : '3/3 — Finishing montage directly on your timeline…'
      );

      await onApplyAutoEdit(finalPlan, features, voiceoverResult, pacing, detectedSilences);
      onClose();
    } catch (err) {
      setError((err as Error).message || (isAr ? 'حدث خطأ غير متوقع.' : 'Unexpected error.'));
    } finally {
      setBusy(false);
      setActiveStep(0);
    }
  };

  const featureRows: {
    id: FeatureGroupId;
    label: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'cuts',
      label: isAr ? 'بيقص السكتات والتكرار' : 'Cuts pauses & repetition',
      icon: <Scissors className="w-4 h-4 text-[#E2E8F0]" />,
    },
    {
      id: 'captions',
      label: isAr ? 'بيحط كابشن بستايلات الريلز' : 'Adds Reels-style captions',
      icon: <Subtitles className="w-4 h-4 text-[#E2E8F0]" />,
    },
    {
      id: 'motion',
      label: isAr ? 'موشن جرافيك وزووم ومؤثرات' : 'Motion graphics, zoom & effects',
      icon: <Activity className="w-4 h-4 text-[#E2E8F0]" />,
    },
    {
      id: 'audio',
      label: isAr ? 'مزيكا وصوت نضيف' : 'Music & clean audio',
      icon: <Music2 className="w-4 h-4 text-[#E2E8F0]" />,
    },
  ];

  const steps = [
    { num: 1, label: isAr ? 'ابعت الفيديو' : 'Send video' },
    { num: 2, label: isAr ? 'قول عايز إيه' : 'Say what you want' },
    { num: 3, label: isAr ? 'استلمه جاهز في دقايق' : 'Get it ready fast' },
  ];

  const renderStepper = () => (
    <div className="w-full pt-1">
      {view === 'intro' && (
        <div className="text-[11px] font-medium text-[#8E909B] mb-3 text-start">
          {isAr ? 'بتمشي كده' : 'How it works'}
        </div>
      )}
      <div className="relative flex items-start justify-between px-4">
        {/* Horizontal connecting mint line */}
        <div
          className="absolute top-4 left-12 right-12 h-[1.5px] bg-[#2FCFA6]/70"
          aria-hidden="true"
        />
        {steps.map((st) => {
          const isDone = activeStep > st.num || (view === 'studio' && st.num === 1 && hasMedia);
          const isCurrent = activeStep === st.num;
          return (
            <div key={st.num} className="relative z-10 flex flex-col items-center gap-2 min-w-0">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-colors ${
                  isDone || isCurrent
                    ? 'bg-[#2FCFA6] border-[#4CE5BE] text-[#111419]'
                    : 'bg-[#17171B] border-[#2FCFA6] text-white'
                }`}
              >
                {isDone && busy ? <Check className="w-4 h-4" /> : st.num}
              </div>
              <span className="text-[11px] text-[#9A9CA6] text-center leading-tight whitespace-nowrap">
                {st.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={() => !busy && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-auto-edit-title"
    >
      {/* Hidden direct video/image file picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*,image/*"
        className="hidden"
        onChange={handleDirectUpload}
      />

      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-[460px] max-h-[92dvh] overflow-hidden rounded-t-[28px] sm:rounded-[28px] bg-[#16161B] border border-white/10 shadow-[0_24px_80px_rgba(0,0,0,0.75)] flex flex-col"
      >
        {/* Top sheet drag indicator + optional close button */}
        <div className="relative pt-3 pb-1 px-4 flex items-center justify-center shrink-0">
          {view === 'studio' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => setView('intro')}
              aria-label={isAr ? 'رجوع' : 'Back'}
              className="absolute start-4 top-2.5 p-1.5 rounded-full text-[#9A9CA6] hover:text-white hover:bg-white/10 disabled:opacity-40"
            >
              <ArrowRight className={`w-4 h-4 ${isAr ? '' : 'rotate-180'}`} />
            </button>
          )}
          <span className="w-10 h-1 rounded-full bg-white/20" aria-hidden="true" />
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="absolute end-4 top-2.5 p-1.5 rounded-full text-[#9A9CA6] hover:text-white hover:bg-white/10 disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 min-h-0 overflow-y-auto studio-scroll px-5 pb-5 pt-2">
          {view === 'intro' ? (
            <div className="flex flex-col items-center text-center gap-4">
              {/* Glowing Gradient Sparkles Orb matching reference screenshot */}
              <div className="relative mt-1 mb-0.5">
                <div
                  className="absolute -inset-4 rounded-full opacity-45 blur-xl pointer-events-none"
                  style={{
                    background:
                      'radial-gradient(circle, rgba(168,85,167,0.75) 0%, rgba(79,227,193,0.45) 55%, rgba(22,22,27,0) 80%)',
                  }}
                />
                <div
                  className="relative w-20 h-20 rounded-full p-[3px]"
                  style={{
                    background:
                      'linear-gradient(135deg, #F5D08A 0%, #55E3BE 45%, #8B7FE8 72%, #EC6EAD 100%)',
                  }}
                >
                  <div
                    className="w-full h-full rounded-full flex items-center justify-center"
                    style={{
                      background:
                        'radial-gradient(circle at 30% 30%, #B85A94 0%, #582848 62%, #241926 100%)',
                    }}
                  >
                    <Sparkles className="w-8 h-8 text-white drop-shadow" />
                  </div>
                </div>
              </div>

              {/* Bold Title & Subtitle */}
              <div className="space-y-1.5 px-1">
                <h2
                  id="ai-auto-edit-title"
                  className="text-[19px] sm:text-[21px] font-bold text-white tracking-tight leading-snug"
                >
                  {isAr ? 'الذكاء الاصطناعي بيمنتج الفيديو بتاعك' : 'AI Edits Your Video Automatically'}
                </h2>
                <p className="text-[12.5px] text-[#9A9CA6] leading-relaxed">
                  {isAr
                    ? 'ابعت الفيديو وقول عايز إيه — وهو يعمل المونتاج كله قدامك على التايم لاين'
                    : 'Send your video, tell it what you want — it builds the full edit on your timeline'}
                </p>
              </div>

              {/* 4 Toggleable Feature Rows matching reference screenshot */}
              <div className="w-full space-y-2.5 mt-1">
                {featureRows.map((row) => {
                  const enabled = groups[row.id];
                  return (
                    <button
                      key={row.id}
                      type="button"
                      onClick={() => toggleGroup(row.id)}
                      className={`w-full px-3.5 py-3 rounded-2xl flex items-center justify-between gap-3 transition-all border ${
                        enabled
                          ? 'bg-[#222228] border-white/8 hover:bg-[#282830]'
                          : 'bg-[#1B1B20] border-white/4 opacity-55 hover:opacity-80'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-9 h-9 rounded-full shrink-0 flex items-center justify-center transition-colors ${
                            enabled ? 'bg-[#3C3340] text-white' : 'bg-[#26262D] text-[#7D808C]'
                          }`}
                        >
                          {row.icon}
                        </span>
                        <span className="text-[14px] font-semibold text-[#F1F5F9] truncate">
                          {row.label}
                        </span>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                          enabled ? 'text-[#39D99B]' : 'text-white/20'
                        }`}
                      >
                        <Check className="w-4 h-4 stroke-[2.7]" />
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* 1 - 2 - 3 Stepper */}
              {renderStepper()}

              {/* Signature Mint-to-Pink Gradient CTA Button */}
              <div className="w-full space-y-3 pt-1">
                <button
                  type="button"
                  onClick={() => setView('studio')}
                  className="w-full h-12 rounded-2xl text-[15px] font-bold text-[#101820] flex items-center justify-center gap-2 shadow-[0_10px_30px_rgba(62,223,190,0.22)] hover:brightness-105 active:scale-[0.99] transition-all"
                  style={{
                    background:
                      'linear-gradient(90deg, #5CE5C5 0%, #9FD9CF 38%, #E49CC6 76%, #F26FAD 100%)',
                  }}
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{isAr ? 'جرّب دلوقتي' : 'Try Now'}</span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex items-center justify-center gap-1.5 text-[12.5px] font-medium text-[#9A9CA6] hover:text-white py-1 transition-colors"
                >
                  <Scissors className="w-3.5 h-3.5" />
                  <span>{isAr ? 'أو اعمل المونتاج بنفسك مجاناً' : 'Or edit manually for free'}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3.5 text-xs">
              {/* Compact title */}
              <div className="text-center space-y-0.5 pb-0.5">
                <h2 id="ai-auto-edit-title" className="text-[16px] font-bold text-white">
                  {isAr ? 'جهّز المونتاج الذكي' : 'Start AI Auto-Edit'}
                </h2>
                <p className="text-[11px] text-[#9A9CA6]">
                  {isAr ? 'كل الميزات المختارة سيتم تنفيذها مباشرة على التايم لاين' : 'All selected features run directly on your timeline'}
                </p>
              </div>

              {/* Step 1: Current Video or Direct Upload */}
              <div className="p-3 rounded-2xl bg-[#222228] border border-white/8 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#F1F5F9] flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-full bg-[#2FCFA6] text-[#101820] text-[10px] font-bold flex items-center justify-center">
                      1
                    </span>
                    {isAr ? 'الفيديو أو الصور' : 'Your video or images'}
                  </span>
                  <button
                    type="button"
                    disabled={busy || uploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/15 text-[#5CE5C5] text-[11px] font-semibold disabled:opacity-40"
                  >
                    {uploading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Upload className="w-3 h-3" />}
                    <span>{hasMedia ? (isAr ? 'أضف فيديو' : 'Add video') : isAr ? 'اختر فيديو' : 'Pick video'}</span>
                  </button>
                </div>

                {hasMedia ? (
                  <div className="flex items-center gap-2 text-[11px] text-[#C5CDD9] bg-black/25 px-2.5 py-2 rounded-xl">
                    <Film className="w-3.5 h-3.5 text-[#5CE5C5] shrink-0" />
                    <span className="truncate flex-1" dir="auto">
                      {track1Clips.length === 1
                        ? track1Clips[0].name
                        : isAr
                          ? `${track1Clips.length} مقاطع جاهزة على المسار الأول`
                          : `${track1Clips.length} clips ready on Track 1`}
                    </span>
                    <span className="font-mono text-[#5CE5C5] shrink-0">
                      {track1Clips.reduce((s, c) => s + c.duration, 0).toFixed(1)}s
                    </span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full py-4 rounded-xl border border-dashed border-[#2FCFA6]/60 bg-[#2FCFA6]/5 hover:bg-[#2FCFA6]/10 text-[#C5CDD9] flex flex-col items-center gap-1.5"
                  >
                    <Upload className="w-5 h-5 text-[#5CE5C5]" />
                    <span className="text-[11px] font-semibold">
                      {isAr ? 'اضغط لاختيار فيديو من جهازك' : 'Tap to choose a video from your device'}
                    </span>
                  </button>
                )}
              </div>

              {/* Step 2: Prompt + Voice + Quick Chips */}
              <div className="p-3 rounded-2xl bg-[#222228] border border-white/8 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#F1F5F9] flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-full bg-[#2FCFA6] text-[#101820] text-[10px] font-bold flex items-center justify-center">
                      2
                    </span>
                    {isAr ? 'قول عايز إيه' : 'Tell AI what you want'}
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleVoiceCommand}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                      listening
                        ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                        : 'bg-white/10 border-white/10 text-[#F1F5F9] hover:text-[#5CE5C5]'
                    }`}
                  >
                    {listening ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3 text-[#EC6EAD]" />}
                    <span>{listening ? (isAr ? 'جاري الاستماع…' : 'Listening…') : isAr ? 'أمر صوتي' : 'Speak'}</span>
                  </button>
                </div>

                <textarea
                  rows={2}
                  value={prompt}
                  disabled={busy}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder={
                    isAr
                      ? 'مثال: قص السكتات، حط كابشن كلمة بكلمة، زووم سريع ومزيكا…'
                      : 'e.g. Cut pauses, add word-by-word captions, fast zoom & music…'
                  }
                  className="w-full p-2.5 rounded-xl bg-[#16161B] border border-white/10 text-white placeholder:text-[#7D808C] focus:outline-none focus:border-[#5CE5C5] resize-none"
                />

                <div className="flex flex-wrap gap-1.5">
                  {quickCommands.map((cmd) => (
                    <button
                      key={cmd}
                      type="button"
                      disabled={busy}
                      onClick={() => setPrompt(cmd)}
                      className="px-2.5 py-1 rounded-full bg-white/5 hover:bg-white/12 text-[#C5CDD9] hover:text-[#5CE5C5] border border-white/8 text-[10.5px]"
                    >
                      {cmd}
                    </button>
                  ))}
                </div>

                {/* Pacing Selector */}
                <div className="grid grid-cols-3 gap-1.5 pt-0.5">
                  {(
                    [
                      { id: 'fast', label: isAr ? 'سريع ريلز' : 'Fast Reels' },
                      { id: 'medium', label: isAr ? 'متوسط' : 'Balanced' },
                      { id: 'cinematic', label: isAr ? 'سينمائي' : 'Cinematic' },
                    ] as const
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      disabled={busy}
                      onClick={() => setPacing(p.id)}
                      className={`h-8 rounded-xl text-[11px] font-semibold border transition-colors ${
                        pacing === p.id
                          ? 'bg-[#2FCFA6]/20 border-[#5CE5C5] text-[#5CE5C5]'
                          : 'bg-[#16161B] border-white/8 text-[#9A9CA6] hover:text-white'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Compact active feature toggles */}
              <div className="grid grid-cols-2 gap-1.5">
                {featureRows.map((row) => {
                  const enabled = groups[row.id];
                  return (
                    <button
                      key={row.id}
                      type="button"
                      disabled={busy}
                      onClick={() => toggleGroup(row.id)}
                      className={`px-2.5 py-2 rounded-xl border text-[11px] font-semibold flex items-center justify-between gap-1.5 transition-colors ${
                        enabled
                          ? 'bg-[#222228] border-[#2FCFA6]/50 text-white'
                          : 'bg-[#1B1B20] border-white/5 text-[#7D808C]'
                      }`}
                    >
                      <span className="truncate">{row.label}</span>
                      <Check
                        className={`w-3.5 h-3.5 shrink-0 ${enabled ? 'text-[#39D99B]' : 'text-white/15'}`}
                      />
                    </button>
                  );
                })}
              </div>

              {/* Extra options row: AI Voiceover & Follow Card */}
              <div className="flex flex-wrap items-center gap-2">
                {groups.audio && (
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#222228] border border-white/8 text-[11px] text-[#E2E8F0] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeVoiceover}
                      disabled={busy}
                      onChange={(e) => setIncludeVoiceover(e.target.checked)}
                      className="accent-[#2FCFA6]"
                    />
                    <span>{isAr ? 'تعليق صوتي ذكي' : 'AI voiceover'}</span>
                  </label>
                )}
                {groups.captions && (
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#222228] border border-white/8 text-[11px] text-[#E2E8F0] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeCtaCard}
                      disabled={busy}
                      onChange={(e) => setIncludeCtaCard(e.target.checked)}
                      className="accent-[#2FCFA6]"
                    />
                    <span>{isAr ? 'كرت متابعة بالنهاية' : 'Follow badge'}</span>
                  </label>
                )}
                {groups.audio && includeVoiceover && (
                  <select
                    value={voice}
                    disabled={busy}
                    onChange={(e) => setVoice(e.target.value)}
                    className="h-7 px-2 rounded-xl bg-[#222228] border border-white/10 text-[11px] text-[#E2E8F0] flex-1 min-w-[120px]"
                  >
                    {AI_VOICES.map((v) => (
                      <option key={v.id} value={v.id}>
                        {isAr ? v.labelAr : v.labelEn}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Live 1-2-3 Stepper during execution */}
              {busy && (
                <div className="p-3 rounded-2xl bg-[#1F2429] border border-[#2FCFA6]/40 space-y-2.5">
                  {renderStepper()}
                  <div className="flex items-center justify-center gap-2 text-[11px] font-semibold text-[#5CE5C5]">
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    <span>{stepText}</span>
                  </div>
                </div>
              )}

              {error && (
                <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-[11px]">
                  {error}
                </div>
              )}

              {/* Primary Gradient Launch Button */}
              <button
                type="button"
                disabled={busy || uploading}
                onClick={handleRunAutoEdit}
                className="w-full h-12 rounded-2xl text-[15px] font-bold text-[#101820] flex items-center justify-center gap-2 shadow-[0_10px_30px_rgba(62,223,190,0.2)] hover:brightness-105 active:scale-[0.99] transition-all disabled:opacity-60"
                style={{
                  background:
                    'linear-gradient(90deg, #5CE5C5 0%, #9FD9CF 38%, #E49CC6 76%, #F26FAD 100%)',
                }}
              >
                {busy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>
                  {busy
                    ? isAr
                      ? 'جاري المونتاج…'
                      : 'Editing…'
                    : hasMedia
                      ? isAr
                        ? 'ابدأ المونتاج الآن'
                        : 'Start Auto-Edit'
                      : isAr
                        ? 'اختر فيديو وابدأ الآن'
                        : 'Pick Video & Start'}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

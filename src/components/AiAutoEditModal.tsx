import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clapperboard,
  Flag,
  Loader2,
  Mic,
  MicOff,
  Music2,
  Palette,
  Scissors,
  Sparkles,
  Subtitles,
  Type,
  Upload,
  Wand2,
  X,
  Zap,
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
import {
  analyzeAudioBuffer,
  buildCaptionSegmentsFromTranscript,
  transcribeMediaUrl,
} from '../utils/audioAnalysis';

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
  transcript?: string;
  speechDetected?: boolean;
  speechRanges?: { start: number; end: number }[];
  sourceAnalyzedDuration?: number;
  transcribeError?: string | null;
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

const QUICK_COMMANDS_AR = [
  'قص الصمت واجعله ريلز سريع',
  'ترجمة كلمة بكلمة مع ألوان سينمائية',
  'أضف انتقالات ناعمة ومزيكا وتعليق صوتي',
  'أسلوب وثائقي هادئ مع بطاقة متابعة',
];
const QUICK_COMMANDS_EN = [
  'Cut pauses and make it fast for Reels',
  'Word-by-word captions with cinema color',
  'Add smooth transitions, music & voiceover',
  'Calm documentary style with follow card',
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

async function getMediaInline(url: string) {
  try {
    const r = await fetch(url);
    const ab = await r.arrayBuffer();
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const decoded = await ctx.decodeAudioData(ab);
    const targetRate = 16000;
    const length = Math.min(decoded.duration, 120) * targetRate;
    const offline = new OfflineAudioContext(1, Math.floor(length), targetRate);
    const src = offline.createBufferSource();
    src.buffer = decoded;
    src.connect(offline.destination);
    src.start(0);
    const rendered = await offline.startRendering();
    const samples = rendered.getChannelData(0);
    const wavBuf = new ArrayBuffer(44 + samples.length * 2);
    const view = new DataView(wavBuf);
    const writeStr = (o: number, s: string) => { for (let i = 0; i < s.length; i++) view.setUint8(o + i, s.charCodeAt(i)); };
    writeStr(0, "RIFF");
    view.setUint32(4, 36 + samples.length * 2, true);
    writeStr(8, "WAVE");
    writeStr(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, targetRate, true);
    view.setUint32(28, targetRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, "data");
    view.setUint32(40, samples.length * 2, true);
    let offset = 44;
    for (let i = 0; i < samples.length; i++, offset += 2) {
      const s = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    }
    const bytes = new Uint8Array(wavBuf);
    let bin = "";
    for (let i = 0; i < bytes.byteLength; i++) bin += String.fromCharCode(bytes[i]);
    return { inlineData: { mimeType: "audio/wav", data: btoa(bin) } };
  } catch { return null; }
}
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
  const moods = isAr ? MOODS_AR : MOODS_EN;
  const quickCommands = isAr ? QUICK_COMMANDS_AR : QUICK_COMMANDS_EN;

  const [apiKey, setApiKey] = useState(() => localStorage.getItem('GEMINI_API_KEY') || '');
  const [prompt, setPrompt] = useState('');
  const [mood, setMood] = useState(moods[1]);
  const [pacing, setPacing] = useState<'fast' | 'medium' | 'cinematic'>('fast');
  const [voice, setVoice] = useState(AI_VOICES[0].id);
  const [features, setFeatures] = useState<AutoEditFeatures>({
    autoPacing: true,
    autoCutSilence: true,
    autoTransitions: true,
    autoMotion: true,
    autoColor: true,
    autoCaptions: true,
    wordByWord: true,
    autoVoiceover: true,
    autoMusic: true,
    autoMarkers: true,
    addCtaCard: true,
  });

  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stepText, setStepText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setError(null);
      setStepText('');
      setMood(isAr ? MOODS_AR[1] : MOODS_EN[1]);
    } else {
      recRef.current?.stop();
      setListening(false);
    }
  }, [open, isAr]);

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

  const toggleFeature = (key: keyof AutoEditFeatures) => {
    setFeatures((prev) => ({ ...prev, [key]: !prev[key] }));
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

  const buildLocalAutoEditPlan = (
    realTranscript: string,
    speechRanges: { start: number; end: number }[],
    analyzedDur: number
  ): AutoEditPlan => {
    const isFast = pacing === 'fast';
    const isCalm = pacing === 'cinematic';
    const transitions: TransitionType[] = ['zoom-in', 'dip-white', 'wipe-right', 'slide-left', 'crossfade', 'dip-black'];
    const ramps: SpeedRampId[] = isFast
      ? ['flash-in', 'montage', 'hyper']
      : isCalm
        ? ['hero-slow', 'slow-mo']
        : ['ease-out', 'normal'];

    const isWarm = mood.includes('دافئ') || mood.toLowerCase().includes('warm');
    const isEnergetic = mood.includes('حماسي') || mood.toLowerCase().includes('energetic') || mood.includes('عصري');

    const clipEdits = track1Clips.map((c, idx) => ({
      clipId: c.id,
      duration: c.duration,
      transitionIn: idx === 0 ? ('none' as TransitionType) : transitions[idx % transitions.length],
      transitionDuration: isFast ? 0.34 : isCalm ? 0.6 : 0.46,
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

    // ONLY generate captions from REAL transcribed spoken words — never fake feature text!
    const realCaptions =
      realTranscript.trim().length > 0
        ? buildCaptionSegmentsFromTranscript(realTranscript, analyzedDur, speechRanges, 4).map((seg) => ({
            ...seg,
            style: (features.wordByWord ? 'bold-pop' : 'cinema') as CaptionStyleId,
          }))
        : [];

    return {
      projectTitle: project.title,
      summary:
        realCaptions.length > 0
          ? isAr
            ? 'تم تفريغ كلام الفيديو وتنفيذ المونتاج والحركات والألوان والترجمة التفاعلية.'
            : 'Video speech transcribed and full montage applied with motion, color, and captions.'
          : isAr
            ? 'تم تنفيذ المونتاج والحركات والألوان والانتقالات (لم يُرصد كلام واضح في الفيديو للكتابة).'
            : 'Montage applied with cuts, motion, and color (no clear speech detected for captions).',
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
    if (track1Clips.length === 0) return;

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
      let analyzedDuration = track1Clips.reduce((s, c) => s + c.duration, 0);
      let realTranscript = '';

      const firstVideo =
        track1Clips.find((c) => c.kind === 'video') ||
        project.clips.find((c) => c.kind === 'video');
      const analyzeSrc =
        firstVideo?.src ||
        (project.audio.src && !project.audio.isAmbientSynth ? project.audio.src : null) ||
        (project.audio2?.src && !project.audio2.isAmbientSynth ? project.audio2.src : null);

      let transcribeWarning: string | null = null;

      if (analyzeSrc && (features.autoCaptions || features.wordByWord)) {
        const result = await transcribeMediaUrl(analyzeSrc, locale, (status) => {
          setStepText(isAr ? `1/4 — ${status}` : `1/4 — ${status}`);
        });
        realTranscript = result.text;
        detectedSilences = result.silences;
        speechRanges = result.speechRanges;
        if (result.duration > 0.3) analyzedDuration = result.duration;
        transcribeWarning = result.error;
      } else if (analyzeSrc && features.autoCutSilence) {
        try {
          const analysis = await analyzeAudioBuffer(analyzeSrc, 96);
          detectedSilences = analysis.silences;
        } catch {
          detectedSilences = [];
        }
      }

      if (transcribeWarning && !realTranscript) {
        setError(transcribeWarning);
      }

      // Step 3: Build edit plan grounded in the REAL spoken transcript
      setStepText(
        isAr
          ? '3/4 — جاري تصميم التقطيع والحركات والألوان والانتقالات…'
          : '3/4 — Building cuts, motion, color grading and transitions…'
      );

      let plan: AutoEditPlan | null = null;
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 25000);
      try {
        if (!apiKey.trim()) throw new Error(isAr ? "يرجى إدخال مفتاح Gemini API أولاً." : "Enter Gemini API key first.");
        const mp = analyzeSrc ? await getMediaInline(analyzeSrc) : null; const reqParts: any[] = [{ text: `Listen to attached audio/video and transcribe every spoken word into timed captions. Return ONLY JSON: {"summary":"","transcript":"spoken text","captions":[{"text":"2-5 words","start":0,"end":1.5}],"voiceoverScript":"","clipEdits":[{"clipId":"","transitionIn":"zoom-in","transitionDuration":0.4,"scaleStart":1,"scaleEnd":1.18,"exposure":5,"contrast":20,"saturation":18,"temperature":6}]}. Prompt: ${prompt}. Mood: ${mood}. Pacing: ${pacing}. Duration: ${analyzedDuration}s. Clips: ${JSON.stringify(track1Clips.map(x=>({id:x.id,duration:x.duration})))}` }]; if (mp) reqParts.push(mp); const res = await fetch(`https://https://googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={encodeURIComponent(apiKey.trim())}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: reqParts }],
            generationConfig: { responseMimeType: "application/json" }
          })
        });
        const gJson = await res.json();
        if (!res.ok) throw new Error(gJson?.error?.message || "Gemini API Error");
        const parsedPlan = JSON.parse(gJson?.candidates?.[0]?.content?.parts?.[0]?.text || "{}");
        if (Array.isArray(parsedPlan.clipEdits)) { plan = parsedPlan; if (parsedPlan.transcript) realTranscript = parsedPlan.transcript; }
      } catch {
        // Fall back to deterministic smart plan using real transcript (never fake text)
      } finally {
        window.clearTimeout(timeoutId);
      }

      const fallbackPlan = buildLocalAutoEditPlan(realTranscript, speechRanges, analyzedDuration);
      const finalPlan: AutoEditPlan = plan
        ? {
            ...plan,
            // Always prefer real transcribed speech over anything else; never show fake feature captions
            captions:
              realTranscript.length > 0
                ? buildCaptionSegmentsFromTranscript(realTranscript, analyzedDuration, speechRanges, 4).map((seg) => ({
                    ...seg,
                    style: (features.wordByWord ? 'bold-pop' : 'cinema') as CaptionStyleId,
                  }))
                : [],
            transcript: realTranscript,
            speechDetected: realTranscript.length > 0,
            speechRanges,
            sourceAnalyzedDuration: analyzedDuration,
            transcribeError: transcribeWarning,
          }
        : {
            ...fallbackPlan,
            transcribeError: transcribeWarning,
          };

      let voiceoverResult: { audioBase64: string; mimeType: string; script: string } | undefined;

      // Only generate AI voiceover when the video has NO detected speech (so we never talk over the real speaker!)
      const hasRealSpeech = realTranscript.length > 2;
      if (
        !hasRealSpeech &&
        features.autoVoiceover &&
        finalPlan.voiceoverScript &&
        finalPlan.voiceoverScript.trim().length > 3
      ) {
        setStepText(
          isAr
            ? '4/4 — جاري توليد التعليق الصوتي الذكي…'
            : '4/4 — Generating AI voiceover narration…'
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
              style: mood,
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
          // Continue applying visual montage even if TTS times out
        } finally {
          window.clearTimeout(vTimeout);
        }
      }

      setStepText(
        isAr
          ? '4/4 — جاري تطبيق المونتاج والترجمات والمزيكا على الخط الزمني…'
          : '4/4 — Applying cuts, captions, color and music onto timeline…'
      );
      await onApplyAutoEdit(finalPlan, features, voiceoverResult, pacing, detectedSilences);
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
    desc: string;
    icon: React.ReactNode;
  }[] = [
    {
      key: 'autoCutSilence',
      label: isAr ? 'قص الصمت والفراغات تلقائياً' : 'Auto Cut Silence & Pauses',
      desc: isAr ? 'حذف الفترات الصامتة وضغط الإيقاع' : 'Strip dead air & tighten gaps',
      icon: <Zap className="w-4 h-4 text-[#FACC15]" />,
    },
    {
      key: 'wordByWord',
      label: isAr ? 'ترجمة كلمة بكلمة (ريلز)' : 'Word-by-Word Captions',
      desc: isAr ? 'إبراز الكلمة المنطوقة بلون متفاعل' : 'Dynamic active-word highlight',
      icon: <Subtitles className="w-4 h-4 text-[#87B95D]" />,
    },
    {
      key: 'autoPacing',
      label: isAr ? 'تقطيع وضبط مدد اللقطات' : 'Smart Pacing & Split',
      desc: isAr ? 'تقسيم الفيديو لمشاهد حسب الإيقاع' : 'Split & re-time scenes by pace',
      icon: <Scissors className="w-4 h-4 text-[#E88224]" />,
    },
    {
      key: 'autoTransitions',
      label: isAr ? 'انتقالات سينمائية تلقائية' : 'Auto Transitions',
      desc: isAr ? 'دمج ناعم وحركات بين اللقطات' : 'Smooth cuts and wipes',
      icon: <Clapperboard className="w-4 h-4 text-[#60A5FA]" />,
    },
    {
      key: 'autoMotion',
      label: isAr ? 'حركة ديناميكية وتكبير' : 'Dynamic Motion & Zoom',
      desc: isAr ? 'Ken Burns ومنحنيات سرعة' : 'Pans, zooms & speed ramps',
      icon: <Sparkles className="w-4 h-4 text-[#F6AD67]" />,
    },
    {
      key: 'autoColor',
      label: isAr ? 'تلوين وتنسيق لوني متكامل' : 'Cohesive Color Grade',
      desc: isAr ? 'توحيد الإضاءة والمزاج اللوني' : 'Unified exposure & tone',
      icon: <Palette className="w-4 h-4 text-[#F472B6]" />,
    },
    {
      key: 'autoCaptions',
      label: isAr ? 'كتابة وإدراج النصوص تلقائياً' : 'Auto Script Captions',
      desc: isAr ? 'جمل قصيرة متزامنة على المسار' : 'Synced captions lane',
      icon: <Type className="w-4 h-4 text-[#87B95D]" />,
    },
    {
      key: 'autoMusic',
      label: isAr ? 'مزيكا خلفية وصوت نقي' : 'Background Music & Clean Audio',
      desc: isAr ? 'إضافة موسيقى متناسقة مع الإيقاع' : 'Pace-matched clean music bed',
      icon: <Music2 className="w-4 h-4 text-[#22D3EE]" />,
    },
    {
      key: 'autoVoiceover',
      label: isAr ? 'تعليق صوتي ذكي وإضافته' : 'AI Voiceover Track',
      desc: isAr ? 'توليد صوت حقيقي وإدراجه بالتايملاين' : 'Generate WAV narration',
      icon: <Mic className="w-4 h-4 text-[#E88224]" />,
    },
    {
      key: 'addCtaCard',
      label: isAr ? 'كرت متابعة / اشتراك بالآخر' : 'Add Follow / Subscribe Card',
      desc: isAr ? 'بطاقة دعوة تفاعل في نهاية الفيديو' : 'Clean closing CTA badge',
      icon: <Flag className="w-4 h-4 text-[#34D399]" />,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3 sm:p-4"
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
        className="w-full max-w-2xl max-h-[90dvh] overflow-hidden bg-[#232730] border border-[#E88224]/50 rounded-sm shadow-2xl flex flex-col"
      >
        {/* Pinned Header */}
        <div className="px-4 py-3 bg-[#2A2F3A] border-b border-[#111419] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-sm bg-[#E88224] text-[#111419] flex items-center justify-center">
              <Wand2 className="w-4 h-4" />
            </span>
            <div>
              <h2 id="ai-auto-edit-title" className="text-sm font-bold text-[#E2E8F0]">
                {isAr ? 'المونتاج الذكي (أسلوب EditFast)' : 'AI Auto-Montage (EditFast Mode)'}
              </h2>
              <p className="text-[11px] text-[#98A3B3]">
                {isAr
                  ? 'اكتب أو تحدّث بصوتك واختر الميزات وسينفّذ الذكاء الاصطناعي المونتاج كاملاً'
                  : 'Type or speak commands, toggle features, and AI edits everything automatically'}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="p-1.5 rounded-sm text-[#98A3B3] hover:text-[#E2E8F0] hover:bg-[#363D4B] disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto studio-scroll p-4 space-y-3.5 text-xs">
          <div className="p-2.5 rounded-sm bg-[#1B1F26] border border-[#E88224]/40 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[#E88224] font-bold text-[11px]">{isAr ? "مفتاح Google Gemini API (يُحفظ تلقائياً):" : "Google Gemini API Key:"}</label>
              <a href="https://google.com" target="_blank" rel="noreferrer" className="text-[10px] text-[#60A5FA] underline">{isAr ? "احصل على مفتاح مجاني" : "Get Free Key"}</a>
            </div>
            <input type="password" dir="ltr" value={apiKey} disabled={busy} onChange={(e) => { setApiKey(e.target.value); localStorage.setItem("GEMINI_API_KEY", e.target.value.trim()); }} placeholder="AIzaSy..." className="w-full h-8 px-2.5 rounded-sm bg-[#111419] border border-[rgba(180,194,214,0.2)] text-[#E2E8F0] text-xs" />
          </div>
          {track1Clips.length === 0 ? (
            <div className="p-6 rounded-sm bg-[#1B1F26] border border-[rgba(180,194,214,0.16)] text-center space-y-3">
              <Sparkles className="w-7 h-7 text-[#E88224] mx-auto" />
              <p className="text-sm text-[#E2E8F0] font-semibold">
                {isAr ? 'المخطط الزمني فارغ حالياً' : 'Your timeline is empty'}
              </p>
              <p className="text-xs text-[#98A3B3]">
                {isAr
                  ? 'استورد فيديو أو صورة واحدة على الأقل ليبدأ الذكاء الاصطناعي المونتاج عليها.'
                  : 'Import at least one video or image so AI can edit it automatically.'}
              </p>
              <div className="flex items-center justify-center gap-2">
                {onImportVideoDirect && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-sm bg-[#E88224] text-[#111419] font-bold hover:bg-[#F29238]"
                  >
                    <Upload className="w-4 h-4" />
                    <span>{isAr ? 'اختر فيديو مباشرة' : 'Choose Video'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onImportClick();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-sm bg-[#2D333F] text-[#E2E8F0] font-semibold hover:bg-[#3A4252]"
                >
                  <span>{isAr ? 'مكتبة الوسائط' : 'Media Library'}</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Quick 1-Tap Command Chips */}
              <div className="space-y-1.5">
                <span className="text-[#C5CDD9] font-semibold block">
                  {isAr ? 'أوامر سريعة جاهزة:' : 'Quick commands:'}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {quickCommands.map((cmd) => (
                    <button
                      key={cmd}
                      type="button"
                      disabled={busy}
                      onClick={() => setPrompt(cmd)}
                      className="px-2.5 py-1 rounded-sm bg-[#1B1F26] hover:bg-[#2F3644] text-[#C5CDD9] hover:text-[#E88224] border border-[rgba(180,194,214,0.16)] text-[11px] transition-colors"
                    >
                      {cmd}
                    </button>
                  ))}
                </div>
              </div>

              {/* Plain-language Prompt + Voice Command Microphone */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="ai-auto-prompt" className="text-[#E2E8F0] font-semibold">
                    {isAr ? 'اكتب أو تحدّث بما تريد:' : 'Type or speak your edit command:'}
                  </label>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleVoiceCommand}
                    className={`flex items-center gap-1 px-2 py-0.5 rounded-sm text-[11px] font-semibold border transition-colors ${
                      listening
                        ? 'bg-rose-500/20 border-rose-500 text-rose-200'
                        : 'bg-[#2D333F] border-[rgba(180,194,214,0.18)] text-[#E2E8F0] hover:text-[#E88224]'
                    }`}
                  >
                    {listening ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3 text-[#E88224]" />}
                    <span>{listening ? (isAr ? 'جاري الاستماع…' : 'Listening…') : isAr ? 'أمر صوتي' : 'Speak'}</span>
                  </button>
                </div>
                <textarea
                  id="ai-auto-prompt"
                  rows={2}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  disabled={busy}
                  placeholder={
                    isAr
                      ? 'مثال: اقطع الصمت وأضف ترجمة كلمة بكلمة مع انتقالات سريعة ومزيكا وتعليق صوتي…'
                      : 'e.g. Cut silence, add word-by-word captions, fast transitions, music and voiceover…'
                  }
                  className="w-full p-2.5 rounded-sm bg-[#191C22] border border-[rgba(180,194,214,0.2)] text-[#E2E8F0] focus:outline-none focus:border-[#E88224] resize-none"
                />
              </div>

              {/* Features Checklist Grid */}
              <div className="space-y-1.5">
                <span className="text-[#E2E8F0] font-semibold block">
                  {isAr ? 'ميزات الذكاء الاصطناعي التي تريد تنفيذها تلقائياً:' : 'Features to apply automatically:'}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {featureItems.map((item) => {
                    const checked = features[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        disabled={busy}
                        onClick={() => toggleFeature(item.key)}
                        className={`p-2 rounded-sm border text-start flex items-start gap-2 transition-colors ${
                          checked
                            ? 'bg-[#E88224]/14 border-[#E88224] text-[#E2E8F0]'
                            : 'bg-[#1B1F26] border-[rgba(180,194,214,0.14)] text-[#98A3B3] hover:text-[#E2E8F0]'
                        }`}
                      >
                        <span className="mt-0.5 shrink-0">{item.icon}</span>
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold flex items-center justify-between gap-1">
                            <span className="truncate">{item.label}</span>
                            {checked && <CheckCircle2 className="w-3.5 h-3.5 text-[#E88224] shrink-0" />}
                          </div>
                          <div className="text-[10px] text-[#98A3B3] truncate">{item.desc}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Mood, Pacing & Voice */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <label className="space-y-1">
                  <span className="text-[#C5CDD9] font-semibold block">
                    {isAr ? 'المزاج اللوني' : 'Mood & Look'}
                  </span>
                  <select
                    value={mood}
                    disabled={busy}
                    onChange={(e) => setMood(e.target.value)}
                    className="w-full h-8 px-2 rounded-sm bg-[#191C22] border border-[rgba(180,194,214,0.2)] text-[#E2E8F0]"
                  >
                    {moods.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="space-y-1">
                  <span className="text-[#C5CDD9] font-semibold block">
                    {isAr ? 'سرعة الإيقاع' : 'Editing Pace'}
                  </span>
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
                        className={`h-8 rounded-sm border font-semibold ${
                          pacing === p.id
                            ? 'bg-[#E88224] border-[#F29238] text-[#111419]'
                            : 'bg-[#1B1F26] border-[rgba(180,194,214,0.16)] text-[#C5CDD9]'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="space-y-1">
                  <span className="text-[#C5CDD9] font-semibold block">
                    {isAr ? 'صوت المعلّق' : 'Narrator Voice'}
                  </span>
                  <select
                    value={voice}
                    disabled={busy || !features.autoVoiceover}
                    onChange={(e) => setVoice(e.target.value)}
                    className="w-full h-8 px-2 rounded-sm bg-[#191C22] border border-[rgba(180,194,214,0.2)] text-[#E2E8F0] disabled:opacity-40"
                  >
                    {AI_VOICES.map((v) => (
                      <option key={v.id} value={v.id}>
                        {isAr ? v.labelAr : v.labelEn}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Live step status */}
              {busy && (
                <div className="p-2.5 rounded-sm bg-[#E88224]/15 border border-[#E88224]/50 text-[#F6AD67] flex items-center gap-2 font-medium">
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  <span>{stepText}</span>
                </div>
              )}

              {error && (
                <div className="p-2.5 rounded-sm bg-rose-500/15 border border-rose-500/40 text-rose-200">
                  {error}
                </div>
              )}
            </>
          )}
        </div>

        {/* Pinned Footer */}
        <div className="px-4 py-3 bg-[#1F232B] border-t border-[#111419] flex items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] text-[#98A3B3]">
            {isAr
              ? `${track1Clips.length} لقطة — قابل للتراجع في أي وقت`
              : `${track1Clips.length} clips — undoable anytime`}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="h-8 px-3 rounded-sm bg-[#2D333F] text-[#C5CDD9] hover:bg-[#3A4252] text-xs font-semibold disabled:opacity-40"
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            {track1Clips.length > 0 && (
              <button
                type="submit"
                disabled={busy}
                className="h-8 px-4 rounded-sm bg-[#E88224] text-[#111419] hover:bg-[#F29238] text-xs font-bold flex items-center gap-1.5 disabled:opacity-60"
              >
                {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
                <span>{busy ? (isAr ? 'جاري المونتاج…' : 'Editing…') : isAr ? 'ابدأ المونتاج الآن' : 'Auto-Edit Now'}</span>
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clapperboard,
  Flag,
  Loader2,
  Mic,
  Palette,
  Scissors,
  Sparkles,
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
  SpeedRampId,
  TransitionType,
} from '../types/editor';

export interface AutoEditFeatures {
  autoPacing: boolean;
  autoTransitions: boolean;
  autoMotion: boolean;
  autoColor: boolean;
  autoCaptions: boolean;
  autoVoiceover: boolean;
  autoMarkers: boolean;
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
  onApplyAutoEdit: (
    plan: AutoEditPlan,
    features: AutoEditFeatures,
    voiceover?: { audioBase64: string; mimeType: string; script: string }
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

export function AiAutoEditModal({
  open,
  project,
  locale,
  onClose,
  onImportClick,
  onApplyAutoEdit,
}: AiAutoEditModalProps) {
  const isAr = locale === 'ar';
  const moods = isAr ? MOODS_AR : MOODS_EN;

  const [prompt, setPrompt] = useState('');
  const [mood, setMood] = useState(moods[0]);
  const [pacing, setPacing] = useState<'fast' | 'medium' | 'cinematic'>('medium');
  const [voice, setVoice] = useState(AI_VOICES[0].id);
  const [features, setFeatures] = useState<AutoEditFeatures>({
    autoPacing: true,
    autoTransitions: true,
    autoMotion: true,
    autoColor: true,
    autoCaptions: true,
    autoVoiceover: true,
    autoMarkers: true,
  });

  const [busy, setBusy] = useState(false);
  const [stepText, setStepText] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setError(null);
      setStepText('');
      setMood(isAr ? MOODS_AR[0] : MOODS_EN[0]);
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

  const toggleFeature = (key: keyof AutoEditFeatures) => {
    setFeatures((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const featureItems: {
    key: keyof AutoEditFeatures;
    label: string;
    desc: string;
    icon: React.ReactNode;
  }[] = [
    {
      key: 'autoPacing',
      label: isAr ? 'تقطيع وضبط مدد اللقطات' : 'Smart Pacing & Trim',
      desc: isAr ? 'ضبط مدة كل لقطة حسب الإيقاع' : 'Re-time clips to fit pacing',
      icon: <Scissors className="w-4 h-4 text-[#E88224]" />,
    },
    {
      key: 'autoTransitions',
      label: isAr ? 'انتقالات سينمائية تلقائية' : 'Auto Transitions',
      desc: isAr ? 'دمج ناعم وحركات بين اللقطات' : 'Smooth cuts and wipes between clips',
      icon: <Clapperboard className="w-4 h-4 text-[#60A5FA]" />,
    },
    {
      key: 'autoMotion',
      label: isAr ? 'حركة ديناميكية وتكبير' : 'Dynamic Motion & Zoom',
      desc: isAr ? 'Ken Burns ومنحنيات سرعة جذابة' : 'Subtle pans, zooms & speed ramps',
      icon: <Zap className="w-4 h-4 text-[#FACC15]" />,
    },
    {
      key: 'autoColor',
      label: isAr ? 'تلوين وتنسيق لوني متكامل' : 'Cohesive Color Grade',
      desc: isAr ? 'توحيد الإضاءة والمزاج اللوني' : 'Unified exposure, contrast & tone',
      icon: <Palette className="w-4 h-4 text-[#F472B6]" />,
    },
    {
      key: 'autoCaptions',
      label: isAr ? 'كتابة وإدراج الترجمات' : 'Auto Captions',
      desc: isAr ? 'نصوص متزامنة على المسار الأخضر' : 'Synced on-screen captions track',
      icon: <Type className="w-4 h-4 text-[#87B95D]" />,
    },
    {
      key: 'autoVoiceover',
      label: isAr ? 'تعليق صوتي ذكي وإضافته' : 'AI Voiceover Track',
      desc: isAr ? 'توليد صوت حقيقي وإدراجه بالتايملاين' : 'Generate narration WAV onto audio lane',
      icon: <Mic className="w-4 h-4 text-[#E88224]" />,
    },
    {
      key: 'autoMarkers',
      label: isAr ? 'علامات الإيقاع والمشاهد' : 'Beat & Highlight Markers',
      desc: isAr ? 'تثبيت علامات مهمة على المسطرة' : 'Place key timeline rhythm markers',
      icon: <Flag className="w-4 h-4 text-[#34D399]" />,
    },
  ];

  const handleRunAutoEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (project.clips.length === 0) return;

    setBusy(true);
    setError(null);
    setStepText(
      isAr
        ? '1/3 — جاري تحليل اللقطات وتصميم خطة المونتاج…'
        : '1/3 — Analyzing clips and crafting montage plan…'
    );

    try {
      const res = await fetch('/api/ai/auto-edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim(),
          mood,
          pacing,
          locale,
          features,
          clips: project.clips.map((c) => ({
            id: c.id,
            name: c.name,
            kind: c.kind,
            duration: c.duration,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || (isAr ? 'تعذّر إنشاء خطة المونتاج' : 'Auto-edit failed'));

      const plan = data as AutoEditPlan;
      let voiceoverResult: { audioBase64: string; mimeType: string; script: string } | undefined;

      if (features.autoVoiceover && plan.voiceoverScript && plan.voiceoverScript.trim().length > 3) {
        setStepText(
          isAr
            ? '2/3 — جاري توليد التعليق الصوتي الحقيقي…'
            : '2/3 — Generating AI voiceover audio…'
        );
        const vRes = await fetch('/api/ai/voiceover', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: plan.voiceoverScript,
            voice,
            style: mood,
            locale,
          }),
        });
        const vData = await vRes.json();
        if (vRes.ok && vData?.audioBase64) {
          voiceoverResult = {
            audioBase64: vData.audioBase64,
            mimeType: vData.mimeType || 'audio/wav',
            script: plan.voiceoverScript,
          };
        }
      }

      setStepText(
        isAr
          ? '3/3 — جاري تطبيق المونتاج والألوان على المخطط الزمني…'
          : '3/3 — Applying edits onto your timeline…'
      );
      await onApplyAutoEdit(plan, features, voiceoverResult);
      onClose();
    } catch (err) {
      setError((err as Error).message || (isAr ? 'حدث خطأ غير متوقع.' : 'Unexpected error.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3 sm:p-4"
      onClick={() => !busy && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-auto-edit-title"
    >
      <form
        onSubmit={handleRunAutoEdit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[92dvh] overflow-y-auto studio-scroll bg-[#232730] border border-[#E88224]/50 rounded-sm shadow-2xl flex flex-col"
      >
        {/* Header */}
        <div className="px-4 py-3 bg-[#2A2F3A] border-b border-[#111419] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-sm bg-[#E88224] text-[#111419] flex items-center justify-center">
              <Wand2 className="w-4 h-4" />
            </span>
            <div>
              <h2 id="ai-auto-edit-title" className="text-sm font-bold text-[#E2E8F0]">
                {isAr ? 'المونتاج الذكي التلقائي' : 'AI Auto-Montage'}
              </h2>
              <p className="text-[11px] text-[#98A3B3]">
                {isAr
                  ? 'اختر الميزات المطلوبة وسينفّذ الذكاء الاصطناعي المونتاج كاملاً لوحده'
                  : 'Select what you want and AI will edit the entire timeline automatically'}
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

        {/* Body */}
        <div className="p-4 space-y-4 text-xs">
          {project.clips.length === 0 ? (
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
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onImportClick();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-sm bg-[#E88224] text-[#111419] font-bold hover:bg-[#F29238]"
              >
                <Upload className="w-4 h-4" />
                <span>{isAr ? 'الانتقال للاستيراد' : 'Go to Import'}</span>
              </button>
            </div>
          ) : (
            <>
              {/* Freeform Prompt */}
              <label className="block space-y-1.5">
                <span className="text-[#E2E8F0] font-semibold">
                  {isAr ? 'ماذا تريد أن يصنع الذكاء الاصطناعي؟ (اختياري)' : 'What style or story do you want? (optional)'}
                </span>
                <textarea
                  rows={2}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  disabled={busy}
                  placeholder={
                    isAr
                      ? 'مثال: اجعل الفيديو سريع وحماسي لريلز مع ألوان سينمائية دافئة وتعليق صوتي قصير...'
                      : 'e.g. Fast cinematic travel reel with warm color grade and crisp captions...'
                  }
                  className="w-full p-2.5 rounded-sm bg-[#191C22] border border-[rgba(180,194,214,0.2)] text-[#E2E8F0] focus:outline-none focus:border-[#E88224] resize-none"
                />
              </label>

              {/* Features Checklist Grid */}
              <div className="space-y-1.5">
                <span className="text-[#E2E8F0] font-semibold block">
                  {isAr ? 'الميزات التي تريد تنفيذها تلقائياً:' : 'Features to apply automatically:'}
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

              {/* Mood & Pacing */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-[#C5CDD9] font-semibold block">
                    {isAr ? 'المزاج والأسلوب اللوني' : 'Mood & Look'}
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
                        { id: 'medium', label: isAr ? 'متوازن' : 'Medium' },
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
              </div>

              {/* Voice selector if voiceover enabled */}
              {features.autoVoiceover && (
                <label className="block space-y-1">
                  <span className="text-[#C5CDD9] font-semibold">
                    {isAr ? 'صوت المعلّق الذكي' : 'Narrator Voice'}
                  </span>
                  <select
                    value={voice}
                    disabled={busy}
                    onChange={(e) => setVoice(e.target.value)}
                    className="w-full h-8 px-2 rounded-sm bg-[#191C22] border border-[rgba(180,194,214,0.2)] text-[#E2E8F0]"
                  >
                    {AI_VOICES.map((v) => (
                      <option key={v.id} value={v.id}>
                        {isAr ? v.labelAr : v.labelEn}
                      </option>
                    ))}
                  </select>
                </label>
              )}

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

        {/* Footer */}
        <div className="px-4 py-3 bg-[#1F232B] border-t border-[#111419] flex items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] text-[#98A3B3]">
            {isAr
              ? `${project.clips.length} لقطة على المخطط — يمكنك التراجع في أي وقت`
              : `${project.clips.length} clips — fully undoable (Ctrl+Z)`}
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
            {project.clips.length > 0 && (
              <button
                type="submit"
                disabled={busy}
                className="h-8 px-4 rounded-sm bg-[#E88224] text-[#111419] hover:bg-[#F29238] text-xs font-bold flex items-center gap-1.5 disabled:opacity-60"
              >
                {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
                <span>{busy ? (isAr ? 'جاري المونتاج…' : 'Editing…') : isAr ? 'ابدأ المونتاج التلقائي' : 'Auto-Edit Now'}</span>
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}

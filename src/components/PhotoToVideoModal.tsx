import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Loader2,
  Mic,
  Music2,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  PHOTO_TO_VIDEO_TEMPLATES,
  PhotoToVideoTemplateId,
} from '../data/photoToVideoTemplates';
import { AspectRatio, Locale } from '../types/editor';
import {
  CAPTION_DIALECT_OPTIONS,
  CaptionDialectMode,
} from '../utils/audioAnalysis';
import { VOICEOVER_PERSONAS } from '../utils/geminiTts';
import {
  PhotoToVideoBuildResult,
  SelectedAudioItem,
  SelectedPhotoItem,
  assemblePhotoToVideoProject,
  inspectAudioBlob,
  synthesizePhotoVideoVoiceover,
} from '../utils/photoToVideoEngine';

interface PhotoToVideoModalProps {
  open: boolean;
  locale: Locale;
  onClose: () => void;
  onComplete: (result: PhotoToVideoBuildResult) => void;
}

const MAX_PHOTO_LIMIT = 30;

function formatSec(sec: number): string {
  const safe = Math.max(0, Math.round(Number.isFinite(sec) ? sec : 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function PhotoToVideoModal({
  open,
  locale,
  onClose,
  onComplete,
}: PhotoToVideoModalProps) {
  const isAr = locale === 'ar';
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: Photos
  const [photos, setPhotos] = useState<SelectedPhotoItem[]>([]);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  // Step 2: Audio
  const [audioMode, setAudioMode] = useState<'upload' | 'voiceover'>('upload');
  const [audioItem, setAudioItem] = useState<SelectedAudioItem | null>(null);
  const [analyzingAudio, setAnalyzingAudio] = useState(false);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const [dialect, setDialect] = useState<CaptionDialectMode>('auto');
  const [autoCaptions, setAutoCaptions] = useState(true);

  // AI Voiceover state
  const [voiceScript, setVoiceScript] = useState('');
  const [voicePersonaId, setVoicePersonaId] = useState(VOICEOVER_PERSONAS[0].id);
  const [generatingVoice, setGeneratingVoice] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  // Step 3: Template
  const [templateId, setTemplateId] = useState<PhotoToVideoTemplateId>('story-memories');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('9:16');
  const [projectTitle, setProjectTitle] = useState('');

  // Assembly status
  const [building, setBuilding] = useState(false);
  const [buildStatus, setBuildStatus] = useState('');
  const [buildPct, setBuildPct] = useState(0);
  const [buildError, setBuildError] = useState<string | null>(null);

  // Pause preview audio when modal closes
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    if (!open && previewAudioRef.current) {
      previewAudioRef.current.pause();
    }
  }, [open]);

  if (!open) return null;

  const selectedTemplate =
    PHOTO_TO_VIDEO_TEMPLATES.find((t) => t.id === templateId) || PHOTO_TO_VIDEO_TEMPLATES[0];

  const handlePickPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;

    const remainingSlots = Math.max(0, MAX_PHOTO_LIMIT - photos.length);
    if (remainingSlots === 0) {
      setBuildError(
        isAr
          ? `وصلت للحد الأقصى (${MAX_PHOTO_LIMIT} صورة). احذف صورة لإضافة أخرى.`
          : `Maximum of ${MAX_PHOTO_LIMIT} photos reached.`
      );
      return;
    }

    const imageFiles = files.filter((f) => f.type.startsWith('image/')).slice(0, remainingSlots);
    const added: SelectedPhotoItem[] = [];
    for (let i = 0; i < imageFiles.length; i++) {
      const file = imageFiles[i];
      const blobUrl = URL.createObjectURL(file);
      const dims = await new Promise<{ width?: number; height?: number }>((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
        img.onerror = () => resolve({});
        img.src = blobUrl;
      });
      added.push({
        id: `photo-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
        file,
        name: file.name || (isAr ? `صورة ${photos.length + i + 1}` : `Photo ${photos.length + i + 1}`),
        blobUrl,
        width: dims.width,
        height: dims.height,
      });
    }
    setPhotos((prev) => [...prev, ...added].slice(0, MAX_PHOTO_LIMIT));
    const skippedCount = files.filter((f) => f.type.startsWith('image/')).length - imageFiles.length;
    setBuildError(
      skippedCount > 0
        ? isAr
          ? `تمت إضافة ${added.length} صورة (الحد الأقصى ${MAX_PHOTO_LIMIT} صورة في المشروع الواحد).`
          : `Added ${added.length} photos (max ${MAX_PHOTO_LIMIT} per project).`
        : null
    );
  };

  const handleMovePhoto = (idx: number, dir: -1 | 1) => {
    setPhotos((prev) => {
      const nextIdx = idx + dir;
      if (nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, moved);
      return copy;
    });
  };

  const handleRemovePhoto = (id: string) => {
    setPhotos((prev) => prev.filter((p) => p.id !== id));
  };

  const handlePickAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setVoiceError(null);
    setBuildError(null);
    setAnalyzingAudio(true);
    try {
      const blobUrl = URL.createObjectURL(file);
      const info = await inspectAudioBlob(blobUrl);
      setAudioItem({
        file,
        blobUrl,
        name: file.name || (isAr ? 'ملف صوتي' : 'Audio Track'),
        duration: info.duration,
        peaks: info.peaks,
        beatTimes: info.beatTimes,
        source: 'upload',
      });
    } finally {
      setAnalyzingAudio(false);
    }
  };

  const handleGenerateVoiceover = async () => {
    if (generatingVoice) return;
    setVoiceError(null);
    setBuildError(null);
    const persona =
      VOICEOVER_PERSONAS.find((p) => p.id === voicePersonaId) || VOICEOVER_PERSONAS[0];
    setGeneratingVoice(true);
    try {
      const res = await synthesizePhotoVideoVoiceover(voiceScript, persona, locale);
      if (res.ok && res.audio) {
        setAudioItem(res.audio);
      } else {
        setVoiceError(
          res.error ||
            (isAr ? 'تعذّر توليد التعليق الصوتي.' : 'Failed to generate voiceover.')
        );
      }
    } finally {
      setGeneratingVoice(false);
    }
  };

  const handleBuild = async () => {
    if (building) return;
    if (photos.length === 0) {
      setStep(1);
      return;
    }
    if (!audioItem) {
      setStep(2);
      return;
    }
    previewAudioRef.current?.pause();
    setBuildError(null);
    setBuilding(true);
    setBuildPct(8);
    setBuildStatus(isAr ? 'جاري بدء التجميع الذكي…' : 'Starting smart assembly…');
    try {
      const result = await assemblePhotoToVideoProject({
        photos,
        audio: audioItem,
        template: selectedTemplate,
        aspectRatio,
        projectTitle,
        autoCaptions,
        dialect,
        locale,
        onStatus: (msg, pct) => {
          setBuildStatus(msg);
          setBuildPct(pct);
        },
      });
      onComplete(result);
      onClose();
    } catch (err) {
      setBuildError(
        (err as Error)?.message ||
          (isAr ? 'حدث خطأ أثناء إنشاء الفيديو. حاول مرة أخرى.' : 'Failed to assemble video.')
      );
    } finally {
      setBuilding(false);
    }
  };

  const stepsMeta = [
    { id: 1 as const, label: isAr ? '1. الصور' : '1. Photos' },
    { id: 2 as const, label: isAr ? '2. الصوت' : '2. Audio' },
    { id: 3 as const, label: isAr ? '3. القالب' : '3. Template' },
  ];

  const canGoNext =
    (step === 1 && photos.length > 0) ||
    (step === 2 && Boolean(audioItem)) ||
    step === 3;

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? 'صور + صوت = فيديو ذكي' : 'Photo + Audio = Smart Video'}
    >
      <div className="w-full max-w-3xl max-h-[92vh] rounded-3xl bg-[#10121B] border border-[#E2C275]/35 shadow-2xl shadow-black/70 flex flex-col overflow-hidden text-[#F4F5F7]">
        {/* Hidden File Inputs */}
        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handlePickPhotos}
          className="hidden"
        />
        <input
          ref={audioInputRef}
          type="file"
          accept="audio/*"
          onChange={handlePickAudio}
          className="hidden"
        />

        {/* Header */}
        <div className="shrink-0 px-4 sm:px-6 pt-4 pb-3.5 border-b border-white/[0.08] bg-gradient-to-l from-[#1E1910] via-[#10121B] to-[#10121B] space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2 truncate">
                <span>🖼️ {isAr ? 'صور + صوت = فيديو ذكي' : 'Photos + Audio = Smart Video'}</span>
              </h2>
              <p className="text-[11px] sm:text-xs text-[#9CA3AF] truncate mt-0.5">
                {isAr
                  ? '3 خطوات سريعة لتحويل صورك وصوتك إلى فيديو احترافي مع حركة كاميرا وترجمة تلقائية'
                  : 'Turn your photos and audio into a dynamic video with auto-captions in 3 steps'}
              </p>
            </div>
            <button
              type="button"
              disabled={building}
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-[#D6DCE8] flex items-center justify-center shrink-0 transition-colors disabled:opacity-40"
              aria-label={isAr ? 'إغلاق' : 'Close'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 3-Step Indicator */}
          <div className="grid grid-cols-3 gap-2">
            {stepsMeta.map((s) => {
              const active = step === s.id;
              const completed =
                (s.id === 1 && photos.length > 0 && step > 1) ||
                (s.id === 2 && Boolean(audioItem) && step > 2);
              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={building || (s.id === 2 && photos.length === 0) || (s.id === 3 && (!photos.length || !audioItem))}
                  onClick={() => setStep(s.id)}
                  className={`h-9 px-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all disabled:opacity-45 ${
                    active
                      ? 'bg-[#E2C275]/18 border-[#E2C275] text-[#FDE68A]'
                      : completed
                        ? 'bg-emerald-500/12 border-emerald-500/40 text-emerald-300'
                        : 'bg-[#0A0C12] border-white/10 text-[#98A0B3]'
                  }`}
                >
                  {completed && <Check className="w-3.5 h-3.5 shrink-0" />}
                  <span className="truncate">{s.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto studio-scroll p-4 sm:p-6 space-y-5">
          {/* Building Overlay State */}
          {building ? (
            <div className="py-12 px-4 flex flex-col items-center justify-center text-center space-y-4">
              <div className="w-16 h-16 rounded-3xl bg-[#E2C275]/15 border border-[#E2C275]/50 flex items-center justify-center text-[#E2C275]">
                <Loader2 className="w-8 h-8 animate-spin" />
              </div>
              <div className="space-y-1.5 max-w-md">
                <div className="text-base font-extrabold text-white">
                  {isAr ? 'جاري صناعة الفيديو الذكي…' : 'Building Your Smart Video…'}
                </div>
                <p className="text-xs text-[#B8BFCE]">{buildStatus}</p>
              </div>
              <div className="w-full max-w-sm h-2 rounded-full bg-[#090A0F] overflow-hidden border border-white/10">
                <div
                  className="h-full bg-[#E2C275] transition-[width] duration-300"
                  style={{ width: `${buildPct}%` }}
                />
              </div>
              <span className="text-xs font-mono font-bold text-[#E2C275]">{buildPct}%</span>
            </div>
          ) : step === 1 ? (
            /* STEP 1: MULTIPLE PHOTOS */
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="w-full rounded-2xl border-2 border-dashed border-[#E2C275]/50 hover:border-[#E2C275] bg-gradient-to-br from-[#201A10]/60 to-[#0B0D14] p-6 flex flex-col items-center justify-center gap-2.5 text-center transition-all group"
              >
                <div className="w-12 h-12 rounded-2xl bg-[#E2C275] text-[#090A0F] flex items-center justify-center shadow-lg shadow-[#E2C275]/20 group-hover:scale-105 transition-transform">
                  <ImagePlus className="w-6 h-6" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-sm font-extrabold text-white">
                    {isAr ? `اضغط لاختيار الصور من جهازك (من 1 حتى ${MAX_PHOTO_LIMIT} صورة)` : `Tap to select up to ${MAX_PHOTO_LIMIT} photos`}
                  </div>
                  <div className="text-xs text-[#98A0B3]">
                    {isAr
                      ? 'يمكنك إضافة صور إضافية لاحقاً وإعادة ترتيبها أو حذف أي صورة قبل المتابعة'
                      : 'Add more photos anytime, reorder or remove any before continuing'}
                  </div>
                </div>
              </button>

              {buildError && step === 1 && (
                <p className="text-xs text-amber-300 font-semibold text-center">{buildError}</p>
              )}

              {photos.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#E2C275]">
                      {isAr
                        ? `تم اختيار ${photos.length} / ${MAX_PHOTO_LIMIT} صورة`
                        : `${photos.length} / ${MAX_PHOTO_LIMIT} photo(s) selected`}
                    </span>
                    {photos.length < MAX_PHOTO_LIMIT && (
                      <button
                        type="button"
                        onClick={() => photoInputRef.current?.click()}
                        className="text-[#4FD1C5] hover:underline font-semibold"
                      >
                        {isAr ? `+ إضافة المزيد (${MAX_PHOTO_LIMIT - photos.length} متاحة)` : `+ Add more (${MAX_PHOTO_LIMIT - photos.length} left)`}
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
                    {photos.map((photo, idx) => (
                      <div
                        key={photo.id}
                        className="relative rounded-2xl overflow-hidden bg-[#090A0F] border border-white/10 group aspect-square flex flex-col"
                      >
                        <img
                          src={photo.blobUrl}
                          alt={photo.name}
                          crossOrigin="anonymous"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/45 pointer-events-none" />

                        {/* Order Badge */}
                        <span className="absolute top-2 start-2 w-6 h-6 rounded-full bg-[#E2C275] text-[#090A0F] text-xs font-black flex items-center justify-center shadow">
                          {idx + 1}
                        </span>

                        {/* Delete */}
                        <button
                          type="button"
                          onClick={() => handleRemovePhoto(photo.id)}
                          aria-label={isAr ? 'حذف الصورة' : 'Remove photo'}
                          className="absolute top-2 end-2 w-7 h-7 rounded-full bg-black/70 hover:bg-rose-600 text-white flex items-center justify-center transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>

                        {/* Reorder Controls */}
                        <div className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMovePhoto(idx, -1)}
                            aria-label={isAr ? 'تقديم الصورة' : 'Move earlier'}
                            className="h-7 px-2 rounded-lg bg-black/75 hover:bg-[#E2C275] hover:text-[#090A0F] text-white flex items-center justify-center disabled:opacity-30 transition-colors"
                          >
                            {isAr ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
                          </button>
                          <span className="text-[10px] text-white/85 truncate max-w-[60px] font-medium">
                            {photo.name}
                          </span>
                          <button
                            type="button"
                            disabled={idx === photos.length - 1}
                            onClick={() => handleMovePhoto(idx, 1)}
                            aria-label={isAr ? 'تأخير الصورة' : 'Move later'}
                            className="h-7 px-2 rounded-lg bg-black/75 hover:bg-[#E2C275] hover:text-[#090A0F] text-white flex items-center justify-center disabled:opacity-30 transition-colors"
                          >
                            {isAr ? <ArrowLeft className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : step === 2 ? (
            /* STEP 2: UPLOAD AUDIO OR AI VOICEOVER */
            <div className="space-y-4">
              {/* Two Clear Source Tabs */}
              <div className="grid grid-cols-2 gap-2.5 p-1 rounded-2xl bg-[#090A0F] border border-white/10">
                <button
                  type="button"
                  onClick={() => setAudioMode('upload')}
                  className={`h-11 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition-colors ${
                    audioMode === 'upload'
                      ? 'bg-[#E2C275] text-[#090A0F] shadow'
                      : 'text-[#98A0B3] hover:text-white'
                  }`}
                >
                  <Music2 className="w-4 h-4" />
                  <span>{isAr ? 'رفع ملف صوتي / أغنية' : 'Upload Audio'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAudioMode('voiceover')}
                  className={`h-11 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition-colors ${
                    audioMode === 'voiceover'
                      ? 'bg-[#E2C275] text-[#090A0F] shadow'
                      : 'text-[#98A0B3] hover:text-white'
                  }`}
                >
                  <Mic className="w-4 h-4" />
                  <span>{isAr ? 'تعليق صوتي ذكي AI' : 'AI Voiceover'}</span>
                </button>
              </div>

              {audioMode === 'upload' ? (
                <div className="space-y-3">
                  <button
                    type="button"
                    disabled={analyzingAudio}
                    onClick={() => audioInputRef.current?.click()}
                    className="w-full rounded-2xl border-2 border-dashed border-[#E2C275]/45 hover:border-[#E2C275] bg-[#0B0D14] p-6 flex flex-col items-center justify-center gap-2 text-center transition-colors disabled:opacity-60"
                  >
                    <div className="w-11 h-11 rounded-2xl bg-[#E2C275]/15 border border-[#E2C275]/40 text-[#E2C275] flex items-center justify-center">
                      {analyzingAudio ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        <Upload className="w-5 h-5" />
                      )}
                    </div>
                    <div className="text-sm font-bold text-white">
                      {analyzingAudio
                        ? isAr
                          ? 'جاري قراءة مدة الصوت ونبضاته…'
                          : 'Analyzing audio duration & beats…'
                        : isAr
                          ? 'اختر ملف MP3 / WAV / M4A أو أغنية من جهازك'
                          : 'Pick MP3 / WAV / M4A audio file'}
                    </div>
                    <div className="text-[11px] text-[#98A0B3]">
                      {isAr
                        ? 'سيتم تقسيم مدة عرض الصور تلقائياً لتغطي كامل مدة الملف الصوتي'
                        : 'Photos will automatically divide to match the full audio duration'}
                    </div>
                  </button>
                </div>
              ) : (
                <div className="space-y-3 p-4 rounded-2xl bg-[#13151D] border border-white/10">
                  <label className="block text-xs font-bold text-[#E2C275]">
                    {isAr ? 'اكتب النص ليحوّله الذكاء الاصطناعي إلى تعليق صوتي عربي احترافي:' : 'Write script for AI Voiceover:'}
                  </label>
                  <textarea
                    rows={4}
                    dir="auto"
                    value={voiceScript}
                    onChange={(e) => setVoiceScript(e.target.value)}
                    placeholder={
                      isAr
                        ? 'مثال: كل لحظة جميلة تستحق أن تُروى بطريقة سينمائية لا تُنسى...'
                        : 'Write your narration script here...'
                    }
                    className="w-full rounded-xl bg-[#090A0F] border border-white/12 focus:border-[#E2C275] p-3 text-sm text-white placeholder-[#6B7280] focus:outline-none resize-none leading-relaxed"
                  />

                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-semibold text-[#98A0B3]">
                      {isAr ? 'اختر نبرة الصوت:' : 'Choose voice:'}
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {VOICEOVER_PERSONAS.map((p) => {
                        const active = voicePersonaId === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setVoicePersonaId(p.id)}
                            className={`px-2.5 py-2 rounded-xl border text-[11px] font-bold text-start transition-colors truncate ${
                              active
                                ? 'bg-[#E2C275]/18 border-[#E2C275] text-[#FDE68A]'
                                : 'bg-[#090A0F] border-white/10 text-[#B8BFCE] hover:text-white'
                            }`}
                          >
                            {p.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={generatingVoice || voiceScript.trim().length < 2}
                    onClick={handleGenerateVoiceover}
                    className="w-full h-11 rounded-xl bg-[#E2C275] hover:bg-[#ECD08B] text-[#090A0F] text-sm font-extrabold flex items-center justify-center gap-2 disabled:opacity-50 transition-colors"
                  >
                    {generatingVoice ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{isAr ? 'جاري توليد الصوت العربي…' : 'Generating Voiceover…'}</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>{isAr ? 'توليد التعليق الصوتي الآن' : 'Generate AI Voiceover'}</span>
                      </>
                    )}
                  </button>

                  {voiceError && (
                    <p className="text-xs text-rose-400 font-semibold">{voiceError}</p>
                  )}
                </div>
              )}

              {/* Active Loaded Audio Summary Card */}
              {audioItem && (
                <div className="p-4 rounded-2xl bg-gradient-to-l from-[#1E1910] to-[#13151D] border border-[#E2C275]/45 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-[#E2C275] truncate">
                        ✓ {audioItem.name}
                      </div>
                      <div className="text-[11px] text-[#B8BFCE] flex items-center gap-2 mt-0.5">
                        <span dir="ltr" className="font-mono font-bold text-white">
                          {formatSec(audioItem.duration)}
                        </span>
                        <span>•</span>
                        <span>
                          {photos.length > 0
                            ? isAr
                              ? `≈ ${(audioItem.duration / photos.length).toFixed(1)} ثانية لكل صورة`
                              : `≈ ${(audioItem.duration / photos.length).toFixed(1)}s per photo`
                            : ''}
                        </span>
                        {audioItem.beatTimes.length >= 2 && (
                          <>
                            <span>•</span>
                            <span className="text-[#4FD1C5]">
                              {isAr
                                ? `${audioItem.beatTimes.length} نبضة مكتشفة`
                                : `${audioItem.beatTimes.length} beats detected`}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAudioItem(null)}
                      className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-rose-500/20 text-[#98A0B3] hover:text-rose-300 flex items-center justify-center shrink-0"
                      aria-label={isAr ? 'إزالة الصوت' : 'Remove audio'}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Mini Waveform */}
                  <div className="flex items-center gap-[2px] h-8 px-1">
                    {audioItem.peaks.slice(0, 64).map((pk, idx) => (
                      <span
                        key={idx}
                        className="flex-1 rounded-full bg-[#E2C275]/80"
                        style={{ height: `${Math.max(12, Math.round(pk * 100))}%` }}
                      />
                    ))}
                  </div>

                  <audio
                    ref={previewAudioRef}
                    src={audioItem.blobUrl}
                    controls
                    className="w-full h-9"
                  />
                </div>
              )}

              {/* Auto-Caption via Gemini 2.5 Flash Controls */}
              <div className="p-3.5 rounded-2xl bg-[#13151D] border border-white/10 space-y-2.5">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <div className="space-y-0.5">
                    <div className="text-xs font-extrabold text-white">
                      {isAr
                        ? 'تفريغ الصوت تلقائياً إلى ترجمة عربية متزامنة'
                        : 'Auto-transcribe audio to synced captions'}
                    </div>
                    <div className="text-[11px] text-[#98A0B3]">
                      {isAr
                        ? 'يرسل المسار الصوتي تلقائياً إلى Gemini 2.5 Flash لمزامنة الكلام أو كلمات الأغنية'
                        : 'Uses Gemini 2.5 Flash to sync speech or song lyrics with every photo'}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={autoCaptions}
                    onChange={(e) => setAutoCaptions(e.target.checked)}
                    className="w-5 h-5 accent-[#E2C275] shrink-0"
                  />
                </label>

                {autoCaptions && (
                  <div className="flex items-center gap-1.5 flex-wrap pt-1">
                    {CAPTION_DIALECT_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setDialect(opt.id)}
                        className={`px-2.5 py-1 rounded-lg border text-[10.5px] font-bold transition-colors ${
                          dialect === opt.id
                            ? 'bg-[#E2C275]/18 border-[#E2C275] text-[#FDE68A]'
                            : 'bg-[#090A0F] border-white/10 text-[#98A0B3] hover:text-white'
                        }`}
                      >
                        {isAr ? opt.labelAr : opt.labelEn}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* STEP 3: 6 SMART TEMPLATES */
            <div className="space-y-4">
              {/* Project Title + Aspect Ratio */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-[#98A0B3]">
                    {isAr ? 'عنوان الفيديو (اختياري):' : 'Video Title (optional):'}
                  </label>
                  <input
                    type="text"
                    dir="auto"
                    value={projectTitle}
                    onChange={(e) => setProjectTitle(e.target.value)}
                    placeholder={isAr ? selectedTemplate.titleAr : selectedTemplate.titleEn}
                    className="w-full h-10 px-3 rounded-xl bg-[#090A0F] border border-white/12 focus:border-[#E2C275] text-xs text-white placeholder-[#6B7280] focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <span className="block text-[11px] font-bold text-[#98A0B3]">
                    {isAr ? 'مقاس الفيديو:' : 'Aspect Ratio:'}
                  </span>
                  <div className="grid grid-cols-3 gap-1.5 h-10">
                    {(
                      [
                        { id: '9:16', label: isAr ? 'ريلز 9:16' : '9:16' },
                        { id: '16:9', label: isAr ? 'يوتيوب 16:9' : '16:9' },
                        { id: '1:1', label: isAr ? 'مربع 1:1' : '1:1' },
                      ] as Array<{ id: AspectRatio; label: string }>
                    ).map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setAspectRatio(r.id)}
                        className={`rounded-xl border text-[11px] font-bold transition-colors ${
                          aspectRatio === r.id
                            ? 'bg-[#E2C275] border-[#E2C275] text-[#090A0F]'
                            : 'bg-[#090A0F] border-white/12 text-[#B8BFCE] hover:text-white'
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* 6 Templates Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {PHOTO_TO_VIDEO_TEMPLATES.map((tpl) => {
                  const active = templateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setTemplateId(tpl.id)}
                      className={`rounded-2xl p-3.5 border text-start transition-all flex flex-col gap-2.5 bg-gradient-to-br ${tpl.previewGradient} ${
                        active
                          ? 'border-[#E2C275] ring-2 ring-[#E2C275]/35 shadow-lg shadow-[#E2C275]/10'
                          : 'border-white/10 hover:border-[#E2C275]/45'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xl shrink-0">{tpl.emoji}</span>
                          <span className="text-sm font-extrabold text-white truncate">
                            {isAr ? tpl.titleAr : tpl.titleEn}
                          </span>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                            active
                              ? 'bg-[#E2C275] text-[#090A0F]'
                              : 'bg-white/10 text-[#E2C275]'
                          }`}
                        >
                          {isAr ? tpl.badgeAr : tpl.badgeEn}
                        </span>
                      </div>

                      <p className="text-[11.5px] text-[#C5CBD9] leading-relaxed">
                        {isAr ? tpl.descAr : tpl.descEn}
                      </p>

                      <div className="flex items-center gap-1.5 flex-wrap text-[10px] text-[#98A0B3]">
                        <span className="px-2 py-0.5 rounded bg-black/35 border border-white/8">
                          {tpl.syncMode === 'beat-sync'
                            ? isAr
                              ? '⚡ تزامن مع النبضات'
                              : '⚡ Beat-Sync'
                            : isAr
                              ? '⏱ توزيع متوازن'
                              : '⏱ Even Split'}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-black/35 border border-white/8">
                          {isAr ? '🎥 حركة Ken Burns' : '🎥 Ken Burns'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {buildError && (
                <p className="text-xs text-rose-400 font-semibold">{buildError}</p>
              )}
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        {!building && (
          <div className="shrink-0 px-4 sm:px-6 py-3.5 border-t border-white/[0.08] bg-[#0B0C12] flex items-center justify-between gap-3">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                className="h-11 px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-sm font-bold text-[#E6EDF3] inline-flex items-center gap-1.5 transition-colors"
              >
                {isAr ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                <span>{isAr ? 'رجوع' : 'Back'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="h-11 px-4 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-sm font-bold text-[#98A0B3] transition-colors"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
            )}

            {step < 3 ? (
              <button
                type="button"
                disabled={!canGoNext}
                onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
                className="h-11 px-6 rounded-xl bg-[#E2C275] hover:bg-[#ECD08B] text-[#090A0F] text-sm font-extrabold inline-flex items-center gap-1.5 disabled:opacity-45 shadow-lg shadow-[#E2C275]/20 transition-colors"
              >
                <span>
                  {step === 1
                    ? isAr
                      ? 'التالي: اختيار الصوت'
                      : 'Next: Choose Audio'
                    : isAr
                      ? 'التالي: اختيار القالب'
                      : 'Next: Choose Template'}
                </span>
                {isAr ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleBuild}
                className="h-11 px-6 rounded-xl bg-[#E2C275] hover:bg-[#ECD08B] text-[#090A0F] text-sm font-extrabold inline-flex items-center gap-2 shadow-lg shadow-[#E2C275]/25 transition-colors"
              >
                <Sparkles className="w-4 h-4" />
                <span>{isAr ? 'إنشاء الفيديو الذكي الآن' : 'Create Smart Video'}</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

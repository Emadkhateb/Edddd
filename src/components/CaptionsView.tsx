import React, { useRef, useState } from 'react';
import {
  Check,
  Download,
  Loader2,
  Play,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Subtitles,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CAPTION_ACCENT_SWATCHES,
  CAPTION_SFX_OPTIONS,
  CAPTION_STYLES,
  DEFAULT_CAPTION_SFX,
  PRO_CAPTION_TEMPLATE_IDS,
  UI_COPY,
  formatShortTime,
} from '../data/presets';
import { TEXT_ANIMATIONS } from '../data/textTemplates';
import {
  CaptionItem,
  CaptionSfxSettings,
  CaptionSfxType,
  CaptionStyleId,
  Locale,
  TextAnimationId,
} from '../types/editor';
import { previewCaptionSfx } from '../utils/captionSfx';
import {
  CAPTION_DIALECT_OPTIONS,
  CaptionDialectMode,
} from '../utils/audioAnalysis';
import { CaptionQuickEditSheet } from './CaptionQuickEditSheet';
import { CaptionTemplatePreview } from './CaptionTemplatePreview';

interface CaptionsViewProps {
  captions: CaptionItem[];
  currentTime: number;
  duration?: number;
  selectedCaptionId: string | null;
  locale: Locale;
  captionSfx?: CaptionSfxSettings;
  onSelectCaption: (id: string) => void;
  onPausePlayback?: () => void;
  onAddCaption: () => void;
  onUpdateCaption: (id: string, patch: Partial<CaptionItem>) => void;
  onUpdateAllCaptions?: (patch: Partial<CaptionItem>) => void;
  onApplyTemplateAll?: (style: CaptionStyleId, highlightColor?: string, color?: string) => void;
  onUpdateCaptionSfx?: (
    patch: Partial<CaptionSfxSettings>,
    applyAllLines?: boolean
  ) => void;
  onShiftAllCaptions?: (updates: { id: string; start: number; end: number }[]) => void;
  onMergeCaptionsIntoThreeWords?: () => void;
  onExtendCaptionsForSinging?: () => void;
  onDeleteCaption: (id: string) => void;
  onJumpTo: (time: number) => void;
  onImportSRT: (text: string) => void;
  onExportSRT: () => void;
  onExportVTT: () => void;
  onAutoTranscribeVideo?: (
    onStatus: (msg: string) => void,
    dialect: CaptionDialectMode,
    contextHint?: string
  ) => Promise<{ count: number; error: string | null }>;
  onProofreadCaptions?: (
    dialect: CaptionDialectMode
  ) => Promise<{ changedCount: number; error: string | null }>;
  wordPopAutoZoom?: boolean;
  onToggleWordPopAutoZoom?: (enabled: boolean) => void;
  onOpenEditorialNews?: () => void;
}

export function CaptionsView({
  captions,
  currentTime,
  duration = 0,
  selectedCaptionId,
  locale,
  captionSfx,
  onSelectCaption,
  onPausePlayback,
  onAddCaption,
  onUpdateCaption,
  onUpdateAllCaptions,
  onApplyTemplateAll,
  onUpdateCaptionSfx,
  onShiftAllCaptions,
  onMergeCaptionsIntoThreeWords,
  onExtendCaptionsForSinging,
  onDeleteCaption,
  onJumpTo,
  onImportSRT,
  onExportSRT,
  onExportVTT,
  onAutoTranscribeVideo,
  onProofreadCaptions,
  wordPopAutoZoom = false,
  onToggleWordPopAutoZoom,
  onOpenEditorialNews,
}: CaptionsViewProps) {
  const copy = UI_COPY[locale];
  const isAr = locale === 'ar';
  const fileRef = useRef<HTMLInputElement>(null);
  const [dialect, setDialect] = useState<CaptionDialectMode>('auto');
  const [contextHint, setContextHint] = useState('');
  const [transcribing, setTranscribing] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [transcribeErr, setTranscribeErr] = useState<string | null>(null);
  const [proofreading, setProofreading] = useState(false);
  const [proofreadNotice, setProofreadNotice] = useState<{
    kind: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [offsetSec, setOffsetSec] = useState(0);
  const [posScope, setPosScope] = useState<'single' | 'all'>('all');
  const [quickEditCaptionId, setQuickEditCaptionId] = useState<string | null>(null);
  const baseTimingsRef = useRef<Map<string, { start: number; end: number }>>(new Map());
  const sorted = [...captions].sort((a, b) => a.start - b.start);

  const sfx: CaptionSfxSettings = {
    ...DEFAULT_CAPTION_SFX,
    ...(captionSfx || {}),
  };

  const primaryCaption =
    captions.find((c) => c.id === selectedCaptionId) || sorted[0] || null;
  const activeTemplateId: CaptionStyleId = primaryCaption?.style || 'bold-pop';
  const activeTemplateMeta =
    CAPTION_STYLES.find((st) => st.id === activeTemplateId) || CAPTION_STYLES[0];
  const activeHighlight =
    primaryCaption?.highlightColor || activeTemplateMeta.defaultHighlight;

  const heroTemplates = PRO_CAPTION_TEMPLATE_IDS.map((id) =>
    CAPTION_STYLES.find((st) => st.id === id)
  ).filter((st): st is NonNullable<typeof st> => Boolean(st));
  const extraTemplates = CAPTION_STYLES.filter((st) =>
    (['lower-third', 'minimal'] as CaptionStyleId[]).includes(st.id)
  );

  const swatchList = CAPTION_ACCENT_SWATCHES[activeTemplateId] || null;

  const applyTemplateToAll = (
    styleId: CaptionStyleId,
    highlightOverride?: string
  ) => {
    const meta = CAPTION_STYLES.find((s) => s.id === styleId) || CAPTION_STYLES[0];
    const nextHighlight = highlightOverride || meta.defaultHighlight;
    if (onApplyTemplateAll) {
      onApplyTemplateAll(styleId, nextHighlight, meta.defaultColor);
    } else {
      const isEd = styleId === 'editorial-news';
      captions.forEach((c) =>
        onUpdateCaption(c.id, {
          style: styleId,
          templateId: undefined,
          textTemplateId: undefined,
          highlightColor: nextHighlight,
          color: meta.defaultColor,
          ...(isEd ? { positionY: 23, fontFamily: 'Cairo', animationId: 'news-ticker' } : {}),
        })
      );
    }
  };

  const applyCaptionOffset = (nextOffset: number) => {
    const clamped = Math.max(-2, Math.min(2, Number(nextOffset.toFixed(2))));
    if (!onShiftAllCaptions || captions.length === 0) {
      setOffsetSec(clamped);
      return;
    }
    // Capture base timings once when starting to shift (or if caption IDs changed)
    const idsMatch =
      baseTimingsRef.current.size === captions.length &&
      captions.every((c) => baseTimingsRef.current.has(c.id));
    if (offsetSec === 0 || !idsMatch) {
      const snap = new Map<string, { start: number; end: number }>();
      captions.forEach((c) => snap.set(c.id, { start: c.start, end: c.end }));
      baseTimingsRef.current = snap;
    }
    setOffsetSec(clamped);
    const updates = captions.map((c) => {
      const base = baseTimingsRef.current.get(c.id) || { start: c.start, end: c.end };
      const start = Math.max(0, Number((base.start + clamped).toFixed(3)));
      const end = Math.max(start + 0.15, Number((base.end + clamped).toFixed(3)));
      return { id: c.id, start, end };
    });
    onShiftAllCaptions(updates);
    if (clamped === 0) {
      baseTimingsRef.current.clear();
    }
  };

  const handleAutoTranscribe = async () => {
    if (!onAutoTranscribeVideo || transcribing) return;
    setTranscribing(true);
    setTranscribeErr(null);
    setProofreadNotice(null);
    setStatusMsg(
      locale === 'ar'
        ? 'جاري استخراج الصوت وإرساله إلى Gemini 2.5 Flash…'
        : 'Extracting audio for Gemini 2.5 Flash…'
    );
    try {
      const res = await onAutoTranscribeVideo(
        (m) => setStatusMsg(m),
        dialect,
        contextHint.trim() || undefined
      );
      if (res.error) {
        setTranscribeErr(res.error);
      } else {
        setStatusMsg('');
      }
    } finally {
      setTranscribing(false);
    }
  };

  const handleProofread = async () => {
    if (!onProofreadCaptions || proofreading || sorted.length === 0) return;
    setProofreading(true);
    setProofreadNotice(null);
    try {
      const res = await onProofreadCaptions(dialect);
      if (res.error) {
        setProofreadNotice({ kind: 'err', text: res.error });
      } else if (res.changedCount > 0) {
        setProofreadNotice({
          kind: 'ok',
          text: isAr
            ? `تم تصحيح ${res.changedCount} جملة بنجاح مع الحفاظ الكامل على التوقيت.`
            : `Corrected ${res.changedCount} caption lines while preserving all timestamps.`,
        });
      } else {
        setProofreadNotice({
          kind: 'ok',
          text: isAr
            ? 'جميع النصوص سليمة إملائياً بالفعل ولم تحتج إلى تعديل.'
            : 'All caption lines already look accurate.',
        });
      }
    } finally {
      setProofreading(false);
    }
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    onImportSRT(text);
    e.target.value = '';
  };

  return (
    <div className="flex-1 overflow-y-auto studio-scroll bg-[#090A0F]">
      <div className="max-w-5xl mx-auto p-6 lg:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[rgba(148,163,184,0.14)]">
          <div className="space-y-1">
            <h1 className="text-xl font-semibold text-[#E6EDF3]">
              {locale === 'ar' ? 'استوديو الترجمات والنصوص العربية' : 'Arabic RTL & Subtitle Studio'}
            </h1>
            <p className="text-sm text-[#8B949E]">
              {locale === 'ar'
                ? 'فرّغ كلام الفيديو تلقائياً أو حرّر النصوص بتزامن لحظي، وصدّر أو استورد ملفات SRT و VTT.'
                : 'Auto-transcribe spoken video words or edit synced RTL captions and SRT / VTT files.'}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {onAutoTranscribeVideo && (
              <button
                type="button"
                disabled={transcribing}
                onClick={handleAutoTranscribe}
                className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded bg-[#87B95D] text-[#090A0F] hover:bg-[#97C96D] disabled:opacity-60 whitespace-nowrap"
              >
                {transcribing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Subtitles className="w-3.5 h-3.5" />
                )}
                <span>
                  {transcribing
                    ? locale === 'ar'
                      ? 'جاري التفريغ…'
                      : 'Transcribing…'
                    : locale === 'ar'
                      ? 'تفريغ كلام الفيديو'
                      : 'Auto-Transcribe'}
                </span>
              </button>
            )}
            <input ref={fileRef} type="file" accept=".srt,.vtt,.txt" className="hidden" onChange={handleFile} />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded bg-[#1A212C] hover:bg-[#212936] text-[#E6EDF3] border border-[rgba(148,163,184,0.18)] whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{copy.importSrt}</span>
            </button>
            <button
              type="button"
              onClick={onExportSRT}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded bg-[#1A212C] hover:bg-[#212936] text-[#E6EDF3] border border-[rgba(148,163,184,0.18)] whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-[#E2C275]" />
              <span>{copy.exportSrt}</span>
            </button>
            <button
              type="button"
              onClick={onExportVTT}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded bg-[#1A212C] hover:bg-[#212936] text-[#E6EDF3] border border-[rgba(148,163,184,0.18)] whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-[#E2C275]" />
              <span>{copy.exportVtt}</span>
            </button>
            <button
              type="button"
              onClick={onAddCaption}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded bg-[#E2C275] text-[#090A0F] hover:bg-[#ECD08B] whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{copy.addCaption}</span>
            </button>
          </div>
        </div>

        {/* Audio Type / Dialect Selector for Gemini 2.5 Flash Auto-Transcription */}
        {onAutoTranscribeVideo && (
          <div className="p-3.5 sm:p-4 rounded-xl bg-[#13151D] border border-[#E2C275]/25 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Subtitles className="w-4 h-4 text-[#E2C275]" />
                <span className="text-xs font-bold text-[#E6EDF3]">
                  {isAr ? 'نوع الصوت / اللهجة' : 'Audio Type / Dialect'}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#E2C275]/15 border border-[#E2C275]/35 text-[#E2C275] font-semibold">
                  Gemini 2.5 Flash
                </span>
              </div>
              <span className="text-[11px] text-[#8B949E]">
                {isAr
                  ? 'اختر اللهجة أو نوع الصوت قبل التفريغ للحصول على أعلى دقة ممكنة'
                  : 'Select the dialect or audio type before transcribing'}
              </span>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-0.5 no-scrollbar">
              {CAPTION_DIALECT_OPTIONS.map((opt) => {
                const active = dialect === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDialect(opt.id)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-[#E2C275] border-[#E2C275] text-[#090A0F]'
                        : 'bg-[#15171F] border-[rgba(148,163,184,0.16)] text-[#C5CDD9] hover:border-[#E2C275]/50 hover:text-white'
                    }`}
                  >
                    {isAr ? opt.labelAr : opt.labelEn}
                  </button>
                );
              })}
            </div>

            {dialect === 'lyrics' && (
              <div className="px-3 py-2 rounded-lg bg-[#E2C275]/10 border border-[#E2C275]/35 text-[11px] text-[#FDE68A] leading-relaxed">
                {isAr
                  ? '🎵 وضع الأغاني الذكي (Lyrics Mode Sync): يكشف Gemini 2.5 Flash فترات الموسيقى الصامتة (Instrumental Pauses) ويتجاهلها تلقائياً، ويربط بداية ونهاية كل شريحة بلحظة غناء المطرب مع إطالة المدة لتغطي مدّ الصوت.'
                  : '🎵 Smart Lyrics Mode Sync: Gemini 2.5 Flash automatically skips instrumental-only pauses and extends caption timing through sustained sung vocals.'}
              </div>
            )}

            <div className="pt-1 space-y-1">
              <label
                htmlFor="caption-context-hint"
                className="block text-[11px] font-semibold text-[#C5CDD9]"
              >
                {isAr
                  ? 'موضوع الفيديو أو كلمات مفتاحية (لزيادة الدقة)'
                  : 'Video topic or keywords (optional, improves accuracy)'}
              </label>
              <input
                id="caption-context-hint"
                type="text"
                value={contextHint}
                onChange={(e) => setContextHint(e.target.value)}
                maxLength={240}
                placeholder={
                  isAr
                    ? 'مثال: أغنية رومانسية، شرح تقني، اسم شخص: كمال'
                    : 'e.g., romantic song, tech tutorial, name: Kamal'
                }
                className="w-full h-9 px-3 rounded-lg bg-[#090A0F] border border-[rgba(148,163,184,0.2)] focus:border-[#E2C275]/75 focus:outline-none text-xs text-[#F4F5F7] placeholder-[#6B7280]"
              />
            </div>
          </div>
        )}

        {transcribing && statusMsg && (
          <div className="p-3 rounded-md bg-[#E2C275]/12 border border-[#E2C275]/40 text-xs text-[#F5D08A] flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}

        {transcribeErr && !transcribing && (
          <div className="p-3 rounded-md bg-rose-500/12 border border-rose-500/40 text-xs text-rose-200">
            {transcribeErr}
          </div>
        )}

        {/* EditFast Caption Templates Library */}
        <div className="p-4 sm:p-5 rounded-xl bg-[#13151D] border border-[rgba(148,163,184,0.14)] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#E2C275]" />
              <h2 className="text-sm font-bold text-[#E6EDF3]">
                {isAr ? 'مكتبة قوالب الترجمة الجاهزة' : 'Caption Templates Library'}
              </h2>
            </div>
            <span className="text-[11px] text-[#8B949E]">
              {isAr ? 'اضغط على أي قالب لتطبيقه فوراً على جميع الجمل' : 'Tap any template to apply instantly to all lines'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {heroTemplates.map((tpl) => {
              const isSelected = activeTemplateId === tpl.id;
              const previewAccent = isSelected ? activeHighlight : tpl.defaultHighlight;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => applyTemplateToAll(tpl.id)}
                  className={`group text-start rounded-xl border p-2.5 transition-all flex flex-col gap-2 ${
                    isSelected
                      ? 'bg-[#1A212C] border-[#E2C275] shadow-[0_0_0_1px_rgba(226,194,117,0.35)]'
                      : 'bg-[#0D1017] border-[rgba(148,163,184,0.14)] hover:border-[rgba(226,194,117,0.45)]'
                  }`}
                >
                  {/* Visual mini preview */}
                  <div className="h-14 w-full rounded-lg bg-[#090A0F] border border-white/5 flex items-center justify-center overflow-hidden px-2 relative">
                    <CaptionTemplatePreview
                      styleId={tpl.id}
                      accent={previewAccent}
                      isAr={isAr}
                    />
                    {isSelected && (
                      <span className="absolute top-1.5 end-1.5 w-4 h-4 rounded-full bg-[#E2C275] text-[#090A0F] flex items-center justify-center">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}
                  </div>

                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-[#E6EDF3] truncate">
                      {isAr ? tpl.labelAr : tpl.labelEn}
                    </div>
                    <div className="text-[11px] text-[#8B949E] leading-snug line-clamp-2">
                      {isAr ? tpl.descAr : tpl.descEn}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-white/5">
            {/* Accent Color Swatches for active template */}
            <div className="flex flex-wrap items-center gap-2">
              {swatchList && (
                <>
                  <span className="text-[11px] font-semibold text-[#8B949E]">
                    {isAr ? 'لون التمييز:' : 'Highlight:'}
                  </span>
                  {swatchList.map((sw) => {
                    const selected = activeHighlight.toLowerCase() === sw.color.toLowerCase();
                    return (
                      <button
                        key={sw.color}
                        type="button"
                        onClick={() => applyTemplateToAll(activeTemplateId, sw.color)}
                        title={sw.labelAr}
                        className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md border text-[11px] transition-colors ${
                          selected
                            ? 'bg-[#1A212C] border-[#E2C275] text-[#E6EDF3]'
                            : 'bg-[#090A0F] border-white/10 text-[#98A0B3] hover:border-white/25'
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-full border border-black/30 shrink-0"
                          style={{ backgroundColor: sw.color }}
                        />
                        <span>{sw.labelAr}</span>
                      </button>
                    );
                  })}
                </>
              )}
            </div>

            {/* Secondary classic templates */}
            <div className="flex items-center gap-1.5">
              {extraTemplates.map((tpl) => {
                const isSelected = activeTemplateId === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => applyTemplateToAll(tpl.id)}
                    className={`px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors ${
                      isSelected
                        ? 'bg-[#E2C275]/15 border-[#E2C275] text-[#E2C275]'
                        : 'bg-[#090A0F] border-white/10 text-[#8B949E] hover:text-[#E6EDF3]'
                    }`}
                  >
                    {isAr ? tpl.labelAr : tpl.labelEn}
                  </button>
                );
              })}
            </div>
          </div>

          {onToggleWordPopAutoZoom && (
            <button
              type="button"
              onClick={() => onToggleWordPopAutoZoom(!wordPopAutoZoom)}
              className={`w-full px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-3 text-start transition-colors ${
                wordPopAutoZoom
                  ? 'bg-[#E2C275]/14 border-[#E2C275] shadow-[0_0_0_1px_rgba(226,194,117,0.22)]'
                  : 'bg-[#0D1017] border-white/10 hover:border-[#E2C275]/45'
              }`}
            >
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-[#F1F5F9]">
                  {isAr ? 'زووم تلقائي متقطع (1.0 ← 1.12)' : 'Pulsed Auto-Zoom (1.0 → 1.12)'}
                </div>
                <div className="text-[11px] text-[#98A0B3]">
                  {isAr
                    ? 'يطبق تكبيراً سريعاً على اللقطات بالتزامن مع ظهور الكلمات البارزة في المعاينة والتصدير.'
                    : 'Applies snappy rhythmic zoom on video shots synced to highlighted words.'}
                </div>
              </div>
              <span
                className={`shrink-0 h-7 px-3 rounded-lg text-[11px] font-extrabold inline-flex items-center ${
                  wordPopAutoZoom ? 'bg-[#E2C275] text-[#090A0F]' : 'bg-white/10 text-[#B8BFCE]'
                }`}
              >
                {wordPopAutoZoom ? (isAr ? 'مفعّل' : 'ON') : isAr ? 'تفعيل' : 'Enable'}
              </span>
            </button>
          )}

          {onOpenEditorialNews && (
            <button
              type="button"
              onClick={onOpenEditorialNews}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#EF4444]/45 bg-[#EF4444]/10 hover:bg-[#EF4444]/18 flex items-center justify-between gap-3 text-start transition-colors"
            >
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-[#F1F5F9]">
                  {isAr
                    ? '🎙️ أدوات قالب ريلز إخباري ووثائقي (Editorial News Style)'
                    : '🎙️ Editorial News Style Tools'}
                </div>
                <div className="text-[11px] text-[#98A0B3]">
                  {isAr
                    ? 'إدراج بطاقة صورة منبثقة، شريط تعريف المتحدث، زووم بطيء، وموسيقى وثائقية 12%.'
                    : 'Add floating PiP card, speaker lower-third badge, slow zoom & 12% ducked music.'}
                </div>
              </div>
              <span className="shrink-0 h-7 px-3 rounded-lg text-[11px] font-extrabold bg-[#EF4444] text-white inline-flex items-center">
                {isAr ? 'فتح الأدوات' : 'Open'}
              </span>
            </button>
          )}
        </div>

        {/* Font Size Control Card */}
        {sorted.length > 0 && (() => {
          const [sizeScope, setSizeScope] = useState<'single' | 'all'>('all');
          const rawScale = primaryCaption?.fontScale !== undefined ? primaryCaption.fontScale : 1.0;
          const activeSizePx = Math.round(rawScale * 46); // default 46px
          const applySize = (nextPx: number) => {
            const clampedPx = Math.max(20, Math.min(64, Math.round(nextPx)));
            const nextScale = Number((clampedPx / 46).toFixed(2));
            if (sizeScope === 'single' && primaryCaption) {
              onUpdateCaption(primaryCaption.id, { fontScale: nextScale });
            } else if (onUpdateAllCaptions) {
              onUpdateAllCaptions({ fontScale: nextScale });
            } else {
              captions.forEach((c) => onUpdateCaption(c.id, { fontScale: nextScale }));
            }
          };
          return (
            <div className="p-4 sm:p-5 rounded-xl bg-[#13151D] border border-[#E2C275]/25 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[#E6EDF3]">
                    {isAr ? 'حجم الخط (Font Size)' : 'Font Size'}
                  </h2>
                  <p className="text-[11px] text-[#8B949E]">
                    {isAr
                      ? 'تكبير أو تصغير حجم نصوص الترجمة والخطوط (من 20px إلى 64px).'
                      : 'Scale up or down caption text typography (20px to 64px).'}
                  </p>
                </div>
                <div className="inline-flex rounded-lg bg-[#090A0F] border border-white/10 p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setSizeScope('single')}
                    className={`px-3 py-1 rounded-md font-bold transition-colors ${
                      sizeScope === 'single'
                        ? 'bg-white/15 text-white'
                        : 'text-[#8B949E] hover:text-white'
                    }`}
                  >
                    {isAr ? 'هذه الجملة' : 'This line'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSizeScope('all')}
                    className={`px-3 py-1 rounded-md font-bold transition-colors ${
                      sizeScope === 'all'
                        ? 'bg-[#E2C275]/25 text-[#E2C275]'
                        : 'text-[#8B949E] hover:text-white'
                    }`}
                  >
                    {isAr ? 'تطبيق على الكل' : 'Apply to All'}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-3 text-xs">
                <span className="text-[#8B949E] font-medium whitespace-nowrap">
                  {isAr ? 'حجم الخط:' : 'Size:'}
                </span>
                <input
                  type="range"
                  min={20}
                  max={64}
                  step={1}
                  value={activeSizePx}
                  onChange={(e) => applySize(Number(e.target.value))}
                  className="studio-range flex-1"
                />
                <span dir="ltr" className="font-mono tabular-nums text-[#E2C275] font-bold w-12 text-end">
                  {activeSizePx}px
                </span>
              </div>
            </div>
          );
        })()}

        {/* Full Caption Vertical Position Control Card */}
        {sorted.length > 0 && (() => {
          const activePosY = Math.max(10, Math.min(90, Math.round(primaryCaption?.positionY ?? 78)));
          const applyPosY = (nextY: number) => {
            const clamped = Math.max(10, Math.min(90, Math.round(nextY)));
            if (posScope === 'single' && primaryCaption) {
              onUpdateCaption(primaryCaption.id, { positionY: clamped });
            } else if (onUpdateAllCaptions) {
              onUpdateAllCaptions({ positionY: clamped });
            } else {
              captions.forEach((c) => onUpdateCaption(c.id, { positionY: clamped }));
            }
          };
          return (
            <div className="p-4 sm:p-5 rounded-xl bg-[#13151D] border border-[#E2C275]/25 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[#E6EDF3]">
                    {isAr ? 'مكان الترجمة على الشاشة (Y Position)' : 'Caption Vertical Position (Y)'}
                  </h2>
                  <p className="text-[11px] text-[#8B949E]">
                    {isAr
                      ? 'انقل الترجمة لتجنب تغطية الفيديو، أو اسحبها مباشرة بإصبعك داخل شاشة المعاينة.'
                      : 'Move captions to avoid overlapping video, or drag directly on the preview canvas.'}
                  </p>
                </div>
                <div className="inline-flex rounded-lg bg-[#090A0F] border border-white/10 p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setPosScope('single')}
                    className={`px-3 py-1 rounded-md font-bold transition-colors ${
                      posScope === 'single'
                        ? 'bg-white/15 text-white'
                        : 'text-[#8B949E] hover:text-white'
                    }`}
                  >
                    {isAr ? 'هذه الجملة' : 'This line'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPosScope('all')}
                    className={`px-3 py-1 rounded-md font-bold transition-colors ${
                      posScope === 'all'
                        ? 'bg-[#E2C275]/25 text-[#E2C275]'
                        : 'text-[#8B949E] hover:text-white'
                    }`}
                  >
                    {isAr ? 'تطبيق على الكل' : 'Apply to All'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'top', labelAr: '⬆️ أعلى الفيديو', labelEn: '⬆️ Top', y: 18 },
                  { id: 'mid', labelAr: '⏺️ منتصف الفيديو', labelEn: '⏺️ Middle', y: 50 },
                  { id: 'bottom', labelAr: '⬇️ أسفل الفيديو', labelEn: '⬇️ Bottom', y: 78 },
                ].map((pos) => {
                  const isNear = Math.abs(activePosY - pos.y) <= 8;
                  return (
                    <button
                      key={pos.id}
                      type="button"
                      onClick={() => applyPosY(pos.y)}
                      className={`h-9 px-3 rounded-xl border text-xs font-bold whitespace-nowrap transition-colors ${
                        isNear
                          ? 'bg-[#E2C275] border-[#E2C275] text-[#090A0F]'
                          : 'bg-[#090A0F] border-white/10 text-[#C5CDD9] hover:border-[#E2C275]/45'
                      }`}
                    >
                      {isAr ? pos.labelAr : pos.labelEn}
                    </button>
                  );
                })}
              </div>

              <label className="flex items-center gap-3 text-xs">
                <span className="text-[#8B949E] font-medium whitespace-nowrap">
                  {isAr ? 'الارتفاع العمودي الدقيق (Y):' : 'Fine Vertical Y:'}
                </span>
                <input
                  type="range"
                  min={10}
                  max={90}
                  step={1}
                  value={activePosY}
                  onChange={(e) => applyPosY(Number(e.target.value))}
                  className="studio-range flex-1"
                />
                <span dir="ltr" className="font-mono tabular-nums text-[#E2C275] font-bold w-11 text-end">
                  {activePosY}%
                </span>
              </label>
            </div>
          );
        })()}

        {/* Caption Motion SFX Card */}
        <div className="p-4 sm:p-5 rounded-xl bg-[#13151D] border border-[rgba(148,163,184,0.14)] space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {sfx.enabled && sfx.type !== 'none' ? (
                <Volume2 className="w-4 h-4 text-[#E2C275]" />
              ) : (
                <VolumeX className="w-4 h-4 text-[#8B949E]" />
              )}
              <div>
                <h2 className="text-sm font-bold text-[#E6EDF3]">
                  {isAr ? 'صوت حركي مع ظهور الكتابة' : 'Caption Motion SFX'}
                </h2>
                <p className="text-[11px] text-[#8B949E]">
                  {isAr
                    ? 'مؤثرات صوتية مدمجة تُشغَّل تلقائياً في المعاينة وتُدمج في الفيديو المصدَّر.'
                    : 'Built-in synthesized SFX synced in both Preview and final Export.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                const nextEnabled = !sfx.enabled;
                onUpdateCaptionSfx?.({
                  enabled: nextEnabled,
                  type: sfx.type === 'none' ? 'soft-pop' : sfx.type,
                });
                if (nextEnabled) {
                  previewCaptionSfx(sfx.type === 'none' ? 'soft-pop' : sfx.type, sfx.volume);
                }
              }}
              className={`h-8 px-3.5 rounded-lg border text-xs font-bold transition-colors ${
                sfx.enabled
                  ? 'bg-[#E2C275] border-[#E2C275] text-[#090A0F]'
                  : 'bg-[#090A0F] border-white/15 text-[#98A0B3] hover:text-white'
              }`}
            >
              {sfx.enabled ? (isAr ? 'مفعّل' : 'Enabled') : isAr ? 'معطّل' : 'Disabled'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {CAPTION_SFX_OPTIONS.map((opt) => {
              const selected = sfx.type === opt.id;
              return (
                <div
                  key={opt.id}
                  onClick={() => {
                    onUpdateCaptionSfx?.({ enabled: true, type: opt.id });
                    previewCaptionSfx(opt.id, sfx.volume);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onUpdateCaptionSfx?.({ enabled: true, type: opt.id });
                      previewCaptionSfx(opt.id, sfx.volume);
                    }
                  }}
                  className={`p-3 rounded-lg border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                    selected && sfx.enabled
                      ? 'bg-[#1A212C] border-[#E2C275]'
                      : 'bg-[#0D1017] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="text-xs font-bold text-[#E6EDF3] truncate">
                      {isAr ? opt.labelAr : opt.labelEn}
                    </div>
                    <div className="text-[11px] text-[#8B949E] truncate">{opt.descAr}</div>
                  </div>
                  <button
                    type="button"
                    aria-label={isAr ? `تجربة ${opt.labelAr}` : `Preview ${opt.labelEn}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      previewCaptionSfx(opt.id, sfx.volume);
                    }}
                    className="h-8 px-2.5 rounded-md bg-[#090A0F] border border-white/12 hover:bg-[#E2C275] hover:text-[#090A0F] text-[#E2C275] text-[10px] font-bold inline-flex items-center gap-1 shrink-0 transition-colors"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>{isAr ? 'تجربة' : 'Test'}</span>
                  </button>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-1 border-t border-white/5 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-[#8B949E] font-medium">
                {isAr ? 'توقيت الصوت:' : 'Trigger:'}
              </span>
              <div className="inline-flex rounded-lg bg-[#090A0F] border border-white/10 p-0.5">
                {(
                  [
                    { id: 'line', label: isAr ? 'عند كل جملة' : 'Per Line' },
                    { id: 'word', label: isAr ? 'مع كل كلمة' : 'Per Word' },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => onUpdateCaptionSfx?.({ trigger: mode.id })}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                      sfx.trigger === mode.id
                        ? 'bg-[#E2C275] text-[#090A0F]'
                        : 'text-[#8B949E] hover:text-white'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-3 flex-1 min-w-[200px] max-w-sm">
              <span className="text-[#8B949E] font-medium whitespace-nowrap">
                {isAr ? 'مستوى الصوت (SFX Volume):' : 'SFX Volume:'}
              </span>
              <input
                type="range"
                min={0}
                max={1.5}
                step={0.05}
                value={sfx.volume}
                onChange={(e) => onUpdateCaptionSfx?.({ volume: Number(e.target.value) })}
                className="studio-range flex-1"
              />
              <span dir="ltr" className="font-mono tabular-nums text-[#E2C275] font-bold w-11 text-end">
                {Math.round(sfx.volume * 100)}%
              </span>
            </label>
          </div>
        </div>

        {sorted.length > 0 && onShiftAllCaptions && (
          <div className="p-4 rounded-md bg-[#13151D] border border-[#E2C275]/35 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <label htmlFor="captions-global-offset" className="font-semibold text-[#E6EDF3]">
                {locale === 'ar'
                  ? 'إزاحة توقيت الترجمة (Caption Offset) لجميع الجمل'
                  : 'Global Caption Offset (all lines)'}
              </label>
              <span dir="ltr" className="font-mono tabular-nums font-bold text-[#E2C275]">
                {offsetSec > 0 ? `+${offsetSec.toFixed(2)}s` : `${offsetSec.toFixed(2)}s`}
              </span>
            </div>
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
              <button
                type="button"
                onClick={() => applyCaptionOffset(offsetSec - 0.2)}
                className="h-8 px-2.5 rounded bg-[#1A212C] hover:bg-[#252E3C] border border-[rgba(148,163,184,0.18)] text-[#E6EDF3] text-xs font-mono"
              >
                -0.2s
              </button>
              <button
                type="button"
                onClick={() => applyCaptionOffset(offsetSec - 0.05)}
                className="h-8 px-2 rounded bg-[#1A212C] hover:bg-[#252E3C] border border-[rgba(148,163,184,0.18)] text-[#C5CDD9] text-xs font-mono"
              >
                -0.05
              </button>
              <input
                id="captions-global-offset"
                type="range"
                min={-2}
                max={2}
                step={0.05}
                value={offsetSec}
                onChange={(e) => applyCaptionOffset(Number(e.target.value))}
                className="studio-range flex-1 min-w-[140px]"
              />
              <button
                type="button"
                onClick={() => applyCaptionOffset(offsetSec + 0.05)}
                className="h-8 px-2 rounded bg-[#1A212C] hover:bg-[#252E3C] border border-[rgba(148,163,184,0.18)] text-[#C5CDD9] text-xs font-mono"
              >
                +0.05
              </button>
              <button
                type="button"
                onClick={() => applyCaptionOffset(offsetSec + 0.2)}
                className="h-8 px-2.5 rounded bg-[#1A212C] hover:bg-[#252E3C] border border-[rgba(148,163,184,0.18)] text-[#E6EDF3] text-xs font-mono"
              >
                +0.2s
              </button>
              <button
                type="button"
                disabled={offsetSec === 0}
                onClick={() => applyCaptionOffset(0)}
                className="h-8 px-3 rounded bg-[#090A0F] hover:bg-[#1A212C] border border-[rgba(148,163,184,0.18)] text-[#C5CDD9] text-xs disabled:opacity-40"
              >
                {locale === 'ar' ? 'تصفير' : 'Reset'}
              </button>
            </div>
            <p className="text-[11px] text-[#8B949E]">
              {locale === 'ar'
                ? 'حرّك المنزلق لليمين (+) لتأخير جميع الترجمات بعد الصوت، أو لليسار (-) لتقديمها قبل الصوت.'
                : 'Drag right (+) to delay all captions later, or left (-) to bring them earlier.'}
            </p>
          </div>
        )}

        {sorted.length === 0 ? (
          <div className="py-12 text-center space-y-3 border border-[rgba(148,163,184,0.14)] rounded-md bg-[#13151D]">
            <p className="text-sm text-[#8B949E]">{copy.noCaptionsYet}</p>
            <div className="flex items-center justify-center gap-2 flex-wrap">
              {onAutoTranscribeVideo && (
                <button
                  type="button"
                  disabled={transcribing}
                  onClick={handleAutoTranscribe}
                  className="px-4 py-2 text-xs font-semibold rounded bg-[#87B95D] text-[#090A0F] hover:bg-[#97C96D] disabled:opacity-60"
                >
                  {locale === 'ar' ? 'تفريغ كلام الفيديو تلقائياً' : 'Auto-Transcribe Video'}
                </button>
              )}
              <button
                type="button"
                onClick={onAddCaption}
                className="px-4 py-2 text-xs font-semibold rounded bg-[#E2C275] text-[#090A0F]"
              >
                {copy.addCaption}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2.5 px-1">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-[#E6EDF3]">
                  {isAr ? `قائمة الجمل (${sorted.length})` : `Caption Lines (${sorted.length})`}
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {sorted.length > 1 && onMergeCaptionsIntoThreeWords && (
                  <button
                    type="button"
                    onClick={onMergeCaptionsIntoThreeWords}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#E2C275]/18 hover:bg-[#E2C275] border border-[#E2C275]/55 text-[#FDE68A] hover:text-[#090A0F] text-xs font-extrabold transition-colors whitespace-nowrap"
                  >
                    <span>{isAr ? '🔗 دمج (3 كلمات)' : '🔗 Merge (3 words)'}</span>
                  </button>
                )}
                {sorted.length > 0 && onExtendCaptionsForSinging && (
                  <button
                    type="button"
                    onClick={onExtendCaptionsForSinging}
                    title={
                      isAr
                        ? '↔️ تمديد ومطابقة طول الصوت: سد الفراغات القصيرة وتمديد بقاء الشريحة لمطابقة مدّ الغناء'
                        : '↔️ Extend & Match Singing Duration'
                    }
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-400 border border-emerald-400/50 text-emerald-200 hover:text-[#090A0F] text-xs font-extrabold transition-colors whitespace-nowrap"
                  >
                    <span>{isAr ? '⏱️ تمديد للغناء' : '⏱️ Extend Singing'}</span>
                  </button>
                )}
                {onProofreadCaptions && (
                  <button
                    type="button"
                    disabled={proofreading}
                    onClick={handleProofread}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#E2C275]/15 hover:bg-[#E2C275] border border-[#E2C275]/55 text-[#E2C275] hover:text-[#090A0F] text-xs font-bold transition-colors disabled:opacity-60 whitespace-nowrap"
                  >
                    {proofreading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {proofreading
                        ? isAr
                          ? 'جاري التصحيح الإملائي…'
                          : 'Proofreading…'
                        : isAr
                          ? 'تصحيح النصوص تلقائياً بالذكاء الاصطناعي'
                          : 'AI Proofread All Lines'}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {proofreadNotice && (
              <div
                className={`p-3 rounded-lg border text-xs ${
                  proofreadNotice.kind === 'ok'
                    ? 'bg-[#E2C275]/12 border-[#E2C275]/40 text-[#F5D08A]'
                    : 'bg-rose-500/12 border-rose-500/40 text-rose-200'
                }`}
              >
                {proofreadNotice.text}
              </div>
            )}

            <div className="divide-y divide-[rgba(148,163,184,0.14)] border border-[rgba(148,163,184,0.14)] rounded-md bg-[#13151D]">
              {sorted.map((cap, idx) => {
                const active = cap.id === selectedCaptionId || (currentTime >= cap.start && currentTime <= cap.end);
              return (
                <div
                  key={cap.id}
                  onClick={() => {
                    onPausePlayback?.();
                    onSelectCaption(cap.id);
                  }}
                  className={`p-4 space-y-3 transition-colors ${active ? 'bg-[#1A212C]' : 'hover:bg-[#171D26]'}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 text-xs">
                      <span className="font-mono tabular-nums text-[#8B949E] w-6">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onJumpTo(cap.start + 0.05);
                        }}
                        className="flex items-center gap-1 px-2 py-1 rounded bg-[#090A0F] text-[#E2C275] hover:bg-[#212936] font-mono tabular-nums"
                        title={formatShortTime(cap.start)}
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>{formatShortTime(cap.start)}</span>
                      </button>
                      <span className="text-[#8B949E]">—</span>
                      <input
                        type="number"
                        step="0.05"
                        min={0}
                        value={cap.start}
                        onChange={(e) =>
                          onUpdateCaption(cap.id, {
                            start: Math.max(0, Number(e.target.value)),
                          })
                        }
                        className="w-20 bg-[#090A0F] text-[#E6EDF3] text-xs font-mono tabular-nums px-2 py-1 rounded border border-[rgba(148,163,184,0.16)]"
                      />
                      <span className="text-[#8B949E]">{locale === 'ar' ? 'إلى' : 'to'}</span>
                      <input
                        type="number"
                        step="0.05"
                        min={cap.start + 0.2}
                        value={cap.end}
                        onChange={(e) =>
                          onUpdateCaption(cap.id, {
                            end: Math.max(cap.start + 0.2, Number(e.target.value)),
                          })
                        }
                        className="w-20 bg-[#090A0F] text-[#E6EDF3] text-xs font-mono tabular-nums px-2 py-1 rounded border border-[rgba(148,163,184,0.16)]"
                      />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          const maxDur = Math.max(duration || 0, cap.end, currentTime + 1, 1);
                          const t = Number(Math.max(0, Math.min(maxDur - 0.25, currentTime)).toFixed(2));
                          const nextEnd =
                            t >= cap.end - 0.25
                              ? Number(Math.min(maxDur, Math.max(t + 0.4, cap.end)).toFixed(2))
                              : cap.end;
                          onSelectCaption(cap.id);
                          onUpdateCaption(cap.id, {
                            start: t,
                            ...(nextEnd !== cap.end ? { end: nextEnd } : {}),
                          });
                        }}
                        className="h-7 px-2 rounded bg-[#E2C275]/15 hover:bg-[#E2C275] border border-[#E2C275]/45 text-[#FDE68A] hover:text-[#090A0F] text-[10.5px] font-bold whitespace-nowrap transition-colors"
                      >
                        {isAr ? 'بداية الجملة هنا' : 'Set Start Here'}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          const maxDur = Math.max(duration || 0, cap.end, currentTime + 1, 1);
                          const t = Number(Math.max(0.25, Math.min(maxDur, currentTime)).toFixed(2));
                          const nextEnd = Number(Math.max(cap.start + 0.25, t).toFixed(2));
                          onSelectCaption(cap.id);
                          onUpdateCaption(cap.id, { end: nextEnd });
                        }}
                        className="h-7 px-2 rounded bg-[#E2C275]/15 hover:bg-[#E2C275] border border-[#E2C275]/45 text-[#FDE68A] hover:text-[#090A0F] text-[10.5px] font-bold whitespace-nowrap transition-colors"
                      >
                        {isAr ? 'نهاية الجملة هنا' : 'Set End Here'}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {cap.sfxId !== undefined && (
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            cap.sfxId === 'none'
                              ? 'bg-rose-500/15 border border-rose-400/35 text-rose-200'
                              : 'bg-[#4FD1C5]/15 border border-[#4FD1C5]/35 text-[#4FD1C5]'
                          }`}
                        >
                          {cap.sfxId === 'none'
                            ? isAr
                              ? 'بدون صوت'
                              : 'Muted'
                            : CAPTION_SFX_OPTIONS.find((o) => o.id === cap.sfxId)?.labelAr ||
                              cap.sfxId}
                        </span>
                      )}

                      <select
                        value={cap.templateId || cap.style}
                        onChange={(e) => {
                          const nextStyle = e.target.value as CaptionStyleId;
                          const meta = CAPTION_STYLES.find((s) => s.id === nextStyle);
                          onUpdateCaption(cap.id, {
                            style: nextStyle,
                            templateId: nextStyle,
                            highlightColor: meta?.defaultHighlight || cap.highlightColor,
                          });
                        }}
                        className="bg-[#090A0F] text-[#E6EDF3] text-xs px-2.5 py-1 rounded border border-[rgba(148,163,184,0.16)]"
                      >
                        {CAPTION_STYLES.map((st) => (
                          <option key={st.id} value={st.id}>
                            {locale === 'ar' ? st.labelAr : st.labelEn}
                          </option>
                        ))}
                      </select>

                      <select
                        value={
                          cap.animationId ||
                          CAPTION_STYLES.find((s) => s.id === (cap.templateId || cap.style))
                            ?.defaultAnimation ||
                          'none'
                        }
                        onChange={(e) =>
                          onUpdateCaption(cap.id, {
                            animationId: e.target.value as TextAnimationId,
                          })
                        }
                        title={isAr ? 'حركة دخول وخروج النص' : 'Kinetic Text Animation'}
                        aria-label={isAr ? 'حركة النص' : 'Text Animation'}
                        className="bg-[#090A0F] text-[#E2C275] text-xs px-2 py-1 rounded border border-[#E2C275]/30"
                      >
                        {TEXT_ANIMATIONS.map((anim) => (
                          <option key={anim.id} value={anim.id}>
                            {isAr ? anim.labelAr : anim.labelEn}
                          </option>
                        ))}
                      </select>

                      <input
                        type="color"
                        title={isAr ? 'لون النص' : 'Text Color'}
                        value={cap.color}
                        onChange={(e) => onUpdateCaption(cap.id, { color: e.target.value })}
                        className="w-8 h-7 rounded bg-[#090A0F] border border-[rgba(148,163,184,0.16)] p-0.5"
                      />

                      {(() => {
                        const effStyle = cap.templateId || cap.style;
                        return (
                          (effStyle === 'word-pop' ||
                            effStyle === 'bold-pop' ||
                            effStyle === 'neon-green' ||
                            effStyle === 'neon-glow' ||
                            effStyle === 'cyan-glow' ||
                            effStyle === 'luxury-gold' ||
                            effStyle === 'modern-pill') && (
                            <input
                              type="color"
                              title={isAr ? 'لون التمييز / التوهج' : 'Highlight / Glow Color'}
                              value={
                                cap.highlightColor ||
                                CAPTION_STYLES.find((s) => s.id === effStyle)?.defaultHighlight ||
                                '#FACC15'
                              }
                              onChange={(e) =>
                                onUpdateCaption(cap.id, { highlightColor: e.target.value })
                              }
                              className="w-8 h-7 rounded bg-[#090A0F] border border-[#E2C275]/45 p-0.5"
                            />
                          )
                        );
                      })()}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onPausePlayback?.();
                          onSelectCaption(cap.id);
                          onJumpTo(cap.start + 0.05);
                          setQuickEditCaptionId(cap.id);
                        }}
                        className="h-7 px-2.5 rounded bg-[#090A0F] hover:bg-[#E2C275] hover:text-[#090A0F] border border-[#E2C275]/45 text-[#E2C275] text-[11px] font-bold inline-flex items-center gap-1 transition-colors"
                      >
                        <SlidersHorizontal className="w-3 h-3" />
                        <span>{isAr ? 'تخصيص' : 'Customize'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteCaption(cap.id);
                        }}
                        className="p-1.5 rounded text-[#8B949E] hover:text-rose-400 hover:bg-rose-500/10"
                        aria-label={copy.delete}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <input
                    type="text"
                    dir="auto"
                    value={cap.text}
                    onFocus={() => onPausePlayback?.()}
                    onChange={(e) => onUpdateCaption(cap.id, { text: e.target.value })}
                    className="w-full bg-[#090A0F] text-sm text-[#E6EDF3] px-3 py-2 rounded border border-[rgba(148,163,184,0.16)] focus:border-[#E2C275]"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 text-xs">
                    <label className="flex items-center gap-3">
                      <span className="text-[#8B949E] whitespace-nowrap">
                        {locale === 'ar' ? 'الحجم' : 'Scale'}
                      </span>
                      <input
                        type="range"
                        min={0.7}
                        max={1.5}
                        step={0.05}
                        value={cap.fontScale}
                        onChange={(e) =>
                          onUpdateCaption(cap.id, { fontScale: Number(e.target.value) })
                        }
                        className="studio-range flex-1"
                      />
                      <span className="font-mono tabular-nums text-[#E6EDF3] w-10">
                        {cap.fontScale.toFixed(2)}x
                      </span>
                    </label>
                    <label className="flex items-center gap-3">
                      <span className="text-[#8B949E] whitespace-nowrap">
                        {locale === 'ar' ? 'الموضع الرأسي' : 'Vertical Pos'}
                      </span>
                      <input
                        type="range"
                        min={15}
                        max={92}
                        step={1}
                        value={cap.positionY}
                        onChange={(e) =>
                          onUpdateCaption(cap.id, { positionY: Number(e.target.value) })
                        }
                        className="studio-range flex-1"
                      />
                      <span className="font-mono tabular-nums text-[#E6EDF3] w-10">
                        {cap.positionY}%
                      </span>
                    </label>
                  </div>
                </div>
              );
            })}
            </div>
          </div>
        )}
      </div>

      {/* Per-Caption Quick Edit Card */}
      <CaptionQuickEditSheet
        caption={
          quickEditCaptionId
            ? captions.find((c) => c.id === quickEditCaptionId) || null
            : null
        }
        lineNumber={(() => {
          if (!quickEditCaptionId) return undefined;
          const idx = sorted.findIndex((c) => c.id === quickEditCaptionId);
          return idx >= 0 ? idx + 1 : undefined;
        })()}
        currentTime={currentTime}
        totalDuration={duration}
        globalSfx={captionSfx}
        locale={locale}
        onClose={() => setQuickEditCaptionId(null)}
        onSeek={onJumpTo}
        onApplySingle={onUpdateCaption}
        onApplyAll={(style, highlightColor, color, sfxType: CaptionSfxType | 'inherit', extra) => {
          if (onApplyTemplateAll) {
            onApplyTemplateAll(style, highlightColor, color);
            if (extra && onUpdateAllCaptions) {
              onUpdateAllCaptions(extra);
            }
          } else {
            captions.forEach((c) =>
              onUpdateCaption(c.id, {
                style,
                templateId: undefined,
                ...(highlightColor ? { highlightColor } : {}),
                ...(color ? { color } : {}),
                ...(extra || {}),
              })
            );
          }
          if (sfxType === 'none') {
            onUpdateCaptionSfx?.({ enabled: false, type: 'none' }, true);
          } else if (sfxType !== 'inherit') {
            onUpdateCaptionSfx?.({ enabled: true, type: sfxType }, true);
          }
        }}
        onDelete={onDeleteCaption}
      />
    </div>
  );
}

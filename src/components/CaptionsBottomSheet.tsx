import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  ExternalLink,
  Loader2,
  Play,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  CAPTION_ACCENT_SWATCHES,
  CAPTION_SFX_OPTIONS,
  CAPTION_STYLES,
  DEFAULT_CAPTION_SFX,
  PRO_CAPTION_TEMPLATE_IDS,
  formatShortTime,
} from '../data/presets';
import { TEXT_ANIMATIONS } from '../data/textTemplates';
import {
  CaptionItem,
  CaptionSfxSettings,
  CaptionStyleId,
  Locale,
  TextAnimationId,
} from '../types/editor';
import { previewCaptionSfx } from '../utils/captionSfx';
import { CaptionTemplatePreview } from './CaptionTemplatePreview';

interface CaptionsBottomSheetProps {
  open: boolean;
  captions: CaptionItem[];
  currentTime: number;
  selectedCaptionId: string | null;
  captionSfx?: CaptionSfxSettings;
  locale: Locale;
  onClose: () => void;
  onOpenFullStudio: () => void;
  onSeek: (time: number) => void;
  onSelectCaption: (id: string) => void;
  onAddCaption: () => void;
  onUpdateCaption: (id: string, patch: Partial<CaptionItem>) => void;
  onUpdateAllCaptions: (patch: Partial<CaptionItem>) => void;
  onApplyTemplateAll: (
    style: CaptionStyleId,
    highlightColor?: string,
    color?: string
  ) => void;
  onUpdateCaptionSfx: (
    patch: Partial<CaptionSfxSettings>,
    applyAllLines?: boolean
  ) => void;
  onOpenQuickEdit?: (id: string) => void;
  onProofreadCaptions?: () => Promise<{ changedCount: number; error: string | null }>;
  onMergeCaptionsIntoThreeWords?: () => void;
  onExtendCaptionsForSinging?: () => void;
  onDeleteCaption: (id: string) => void;
  wordPopAutoZoom?: boolean;
  onToggleWordPopAutoZoom?: (enabled: boolean) => void;
  onOpenEditorialNews?: () => void;
}

const EXTRA_TEMPLATES: {
  id: CaptionStyleId;
  titleAr: string;
  titleEn: string;
}[] = [
  { id: 'lower-third', titleAr: 'شريط تعريفي', titleEn: 'Lower Third' },
  { id: 'minimal', titleAr: 'نص بسيط', titleEn: 'Minimal' },
];

export function CaptionsBottomSheet({
  open,
  captions,
  currentTime,
  selectedCaptionId,
  captionSfx,
  locale,
  onClose,
  onOpenFullStudio,
  onSeek,
  onSelectCaption,
  onAddCaption,
  onUpdateCaption,
  onUpdateAllCaptions,
  onApplyTemplateAll,
  onUpdateCaptionSfx,
  onOpenQuickEdit,
  onProofreadCaptions,
  onMergeCaptionsIntoThreeWords,
  onExtendCaptionsForSinging,
  onDeleteCaption,
  wordPopAutoZoom = false,
  onToggleWordPopAutoZoom,
  onOpenEditorialNews,
}: CaptionsBottomSheetProps) {
  const isAr = locale === 'ar';
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const templatesRef = useRef<HTMLDivElement | null>(null);
  const controlsRef = useRef<HTMLDivElement | null>(null);
  const linesRef = useRef<HTMLDivElement | null>(null);
  const [proofreading, setProofreading] = useState(false);
  const [posScope, setPosScope] = useState<'single' | 'all'>('all');
  const [proofreadNotice, setProofreadNotice] = useState<{
    kind: 'ok' | 'err';
    text: string;
  } | null>(null);

  const sorted = useMemo(
    () => [...captions].sort((a, b) => a.start - b.start),
    [captions]
  );

  const handleProofread = async () => {
    if (!onProofreadCaptions || proofreading || sorted.length === 0) return;
    setProofreading(true);
    setProofreadNotice(null);
    try {
      const res = await onProofreadCaptions();
      if (res.error) {
        setProofreadNotice({ kind: 'err', text: res.error });
      } else if (res.changedCount > 0) {
        setProofreadNotice({
          kind: 'ok',
          text: isAr
            ? `تم تصحيح ${res.changedCount} جملة دون تغيير التوقيت.`
            : `Corrected ${res.changedCount} lines without changing timestamps.`,
        });
      } else {
        setProofreadNotice({
          kind: 'ok',
          text: isAr
            ? 'جميع النصوص سليمة إملائياً بالفعل.'
            : 'All lines already look accurate.',
        });
      }
    } finally {
      setProofreading(false);
    }
  };

  if (!open) return null;

  const sfx: CaptionSfxSettings = {
    ...DEFAULT_CAPTION_SFX,
    ...(captionSfx || {}),
  };

  const primary =
    captions.find((c) => c.id === selectedCaptionId) || sorted[0] || null;
  const activeStyle: CaptionStyleId = primary?.style || 'bold-pop';
  const activeStyleMeta =
    CAPTION_STYLES.find((s) => s.id === activeStyle) || CAPTION_STYLES[0];
  const activeHighlight =
    primary?.highlightColor || activeStyleMeta.defaultHighlight;
  const activeFontScale = primary?.fontScale ?? 1;
  const activePosY = primary?.positionY ?? 82;

  const proTemplates = PRO_CAPTION_TEMPLATE_IDS.map((id) =>
    CAPTION_STYLES.find((st) => st.id === id)
  ).filter((st): st is NonNullable<typeof st> => Boolean(st));

  const swatchList = CAPTION_ACCENT_SWATCHES[activeStyle] || null;

  const scrollToSection = (ref: React.RefObject<HTMLDivElement | null>) => {
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const positionPresets = [
    { id: 'top', labelAr: '⬆️ أعلى الفيديو', labelEn: '⬆️ Top', y: 18 },
    { id: 'mid', labelAr: '⏺️ منتصف الفيديو', labelEn: '⏺️ Middle', y: 50 },
    { id: 'bottom', labelAr: '⬇️ أسفل الفيديو', labelEn: '⬇️ Bottom', y: 80 },
  ];

  const applyPositionY = (nextY: number) => {
    const clamped = Math.max(10, Math.min(90, Math.round(nextY)));
    if (posScope === 'single' && primary) {
      onUpdateCaption(primary.id, { positionY: clamped });
    } else {
      onUpdateAllCaptions({ positionY: clamped });
    }
  };

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 h-[64dvh] max-h-[680px] bg-[#0F1118] border-t border-white/15 rounded-t-3xl shadow-[0_-12px_40px_rgba(0,0,0,0.78)] flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="false"
      aria-label={isAr ? 'أنماط الترجمة والنصوص' : 'Caption Styles & Lines'}
    >
      {/* Drag Handle + Header */}
      <div className="shrink-0 pt-2 pb-2 px-4 border-b border-white/8 bg-[#12151E]">
        <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-2" />
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 text-[#E2C275] shrink-0" />
            <h2 className="text-sm font-extrabold text-white truncate">
              {isAr ? 'أنماط الترجمة والأصوات' : 'Caption Styles & SFX'}
            </h2>
            <span className="px-2 py-0.5 rounded-full bg-[#4FD1C5]/15 border border-[#4FD1C5]/35 text-[10px] font-bold text-[#4FD1C5] font-mono tabular-nums shrink-0">
              {isAr ? `${sorted.length} جملة` : `${sorted.length}`}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onAddCaption}
              className="h-8 px-2.5 rounded-xl bg-[#E2C275] hover:bg-[#ECD08B] text-[#090A0F] text-[11px] font-extrabold inline-flex items-center gap-1 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isAr ? 'جملة' : 'Add'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenFullStudio();
              }}
              title={isAr ? 'استوديو الترجمة الكامل (SRT / تفريغ تلقائي)' : 'Full Caption Studio'}
              className="w-8 h-8 rounded-xl bg-white/5 hover:bg-white/12 flex items-center justify-center text-[#B8BFCE] hover:text-white"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={isAr ? 'إغلاق' : 'Close'}
              className="w-8 h-8 rounded-xl bg-white/5 hover:bg-white/12 flex items-center justify-center text-[#B8BFCE] hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Quick Jump Chips */}
        <div className="flex items-center gap-1.5 mt-2.5 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => scrollToSection(templatesRef)}
            className="h-7 px-3 rounded-lg bg-[#1A1F2C] border border-white/10 text-[11px] font-semibold text-[#E6EDF3] hover:border-[#E2C275]/60 whitespace-nowrap"
          >
            {isAr ? `القوالب (${proTemplates.length})` : `Templates (${proTemplates.length})`}
          </button>
          <button
            type="button"
            onClick={() => scrollToSection(controlsRef)}
            className="h-7 px-3 rounded-lg bg-[#1A1F2C] border border-white/10 text-[11px] font-semibold text-[#E6EDF3] hover:border-[#E2C275]/60 whitespace-nowrap"
          >
            {isAr ? 'الأصوات الحركية (8) والحجم' : 'SFX (8) & Size'}
          </button>
          <button
            type="button"
            onClick={() => scrollToSection(linesRef)}
            className="h-7 px-3 rounded-lg bg-[#1A1F2C] border border-white/10 text-[11px] font-semibold text-[#E6EDF3] hover:border-[#E2C275]/60 whitespace-nowrap"
          >
            {isAr ? `تعديل الجمل (${sorted.length})` : `Edit Lines (${sorted.length})`}
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div
        ref={scrollRef}
        className="flex-1 min-h-0 overflow-y-auto studio-scroll px-4 py-3.5 space-y-4 pb-safe"
      >
        {/* 1) All 12 Pro Caption Templates */}
        <section ref={templatesRef} className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold text-[#E2C275]">
              {isAr
                ? `1. قوالب الكتابة العصرية (${proTemplates.length} قالباً — تطبيق فوري)`
                : `1. Caption Templates (${proTemplates.length} Styles — 1-Tap Apply)`}
            </h3>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {proTemplates.map((tpl) => {
              const selected = activeStyle === tpl.id;
              const accent = selected ? activeHighlight : tpl.defaultHighlight;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() =>
                    onApplyTemplateAll(tpl.id, tpl.defaultHighlight, tpl.defaultColor)
                  }
                  className={`relative text-start rounded-2xl border p-2 transition-all flex flex-col gap-1.5 ${
                    selected
                      ? 'bg-[#1B202E] border-[#E2C275] shadow-[0_0_0_1px_rgba(226,194,117,0.38)]'
                      : 'bg-[#131620] border-white/10 hover:border-[#E2C275]/45'
                  }`}
                >
                  <div className="h-11 w-full rounded-xl bg-[#090A0F] border border-white/5 flex items-center justify-center px-1.5 overflow-hidden relative">
                    <CaptionTemplatePreview
                      styleId={tpl.id}
                      accent={accent}
                      isAr={isAr}
                      compact
                    />
                    {selected && (
                      <span className="absolute top-1 end-1 w-4 h-4 rounded-full bg-[#E2C275] text-[#090A0F] flex items-center justify-center">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}
                  </div>
                  <div className="px-0.5">
                    <div className="text-[11px] font-extrabold text-[#F1F5F9] leading-tight truncate">
                      {isAr ? tpl.labelAr : tpl.labelEn}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Accent color swatches + secondary templates */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {swatchList &&
                swatchList.map((sw) => {
                  const active =
                    activeHighlight.toLowerCase() === sw.color.toLowerCase();
                  return (
                    <button
                      key={sw.color}
                      type="button"
                      onClick={() => onApplyTemplateAll(activeStyle, sw.color)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-semibold transition-colors ${
                        active
                          ? 'bg-[#1D2230] border-[#E2C275] text-white'
                          : 'bg-[#090A0F] border-white/10 text-[#98A0B3]'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-black/30"
                        style={{ backgroundColor: sw.color }}
                      />
                      <span>{sw.labelAr}</span>
                    </button>
                  );
                })}
            </div>

            <div className="flex items-center gap-1.5">
              {EXTRA_TEMPLATES.map((tpl) => {
                const selected = activeStyle === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => onApplyTemplateAll(tpl.id)}
                    className={`px-2 py-1 rounded-lg border text-[10px] font-semibold ${
                      selected
                        ? 'bg-[#E2C275]/15 border-[#E2C275] text-[#E2C275]'
                        : 'bg-[#090A0F] border-white/10 text-[#8B949E]'
                    }`}
                  >
                    {isAr ? tpl.titleAr : tpl.titleEn}
                  </button>
                );
              })}
            </div>
          </div>

          {onToggleWordPopAutoZoom && (
            <button
              type="button"
              onClick={() => onToggleWordPopAutoZoom(!wordPopAutoZoom)}
              className={`w-full px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-start transition-colors ${
                wordPopAutoZoom
                  ? 'bg-[#E2C275]/15 border-[#E2C275]'
                  : 'bg-[#131620] border-white/10 hover:border-[#E2C275]/45'
              }`}
            >
              <div className="min-w-0">
                <div className="text-[11px] font-extrabold text-white">
                  {isAr ? 'زووم تلقائي متقطع (1.0 ← 1.12)' : 'Pulsed Auto-Zoom (1.0 → 1.12)'}
                </div>
                <div className="text-[10px] text-[#98A0B3] truncate">
                  {isAr
                    ? 'تكبير سريع للقطات بالتزامن مع ظهور الكلمات البارزة'
                    : 'Quick rhythmic zoom synced with highlighted words'}
                </div>
              </div>
              <span
                className={`shrink-0 px-2.5 py-1 rounded-lg text-[10px] font-extrabold ${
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
              onClick={() => {
                onClose();
                onOpenEditorialNews();
              }}
              className="w-full px-3 py-2 rounded-xl border border-[#EF4444]/45 bg-[#EF4444]/10 hover:bg-[#EF4444]/18 flex items-center justify-between gap-2 text-start transition-colors"
            >
              <div className="min-w-0">
                <div className="text-[11px] font-extrabold text-white truncate">
                  {isAr
                    ? '🎙️ أدوات القالب الإخباري والوثائقي'
                    : '🎙️ Editorial News Style Tools'}
                </div>
                <div className="text-[10px] text-[#98A0B3] truncate">
                  {isAr
                    ? 'بطاقة صورة منبثقة • شريط متحدث • زووم بطيء • موسيقى 12%'
                    : 'PiP card • speaker badge • slow zoom • 12% doc music'}
                </div>
              </div>
              <span className="shrink-0 px-2.5 py-1 rounded-lg text-[10px] font-extrabold bg-[#EF4444] text-white">
                {isAr ? 'فتح' : 'Open'}
              </span>
            </button>
          )}
        </section>

        {/* 2) 8 Loud & Crisp Caption Motion SFX + Font Size + Position */}
        <section
          ref={controlsRef}
          className="p-3.5 rounded-2xl bg-[#131620] border border-white/10 space-y-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {sfx.enabled && sfx.type !== 'none' ? (
                <Volume2 className="w-4 h-4 text-[#E2C275] shrink-0" />
              ) : (
                <VolumeX className="w-4 h-4 text-[#8B949E] shrink-0" />
              )}
              <h3 className="text-xs font-extrabold text-[#E2C275] truncate">
                {isAr ? '2. المؤثرات الصوتية الحركية (8 أصوات)' : '2. Motion SFX (8 Sounds)'}
              </h3>
            </div>

            <button
              type="button"
              onClick={() => {
                const nextEnabled = !sfx.enabled;
                const nextType = sfx.type === 'none' ? 'soft-pop' : sfx.type;
                onUpdateCaptionSfx({ enabled: nextEnabled, type: nextType });
                if (nextEnabled) {
                  previewCaptionSfx(nextType, sfx.volume);
                }
              }}
              className={`h-8 px-3 rounded-xl border text-[11px] font-extrabold transition-colors shrink-0 ${
                sfx.enabled
                  ? 'bg-[#E2C275] border-[#E2C275] text-[#090A0F]'
                  : 'bg-[#090A0F] border-white/15 text-[#98A0B3]'
              }`}
            >
              {sfx.enabled ? (isAr ? 'مفعّل' : 'ON') : isAr ? 'معطّل' : 'OFF'}
            </button>
          </div>

          {/* 8 Crisp SFX cards with explicit "تجربة الصوت" button */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {CAPTION_SFX_OPTIONS.map((opt) => {
              const active = sfx.type === opt.id && sfx.enabled;
              return (
                <div
                  key={opt.id}
                  onClick={() => {
                    onUpdateCaptionSfx({ enabled: true, type: opt.id });
                    previewCaptionSfx(opt.id, sfx.volume);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onUpdateCaptionSfx({ enabled: true, type: opt.id });
                      previewCaptionSfx(opt.id, sfx.volume);
                    }
                  }}
                  className={`px-2.5 py-2 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#1D2230] border-[#E2C275]'
                      : 'bg-[#090A0F] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="min-w-0">
                    <div className={`text-[11px] font-bold truncate ${active ? 'text-[#E2C275]' : 'text-[#E6EDF3]'}`}>
                      {isAr ? opt.labelAr : opt.labelEn}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      previewCaptionSfx(opt.id, sfx.volume);
                    }}
                    className="h-7 px-2 rounded-lg bg-[#161A26] hover:bg-[#E2C275] hover:text-[#090A0F] border border-white/12 text-[#E2C275] text-[10px] font-bold inline-flex items-center gap-1 shrink-0 transition-colors"
                  >
                    <Play className="w-2.5 h-2.5 fill-current" />
                    <span>{isAr ? 'تجربة الصوت' : 'Test'}</span>
                  </button>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px]">
            <div className="inline-flex rounded-lg bg-[#090A0F] border border-white/10 p-0.5 shrink-0">
              {(
                [
                  { id: 'line', label: isAr ? 'كل جملة' : 'Line' },
                  { id: 'word', label: isAr ? 'كل كلمة' : 'Word' },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => onUpdateCaptionSfx({ trigger: mode.id })}
                  className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold ${
                    sfx.trigger === mode.id
                      ? 'bg-[#E2C275] text-[#090A0F]'
                      : 'text-[#8B949E]'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 flex-1 min-w-[160px]">
              <span className="text-[#8B949E] whitespace-nowrap">
                {isAr ? 'قوة الصوت' : 'SFX Vol'}
              </span>
              <input
                type="range"
                min={0}
                max={1.5}
                step={0.05}
                value={sfx.volume}
                onChange={(e) =>
                  onUpdateCaptionSfx({ volume: Number(e.target.value) })
                }
                className="studio-range flex-1"
              />
              <span dir="ltr" className="font-mono text-[#E2C275] font-bold w-10 text-end">
                {Math.round(sfx.volume * 100)}%
              </span>
            </label>
          </div>

          {/* Font Scale & Position */}
          <div className="border-t border-white/8 pt-3 space-y-3">
            <label className="flex items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5 text-[#D6DCE8] font-semibold whitespace-nowrap w-20">
                <Type className="w-3.5 h-3.5 text-[#4FD1C5]" />
                <span>{isAr ? 'حجم الخط' : 'Font Size'}</span>
              </span>
              <input
                type="range"
                min={0.7}
                max={1.5}
                step={0.05}
                value={activeFontScale}
                onChange={(e) =>
                  onUpdateAllCaptions({ fontScale: Number(e.target.value) })
                }
                className="studio-range flex-1"
              />
              <span
                dir="ltr"
                className="font-mono tabular-nums text-[#E2C275] font-bold w-11 text-end"
              >
                {activeFontScale.toFixed(2)}x
              </span>
            </label>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-[#D6DCE8] font-semibold">
                  {isAr ? 'مكان الترجمة' : 'Caption Position'}
                </span>
                <div className="inline-flex rounded-lg bg-[#090A0F] border border-white/10 p-0.5 text-[10px]">
                  <button
                    type="button"
                    onClick={() => setPosScope('single')}
                    className={`px-2 py-0.5 rounded-md font-bold transition-colors ${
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
                    className={`px-2 py-0.5 rounded-md font-bold transition-colors ${
                      posScope === 'all'
                        ? 'bg-[#E2C275]/25 text-[#E2C275]'
                        : 'text-[#8B949E] hover:text-white'
                    }`}
                  >
                    {isAr ? 'الكل' : 'All'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {positionPresets.map((pos) => {
                  const isNear = Math.abs(activePosY - pos.y) <= 8;
                  return (
                    <button
                      key={pos.id}
                      type="button"
                      onClick={() => applyPositionY(pos.y)}
                      className={`h-8 px-2 rounded-lg border text-[10.5px] font-bold whitespace-nowrap transition-colors ${
                        isNear
                          ? 'bg-[#E2C275] border-[#E2C275] text-[#090A0F]'
                          : 'bg-[#090A0F] border-white/10 text-[#B8BFCE] hover:border-white/25'
                      }`}
                    >
                      {isAr ? pos.labelAr : pos.labelEn}
                    </button>
                  );
                })}
              </div>

              <label className="flex items-center gap-3 text-xs">
                <span className="text-[#8B949E] text-[11px] whitespace-nowrap w-20">
                  {isAr ? 'ضبط دقيق (Y)' : 'Fine Y'}
                </span>
                <input
                  type="range"
                  min={10}
                  max={90}
                  step={1}
                  value={Math.max(10, Math.min(90, activePosY))}
                  onChange={(e) => applyPositionY(Number(e.target.value))}
                  className="studio-range flex-1"
                />
                <span
                  dir="ltr"
                  className="font-mono tabular-nums text-[#E2C275] font-bold w-11 text-end"
                >
                  {activePosY}%
                </span>
              </label>

              {/* Kinetic Text Animation Selector */}
              <div className="pt-2 border-t border-white/8 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#D6DCE8] font-semibold">
                    {isAr ? 'حركة النص (Kinetic Motion)' : 'Text Animation'}
                  </span>
                  <span className="text-[10px] font-bold text-[#E2C275]">
                    {posScope === 'single'
                      ? isAr
                        ? 'هذه الجملة فقط'
                        : 'This line'
                      : isAr
                        ? 'جميع الجمل'
                        : 'All lines'}
                  </span>
                </div>
                <select
                  value={primary?.animationId || activeStyleMeta.defaultAnimation || 'none'}
                  onChange={(e) => {
                    const nextAnim = e.target.value as TextAnimationId;
                    if (posScope === 'single' && primary) {
                      onUpdateCaption(primary.id, { animationId: nextAnim });
                    } else {
                      onUpdateAllCaptions({ animationId: nextAnim });
                    }
                  }}
                  aria-label={isAr ? 'حركة دخول وخروج النص' : 'Kinetic text animation'}
                  className="w-full h-9 px-3 rounded-xl bg-[#090A0F] border border-white/12 text-xs text-white focus:outline-none focus:border-[#E2C275]"
                >
                  {TEXT_ANIMATIONS.map((anim) => (
                    <option key={anim.id} value={anim.id}>
                      {isAr ? `${anim.labelAr} — ${anim.descAr}` : anim.labelEn}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </section>

        {/* 3) All Caption Lines List for Manual Editing */}
        <section ref={linesRef} className="space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h3 className="text-xs font-extrabold text-[#E2C275]">
              {isAr
                ? `3. تعديل جمل الترجمة يدوياً (${sorted.length})`
                : `3. Edit Captions Manually (${sorted.length})`}
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              {sorted.length > 1 && onMergeCaptionsIntoThreeWords && (
                <button
                  type="button"
                  onClick={onMergeCaptionsIntoThreeWords}
                  className="h-7 px-2.5 rounded-lg bg-[#E2C275]/15 hover:bg-[#E2C275] border border-[#E2C275]/55 text-[#FDE68A] hover:text-[#090A0F] text-[10.5px] font-extrabold whitespace-nowrap transition-colors"
                >
                  {isAr ? '🔗 دمج (3 كلمات)' : '🔗 Merge (3 words)'}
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
                  className="h-7 px-2.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-400 border border-emerald-400/50 text-emerald-200 hover:text-[#090A0F] text-[10.5px] font-extrabold whitespace-nowrap transition-colors"
                >
                  {isAr ? '⏱️ تمديد للغناء' : '⏱️ Extend Singing'}
                </button>
              )}
              <button
                type="button"
                onClick={onAddCaption}
                className="text-[11px] font-semibold text-[#4FD1C5] hover:underline inline-flex items-center gap-1"
              >
                <Plus className="w-3 h-3" />
                <span>{isAr ? 'إضافة جملة' : 'Add line'}</span>
              </button>
            </div>
          </div>

          {sorted.length > 0 && onProofreadCaptions && (
            <button
              type="button"
              disabled={proofreading}
              onClick={handleProofread}
              className="w-full h-9 px-3 rounded-xl bg-[#E2C275]/15 hover:bg-[#E2C275] border border-[#E2C275]/50 text-[#E2C275] hover:text-[#090A0F] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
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
                    : 'Proofreading captions…'
                  : isAr
                    ? 'تصحيح النصوص تلقائياً بالذكاء الاصطناعي'
                    : 'AI Proofread All Lines'}
              </span>
            </button>
          )}

          {proofreadNotice && (
            <div
              className={`px-3 py-2 rounded-lg border text-[11px] ${
                proofreadNotice.kind === 'ok'
                  ? 'bg-[#E2C275]/12 border-[#E2C275]/40 text-[#F5D08A]'
                  : 'bg-rose-500/12 border-rose-500/40 text-rose-200'
              }`}
            >
              {proofreadNotice.text}
            </div>
          )}

          {sorted.length === 0 ? (
            <div className="p-6 rounded-2xl bg-[#131620] border border-white/10 text-center space-y-2.5">
              <p className="text-xs text-[#8B949E]">
                {isAr
                  ? 'لا توجد جمل ترجمة بعد. يمكنك إضافة جملة جديدة أو فتح الاستوديو لتفريغ كلام الفيديو تلقائياً.'
                  : 'No caption lines yet. Add a line or open full studio to auto-transcribe.'}
              </p>
              <button
                type="button"
                onClick={onAddCaption}
                className="h-8 px-4 rounded-xl bg-[#E2C275] text-[#090A0F] text-xs font-bold"
              >
                {isAr ? 'إضافة أول جملة' : 'Add first caption'}
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {sorted.map((cap, idx) => {
                const isActive =
                  currentTime >= cap.start && currentTime <= cap.end;
                const effStyleId = cap.templateId || cap.style;
                const effStyleMeta = CAPTION_STYLES.find((s) => s.id === effStyleId);
                const customSfxLabel =
                  cap.sfxId === 'none'
                    ? isAr
                      ? 'بدون صوت'
                      : 'Muted'
                    : cap.sfxId
                      ? CAPTION_SFX_OPTIONS.find((o) => o.id === cap.sfxId)?.labelAr || cap.sfxId
                      : null;
                return (
                  <div
                    key={cap.id}
                    onClick={() => onSelectCaption(cap.id)}
                    className={`p-2.5 rounded-xl border transition-colors flex flex-col gap-1.5 ${
                      isActive
                        ? 'bg-[#1B202E] border-[#E2C275]/70'
                        : 'bg-[#131620] border-white/8 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[11px] min-w-0 flex-wrap">
                        <span className="font-mono tabular-nums text-[#8B949E] w-5 shrink-0">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectCaption(cap.id);
                            onSeek(cap.start + 0.05);
                          }}
                          dir="ltr"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#090A0F] text-[#E2C275] font-mono tabular-nums hover:bg-[#232838] shrink-0"
                        >
                          <Play className="w-2.5 h-2.5 fill-current" />
                          <span>{formatShortTime(cap.start)}</span>
                          <span className="text-white/30">–</span>
                          <span>{formatShortTime(cap.end)}</span>
                        </button>
                        {cap.templateId && effStyleMeta && (
                          <span className="px-1.5 py-0.5 rounded bg-[#E2C275]/15 border border-[#E2C275]/35 text-[9.5px] font-bold text-[#E2C275] truncate max-w-[110px]">
                            {isAr ? effStyleMeta.labelAr : effStyleMeta.labelEn}
                          </span>
                        )}
                        {customSfxLabel && (
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold truncate max-w-[100px] ${
                              cap.sfxId === 'none'
                                ? 'bg-rose-500/15 border border-rose-400/35 text-rose-200'
                                : 'bg-[#4FD1C5]/15 border border-[#4FD1C5]/35 text-[#4FD1C5]'
                            }`}
                          >
                            {customSfxLabel}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {onOpenQuickEdit && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectCaption(cap.id);
                              onSeek(cap.start + 0.05);
                              onOpenQuickEdit(cap.id);
                            }}
                            className="h-6 px-2 rounded-md bg-[#1D2230] hover:bg-[#E2C275] hover:text-[#090A0F] border border-[#E2C275]/35 text-[#E2C275] text-[10px] font-bold inline-flex items-center gap-1 transition-colors"
                          >
                            <SlidersHorizontal className="w-2.5 h-2.5" />
                            <span>{isAr ? 'تخصيص' : 'Style'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          aria-label={isAr ? 'حذف الجملة' : 'Delete line'}
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteCaption(cap.id);
                          }}
                          className="p-1 rounded-lg text-[#8B949E] hover:text-rose-400 hover:bg-rose-500/10"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <input
                      type="text"
                      dir="auto"
                      value={cap.text}
                      onFocus={() => onSelectCaption(cap.id)}
                      onChange={(e) =>
                        onUpdateCaption(cap.id, { text: e.target.value })
                      }
                      className="w-full h-9 px-3 rounded-lg bg-[#090A0F] border border-white/10 text-xs text-white focus:outline-none focus:border-[#E2C275]"
                    />

                    {(cap.id === selectedCaptionId || isActive) && (
                      <div className="flex items-center justify-end gap-1.5 pt-0.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            const t = Number(Math.max(0, currentTime).toFixed(2));
                            const nextEnd =
                              t >= cap.end - 0.25
                                ? Number(Math.max(t + 0.4, cap.end).toFixed(2))
                                : cap.end;
                            onSelectCaption(cap.id);
                            onUpdateCaption(cap.id, {
                              start: t,
                              ...(nextEnd !== cap.end ? { end: nextEnd } : {}),
                            });
                          }}
                          className="h-7 px-2.5 rounded-lg bg-[#E2C275]/15 hover:bg-[#E2C275] border border-[#E2C275]/45 text-[#FDE68A] hover:text-[#090A0F] text-[10px] font-extrabold whitespace-nowrap transition-colors"
                        >
                          {isAr ? 'بداية الجملة هنا' : 'Set Start Here'}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            const t = Number(Math.max(0.25, currentTime).toFixed(2));
                            const nextEnd = Number(Math.max(cap.start + 0.25, t).toFixed(2));
                            onSelectCaption(cap.id);
                            onUpdateCaption(cap.id, { end: nextEnd });
                          }}
                          className="h-7 px-2.5 rounded-lg bg-[#E2C275]/15 hover:bg-[#E2C275] border border-[#E2C275]/45 text-[#FDE68A] hover:text-[#090A0F] text-[10px] font-extrabold whitespace-nowrap transition-colors"
                        >
                          {isAr ? 'نهاية الجملة هنا' : 'Set End Here'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

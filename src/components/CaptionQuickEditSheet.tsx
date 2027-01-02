import React, { useEffect, useState } from 'react';
import {
  AlignVerticalJustifyCenter,
  ArrowDownToLine,
  ArrowUpToLine,
  Check,
  Clock,
  Palette,
  Play,
  Sparkles,
  Trash2,
  Type,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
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
  CaptionSfxType,
  CaptionStyleId,
  Locale,
  TextAnimationId,
} from '../types/editor';
import { previewCaptionSfx } from '../utils/captionSfx';
import { CaptionTemplatePreview } from './CaptionTemplatePreview';

const QUICK_TEXT_COLORS: { hex: string; labelAr: string; labelEn: string }[] = [
  { hex: '#FFFFFF', labelAr: 'أبيض', labelEn: 'White' },
  { hex: '#E2C275', labelAr: 'ذهبي', labelEn: 'Gold' },
  { hex: '#FACC15', labelAr: 'أصفر', labelEn: 'Yellow' },
  { hex: '#22C55E', labelAr: 'أخضر نيون', labelEn: 'Neon Green' },
  { hex: '#06B6D4', labelAr: 'سماوي', labelEn: 'Cyan' },
  { hex: '#EF4444', labelAr: 'أحمر', labelEn: 'Red' },
];

export interface CaptionApplyAllExtras {
  positionY: number;
  positionX: number;
  fontScale: number;
  animationId?: TextAnimationId;
}

interface CaptionQuickEditSheetProps {
  caption: CaptionItem | null;
  lineNumber?: number;
  currentTime?: number;
  totalDuration?: number;
  globalSfx?: CaptionSfxSettings;
  locale: Locale;
  onClose: () => void;
  onSeek: (time: number) => void;
  onApplySingle: (
    id: string,
    patch: Partial<CaptionItem>
  ) => void;
  onApplyAll: (
    style: CaptionStyleId,
    highlightColor: string | undefined,
    color: string | undefined,
    sfxType: CaptionSfxType | 'inherit',
    extra?: CaptionApplyAllExtras
  ) => void;
  onDelete: (id: string) => void;
}

export function CaptionQuickEditSheet({
  caption,
  lineNumber,
  currentTime = 0,
  totalDuration,
  globalSfx,
  locale,
  onClose,
  onSeek,
  onApplySingle,
  onApplyAll,
  onDelete,
}: CaptionQuickEditSheetProps) {
  const isAr = locale === 'ar';
  const [draftText, setDraftText] = useState('');
  const [draftTemplate, setDraftTemplate] = useState<CaptionStyleId>('bold-pop');
  const [draftHighlight, setDraftHighlight] = useState<string>('#FACC15');
  const [draftColor, setDraftColor] = useState<string>('#FFFFFF');
  const [draftPosY, setDraftPosY] = useState<number>(82);
  const [draftPosX, setDraftPosX] = useState<number>(50);
  const [draftFontScale, setDraftFontScale] = useState<number>(1);
  const [draftAnimation, setDraftAnimation] = useState<TextAnimationId>('none');
  // 'inherit' means caption.sfxId = undefined (follows global captionSfx)
  const [draftSfx, setDraftSfx] = useState<CaptionSfxType | 'inherit'>('inherit');

  useEffect(() => {
    if (!caption) return;
    const effStyle = caption.templateId || caption.style || 'bold-pop';
    const meta = CAPTION_STYLES.find((s) => s.id === effStyle) || CAPTION_STYLES[0];
    setDraftText(caption.text);
    setDraftTemplate(effStyle);
    setDraftHighlight(caption.highlightColor || meta.defaultHighlight);
    setDraftColor(caption.color || meta.defaultColor);
    setDraftPosY(Math.max(10, Math.min(90, Math.round(caption.positionY ?? 82))));
    setDraftPosX(Math.max(8, Math.min(92, Math.round(caption.positionX ?? 50))));
    setDraftFontScale(Math.max(0.6, Math.min(2.0, Number((caption.fontScale ?? 1).toFixed(2)))));
    setDraftAnimation(caption.animationId || meta.defaultAnimation || 'none');
    setDraftSfx(caption.sfxId !== undefined ? caption.sfxId : 'inherit');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caption?.id]);

  if (!caption) return null;

  const sfxVol = globalSfx?.volume ?? DEFAULT_CAPTION_SFX.volume;
  const proTemplates = PRO_CAPTION_TEMPLATE_IDS.map((id) =>
    CAPTION_STYLES.find((st) => st.id === id)
  ).filter((st): st is NonNullable<typeof st> => Boolean(st));

  const handleSelectTemplate = (tplId: CaptionStyleId) => {
    const meta = CAPTION_STYLES.find((s) => s.id === tplId);
    setDraftTemplate(tplId);
    if (tplId === 'editorial-news') {
      setDraftPosY(23);
    }
    if (meta) {
      setDraftHighlight(meta.defaultHighlight);
      setDraftColor(meta.defaultColor);
      setDraftAnimation(meta.defaultAnimation || 'none');
    }
  };

  const handleSaveSingle = () => {
    onApplySingle(caption.id, {
      text: draftText,
      style: draftTemplate,
      templateId: draftTemplate,
      textTemplateId: undefined,
      highlightColor: draftHighlight,
      color: draftColor,
      positionY: draftPosY,
      positionX: draftPosX,
      fontScale: draftFontScale,
      animationId: draftAnimation,
      ...(draftTemplate === 'editorial-news' ? { fontFamily: 'Cairo' } : {}),
      sfxId: draftSfx === 'inherit' ? undefined : draftSfx,
    });
    onClose();
  };

  const handleSaveAll = () => {
    // Also persist edited text on this caption first
    if (draftText !== caption.text) {
      onApplySingle(caption.id, { text: draftText });
    }
    onApplyAll(draftTemplate, draftHighlight, draftColor, draftSfx, {
      positionY: draftPosY,
      positionX: draftPosX,
      fontScale: draftFontScale,
      animationId: draftAnimation,
    });
    onClose();
  };

  const globalSfxLabel =
    globalSfx?.enabled && globalSfx.type !== 'none'
      ? CAPTION_SFX_OPTIONS.find((o) => o.id === globalSfx.type)?.labelAr || globalSfx.type
      : isAr
        ? 'بدون صوت'
        : 'Muted';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end justify-center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? 'تعديل جملة الترجمة' : 'Edit Caption Line'}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-2xl max-h-[78dvh] bg-[#0F1118] border-t sm:border border-white/15 rounded-t-3xl sm:rounded-3xl sm:mb-4 shadow-[0_-16px_50px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="shrink-0 pt-2 pb-2.5 px-4 bg-[#131620] border-b border-white/8">
          <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-2 sm:hidden" />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-4 h-4 text-[#E2C275] shrink-0" />
              <h2 className="text-sm font-extrabold text-white truncate">
                {isAr
                  ? `تعديل الجملة ${lineNumber ? `#${lineNumber}` : ''}`
                  : `Edit Caption ${lineNumber ? `#${lineNumber}` : ''}`}
              </h2>
              <button
                type="button"
                dir="ltr"
                onClick={() => onSeek(caption.start + 0.05)}
                className="px-2 py-0.5 rounded-md bg-[#090A0F] border border-white/10 text-[10px] font-mono tabular-nums text-[#E2C275] inline-flex items-center gap-1 hover:border-[#E2C275]/50 shrink-0"
              >
                <Play className="w-2.5 h-2.5 fill-current" />
                <span>{formatShortTime(caption.start)}</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                aria-label={isAr ? 'حذف الجملة' : 'Delete line'}
                onClick={() => {
                  onDelete(caption.id);
                  onClose();
                }}
                className="w-8 h-8 rounded-xl bg-rose-500/12 hover:bg-rose-500/25 text-rose-300 flex items-center justify-center"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label={isAr ? 'إغلاق' : 'Close'}
                onClick={onClose}
                className="w-8 h-8 rounded-xl bg-white/5 hover:bg-white/12 text-[#B8BFCE] hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto studio-scroll px-4 py-3.5 space-y-4">
          {/* Text Input */}
          <div className="space-y-1.5">
            <label htmlFor="quick-cap-text" className="text-xs font-bold text-[#E2C275] block">
              {isAr ? 'نص الجملة' : 'Caption Text'}
            </label>
            <textarea
              id="quick-cap-text"
              rows={2}
              dir="auto"
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#090A0F] border border-white/12 focus:border-[#E2C275] focus:outline-none text-sm text-white resize-none leading-relaxed"
            />
          </div>

          {/* Playhead Start / End Timing Controls (for Songs & Vocal Sustain) */}
          {(() => {
            const safeMaxDur = Math.max(totalDuration || 0, caption.end, currentTime + 1, 1);
            const handleSetStartAtPlayhead = () => {
              const t = Number(Math.max(0, Math.min(safeMaxDur - 0.25, currentTime)).toFixed(2));
              const nextEnd =
                t >= caption.end - 0.25
                  ? Number(Math.min(safeMaxDur, Math.max(t + 0.4, caption.end)).toFixed(2))
                  : caption.end;
              onApplySingle(caption.id, {
                start: t,
                ...(nextEnd !== caption.end ? { end: nextEnd } : {}),
              });
            };
            const handleSetEndAtPlayhead = () => {
              const t = Number(Math.max(0.25, Math.min(safeMaxDur, currentTime)).toFixed(2));
              const nextEnd = Number(Math.max(caption.start + 0.25, t).toFixed(2));
              onApplySingle(caption.id, { end: nextEnd });
            };
            return (
              <div className="rounded-2xl p-3 bg-[#131620] border border-[#E2C275]/30 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#E2C275] inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    <span>
                      {isAr
                        ? '⏱️ تثبيت بداية / نهاية الجملة عند المؤشر'
                        : '⏱️ Set Start / End at Playhead'}
                    </span>
                  </span>
                  <div className="flex items-center gap-1.5 text-[10px] font-mono tabular-nums">
                    <span className="px-2 py-0.5 rounded bg-[#090A0F] border border-white/10 text-[#98A0B3]">
                      {isAr ? 'المؤشر:' : 'Now:'} {currentTime.toFixed(2)}s
                    </span>
                    <span dir="ltr" className="px-2 py-0.5 rounded bg-[#090A0F] border border-[#E2C275]/35 text-[#FDE68A]">
                      {caption.start.toFixed(2)}s → {caption.end.toFixed(2)}s
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleSetStartAtPlayhead}
                    className="h-9 px-3 rounded-xl bg-[#E2C275]/15 hover:bg-[#E2C275] border border-[#E2C275]/55 text-[#FDE68A] hover:text-[#090A0F] text-xs font-extrabold transition-colors whitespace-nowrap"
                  >
                    {isAr ? 'بداية الجملة هنا' : 'Set Start Here'}
                  </button>
                  <button
                    type="button"
                    onClick={handleSetEndAtPlayhead}
                    className="h-9 px-3 rounded-xl bg-[#E2C275]/15 hover:bg-[#E2C275] border border-[#E2C275]/55 text-[#FDE68A] hover:text-[#090A0F] text-xs font-extrabold transition-colors whitespace-nowrap"
                  >
                    {isAr ? 'نهاية الجملة هنا' : 'Set End Here'}
                  </button>
                </div>
              </div>
            );
          })()}

          {/* Template Picker (12 styles) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#E2C275]">
                {isAr
                  ? `قالب الكتابة لهذه الجملة (${proTemplates.length} قالباً)`
                  : `Template for This Line (${proTemplates.length} Styles)`}
              </span>
              {caption.templateId && (
                <span className="text-[10px] font-semibold text-[#4FD1C5] bg-[#4FD1C5]/12 px-2 py-0.5 rounded-full">
                  {isAr ? 'مخصّص' : 'Custom'}
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {proTemplates.map((tpl) => {
                const selected = draftTemplate === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleSelectTemplate(tpl.id)}
                    className={`relative text-start rounded-xl border p-2 flex flex-col gap-1.5 transition-all ${
                      selected
                        ? 'bg-[#1D2230] border-[#E2C275] shadow-[0_0_0_1px_rgba(226,194,117,0.35)]'
                        : 'bg-[#131620] border-white/10 hover:border-[#E2C275]/45'
                    }`}
                  >
                    <div className="h-10 w-full rounded-lg bg-[#090A0F] border border-white/5 flex items-center justify-center px-1.5 overflow-hidden relative">
                      <CaptionTemplatePreview
                        styleId={tpl.id}
                        accent={selected ? draftHighlight : tpl.defaultHighlight}
                        isAr={isAr}
                        compact
                      />
                      {selected && (
                        <span className="absolute top-1 end-1 w-3.5 h-3.5 rounded-full bg-[#E2C275] text-[#090A0F] flex items-center justify-center">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </span>
                      )}
                    </div>
                    <span className="text-[10.5px] font-bold text-[#E6EDF3] truncate px-0.5">
                      {isAr ? tpl.labelAr : tpl.labelEn}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Position, Font Size & Color Section */}
          <div className="rounded-2xl p-3.5 bg-[#131620] border border-[#E2C275]/25 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#E2C275] inline-flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5" />
                <span>
                  {isAr ? 'المكان والحجم واللون المخصص' : 'Custom Position, Size & Color'}
                </span>
              </span>
              <span
                dir="ltr"
                className="text-[10px] font-mono tabular-nums text-[#B8BFCE] bg-[#090A0F] border border-white/10 px-2 py-0.5 rounded-md"
              >
                Y {draftPosY}% · {Math.round(draftFontScale * 100)}%
              </span>
            </div>

            {/* Live Compact Preview */}
            <div className="h-12 rounded-xl bg-[#090A0F] border border-white/8 flex items-center justify-center px-3 overflow-hidden">
              <span
                dir="auto"
                className="font-extrabold truncate leading-tight transition-all"
                style={{
                  color: draftColor,
                  fontSize: `${Math.round(14 * draftFontScale)}px`,
                  textShadow: '0 2px 10px rgba(0,0,0,0.85)',
                }}
              >
                {draftText.trim() || (isAr ? 'معاينة النص المخصص' : 'Custom text preview')}
              </span>
            </div>

            {/* Quick Vertical Position Buttons */}
            <div className="grid grid-cols-3 gap-2">
              {[
                {
                  val: 18,
                  active: draftPosY <= 30,
                  labelAr: '⬆️ أعلى الفيديو',
                  labelEn: '⬆️ Top',
                  Icon: ArrowUpToLine,
                },
                {
                  val: 50,
                  active: draftPosY > 30 && draftPosY < 70,
                  labelAr: '⏺️ منتصف الفيديو',
                  labelEn: '⏺️ Center',
                  Icon: AlignVerticalJustifyCenter,
                },
                {
                  val: 80,
                  active: draftPosY >= 70,
                  labelAr: '⬇️ أسفل الفيديو',
                  labelEn: '⬇️ Bottom',
                  Icon: ArrowDownToLine,
                },
              ].map((pos) => (
                <button
                  key={pos.val}
                  type="button"
                  onClick={() => setDraftPosY(pos.val)}
                  className={`h-9 px-2 rounded-xl border text-[10.5px] font-bold flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                    pos.active
                      ? 'bg-[#E2C275]/18 border-[#E2C275] text-[#FDE68A]'
                      : 'bg-[#090A0F] border-white/10 text-[#C5CBD9] hover:border-[#E2C275]/45'
                  }`}
                >
                  <pos.Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{isAr ? pos.labelAr : pos.labelEn}</span>
                </button>
              ))}
            </div>

            {/* Fine Vertical Position Slider (Y: 10% to 90%) */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <label htmlFor="quick-cap-posy" className="font-bold text-[#D6DCE8]">
                  {isAr ? 'الارتفاع العمودي الدقيق (Y)' : 'Vertical Position (Y)'}
                </label>
                <span dir="ltr" className="font-mono tabular-nums text-[#E2C275] font-bold">
                  {draftPosY}%
                </span>
              </div>
              <input
                id="quick-cap-posy"
                type="range"
                min={10}
                max={90}
                step={1}
                value={draftPosY}
                onChange={(e) => setDraftPosY(Number(e.target.value))}
                className="w-full h-2 bg-[#090A0F] rounded-lg appearance-none cursor-pointer accent-[#E2C275]"
              />
            </div>

            {/* Font Size Slider */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <label
                  htmlFor="quick-cap-size"
                  className="font-bold text-[#D6DCE8] inline-flex items-center gap-1"
                >
                  <Type className="w-3.5 h-3.5 text-[#E2C275]" />
                  <span>{isAr ? 'حجم الخط' : 'Font Size'}</span>
                </label>
                <span dir="ltr" className="font-mono tabular-nums text-[#E2C275] font-bold">
                  {Math.round(draftFontScale * 100)}%
                </span>
              </div>
              <input
                id="quick-cap-size"
                type="range"
                min={0.6}
                max={2.0}
                step={0.05}
                value={draftFontScale}
                onChange={(e) => setDraftFontScale(Number(e.target.value))}
                className="w-full h-2 bg-[#090A0F] rounded-lg appearance-none cursor-pointer accent-[#E2C275]"
              />
            </div>

            {/* Quick Color Swatches */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-bold text-[#D6DCE8] block">
                {isAr ? 'لون النص السريع' : 'Quick Text Color'}
              </span>
              <div className="flex items-center gap-2.5 flex-wrap">
                {QUICK_TEXT_COLORS.map((sw) => {
                  const active = draftColor.toUpperCase() === sw.hex.toUpperCase();
                  return (
                    <button
                      key={sw.hex}
                      type="button"
                      onClick={() => setDraftColor(sw.hex)}
                      title={isAr ? sw.labelAr : sw.labelEn}
                      aria-label={isAr ? sw.labelAr : sw.labelEn}
                      className={`w-8 h-8 rounded-full flex items-center justify-center transition-transform active:scale-95 ${
                        active
                          ? 'ring-2 ring-[#E2C275] ring-offset-2 ring-offset-[#131620] scale-110'
                          : 'border border-white/25 hover:scale-105'
                      }`}
                      style={{ backgroundColor: sw.hex }}
                    >
                      {active && (
                        <Check
                          className={`w-4 h-4 stroke-[3] ${
                            sw.hex === '#FFFFFF' || sw.hex === '#FACC15' || sw.hex === '#E2C275'
                              ? 'text-[#090A0F]'
                              : 'text-white'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Kinetic Text Animation Picker */}
          <div className="rounded-2xl p-3.5 bg-[#131620] border border-[#E2C275]/20 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#E2C275] inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isAr ? 'حركة دخول وخروج النص (Kinetic Motion)' : 'Kinetic Text Animation'}</span>
              </span>
              <span className="text-[10px] font-bold text-[#98A0B3]">
                {TEXT_ANIMATIONS.find((a) => a.id === draftAnimation)?.[isAr ? 'labelAr' : 'labelEn'] || ''}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {TEXT_ANIMATIONS.slice(0, 8).map((anim) => {
                const selected = draftAnimation === anim.id;
                return (
                  <button
                    key={anim.id}
                    type="button"
                    onClick={() => setDraftAnimation(anim.id)}
                    className={`px-2 py-2 rounded-xl border text-center transition-all flex flex-col items-center gap-1 ${
                      selected
                        ? 'bg-[#1D2230] border-[#E2C275] text-[#FDE68A]'
                        : 'bg-[#090A0F] border-white/10 text-[#C5CBD9] hover:border-[#E2C275]/45'
                    }`}
                  >
                    <span
                      className={`text-[11px] font-extrabold leading-none ${anim.previewClass}`}
                    >
                      {isAr ? 'نَصّ' : 'Aa'}
                    </span>
                    <span className="text-[9.5px] font-bold leading-tight truncate w-full">
                      {isAr ? anim.labelAr : anim.labelEn}
                    </span>
                  </button>
                );
              })}
            </div>

            <select
              value={draftAnimation}
              onChange={(e) => setDraftAnimation(e.target.value as TextAnimationId)}
              aria-label={isAr ? 'جميع حركات النص' : 'All text animations'}
              className="w-full h-9 px-3 rounded-xl bg-[#090A0F] border border-white/12 text-xs text-white focus:outline-none focus:border-[#E2C275]"
            >
              {TEXT_ANIMATIONS.map((anim) => (
                <option key={anim.id} value={anim.id}>
                  {isAr ? `${anim.labelAr} — ${anim.descAr}` : anim.labelEn}
                </option>
              ))}
            </select>
          </div>

          {/* Per-Line Motion SFX Picker */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#E2C275] inline-flex items-center gap-1.5">
                {draftSfx === 'none' ? (
                  <VolumeX className="w-3.5 h-3.5 text-[#8B949E]" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-[#E2C275]" />
                )}
                <span>{isAr ? 'الصوت الحركي لهذه الجملة' : 'SFX for This Line'}</span>
              </span>
              {draftSfx !== 'inherit' && (
                <span className="text-[10px] font-semibold text-[#4FD1C5] bg-[#4FD1C5]/12 px-2 py-0.5 rounded-full">
                  {isAr ? 'صوت مخصّص' : 'Custom SFX'}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {/* Inherit global */}
              <button
                type="button"
                onClick={() => setDraftSfx('inherit')}
                className={`px-3 py-2 rounded-xl border text-start flex items-center justify-between gap-2 text-[11px] font-bold transition-colors ${
                  draftSfx === 'inherit'
                    ? 'bg-[#1D2230] border-[#E2C275] text-[#E2C275]'
                    : 'bg-[#131620] border-white/10 text-[#B8BFCE]'
                }`}
              >
                <span className="truncate">
                  {isAr ? `الإعداد العام (${globalSfxLabel})` : `Global (${globalSfxLabel})`}
                </span>
                {draftSfx === 'inherit' && <Check className="w-3.5 h-3.5 shrink-0" />}
              </button>

              {/* Explicit mute for this sentence */}
              <button
                type="button"
                onClick={() => setDraftSfx('none')}
                className={`px-3 py-2 rounded-xl border text-start flex items-center justify-between gap-2 text-[11px] font-bold transition-colors ${
                  draftSfx === 'none'
                    ? 'bg-rose-500/15 border-rose-400/70 text-rose-200'
                    : 'bg-[#131620] border-white/10 text-[#B8BFCE]'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 truncate">
                  <VolumeX className="w-3.5 h-3.5 shrink-0" />
                  <span>{isAr ? 'بدون صوت' : 'No Sound'}</span>
                </span>
                {draftSfx === 'none' && <Check className="w-3.5 h-3.5 shrink-0" />}
              </button>

              {/* All 8 Loud & Crisp SFX */}
              {CAPTION_SFX_OPTIONS.map((opt) => {
                const selected = draftSfx === opt.id;
                return (
                  <div
                    key={opt.id}
                    onClick={() => {
                      setDraftSfx(opt.id);
                      previewCaptionSfx(opt.id, sfxVol);
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setDraftSfx(opt.id);
                        previewCaptionSfx(opt.id, sfxVol);
                      }
                    }}
                    className={`px-2.5 py-2 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[#1D2230] border-[#E2C275]'
                        : 'bg-[#131620] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <span
                      className={`text-[11px] font-bold truncate ${
                        selected ? 'text-[#E2C275]' : 'text-[#E6EDF3]'
                      }`}
                    >
                      {isAr ? opt.labelAr : opt.labelEn}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        previewCaptionSfx(opt.id, sfxVol);
                      }}
                      className="h-6 px-2 rounded-md bg-[#090A0F] border border-white/12 text-[#E2C275] hover:bg-[#E2C275] hover:text-[#090A0F] text-[10px] font-bold inline-flex items-center gap-1 shrink-0 transition-colors"
                    >
                      <Play className="w-2.5 h-2.5 fill-current" />
                      <span>{isAr ? 'تجربة' : 'Test'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sticky Footer Action Buttons */}
        <div className="shrink-0 p-3.5 bg-[#131620] border-t border-white/10 grid grid-cols-2 gap-2.5 pb-safe">
          <button
            type="button"
            onClick={handleSaveSingle}
            className="h-11 px-3 rounded-xl bg-[#E2C275] hover:bg-[#ECD08B] text-[#090A0F] text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors"
          >
            <Check className="w-4 h-4 shrink-0" />
            <span>{isAr ? 'تطبيق على هذه الجملة فقط' : 'Apply to This Line Only'}</span>
          </button>

          <button
            type="button"
            onClick={handleSaveAll}
            className="h-11 px-3 rounded-xl bg-[#1F2536] hover:bg-[#283046] border border-[#E2C275]/45 text-[#E2C275] text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors"
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{isAr ? 'تطبيق على الكل' : 'Apply to All'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

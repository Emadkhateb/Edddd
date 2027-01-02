import React, { useMemo, useState } from 'react';
import { Check, ChevronRight, MapPin, Plus, Trash2, Volume2, X } from 'lucide-react';
import {
  CaptionSfxType,
  Locale,
  MotionGraphicItem,
  MotionTemplateCategoryId,
  MotionTemplateId,
} from '../types/editor';
import { previewCaptionSfx } from '../utils/captionSfx';
import {
  MOTION_ACCENT_SWATCHES,
  MOTION_GRAPHICS_TEMPLATES,
  MOTION_TEMPLATE_CATEGORIES,
  MotionTemplateDef,
} from '../utils/motionGraphicsRenderer';
import { AI_EDIT_PRESETS, AiEditPreset } from '../data/aiPresets';
import { AiPresetGallery } from './AiPresetGallery';

export interface MotionTemplatesSheetProps {
  open: boolean;
  locale: Locale;
  currentTime: number;
  motionGraphics: MotionGraphicItem[];
  onClose: () => void;
  onAddMotionGraphic: (payload: {
    templateId: MotionTemplateId;
    text: string;
    subText?: string;
    extraLines?: string[];
    accentColor: string;
    duration: number;
    sfxId: CaptionSfxType;
  }) => void;
  onDeleteMotionGraphic: (id: string) => void;
  onSeek: (time: number) => void;
  onSelectAiPreset?: (preset: AiEditPreset) => void;
}

const DURATION_OPTIONS = [2.0, 3.0, 4.0, 5.0];

function formatPinTime(sec: number): string {
  const safe = Math.max(0, Number.isFinite(sec) ? sec : 0);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  const whole = Math.floor(rem);
  const tenth = Math.floor((rem - whole) * 10);
  return `${mins}:${String(whole).padStart(2, '0')}.${tenth}`;
}

function getContrastOnAccent(hex: string): string {
  const clean = (hex || '#4FD1C5').replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.56 ? '#090A0F' : '#FFFFFF';
}

function TemplateMiniPreview({
  template,
  accent,
  text,
  subText,
  extraLines,
  large = false,
}: {
  template: MotionTemplateDef;
  accent: string;
  text: string;
  subText?: string;
  extraLines?: string[];
  large?: boolean;
}) {
  const onAccent = getContrastOnAccent(accent);
  const scaleCls = large ? 'scale-110' : '';

  switch (template.id) {
    case 'word-by-word': {
      const words = text.trim().split(/\s+/).filter(Boolean);
      const mid = Math.ceil(words.length / 2);
      const l1 = words.slice(0, mid).join(' ') || 'أسهل طريقة';
      const l2 = words.slice(mid).join(' ');
      return (
        <div className={`flex flex-col items-center justify-center text-center leading-tight px-1.5 ${scaleCls}`}>
          <span className="text-[11px] font-black text-white drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)]">
            {l1}
          </span>
          {l2 && (
            <span className="text-[11px] font-black text-white drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)]">
              {l2}
            </span>
          )}
          <span
            className="mt-1 h-[2.5px] w-11 rounded-full"
            style={{ backgroundColor: accent }}
          />
        </div>
      );
    }

    case 'marker-word': {
      const cleanFull = text.trim() || 'السر كله في الاستمرار';
      const mark = (subText || '').trim() || cleanFull.split(/\s+/).slice(-1)[0] || 'الاستمرار';
      const hasPart = mark && cleanFull.includes(mark) && mark !== cleanFull;
      const before = hasPart ? cleanFull.replace(mark, '').trim() : '';
      return (
        <div className={`flex flex-col items-center justify-center text-center gap-1 px-1.5 ${scaleCls}`}>
          {before && (
            <span className="text-[10px] font-extrabold text-white/95 drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] line-clamp-1">
              {before}
            </span>
          )}
          <span
            className="px-2 py-0.5 rounded-md text-[10.5px] font-black shadow-sm max-w-full truncate"
            style={{ backgroundColor: accent, color: onAccent }}
          >
            {hasPart ? mark : cleanFull}
          </span>
        </div>
      );
    }

    case 'chapter-start':
      return (
        <div className={`flex items-center justify-center gap-1.5 px-1.5 ${scaleCls}`}>
          <span
            className="w-7 h-7 rounded-lg flex items-center justify-center text-[11px] font-black shrink-0 shadow-md"
            style={{ backgroundColor: accent, color: onAccent }}
          >
            {(subText || '01').trim() || '01'}
          </span>
          <span
            className="w-[2px] h-7 rounded-full shrink-0"
            style={{ backgroundColor: accent }}
          />
          <div className="flex flex-col text-start min-w-0">
            <span className="text-[8px] font-bold" style={{ color: accent }}>
              الفصل
            </span>
            <span className="text-[9.5px] font-black text-white truncate max-w-[54px]">
              {text.trim() || 'كيف تبدأ'}
            </span>
          </div>
        </div>
      );

    case 'stamp-badge':
      return (
        <div className={`flex items-center justify-center ${scaleCls}`}>
          <span
            className="-rotate-6 px-3 py-1 rounded-xl text-[13px] font-black shadow-lg border border-black/20"
            style={{ backgroundColor: accent, color: onAccent }}
          >
            {text.trim() || 'مهم'}
          </span>
        </div>
      );

    case 'full-title-card':
      return (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center text-center px-2"
          style={{
            background: `radial-gradient(circle at center, ${accent}38 0%, rgba(10,12,18,0.92) 72%)`,
          }}
        >
          <span className="text-[11.5px] font-black text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)] line-clamp-1">
            {text.trim() || 'الجزء الأول'}
          </span>
          {(subText || '').trim() && (
            <span className="text-[9px] font-bold mt-0.5 line-clamp-1" style={{ color: accent }}>
              {subText}
            </span>
          )}
        </div>
      );

    case 'follow-button':
      return (
        <div
          className={`flex items-center gap-1 rounded-full bg-[#0E1118]/95 border px-1.5 py-1 shadow-lg max-w-[96%] ${scaleCls}`}
          style={{ borderColor: `${accent}88` }}
        >
          <span
            className="w-4.5 h-4.5 rounded-full flex items-center justify-center text-[8px] font-black shrink-0"
            style={{ backgroundColor: accent, color: onAccent }}
          >
            ●
          </span>
          <span dir="ltr" className="text-[7.5px] font-bold text-white/95 truncate max-w-[40px]">
            {text.trim() || '@user'}
          </span>
          <span
            className="px-1.5 py-0.5 rounded-full text-[7.5px] font-extrabold shrink-0"
            style={{ backgroundColor: accent, color: onAccent }}
          >
            ✓ {(subText || 'متابع').trim()}
          </span>
        </div>
      );

    case 'number-counter':
      return (
        <div className={`flex flex-col items-center justify-center text-center px-1 ${scaleCls}`}>
          <span
            dir="ltr"
            className="text-xl font-black leading-none tracking-tight"
            style={{ color: accent, textShadow: `0 0 12px ${accent}55` }}
          >
            {text.trim() || '100%'}
          </span>
          {(subText || '').trim() && (
            <span className="mt-1 text-[8px] font-bold text-white/90 line-clamp-1">
              {subText}
            </span>
          )}
        </div>
      );

    case 'check-list': {
      const lines = (extraLines && extraLines.length > 0
        ? extraLines
        : template.defaultExtraLines || ['خطوة أولى', 'خطوة ثانية', 'خطوة ثالثة']
      ).slice(0, 3);
      return (
        <div
          className={`w-[86%] rounded-lg bg-[#0D1017]/92 border p-1.5 flex flex-col gap-1 ${scaleCls}`}
          style={{ borderColor: `${accent}66` }}
        >
          <span className="text-[7.5px] font-extrabold text-center truncate" style={{ color: accent }}>
            {text.trim() || 'خطوات سريعة'}
          </span>
          {lines.map((ln, idx) => (
            <div key={idx} className="flex items-center gap-1 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full flex items-center justify-center text-[6px] font-black shrink-0"
                style={{ backgroundColor: accent, color: onAccent }}
              >
                ✓
              </span>
              <span className="text-[7px] font-semibold text-white/90 truncate">
                {ln || `نقطة ${idx + 1}`}
              </span>
            </div>
          ))}
        </div>
      );
    }

    case 'chat-bubble':
      return (
        <div className={`relative w-[88%] ${scaleCls}`}>
          <div
            className="rounded-xl bg-[#12151F]/95 border px-2 py-1.5 shadow-md"
            style={{ borderColor: accent }}
          >
            <p className="text-[8px] font-bold text-white leading-snug line-clamp-2 text-center">
              {text.trim() || 'أحسنت! هل يمكنك شرح التفاصيل؟'}
            </p>
            {(subText || '').trim() && (
              <div className="mt-0.5 text-end text-[6.5px] font-bold" style={{ color: accent }}>
                ✓✓ {subText}
              </div>
            )}
          </div>
          <span
            className="absolute -bottom-1 right-2.5 w-2 h-2 rotate-45 bg-[#12151F] border-r border-b"
            style={{ borderColor: accent }}
          />
        </div>
      );
  }
}

export function MotionTemplatesSheet({
  open,
  locale,
  currentTime,
  motionGraphics,
  onClose,
  onAddMotionGraphic,
  onDeleteMotionGraphic,
  onSeek,
  onSelectAiPreset,
}: MotionTemplatesSheetProps) {
  const isAr = locale === 'ar';
  const [panelMode, setPanelMode] = useState<'presets' | 'motion'>(
    onSelectAiPreset ? 'presets' : 'motion'
  );
  const [category, setCategory] = useState<MotionTemplateCategoryId>('all');
  const [editingTemplate, setEditingTemplate] = useState<MotionTemplateDef | null>(null);
  const [draftText, setDraftText] = useState('');
  const [draftSubText, setDraftSubText] = useState('');
  const [draftLines, setDraftLines] = useState<string[]>(['', '', '']);
  const [draftColor, setDraftColor] = useState('#4FD1C5');
  const [draftDuration, setDraftDuration] = useState(3.0);

  const filteredTemplates = useMemo(() => {
    if (category === 'all') return MOTION_GRAPHICS_TEMPLATES;
    return MOTION_GRAPHICS_TEMPLATES.filter((t) => t.category === category);
  }, [category]);

  if (!open) return null;

  const openCustomizer = (tpl: MotionTemplateDef) => {
    setEditingTemplate(tpl);
    setDraftText(tpl.defaultText);
    setDraftSubText(tpl.defaultSubText || '');
    setDraftLines(
      tpl.defaultExtraLines ? [...tpl.defaultExtraLines] : ['حدد فكرة واضحة', 'سجّل بإضاءة جيدة', 'انشر باستمرار']
    );
    setDraftColor(tpl.defaultColor);
    setDraftDuration(tpl.defaultDuration);
    previewCaptionSfx(tpl.sfxId, 0.8);
  };

  const handleInsert = () => {
    if (!editingTemplate) return;
    const cleanText = draftText.trim() || editingTemplate.defaultText;
    const cleanSub = draftSubText.trim() || undefined;
    const cleanLines =
      editingTemplate.id === 'check-list'
        ? draftLines.map((l) => l.trim()).filter(Boolean)
        : undefined;

    previewCaptionSfx(editingTemplate.sfxId, 0.95);
    onAddMotionGraphic({
      templateId: editingTemplate.id,
      text: cleanText,
      subText: cleanSub,
      extraLines: cleanLines && cleanLines.length > 0 ? cleanLines : undefined,
      accentColor: draftColor,
      duration: draftDuration,
      sfxId: editingTemplate.sfxId,
    });
    setEditingTemplate(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 bg-[#11131A] border-t border-white/12 rounded-t-3xl shadow-[0_-16px_50px_rgba(0,0,0,0.88)] flex flex-col max-h-[78dvh] overflow-hidden"
      role="dialog"
      aria-modal="false"
      aria-label={isAr ? 'قوالب موشن جرافيكس جاهزة' : 'Ready Motion Graphics Templates'}
    >
      {/* Drag Handle */}
      <div className="shrink-0 pt-2 pb-1 flex justify-center">
        <span className="w-10 h-1 rounded-full bg-white/15" />
      </div>

      {/* Header */}
      <div className="shrink-0 px-4 pb-2.5 flex items-center justify-between gap-2 border-b border-white/[0.06]">
        <div className="flex items-center gap-2 min-w-0">
          {editingTemplate && (
            <button
              type="button"
              onClick={() => setEditingTemplate(null)}
              className="w-8.5 h-8.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-white flex items-center justify-center shrink-0"
              aria-label={isAr ? 'رجوع للقوالب' : 'Back to templates'}
            >
              <ChevronRight className={`w-4.5 h-4.5 ${isAr ? '' : 'rotate-180'}`} />
            </button>
          )}
          <div className="min-w-0">
            <h2 className="text-[15px] font-extrabold text-white leading-tight truncate">
              {editingTemplate
                ? editingTemplate.nameAr
                : panelMode === 'presets'
                  ? isAr
                    ? `مكتبة قوالب المونتاج (${AI_EDIT_PRESETS.length})`
                    : `Pro Video Templates (${AI_EDIT_PRESETS.length})`
                  : isAr
                    ? 'قوالب موشن جرافيكس جاهزة'
                    : 'Motion Graphics Templates'}
            </h2>
            <p className="text-[11px] text-[#98A0B3] truncate mt-0.5">
              {editingTemplate
                ? isAr
                  ? 'عدّل النص واللون ثم أضفه عند موضع المؤشر'
                  : 'Customize text & color, then insert at playhead'
                : panelMode === 'presets'
                  ? isAr
                    ? 'ابحث واختر قالباً متكاملاً (ترجمة + حركة + لون + انتقالات + موسيقى)'
                    : 'Search & apply complete templates (captions, motion, color, transitions & music)'
                  : isAr
                    ? 'اختر قالباً، وعدّل النص واللون مجاناً'
                    : 'Pick a template and customize text & color'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div
            dir="ltr"
            className="h-8 px-2.5 rounded-full bg-[#181B24] border border-white/10 text-[11px] font-mono tabular-nums text-[#E2C275] flex items-center gap-1"
            title={isAr ? 'زمن الإدراج الحالي على الخط الزمني' : 'Current insertion time'}
          >
            <MapPin className="w-3 h-3 shrink-0" />
            <span>{formatPinTime(currentTime)}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-[#C5CBD9] hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {editingTemplate ? (
        /* Quick Customization View */
        <div className="flex-1 min-h-0 overflow-y-auto studio-scroll px-4 py-3 space-y-3 pb-safe">
          {/* Live Visual Preview Box */}
          <div className="relative h-28 w-full rounded-2xl bg-[#181B24] border border-white/10 flex items-center justify-center overflow-hidden">
            <div
              aria-hidden="true"
              className="w-24 h-24 rounded-full blur-2xl opacity-35 pointer-events-none absolute"
              style={{ backgroundColor: draftColor }}
            />
            <div
              aria-hidden="true"
              className="w-24 h-28 rounded-full bg-[#090A0F]/65 absolute pointer-events-none"
            />
            <div className="relative z-10 w-full h-full flex items-center justify-center px-4">
              <TemplateMiniPreview
                template={editingTemplate}
                accent={draftColor}
                text={draftText}
                subText={draftSubText}
                extraLines={draftLines}
                large
              />
            </div>
            <button
              type="button"
              onClick={() => previewCaptionSfx(editingTemplate.sfxId, 0.95)}
              className="absolute bottom-2 left-2 z-20 h-7 px-2.5 rounded-full bg-black/55 hover:bg-black/75 border border-white/15 text-[10px] font-bold text-[#E2C275] flex items-center gap-1"
            >
              <Volume2 className="w-3 h-3" />
              <span>{isAr ? 'معاينة الصوت' : 'SFX'}</span>
            </button>
          </div>

          {/* Primary Text Field */}
          <div className="space-y-1">
            <label className="block text-[11px] font-bold text-[#98A0B3]">
              {editingTemplate.textLabelAr}
            </label>
            <input
              type="text"
              dir={editingTemplate.id === 'follow-button' || editingTemplate.id === 'number-counter' ? 'ltr' : 'auto'}
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              placeholder={editingTemplate.defaultText}
              className="w-full h-10.5 px-3.5 rounded-2xl bg-[#15171F] border border-white/10 focus:border-[#E2C275]/75 focus:outline-none text-sm text-white placeholder:text-[#6E768A]"
            />
          </div>

          {/* Optional Sub-text Field */}
          {editingTemplate.subTextLabelAr && (
            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-[#98A0B3]">
                {editingTemplate.subTextLabelAr}
              </label>
              <input
                type="text"
                dir={editingTemplate.id === 'chapter-start' ? 'ltr' : 'auto'}
                value={draftSubText}
                onChange={(e) => setDraftSubText(e.target.value)}
                placeholder={editingTemplate.defaultSubText || ''}
                className="w-full h-10 px-3.5 rounded-2xl bg-[#15171F] border border-white/10 focus:border-[#E2C275]/75 focus:outline-none text-sm text-white placeholder:text-[#6E768A]"
              />
            </div>
          )}

          {/* Optional 3 Checklist Lines */}
          {editingTemplate.id === 'check-list' && (
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-[#98A0B3]">
                {isAr ? 'عناصر القائمة' : 'List Items'}
              </label>
              {draftLines.map((ln, idx) => (
                <input
                  key={idx}
                  type="text"
                  dir="auto"
                  value={ln}
                  onChange={(e) => {
                    const copy = [...draftLines];
                    copy[idx] = e.target.value;
                    setDraftLines(copy);
                  }}
                  placeholder={`${isAr ? 'النقطة' : 'Item'} ${idx + 1}`}
                  className="w-full h-9.5 px-3.5 rounded-xl bg-[#15171F] border border-white/10 focus:border-[#E2C275]/75 focus:outline-none text-xs text-white placeholder:text-[#6E768A]"
                />
              ))}
            </div>
          )}

          {/* Accent Color Picker */}
          <div className="space-y-1.5">
            <span className="block text-[11px] font-bold text-[#98A0B3]">
              {isAr ? 'لون التمييز الأساسي' : 'Accent Color'}
            </span>
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {MOTION_ACCENT_SWATCHES.map((sw) => {
                const selected = draftColor.toLowerCase() === sw.color.toLowerCase();
                return (
                  <button
                    key={sw.color}
                    type="button"
                    onClick={() => setDraftColor(sw.color)}
                    title={sw.labelAr}
                    aria-label={sw.labelAr}
                    className={`w-8.5 h-8.5 rounded-full flex items-center justify-center shrink-0 transition-transform ${
                      selected ? 'ring-2 ring-white ring-offset-2 ring-offset-[#11131A] scale-105' : 'border border-white/20'
                    }`}
                    style={{ backgroundColor: sw.color }}
                  >
                    {selected && (
                      <Check
                        className="w-4 h-4 stroke-[3]"
                        style={{ color: getContrastOnAccent(sw.color) }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Duration Picker */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[#98A0B3] shrink-0">
              {isAr ? 'مدة الظهور' : 'Duration'}
            </span>
            <div className="flex items-center gap-1.5">
              {DURATION_OPTIONS.map((sec) => {
                const active = Math.abs(draftDuration - sec) < 0.05;
                return (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setDraftDuration(sec)}
                    className={`h-8 px-3 rounded-xl text-[11px] font-bold font-mono tabular-nums transition-colors ${
                      active
                        ? 'bg-white text-[#090A0F]'
                        : 'bg-[#181B24] text-[#C5CBD9] hover:text-white border border-white/8'
                    }`}
                  >
                    {sec.toFixed(1)}{isAr ? 'ث' : 's'}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary Insert CTA */}
          <button
            type="button"
            onClick={handleInsert}
            className="w-full h-11.5 rounded-2xl bg-[#E2C275] hover:bg-[#ECD08B] text-[#090A0F] font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#E2C275]/20 active:scale-[0.99] transition-all"
          >
            <Plus className="w-4.5 h-4.5 stroke-[2.6]" />
            <span>{isAr ? 'أضف إلى الفيديو' : 'Add to Video'}</span>
          </button>
        </div>
      ) : panelMode === 'presets' && onSelectAiPreset ? (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {/* Switcher Tabs: 60 Pro Templates vs Motion Graphics */}
          <div className="shrink-0 px-4 pt-2.5 pb-2 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPanelMode('presets')}
              className="flex-1 h-9 rounded-xl bg-[#E2C275] text-[#090A0F] text-xs font-extrabold transition-colors whitespace-nowrap"
            >
              {isAr
                ? `قوالب المونتاج والترجمة (${AI_EDIT_PRESETS.length})`
                : `Pro Templates (${AI_EDIT_PRESETS.length})`}
            </button>
            <button
              type="button"
              onClick={() => setPanelMode('motion')}
              className="flex-1 h-9 rounded-xl bg-[#181B24] border border-white/10 text-[#C5CBD9] hover:text-white text-xs font-bold transition-colors whitespace-nowrap"
            >
              {isAr ? 'موشن جرافيكس وعناوين' : 'Motion Graphics'}
            </button>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto studio-scroll px-4 pb-5">
            <AiPresetGallery
              locale={locale}
              onSelectPreset={(preset) => {
                onSelectAiPreset(preset);
                onClose();
              }}
            />
          </div>
        </div>
      ) : (
        /* Grid Gallery View */
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {onSelectAiPreset && (
            <div className="shrink-0 px-4 pt-2.5 pb-1 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPanelMode('presets')}
                className="flex-1 h-9 rounded-xl bg-[#181B24] border border-white/10 text-[#C5CBD9] hover:text-white text-xs font-bold transition-colors whitespace-nowrap"
              >
                {isAr
                  ? `قوالب المونتاج والترجمة (${AI_EDIT_PRESETS.length})`
                  : `Pro Templates (${AI_EDIT_PRESETS.length})`}
              </button>
              <button
                type="button"
                onClick={() => setPanelMode('motion')}
                className="flex-1 h-9 rounded-xl bg-[#E2C275] text-[#090A0F] text-xs font-extrabold transition-colors whitespace-nowrap"
              >
                {isAr ? 'موشن جرافيكس وعناوين' : 'Motion Graphics'}
              </button>
            </div>
          )}
          {/* Horizontal Filter Chips */}
          <div className="shrink-0 px-4 py-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {MOTION_TEMPLATE_CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`h-8 px-3.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-white text-[#090A0F] shadow-sm'
                      : 'bg-[#181B24] text-[#C5CBD9] hover:text-white border border-white/8'
                  }`}
                >
                  {cat.labelAr}
                </button>
              );
            })}
          </div>

          {/* Existing Placed Motion Graphics Quick Bar */}
          {motionGraphics.length > 0 && (
            <div className="shrink-0 px-4 pb-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <span className="text-[10px] font-bold text-[#98A0B3] shrink-0">
                {isAr ? 'المضافة:' : 'Added:'}
              </span>
              {motionGraphics.map((mg) => (
                <div
                  key={mg.id}
                  className="h-7 px-2 rounded-full bg-[#181B24] border border-white/10 flex items-center gap-1.5 shrink-0"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSeek(mg.start + 0.05);
                      if (mg.sfxId) previewCaptionSfx(mg.sfxId, 0.8);
                    }}
                    className="flex items-center gap-1 text-[10.5px] font-bold text-white hover:text-[#E2C275]"
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: mg.accentColor }}
                    />
                    <span className="truncate max-w-[90px]">{mg.text}</span>
                    <span dir="ltr" className="text-[9.5px] font-mono text-[#98A0B3]">
                      {formatPinTime(mg.start)}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteMotionGraphic(mg.id)}
                    aria-label={isAr ? 'حذف القالب' : 'Delete motion graphic'}
                    className="text-[#98A0B3] hover:text-red-400"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* 3-Column Scrollable Template Cards Grid */}
          <div className="flex-1 min-h-0 overflow-y-auto studio-scroll px-4 pb-4 pb-safe">
            <div className="grid grid-cols-3 gap-2.5">
              {filteredTemplates.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => openCustomizer(tpl)}
                  className="group flex flex-col gap-1.5 text-center active:scale-[0.97] transition-transform"
                >
                  <div className="relative aspect-square w-full rounded-2xl bg-[#181B24] border border-white/8 group-hover:border-[#E2C275]/60 overflow-hidden flex items-center justify-center p-1.5 transition-colors">
                    {/* Subtle soft dark silhouette backdrop matching reference screenshot */}
                    {!tpl.fullScreenBadge && (
                      <div
                        aria-hidden="true"
                        className="absolute inset-x-[22%] top-[14%] bottom-[8%] rounded-full pointer-events-none"
                        style={{
                          background:
                            'radial-gradient(ellipse at center, rgba(5,6,10,0.85) 0%, rgba(12,14,20,0.35) 68%, transparent 100%)',
                        }}
                      />
                    )}

                    {/* Top-corner badge for full-screen title card */}
                    {tpl.fullScreenBadge && (
                      <span className="absolute top-1.5 left-1.5 z-20 px-1.5 py-0.5 rounded-md bg-black/70 border border-white/15 text-[8px] font-bold text-[#E2C275]">
                        {isAr ? 'ملء الشاشة' : 'Full'}
                      </span>
                    )}

                    <div className="relative z-10 w-full h-full flex items-center justify-center">
                      <TemplateMiniPreview
                        template={tpl}
                        accent={tpl.defaultColor}
                        text={tpl.defaultText}
                        subText={tpl.defaultSubText}
                        extraLines={tpl.defaultExtraLines}
                      />
                    </div>
                  </div>
                  <span className="text-[11px] font-bold text-[#D6DCE8] group-hover:text-white leading-tight line-clamp-1">
                    {tpl.nameAr}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

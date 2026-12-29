import React, { useEffect, useState } from 'react';
import {
  Activity,
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  Sparkles,
  Subtitles,
} from 'lucide-react';
import {
  CaptionItem,
  CaptionSfxType,
  CaptionStyleId,
  Locale,
} from '../types/editor';
import { previewCaptionSfx } from '../utils/captionSfx';

export interface TextStyleOption {
  id: string;
  labelAr: string;
  labelEn: string;
  styleId: CaptionStyleId;
  color: string;
  highlightColor: string;
  sfxId?: CaptionSfxType;
}

export const TEXT_PANEL_STYLES: TextStyleOption[] = [
  {
    id: 'pop',
    labelAr: 'بوب',
    labelEn: 'Pop',
    styleId: 'bold-pop',
    color: '#FFFFFF',
    highlightColor: '#FACC15',
    sfxId: 'soft-pop',
  },
  {
    id: 'slide-up',
    labelAr: 'صاعد',
    labelEn: 'Slide Up',
    styleId: 'cinema',
    color: '#FFFFFF',
    highlightColor: '#FFFFFF',
  },
  {
    id: 'typewriter',
    labelAr: 'آلة كاتبة',
    labelEn: 'Typewriter',
    styleId: 'modern-pill',
    color: '#FFFFFF',
    highlightColor: '#2DD4BF',
    sfxId: 'typewriter',
  },
  {
    id: 'box',
    labelAr: 'صندوق',
    labelEn: 'Box',
    styleId: 'neon-green',
    color: '#090A0F',
    highlightColor: '#4ADE80',
    sfxId: 'soft-pop',
  },
  {
    id: 'underline',
    labelAr: 'خط سفلي',
    labelEn: 'Underline',
    styleId: 'lower-third',
    color: '#FFFFFF',
    highlightColor: '#2DD4BF',
    sfxId: 'swoosh',
  },
  {
    id: 'neon',
    labelAr: 'نيون متوهج',
    labelEn: 'Neon',
    styleId: 'neon-glow',
    color: '#FFFFFF',
    highlightColor: '#A855F7',
    sfxId: 'whoosh',
  },
  {
    id: 'gold',
    labelAr: 'ذهبي فاخر',
    labelEn: 'Gold',
    styleId: 'luxury-gold',
    color: '#E2C275',
    highlightColor: '#E2C275',
    sfxId: 'ding',
  },
  {
    id: 'cinematic',
    labelAr: 'سينمائي',
    labelEn: 'Cinematic',
    styleId: 'frosted-glass',
    color: '#FFFFFF',
    highlightColor: '#E2C275',
  },
];

const POSITION_PRESETS = [
  { id: 'top', labelAr: 'أعلى', labelEn: 'Top', y: 18 },
  { id: 'upper-mid', labelAr: 'أعلى الوسط', labelEn: 'Upper', y: 34 },
  { id: 'mid', labelAr: 'الوسط', labelEn: 'Center', y: 50 },
  { id: 'lower-mid', labelAr: 'أسفل الوسط', labelEn: 'Lower', y: 68 },
  { id: 'bottom', labelAr: 'أسفل', labelEn: 'Bottom', y: 84 },
];

interface MotionTitleTemplate {
  id: string;
  titleAr: string;
  sampleText: string;
  styleId: CaptionStyleId;
  color: string;
  highlightColor: string;
  positionY: number;
  fontScale: number;
  sfxId?: CaptionSfxType;
}

const MOTION_TITLE_TEMPLATES: MotionTitleTemplate[] = [
  {
    id: 'gold-opener',
    titleAr: 'عنوان افتتاحي ذهبي',
    sampleText: 'أبرز لحظات اليوم',
    styleId: 'luxury-gold',
    color: '#E2C275',
    highlightColor: '#E2C275',
    positionY: 48,
    fontScale: 1.25,
    sfxId: 'ding',
  },
  {
    id: 'breaking-alert',
    titleAr: 'خبر عاجل متوهج',
    sampleText: 'تفاصيل حصرية الآن',
    styleId: 'breaking-red',
    color: '#FFFFFF',
    highlightColor: '#EF4444',
    positionY: 22,
    fontScale: 1.15,
    sfxId: 'sub-thump',
  },
  {
    id: 'neon-hook',
    titleAr: 'سؤال تفاعلي نيون',
    sampleText: 'ما رأيك في هذا؟',
    styleId: 'neon-glow',
    color: '#FFFFFF',
    highlightColor: '#A855F7',
    positionY: 50,
    fontScale: 1.15,
    sfxId: 'whoosh',
  },
  {
    id: 'follow-cta',
    titleAr: 'بطاقة متابعة فاخرة',
    sampleText: 'تابعنا للمزيد',
    styleId: 'white-pill',
    color: '#090A0F',
    highlightColor: '#FFFFFF',
    positionY: 80,
    fontScale: 1.05,
    sfxId: 'bubble-pop',
  },
  {
    id: 'stat-highlight',
    titleAr: 'إحصائية بارزة',
    sampleText: 'أكثر من ١٠٠ ألف مشاهدة',
    styleId: 'bold-pop',
    color: '#FFFFFF',
    highlightColor: '#FACC15',
    positionY: 50,
    fontScale: 1.2,
    sfxId: 'soft-pop',
  },
  {
    id: 'cinema-quote',
    titleAr: 'اقتباس سينمائي',
    sampleText: 'البداية دائماً تصنع الفارق',
    styleId: 'cinema',
    color: '#FFFFFF',
    highlightColor: '#E2C275',
    positionY: 74,
    fontScale: 1.1,
  },
];

interface TextPanelSheetProps {
  open: boolean;
  locale: Locale;
  selectedCaption: CaptionItem | null;
  onClose: () => void;
  onAddCustomCaption: (payload: {
    text: string;
    style: CaptionStyleId;
    color: string;
    highlightColor: string;
    positionY: number;
    fontScale?: number;
    sfxId?: CaptionSfxType;
  }) => void;
  onUpdateCaption: (id: string, patch: Partial<CaptionItem>) => void;
  onApplyStyleAll: (
    style: CaptionStyleId,
    highlightColor: string,
    color: string,
    positionY?: number
  ) => void;
  onOpenAutoCaptions: () => void;
  onOpenFullStyles: () => void;
  onOpenMotionTemplates?: () => void;
}

export function TextPanelSheet({
  open,
  locale,
  selectedCaption,
  onClose,
  onAddCustomCaption,
  onUpdateCaption,
  onApplyStyleAll,
  onOpenAutoCaptions,
  onOpenFullStyles,
  onOpenMotionTemplates,
}: TextPanelSheetProps) {
  const isAr = locale === 'ar';
  const [text, setText] = useState('');
  const [selectedStyleKey, setSelectedStyleKey] = useState<string>('pop');
  const [posY, setPosY] = useState<number>(50); // Default: الوسط (Center)
  const [applyScope, setApplyScope] = useState<'single' | 'all'>('single');
  const [editingMode, setEditingMode] = useState<boolean>(false);
  const [showMotionLibrary, setShowMotionLibrary] = useState<boolean>(false);

  useEffect(() => {
    if (!open) return;
    setShowMotionLibrary(false);
    if (selectedCaption) {
      setText(selectedCaption.text);
      setPosY(selectedCaption.positionY ?? 50);
      setEditingMode(true);
      const effStyle = selectedCaption.templateId || selectedCaption.style;
      const matched = TEXT_PANEL_STYLES.find((o) => o.styleId === effStyle);
      if (matched) setSelectedStyleKey(matched.id);
    } else {
      setText('');
      setPosY(50);
      setEditingMode(false);
    }
  }, [open, selectedCaption?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) return null;

  const activeOpt =
    TEXT_PANEL_STYLES.find((o) => o.id === selectedStyleKey) || TEXT_PANEL_STYLES[0];
  const isEditingExisting = Boolean(editingMode && selectedCaption);

  const handleSelectStyle = (opt: TextStyleOption) => {
    setSelectedStyleKey(opt.id);
    if (opt.sfxId) {
      previewCaptionSfx(opt.sfxId, 0.9);
    }
    if (applyScope === 'all') {
      onApplyStyleAll(opt.styleId, opt.highlightColor, opt.color);
    } else if (isEditingExisting && selectedCaption) {
      onUpdateCaption(selectedCaption.id, {
        style: opt.styleId,
        templateId: opt.styleId,
        color: opt.color,
        highlightColor: opt.highlightColor,
        ...(opt.sfxId ? { sfxId: opt.sfxId } : {}),
      });
    }
  };

  const handleSelectPos = (nextY: number) => {
    setPosY(nextY);
    if (applyScope === 'all') {
      onApplyStyleAll(activeOpt.styleId, activeOpt.highlightColor, activeOpt.color, nextY);
    } else if (isEditingExisting && selectedCaption) {
      onUpdateCaption(selectedCaption.id, { positionY: nextY });
    }
  };

  const handlePrimarySubmit = () => {
    const clean = text.trim();
    if (!clean) return;

    if (isEditingExisting && selectedCaption) {
      onUpdateCaption(selectedCaption.id, {
        text: clean,
        style: activeOpt.styleId,
        templateId: activeOpt.styleId,
        color: activeOpt.color,
        highlightColor: activeOpt.highlightColor,
        positionY: posY,
        ...(activeOpt.sfxId ? { sfxId: activeOpt.sfxId } : {}),
      });
      if (applyScope === 'all') {
        onApplyStyleAll(activeOpt.styleId, activeOpt.highlightColor, activeOpt.color, posY);
      }
      onClose();
      return;
    }

    onAddCustomCaption({
      text: clean,
      style: activeOpt.styleId,
      color: activeOpt.color,
      highlightColor: activeOpt.highlightColor,
      positionY: posY,
      sfxId: activeOpt.sfxId,
    });
    if (applyScope === 'all') {
      onApplyStyleAll(activeOpt.styleId, activeOpt.highlightColor, activeOpt.color, posY);
    }
    setText('');
    onClose();
  };

  const renderStyleMiniPreview = (opt: TextStyleOption) => {
    const sample = isAr ? 'أسهل طريقة' : 'Easy Way';
    switch (opt.id) {
      case 'pop':
        return (
          <span className="text-[12.5px] font-black text-white tracking-tight drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
            {sample}
          </span>
        );
      case 'slide-up':
        return (
          <span className="text-[12px] font-bold text-white/95 translate-y-[0.5px]">
            {sample}
          </span>
        );
      case 'typewriter':
        return (
          <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-white bg-black/50 px-1.5 py-0.5 rounded">
            <span>{sample}</span>
            <span className="w-[1.5px] h-3.5 bg-[#4FD1C5] animate-pulse" />
          </span>
        );
      case 'box':
        return (
          <span className="text-[11px] font-extrabold text-[#090A0F] bg-[#4ADE80] px-2 py-0.5 rounded-md shadow-sm">
            {sample}
          </span>
        );
      case 'underline':
        return (
          <span className="text-[11.5px] font-extrabold text-white relative pb-0.5">
            {sample}
            <span className="block h-[2.5px] w-full rounded-full bg-[#2DD4BF] mt-0.5" />
          </span>
        );
      case 'neon':
        return (
          <span
            className="text-[11.5px] font-extrabold text-white"
            style={{ textShadow: '0 0 8px #A855F7, 0 0 16px #A855F7' }}
          >
            {sample}
          </span>
        );
      case 'gold':
        return (
          <span
            className="text-[11.5px] font-black text-[#E2C275]"
            style={{ textShadow: '0 2px 6px rgba(0,0,0,0.9)' }}
          >
            {sample}
          </span>
        );
      default:
        return (
          <span className="text-[11px] font-semibold text-white/90 bg-white/10 backdrop-blur px-2 py-0.5 rounded-full border border-white/15">
            {sample}
          </span>
        );
    }
  };

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 bg-[#11131A] border-t border-white/12 rounded-t-3xl shadow-[0_-14px_45px_rgba(0,0,0,0.85)] flex flex-col max-h-[72dvh] overflow-hidden"
      role="dialog"
      aria-modal="false"
      aria-label={isAr ? 'لوحة إضافة وتعديل النص' : 'Text Panel'}
    >
      {/* Top Header */}
      <div className="shrink-0 px-4 pt-2 pb-2.5 flex items-center justify-between gap-2 border-b border-white/[0.06]">
        {/* Right (RTL start): Gold [T] icon + Title "نص" */}
        <div className="flex items-center gap-2.5 min-w-0">
          {showMotionLibrary ? (
            <button
              type="button"
              onClick={() => setShowMotionLibrary(false)}
              className="w-8.5 h-8.5 rounded-xl bg-white/6 hover:bg-white/12 text-white flex items-center justify-center"
              aria-label={isAr ? 'رجوع' : 'Back'}
            >
              <ChevronRight className="w-4.5 h-4.5" />
            </button>
          ) : (
            <span className="w-9 h-9 rounded-xl bg-[#252014] border border-[#E2C275]/35 text-[#E2C275] font-black text-base flex items-center justify-center shrink-0">
              T
            </span>
          )}
          <div className="min-w-0">
            <h2 className="text-base font-extrabold text-white leading-tight truncate">
              {showMotionLibrary
                ? isAr
                  ? 'عناوين متحركة جاهزة'
                  : 'Animated Titles'
                : isAr
                  ? 'نص'
                  : 'Text'}
            </h2>
          </div>
          {!showMotionLibrary && selectedCaption && (
            <div className="flex items-center gap-1 ms-1">
              <button
                type="button"
                onClick={() => {
                  if (editingMode) {
                    setEditingMode(false);
                    setText('');
                    setPosY(50);
                  } else {
                    setEditingMode(true);
                    setText(selectedCaption.text);
                    setPosY(selectedCaption.positionY ?? 50);
                  }
                }}
                className="px-2 py-0.5 rounded-lg bg-[#1A1E2A] border border-white/10 text-[10px] font-bold text-[#E2C275] hover:border-[#E2C275]/50 whitespace-nowrap"
              >
                {editingMode
                  ? isAr
                    ? '+ نص جديد'
                    : '+ New'
                  : isAr
                    ? 'تعديل المحدد'
                    : 'Edit Selected'}
              </button>
            </div>
          )}
        </div>

        {/* Left (RTL end): Dark Gold Checkmark Confirm/Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label={isAr ? 'تأكيد وإغلاق' : 'Done'}
          className="w-9 h-9 rounded-xl bg-[#252014] hover:bg-[#332B19] border border-[#E2C275]/35 text-[#E2C275] flex items-center justify-center transition-colors shrink-0"
        >
          <Check className="w-4.5 h-4.5 stroke-[2.5]" />
        </button>
      </div>

      {showMotionLibrary ? (
        /* In-Sheet Motion Graphics Title Templates Library */
        <div className="flex-1 min-h-0 overflow-y-auto studio-scroll px-4 py-3.5 pb-safe space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs text-[#98A0B3]">
            <span>
              {isAr
                ? 'اضغط على أي قالب لإدراجه فوراً عند موضع المؤشر الحالي'
                : 'Tap any template to insert instantly at playhead'}
            </span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenFullStyles();
              }}
              className="text-[11px] font-bold text-[#E2C275] hover:underline whitespace-nowrap shrink-0"
            >
              {isAr ? 'كل القوالب (12)' : 'All (12)'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {MOTION_TITLE_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => {
                  if (tpl.sfxId) previewCaptionSfx(tpl.sfxId, 0.9);
                  onAddCustomCaption({
                    text: tpl.sampleText,
                    style: tpl.styleId,
                    color: tpl.color,
                    highlightColor: tpl.highlightColor,
                    positionY: tpl.positionY,
                    fontScale: tpl.fontScale,
                    sfxId: tpl.sfxId,
                  });
                  onClose();
                }}
                className="p-2.5 rounded-2xl bg-[#15171F] hover:bg-[#1C202B] border border-white/10 hover:border-[#E2C275]/55 flex flex-col gap-2 text-start transition-all active:scale-[0.98]"
              >
                <div className="h-14 w-full rounded-xl bg-[#090A0F] border border-white/5 flex items-center justify-center px-2 overflow-hidden">
                  <span
                    className="text-xs font-extrabold truncate"
                    style={{
                      color:
                        tpl.styleId === 'white-pill'
                          ? '#090A0F'
                          : tpl.styleId === 'luxury-gold'
                            ? '#E2C275'
                            : '#FFFFFF',
                      backgroundColor:
                        tpl.styleId === 'white-pill'
                          ? '#FFFFFF'
                          : tpl.styleId === 'breaking-red'
                            ? '#DC2626'
                            : tpl.styleId === 'bold-pop'
                              ? '#FACC15'
                              : 'transparent',
                      padding:
                        tpl.styleId === 'white-pill' ||
                        tpl.styleId === 'breaking-red' ||
                        tpl.styleId === 'bold-pop'
                          ? '3px 8px'
                          : undefined,
                      borderRadius: '8px',
                      textShadow:
                        tpl.styleId === 'neon-glow'
                          ? '0 0 10px #A855F7, 0 0 18px #A855F7'
                          : undefined,
                      ...(tpl.styleId === 'bold-pop' ? { color: '#090A0F' } : {}),
                    }}
                  >
                    {tpl.sampleText}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-1 px-0.5">
                  <span className="text-[11px] font-bold text-[#F1F5F9] truncate">
                    {tpl.titleAr}
                  </span>
                  <Sparkles className="w-3 h-3 text-[#E2C275] shrink-0" />
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : (
        /* Main Screenshot-Matched Text Sheet Body */
        <div className="flex-1 min-h-0 overflow-y-auto studio-scroll px-4 py-3 space-y-3 pb-safe">
          {/* 1. Dark Text Input Box (#15171F) */}
          <input
            type="text"
            dir="auto"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && text.trim()) {
                e.preventDefault();
                handlePrimarySubmit();
              }
            }}
            placeholder={isAr ? 'اكتب النص هنا...' : 'Type your text here...'}
            className="w-full h-11.5 px-4 rounded-2xl bg-[#15171F] border border-white/10 focus:border-[#E2C275]/75 focus:outline-none text-sm text-white placeholder:text-[#6E768A]"
          />

          {/* Scope Toggle (Single vs All) */}
          <div className="flex items-center justify-between gap-2 text-[10.5px]">
            <span className="text-[#8B949E] font-semibold">
              {isAr ? 'نمط الحركة والتصميم' : 'Style & Motion'}
            </span>
            <div className="inline-flex rounded-lg bg-[#15171F] border border-white/8 p-0.5">
              <button
                type="button"
                onClick={() => setApplyScope('single')}
                className={`px-2 py-0.5 rounded-md font-bold transition-colors ${
                  applyScope === 'single'
                    ? 'bg-[#E2C275] text-[#090A0F]'
                    : 'text-[#98A0B3] hover:text-white'
                }`}
              >
                {isAr ? 'هذا النص فقط' : 'This Only'}
              </button>
              <button
                type="button"
                onClick={() => setApplyScope('all')}
                className={`px-2 py-0.5 rounded-md font-bold transition-colors ${
                  applyScope === 'all'
                    ? 'bg-[#E2C275] text-[#090A0F]'
                    : 'text-[#98A0B3] hover:text-white'
                }`}
              >
                {isAr ? 'جميع الترجمات' : 'Apply All'}
              </button>
            </div>
          </div>

          {/* 2. Horizontal Scrollable Style/Motion Preview Strip */}
          <div className="flex items-start gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {TEXT_PANEL_STYLES.map((opt) => {
              const selected = selectedStyleKey === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectStyle(opt)}
                  className="flex flex-col items-center gap-1.5 shrink-0 group"
                >
                  <div
                    className={`w-[98px] h-[58px] rounded-2xl bg-[#191C26] flex items-center justify-center px-2 overflow-hidden transition-all ${
                      selected
                        ? 'border-2 border-white shadow-[0_0_0_1px_rgba(226,194,117,0.45)]'
                        : 'border border-white/8 hover:border-[#E2C275]/50'
                    }`}
                  >
                    {renderStyleMiniPreview(opt)}
                  </div>
                  <span
                    className={`text-[11px] font-bold whitespace-nowrap ${
                      selected ? 'text-white' : 'text-[#98A0B3] group-hover:text-white'
                    }`}
                  >
                    {isAr ? opt.labelAr : opt.labelEn}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 3. Five Horizontal Screen Position Buttons */}
          <div className="flex items-center justify-between gap-1.5 overflow-x-auto no-scrollbar">
            {POSITION_PRESETS.map((pos) => {
              const active = Math.abs(posY - pos.y) <= 7;
              return (
                <button
                  key={pos.id}
                  type="button"
                  onClick={() => handleSelectPos(pos.y)}
                  className={`flex-1 min-w-fit h-8.5 px-2.5 rounded-xl text-[11.5px] font-bold whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-white text-[#090A0F] shadow-sm'
                      : 'bg-[#191C26] text-[#C5CBD9] hover:text-white border border-white/8'
                  }`}
                >
                  {isAr ? pos.labelAr : pos.labelEn}
                </button>
              );
            })}
          </div>

          {/* 4. Primary Action Row: Gold "+ أضف النص" + Dark CC "ترجمة تلقائية" */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!text.trim()}
              onClick={handlePrimarySubmit}
              className={`flex-1 h-11 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-1.5 transition-all active:scale-[0.99] ${
                text.trim()
                  ? 'bg-[#E2C275] hover:bg-[#ECD08B] text-[#090A0F] shadow-lg shadow-[#E2C275]/20'
                  : 'bg-[#E2C275]/45 text-[#090A0F]/60 cursor-not-allowed'
              }`}
            >
              {isEditingExisting ? (
                <>
                  <Check className="w-4 h-4 stroke-[2.6]" />
                  <span>{isAr ? 'حفظ التعديل' : 'Save Changes'}</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4 stroke-[2.6]" />
                  <span>{isAr ? 'أضف النص' : 'Add Text'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAutoCaptions();
              }}
              className="h-11 px-3.5 rounded-2xl bg-[#1B1E28] hover:bg-[#242836] border border-white/10 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <Subtitles className="w-4 h-4 text-[#E2C275]" />
              <span>{isAr ? 'ترجمة تلقائية' : 'Auto CC'}</span>
            </button>
          </div>

          {/* 5. Bottom Full-Width "عناوين متحركة" Card */}
          <button
            type="button"
            onClick={() => {
              if (onOpenMotionTemplates) {
                onClose();
                onOpenMotionTemplates();
              } else {
                setShowMotionLibrary(true);
              }
            }}
            className="w-full px-3.5 py-2.5 rounded-2xl bg-[#15171F] hover:bg-[#1B1E28] border border-white/8 hover:border-[#EC4899]/40 flex items-center justify-between gap-3 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-[#2C1823] text-[#F472B6] flex items-center justify-center shrink-0">
                <Activity className="w-5 h-5" />
              </span>
              <div className="text-start min-w-0">
                <div className="text-sm font-extrabold text-white leading-tight truncate">
                  {isAr ? 'عناوين متحركة' : 'Animated Titles'}
                </div>
                <div className="text-[11px] text-[#98A0B3] truncate">
                  {isAr ? 'قوالب موشن جرافيكس جاهزة' : 'Ready motion graphics templates'}
                </div>
              </div>
            </div>
            <ChevronLeft className="w-4.5 h-4.5 text-[#8B949E] shrink-0" />
          </button>
        </div>
      )}
    </div>
  );
}

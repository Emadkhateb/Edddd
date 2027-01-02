import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Check,
  ChevronLeft,
  Plus,
  Sparkles,
  Subtitles,
  Type,
  Wand2,
} from 'lucide-react';
import {
  ARABIC_TEXT_TEMPLATES,
  ArabicTextTemplate,
  TEXT_ANIMATIONS,
  TEXT_TEMPLATE_CATEGORIES,
} from '../data/textTemplates';
import {
  CaptionItem,
  CaptionSfxType,
  CaptionStyleId,
  Locale,
  TextAnimationId,
  TextTemplateCategoryId,
} from '../types/editor';
import { previewCaptionSfx } from '../utils/captionSfx';

const POSITION_PRESETS = [
  { id: 'top', labelAr: '⬆️ أعلى الفيديو', labelEn: '⬆️ Top', y: 18 },
  { id: 'mid', labelAr: '⏺️ منتصف الفيديو', labelEn: '⏺️ Middle', y: 50 },
  { id: 'bottom', labelAr: '⬇️ أسفل الفيديو', labelEn: '⬇️ Bottom', y: 80 },
];

export interface CustomCaptionPayload {
  text: string;
  style: CaptionStyleId;
  color: string;
  highlightColor: string;
  positionY: number;
  fontScale?: number;
  sfxId?: CaptionSfxType;
  textTemplateId?: string;
  animationId?: TextAnimationId;
  animationSpeed?: number;
  fontFamily?: string;
}

interface TextPanelSheetProps {
  open: boolean;
  locale: Locale;
  selectedCaption: CaptionItem | null;
  onClose: () => void;
  onAddCustomCaption: (payload: CustomCaptionPayload) => void;
  onUpdateCaption: (id: string, patch: Partial<CaptionItem>) => void;
  onApplyStyleAll: (
    style: CaptionStyleId,
    highlightColor: string,
    color: string,
    positionY?: number,
    extra?: Partial<CaptionItem>
  ) => void;
  onOpenAutoCaptions: () => void;
  onOpenFullStyles: () => void;
  onOpenMotionTemplates?: () => void;
  wordPopAutoZoom?: boolean;
  onToggleWordPopAutoZoom?: (enabled: boolean) => void;
  onOpenEditorialNews?: () => void;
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
  onOpenMotionTemplates,
  wordPopAutoZoom = false,
  onToggleWordPopAutoZoom,
  onOpenEditorialNews,
}: TextPanelSheetProps) {
  const isAr = locale === 'ar';
  const [text, setText] = useState('');
  const [panelView, setPanelView] = useState<'templates' | 'animations'>('templates');
  const [category, setCategory] = useState<TextTemplateCategoryId>('all');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    ARABIC_TEXT_TEMPLATES[0].id
  );
  const [animationId, setAnimationId] = useState<TextAnimationId>('pop');
  const [animationSpeed, setAnimationSpeed] = useState<number>(1.0);
  const [posY, setPosY] = useState<number>(78);
  const [applyScope, setApplyScope] = useState<'single' | 'all'>('single');
  const [editingMode, setEditingMode] = useState<boolean>(false);

  useEffect(() => {
    if (!open) return;
    if (selectedCaption) {
      setText(selectedCaption.text);
      setPosY(selectedCaption.positionY ?? 78);
      setEditingMode(true);
      if (selectedCaption.textTemplateId) {
        setSelectedTemplateId(selectedCaption.textTemplateId);
      }
      if (selectedCaption.animationId) {
        setAnimationId(selectedCaption.animationId);
      }
      setAnimationSpeed(selectedCaption.animationSpeed ?? 1.0);
    } else {
      setText('');
      setPosY(78);
      setEditingMode(false);
    }
  }, [open, selectedCaption?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const filteredTemplates = useMemo(() => {
    if (category === 'all') return ARABIC_TEXT_TEMPLATES;
    return ARABIC_TEXT_TEMPLATES.filter((t) => t.category === category);
  }, [category]);

  if (!open) return null;

  const activeTemplate =
    ARABIC_TEXT_TEMPLATES.find((t) => t.id === selectedTemplateId) ||
    ARABIC_TEXT_TEMPLATES[0];
  const isEditingExisting = Boolean(editingMode && selectedCaption);
  const previewLabel = text.trim();

  const buildPatchFromTemplate = (
    tpl: ArabicTextTemplate,
    nextAnim?: TextAnimationId,
    nextSpeed?: number
  ): Partial<CaptionItem> => ({
    style: tpl.styleId,
    templateId: tpl.styleId,
    textTemplateId: tpl.id,
    color: tpl.color,
    highlightColor: tpl.highlightColor,
    fontFamily: tpl.fontFamily,
    fontScale: tpl.fontScale,
    animationId: nextAnim ?? tpl.defaultAnimation,
    animationSpeed: nextSpeed ?? animationSpeed,
    ...(tpl.sfxId ? { sfxId: tpl.sfxId } : {}),
  });

  const handleSelectTemplate = (tpl: ArabicTextTemplate) => {
    setSelectedTemplateId(tpl.id);
    setAnimationId(tpl.defaultAnimation);
    setPosY(tpl.positionY);
    if (tpl.sfxId) previewCaptionSfx(tpl.sfxId, 0.85);

    if (applyScope === 'all') {
      onApplyStyleAll(
        tpl.styleId,
        tpl.highlightColor,
        tpl.color,
        tpl.positionY,
        buildPatchFromTemplate(tpl, tpl.defaultAnimation, animationSpeed)
      );
    } else if (isEditingExisting && selectedCaption) {
      onUpdateCaption(selectedCaption.id, {
        ...buildPatchFromTemplate(tpl, tpl.defaultAnimation, animationSpeed),
        positionY: tpl.positionY,
      });
    }
  };

  const handleSelectAnimation = (nextAnim: TextAnimationId) => {
    setAnimationId(nextAnim);
    if (applyScope === 'all') {
      onApplyStyleAll(
        activeTemplate.styleId,
        activeTemplate.highlightColor,
        activeTemplate.color,
        undefined,
        { animationId: nextAnim, animationSpeed }
      );
    } else if (isEditingExisting && selectedCaption) {
      onUpdateCaption(selectedCaption.id, { animationId: nextAnim, animationSpeed });
    }
  };

  const handleSpeedChange = (nextSpeed: number) => {
    setAnimationSpeed(nextSpeed);
    if (applyScope === 'all') {
      onApplyStyleAll(
        activeTemplate.styleId,
        activeTemplate.highlightColor,
        activeTemplate.color,
        undefined,
        { animationId, animationSpeed: nextSpeed }
      );
    } else if (isEditingExisting && selectedCaption) {
      onUpdateCaption(selectedCaption.id, { animationSpeed: nextSpeed });
    }
  };

  const handleSelectPos = (nextY: number) => {
    setPosY(nextY);
    if (applyScope === 'all') {
      onApplyStyleAll(
        activeTemplate.styleId,
        activeTemplate.highlightColor,
        activeTemplate.color,
        nextY
      );
    } else if (isEditingExisting && selectedCaption) {
      onUpdateCaption(selectedCaption.id, { positionY: nextY });
    }
  };

  const handlePrimarySubmit = () => {
    const clean = text.trim() || activeTemplate.sampleText;
    if (isEditingExisting && selectedCaption) {
      const patch = buildPatchFromTemplate(activeTemplate, animationId, animationSpeed);
      onUpdateCaption(selectedCaption.id, {
        text: clean,
        ...patch,
        positionY: posY,
      });
      if (applyScope === 'all') {
        onApplyStyleAll(
          activeTemplate.styleId,
          activeTemplate.highlightColor,
          activeTemplate.color,
          posY,
          patch
        );
      }
      onClose();
      return;
    }

    onAddCustomCaption({
      text: clean,
      style: activeTemplate.styleId,
      color: activeTemplate.color,
      highlightColor: activeTemplate.highlightColor,
      positionY: posY,
      fontScale: activeTemplate.fontScale,
      sfxId: activeTemplate.sfxId,
      textTemplateId: activeTemplate.id,
      animationId,
      animationSpeed,
      fontFamily: activeTemplate.fontFamily,
    });
    if (applyScope === 'all') {
      onApplyStyleAll(
        activeTemplate.styleId,
        activeTemplate.highlightColor,
        activeTemplate.color,
        posY,
        buildPatchFromTemplate(activeTemplate, animationId, animationSpeed)
      );
    }
    setText('');
    onClose();
  };

  const renderLiveTemplateCard = (tpl: ArabicTextTemplate) => {
    const sample = previewLabel ? previewLabel.slice(0, 26) : tpl.sampleText;
    const fontStyle: React.CSSProperties = {
      fontFamily: `"${tpl.fontFamily}", "Cairo", sans-serif`,
      fontWeight: tpl.fontWeight,
    };

    switch (tpl.renderKind) {
      case 'word-pop-two-tier': {
        const words = sample.split(/\s+/).filter(Boolean);
        const heroWord = words[0] || (isAr ? 'مذهلة' : 'VIRAL');
        const subWords = words.slice(1, 4).join(' ') || (isAr ? 'اللحظة الحاسمة' : 'every frame');
        const glow = tpl.highlightColor || '#F59E0B';
        return (
          <div className="flex flex-col items-center justify-center leading-[0.95] gap-0.5" dir="rtl" style={fontStyle}>
            <span
              className="text-[14px] font-black tracking-tight"
              style={{
                color: glow,
                textShadow: `0 0 8px ${glow}CC, 0 0 14px ${glow}66, 0 2px 6px rgba(0,0,0,0.95)`,
              }}
            >
              {heroWord}
            </span>
            <span
              className="text-[8.5px] font-extrabold text-white truncate max-w-full"
              style={{
                WebkitTextStroke: '1.2px #000000',
                paintOrder: 'stroke fill',
                textShadow: '0 1px 4px rgba(0,0,0,0.95)',
              }}
            >
              {subWords}
            </span>
          </div>
        );
      }
      case 'editorial-news-smart': {
        return (
          <div className="flex flex-wrap items-center justify-center gap-1.5 leading-tight" dir="rtl" style={fontStyle}>
            <span
              className="text-[16px] font-black leading-none"
              style={{
                backgroundImage: 'linear-gradient(180deg, #60A5FA 0%, #1D4ED8 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                WebkitTextStroke: '0.8px #FFFFFF',
                filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.95)) drop-shadow(0 0 6px rgba(29,78,216,0.55))',
              }}
            >
              14
            </span>
            <span
              className="text-[10.5px] font-black text-white"
              style={{
                WebkitTextStroke: '1px #000000',
                paintOrder: 'stroke fill',
                textShadow: '0 0 6px rgba(255,255,255,0.45), 0 1px 3px rgba(0,0,0,0.95)',
              }}
            >
              {isAr ? 'عاماً' : 'YRS'}
            </span>
            <span
              className="text-[12px] font-black"
              style={{
                color: '#FF2D55',
                WebkitTextStroke: '1px #000000',
                paintOrder: 'stroke fill',
                textShadow: '0 0 9px rgba(255,45,85,0.68), 0 1px 3px rgba(0,0,0,0.95)',
              }}
            >
              {isAr ? 'غيّرت' : 'SHIFT'}
            </span>
          </div>
        );
      }
      case 'hormozi-word': {
        const words = sample.split(/\s+/).filter(Boolean);
        const hiIdx = Math.min(1, words.length - 1);
        return (
          <div
            className="flex flex-wrap items-center justify-center gap-1 leading-tight"
            dir="rtl"
            style={fontStyle}
          >
            {words.slice(0, 3).map((wd, idx) =>
              idx === hiIdx ? (
                <span
                  key={idx}
                  className="px-1.5 py-0.5 rounded-md text-[11px] font-black shadow-sm"
                  style={{
                    backgroundColor: tpl.highlightColor,
                    color: tpl.secondaryColor || '#090A0F',
                    boxShadow: `0 0 10px ${tpl.highlightColor}88`,
                  }}
                >
                  {wd}
                </span>
              ) : (
                <span
                  key={idx}
                  className="text-[11px] font-black text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]"
                >
                  {wd}
                </span>
              )
            )}
          </div>
        );
      }
      case 'pill-solid':
        return (
          <span
            className="px-2.5 py-1 rounded-full text-[11px] max-w-full truncate"
            style={{
              ...fontStyle,
              color: tpl.color,
              background:
                tpl.bgColor === 'gradient-fire'
                  ? 'linear-gradient(90deg, #F97316, #F43F5E, #EC4899)'
                  : tpl.bgColor || 'rgba(0,0,0,0.8)',
              border: tpl.borderColor ? `1px solid ${tpl.borderColor}` : undefined,
            }}
          >
            {sample}
          </span>
        );
      case 'pill-glass':
        return (
          <span
            className="px-2.5 py-1 rounded-full text-[11px] text-white max-w-full truncate backdrop-blur-sm border border-white/45 bg-white/15"
            style={fontStyle}
          >
            {sample}
          </span>
        );
      case 'stroke-bold':
        return (
          <span
            className="text-[12px] text-white max-w-full truncate"
            style={{
              ...fontStyle,
              WebkitTextStroke: '3px #000000',
              paintOrder: 'stroke fill',
              textShadow: '0 2px 6px rgba(0,0,0,0.9)',
            }}
          >
            {sample}
          </span>
        );
      case 'title-gold-serif':
        return (
          <div className="flex flex-col items-center gap-0.5 max-w-full">
            <span
              className="text-[13px] max-w-full truncate bg-clip-text text-transparent"
              style={{
                ...fontStyle,
                backgroundImage: `linear-gradient(180deg, #FFF8D6, ${tpl.highlightColor}, ${tpl.secondaryColor || '#A67C2E'})`,
              }}
            >
              {sample}
            </span>
            <span
              className="h-[2px] w-10 rounded-full"
              style={{ backgroundColor: tpl.highlightColor }}
            />
          </div>
        );
      case 'gradient-fill':
        return (
          <span
            className="text-[12.5px] max-w-full truncate bg-clip-text text-transparent"
            style={{
              ...fontStyle,
              backgroundImage: `linear-gradient(180deg, #FFFFFF, ${tpl.highlightColor}, ${tpl.secondaryColor || '#94A3B8'})`,
            }}
          >
            {sample}
          </span>
        );
      case 'title-cinema-frame':
        return (
          <span
            className="px-2.5 py-1 rounded border border-[#E2C275] outline outline-1 outline-[#E2C275]/35 outline-offset-2 text-[10.5px] text-white bg-black/65 max-w-full truncate"
            style={fontStyle}
          >
            {sample}
          </span>
        );
      case 'title-bracket':
        return (
          <span
            className="px-2 py-0.5 border-x-2 text-[11px] text-white max-w-full truncate"
            style={{ ...fontStyle, borderColor: tpl.highlightColor }}
          >
            {sample}
          </span>
        );
      case 'title-underline':
        return (
          <div className="flex flex-col items-center max-w-full">
            <span className="text-[11.5px] text-white max-w-full truncate" style={fontStyle}>
              {sample}
            </span>
            <span
              className="h-[2.5px] w-14 rounded-full mt-0.5"
              style={{
                backgroundColor: tpl.highlightColor,
                boxShadow: `0 0 8px ${tpl.highlightColor}`,
              }}
            />
          </div>
        );
      case 'title-split-bar':
        return (
          <div className="inline-flex items-center rounded-md overflow-hidden border border-white/10 max-w-full">
            <span
              className="px-1.5 py-1 text-[9px] font-black text-[#090A0F] shrink-0"
              style={{ backgroundColor: tpl.highlightColor }}
            >
              {tpl.badgeText || 'مقدمة'}
            </span>
            <span
              className="px-2 py-1 text-[10px] text-white bg-[#0D0F16] truncate"
              style={fontStyle}
            >
              {sample}
            </span>
          </div>
        );
      case 'social-subscribe':
        return (
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#DC2626] text-white text-[10.5px] max-w-full shadow-[0_0_12px_rgba(220,38,38,0.45)]"
            style={fontStyle}
          >
            <span className="w-0 h-0 border-y-[4px] border-y-transparent border-s-[6px] border-s-white shrink-0" />
            <span className="truncate">{sample}</span>
          </span>
        );
      case 'social-follow':
        return (
          <span
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E2C275] text-[#090A0F] text-[10.5px] max-w-full"
            style={fontStyle}
          >
            <span className="font-black">+</span>
            <span className="truncate">{sample}</span>
          </span>
        );
      case 'social-handle':
        return (
          <span
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#0F172A] border border-[#38BDF8]/55 text-white text-[10.5px] max-w-full"
            style={fontStyle}
            dir="ltr"
          >
            <span className="w-3.5 h-3.5 rounded-full bg-[#38BDF8] text-white text-[8px] font-black flex items-center justify-center shrink-0">
              ✓
            </span>
            <span className="truncate">{sample}</span>
          </span>
        );
      case 'social-breaking':
        return (
          <div className="inline-flex items-center rounded overflow-hidden border border-red-500/40 max-w-full">
            <span className="px-1.5 py-1 text-[9px] font-black bg-[#EF4444] text-white shrink-0">
              {tpl.badgeText || 'عاجل'}
            </span>
            <span className="px-2 py-1 text-[9.5px] text-white bg-[#0D0F16] truncate" style={fontStyle}>
              {sample}
            </span>
          </div>
        );
      case 'social-like':
        return (
          <span
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white text-[#090A0F] text-[10px] max-w-full"
            style={fontStyle}
          >
            <span className="text-[#EC4899]">♥</span>
            <span className="truncate">{sample}</span>
          </span>
        );
      case 'social-link':
        return (
          <span
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#13151D] border border-[#E2C275] text-white text-[10px] max-w-full"
            style={fontStyle}
          >
            <span className="text-[#E2C275]">↗</span>
            <span className="truncate">{sample}</span>
          </span>
        );
      case 'neon-tube':
      case 'neon-double':
        return (
          <span
            className="text-[11.5px] max-w-full truncate"
            style={{
              ...fontStyle,
              color: tpl.color,
              textShadow: `0 0 6px ${tpl.highlightColor}, 0 0 14px ${tpl.highlightColor}, 0 0 22px ${tpl.secondaryColor || tpl.highlightColor}`,
            }}
          >
            {sample}
          </span>
        );
      case 'neon-box':
        return (
          <span
            className="px-2.5 py-1 rounded-lg border text-[10.5px] text-white max-w-full truncate"
            style={{
              ...fontStyle,
              borderColor: tpl.borderColor || tpl.highlightColor,
              backgroundColor: tpl.bgColor || 'rgba(6,182,212,0.14)',
              boxShadow: `0 0 14px ${tpl.highlightColor}55`,
            }}
          >
            {sample}
          </span>
        );
      case 'minimal-side-bar':
        return (
          <span
            className="px-2 py-0.5 bg-black/55 border-s-[3px] text-[10.5px] text-white max-w-full truncate rounded-e"
            style={{ ...fontStyle, borderColor: tpl.highlightColor }}
          >
            {sample}
          </span>
        );
      case 'minimal-quote':
        return (
          <div className="flex flex-col items-center leading-none max-w-full">
            <span className="text-sm font-serif leading-none text-[#E2C275]">”</span>
            <span className="text-[10.5px] text-[#F8FAFC] max-w-full truncate" style={fontStyle}>
              {sample}
            </span>
          </div>
        );
      case 'minimal-podcast':
        return (
          <div className="flex flex-col items-center gap-0.5 max-w-full">
            <span className="text-[8px] font-bold text-[#E2C275] leading-none">
              {tpl.badgeText || 'بودكاست'}
            </span>
            <span
              className="px-2 py-0.5 rounded-md bg-[#13151D] border border-white/15 text-[10px] text-[#F1F5F9] max-w-full truncate"
              style={fontStyle}
            >
              {sample}
            </span>
          </div>
        );
      case 'minimal-soft-box':
        return (
          <span
            className="px-2.5 py-1 rounded-lg text-[10.5px] max-w-full truncate border"
            style={{
              ...fontStyle,
              color: tpl.color,
              backgroundColor: tpl.bgColor,
              borderColor: tpl.borderColor,
            }}
          >
            {sample}
          </span>
        );
      default:
        return (
          <span className="text-[11px] text-[#F8FAFC] max-w-full truncate" style={fontStyle}>
            {sample}
          </span>
        );
    }
  };

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 bg-[#11131A] border-t border-white/12 rounded-t-3xl shadow-[0_-14px_45px_rgba(0,0,0,0.88)] flex flex-col max-h-[82dvh] overflow-hidden"
      role="dialog"
      aria-modal="false"
      aria-label={isAr ? 'مكتبة قوالب النصوص والخطوط العربية' : 'Arabic Text Templates Library'}
    >
      {/* Top Header */}
      <div className="shrink-0 px-4 pt-2.5 pb-2 flex items-center justify-between gap-2 border-b border-white/[0.06]">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8.5 h-8.5 rounded-xl bg-[#252014] border border-[#E2C275]/35 text-[#E2C275] font-black text-base flex items-center justify-center shrink-0">
            T
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-extrabold text-white leading-tight truncate">
              {isAr ? 'مكتبة النصوص والخطوط العربية' : 'Arabic Text Library'}
            </h2>
            <p className="text-[10.5px] text-[#8B949E] truncate">
              {isAr
                ? `${ARABIC_TEXT_TEMPLATES.length} قالباً جاهزاً • ${TEXT_ANIMATIONS.length - 1} حركة نصية`
                : `${ARABIC_TEXT_TEMPLATES.length} templates • ${TEXT_ANIMATIONS.length - 1} animations`}
            </p>
          </div>
          {selectedCaption && (
            <button
              type="button"
              onClick={() => {
                if (editingMode) {
                  setEditingMode(false);
                  setText('');
                } else {
                  setEditingMode(true);
                  setText(selectedCaption.text);
                  setPosY(selectedCaption.positionY ?? 78);
                }
              }}
              className="px-2 py-0.5 rounded-lg bg-[#1A1E2A] border border-white/10 text-[10px] font-bold text-[#E2C275] hover:border-[#E2C275]/50 whitespace-nowrap shrink-0"
            >
              {editingMode
                ? isAr
                  ? '+ نص جديد'
                  : '+ New'
                : isAr
                  ? 'تعديل المحدد'
                  : 'Edit Selected'}
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={isAr ? 'تأكيد وإغلاق' : 'Done'}
          className="w-9 h-9 rounded-xl bg-[#252014] hover:bg-[#332B19] border border-[#E2C275]/35 text-[#E2C275] flex items-center justify-center transition-colors shrink-0"
        >
          <Check className="w-4.5 h-4.5 stroke-[2.5]" />
        </button>
      </div>

      {/* Text Input + Scope + Library/Animations Switch */}
      <div className="shrink-0 px-4 pt-2.5 pb-2 space-y-2 border-b border-white/[0.05]">
        <input
          type="text"
          dir="auto"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handlePrimarySubmit();
            }
          }}
          placeholder={
            isAr
              ? 'اكتب النص هنا لتحديث معاينة القوالب فوراً…'
              : 'Type text to live-preview inside templates…'
          }
          className="w-full h-10 px-3.5 rounded-xl bg-[#15171F] border border-white/10 focus:border-[#E2C275]/75 focus:outline-none text-xs text-white placeholder:text-[#6E768A]"
        />

        <div className="flex items-center justify-between gap-2">
          {/* Sub-view Switch: Templates (32) | Animations (16) */}
          <div className="inline-flex rounded-xl bg-[#15171F] border border-white/8 p-0.5">
            <button
              type="button"
              onClick={() => setPanelView('templates')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                panelView === 'templates'
                  ? 'bg-[#E2C275] text-[#090A0F]'
                  : 'text-[#98A0B3] hover:text-white'
              }`}
            >
              <Type className="w-3.5 h-3.5" />
              <span>
                {isAr
                  ? `القوالب (${ARABIC_TEXT_TEMPLATES.length})`
                  : `Templates (${ARABIC_TEXT_TEMPLATES.length})`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setPanelView('animations')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                panelView === 'animations'
                  ? 'bg-[#E2C275] text-[#090A0F]'
                  : 'text-[#98A0B3] hover:text-white'
              }`}
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>
                {isAr
                  ? `الحركات (${TEXT_ANIMATIONS.length - 1})`
                  : `Animations (${TEXT_ANIMATIONS.length - 1})`}
              </span>
            </button>
          </div>

          {/* Scope Toggle */}
          <div className="inline-flex rounded-lg bg-[#15171F] border border-white/8 p-0.5 text-[10px]">
            <button
              type="button"
              onClick={() => setApplyScope('single')}
              className={`px-2 py-1 rounded-md font-bold transition-colors ${
                applyScope === 'single'
                  ? 'bg-white/15 text-white'
                  : 'text-[#8B949E] hover:text-white'
              }`}
            >
              {isAr ? 'هذا فقط' : 'Single'}
            </button>
            <button
              type="button"
              onClick={() => setApplyScope('all')}
              className={`px-2 py-1 rounded-md font-bold transition-colors ${
                applyScope === 'all'
                  ? 'bg-[#E2C275]/25 text-[#E2C275]'
                  : 'text-[#8B949E] hover:text-white'
              }`}
            >
              {isAr ? 'الكل' : 'All'}
            </button>
          </div>
        </div>

        {/* Category Tabs when viewing Templates */}
        {panelView === 'templates' && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {TEXT_TEMPLATE_CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-[#E2C275] border-[#E2C275] text-[#090A0F]'
                      : 'bg-[#15171F] border-white/10 text-[#C5CDD9] hover:border-[#E2C275]/45'
                  }`}
                >
                  {isAr ? cat.labelAr : cat.labelEn}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Scrollable Content Area */}
      <div className="flex-1 min-h-0 overflow-y-auto studio-scroll px-4 py-3 space-y-3">
        {panelView === 'templates' ? (
          <div className="space-y-2.5">
            {onToggleWordPopAutoZoom && activeTemplate.styleId === 'word-pop' && (
              <button
                type="button"
                onClick={() => onToggleWordPopAutoZoom(!wordPopAutoZoom)}
                className={`w-full px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-start transition-colors ${
                  wordPopAutoZoom
                    ? 'bg-[#E2C275]/15 border-[#E2C275] text-[#F5D08A]'
                    : 'bg-[#15171F] border-white/10 text-[#C5CDD9]'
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
                    wordPopAutoZoom ? 'bg-[#E2C275] text-[#090A0F]' : 'bg-white/10 text-[#B8BFCE]'
                  }`}
                >
                  {wordPopAutoZoom ? (isAr ? 'مفعّل' : 'ON') : isAr ? 'إيقاف' : 'OFF'}
                </span>
              </button>
            )}
            {onOpenEditorialNews && activeTemplate.styleId === 'editorial-news' && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenEditorialNews();
                }}
                className="w-full px-3 py-2.5 rounded-xl border border-[#EF4444]/60 bg-[#EF4444]/12 hover:bg-[#EF4444]/20 flex items-center justify-between gap-2 text-start transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-extrabold text-white">
                    {isAr
                      ? 'أدوات القالب الإخباري (بطاقة صورة + شريط متحدث + صوت وثائقي)'
                      : 'Editorial Tools (PiP Card + Speaker Badge + Doc Audio)'}
                  </div>
                  <div className="text-[10px] text-[#E2E8F0]/80 truncate">
                    {isAr
                      ? 'زووم بطيء 1.0→1.06 • موسيقى 12% Auto-Ducking • ووش 25%'
                      : 'Slow zoom 1.0→1.06 • 12% ducked music • 25% soft whoosh'}
                  </div>
                </div>
                <ChevronLeft className={`w-4 h-4 text-[#EF4444] shrink-0 ${isAr ? '' : 'rotate-180'}`} />
              </button>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {filteredTemplates.map((tpl) => {
              const isSelected = selectedTemplateId === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleSelectTemplate(tpl)}
                  className={`p-2 rounded-2xl border flex flex-col gap-1.5 text-start transition-all active:scale-[0.98] ${
                    isSelected
                      ? 'bg-[#1E2230] border-[#E2C275] shadow-[0_0_0_1px_rgba(226,194,117,0.4)]'
                      : 'bg-[#15171F] border-white/8 hover:border-[#E2C275]/45'
                  }`}
                >
                  <div className="h-14 w-full rounded-xl bg-[#090A0F] border border-white/[0.06] flex items-center justify-center px-2 overflow-hidden relative">
                    {renderLiveTemplateCard(tpl)}
                    {isSelected && (
                      <span className="absolute top-1.5 end-1.5 w-4 h-4 rounded-full bg-[#E2C275] text-[#090A0F] flex items-center justify-center">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-1 px-0.5">
                    <span className="text-[10.5px] font-bold text-[#F1F5F9] truncate">
                      {isAr ? tpl.labelAr : tpl.labelEn}
                    </span>
                    <Sparkles className="w-2.5 h-2.5 text-[#E2C275]/75 shrink-0" />
                  </div>
                </button>
              );
            })}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Animation Speed Slider */}
            <div className="p-3 rounded-xl bg-[#15171F] border border-[#E2C275]/25 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#E6EDF3]">
                  {isAr ? 'سرعة الحركة (Animation Speed)' : 'Animation Speed'}
                </span>
                <span dir="ltr" className="font-mono font-bold text-[#E2C275]">
                  {animationSpeed.toFixed(1)}x
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={2.0}
                step={0.1}
                value={animationSpeed}
                onChange={(e) => handleSpeedChange(Number(e.target.value))}
                className="studio-range w-full"
              />
              <div className="flex items-center justify-between text-[10px] text-[#8B949E]">
                <span>{isAr ? 'بطيء (0.5x)' : 'Slow'}</span>
                <span>{isAr ? 'متوازن (1.0x)' : 'Normal'}</span>
                <span>{isAr ? 'سريع (2.0x)' : 'Fast'}</span>
              </div>
            </div>

            {/* 16 Text Animations Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {TEXT_ANIMATIONS.map((anim) => {
                const isSelected = animationId === anim.id;
                const durSec = Number((2.0 / Math.max(0.5, animationSpeed)).toFixed(2));
                return (
                  <button
                    key={anim.id}
                    type="button"
                    onClick={() => handleSelectAnimation(anim.id)}
                    className={`p-2 rounded-2xl border flex flex-col gap-1.5 text-start transition-all active:scale-[0.98] ${
                      isSelected
                        ? 'bg-[#1E2230] border-[#E2C275] shadow-[0_0_0_1px_rgba(226,194,117,0.4)]'
                        : 'bg-[#15171F] border-white/8 hover:border-[#E2C275]/45'
                    }`}
                  >
                    <div className="h-12 w-full rounded-xl bg-[#090A0F] border border-white/[0.06] flex items-center justify-center px-2 overflow-hidden relative">
                      <span
                        className={`text-[12px] font-black text-[#E2C275] whitespace-nowrap ${anim.previewClass}`}
                        style={
                          anim.id !== 'none'
                            ? { animationDuration: `${durSec}s` }
                            : undefined
                        }
                      >
                        {previewLabel ? previewLabel.slice(0, 14) : isAr ? 'مرحباً بكم' : 'Hello!'}
                      </span>
                      {isSelected && (
                        <span className="absolute top-1.5 end-1.5 w-4 h-4 rounded-full bg-[#E2C275] text-[#090A0F] flex items-center justify-center">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </span>
                      )}
                    </div>
                    <div className="px-0.5 space-y-0.5">
                      <div className="text-[11px] font-bold text-[#F1F5F9] truncate">
                        {isAr ? anim.labelAr : anim.labelEn}
                      </div>
                      <div className="text-[9.5px] text-[#8B949E] truncate">{anim.descAr}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Persistent Compact Footer: Positions + Primary Add CTA + Auto CC + Motion Templates */}
      <div className="shrink-0 px-4 py-2.5 pb-safe bg-[#0E1016] border-t border-white/8 space-y-2">
        <div className="flex items-center gap-2 text-[10.5px]">
          <span className="text-[#98A0B3] font-bold whitespace-nowrap">
            {isAr ? 'الارتفاع (Y)' : 'Y Position'}
          </span>
          <input
            type="range"
            min={10}
            max={90}
            step={1}
            value={posY}
            onChange={(e) => handleSelectPos(Number(e.target.value))}
            className="studio-range flex-1"
            aria-label={isAr ? 'الارتفاع العمودي للترجمة' : 'Caption vertical position'}
          />
          <span dir="ltr" className="font-mono tabular-nums text-[#E2C275] font-bold w-9 text-end">
            {posY}%
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {POSITION_PRESETS.map((pos) => {
            const active = Math.abs(posY - pos.y) <= 8;
            return (
              <button
                key={pos.id}
                type="button"
                onClick={() => handleSelectPos(pos.y)}
                className={`h-8 px-2 rounded-lg text-[10.5px] font-bold whitespace-nowrap transition-colors border ${
                  active
                    ? 'bg-[#E2C275] border-[#E2C275] text-[#090A0F]'
                    : 'bg-[#191C26] text-[#C5CBD9] hover:text-white border-white/8'
                }`}
              >
                {isAr ? pos.labelAr : pos.labelEn}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrimarySubmit}
            className="flex-1 h-10 rounded-xl bg-[#E2C275] hover:bg-[#ECD08B] text-[#090A0F] font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-lg shadow-[#E2C275]/20 active:scale-[0.99]"
          >
            {isEditingExisting ? (
              <>
                <Check className="w-4 h-4 stroke-[2.6]" />
                <span>{isAr ? 'حفظ التعديل' : 'Save Changes'}</span>
              </>
            ) : (
              <>
                <Plus className="w-4 h-4 stroke-[2.6]" />
                <span>{isAr ? 'أضف النص بالقالب المختار' : 'Add Text'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAutoCaptions();
            }}
            className="h-10 px-3 rounded-xl bg-[#1B1E28] hover:bg-[#242836] border border-white/10 text-white text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Subtitles className="w-3.5 h-3.5 text-[#E2C275]" />
            <span>{isAr ? 'ترجمة تلقائية' : 'Auto CC'}</span>
          </button>

          {onOpenMotionTemplates && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenMotionTemplates();
              }}
              aria-label={isAr ? 'عناوين متحركة' : 'Motion Titles'}
              className="h-10 px-2.5 rounded-xl bg-[#2C1823] hover:bg-[#3A1F2E] border border-[#EC4899]/35 text-[#F472B6] flex items-center gap-1 text-[11px] font-bold shrink-0"
            >
              <Activity className="w-3.5 h-3.5" />
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

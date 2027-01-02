import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Clapperboard,
  Clock,
  Compass,
  Crown,
  Film,
  Flame,
  Gamepad2,
  Laptop,
  Lightbulb,
  MessageSquareQuote,
  Mic,
  Music,
  Newspaper,
  Plane,
  ShoppingBag,
  Sparkles,
  Square,
  Utensils,
  Zap,
} from 'lucide-react';
import {
  AI_EDIT_PRESETS,
  AI_PRESET_CATEGORIES,
  AiEditPreset,
  AiPresetCategoryId,
  AiPresetIconKey,
} from '../data/aiPresets';
import { TEXT_ANIMATIONS } from '../data/textTemplates';
import { Locale } from '../types/editor';

interface AiPresetGalleryProps {
  locale: Locale;
  selectedPresetId?: string | null;
  disabled?: boolean;
  compact?: boolean;
  onSelectPreset: (preset: AiEditPreset) => void;
}

function renderPresetIcon(icon: AiPresetIconKey, className: string) {
  switch (icon) {
    case 'flame':
      return <Flame className={className} />;
    case 'mic':
      return <Mic className={className} />;
    case 'plane':
      return <Plane className={className} />;
    case 'bag':
      return <ShoppingBag className={className} />;
    case 'book':
      return <BookOpen className={className} />;
    case 'clapper':
      return <Clapperboard className={className} />;
    case 'zap':
      return <Zap className={className} />;
    case 'lightbulb':
      return <Lightbulb className={className} />;
    case 'quote':
      return <MessageSquareQuote className={className} />;
    case 'crown':
      return <Crown className={className} />;
    case 'compass':
      return <Compass className={className} />;
    case 'gamepad':
      return <Gamepad2 className={className} />;
    case 'laptop':
      return <Laptop className={className} />;
    case 'newspaper':
      return <Newspaper className={className} />;
    case 'utensils':
      return <Utensils className={className} />;
    case 'film':
      return <Film className={className} />;
    case 'square':
      return <Square className={className} />;
    case 'music':
      return <Music className={className} />;
    case 'sparkles':
    default:
      return <Sparkles className={className} />;
  }
}

export function AiPresetGallery({
  locale,
  selectedPresetId = null,
  disabled = false,
  compact = false,
  onSelectPreset,
}: AiPresetGalleryProps) {
  const isAr = locale === 'ar';
  const [category, setCategory] = useState<AiPresetCategoryId>('all');

  const visiblePresets = useMemo(() => {
    if (category === 'all') return AI_EDIT_PRESETS;
    return AI_EDIT_PRESETS.filter((p) => p.category === category);
  }, [category]);

  return (
    <div className={compact ? 'space-y-2.5' : 'space-y-3.5'}>
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <h3
          className={`${
            compact ? 'text-xs' : 'text-lg'
          } font-extrabold text-white flex items-center gap-1.5`}
        >
          <Sparkles className={`${compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-[#E2C275]`} />
          <span>{isAr ? 'مكتبة القوالب الاحترافية' : 'Pro Templates Library'}</span>
        </h3>
        <span className="text-[11px] font-bold text-[#E2C275] tabular-nums bg-[#E2C275]/10 border border-[#E2C275]/30 px-2 py-0.5 rounded-lg">
          {visiblePresets.length}{' '}
          {isAr ? (visiblePresets.length === 1 ? 'قالب' : 'قوالب') : 'templates'}
        </span>
      </div>

      {/* 6 Category Filter Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {AI_PRESET_CATEGORIES.map((cat) => {
          const active = category === cat.id;
          const catCount =
            cat.id === 'all'
              ? AI_EDIT_PRESETS.length
              : AI_EDIT_PRESETS.filter((p) => p.category === cat.id).length;
          return (
            <button
              key={cat.id}
              type="button"
              disabled={disabled}
              onClick={() => setCategory(cat.id)}
              className={`shrink-0 ${
                compact ? 'h-7 px-2.5 text-[11px]' : 'h-8 px-3 text-xs'
              } rounded-xl border font-bold whitespace-nowrap transition-all inline-flex items-center gap-1.5 ${
                active
                  ? 'bg-[#E2C275] border-[#E2C275] text-[#090A0F] shadow-sm shadow-[#E2C275]/25'
                  : 'bg-[#13151D] border-white/10 text-[#C5CBD9] hover:border-[#E2C275]/45 hover:text-white'
              }`}
            >
              <span>{isAr ? cat.labelAr : cat.labelEn}</span>
              <span
                className={`text-[9.5px] font-mono tabular-nums px-1 py-0 rounded ${
                  active ? 'bg-black/15 text-[#090A0F]' : 'bg-white/8 text-[#98A0B3]'
                }`}
              >
                {catCount}
              </span>
            </button>
          );
        })}
      </div>

      {/* Preset Cards Grid */}
      <div
        className={`grid gap-2.5 ${
          compact
            ? 'grid-cols-1 sm:grid-cols-2 max-h-[300px] overflow-y-auto studio-scroll pe-0.5'
            : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
        }`}
      >
        {visiblePresets.map((preset) => {
          const isSelected = preset.id === selectedPresetId;
          const catMeta = AI_PRESET_CATEGORIES.find((c) => c.id === preset.category);
          const animMeta = TEXT_ANIMATIONS.find((a) => a.id === preset.config.captionAnimation);
          return (
            <button
              key={preset.id}
              type="button"
              disabled={disabled}
              onClick={() => onSelectPreset(preset)}
              className={`group relative rounded-2xl text-start border transition-all flex flex-col justify-between gap-2.5 ${
                compact ? 'p-2.5' : 'p-3.5'
              } ${
                isSelected
                  ? 'bg-[#1A160D] border-[#E2C275] shadow-[0_0_18px_rgba(226,194,117,0.22)]'
                  : 'bg-[#13151D] border-white/10 hover:border-[#E2C275]/55 hover:bg-[#171A24]'
              }`}
            >
              <div className="flex items-start gap-2.5 w-full">
                {/* Icon Badge */}
                <span
                  className={`${
                    compact ? 'w-9 h-9 rounded-xl' : 'w-10 h-10 rounded-xl'
                  } shrink-0 border flex items-center justify-center transition-transform group-hover:scale-105`}
                  style={{
                    backgroundColor: `${preset.accent}1A`,
                    borderColor: isSelected ? '#E2C275' : `${preset.accent}4D`,
                    color: isSelected ? '#E2C275' : preset.accent,
                  }}
                >
                  {renderPresetIcon(preset.icon, compact ? 'w-4 h-4' : 'w-4.5 h-4.5')}
                </span>

                {/* Title + Category + Meta + Description */}
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <span
                      className={`${
                        compact ? 'text-xs' : 'text-[13px]'
                      } font-extrabold leading-snug truncate ${
                        isSelected ? 'text-[#FDE68A]' : 'text-white'
                      }`}
                    >
                      {isAr ? preset.nameAr : preset.nameEn}
                    </span>
                    {isSelected && (
                      <span className="w-4.5 h-4.5 rounded-full bg-[#E2C275] text-[#090A0F] flex items-center justify-center shrink-0">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}
                  </div>

                  {/* Category + Aspect Ratio + Duration */}
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                    {catMeta && (
                      <span className="px-1.5 py-0.5 rounded-md border border-white/10 bg-[#090A0F] text-[#D4D9E6] truncate max-w-[130px]">
                        {isAr ? catMeta.labelAr : catMeta.labelEn}
                      </span>
                    )}
                    <span
                      dir="ltr"
                      className="px-1.5 py-0.5 rounded-md border border-[#E2C275]/35 bg-[#E2C275]/10 text-[#E2C275]"
                    >
                      {preset.aspectRatio}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-[#98A0B3]">
                      <Clock className="w-2.5 h-2.5" />
                      {isAr ? preset.suggestedDurationAr : preset.suggestedDurationEn}
                    </span>
                  </div>

                  <p
                    className={`${
                      compact ? 'text-[10.5px]' : 'text-[11px]'
                    } text-[#98A0B3] leading-snug line-clamp-2`}
                  >
                    {isAr ? preset.descAr : preset.descEn}
                  </p>
                </div>
              </div>

              {/* Action Footer */}
              <div className="w-full pt-1.5 border-t border-white/5 flex items-center justify-between gap-2">
                <span className="text-[10px] text-[#C5CBD9] truncate">
                  {animMeta
                    ? `${isAr ? animMeta.labelAr : animMeta.labelEn} · ${isAr ? preset.config.moodAr : preset.config.moodEn}`
                    : isAr
                      ? preset.config.moodAr
                      : preset.config.moodEn}
                </span>
                <span
                  className={`text-[11px] font-bold px-2.5 py-1 rounded-lg transition-colors shrink-0 ${
                    isSelected
                      ? 'bg-[#E2C275] text-[#090A0F]'
                      : 'bg-[#E2C275]/15 text-[#E2C275] group-hover:bg-[#E2C275] group-hover:text-[#090A0F]'
                  }`}
                >
                  {isSelected
                    ? isAr
                      ? 'تم التحديد'
                      : 'Selected'
                    : isAr
                      ? 'تطبيق القالب'
                      : 'Use Template'}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

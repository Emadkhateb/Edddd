import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Clapperboard,
  Compass,
  Crown,
  Flame,
  Lightbulb,
  MessageSquareQuote,
  Mic,
  Plane,
  ShoppingBag,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  AI_EDIT_PRESETS,
  AI_PRESET_CATEGORIES,
  AiEditPreset,
  AiPresetCategoryId,
  AiPresetIconKey,
} from '../data/aiPresets';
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
          <span>{isAr ? 'قوالب المونتاج الذكية' : 'Smart AI Presets'}</span>
        </h3>
        <span className="text-[11px] font-bold text-[#98A0B3] tabular-nums">
          {visiblePresets.length}{' '}
          {isAr ? (visiblePresets.length === 1 ? 'قالب' : 'قوالب') : 'presets'}
        </span>
      </div>

      {/* Category Filter Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {AI_PRESET_CATEGORIES.map((cat) => {
          const active = category === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              disabled={disabled}
              onClick={() => setCategory(cat.id)}
              className={`shrink-0 ${
                compact ? 'h-7 px-2.5 text-[11px]' : 'h-8 px-3 text-xs'
              } rounded-xl border font-bold whitespace-nowrap transition-all ${
                active
                  ? 'bg-[#E2C275] border-[#E2C275] text-[#090A0F] shadow-sm shadow-[#E2C275]/25'
                  : 'bg-[#13151D] border-white/10 text-[#C5CBD9] hover:border-[#E2C275]/45 hover:text-white'
              }`}
            >
              {isAr ? cat.labelAr : cat.labelEn}
            </button>
          );
        })}
      </div>

      {/* Preset Cards Grid */}
      <div
        className={`grid gap-2.5 ${
          compact
            ? 'grid-cols-1 sm:grid-cols-2 max-h-[268px] overflow-y-auto studio-scroll pe-0.5'
            : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
        }`}
      >
        {visiblePresets.map((preset) => {
          const isSelected = preset.id === selectedPresetId;
          return (
            <button
              key={preset.id}
              type="button"
              disabled={disabled}
              onClick={() => onSelectPreset(preset)}
              className={`group relative rounded-2xl text-start border transition-all flex items-start gap-2.5 ${
                compact ? 'p-2.5' : 'p-3.5'
              } ${
                isSelected
                  ? 'bg-[#1A160D] border-[#E2C275] shadow-[0_0_18px_rgba(226,194,117,0.22)]'
                  : 'bg-[#13151D] border-white/10 hover:border-[#E2C275]/55 hover:bg-[#171A24]'
              }`}
            >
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

              {/* Title + 1-line description */}
              <div className="min-w-0 flex-1 space-y-0.5">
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
                <p
                  className={`${
                    compact ? 'text-[10.5px]' : 'text-[11px]'
                  } text-[#98A0B3] leading-snug line-clamp-1`}
                >
                  {isAr ? preset.descAr : preset.descEn}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

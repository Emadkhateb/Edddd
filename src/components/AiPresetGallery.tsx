import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Car,
  Check,
  Clapperboard,
  Clock,
  Compass,
  Crown,
  Film,
  Flame,
  Gamepad2,
  Globe,
  Heart,
  Laptop,
  Lightbulb,
  MessageSquareQuote,
  Mic,
  Moon,
  Music,
  Newspaper,
  Plane,
  Search,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Square,
  Tag,
  Trophy,
  Utensils,
  X,
  Zap,
} from 'lucide-react';
import {
  AI_EDIT_PRESETS,
  AI_PRESET_CATEGORIES,
  AiEditPreset,
  AiPresetCategoryId,
  AiPresetIconKey,
} from '../data/aiPresets';
import { getColorFilterPreset, TRANSITION_OPTIONS } from '../data/presets';
import { TEXT_ANIMATIONS } from '../data/textTemplates';
import { Locale } from '../types/editor';

interface AiPresetGalleryProps {
  locale: Locale;
  selectedPresetId?: string | null;
  disabled?: boolean;
  compact?: boolean;
  onSelectPreset: (preset: AiEditPreset) => void;
}

const QUICK_SEARCH_TERMS_AR = ['إخباري', 'رياضي', 'طبخ', 'قرآن', 'ألعاب', 'إعلان'];
const QUICK_SEARCH_TERMS_EN = ['News', 'Sports', 'Cooking', 'Quran', 'Gaming', 'Ads'];

function normalizeSearchText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '') // strip Arabic diacritics
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .trim();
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
    case 'trophy':
      return <Trophy className={className} />;
    case 'moon':
      return <Moon className={className} />;
    case 'heart':
      return <Heart className={className} />;
    case 'smartphone':
      return <Smartphone className={className} />;
    case 'car':
      return <Car className={className} />;
    case 'tag':
      return <Tag className={className} />;
    case 'globe':
      return <Globe className={className} />;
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
  const [searchQuery, setSearchQuery] = useState('');

  const normalizedQuery = useMemo(() => normalizeSearchText(searchQuery), [searchQuery]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: AI_EDIT_PRESETS.length };
    for (const preset of AI_EDIT_PRESETS) {
      counts[preset.category] = (counts[preset.category] || 0) + 1;
    }
    return counts;
  }, []);

  const visiblePresets = useMemo(() => {
    return AI_EDIT_PRESETS.filter((preset) => {
      if (category !== 'all' && preset.category !== category) return false;
      if (!normalizedQuery) return true;
      const catMeta = AI_PRESET_CATEGORIES.find((c) => c.id === preset.category);
      const haystack = normalizeSearchText(
        [
          preset.nameAr,
          preset.nameEn,
          preset.descAr,
          preset.descEn,
          preset.config.moodAr,
          preset.config.moodEn,
          catMeta?.labelAr || '',
          catMeta?.labelEn || '',
          ...(preset.keywords || []),
        ].join(' ')
      );
      return normalizedQuery.split(/\s+/).every((token) => haystack.includes(token));
    });
  }, [category, normalizedQuery]);

  const quickTerms = isAr ? QUICK_SEARCH_TERMS_AR : QUICK_SEARCH_TERMS_EN;

  return (
    <div className={compact ? 'space-y-2.5' : 'space-y-3.5'}>
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <h3
          className={`${
            compact ? 'text-xs' : 'text-lg'
          } font-extrabold text-white flex items-center gap-1.5 min-w-0`}
        >
          <Sparkles className={`${compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-[#E2C275] shrink-0`} />
          <span className="truncate">
            {isAr ? 'مكتبة القوالب الاحترافية' : 'Pro Templates Library'}
          </span>
        </h3>
        <span className="text-[11px] font-bold text-[#E2C275] tabular-nums whitespace-nowrap shrink-0">
          {visiblePresets.length} / {AI_EDIT_PRESETS.length}{' '}
          {isAr ? 'قالب' : 'templates'}
        </span>
      </div>

      {/* Smart Arabic Search Bar */}
      <div className="space-y-2">
        <div className="relative flex items-center">
          <Search
            className="w-4 h-4 text-[#E2C275]/80 pointer-events-none shrink-0"
            style={{ position: 'absolute', insetInlineStart: '0.875rem' }}
          />
          <input
            type="search"
            value={searchQuery}
            disabled={disabled}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (e.target.value.trim() && category !== 'all') {
                setCategory('all');
              }
            }}
            placeholder={
              isAr
                ? 'ابحث عن قالب... (مثلاً: إخباري، رياضي، طبخ، قرآن، ألعاب، إعلان)'
                : 'Search templates... (e.g. news, sports, cooking, quran, gaming, ads)'
            }
            aria-label={isAr ? 'بحث في مكتبة القوالب' : 'Search template library'}
            className={`w-full ${
              compact ? 'h-10 text-xs' : 'h-11 text-[13px]'
            } rounded-xl bg-[#13151D] border border-white/12 focus:border-[#E2C275] focus:outline-none focus:ring-2 focus:ring-[#E2C275]/20 text-white placeholder:text-[#8E96A9] ps-10 pe-9 transition-colors`}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label={isAr ? 'مسح البحث' : 'Clear search'}
              style={{ position: 'absolute', insetInlineEnd: '0.5rem' }}
              className="w-7 h-7 rounded-lg text-[#98A0B3] hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Quick Search Shortcuts */}
        {!compact && !searchQuery && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar text-[11px]">
            <span className="text-[#8E96A9] shrink-0 whitespace-nowrap">
              {isAr ? 'بحث سريع:' : 'Quick:'}
            </span>
            {quickTerms.map((term) => (
              <button
                key={term}
                type="button"
                disabled={disabled}
                onClick={() => {
                  setCategory('all');
                  setSearchQuery(term);
                }}
                className="px-2 py-1 rounded-lg bg-white/[0.04] hover:bg-[#E2C275]/15 text-[#C5CBD9] hover:text-[#E2C275] whitespace-nowrap shrink-0 transition-colors font-semibold"
              >
                {term}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 10 Category Filter Tabs */}
      <div
        role="tablist"
        aria-label={isAr ? 'تصنيفات القوالب' : 'Template categories'}
        className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1"
      >
        {AI_PRESET_CATEGORIES.map((cat) => {
          const active = category === cat.id;
          const catCount = categoryCounts[cat.id] || 0;
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={active}
              disabled={disabled}
              onClick={() => setCategory(cat.id)}
              className={`shrink-0 ${
                compact ? 'h-8 px-2.5 text-[11px]' : 'h-9 px-3.5 text-xs'
              } rounded-xl border font-bold whitespace-nowrap transition-all inline-flex items-center gap-1.5 ${
                active
                  ? 'bg-[#E2C275] border-[#E2C275] text-[#090A0F] shadow-sm shadow-[#E2C275]/25'
                  : 'bg-[#13151D] border-white/10 text-[#C5CBD9] hover:border-[#E2C275]/45 hover:text-white'
              }`}
            >
              <span>{isAr ? cat.labelAr : cat.labelEn}</span>
              <span
                className={`text-[10px] font-mono tabular-nums ${
                  active ? 'text-[#090A0F]/80' : 'text-[#8E96A9]'
                }`}
              >
                {catCount}
              </span>
            </button>
          );
        })}
      </div>

      {/* Empty Search State */}
      {visiblePresets.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#13151D] px-4 py-8 text-center space-y-2.5">
          <p className="text-sm font-bold text-white">
            {isAr
              ? `لم نجد قالباً مطابقاً لـ «${searchQuery}»`
              : `No templates match "${searchQuery}"`}
          </p>
          <p className="text-xs text-[#98A0B3]">
            {isAr
              ? 'جرّب كلمات مثل: إخباري، رياضي، طبخ، قرآن، ألعاب، إعلان، بودكاست.'
              : 'Try terms like news, sports, cooking, quran, gaming, ads, or podcast.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setCategory('all');
            }}
            className="h-9 px-4 rounded-xl bg-[#E2C275] hover:bg-[#ECD08B] text-[#090A0F] text-xs font-extrabold transition-colors"
          >
            {isAr ? 'عرض جميع القوالب (60)' : 'Show All 60 Templates'}
          </button>
        </div>
      ) : (
        /* Preset Cards Grid */
        <div
          className={`grid gap-2.5 ${
            compact
              ? 'grid-cols-1 sm:grid-cols-2 max-h-[340px] overflow-y-auto studio-scroll pe-0.5'
              : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
          }`}
        >
          {visiblePresets.map((preset) => {
            const isSelected = preset.id === selectedPresetId;
            const catMeta = AI_PRESET_CATEGORIES.find((c) => c.id === preset.category);
            const animMeta = TEXT_ANIMATIONS.find((a) => a.id === preset.config.captionAnimation);
            const filterMeta = getColorFilterPreset(preset.config.colorFilter || 'cinematic');
            const trMeta = TRANSITION_OPTIONS.find(
              (t) => t.id === (preset.config.transitionStyle || 'crossfade')
            );
            const musicPct = Math.round((preset.config.musicVolume ?? 0) * 100);

            return (
              <button
                key={preset.id}
                type="button"
                disabled={disabled}
                onClick={() => onSelectPreset(preset)}
                className={`group relative rounded-2xl text-start border transition-all flex flex-col justify-between gap-2.5 ${
                  compact ? 'p-3' : 'p-4'
                } ${
                  isSelected
                    ? 'bg-[#1A160D] border-[#E2C275] shadow-[0_0_18px_rgba(226,194,117,0.22)]'
                    : 'bg-[#13151D] border-white/10 hover:border-[#E2C275]/55 hover:bg-[#171A24]'
                }`}
              >
                <div className="flex items-start gap-3 w-full">
                  {/* Icon Tile */}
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

                  {/* Title + Clean Unboxed Metadata + Description */}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span
                        className={`${
                          compact ? 'text-xs' : 'text-[13.5px]'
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

                    {/* Zero-pill quiet metadata line */}
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10.5px] font-semibold text-[#98A0B3]">
                      {catMeta && (
                        <span className="text-[#C5CBD9] truncate max-w-[130px]">
                          {isAr ? catMeta.labelAr : catMeta.labelEn}
                        </span>
                      )}
                      <span aria-hidden="true">·</span>
                      <span dir="ltr" className="text-[#E2C275] tabular-nums">
                        {preset.aspectRatio}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-0.5 tabular-nums">
                        <Clock className="w-2.5 h-2.5" />
                        {isAr ? preset.suggestedDurationAr : preset.suggestedDurationEn}
                      </span>
                    </div>

                    <p
                      className={`${
                        compact ? 'text-[10.5px]' : 'text-[11.5px]'
                      } text-[#98A0B3] leading-snug line-clamp-2`}
                    >
                      {isAr ? preset.descAr : preset.descEn}
                    </p>
                  </div>
                </div>

                {/* Preset Recipe Summary & Action Footer */}
                <div className="w-full pt-2 border-t border-white/[0.06] flex items-center justify-between gap-2">
                  <span className="text-[10px] text-[#B4BCCB] truncate">
                    {[
                      animMeta ? (isAr ? animMeta.labelAr : animMeta.labelEn) : null,
                      isAr ? filterMeta.labelAr : filterMeta.labelEn,
                      trMeta ? (isAr ? trMeta.labelAr : trMeta.labelEn) : null,
                      musicPct > 0
                        ? isAr
                          ? `موسيقى ${musicPct}%`
                          : `Music ${musicPct}%`
                        : isAr
                          ? 'بدون موسيقى'
                          : 'No music',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                  <span
                    className={`text-[11px] font-bold px-2.5 py-1 rounded-lg transition-colors shrink-0 whitespace-nowrap ${
                      isSelected
                        ? 'bg-[#E2C275] text-[#090A0F]'
                        : 'bg-[#E2C275]/15 text-[#E2C275] group-hover:bg-[#E2C275] group-hover:text-[#090A0F]'
                    }`}
                  >
                    {isSelected
                      ? isAr
                        ? 'محدّد'
                        : 'Selected'
                      : isAr
                        ? 'تطبيق القالب'
                        : 'Apply'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

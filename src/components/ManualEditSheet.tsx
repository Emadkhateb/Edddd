import React, { useRef, useState } from 'react';
import {
  Film,
  Gauge,
  Music2,
  Plus,
  Scissors,
  SmilePlus,
  Subtitles,
  Type,
  Wand2,
} from 'lucide-react';
import { AspectRatio, Locale } from '../types/editor';

interface ManualEditSheetProps {
  open: boolean;
  locale: Locale;
  initialAspectRatio?: AspectRatio;
  onClose: () => void;
  onSelectMedia: (files: File[], aspectRatio: AspectRatio) => void;
}

interface AspectOption {
  id: AspectRatio;
  labelAr: string;
  labelEn: string;
  ratioText: string;
  iconClass: string;
}

const ASPECT_OPTIONS: AspectOption[] = [
  {
    id: '9:16',
    labelAr: 'تيك توك وريلز',
    labelEn: 'TikTok & Reels',
    ratioText: '9:16',
    iconClass: 'w-3.5 h-5.5',
  },
  {
    id: '16:9',
    labelAr: 'يوتيوب',
    labelEn: 'YouTube',
    ratioText: '16:9',
    iconClass: 'w-6 h-3.5',
  },
  {
    id: '1:1',
    labelAr: 'مربع',
    labelEn: 'Square',
    ratioText: '1:1',
    iconClass: 'w-4.5 h-4.5',
  },
  {
    id: '4:5',
    labelAr: 'منشور',
    labelEn: 'Post',
    ratioText: '4:5',
    iconClass: 'w-4 h-5',
  },
];

export function ManualEditSheet({
  open,
  locale,
  initialAspectRatio = '9:16',
  onClose,
  onSelectMedia,
}: ManualEditSheetProps) {
  const isAr = locale === 'ar';
  const [selectedAspect, setSelectedAspect] = useState<AspectRatio>(initialAspectRatio);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const features = [
    {
      id: 'trim',
      labelAr: 'قص وتقسيم وترتيب',
      labelEn: 'Trim, split & arrange',
      icon: Scissors,
    },
    {
      id: 'speed',
      labelAr: 'سرعة وحركة بطيئة',
      labelEn: 'Speed & slow motion',
      icon: Gauge,
    },
    {
      id: 'captions',
      labelAr: 'ترجمة تلقائية ذكية',
      labelEn: 'Smart auto captions',
      icon: Subtitles,
    },
    {
      id: 'audio',
      labelAr: 'موسيقى ومؤثرات صوتية',
      labelEn: 'Music & sound effects',
      icon: Music2,
    },
    {
      id: 'filters',
      labelAr: 'فلاتر ومؤثرات بصرية',
      labelEn: 'Filters & visual effects',
      icon: Wand2,
    },
    {
      id: 'transitions',
      labelAr: 'انتقالات احترافية',
      labelEn: 'Pro transitions',
      icon: Film,
    },
    {
      id: 'titles',
      labelAr: 'نصوص وموشن جرافيكس',
      labelEn: 'Titles & motion graphics',
      icon: Type,
    },
    {
      id: 'stickers',
      labelAr: 'ملصقات وصور فوق الفيديو',
      labelEn: 'Stickers & overlays',
      icon: SmilePlus,
    },
  ];

  const handleFilesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (list.length === 0) return;
    onSelectMedia(list, selectedAspect);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-end justify-center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-sheet-title"
    >
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-t-[28px] bg-[#16171C] border-t border-white/10 shadow-2xl px-4 sm:px-6 pt-3 pb-safe"
      >
        {/* Subtle drag handle */}
        <div className="flex justify-center mb-4">
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="w-12 h-1 rounded-full bg-white/20 hover:bg-white/35 transition-colors"
          />
        </div>

        {/* Header */}
        <div className="space-y-2 mb-5">
          <h2 id="manual-sheet-title" className="text-xl font-extrabold text-white">
            {isAr ? 'مونتاج يدوي — مجاناً' : 'Manual Editing — Free'}
          </h2>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-0.5 rounded-full bg-[#1E3B2B] border border-[#5CE08C]/25 text-[#5CE08C] text-[11px] font-bold">
              {isAr ? 'مجاني' : 'Free'}
            </span>
            <span className="text-xs text-[#98A0B3]">
              {isAr
                ? 'جميع هذه الأدوات مجانية بالكامل وبدون اشتراك'
                : 'All of these tools are completely free with no subscription'}
            </span>
          </div>
        </div>

        {/* 2×4 Feature Grid */}
        <div className="grid grid-cols-2 gap-2.5 mb-6">
          {features.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.id}
                className="flex items-center gap-2.5 px-3.5 py-3 rounded-xl bg-[#202229] border border-white/[0.06]"
              >
                <Icon className="w-4 h-4 text-[#E2C275] shrink-0" />
                <span className="text-[11.5px] sm:text-xs font-semibold text-[#E6E9F2] leading-snug">
                  {isAr ? feat.labelAr : feat.labelEn}
                </span>
              </div>
            );
          })}
        </div>

        {/* Aspect Ratio Selector */}
        <div className="space-y-2.5 mb-6">
          <h3 className="text-xs font-bold text-[#98A0B3]">
            {isAr ? 'مقاس الفيديو' : 'Video Aspect Ratio'}
          </h3>
          <div className="grid grid-cols-4 gap-2 sm:gap-2.5">
            {ASPECT_OPTIONS.map((opt) => {
              const active = selectedAspect === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSelectedAspect(opt.id)}
                  className={`py-3.5 px-1.5 rounded-2xl border flex flex-col items-center justify-center gap-2 transition-all ${
                    active
                      ? 'bg-[#252014] border-[#E2C275] shadow-md shadow-[#E2C275]/10'
                      : 'bg-[#202229] border-white/[0.06] hover:border-white/20'
                  }`}
                >
                  <span
                    className={`rounded-[4px] border-[1.75px] block ${opt.iconClass} ${
                      active ? 'border-[#E2C275]' : 'border-[#C5CBD9]'
                    }`}
                  />
                  <div className="text-center leading-tight space-y-0.5">
                    <div
                      className={`text-[11px] font-bold ${
                        active ? 'text-[#E2C275]' : 'text-[#E6E9F2]'
                      }`}
                    >
                      {isAr ? opt.labelAr : opt.labelEn}
                    </div>
                    <div
                      dir="ltr"
                      className={`text-[10px] font-mono tabular-nums ${
                        active ? 'text-[#E2C275]/85' : 'text-[#8B93A7]'
                      }`}
                    >
                      {opt.ratioText}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Hidden multi-file picker */}
        <input
          ref={fileInputRef}
          type="file"
          accept="video/*,image/*"
          multiple
          onChange={handleFilesChange}
          className="hidden"
        />

        {/* Primary Gold CTA Button */}
        <div className="pb-4">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full h-14 rounded-2xl bg-[#E2C275] hover:bg-[#ECD08B] active:scale-[0.99] text-[#090A0F] font-extrabold text-base flex items-center justify-center gap-2 shadow-lg shadow-[#E2C275]/20 transition-all"
          >
            <Plus className="w-5 h-5 stroke-[2.5]" />
            <span>{isAr ? 'اختر الفيديوهات والصور' : 'Choose Videos & Photos'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

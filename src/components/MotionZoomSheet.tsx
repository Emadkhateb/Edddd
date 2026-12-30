import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Ban,
  Check,
  Maximize2,
  Minimize2,
  Sparkles,
  Waves,
  X,
  Zap,
} from 'lucide-react';
import { Locale, MotionEffectId, VideoClip } from '../types/editor';

export interface MotionEffectPresetDef {
  id: MotionEffectId;
  labelAr: string;
  labelEn: string;
  descAr: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const MOTION_EFFECT_PRESETS: MotionEffectPresetDef[] = [
  {
    id: 'none',
    labelAr: 'بدون حركة',
    labelEn: 'None',
    descAr: 'ثابت بدون تكبير',
    icon: Ban,
  },
  {
    id: 'zoom-in',
    labelAr: 'تكبير بطيء',
    labelEn: 'Zoom In',
    descAr: '1.0 ← 1.25 ناعم',
    icon: Maximize2,
  },
  {
    id: 'zoom-out',
    labelAr: 'تصغير بطيء',
    labelEn: 'Zoom Out',
    descAr: '1.25 ← 1.0 ناعم',
    icon: Minimize2,
  },
  {
    id: 'punch-zoom',
    labelAr: 'تكبير مفاجئ',
    labelEn: 'Punch Zoom',
    descAr: 'دخول حماسي سريع',
    icon: Zap,
  },
  {
    id: 'pan-right',
    labelAr: 'تحريك لليمين',
    labelEn: 'Pan Right',
    descAr: 'حركة أفقية ناعمة',
    icon: ArrowRight,
  },
  {
    id: 'pan-left',
    labelAr: 'تحريك لليسار',
    labelEn: 'Pan Left',
    descAr: 'حركة أفقية ناعمة',
    icon: ArrowLeft,
  },
  {
    id: 'handheld',
    labelAr: 'اهتزاز كاميرا',
    labelEn: 'Handheld',
    descAr: 'حركة يدوية حيوية',
    icon: Waves,
  },
];

interface MotionZoomSheetProps {
  open: boolean;
  locale: Locale;
  clip: VideoClip | null;
  clipNumber?: number;
  clipsCount: number;
  onClose: () => void;
  onUpdateClip: (id: string, updater: (clip: VideoClip) => VideoClip) => void;
  onApplyMotionAll: (effect: MotionEffectId | 'auto-variety', intensity: number) => void;
  onSeekToClipStart?: (clip: VideoClip) => void;
}

export function MotionZoomSheet({
  open,
  locale,
  clip,
  clipNumber,
  clipsCount,
  onClose,
  onUpdateClip,
  onApplyMotionAll,
  onSeekToClipStart,
}: MotionZoomSheetProps) {
  const isAr = locale === 'ar';
  const [selectedEffect, setSelectedEffect] = useState<MotionEffectId>(
    clip?.motion.motionEffect || 'none'
  );
  const [intensity, setIntensity] = useState<number>(clip?.motion.motionIntensity ?? 1.0);

  useEffect(() => {
    if (!open) return;
    setSelectedEffect(clip?.motion.motionEffect || 'none');
    setIntensity(clip?.motion.motionIntensity ?? 1.0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, clip?.id]);

  if (!open) return null;

  const handleSelectEffect = (id: MotionEffectId) => {
    setSelectedEffect(id);
    if (clip) {
      // Apply immediately to the selected clip so the user can preview it live on the canvas
      onUpdateClip(clip.id, (c) => ({
        ...c,
        motion: {
          ...c.motion,
          motionEffect: id,
          motionIntensity: intensity,
          scaleStart: id === 'zoom-out' ? 1.25 : 1.0,
          scaleEnd: id === 'zoom-in' ? 1.25 : id === 'punch-zoom' ? 1.28 : 1.0,
          panXStart: id === 'pan-right' ? -6 : id === 'pan-left' ? 6 : 0,
          panXEnd: id === 'pan-right' ? 6 : id === 'pan-left' ? -6 : 0,
        },
      }));
      onSeekToClipStart?.(clip);
    }
  };

  const handleIntensityChange = (val: number) => {
    const next = Math.max(0.4, Math.min(1.6, Number(val.toFixed(2))));
    setIntensity(next);
    if (clip && selectedEffect !== 'none') {
      onUpdateClip(clip.id, (c) => ({
        ...c,
        motion: {
          ...c.motion,
          motionEffect: selectedEffect,
          motionIntensity: next,
        },
      }));
    }
  };

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 bg-[#11131A] border-t border-white/12 rounded-t-3xl shadow-[0_-14px_45px_rgba(0,0,0,0.88)] flex flex-col max-h-[62dvh] overflow-hidden"
      role="dialog"
      aria-modal="false"
      aria-label={isAr ? 'حركة وتكبير' : 'Zoom & Motion'}
    >
      {/* Header */}
      <div className="shrink-0 px-4 pt-2.5 pb-2 border-b border-white/[0.06] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
            <Maximize2 className="w-4 h-4 text-[#E2C275]" />
            <span>{isAr ? 'حركة وتكبير (Ken Burns)' : 'Zoom & Motion'}</span>
          </h2>
          <p className="text-[11px] text-[#E2C275]/90 font-semibold truncate">
            {clip && clipNumber
              ? isAr
                ? `اللقطة رقم #${clipNumber} من ${clipsCount} — اضغط للمعاينة الفورية`
                : `Clip #${clipNumber} of ${clipsCount} — tap to preview live`
              : isAr
                ? 'اختر لقطة من الخط الزمني لتعديل حركتها'
                : 'Select a clip on the timeline'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={isAr ? 'إغلاق' : 'Close'}
          className="w-8 h-8 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-[#C5CBD9] hover:text-white flex items-center justify-center shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Motion Effect Cards Grid */}
      <div className="flex-1 min-h-0 overflow-y-auto studio-scroll px-4 py-3 space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {MOTION_EFFECT_PRESETS.map((preset) => {
            const Icon = preset.icon;
            const active = selectedEffect === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                disabled={!clip}
                onClick={() => handleSelectEffect(preset.id)}
                className={`p-2.5 rounded-2xl border flex items-center gap-2.5 text-start transition-all active:scale-[0.98] disabled:opacity-40 ${
                  active
                    ? 'bg-[#211C12] border-[#E2C275] shadow-[0_0_0_1px_rgba(226,194,117,0.35)]'
                    : 'bg-[#15171F] border-white/8 hover:border-[#E2C275]/45'
                }`}
              >
                <span
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                    active
                      ? 'bg-[#E2C275] text-[#090A0F]'
                      : 'bg-white/[0.06] text-[#E2C275]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-extrabold text-white truncate">
                    {isAr ? preset.labelAr : preset.labelEn}
                  </span>
                  <span className="block text-[10px] text-[#98A0B3] truncate">
                    {preset.descAr}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {/* Intensity Slider */}
        {selectedEffect !== 'none' && (
          <div className="px-3 py-2 rounded-xl bg-[#15171F] border border-white/8 flex items-center gap-3 text-xs">
            <span className="font-bold text-[#C5CBD9] whitespace-nowrap">
              {isAr ? 'قوة الحركة' : 'Intensity'}
            </span>
            <input
              type="range"
              min={0.4}
              max={1.6}
              step={0.1}
              value={intensity}
              onChange={(e) => handleIntensityChange(Number(e.target.value))}
              className="studio-range flex-1"
            />
            <span dir="ltr" className="font-mono font-bold text-[#E2C275] w-10 text-end">
              {Math.round(intensity * 100)}%
            </span>
          </div>
        )}
      </div>

      {/* Compact Action Footer: Apply This Clip / Auto-Variety All */}
      <div className="shrink-0 px-4 py-2.5 pb-safe bg-[#0E1016] border-t border-white/8 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onClose}
          className="h-10 px-3 rounded-xl bg-[#E2C275] hover:bg-[#ECD08B] text-[#090A0F] font-extrabold text-xs flex items-center justify-center gap-1.5 shadow shadow-[#E2C275]/20 active:scale-[0.99]"
        >
          <Check className="w-4 h-4 stroke-[2.8]" />
          <span>{isAr ? 'حفظ لهذه اللقطة' : 'Done'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onApplyMotionAll('auto-variety', intensity);
            onClose();
          }}
          className="h-10 px-3 rounded-xl bg-[#1A1D28] hover:bg-[#232738] border border-[#E2C275]/75 text-[#E2C275] font-extrabold text-xs flex items-center justify-center gap-1.5 active:scale-[0.99]"
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">
            {isAr ? `توزيع متنوع للكل (${clipsCount})` : `Auto-Variety All`}
          </span>
        </button>
      </div>
    </div>
  );
}

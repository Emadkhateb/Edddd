import React, { useEffect, useMemo, useState } from 'react';
import { Check, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import {
  TRANSITION_CATEGORIES,
  TRANSITION_LIBRARY,
  TransitionCategoryId,
  TransitionLibraryItem,
} from '../data/transitions';
import { Locale, TransitionType, VideoClip } from '../types/editor';
import { previewLibrarySfx } from '../utils/sfxLibrary';

interface TransitionsSheetProps {
  open: boolean;
  locale: Locale;
  clip: VideoClip | null;
  /** 1-based position of the selected clip on Track 1 (e.g. 2 for "#2") */
  clipNumber?: number;
  clipsCount: number;
  onClose: () => void;
  onUpdateClip: (id: string, updater: (clip: VideoClip) => VideoClip) => void;
  onApplyTransitionToAll: (
    type: TransitionType,
    duration: number,
    autoSfx?: { sfxId: string; name: string; duration: number } | null
  ) => void;
  onAttachAutoSfxAtCut?: (
    cutTime: number,
    sfxId: string,
    name: string,
    duration: number
  ) => void;
}

export function TransitionsSheet({
  open,
  locale,
  clip,
  clipNumber,
  clipsCount,
  onClose,
  onUpdateClip,
  onApplyTransitionToAll,
  onAttachAutoSfxAtCut,
}: TransitionsSheetProps) {
  const isAr = locale === 'ar';
  const [category, setCategory] = useState<TransitionCategoryId>('all');
  const [autoSfx, setAutoSfx] = useState<boolean>(true);
  const [draftType, setDraftType] = useState<TransitionType>(
    clip?.transitionIn || 'crossfade'
  );
  const [draftDuration, setDraftDuration] = useState<number>(
    Math.max(0.2, Math.min(1.5, clip?.transitionDuration ?? 0.6))
  );

  // Reset draft ONLY when opening the sheet or switching to a different cut junction
  useEffect(() => {
    if (!open) return;
    setDraftType(clip?.transitionIn && clip.transitionIn !== 'none' ? clip.transitionIn : clip?.transitionIn || 'crossfade');
    setDraftDuration(Math.max(0.2, Math.min(1.5, clip?.transitionDuration ?? 0.6)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, clip?.id]);

  const selectedType = draftType;
  const selectedDuration = draftDuration;

  const filtered = useMemo(() => {
    if (category === 'all') return TRANSITION_LIBRARY;
    return TRANSITION_LIBRARY.filter((item) => item.category === category);
  }, [category]);

  if (!open) return null;

  const activeMeta =
    TRANSITION_LIBRARY.find((t) => t.id === selectedType) || TRANSITION_LIBRARY[1];

  const handlePickTransition = (item: TransitionLibraryItem) => {
    // Select & preview locally for the active cut only without modifying other clips
    setDraftType(item.id);
    setDraftDuration(Math.max(0.2, Math.min(1.5, item.defaultDuration)));
    if (autoSfx && item.autoSfxId) {
      previewLibrarySfx(item.autoSfxId, 0.85);
    }
  };

  const handleDurationChange = (nextDur: number) => {
    const clamped = Math.max(0.2, Math.min(1.5, Number(nextDur.toFixed(1))));
    setDraftDuration(clamped);
  };

  const handleApplySingle = () => {
    if (!clip) {
      onClose();
      return;
    }
    onUpdateClip(clip.id, (c) => ({
      ...c,
      transitionIn: activeMeta.id,
      transitionDuration: selectedDuration,
    }));
    if (autoSfx && activeMeta.autoSfxId && activeMeta.id !== 'none') {
      previewLibrarySfx(activeMeta.autoSfxId, 0.85);
      if (onAttachAutoSfxAtCut && clip.start > 0.05) {
        onAttachAutoSfxAtCut(
          clip.start,
          activeMeta.autoSfxId,
          activeMeta.autoSfxName,
          activeMeta.autoSfxDuration
        );
      }
    }
    onClose();
  };

  const handleApplyAll = () => {
    const sfxPayload =
      autoSfx && activeMeta.autoSfxId && activeMeta.id !== 'none'
        ? {
            sfxId: activeMeta.autoSfxId,
            name: activeMeta.autoSfxName,
            duration: activeMeta.autoSfxDuration,
          }
        : null;
    onApplyTransitionToAll(activeMeta.id, selectedDuration, sfxPayload);
    if (sfxPayload) previewLibrarySfx(sfxPayload.sfxId, 0.85);
    onClose();
  };

  const renderPreviewBox = (item: TransitionLibraryItem) => {
    const baseBg = (
      <div className="absolute inset-0 bg-gradient-to-br from-[#1F2937] via-[#273449] to-[#0F172A] flex items-center justify-center">
        <span className="text-[10px] font-bold text-white/40">A</span>
      </div>
    );
    const nextLayerClass =
      'absolute inset-0 bg-gradient-to-br from-[#E2C275] via-[#C69C44] to-[#6B4E16] flex items-center justify-center text-[10px] font-black text-[#090A0F]';

    switch (item.previewKind) {
      case 'none':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10 flex">
            <div className="w-1/2 bg-[#1F2937] flex items-center justify-center text-[9px] font-bold text-white/60">A</div>
            <div className="w-1/2 bg-[#E2C275]/85 flex items-center justify-center text-[9px] font-black text-[#090A0F]">B</div>
          </div>
        );
      case 'fade':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10">
            {baseBg}
            <div className={`${nextLayerClass} tr-anim-fade`}>B</div>
          </div>
        );
      case 'dip-black':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10">
            <div className={nextLayerClass}>B</div>
            <div className="absolute inset-0 bg-black tr-anim-dip-black" />
          </div>
        );
      case 'dip-white':
      case 'flash-burst':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10">
            {baseBg}
            <div className="absolute inset-0 bg-white tr-anim-dip-black" />
          </div>
        );
      case 'wipe-right':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10">
            {baseBg}
            <div className={`${nextLayerClass} tr-anim-wipe-r`}>B</div>
          </div>
        );
      case 'wipe-left':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10">
            {baseBg}
            <div className={`${nextLayerClass} tr-anim-wipe-l`}>B</div>
          </div>
        );
      case 'wipe-up':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10">
            {baseBg}
            <div className={`${nextLayerClass} tr-anim-wipe-u`}>B</div>
          </div>
        );
      case 'wipe-down':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10">
            {baseBg}
            <div className={`${nextLayerClass} tr-anim-wipe-d`}>B</div>
          </div>
        );
      case 'iris':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10">
            {baseBg}
            <div className={`${nextLayerClass} tr-anim-iris`}>B</div>
          </div>
        );
      case 'zoom-in':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10">
            {baseBg}
            <div className={`${nextLayerClass} tr-anim-zoom-in`}>B</div>
          </div>
        );
      case 'zoom-out':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10">
            {baseBg}
            <div className={`${nextLayerClass} tr-anim-zoom-out`}>B</div>
          </div>
        );
      case 'slide-left':
      case 'whip-left':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10">
            {baseBg}
            <div className={`${nextLayerClass} tr-anim-slide-l`}>B</div>
          </div>
        );
      case 'slide-right':
      case 'whip-right':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10">
            {baseBg}
            <div className={`${nextLayerClass} tr-anim-slide-r`}>B</div>
          </div>
        );
      case 'whip-up':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10">
            {baseBg}
            <div className={`${nextLayerClass} tr-anim-whip-u`}>B</div>
          </div>
        );
      case 'whip-down':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10">
            {baseBg}
            <div className={`${nextLayerClass} tr-anim-whip-d`}>B</div>
          </div>
        );
      case 'spin':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10">
            {baseBg}
            <div className={`${nextLayerClass} tr-anim-spin`}>B</div>
          </div>
        );
      case 'glitch':
      case 'rgb':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10">
            <div className="absolute inset-0 bg-gradient-to-r from-[#06B6D4] via-[#1E293B] to-[#EC4899] opacity-80" />
            <div className="absolute inset-0 flex items-center justify-center text-[10px] font-black text-white tr-anim-glitch">
              RGB
            </div>
          </div>
        );
      case 'split-h':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10">
            {baseBg}
            <div className={`${nextLayerClass} tr-anim-split-h`}>B</div>
          </div>
        );
      case 'split-v':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10">
            {baseBg}
            <div className={`${nextLayerClass} tr-anim-split-v`}>B</div>
          </div>
        );
      case 'ripple':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10">
            <div className={`${nextLayerClass} tr-anim-ripple`}>B</div>
          </div>
        );
      case 'pixelate':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10">
            <div className="absolute inset-0 bg-[repeating-conic-gradient(#E2C275_0%_25%,#1E293B_0%_50%)] bg-[length:10px_10px] tr-anim-pixel" />
          </div>
        );
      case 'light-leak':
      case 'golden-fade':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10">
            {baseBg}
            <div className="absolute inset-y-0 -inset-x-4 bg-gradient-to-r from-transparent via-[#FBBF24] to-transparent tr-anim-leak" />
          </div>
        );
      case 'motion-blur':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10">
            {baseBg}
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#E2C275]/80 to-transparent blur-[3px] tr-anim-slide-r" />
          </div>
        );
      case 'cinema-bars':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10">
            {baseBg}
            <div className="absolute inset-x-0 top-0 bg-black tr-anim-bars" />
            <div className="absolute inset-x-0 bottom-0 bg-black tr-anim-bars" />
          </div>
        );
      case 'cinema-bars-v':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10">
            {baseBg}
            <div className="absolute inset-y-0 left-0 bg-black tr-anim-bars-v" />
            <div className="absolute inset-y-0 right-0 bg-black tr-anim-bars-v" />
          </div>
        );
      case 'film-burn':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10">
            {baseBg}
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,#FEF08A_0%,#F97316_45%,#DC2626_75%,transparent_100%)] tr-anim-film-burn mix-blend-screen" />
          </div>
        );
      case 'lens-blur':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10">
            {baseBg}
            <div className={`${nextLayerClass} tr-anim-lens-blur`}>B</div>
          </div>
        );
      case 'camera-flash':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10">
            {baseBg}
            <div className="absolute inset-0 bg-[#FFFDF5] tr-anim-camera-flash" />
          </div>
        );
      case 'whip-zoom-in':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10">
            {baseBg}
            <div className={`${nextLayerClass} tr-anim-whip-zoom-in`}>B</div>
          </div>
        );
      case 'whip-zoom-out':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10">
            {baseBg}
            <div className={`${nextLayerClass} tr-anim-whip-zoom-out`}>B</div>
          </div>
        );
      case 'spin-3d':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10">
            {baseBg}
            <div className={`${nextLayerClass} tr-anim-spin-3d`}>3D</div>
          </div>
        );
      case 'impact-shake':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10">
            <div className={`${nextLayerClass} tr-anim-shake`}>B</div>
          </div>
        );
      case 'cyber-slice':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10">
            {baseBg}
            <div className="absolute inset-0 bg-gradient-to-r from-[#22D3EE] via-[#E2C275] to-[#A855F7] flex items-center justify-center text-[9px] font-black text-[#090A0F] tr-anim-cyber-slice">
              SLICE
            </div>
          </div>
        );
      case 'vhs-scanline':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10 bg-[#0F172A]">
            <div className="absolute inset-0 bg-[repeating-linear-gradient(0deg,rgba(255,255,255,0.08)_0px,rgba(255,255,255,0.08)_1px,transparent_1px,transparent_4px)]" />
            <div className="absolute inset-x-0 h-2.5 bg-gradient-to-b from-transparent via-[#E2C275]/80 to-transparent tr-anim-vhs" />
            <span className="absolute inset-0 flex items-center justify-center text-[9px] font-mono font-bold text-white/80">
              VHS
            </span>
          </div>
        );
      case 'mirror-kaleido':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10 flex">
            <div className="w-1/2 bg-gradient-to-br from-[#1E293B] to-[#E2C275] tr-anim-mirror" />
            <div className="w-1/2 bg-gradient-to-bl from-[#1E293B] to-[#E2C275] tr-anim-mirror" />
          </div>
        );
      case 'diamond-wipe':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10">
            {baseBg}
            <div className={`${nextLayerClass} tr-anim-diamond`}>B</div>
          </div>
        );
      case 'venetian-blinds':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10">
            {baseBg}
            <div className="absolute inset-0 flex flex-col justify-between p-[1px] gap-[2px]">
              <span className="flex-1 bg-[#E2C275] rounded-[1px] tr-anim-blinds" />
              <span className="flex-1 bg-[#D4AF37] rounded-[1px] tr-anim-blinds" style={{ animationDelay: '0.08s' }} />
              <span className="flex-1 bg-[#E2C275] rounded-[1px] tr-anim-blinds" style={{ animationDelay: '0.16s' }} />
              <span className="flex-1 bg-[#C69C44] rounded-[1px] tr-anim-blinds" style={{ animationDelay: '0.24s' }} />
            </div>
          </div>
        );
      case 'page-flip-3d':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10">
            <div className={nextLayerClass}>B</div>
            <div className="absolute inset-0 bg-gradient-to-br from-[#1F2937] to-[#334155] flex items-center justify-center text-[10px] font-bold text-white/75 tr-anim-page-flip">
              A
            </div>
          </div>
        );
      case 'fisheye-warp':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10 bg-[#0F172A]">
            <div className={`${nextLayerClass} tr-anim-fisheye`}>B</div>
          </div>
        );
      case 'swirl-vortex':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10 bg-[#0F172A] flex items-center justify-center">
            <div className="w-12 h-12 rounded-full bg-[conic-gradient(from_0deg,#E2C275,#1E293B,#C69C44,#0F172A,#E2C275)] tr-anim-swirl" />
          </div>
        );
      case 'elastic-stretch':
        return (
          <div className="relative w-full h-11 rounded-lg overflow-hidden border border-white/10">
            {baseBg}
            <div className={`${nextLayerClass} tr-anim-elastic`}>B</div>
          </div>
        );
      default:
        return baseBg;
    }
  };

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 bg-[#11131A] border-t border-white/12 rounded-t-3xl shadow-[0_-14px_45px_rgba(0,0,0,0.88)] flex flex-col max-h-[80dvh] overflow-hidden"
      role="dialog"
      aria-modal="false"
      aria-label={isAr ? 'مكتبة الانتقالات البصرية' : 'Transitions Library'}
    >
      {/* Header */}
      <div className="shrink-0 px-4 pt-2.5 pb-2.5 flex items-center justify-between gap-2 border-b border-white/[0.06]">
        <div className="min-w-0">
          <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#E2C275]" />
            <span>{isAr ? 'مكتبة الانتقالات البصرية' : 'Transitions Library'}</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#E2C275]/15 border border-[#E2C275]/35 text-[#E2C275] font-bold">
              {TRANSITION_LIBRARY.length - 1}
            </span>
          </h2>
          <p className="text-[11px] text-[#E2C275]/90 font-semibold truncate">
            {clip && clipNumber
              ? isAr
                ? `تعديل انتقال اللقطة رقم #${clipNumber} من ${clipsCount}`
                : `Editing transition for clip #${clipNumber} of ${clipsCount}`
              : isAr
                ? `اختر انتقالاً لتطبيقه على إحدى اللقطات (${clipsCount})`
                : `Pick a transition to apply (${clipsCount} clips)`}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={isAr ? 'إغلاق' : 'Close'}
          className="w-8.5 h-8.5 rounded-xl bg-white/6 hover:bg-white/12 text-[#C5CBD9] hover:text-white flex items-center justify-center shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Category Filter Chips */}
      <div className="shrink-0 px-4 py-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-white/[0.05]">
        {TRANSITION_CATEGORIES.map((cat) => {
          const active = category === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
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

      {/* Scrollable Transitions Grid */}
      <div className="flex-1 min-h-0 overflow-y-auto studio-scroll px-4 py-3">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
          {filtered.map((item) => {
            const isSelected = selectedType === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handlePickTransition(item)}
                className={`p-2 rounded-2xl border flex flex-col gap-1.5 text-start transition-all active:scale-[0.98] relative ${
                  isSelected
                    ? 'bg-[#1E2230] border-[#E2C275] shadow-[0_0_0_1px_rgba(226,194,117,0.4)]'
                    : 'bg-[#15171F] border-white/8 hover:border-[#E2C275]/45'
                }`}
              >
                {renderPreviewBox(item)}
                {isSelected && (
                  <span className="absolute top-3 end-3 w-4 h-4 rounded-full bg-[#E2C275] text-[#090A0F] flex items-center justify-center shadow">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </span>
                )}
                <div className="px-0.5 space-y-0.5">
                  <div className="text-[11px] font-bold text-[#F1F5F9] truncate">
                    {isAr ? item.labelAr : item.labelEn}
                  </div>
                  <div className="text-[9.5px] text-[#8B949E] truncate">{item.descAr}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sticky Bottom Controls: Duration (0.2–1.5s) + Auto SFX + Apply All Gold CTA */}
      <div className="shrink-0 px-4 py-3 pb-safe bg-[#0E1016] border-t border-white/8 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Duration Slider */}
          <label className="flex items-center gap-2.5 flex-1 min-w-[200px] text-xs">
            <span className="text-[#C5CBD9] font-semibold whitespace-nowrap">
              {isAr ? 'مدة الانتقال' : 'Duration'}
            </span>
            <input
              type="range"
              min={0.2}
              max={1.5}
              step={0.1}
              value={Math.max(0.2, Math.min(1.5, selectedDuration))}
              onChange={(e) => handleDurationChange(Number(e.target.value))}
              className="studio-range flex-1"
            />
            <span
              dir="ltr"
              className="font-mono tabular-nums font-bold text-[#E2C275] w-11 text-end"
            >
              {selectedDuration.toFixed(1)}s
            </span>
          </label>

          {/* Auto SFX Toggle */}
          <button
            type="button"
            onClick={() => setAutoSfx((v) => !v)}
            className={`h-8 px-3 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              autoSfx
                ? 'bg-[#E2C275]/15 border-[#E2C275]/60 text-[#E2C275]'
                : 'bg-[#15171F] border-white/12 text-[#98A0B3] hover:text-white'
            }`}
          >
            {autoSfx ? (
              <Volume2 className="w-3.5 h-3.5" />
            ) : (
              <VolumeX className="w-3.5 h-3.5" />
            )}
            <span>
              {isAr ? 'ربط صوت انتقال تلقائي' : 'Auto SFX'}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!clip}
            onClick={handleApplySingle}
            className="min-h-11 py-1.5 px-2 rounded-2xl bg-[#E2C275] hover:bg-[#ECD08B] disabled:opacity-40 text-[#090A0F] font-extrabold text-[11px] sm:text-xs flex items-center justify-center gap-1 shadow-lg shadow-[#E2C275]/20 active:scale-[0.99] transition-colors leading-tight text-center"
          >
            <Check className="w-3.5 h-3.5 stroke-[2.8] shrink-0" />
            <span>
              {isAr ? 'تطبيق على هذه اللقطة فقط' : 'Apply to this clip only'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleApplyAll}
            className="min-h-11 py-1.5 px-2 rounded-2xl bg-[#1A1D28] hover:bg-[#232738] border border-[#E2C275]/75 text-[#E2C275] font-extrabold text-[11px] sm:text-xs flex items-center justify-center gap-1 active:scale-[0.99] transition-colors leading-tight text-center"
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>
              {isAr
                ? `تطبيق على كل اللقطات${clipsCount > 1 ? ` (${clipsCount})` : ''}`
                : `Apply to all (${clipsCount})`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

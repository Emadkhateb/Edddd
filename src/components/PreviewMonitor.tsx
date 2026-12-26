import React, { useRef, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Columns2,
  MousePointer2,
  Palette,
  Pause,
  Play,
  Repeat,
  Shield,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ASPECT_RATIOS, SAFE_ZONES, UI_COPY, formatTimecode } from '../data/presets';
import { AspectRatio, Locale, SafeZoneMode } from '../types/editor';

type MonitorMode = 'timeline' | 'source' | 'compare';

interface PreviewMonitorProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  currentTime: number;
  duration: number;
  fps: number;
  isPlaying: boolean;
  isLooping: boolean;
  isMuted: boolean;
  aspectRatio: AspectRatio;
  safeZone: SafeZoneMode;
  compareSplit: number | null;
  playbackSpeed: number;
  inPoint: number | null;
  outPoint: number | null;
  isEmpty?: boolean;
  locale: Locale;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onStepFrame: (delta: number) => void;
  onToggleLoop: () => void;
  onToggleMute: () => void;
  onPlaybackSpeedChange: (speed: number) => void;
  onSetInPoint: () => void;
  onSetOutPoint: () => void;
  onClearInOut: () => void;
  onAspectChange: (ratio: AspectRatio) => void;
  onSafeZoneChange: (zone: SafeZoneMode) => void;
  onCompareSplitChange: (split: number | null) => void;
  onGrabFrame: () => void;
  onOpenAiColor: () => void;
  onImportClick?: () => void;
}

export function PreviewMonitor({
  canvasRef,
  currentTime,
  duration,
  fps,
  isPlaying,
  isLooping,
  isMuted,
  aspectRatio,
  safeZone,
  compareSplit,
  playbackSpeed,
  inPoint,
  outPoint,
  isEmpty = false,
  locale,
  onTogglePlay,
  onSeek,
  onStepFrame,
  onToggleLoop,
  onToggleMute,
  onPlaybackSpeedChange,
  onSetInPoint,
  onSetOutPoint,
  onClearInOut,
  onAspectChange,
  onSafeZoneChange,
  onCompareSplitChange,
  onGrabFrame,
  onOpenAiColor,
  onImportClick,
}: PreviewMonitorProps) {
  const copy = UI_COPY[locale];
  const isAr = locale === 'ar';
  const scrubberRef = useRef<HTMLDivElement>(null);
  const [draggingSplit, setDraggingSplit] = useState(false);
  const [scrubbing, setScrubbing] = useState(false);
  const [previewMode, setPreviewMode] = useState<MonitorMode>('timeline');
  const [monitorZoom, setMonitorZoom] = useState<'fit' | '50' | '100' | '150'>('fit');

  const ratioObj = ASPECT_RATIOS.find((r) => r.id === aspectRatio) || ASPECT_RATIOS[0];

  const handleModeSwitch = (mode: MonitorMode) => {
    setPreviewMode(mode);
    if (mode === 'compare') {
      onCompareSplitChange(compareSplit ?? 0.5);
    } else if (mode === 'source') {
      onCompareSplitChange(0.99);
    } else {
      onCompareSplitChange(null);
    }
  };

  const updateSplitFromPointer = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.max(0.05, Math.min(0.95, (clientX - rect.left) / Math.max(1, rect.width)));
    onCompareSplitChange(ratio);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (previewMode !== 'compare' && compareSplit === null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingSplit(true);
    updateSplitFromPointer(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingSplit) return;
    updateSplitFromPointer(e.clientX);
  };

  const handleScrub = (clientX: number) => {
    const el = scrubberRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    onSeek(pct * duration);
  };

  const playheadPct = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;
  const inPct = inPoint !== null && duration > 0 ? Math.min(100, Math.max(0, (inPoint / duration) * 100)) : null;
  const outPct = outPoint !== null && duration > 0 ? Math.min(100, Math.max(0, (outPoint / duration) * 100)) : null;
  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <section className="order-1 landscape:order-2 lg:order-2 flex-1 min-w-0 min-h-[180px] landscape:min-h-0 flex flex-col bg-[#20242C] border border-[#111419] overflow-hidden">
      {/* Classic 3-tab Monitor Mode Strip (Source | Timeline | Compare) */}
      <div className="h-7 [@media(max-height:520px)]:h-6 lg:h-8 shrink-0 bg-[#2A2F3A] border-b border-[#111419] grid grid-cols-3 text-xs font-semibold">
        <button
          type="button"
          onClick={() => handleModeSwitch('source')}
          className={`transition-colors border-e border-[#1A1D24] whitespace-nowrap truncate ${
            previewMode === 'source'
              ? 'bg-[#20242C] text-[#E88224] border-b-2 border-b-[#E88224]'
              : 'text-[#B3BCC9] hover:text-[#E2E8F0] hover:bg-[#323845]'
          }`}
        >
          {isAr ? 'المصدر الأصلي' : 'Source'}
        </button>
        <button
          type="button"
          onClick={() => handleModeSwitch('timeline')}
          className={`transition-colors border-e border-[#1A1D24] whitespace-nowrap truncate ${
            previewMode === 'timeline'
              ? 'bg-[#20242C] text-[#E88224] border-b-2 border-b-[#E88224]'
              : 'text-[#B3BCC9] hover:text-[#E2E8F0] hover:bg-[#323845]'
          }`}
        >
          {isAr ? 'المخطط الزمني' : 'Timeline'}
        </button>
        <button
          type="button"
          onClick={() => handleModeSwitch('compare')}
          className={`transition-colors whitespace-nowrap truncate ${
            previewMode === 'compare'
              ? 'bg-[#20242C] text-[#E88224] border-b-2 border-b-[#E88224]'
              : 'text-[#B3BCC9] hover:text-[#E2E8F0] hover:bg-[#323845]'
          }`}
        >
          {isAr ? 'قبل / بعد' : 'Before / After'}
        </button>
      </div>

      {/* Contextual Mini-Bar directly above Preview Frame (hidden on very short landscape phones; quick rail stays visible) */}
      <div className="h-7 lg:h-8 [@media(max-height:520px)]:hidden shrink-0 px-2 bg-[#252A34] border-b border-[#181C23] flex items-center justify-between gap-2 text-[11px] overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-2 shrink-0">
          <label className="flex items-center gap-1 text-[#98A3B3] whitespace-nowrap">
            <span>{copy.aspectRatio}:</span>
            <select
              value={aspectRatio}
              onChange={(e) => onAspectChange(e.target.value as AspectRatio)}
              className="bg-[#1B1F26] text-[#E2E8F0] px-1.5 py-0.5 rounded-sm border border-[rgba(180,194,214,0.18)] text-[11px]"
            >
              {ASPECT_RATIOS.map((r) => (
                <option key={r.id} value={r.id}>
                  {isAr ? r.labelAr : r.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-1 text-[#98A3B3] whitespace-nowrap">
            <span>{copy.safeZones}:</span>
            <select
              value={safeZone}
              onChange={(e) => onSafeZoneChange(e.target.value as SafeZoneMode)}
              className="bg-[#1B1F26] text-[#E2E8F0] px-1.5 py-0.5 rounded-sm border border-[rgba(180,194,214,0.18)] text-[11px]"
            >
              {SAFE_ZONES.map((z) => (
                <option key={z.id} value={z.id}>
                  {isAr ? z.labelAr : z.labelEn}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenAiColor}
            className="flex items-center gap-1 px-2 py-0.5 rounded-sm bg-[#2D333F] text-[#E88224] hover:bg-[#3A4252] border border-[rgba(232,130,36,0.35)] whitespace-nowrap"
          >
            <Palette className="w-3 h-3" />
            <span>{isAr ? 'تلوين ذكي' : 'AI Color'}</span>
          </button>
          <button
            type="button"
            onClick={onGrabFrame}
            title={copy.exportPng}
            className="flex items-center gap-1 px-2 py-0.5 rounded-sm bg-[#2D333F] text-[#E2E8F0] hover:bg-[#3A4252] border border-[rgba(180,194,214,0.18)] whitespace-nowrap"
          >
            <Camera className="w-3 h-3" />
            <span>{copy.grabFrameShort}</span>
          </button>
        </div>
      </div>

      {/* Preview Stage + Slim Vertical Quick-Tool Column */}
      <div className="flex-1 min-h-0 flex bg-[#16191F] overflow-hidden">
        {/* Mini quick tool column matching screenshot */}
        <div className="w-8 shrink-0 bg-[#232730] border-e border-[#14171D] flex flex-col items-center py-1.5 gap-1 overflow-y-auto no-scrollbar">
          <button
            type="button"
            onClick={() => handleModeSwitch('timeline')}
            title={isAr ? 'معاينة عادية' : 'Normal View'}
            className={`w-6 h-6 rounded-sm flex items-center justify-center ${
              previewMode === 'timeline' ? 'bg-[#E88224] text-[#111419]' : 'text-[#98A3B3] hover:text-[#E2E8F0]'
            }`}
          >
            <MousePointer2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleModeSwitch(previewMode === 'compare' ? 'timeline' : 'compare')}
            title={copy.compare}
            className={`w-6 h-6 rounded-sm flex items-center justify-center ${
              previewMode === 'compare' ? 'bg-[#E88224] text-[#111419]' : 'text-[#98A3B3] hover:text-[#E2E8F0]'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onSafeZoneChange(safeZone === 'none' ? 'reels' : 'none')}
            title={copy.safeZones}
            className={`w-6 h-6 rounded-sm flex items-center justify-center ${
              safeZone !== 'none' ? 'bg-[#E88224]/25 text-[#E88224]' : 'text-[#98A3B3] hover:text-[#E2E8F0]'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onOpenAiColor}
            title={isAr ? 'المُلوِّن الذكي' : 'Smart Color'}
            className="w-6 h-6 rounded-sm flex items-center justify-center text-[#98A3B3] hover:text-[#E88224]"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Crisp Centered Video Monitor */}
        <div
          dir="ltr"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={() => setDraggingSplit(false)}
          className={`relative flex-1 min-w-0 min-h-0 p-1.5 lg:p-3 flex items-center justify-center overflow-hidden ${
            compareSplit !== null ? 'cursor-ew-resize select-none' : ''
          }`}
        >
          <canvas
            ref={canvasRef}
            width={ratioObj.width >= ratioObj.height ? 960 : Math.round((540 * ratioObj.width) / ratioObj.height)}
            height={ratioObj.width >= ratioObj.height ? Math.round((960 * ratioObj.height) / ratioObj.width) : 540}
            className={`block bg-[#0D1117] border shadow-md transition-transform duration-150 ${
              monitorZoom === 'fit' ? 'max-w-full max-h-full w-auto h-auto' : 'max-w-none max-h-none w-auto h-auto'
            } ${compareSplit !== null ? 'border-[#E88224]' : 'border-[#333A48]'}`}
            style={
              monitorZoom === 'fit'
                ? undefined
                : {
                    height: `${monitorZoom === '50' ? 50 : monitorZoom === '100' ? 100 : 150}%`,
                  }
            }
          />
          {isEmpty && onImportClick && (
            <button
              type="button"
              onClick={onImportClick}
              dir={isAr ? 'rtl' : 'ltr'}
              className="absolute top-[60%] left-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center gap-1.5 px-3.5 py-1.5 rounded-sm bg-[#E88224] text-[#111419] hover:bg-[#F29238] text-xs font-bold shadow-lg whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{isAr ? 'استيراد فيديو أو صورة' : 'Import Media'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Embedded Monitor Scrubber Strip (matching screenshot right under the preview) */}
      <div
        ref={scrubberRef}
        dir="ltr"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setScrubbing(true);
          handleScrub(e.clientX);
        }}
        onPointerMove={(e) => {
          if (scrubbing) handleScrub(e.clientX);
        }}
        onPointerUp={() => setScrubbing(false)}
        onPointerCancel={() => setScrubbing(false)}
        className="h-6 [@media(max-height:520px)]:h-5 lg:h-7 shrink-0 bg-[#1B1F26] border-t border-[#14171D] px-3 relative cursor-ew-resize touch-none select-none flex flex-col justify-between"
      >
        <div className="flex justify-between text-[9px] [@media(max-height:520px)]:text-[8px] font-mono tabular-nums text-[#8B949E] leading-none pt-0.5">
          {ticks.map((frac) => (
            <span key={frac}>{formatTimecode(duration * frac, fps)}</span>
          ))}
        </div>
        <div className="h-1.5 bg-[#2A2F3A] rounded-full mb-0.5 relative">
          {inPct !== null && outPct !== null && outPct > inPct && (
            <div
              className="absolute top-0 bottom-0 bg-[#E88224]/35 border-x border-[#E88224] rounded-[1px]"
              style={{ left: `${inPct}%`, width: `${outPct - inPct}%` }}
            />
          )}
          <div className="h-full bg-[#E88224]/45 rounded-full" style={{ width: `${playheadPct}%` }} />
          <span
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-3.5 bg-[#E2E8F0] border border-[#DC4C3E] rounded-[1px]"
            style={{ left: `${playheadPct}%` }}
          />
        </div>
      </div>

      {/* Classic Compact Transport Strip — Arabic RTL ordered */}
      <div className="h-8 [@media(max-height:520px)]:h-7 lg:h-9 shrink-0 px-2.5 bg-[#262B35] border-t border-[#14171D] flex items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-1.5 shrink-0">
          <select
            value={monitorZoom}
            onChange={(e) => setMonitorZoom(e.target.value as 'fit' | '50' | '100' | '150')}
            aria-label={isAr ? 'مقياس المعاينة' : 'Monitor zoom'}
            className="hidden sm:inline px-1.5 py-0.5 rounded-sm bg-[#1B1F26] border border-[rgba(180,194,214,0.16)] text-[#E2E8F0]"
          >
            <option value="fit">{isAr ? 'ملاءمة' : 'Fit'}</option>
            <option value="50">50%</option>
            <option value="100">100%</option>
            <option value="150">150%</option>
          </select>
          <select
            value={String(playbackSpeed)}
            onChange={(e) => onPlaybackSpeedChange(Number(e.target.value))}
            aria-label={isAr ? 'سرعة المعاينة' : 'Preview speed'}
            className="px-1.5 py-0.5 rounded-sm bg-[#1B1F26] border border-[rgba(180,194,214,0.16)] text-[#E2E8F0] font-mono"
          >
            <option value="0.5">0.5x</option>
            <option value="1">1x</option>
            <option value="1.5">1.5x</option>
            <option value="2">2x</option>
          </select>
          <div className="hidden md:flex items-center gap-0.5 ms-1" dir="ltr">
            <button
              type="button"
              onClick={onSetInPoint}
              title={isAr ? 'تحديد نقطة البداية (I)' : 'Mark In (I)'}
              className={`px-1.5 py-0.5 rounded-sm font-mono font-bold border text-[10px] ${
                inPoint !== null
                  ? 'bg-[#E88224]/25 border-[#E88224] text-[#F7B270]'
                  : 'bg-[#1B1F26] border-[rgba(180,194,214,0.16)] text-[#B3BCC9] hover:text-white'
              }`}
            >
              [
            </button>
            <button
              type="button"
              onClick={onSetOutPoint}
              title={isAr ? 'تحديد نقطة النهاية (O)' : 'Mark Out (O)'}
              className={`px-1.5 py-0.5 rounded-sm font-mono font-bold border text-[10px] ${
                outPoint !== null
                  ? 'bg-[#E88224]/25 border-[#E88224] text-[#F7B270]'
                  : 'bg-[#1B1F26] border-[rgba(180,194,214,0.16)] text-[#B3BCC9] hover:text-white'
              }`}
            >
              ]
            </button>
            {(inPoint !== null || outPoint !== null) && (
              <button
                type="button"
                onClick={onClearInOut}
                title={isAr ? 'إلغاء النطاق المحدد' : 'Clear In/Out'}
                className="px-1 py-0.5 text-[10px] text-[#98A3B3] hover:text-rose-400"
              >
                ×
              </button>
            )}
          </div>
        </div>

        {/* Center: Playback buttons mirrored properly in Arabic RTL */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleLoop}
            className={`p-1.5 rounded-sm transition-colors ${
              isLooping ? 'text-[#E88224] bg-[#E88224]/15' : 'text-[#98A3B3] hover:text-[#E2E8F0]'
            }`}
            title={copy.loop}
            aria-label={copy.loop}
          >
            <Repeat className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onSeek(0)}
            className="p-1.5 rounded-sm text-[#B3BCC9] hover:text-[#E2E8F0] hover:bg-[#323845]"
            title={copy.jumpStart}
            aria-label={copy.jumpStart}
          >
            {isAr ? <SkipForward className="w-3.5 h-3.5" /> : <SkipBack className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => onStepFrame(-1)}
            className="p-1.5 rounded-sm text-[#B3BCC9] hover:text-[#E2E8F0] hover:bg-[#323845]"
            title={copy.prevFrame}
            aria-label={copy.prevFrame}
          >
            {isAr ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            title={isPlaying ? copy.pause : copy.play}
            aria-label={isPlaying ? copy.pause : copy.play}
            className="w-7 h-7 rounded-sm bg-[#E88224] text-[#111419] hover:bg-[#F29238] flex items-center justify-center shrink-0"
          >
            {isPlaying ? (
              <Pause className="w-3.5 h-3.5 fill-current" />
            ) : (
              <Play className={`w-3.5 h-3.5 fill-current ${isAr ? 'scale-x-[-1]' : ''}`} />
            )}
          </button>

          <button
            type="button"
            onClick={() => onStepFrame(1)}
            className="p-1.5 rounded-sm text-[#B3BCC9] hover:text-[#E2E8F0] hover:bg-[#323845]"
            title={copy.nextFrame}
            aria-label={copy.nextFrame}
          >
            {isAr ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => onSeek(duration)}
            className="p-1.5 rounded-sm text-[#B3BCC9] hover:text-[#E2E8F0] hover:bg-[#323845]"
            title={copy.jumpEnd}
            aria-label={copy.jumpEnd}
          >
            {isAr ? <SkipBack className="w-3.5 h-3.5" /> : <SkipForward className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* End: Mute */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleMute}
            title={isMuted ? copy.unmute : copy.mute}
            aria-label={isMuted ? copy.unmute : copy.mute}
            className={`p-1.5 rounded-sm transition-colors ${
              isMuted ? 'text-rose-400 bg-rose-500/15' : 'text-[#98A3B3] hover:text-[#E2E8F0]'
            }`}
          >
            {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </section>
  );
}

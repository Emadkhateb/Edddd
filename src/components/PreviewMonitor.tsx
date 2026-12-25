import React, { useRef, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Languages,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Redo2,
  Repeat,
  SkipBack,
  SkipForward,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ASPECT_RATIOS, SAFE_ZONES, UI_COPY, formatTimecode } from '../data/presets';
import { AspectRatio, Locale, SafeZoneMode } from '../types/editor';

interface PreviewMonitorProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  currentTime: number;
  duration: number;
  fps: number;
  isPlaying: boolean;
  isLooping: boolean;
  isMuted: boolean;
  isFullscreen: boolean;
  aspectRatio: AspectRatio;
  safeZone: SafeZoneMode;
  compareSplit: number | null;
  canUndo: boolean;
  canRedo: boolean;
  locale: Locale;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onStepFrame: (delta: number) => void;
  onToggleLoop: () => void;
  onToggleMute: () => void;
  onToggleLandscapeFullscreen: () => void;
  onAspectChange: (ratio: AspectRatio) => void;
  onSafeZoneChange: (zone: SafeZoneMode) => void;
  onCompareSplitChange: (split: number | null) => void;
  onGrabFrame: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onToggleLocale: () => void;
}

export function PreviewMonitor({
  canvasRef,
  currentTime,
  duration,
  fps,
  isPlaying,
  isLooping,
  isMuted,
  isFullscreen,
  aspectRatio,
  safeZone,
  compareSplit,
  canUndo,
  canRedo,
  locale,
  onTogglePlay,
  onSeek,
  onStepFrame,
  onToggleLoop,
  onToggleMute,
  onToggleLandscapeFullscreen,
  onAspectChange,
  onSafeZoneChange,
  onCompareSplitChange,
  onGrabFrame,
  onUndo,
  onRedo,
  onToggleLocale,
}: PreviewMonitorProps) {
  const copy = UI_COPY[locale];
  const isAr = locale === 'ar';
  const stageRef = useRef<HTMLDivElement>(null);
  const [draggingSplit, setDraggingSplit] = useState(false);

  const ratioObj = ASPECT_RATIOS.find((r) => r.id === aspectRatio) || ASPECT_RATIOS[0];

  const updateSplitFromPointer = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.max(0.05, Math.min(0.95, (clientX - rect.left) / Math.max(1, rect.width)));
    onCompareSplitChange(ratio);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (compareSplit === null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingSplit(true);
    updateSplitFromPointer(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingSplit || compareSplit === null) return;
    updateSplitFromPointer(e.clientX);
  };

  const handlePointerUp = () => {
    setDraggingSplit(false);
  };

  return (
    <section className="flex-1 min-w-0 flex flex-col bg-[#0D1117]">
      {/* Monitor utility bar — natural RTL flow in Arabic */}
      <div className="min-h-11 px-3 lg:px-4 py-1.5 bg-[#141921] border-b border-[rgba(148,163,184,0.14)] flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 border-e border-[rgba(148,163,184,0.14)] pe-2">
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              title={`${copy.undo} (Ctrl+Z)`}
              aria-label={copy.undo}
              className="p-1.5 rounded text-[#8B949E] hover:text-[#E6EDF3] hover:bg-[#1A212C] disabled:opacity-35 disabled:pointer-events-none transition-colors"
            >
              {isAr ? <Redo2 className="w-4 h-4" /> : <Undo2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              title={`${copy.redo} (Ctrl+Y)`}
              aria-label={copy.redo}
              className="p-1.5 rounded text-[#8B949E] hover:text-[#E6EDF3] hover:bg-[#1A212C] disabled:opacity-35 disabled:pointer-events-none transition-colors"
            >
              {isAr ? <Undo2 className="w-4 h-4" /> : <Redo2 className="w-4 h-4" />}
            </button>
          </div>

          <label className="flex items-center gap-1.5 text-xs text-[#8B949E] whitespace-nowrap shrink-0">
            <span>{copy.aspectRatio}</span>
            <select
              value={aspectRatio}
              onChange={(e) => onAspectChange(e.target.value as AspectRatio)}
              className="bg-[#1A212C] text-[#E6EDF3] text-xs px-2 py-1 rounded border border-[rgba(148,163,184,0.18)]"
            >
              {ASPECT_RATIOS.map((r) => (
                <option key={r.id} value={r.id}>
                  {isAr ? r.labelAr : r.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-1.5 text-xs text-[#8B949E] whitespace-nowrap shrink-0">
            <span>{copy.safeZones}</span>
            <select
              value={safeZone}
              onChange={(e) => onSafeZoneChange(e.target.value as SafeZoneMode)}
              className="bg-[#1A212C] text-[#E6EDF3] text-xs px-2 py-1 rounded border border-[rgba(148,163,184,0.18)]"
            >
              {SAFE_ZONES.map((z) => (
                <option key={z.id} value={z.id}>
                  {isAr ? z.labelAr : z.labelEn}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => onCompareSplitChange(compareSplit === null ? 0.5 : null)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 ${
              compareSplit !== null
                ? 'bg-[#E59838]/15 text-[#E59838] border-[#E59838]/60'
                : 'bg-[#1A212C] text-[#8B949E] hover:text-[#E6EDF3] border-[rgba(148,163,184,0.16)]'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" />
            <span>{copy.compare}</span>
          </button>

          <button
            type="button"
            onClick={onGrabFrame}
            title={copy.exportPng}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded bg-[#1A212C] text-[#8B949E] hover:text-[#E6EDF3] border border-[rgba(148,163,184,0.16)] transition-colors whitespace-nowrap shrink-0"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>{copy.grabFrameShort}</span>
          </button>

          <button
            type="button"
            onClick={onToggleLocale}
            title={isAr ? 'التبديل إلى الإنجليزية' : 'Switch to Arabic'}
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded bg-[#1A212C] text-[#E6EDF3] hover:bg-[#212936] border border-[rgba(148,163,184,0.16)] transition-colors whitespace-nowrap shrink-0"
          >
            <Languages className="w-3.5 h-3.5 text-[#E59838]" />
            <span>{copy.langSwitch}</span>
          </button>
        </div>
      </div>

      {/* Main Canvas Monitor Stage */}
      <div
        ref={stageRef}
        dir="ltr"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className={`flex-1 min-h-[180px] p-3 lg:p-5 flex items-center justify-center overflow-hidden bg-[#0A0E13] ${
          compareSplit !== null ? 'cursor-ew-resize select-none' : ''
        }`}
      >
        <div
          className="relative flex items-center justify-center max-w-full max-h-full rounded overflow-hidden border border-[rgba(148,163,184,0.16)]"
          style={{
            aspectRatio: `${ratioObj.width} / ${ratioObj.height}`,
            height: aspectRatio === '9:16' || aspectRatio === '4:5' ? '100%' : undefined,
            width: aspectRatio === '16:9' ? '100%' : undefined,
            maxHeight: '100%',
            maxWidth: '100%',
          }}
        >
          <canvas
            ref={canvasRef}
            width={ratioObj.width >= ratioObj.height ? 960 : Math.round((540 * ratioObj.width) / ratioObj.height)}
            height={ratioObj.width >= ratioObj.height ? Math.round((960 * ratioObj.height) / ratioObj.width) : 540}
            className="w-full h-full block bg-[#0D1117]"
          />
        </div>
      </div>

      {/* Precision Transport Bar — authentic RTL button order for Arabic */}
      <div className="h-12 shrink-0 px-3 lg:px-4 bg-[#141921] border-t border-[rgba(148,163,184,0.14)] flex items-center justify-between gap-3">
        {/* RTL Start: Timecode */}
        <div dir="ltr" className="flex items-center gap-1.5 font-mono tabular-nums text-xs shrink-0">
          <span className="text-[#E6EDF3] font-semibold">{formatTimecode(currentTime, fps)}</span>
          <span className="text-[#8B949E]">/</span>
          <span className="text-[#8B949E]">{formatTimecode(duration, fps)}</span>
        </div>

        {/* Center: Playback controls mirrored properly in Arabic RTL */}
        <div className="flex items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={() => onSeek(0)}
            className="p-2 rounded text-[#8B949E] hover:text-[#E6EDF3] hover:bg-[#1A212C] transition-colors"
            title={copy.jumpStart}
            aria-label={copy.jumpStart}
          >
            {isAr ? <SkipForward className="w-4 h-4" /> : <SkipBack className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => onStepFrame(-1)}
            className="p-2 rounded text-[#8B949E] hover:text-[#E6EDF3] hover:bg-[#1A212C] transition-colors"
            title={copy.prevFrame}
            aria-label={copy.prevFrame}
          >
            {isAr ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? copy.pause : copy.play}
            title={isPlaying ? copy.pause : copy.play}
            className="w-9 h-9 rounded-full bg-[#E59838] text-[#0D1117] hover:bg-[#F0A84D] flex items-center justify-center transition-colors shrink-0"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className={`w-4 h-4 fill-current ${isAr ? 'scale-x-[-1] me-0.5' : 'ms-0.5'}`} />
            )}
          </button>

          <button
            type="button"
            onClick={() => onStepFrame(1)}
            className="p-2 rounded text-[#8B949E] hover:text-[#E6EDF3] hover:bg-[#1A212C] transition-colors"
            title={copy.nextFrame}
            aria-label={copy.nextFrame}
          >
            {isAr ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => onSeek(duration)}
            className="p-2 rounded text-[#8B949E] hover:text-[#E6EDF3] hover:bg-[#1A212C] transition-colors"
            title={copy.jumpEnd}
            aria-label={copy.jumpEnd}
          >
            {isAr ? <SkipBack className="w-4 h-4" /> : <SkipForward className="w-4 h-4" />}
          </button>
        </div>

        {/* RTL End: Loop, Mute, Landscape Fullscreen */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleLoop}
            className={`p-2 rounded transition-colors ${
              isLooping ? 'text-[#E59838] bg-[#E59838]/12' : 'text-[#8B949E] hover:text-[#E6EDF3] hover:bg-[#1A212C]'
            }`}
            title={copy.loop}
            aria-label={copy.loop}
          >
            <Repeat className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className={`p-2 rounded transition-colors ${
              isMuted ? 'text-rose-400 bg-rose-500/10' : 'text-[#8B949E] hover:text-[#E6EDF3] hover:bg-[#1A212C]'
            }`}
            title={isMuted ? copy.unmute : copy.mute}
            aria-label={isMuted ? copy.unmute : copy.mute}
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onToggleLandscapeFullscreen}
            className="p-2 rounded text-[#8B949E] hover:text-[#E59838] hover:bg-[#1A212C] transition-colors"
            title={isFullscreen ? copy.exitFullscreen : copy.landscapeLock}
            aria-label={isFullscreen ? copy.exitFullscreen : copy.landscapeLock}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </section>
  );
}

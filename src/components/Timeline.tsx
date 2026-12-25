import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  Copy,
  Flag,
  Magnet,
  Scissors,
  Trash2,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { UI_COPY, formatShortTime } from '../data/presets';
import { AudioTrackState, CaptionItem, Locale, TimelineMarker, VideoClip } from '../types/editor';

interface TimelineProps {
  clips: VideoClip[];
  captions: CaptionItem[];
  audio: AudioTrackState;
  markers: TimelineMarker[];
  currentTime: number;
  duration: number;
  selectedClipId: string | null;
  selectedCaptionId: string | null;
  snapEnabled: boolean;
  zoom: number;
  locale: Locale;
  onSeek: (time: number) => void;
  onSelectClip: (id: string) => void;
  onSelectCaption: (id: string) => void;
  onSplit: () => void;
  onDuplicate: () => void;
  onDeleteClip: () => void;
  onToggleSnap: () => void;
  onZoomChange: (zoom: number) => void;
  onAddMarker: () => void;
  onRemoveMarker: (id: string) => void;
  onDetectBeats: () => void;
  onDetectSilence: () => void;
  onToggleAudioMute: () => void;
  onResizeClip: (id: string, newStart: number, newDuration: number) => void;
}

type DragState = {
  clipId: string;
  edge: 'move' | 'left' | 'right';
  originX: number;
  originStart: number;
  originDuration: number;
};

export function Timeline({
  clips,
  captions,
  audio,
  markers,
  currentTime,
  duration,
  selectedClipId,
  selectedCaptionId,
  snapEnabled,
  zoom,
  locale,
  onSeek,
  onSelectClip,
  onSelectCaption,
  onSplit,
  onDuplicate,
  onDeleteClip,
  onToggleSnap,
  onZoomChange,
  onAddMarker,
  onRemoveMarker,
  onDetectBeats,
  onDetectSilence,
  onToggleAudioMute,
  onResizeClip,
}: TimelineProps) {
  const copy = UI_COPY[locale];
  const scrollRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [scrubbing, setScrubbing] = useState(false);

  const pxPerSec = Math.round(58 * zoom);
  const timelineWidth = Math.max(920, Math.ceil((duration + 4) * pxPerSec));

  const rulerTicks = useMemo(() => {
    const step = zoom < 0.7 ? 2 : zoom > 1.6 ? 0.5 : 1;
    const ticks: number[] = [];
    for (let t = 0; t <= duration + 4; t += step) {
      ticks.push(Number(t.toFixed(2)));
    }
    return ticks;
  }, [duration, zoom]);

  const snapTime = (rawTime: number, excludeClipId?: string): number => {
    if (!snapEnabled) return rawTime;
    const threshold = 0.22 / Math.max(0.6, zoom);
    const targets: number[] = [0, currentTime, ...markers.map((m) => m.time)];
    clips.forEach((c) => {
      if (c.id !== excludeClipId) {
        targets.push(c.start, c.start + c.duration);
      }
    });
    for (const target of targets) {
      if (Math.abs(rawTime - target) <= threshold) return target;
    }
    return rawTime;
  };

  const clientXToTime = (clientX: number): number => {
    const container = scrollRef.current;
    if (!container) return 0;
    const rect = container.getBoundingClientRect();
    const offset = clientX - rect.left + container.scrollLeft;
    return Math.max(0, Math.min(duration + 3, offset / pxPerSec));
  };

  const handleRulerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setScrubbing(true);
    onSeek(clientXToTime(e.clientX));
  };

  const handleRulerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!scrubbing) return;
    onSeek(clientXToTime(e.clientX));
  };

  const handleRulerPointerUp = () => {
    setScrubbing(false);
  };

  const startClipDrag = (
    e: React.PointerEvent,
    clip: VideoClip,
    edge: 'move' | 'left' | 'right'
  ) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    onSelectClip(clip.id);
    setDrag({
      clipId: clip.id,
      edge,
      originX: e.clientX,
      originStart: clip.start,
      originDuration: clip.duration,
    });
  };

  const handleClipDragMove = (e: React.PointerEvent) => {
    if (!drag) return;
    const deltaSec = (e.clientX - drag.originX) / pxPerSec;
    if (drag.edge === 'move') {
      const nextStart = snapTime(Math.max(0, drag.originStart + deltaSec), drag.clipId);
      onResizeClip(drag.clipId, Number(nextStart.toFixed(2)), drag.originDuration);
    } else if (drag.edge === 'right') {
      const rawEnd = drag.originStart + Math.max(0.6, drag.originDuration + deltaSec);
      const snappedEnd = snapTime(rawEnd, drag.clipId);
      const nextDur = Math.max(0.6, snappedEnd - drag.originStart);
      onResizeClip(drag.clipId, drag.originStart, Number(nextDur.toFixed(2)));
    } else {
      const maxShift = drag.originDuration - 0.6;
      const clampedDelta = Math.min(maxShift, Math.max(-drag.originStart, deltaSec));
      const nextStart = snapTime(drag.originStart + clampedDelta, drag.clipId);
      const nextDur = Math.max(0.6, drag.originStart + drag.originDuration - nextStart);
      onResizeClip(drag.clipId, Number(nextStart.toFixed(2)), Number(nextDur.toFixed(2)));
    }
  };

  const handleClipDragUp = () => {
    setDrag(null);
  };

  return (
    <section className="shrink-0 bg-[#141921] border-t border-[rgba(148,163,184,0.14)] flex flex-col">
      {/* Timeline Action Toolbar */}
      <div className="min-h-11 px-4 py-1.5 border-b border-[rgba(148,163,184,0.12)] flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={onSplit}
            title={`${copy.split} (S)`}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded bg-[#1A212C] hover:bg-[#212936] text-[#E6EDF3] border border-[rgba(148,163,184,0.16)] transition-colors whitespace-nowrap shrink-0"
          >
            <Scissors className="w-3.5 h-3.5 text-[#E59838]" />
            <span>{copy.split}</span>
          </button>

          <button
            type="button"
            onClick={onDuplicate}
            title={copy.duplicate}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded bg-[#1A212C] hover:bg-[#212936] text-[#E6EDF3] border border-[rgba(148,163,184,0.16)] transition-colors whitespace-nowrap shrink-0"
          >
            <Copy className="w-3.5 h-3.5 text-[#8B949E]" />
            <span className="hidden sm:inline">{copy.duplicate}</span>
          </button>

          <button
            type="button"
            onClick={onDeleteClip}
            disabled={!selectedClipId || clips.length <= 1}
            title={`${copy.deleteClip} (Del)`}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded bg-[#1A212C] hover:bg-rose-500/15 hover:text-rose-300 text-[#8B949E] border border-[rgba(148,163,184,0.16)] disabled:opacity-35 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{copy.deleteClip}</span>
          </button>

          <span className="h-4 w-px bg-[rgba(148,163,184,0.16)] mx-1" aria-hidden="true" />

          <button
            type="button"
            onClick={onAddMarker}
            title={`${copy.addMarker} (M)`}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded bg-[#1A212C] hover:bg-[#212936] text-[#E6EDF3] border border-[rgba(148,163,184,0.16)] transition-colors whitespace-nowrap shrink-0"
          >
            <Flag className="w-3.5 h-3.5 text-[#E59838]" />
            <span>{copy.addMarker}</span>
          </button>

          <button
            type="button"
            onClick={onDetectBeats}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded bg-[#1A212C] hover:bg-[#212936] text-[#E6EDF3] border border-[rgba(148,163,184,0.16)] transition-colors whitespace-nowrap shrink-0"
          >
            <Activity className="w-3.5 h-3.5 text-emerald-400" />
            <span>{copy.detectBeats}</span>
          </button>

          <button
            type="button"
            onClick={onDetectSilence}
            className="px-2.5 py-1.5 text-xs font-medium rounded bg-[#1A212C] hover:bg-[#212936] text-[#8B949E] hover:text-[#E6EDF3] border border-[rgba(148,163,184,0.16)] transition-colors whitespace-nowrap shrink-0"
          >
            {copy.detectSilence}
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onToggleSnap}
            className={`flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 ${
              snapEnabled
                ? 'bg-[#E59838]/15 text-[#E59838] border-[#E59838]/50'
                : 'bg-[#1A212C] text-[#8B949E] border-[rgba(148,163,184,0.16)]'
            }`}
          >
            <Magnet className="w-3.5 h-3.5" />
            <span>{copy.snap}</span>
          </button>

          <div dir="ltr" className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onZoomChange(Math.max(0.5, Number((zoom - 0.2).toFixed(2))))}
              className="p-1 text-[#8B949E] hover:text-[#E6EDF3]"
              aria-label={copy.zoomOut}
              title={copy.zoomOut}
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <input
              type="range"
              min={0.5}
              max={2.4}
              step={0.1}
              value={zoom}
              onChange={(e) => onZoomChange(Number(e.target.value))}
              className="studio-range w-20"
            />
            <button
              type="button"
              onClick={() => onZoomChange(Math.min(2.4, Number((zoom + 0.2).toFixed(2))))}
              className="p-1 text-[#8B949E] hover:text-[#E6EDF3]"
              aria-label={copy.zoomIn}
              title={copy.zoomIn}
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Track Headers + Scrollable LTR Timeline Canvas */}
      <div className="flex min-h-[212px]">
        {/* Fixed track header rail */}
        <div className="w-[88px] lg:w-[104px] shrink-0 bg-[#141921] border-e border-[rgba(148,163,184,0.14)] flex flex-col text-[11px] font-medium text-[#8B949E]">
          <div className="h-7 border-b border-[rgba(148,163,184,0.12)] px-2.5 flex items-center">
            <span className="font-mono tabular-nums text-[10px]">{formatShortTime(duration)}</span>
          </div>
          <div className="h-[68px] border-b border-[rgba(148,163,184,0.1)] px-2.5 flex items-center">
            {copy.videoTrack}
          </div>
          <div className="h-[46px] border-b border-[rgba(148,163,184,0.1)] px-2.5 flex items-center">
            {copy.captionTrack}
          </div>
          <div className="h-[54px] px-2.5 flex items-center justify-between gap-1">
            <span className="truncate">{copy.audioTrack}</span>
            <button
              type="button"
              onClick={onToggleAudioMute}
              className="p-1 rounded hover:bg-[#1A212C] text-[#8B949E] hover:text-[#E6EDF3]"
              aria-label={audio.muted ? copy.unmute : copy.mute}
              title={audio.muted ? copy.unmute : copy.mute}
            >
              {audio.muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Scrollable tracks area (always LTR so time progresses left-to-right) */}
        <div
          ref={scrollRef}
          dir="ltr"
          className="flex-1 overflow-x-auto overflow-y-hidden studio-scroll bg-[#0D1117] relative"
        >
          <div className="relative" style={{ width: timelineWidth }}>
            {/* Ruler & Markers */}
            <div
              onPointerDown={handleRulerPointerDown}
              onPointerMove={handleRulerPointerMove}
              onPointerUp={handleRulerPointerUp}
              className="h-7 bg-[#11161D] border-b border-[rgba(148,163,184,0.12)] relative cursor-pointer select-none"
            >
              {rulerTicks.map((t) => (
                <div
                  key={t}
                  className="absolute top-0 bottom-0 flex flex-col justify-between"
                  style={{ left: t * pxPerSec }}
                >
                  <span className="pl-1 pt-0.5 text-[10px] font-mono tabular-nums text-[#8B949E]">
                    {t % 1 === 0 ? `${t}s` : ''}
                  </span>
                  <span className={`w-px ${t % 1 === 0 ? 'h-2 bg-[rgba(148,163,184,0.38)]' : 'h-1 bg-[rgba(148,163,184,0.18)]'}`} />
                </div>
              ))}

              {/* Beat / Manual / Silence Markers */}
              {markers.map((mk) => (
                <button
                  key={mk.id}
                  type="button"
                  title={`${mk.label} (${formatShortTime(mk.time)})`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSeek(mk.time);
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    onRemoveMarker(mk.id);
                  }}
                  className="absolute bottom-0 -translate-x-1/2 z-10 flex flex-col items-center group"
                  style={{ left: mk.time * pxPerSec }}
                >
                  <span
                    className={`w-2 h-2 rotate-45 mb-0.5 ${
                      mk.kind === 'beat'
                        ? 'bg-emerald-400'
                        : mk.kind === 'silence'
                          ? 'bg-rose-400'
                          : 'bg-[#E59838]'
                    }`}
                  />
                </button>
              ))}
            </div>

            {/* Video Track */}
            <div className="h-[68px] border-b border-[rgba(148,163,184,0.1)] relative flex items-center">
              {clips.map((clip) => {
                const isSelected = clip.id === selectedClipId;
                const widthPx = Math.max(36, clip.duration * pxPerSec);
                return (
                  <div
                    key={clip.id}
                    onPointerDown={(e) => startClipDrag(e, clip, 'move')}
                    onPointerMove={handleClipDragMove}
                    onPointerUp={handleClipDragUp}
                    className={`absolute top-1.5 bottom-1.5 rounded overflow-hidden select-none cursor-grab active:cursor-grabbing border transition-colors ${
                      isSelected
                        ? 'border-[#E59838] ring-1 ring-[#E59838]/40 z-10'
                        : 'border-[rgba(148,163,184,0.24)] hover:border-[rgba(148,163,184,0.5)]'
                    }`}
                    style={{
                      left: clip.start * pxPerSec,
                      width: widthPx,
                      backgroundColor: '#1E2C3D',
                    }}
                  >
                    {/* Thumbnail background fill */}
                    {clip.kind === 'image' && (
                      <div
                        className="absolute inset-0 bg-repeat-x opacity-55 pointer-events-none"
                        style={{
                          backgroundImage: `url(${clip.src})`,
                          backgroundSize: 'auto 100%',
                        }}
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0D1117]/85 via-[#0D1117]/20 to-transparent pointer-events-none" />

                    {/* Clip title & duration */}
                    <div className="relative h-full px-2.5 py-1 flex flex-col justify-between pointer-events-none">
                      <span dir="auto" className="text-[11px] font-semibold text-[#E6EDF3] truncate">
                        {clip.name}
                      </span>
                      <div className="flex items-center justify-between gap-1 text-[10px] font-mono tabular-nums text-[#E6EDF3]/80">
                        <span>{clip.duration.toFixed(1)}s</span>
                        {clip.transitionIn !== 'none' && (
                          <span className="text-[#E59838]">⇄</span>
                        )}
                      </div>
                    </div>

                    {/* Trim Handles */}
                    <div
                      onPointerDown={(e) => startClipDrag(e, clip, 'left')}
                      className="absolute inset-y-0 left-0 w-2 cursor-ew-resize bg-transparent hover:bg-[#E59838]/70"
                    />
                    <div
                      onPointerDown={(e) => startClipDrag(e, clip, 'right')}
                      className="absolute inset-y-0 right-0 w-2 cursor-ew-resize bg-transparent hover:bg-[#E59838]/70"
                    />
                  </div>
                );
              })}
            </div>

            {/* Captions Track */}
            <div className="h-[46px] border-b border-[rgba(148,163,184,0.1)] relative">
              {captions.map((cap) => {
                const isSelected = cap.id === selectedCaptionId;
                const widthPx = Math.max(36, (cap.end - cap.start) * pxPerSec);
                return (
                  <button
                    key={cap.id}
                    type="button"
                    onClick={() => {
                      onSelectCaption(cap.id);
                      onSeek(cap.start + 0.05);
                    }}
                    className={`absolute top-1.5 bottom-1.5 px-2 rounded text-left overflow-hidden flex items-center border transition-colors ${
                      isSelected
                        ? 'bg-[#6D5432] border-[#E59838] text-[#FFFFFF]'
                        : 'bg-[#463621]/90 border-[rgba(229,152,56,0.28)] text-[#E6EDF3] hover:border-[#E59838]/60'
                    }`}
                    style={{
                      left: cap.start * pxPerSec,
                      width: widthPx,
                    }}
                  >
                    <span dir="auto" className="text-[11px] font-medium truncate w-full">
                      {cap.text}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Audio Waveform Track */}
            <div className="h-[54px] relative flex items-center">
              <div
                className={`absolute top-1.5 bottom-1.5 rounded border px-2 flex items-center overflow-hidden ${
                  audio.muted
                    ? 'bg-[#1A212C] border-[rgba(148,163,184,0.15)] opacity-45'
                    : 'bg-[#1F3A35] border-[#2F5A52]'
                }`}
                style={{
                  left: audio.start * pxPerSec,
                  width: Math.max(120, Math.min(duration, audio.duration) * pxPerSec),
                }}
              >
                <div className="absolute inset-x-1 top-2 bottom-2 flex items-center justify-between gap-[2px] pointer-events-none">
                  {audio.peaks.map((p, idx) => (
                    <span
                      key={idx}
                      className="flex-1 rounded-full bg-emerald-300/60"
                      style={{ height: `${Math.max(10, Math.round(p * 100))}%` }}
                    />
                  ))}
                </div>
                <span
                  dir="auto"
                  className="relative z-10 text-[10px] font-semibold text-[#E6EDF3] bg-[#0D1117]/65 px-1.5 py-0.5 rounded"
                >
                  {audio.name}
                </span>
              </div>
            </div>

            {/* Vertical Playhead Line */}
            <div
              className="absolute top-0 bottom-0 w-[2px] bg-[#E59838] pointer-events-none z-20"
              style={{ left: currentTime * pxPerSec }}
            >
              <span className="absolute -top-0.5 left-1/2 -translate-x-1/2 w-2.5 h-2.5 bg-[#E59838] rotate-45 rounded-[1px]" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

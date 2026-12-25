import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Camera,
  Copy,
  Eye,
  EyeOff,
  Flag,
  Lock,
  Magnet,
  Mic,
  Plus,
  Scissors,
  Trash2,
  Type,
  Unlock,
  Volume2,
  VolumeX,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { UI_COPY, formatShortTime, formatTimecode } from '../data/presets';
import { AudioTrackState, CaptionItem, Locale, TimelineMarker, VideoClip } from '../types/editor';

interface TimelineProps {
  clips: VideoClip[];
  captions: CaptionItem[];
  audio: AudioTrackState;
  markers: TimelineMarker[];
  currentTime: number;
  duration: number;
  fps: number;
  isPlaying: boolean;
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
  onGrabFrame: () => void;
  onAddCaption: () => void;
  onOpenAiVoice: () => void;
  onToggleSnap: () => void;
  onZoomChange: (zoom: number) => void;
  onAddMarker: () => void;
  onRemoveMarker: (id: string) => void;
  onDetectBeats: () => void;
  onDetectSilence: () => void;
  onSmartCutSilence: () => void;
  onToggleAudioMute: () => void;
  onImportAudioFile: (file: File) => void;
  onClearAudio: () => void;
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
  fps,
  isPlaying,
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
  onGrabFrame,
  onAddCaption,
  onOpenAiVoice,
  onToggleSnap,
  onZoomChange,
  onAddMarker,
  onRemoveMarker,
  onDetectBeats,
  onDetectSilence,
  onSmartCutSilence,
  onToggleAudioMute,
  onImportAudioFile,
  onClearAudio,
  onResizeClip,
}: TimelineProps) {
  const copy = UI_COPY[locale];
  const isAr = locale === 'ar';
  const scrollRef = useRef<HTMLDivElement>(null);
  const audioFileInputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [scrubbing, setScrubbing] = useState(false);
  const hasAudio = Boolean(audio.src || audio.isAmbientSynth);

  // Auto-follow playhead smoothly while playing
  useEffect(() => {
    if (!isPlaying || !scrollRef.current) return;
    const container = scrollRef.current;
    const x = currentTime * Math.round(62 * zoom);
    const viewLeft = container.scrollLeft;
    const viewRight = viewLeft + container.clientWidth;
    if (x > viewRight - 48 || x < viewLeft + 24) {
      container.scrollLeft = Math.max(0, x - container.clientWidth * 0.3);
    }
  }, [currentTime, isPlaying, zoom]);

  const [captionLocked, setCaptionLocked] = useState(false);
  const [captionVisible, setCaptionVisible] = useState(true);
  const [videoLocked, setVideoLocked] = useState(false);
  const [audioLocked, setAudioLocked] = useState(false);

  const pxPerSec = Math.round(62 * zoom);
  const timelineWidth = Math.max(920, Math.ceil((duration + 4) * pxPerSec));

  const rulerTicks = useMemo(() => {
    const step = zoom < 0.7 ? 2 : zoom > 1.6 ? 0.5 : 1;
    const ticks: number[] = [];
    for (let t = 0; t <= duration + 4; t += step) {
      ticks.push(Number(t.toFixed(2)));
    }
    return ticks;
  }, [duration, zoom]);

  // Dynamic live audio meter level computed from real waveform peak at playhead
  const meterPct = useMemo(() => {
    if (audio.muted || audio.peaks.length === 0) return 0;
    const idx = Math.min(
      audio.peaks.length - 1,
      Math.max(0, Math.floor((currentTime / Math.max(1, duration)) * audio.peaks.length))
    );
    const amp = audio.peaks[idx] * audio.volume;
    return isPlaying ? Math.min(100, Math.round(amp * 115)) : Math.min(35, Math.round(amp * 38));
  }, [audio.muted, audio.peaks, audio.volume, currentTime, duration, isPlaying]);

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

  const startClipDrag = (
    e: React.PointerEvent,
    clip: VideoClip,
    edge: 'move' | 'left' | 'right'
  ) => {
    if (videoLocked) return;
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

  return (
    <section className="shrink-0 bg-[#1B1F26] border-t border-[#111419] flex flex-col select-none">
      {/* Classic Full-Width Action Toolbar matching reference screenshot */}
      <div className="h-8 lg:h-9 px-2.5 bg-[#282E38] border-b border-[#111419] flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onSplit}
            title={`${copy.split} (S)`}
            className="flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-sm hover:bg-[#363D4B] text-[#E2E8F0] whitespace-nowrap"
          >
            <Scissors className="w-3.5 h-3.5 text-[#E88224]" />
            <span className="hidden md:inline">{isAr ? 'قص' : 'Split'}</span>
          </button>

          <button
            type="button"
            onClick={onDuplicate}
            title={copy.duplicate}
            className="p-1.5 rounded-sm hover:bg-[#363D4B] text-[#B3BCC9] hover:text-[#E2E8F0]"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onDeleteClip}
            disabled={!selectedClipId || clips.length <= 1}
            title={`${copy.deleteClip} (Del)`}
            className="p-1.5 rounded-sm hover:bg-rose-500/20 text-[#B3BCC9] hover:text-rose-300 disabled:opacity-35"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>

          <span className="h-4 w-px bg-[rgba(180,194,214,0.18)] mx-1" aria-hidden="true" />

          <button
            type="button"
            onClick={onAddCaption}
            title={copy.addCaption}
            className="flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-sm hover:bg-[#363D4B] text-[#E2E8F0] whitespace-nowrap"
          >
            <Type className="w-3.5 h-3.5 text-[#87B95D]" />
            <span className="hidden md:inline">{isAr ? 'نص' : 'Title'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenAiVoice}
            title={isAr ? 'تعليق صوتي ذكي' : 'AI Voiceover'}
            className="flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-sm hover:bg-[#363D4B] text-[#E2E8F0] whitespace-nowrap"
          >
            <Mic className="w-3.5 h-3.5 text-[#E88224]" />
            <span className="hidden md:inline">{isAr ? 'تعليق ذكي' : 'Voice AI'}</span>
          </button>

          <button
            type="button"
            onClick={onGrabFrame}
            title={copy.exportPng}
            className="p-1.5 rounded-sm hover:bg-[#363D4B] text-[#B3BCC9] hover:text-[#E2E8F0]"
          >
            <Camera className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onAddMarker}
            title={`${copy.addMarker} (M)`}
            className="p-1.5 rounded-sm hover:bg-[#363D4B] text-[#E88224]"
          >
            <Flag className="w-3.5 h-3.5" />
          </button>

          <span className="h-4 w-px bg-[rgba(180,194,214,0.18)] mx-1" aria-hidden="true" />

          <button
            type="button"
            onClick={onDetectBeats}
            title={copy.detectBeats}
            className="flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-sm hover:bg-[#363D4B] text-[#E2E8F0] whitespace-nowrap"
          >
            <Activity className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden sm:inline">{copy.detectBeats}</span>
          </button>

          <button
            type="button"
            onClick={onSmartCutSilence}
            title={isAr ? 'قص الصمت والفراغات تلقائياً بضغطة واحدة' : 'Smart Cut Silence & Gaps'}
            className="flex items-center gap-1 px-2 py-1 text-[11px] font-bold rounded-sm bg-[#E88224]/20 hover:bg-[#E88224] text-[#F6AD67] hover:text-[#111419] border border-[#E88224]/50 whitespace-nowrap transition-colors"
          >
            <Zap className="w-3 h-3" />
            <span>{isAr ? 'قص الصمت' : 'Smart Cut'}</span>
          </button>

          <button
            type="button"
            onClick={onDetectSilence}
            className="px-2 py-1 text-[11px] font-medium rounded-sm hover:bg-[#363D4B] text-[#B3BCC9] hover:text-[#E2E8F0] whitespace-nowrap hidden md:inline"
          >
            {copy.detectSilence}
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleSnap}
            title={copy.snap}
            className={`p-1.5 rounded-sm transition-colors ${
              snapEnabled
                ? 'bg-[#E88224] text-[#111419]'
                : 'text-[#98A3B3] hover:text-[#E2E8F0] hover:bg-[#363D4B]'
            }`}
          >
            <Magnet className="w-3.5 h-3.5" />
          </button>

          <div dir="ltr" className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onZoomChange(Math.max(0.5, Number((zoom - 0.2).toFixed(2))))}
              className="p-1 text-[#98A3B3] hover:text-[#E2E8F0]"
              title={copy.zoomOut}
              aria-label={copy.zoomOut}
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
              className="p-1 text-[#98A3B3] hover:text-[#E2E8F0]"
              title={copy.zoomIn}
              aria-label={copy.zoomIn}
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Multi-Track Headers + Classic Horizontal Scrollable Tracks */}
      <div className="flex">
        {/* Track Header Column matching reference screenshot */}
        <div className="w-[112px] sm:w-[144px] shrink-0 bg-[#262B35] border-e border-[#111419] flex flex-col text-[11px] text-[#C5CDD9]">
          {/* Spacer aligned with top playhead scrubber rail */}
          <div className="h-5 px-2 bg-[#21252D] border-b border-[#181C22] flex items-center text-[10px] font-mono text-[#98A3B3]" dir="ltr">
            <span>{formatTimecode(currentTime, fps)}</span>
          </div>
          {/* Track 1: Titles/Captions (Green Overlay Lane) */}
          <div className="h-[34px] lg:h-[46px] px-2 border-b border-[#181C22] flex items-center justify-between gap-1">
            <div className="flex items-center gap-1 min-w-0">
              <button
                type="button"
                onClick={() => setCaptionLocked((l) => !l)}
                className={captionLocked ? 'text-[#E88224]' : 'text-[#8B949E] hover:text-[#E2E8F0]'}
                title={isAr ? 'قفل المسار' : 'Lock'}
              >
                {captionLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
              </button>
              <span className="truncate font-medium">
                {isAr ? 'مسار النصوص (1)' : 'Title (1)'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setCaptionVisible((v) => !v)}
              className={captionVisible ? 'text-[#98A3B3] hover:text-[#E2E8F0]' : 'text-[#E88224]'}
              title={isAr ? 'إظهار / إخفاء' : 'Visibility'}
            >
              {captionVisible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
            </button>
          </div>

          {/* Track 2: Video (Primary Orange-Highlighted Lane) */}
          <div className="h-[46px] lg:h-[62px] px-2 border-b border-[#181C22] bg-[#2D333F] flex items-center justify-between gap-1">
            <div className="flex items-center gap-1 min-w-0">
              <button
                type="button"
                onClick={() => setVideoLocked((l) => !l)}
                className={videoLocked ? 'text-[#E88224]' : 'text-[#8B949E] hover:text-[#E2E8F0]'}
                title={isAr ? 'قفل المسار' : 'Lock'}
              >
                {videoLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
              </button>
              <span className="truncate font-semibold text-[#E2E8F0]">
                {isAr ? 'الفيديو (2)' : 'A/V Track (2)'}
              </span>
            </div>
          </div>

          {/* Track 3: Audio Waveform Lane */}
          <div className="h-[34px] lg:h-[46px] px-2 border-b border-[#181C22] flex items-center justify-between gap-1">
            <input
              ref={audioFileInputRef}
              type="file"
              accept="audio/*,video/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  onImportAudioFile(file);
                  e.target.value = '';
                }
              }}
            />
            <div className="flex items-center gap-1 min-w-0">
              <button
                type="button"
                onClick={() => setAudioLocked((l) => !l)}
                className={audioLocked ? 'text-[#E88224]' : 'text-[#8B949E] hover:text-[#E2E8F0]'}
                title={isAr ? 'قفل المسار' : 'Lock'}
              >
                {audioLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
              </button>
              <span className="truncate font-medium">
                {isAr ? 'الصوت (3)' : 'Audio (3)'}
              </span>
            </div>
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => audioFileInputRef.current?.click()}
                title={isAr ? 'إضافة ملف صوتي أو استخراج الصوت من فيديو' : 'Add audio or extract from video'}
                aria-label={isAr ? 'إضافة صوت' : 'Add audio'}
                className="p-0.5 text-[#E88224] hover:text-[#F6AD67]"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              {hasAudio && (
                <>
                  <button
                    type="button"
                    onClick={onClearAudio}
                    title={isAr ? 'تفريغ مسار الصوت' : 'Clear audio track'}
                    aria-label={isAr ? 'حذف الصوت' : 'Clear audio'}
                    className="p-0.5 text-[#8B949E] hover:text-rose-400"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={onToggleAudioMute}
                    title={audio.muted ? copy.unmute : copy.mute}
                    className="p-0.5 text-[#98A3B3] hover:text-[#E2E8F0]"
                  >
                    {audio.muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5" />}
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Live dB Audio Level Meter in Footer Corner matching screenshot */}
          <div className="h-6 lg:h-7 px-2 bg-[#1D2129] flex flex-col justify-center gap-0.5" dir="ltr">
            <div className="flex justify-between text-[7px] font-mono text-[#8B949E] leading-none">
              <span>-60</span>
              <span>-16</span>
              <span>-6</span>
              <span>0</span>
            </div>
            <div className="h-1.5 rounded-sm bg-[#111419] overflow-hidden">
              <div
                className="h-full transition-[width] duration-75"
                style={{
                  width: `${meterPct}%`,
                  background: 'linear-gradient(90deg, #4f9e53 0%, #c8a237 74%, #dc4c3e 100%)',
                }}
              />
            </div>
          </div>
        </div>

        {/* Scrollable Tracks Area (LTR internally for natural media time flow) */}
        <div
          ref={scrollRef}
          dir="ltr"
          className="flex-1 overflow-x-auto overflow-y-hidden studio-scroll bg-[#1A1E25] relative"
        >
          <div className="relative" style={{ width: timelineWidth }}>
            {/* Top Interactive Playhead Scrubber Rail (smooth touch & mouse dragging) */}
            <div
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                setScrubbing(true);
                onSeek(clientXToTime(e.clientX));
              }}
              onPointerMove={(e) => {
                if (scrubbing) onSeek(clientXToTime(e.clientX));
              }}
              onPointerUp={() => setScrubbing(false)}
              onPointerCancel={() => setScrubbing(false)}
              className="h-5 bg-[#21252D] border-b border-[#181C22] relative cursor-ew-resize touch-none"
            >
              {rulerTicks.map((t) => (
                <div
                  key={`top-${t}`}
                  className="absolute top-0 bottom-0 flex items-end pointer-events-none"
                  style={{ left: t * pxPerSec }}
                >
                  <span className={`w-px ${t % 1 === 0 ? 'h-2.5 bg-[#7A8496]' : 'h-1.5 bg-[#464E5C]'}`} />
                  {t % 2 === 0 && (
                    <span className="pl-1 pb-0.5 text-[8px] font-mono tabular-nums text-[#8B949E]">
                      {formatShortTime(t)}
                    </span>
                  )}
                </div>
              ))}
            </div>

            {/* Track 1: Green Overlay Captions Track */}
            <div
              onPointerDown={(e) => {
                if (e.target === e.currentTarget) {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setScrubbing(true);
                  onSeek(clientXToTime(e.clientX));
                }
              }}
              onPointerMove={(e) => {
                if (scrubbing) onSeek(clientXToTime(e.clientX));
              }}
              onPointerUp={() => setScrubbing(false)}
              className="h-[34px] lg:h-[46px] border-b border-[#252A34] relative bg-[#1C2027] cursor-pointer"
            >
              {captionVisible &&
                captions.map((cap) => {
                  const isSelected = cap.id === selectedCaptionId;
                  const widthPx = Math.max(42, (cap.end - cap.start) * pxPerSec);
                  return (
                    <button
                      key={cap.id}
                      type="button"
                      onClick={() => {
                        onSelectCaption(cap.id);
                        onSeek(cap.start + 0.05);
                      }}
                      className={`absolute top-1.5 bottom-1.5 rounded-sm px-2 text-left overflow-hidden flex flex-col justify-center border transition-colors ${
                        isSelected
                          ? 'bg-[#699846] border-[#E88224] text-[#111419]'
                          : 'bg-[#5B843D] border-[#7AA858] text-[#F1F5F9] hover:brightness-110'
                      }`}
                      style={{ left: cap.start * pxPerSec, width: widthPx }}
                    >
                      <span dir="auto" className="text-[11px] font-semibold truncate w-full">
                        {cap.text}
                      </span>
                      <span className="h-[2px] w-full bg-[#244E9C]/80 mt-0.5 rounded-full" />
                    </button>
                  );
                })}
            </div>

            {/* Track 2: Primary Video Track (Orange selection bar + start/end thumbnails) */}
            <div
              onPointerDown={(e) => {
                if (e.target === e.currentTarget) {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setScrubbing(true);
                  onSeek(clientXToTime(e.clientX));
                }
              }}
              onPointerMove={(e) => {
                if (scrubbing) onSeek(clientXToTime(e.clientX));
              }}
              onPointerUp={() => setScrubbing(false)}
              className="h-[46px] lg:h-[62px] border-b border-[#252A34] relative bg-[#20242D] cursor-pointer"
            >
              {clips.map((clip) => {
                const isSelected = clip.id === selectedClipId;
                const widthPx = Math.max(44, clip.duration * pxPerSec);
                return (
                  <div
                    key={clip.id}
                    onPointerDown={(e) => startClipDrag(e, clip, 'move')}
                    onPointerMove={handleClipDragMove}
                    onPointerUp={() => setDrag(null)}
                    className={`absolute top-1.5 bottom-1.5 rounded-sm overflow-hidden select-none cursor-grab active:cursor-grabbing border ${
                      isSelected
                        ? 'border-[#E88224] z-10'
                        : 'border-[#5D87B8]/70 hover:border-[#8BB3DF]'
                    }`}
                    style={{
                      left: clip.start * pxPerSec,
                      width: widthPx,
                      background: 'linear-gradient(180deg, #4B7EB8 0%, #3E6696 58%, #344D6B 100%)',
                    }}
                  >
                    {/* Solid orange top selection ribbon matching screenshot */}
                    {isSelected && <div className="h-2 w-full bg-[#E88224]" />}

                    <div className="relative h-full flex items-center justify-between">
                      {/* Start thumbnail */}
                      {clip.kind === 'image' && (
                        <img
                          src={clip.src}
                          alt=""
                          className="h-full w-10 object-cover border-e border-black/30 shrink-0 pointer-events-none"
                        />
                      )}

                      <div className="flex-1 min-w-0 px-2 h-full flex flex-col justify-between py-0.5 pointer-events-none">
                        <span
                          dir="auto"
                          className="text-[11px] font-semibold text-white truncate drop-shadow-sm"
                        >
                          {clip.name}
                        </span>
                        <div className="flex items-center justify-between text-[9px] font-mono text-white/80">
                          <span>{clip.duration.toFixed(1)}s</span>
                          {clip.transitionIn !== 'none' && <span className="text-[#FDE68A]">⇄</span>}
                        </div>
                      </div>

                      {/* End thumbnail */}
                      {clip.kind === 'image' && widthPx > 120 && (
                        <img
                          src={clip.src}
                          alt=""
                          className="h-full w-10 object-cover border-s border-black/30 shrink-0 pointer-events-none"
                        />
                      )}
                    </div>

                    {/* Subtle green/blue horizontal rubberband volume/opacity guides */}
                    <div className="absolute inset-x-0 bottom-3 h-[1.5px] bg-[#6FE04F]/80 pointer-events-none" />
                    <div className="absolute inset-x-0 bottom-2 h-[1.5px] bg-[#1D54D8]/80 pointer-events-none" />

                    {/* Left / Right trim handles */}
                    <div
                      onPointerDown={(e) => startClipDrag(e, clip, 'left')}
                      className="absolute inset-y-0 left-0 w-2 cursor-ew-resize hover:bg-[#E88224]/80"
                    />
                    <div
                      onPointerDown={(e) => startClipDrag(e, clip, 'right')}
                      className="absolute inset-y-0 right-0 w-2 cursor-ew-resize hover:bg-[#E88224]/80"
                    />
                  </div>
                );
              })}
            </div>

            {/* Track 3: Audio Track — Clickable empty slot accepts audio OR video audio extraction */}
            <div
              onPointerDown={(e) => {
                if (!hasAudio) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                setScrubbing(true);
                onSeek(clientXToTime(e.clientX));
              }}
              onPointerMove={(e) => {
                if (scrubbing && hasAudio) onSeek(clientXToTime(e.clientX));
              }}
              onPointerUp={() => setScrubbing(false)}
              className="h-[34px] lg:h-[46px] border-b border-[#252A34] relative bg-[#1C2027]"
            >
              {!hasAudio ? (
                <button
                  type="button"
                  onClick={() => audioFileInputRef.current?.click()}
                  dir={isAr ? 'rtl' : 'ltr'}
                  className="sticky left-2 right-2 my-1 h-[calc(100%-8px)] w-[min(420px,calc(100%-16px))] px-3 rounded-sm border border-dashed border-[#4A7AA8]/70 bg-[#223042]/40 hover:bg-[#2A3D55]/70 hover:border-[#E88224] text-[#C5CDD9] hover:text-[#E2E8F0] text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5 text-[#E88224] shrink-0" />
                  <span className="truncate">
                    {isAr
                      ? 'اضغط لإضافة صوت أو استخراج الصوت من فيديو'
                      : 'Click to add audio or extract from a video'}
                  </span>
                </button>
              ) : (
                <div
                  onDoubleClick={() => audioFileInputRef.current?.click()}
                  title={isAr ? 'انقر مرتين لتبديل الصوت أو اختيار فيديو' : 'Double-click to replace audio'}
                  className={`absolute top-1.5 bottom-1.5 rounded-sm border overflow-hidden flex items-center cursor-pointer ${
                    audio.muted
                      ? 'bg-[#262B35] border-[rgba(180,194,214,0.16)] opacity-45'
                      : 'bg-[#2D4F6E] border-[#4A7AA8]'
                  }`}
                  style={{
                    left: audio.start * pxPerSec,
                    width: Math.max(96, Math.max(2, audio.duration || duration) * pxPerSec),
                  }}
                >
                  <div className="absolute inset-x-1 top-1 bottom-1 flex items-center justify-between gap-[1.5px] pointer-events-none">
                    {audio.peaks.map((p, idx) => (
                      <span
                        key={idx}
                        className="flex-1 bg-[#14202B]/80"
                        style={{ height: `${Math.max(12, Math.round(p * 100))}%` }}
                      />
                    ))}
                  </div>
                  <span
                    dir="auto"
                    className="relative z-10 mx-1.5 px-1.5 py-0.5 rounded-sm bg-[#111419]/75 text-[10px] font-medium text-[#E2E8F0]"
                  >
                    {audio.name}
                  </span>
                </div>
              )}
            </div>

            {/* Bottom Timecode Ruler & Markers */}
            <div
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setScrubbing(true);
                onSeek(clientXToTime(e.clientX));
              }}
              onPointerMove={(e) => {
                if (scrubbing) onSeek(clientXToTime(e.clientX));
              }}
              onPointerUp={() => setScrubbing(false)}
              onPointerCancel={() => setScrubbing(false)}
              className="h-6 lg:h-7 bg-[#21252D] relative cursor-ew-resize touch-none"
            >
              {rulerTicks.map((t) => (
                <div
                  key={t}
                  className="absolute top-0 bottom-0 flex flex-col justify-between"
                  style={{ left: t * pxPerSec }}
                >
                  <span className={`w-px ${t % 1 === 0 ? 'h-2 bg-[#7A8496]' : 'h-1 bg-[#464E5C]'}`} />
                  {t % 2 === 0 && (
                    <span className="pl-1 pb-0.5 text-[9px] font-mono tabular-nums text-[#98A3B3]">
                      {formatTimecode(t, fps)}
                    </span>
                  )}
                </div>
              ))}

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
                  className="absolute top-0 -translate-x-1/2 z-10"
                  style={{ left: mk.time * pxPerSec }}
                >
                  <span
                    className={`block w-2 h-2 rotate-45 ${
                      mk.kind === 'beat'
                        ? 'bg-emerald-400'
                        : mk.kind === 'silence'
                          ? 'bg-rose-400'
                          : 'bg-[#E88224]'
                    }`}
                  />
                </button>
              ))}
            </div>

            {/* Interactive Draggable Red/Orange Playhead Needle & Handle */}
            <div
              className="absolute top-0 bottom-0 w-[2px] bg-[#DC4C3E] z-30 pointer-events-none"
              style={{ left: currentTime * pxPerSec }}
            >
              <button
                type="button"
                aria-label={isAr ? 'اسحب لتحريك مؤشر الوقت' : 'Drag playhead'}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setScrubbing(true);
                  onSeek(clientXToTime(e.clientX));
                }}
                onPointerMove={(e) => {
                  if (scrubbing) {
                    e.stopPropagation();
                    onSeek(clientXToTime(e.clientX));
                  }
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  setScrubbing(false);
                }}
                onPointerCancel={() => setScrubbing(false)}
                className="pointer-events-auto absolute -top-1 left-1/2 -translate-x-1/2 w-7 h-7 flex items-center justify-center cursor-ew-resize touch-none"
              >
                <span className="w-3 h-3 bg-[#E2E8F0] border-2 border-[#DC4C3E] rotate-45 shadow-md" />
              </button>
              <div
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setScrubbing(true);
                  onSeek(clientXToTime(e.clientX));
                }}
                onPointerMove={(e) => {
                  if (scrubbing) {
                    e.stopPropagation();
                    onSeek(clientXToTime(e.clientX));
                  }
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  setScrubbing(false);
                }}
                onPointerCancel={() => setScrubbing(false)}
                className="pointer-events-auto absolute top-5 bottom-0 left-1/2 -translate-x-1/2 w-4 cursor-ew-resize touch-none"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

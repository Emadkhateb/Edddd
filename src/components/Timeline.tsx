import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Camera,
  Clock,
  Copy,
  Eye,
  EyeOff,
  Flag,
  Lock,
  Magnet,
  Mic,
  Plus,
  Radio,
  Scissors,
  Square,
  Trash2,
  Type,
  Unlock,
  Volume2,
  VolumeX,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { UI_COPY, formatShortTime, formatTimecode } from '../data/presets';
import { getTransitionMeta } from '../data/transitions';
import { previewLibrarySfx } from '../utils/sfxLibrary';
import {
  AudioTrackState,
  CaptionItem,
  Locale,
  TimelineMarker,
  TimelineSfxEvent,
  VideoClip,
} from '../types/editor';

interface TimelineProps {
  clips: VideoClip[];
  captions: CaptionItem[];
  audio: AudioTrackState;
  audio2: AudioTrackState | null;
  primaryAudioVisible: boolean;
  secondaryVideoEnabled: boolean;
  secondaryVideoVisible: boolean;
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
  onOpenCaptionQuickEdit?: (id: string) => void;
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
  onAddSecondaryVideoTrack: () => void;
  onCloseSecondaryVideoTrack: () => void;
  onToggleSecondaryVideoVisible: () => void;
  onImportMediaToTrack2: (file: File) => void;
  onAddAudioTrack2: () => void;
  onReopenAudioTrack1: () => void;
  onCloseAudioTrack: (slot: 1 | 2) => void;
  onToggleAudioMuteSlot: (slot: 1 | 2) => void;
  soloAudioSlot: 1 | 2 | null;
  onToggleSoloAudioSlot: (slot: 1 | 2) => void;
  isRecordingVoice: boolean;
  recordingSeconds: number;
  onToggleRecordVoice: () => void;
  onImportAudioFileToSlot: (file: File, slot: 1 | 2) => void;
  onClearAudioSlot: (slot: 1 | 2) => void;
  onResizeClip: (id: string, newStart: number, newDuration: number, newSourceIn?: number) => void;
  onDragClipStart?: () => void;
  onOpenTransitionAtClip?: (clipId: string) => void;
  sfxEvents?: TimelineSfxEvent[];
  onUpdateSfxEvent?: (id: string, patch: Partial<TimelineSfxEvent>) => void;
  onDeleteSfxEvent?: (id: string) => void;
  onToggleMuteVideoTrack?: () => void;
  onUpdateAudio?: (updater: (audio: AudioTrackState) => AudioTrackState) => void;
  onUpdateAudio2?: (updater: (audio: AudioTrackState) => AudioTrackState) => void;
  onShiftAllCaptions?: (updates: { id: string; start: number; end: number }[]) => void;
  onMergeCaptionsIntoThreeWords?: () => void;
  onExtendCaptionsForSinging?: () => void;
  onUpdateCaption?: (id: string, patch: Partial<CaptionItem>) => void;
}

type DragState = {
  clipId: string;
  pointerId: number;
  edge: 'move' | 'left' | 'right';
  originX: number;
  originStart: number;
  originDuration: number;
  originSourceIn: number;
};

export function Timeline({
  clips,
  captions,
  audio,
  audio2,
  primaryAudioVisible,
  secondaryVideoEnabled,
  secondaryVideoVisible,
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
  onAddSecondaryVideoTrack,
  onCloseSecondaryVideoTrack,
  onToggleSecondaryVideoVisible,
  onImportMediaToTrack2,
  onAddAudioTrack2,
  onReopenAudioTrack1,
  onCloseAudioTrack,
  onToggleAudioMuteSlot,
  soloAudioSlot,
  onToggleSoloAudioSlot,
  isRecordingVoice,
  recordingSeconds,
  onToggleRecordVoice,
  onImportAudioFileToSlot,
  onClearAudioSlot,
  onResizeClip,
  onDragClipStart,
  onOpenTransitionAtClip,
  sfxEvents = [],
  onUpdateSfxEvent,
  onDeleteSfxEvent,
  onToggleMuteVideoTrack,
  onUpdateAudio,
  onUpdateAudio2,
  onShiftAllCaptions,
  onMergeCaptionsIntoThreeWords,
  onExtendCaptionsForSinging,
  onUpdateCaption,
  onOpenCaptionQuickEdit,
}: TimelineProps) {
  const [syncBarOpen, setSyncBarOpen] = useState(false);
  const [syncCustomVal, setSyncCustomVal] = useState('0');
  const [syncTotal, setSyncTotal] = useState(0);
  const syncOrigRef = useRef<Map<string, { start: number; end: number }>>(new Map());

  const toggleSyncBar = () => {
    setSyncBarOpen((prev) => {
      const next = !prev;
      if (next) {
        const snap = new Map<string, { start: number; end: number }>();
        captions.forEach((c) => snap.set(c.id, { start: c.start, end: c.end }));
        syncOrigRef.current = snap;
        setSyncTotal(0);
        setSyncCustomVal('0');
      }
      return next;
    });
  };

  const applySyncShift = (deltaSec: number) => {
    if (!Number.isFinite(deltaSec) || captions.length === 0) return;
    const d = Number(Math.max(-10, Math.min(10, deltaSec)).toFixed(3));
    const maxDur = Math.max(duration, 1);
    const updates = captions.map((c) => {
      const span = Math.max(0.08, c.end - c.start);
      const nextStart = Number(Math.max(0, Math.min(maxDur - 0.05, c.start + d)).toFixed(3));
      const nextEnd = Number(Math.min(maxDur, Math.max(nextStart + 0.08, nextStart + span)).toFixed(3));
      return { id: c.id, start: nextStart, end: nextEnd };
    });
    if (onShiftAllCaptions) {
      onShiftAllCaptions(updates);
    } else if (onUpdateCaption) {
      updates.forEach((u) => onUpdateCaption(u.id, { start: u.start, end: u.end }));
    }
    setSyncTotal((prev) => Number((prev + d).toFixed(2)));
  };

  const resetSyncShift = () => {
    if (!syncOrigRef.current.size || !captions.length) return;
    const updates: { id: string; start: number; end: number }[] = [];
    captions.forEach((c) => {
      const orig = syncOrigRef.current.get(c.id);
      if (orig) updates.push({ id: c.id, start: orig.start, end: orig.end });
    });
    if (!updates.length) return;
    if (onShiftAllCaptions) {
      onShiftAllCaptions(updates);
    } else if (onUpdateCaption) {
      updates.forEach((u) => onUpdateCaption(u.id, { start: u.start, end: u.end }));
    }
    setSyncTotal(0);
    setSyncCustomVal('0');
  };
  const copy = UI_COPY[locale];
  const isAr = locale === 'ar';
  const scrollRef = useRef<HTMLDivElement>(null);
  const video2FileInputRef = useRef<HTMLInputElement>(null);
  const audioFileInputRef = useRef<HTMLInputElement>(null);
  const audio2FileInputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [scrubbing, setScrubbing] = useState(false);
  const [selectedSfxId, setSelectedSfxId] = useState<string | null>(null);
  const audioDragRef = useRef<{
    kind: 'audio1' | 'audio2' | 'sfx';
    id?: string;
    pointerId: number;
    originX: number;
    originStart: number;
  } | null>(null);
  const [draggingCapPreview, setDraggingCapPreview] = useState<{
    id: string;
    start: number;
    end: number;
  } | null>(null);
  const captionDragRef = useRef<{
    id: string;
    edge: 'move' | 'left' | 'right';
    pointerId: number;
    originX: number;
    originStart: number;
    originEnd: number;
    moved: boolean;
  } | null>(null);
  const hasAudio = Boolean(audio.src || audio.isAmbientSynth);
  const hasAudio2 = Boolean(audio2 && (audio2.src || audio2.isAmbientSynth));

  const primaryClips = useMemo(() => clips.filter((c) => (c.track ?? 1) === 1), [clips]);
  const secondaryClips = useMemo(() => clips.filter((c) => c.track === 2), [clips]);
  const isVideoTrackMuted =
    primaryClips.length > 0 && primaryClips.every((c) => Boolean(c.muted));

  const startAudioOrSfxDrag = (
    e: React.PointerEvent<HTMLElement>,
    kind: 'audio1' | 'audio2' | 'sfx',
    originStart: number,
    id?: string
  ) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    audioDragRef.current = {
      kind,
      id,
      pointerId: e.pointerId,
      originX: e.clientX,
      originStart,
    };
    setSelectedSfxId(kind === 'sfx' && id ? id : null);
  };

  const moveAudioOrSfxDrag = (e: React.PointerEvent<HTMLElement>) => {
    const d = audioDragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - d.originX;
    const nextStart = Math.max(
      0,
      Number(Math.min(duration + 5, d.originStart + dx / Math.max(8, pxPerSec)).toFixed(2))
    );
    if (d.kind === 'audio1') {
      onUpdateAudio?.((a) => ({ ...a, start: nextStart }));
    } else if (d.kind === 'audio2') {
      onUpdateAudio2?.((a) => ({ ...a, start: nextStart }));
    } else if (d.kind === 'sfx' && d.id) {
      onUpdateSfxEvent?.(d.id, { start: nextStart, cutTime: undefined });
    }
  };

  const endAudioOrSfxDrag = (e: React.PointerEvent<HTMLElement>) => {
    const d = audioDragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    e.stopPropagation();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    audioDragRef.current = null;
  };

  const startCaptionTrackDrag = (
    e: React.PointerEvent<HTMLElement>,
    cap: CaptionItem,
    edge: 'move' | 'left' | 'right'
  ) => {
    if (captionLocked) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    if (edge !== 'move') {
      onSelectCaption(cap.id);
    }
    captionDragRef.current = {
      id: cap.id,
      edge,
      pointerId: e.pointerId,
      originX: e.clientX,
      originStart: cap.start,
      originEnd: cap.end,
      moved: false,
    };
    setDraggingCapPreview({ id: cap.id, start: cap.start, end: cap.end });
  };

  const moveCaptionTrackDrag = (e: React.PointerEvent<HTMLElement>) => {
    const d = captionDragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - d.originX;
    if (Math.abs(dx) > 4) d.moved = true;
    const dt = dx / Math.max(8, pxPerSec);
    const maxDur = Math.max(duration, 1);
    const minDur = 0.25;
    if (d.edge === 'move') {
      const capDur = Math.max(minDur, d.originEnd - d.originStart);
      const rawStart = Math.max(0, Math.min(Math.max(0, maxDur - capDur), d.originStart + dt));
      const nextStart = Number((Math.abs(dx) > 6 ? snapTime(rawStart) : rawStart).toFixed(2));
      const clampedStart = Math.max(0, Math.min(Math.max(0, maxDur - capDur), nextStart));
      const nextEnd = Number((clampedStart + capDur).toFixed(2));
      setDraggingCapPreview({ id: d.id, start: clampedStart, end: nextEnd });
      onUpdateCaption?.(d.id, { start: clampedStart, end: nextEnd });
    } else if (d.edge === 'left') {
      const rawStart = Math.max(0, Math.min(d.originEnd - minDur, d.originStart + dt));
      const snappedStart = Number(snapTime(rawStart).toFixed(2));
      const nextStart = Math.max(0, Math.min(d.originEnd - minDur, snappedStart));
      setDraggingCapPreview({ id: d.id, start: nextStart, end: d.originEnd });
      onUpdateCaption?.(d.id, { start: nextStart });
    } else {
      const rawEnd = Math.min(maxDur, Math.max(d.originStart + minDur, d.originEnd + dt));
      const snappedEnd = Number(snapTime(rawEnd).toFixed(2));
      const nextEnd = Math.min(maxDur, Math.max(d.originStart + minDur, snappedEnd));
      setDraggingCapPreview({ id: d.id, start: d.originStart, end: nextEnd });
      onUpdateCaption?.(d.id, { end: nextEnd });
    }
  };

  const endCaptionTrackDrag = (e: React.PointerEvent<HTMLElement>, cap: CaptionItem) => {
    const d = captionDragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    e.stopPropagation();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    const wasTap = !d.moved && d.edge === 'move';
    captionDragRef.current = null;
    setDraggingCapPreview(null);
    if (wasTap) {
      onSelectCaption(cap.id);
      onSeek(cap.start + 0.05);
      onOpenCaptionQuickEdit?.(cap.id);
    }
  };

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
  const [video2Locked, setVideo2Locked] = useState(false);
  const [audioLocked, setAudioLocked] = useState(false);
  const [audio2Locked, setAudio2Locked] = useState(false);

  const pxPerSec = Math.round(62 * zoom);
  const timelineWidth = Math.max(960, Math.ceil((duration + 12) * pxPerSec));

  const rulerTicks = useMemo(() => {
    const step = zoom < 0.7 ? 2 : zoom > 1.6 ? 0.5 : 1;
    const ticks: number[] = [];
    for (let t = 0; t <= duration + 4; t += step) {
      ticks.push(Number(t.toFixed(2)));
    }
    return ticks;
  }, [duration, zoom]);

  // Dynamic live audio meter level computed from real waveform peaks across active audio tracks
  const meterPct = useMemo(() => {
    const samplePeak = (track: AudioTrackState | null, active: boolean) => {
      if (!track || !active || track.muted || track.peaks.length === 0) return 0;
      const trackDur = Math.max(1, track.duration || duration);
      if (currentTime < track.start || currentTime > track.start + trackDur) return 0;
      const rel = (currentTime - track.start) / trackDur;
      const idx = Math.min(track.peaks.length - 1, Math.max(0, Math.floor(rel * track.peaks.length)));
      return track.peaks[idx] * track.volume;
    };
    const amp = Math.min(
      1.2,
      samplePeak(audio, primaryAudioVisible && hasAudio) + samplePeak(audio2, hasAudio2)
    );
    return isPlaying ? Math.min(100, Math.round(amp * 115)) : Math.min(35, Math.round(amp * 38));
  }, [audio, audio2, primaryAudioVisible, hasAudio, hasAudio2, currentTime, duration, isPlaying]);

  const snapTime = (rawTime: number, excludeClipId?: string): number => {
    if (!snapEnabled) return rawTime;
    const threshold = 0.14 / Math.max(0.6, zoom);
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

  const snapTimeRef = useRef(snapTime);
  snapTimeRef.current = snapTime;
  const onResizeClipRef = useRef(onResizeClip);
  onResizeClipRef.current = onResizeClip;
  const pxPerSecRef = useRef(pxPerSec);
  pxPerSecRef.current = pxPerSec;

  const clientXToTime = (clientX: number): number => {
    const container = scrollRef.current;
    if (!container) return 0;
    const rect = container.getBoundingClientRect();
    const offset = clientX - rect.left + container.scrollLeft;
    return Math.max(0, Math.min(duration + 10, offset / pxPerSec));
  };

  // Global window pointer listeners guarantee smooth left/right dragging on both touch and desktop
  useEffect(() => {
    if (!drag) return;

    const handleMove = (e: PointerEvent) => {
      if (e.pointerId !== drag.pointerId) return;
      const pps = pxPerSecRef.current;
      const deltaSec = (e.clientX - drag.originX) / pps;
      if (drag.edge === 'move') {
        const rawStart = Math.max(0, drag.originStart + deltaSec);
        const nextStart =
          Math.abs(deltaSec) > 0.08
            ? snapTimeRef.current(rawStart, drag.clipId)
            : drag.originStart;
        onResizeClipRef.current(drag.clipId, Number(nextStart.toFixed(2)), drag.originDuration);
      } else if (drag.edge === 'right') {
        const rawEnd = drag.originStart + Math.max(0.5, drag.originDuration + deltaSec);
        const snappedEnd = snapTimeRef.current(rawEnd, drag.clipId);
        const nextDur = Math.max(0.5, snappedEnd - drag.originStart);
        onResizeClipRef.current(drag.clipId, drag.originStart, Number(nextDur.toFixed(2)));
      } else {
        const maxShift = drag.originDuration - 0.5;
        const clampedDelta = Math.min(maxShift, Math.max(-drag.originStart, deltaSec));
        const nextStart = snapTimeRef.current(drag.originStart + clampedDelta, drag.clipId);
        const nextDur = Math.max(0.5, drag.originStart + drag.originDuration - nextStart);
        const nextSourceIn = Math.max(0, drag.originSourceIn + (nextStart - drag.originStart));
        onResizeClipRef.current(
          drag.clipId,
          Number(nextStart.toFixed(2)),
          Number(nextDur.toFixed(2)),
          Number(nextSourceIn.toFixed(2))
        );
      }
    };

    const handleEnd = (e: PointerEvent) => {
      if (e.pointerId === drag.pointerId) {
        setDrag(null);
      }
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleEnd);
    window.addEventListener('pointercancel', handleEnd);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleEnd);
      window.removeEventListener('pointercancel', handleEnd);
    };
  }, [drag]);

  const startClipDrag = (
    e: React.PointerEvent,
    clip: VideoClip,
    edge: 'move' | 'left' | 'right'
  ) => {
    if (clip.track === 2 ? video2Locked : videoLocked) return;
    e.stopPropagation();
    e.preventDefault();
    onDragClipStart?.();
    onSelectClip(clip.id);
    setDrag({
      clipId: clip.id,
      pointerId: e.pointerId,
      edge,
      originX: e.clientX,
      originStart: clip.start,
      originDuration: clip.duration,
      originSourceIn: clip.sourceIn || 0,
    });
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
            disabled={!selectedClipId}
            title={`${copy.deleteClip} (Del)`}
            className="flex items-center gap-1 px-1.5 py-1 rounded-sm hover:bg-rose-500/20 text-[#B3BCC9] hover:text-rose-300 disabled:opacity-35"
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
            onClick={onToggleRecordVoice}
            title={
              isRecordingVoice
                ? isAr
                  ? 'إيقاف التسجيل الصوتي وإدراجه على المسار'
                  : 'Stop recording'
                : isAr
                  ? 'تسجيل تعليق صوتي مباشر من الميكروفون'
                  : 'Record live voiceover'
            }
            className={`flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-sm whitespace-nowrap transition-colors border ${
              isRecordingVoice
                ? 'bg-rose-600 text-white border-rose-400 animate-pulse'
                : 'bg-[#2D333F] hover:bg-[#3A4252] text-[#E2E8F0] border-[rgba(180,194,214,0.16)]'
            }`}
          >
            {isRecordingVoice ? (
              <>
                <Square className="w-3 h-3 fill-current" />
                <span className="font-mono" dir="ltr">
                  {String(Math.floor(recordingSeconds / 60)).padStart(2, '0')}:
                  {String(recordingSeconds % 60).padStart(2, '0')}
                </span>
              </>
            ) : (
              <>
                <Radio className="w-3.5 h-3.5 text-rose-400" />
                <span className="hidden md:inline">{isAr ? 'تسجيل' : 'Record'}</span>
              </>
            )}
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

          {(!secondaryVideoEnabled || !audio2 || !primaryAudioVisible) && (
            <span className="h-4 w-px bg-[rgba(180,194,214,0.18)] mx-1" aria-hidden="true" />
          )}

          {!secondaryVideoEnabled && (
            <button
              type="button"
              onClick={onAddSecondaryVideoTrack}
              title={isAr ? 'إضافة حقل صور وفيديو ثاني (طبقة فوق الفيديو)' : 'Add second video/image overlay track'}
              className="flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-sm bg-[#7C3AED]/20 hover:bg-[#7C3AED] text-[#DDD6FE] hover:text-white border border-[#8B5CF6]/50 whitespace-nowrap transition-colors"
            >
              <Plus className="w-3 h-3" />
              <span>{isAr ? 'فيديو 2' : 'Video 2'}</span>
            </button>
          )}

          {!primaryAudioVisible && (
            <button
              type="button"
              onClick={onReopenAudioTrack1}
              title={isAr ? 'إظهار حقل الصوت الأول' : 'Show Audio Track 1'}
              className="flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-sm bg-[#2D4F6E]/40 hover:bg-[#4A7AA8] text-[#BAE6FD] hover:text-white border border-[#4A7AA8]/60 whitespace-nowrap transition-colors"
            >
              <Plus className="w-3 h-3" />
              <span>{isAr ? 'صوت 1' : 'Audio 1'}</span>
            </button>
          )}

          {!audio2 && (
            <button
              type="button"
              onClick={onAddAudioTrack2}
              title={isAr ? 'إضافة حقل صوت ثاني' : 'Add second audio track'}
              className="flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-sm bg-[#0E7490]/25 hover:bg-[#0E7490] text-[#A5F3FC] hover:text-white border border-[#0EA5E9]/50 whitespace-nowrap transition-colors"
            >
              <Plus className="w-3 h-3" />
              <span>{isAr ? 'صوت 2' : 'Audio 2'}</span>
            </button>
          )}

          {captions.length > 0 && (
            <button
              type="button"
              onClick={toggleSyncBar}
              title={isAr ? 'ضبط تزامن جميع الترجمات مع الصوت' : 'Adjust caption sync'}
              className={`flex items-center gap-1 px-2 py-1 text-[11px] font-bold rounded-sm border whitespace-nowrap transition-colors ${
                syncBarOpen
                  ? 'bg-[#E2C275] border-[#E2C275] text-[#090A0F]'
                  : 'bg-[#13151D] border-[#E2C275]/50 text-[#E2C275] hover:bg-[#E2C275]/15'
              }`}
            >
              <span>⏱️ {isAr ? 'ضبط التزامن' : 'Sync'}</span>
            </button>
          )}

          {captions.length > 1 && onMergeCaptionsIntoThreeWords && (
            <button
              type="button"
              onClick={onMergeCaptionsIntoThreeWords}
              title={
                isAr
                  ? 'دمج الشرائح المتفرقة إلى كل 3 كلمات متتالية مع الحفاظ على التوقيت'
                  : 'Merge slices into 3-word synced groups'
              }
              className="flex items-center gap-1 px-2 py-1 text-[11px] font-bold rounded-sm border border-[#E2C275]/55 bg-[#E2C275]/15 hover:bg-[#E2C275] text-[#FDE68A] hover:text-[#090A0F] whitespace-nowrap transition-colors"
            >
              <span>{isAr ? '🔗 دمج (3 كلمات)' : '🔗 Merge (3 words)'}</span>
            </button>
          )}

          {captions.length > 0 && onExtendCaptionsForSinging && (
            <button
              type="button"
              onClick={onExtendCaptionsForSinging}
              title={
                isAr
                  ? '↔️ تمديد ومطابقة طول الصوت: سد الفراغات القصيرة وتمديد بقاء الشريحة لمطابقة مدّ الغناء'
                  : '↔️ Extend & Match Singing Duration'
              }
              className="flex items-center gap-1 px-2 py-1 text-[11px] font-bold rounded-sm border border-emerald-400/50 bg-emerald-500/15 hover:bg-emerald-400 text-emerald-200 hover:text-[#090A0F] whitespace-nowrap transition-colors"
            >
              <span>{isAr ? '⏱️ تمديد للغناء' : '⏱️ Extend Singing'}</span>
            </button>
          )}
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

      {syncBarOpen && captions.length > 0 && (() => {
        const maxDur = Math.max(duration, 1);
        const syncTarget =
          captions.find((c) => c.id === selectedCaptionId) ||
          captions.find((c) => currentTime >= c.start && currentTime <= c.end) ||
          [...captions].sort(
            (a, b) => Math.abs(a.start - currentTime) - Math.abs(b.start - currentTime)
          )[0] ||
          null;
        const setTargetStartHere = () => {
          if (!syncTarget || !onUpdateCaption) return;
          const t = Number(Math.max(0, Math.min(maxDur - 0.25, currentTime)).toFixed(2));
          const nextEnd =
            t >= syncTarget.end - 0.25
              ? Number(Math.min(maxDur, Math.max(t + 0.4, syncTarget.end)).toFixed(2))
              : syncTarget.end;
          onSelectCaption(syncTarget.id);
          onUpdateCaption(syncTarget.id, {
            start: t,
            ...(nextEnd !== syncTarget.end ? { end: nextEnd } : {}),
          });
        };
        const setTargetEndHere = () => {
          if (!syncTarget || !onUpdateCaption) return;
          const t = Number(Math.max(0.25, Math.min(maxDur, currentTime)).toFixed(2));
          const nextEnd = Number(Math.max(syncTarget.start + 0.25, t).toFixed(2));
          onSelectCaption(syncTarget.id);
          onUpdateCaption(syncTarget.id, { end: nextEnd });
        };
        return (
          <div className="px-3 py-2 bg-[#13151D] border-b border-[#E2C275]/40 space-y-1.5 text-[11px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[#E2C275] font-bold">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>{isAr ? 'تزامن مسار النصوص:' : 'Caption Sync:'}</span>
                <span dir="ltr" className="font-mono tabular-nums text-[10px] px-1.5 py-0.5 rounded bg-[#090A0F] border border-[#E2C275]/35 text-[#FDE68A]">
                  {syncTotal > 0 ? `+${syncTotal.toFixed(2)}s` : `${syncTotal.toFixed(2)}s`}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => applySyncShift(-0.5)}
                  className="h-6 px-2 rounded bg-[#090A0F] hover:bg-[#E2C275] hover:text-[#090A0F] border border-[#E2C275]/40 text-white font-mono text-[10.5px] font-bold"
                >
                  -0.5s
                </button>
                <button
                  type="button"
                  onClick={() => applySyncShift(0.5)}
                  className="h-6 px-2 rounded bg-[#090A0F] hover:bg-[#E2C275] hover:text-[#090A0F] border border-[#E2C275]/40 text-white font-mono text-[10.5px] font-bold"
                >
                  +0.5s
                </button>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const val = Number(syncCustomVal);
                    if (Number.isFinite(val) && val !== 0) applySyncShift(val);
                  }}
                  className="flex items-center gap-1"
                >
                  <input
                    type="number"
                    step="0.05"
                    min={-10}
                    max={10}
                    dir="ltr"
                    value={syncCustomVal}
                    onChange={(e) => setSyncCustomVal(e.target.value)}
                    className="w-16 h-6 px-1.5 rounded bg-[#090A0F] border border-white/15 focus:border-[#E2C275] text-white font-mono text-[10.5px] text-center outline-none"
                  />
                  <button
                    type="submit"
                    className="h-6 px-2 rounded bg-[#E2C275] hover:bg-[#ECD08B] text-[#090A0F] font-extrabold text-[10.5px]"
                  >
                    {isAr ? 'تطبيق' : 'Apply'}
                  </button>
                </form>
                {onMergeCaptionsIntoThreeWords && captions.length > 1 && (
                  <button
                    type="button"
                    onClick={onMergeCaptionsIntoThreeWords}
                    className="h-6 px-2 rounded bg-[#E2C275]/18 hover:bg-[#E2C275] border border-[#E2C275]/55 text-[#FDE68A] hover:text-[#090A0F] text-[10px] font-extrabold whitespace-nowrap transition-colors"
                  >
                    {isAr ? '🔗 دمج (3 كلمات)' : '🔗 Merge (3 words)'}
                  </button>
                )}
                {onExtendCaptionsForSinging && captions.length > 0 && (
                  <button
                    type="button"
                    onClick={onExtendCaptionsForSinging}
                    title={
                      isAr
                        ? '↔️ تمديد ومطابقة طول الصوت: سد الفراغات القصيرة وتمديد بقاء الشريحة لمطابقة مدّ الغناء'
                        : '↔️ Extend & Match Singing Duration'
                    }
                    className="h-6 px-2 rounded bg-emerald-500/15 hover:bg-emerald-400 border border-emerald-400/50 text-emerald-200 hover:text-[#090A0F] text-[10px] font-extrabold whitespace-nowrap transition-colors"
                  >
                    {isAr ? '⏱️ تمديد للغناء' : '⏱️ Extend Singing'}
                  </button>
                )}
                <button
                  type="button"
                  disabled={syncTotal === 0}
                  onClick={resetSyncShift}
                  className="h-6 px-2 rounded bg-white/[0.06] hover:bg-white/15 text-[#C5CBD9] text-[10.5px] font-bold disabled:opacity-35"
                >
                  {isAr ? 'تصفير' : 'Reset'}
                </button>
                <button
                  type="button"
                  onClick={() => setSyncBarOpen(false)}
                  className="w-6 h-6 rounded bg-white/[0.05] hover:bg-white/15 text-[#98A0B3] hover:text-white flex items-center justify-center"
                  aria-label={isAr ? 'إغلاق' : 'Close'}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {syncTarget && onUpdateCaption && (
              <div className="pt-1.5 border-t border-white/8 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[10px] text-[#98A0B3] whitespace-nowrap">
                    {isAr ? 'الجملة المختارة:' : 'Target line:'}
                  </span>
                  <span dir="auto" className="text-[10.5px] font-bold text-white truncate max-w-[160px]">
                    {syncTarget.text}
                  </span>
                  <span dir="ltr" className="text-[10px] font-mono tabular-nums text-[#E2C275] whitespace-nowrap">
                    ({syncTarget.start.toFixed(2)}s–{syncTarget.end.toFixed(2)}s)
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={setTargetStartHere}
                    className="h-6 px-2.5 rounded bg-[#E2C275]/15 hover:bg-[#E2C275] border border-[#E2C275]/55 text-[#FDE68A] hover:text-[#090A0F] text-[10px] font-extrabold whitespace-nowrap transition-colors"
                  >
                    {isAr ? 'بداية الجملة هنا' : 'Set Start Here'}
                  </button>
                  <button
                    type="button"
                    onClick={setTargetEndHere}
                    className="h-6 px-2.5 rounded bg-[#E2C275]/15 hover:bg-[#E2C275] border border-[#E2C275]/55 text-[#FDE68A] hover:text-[#090A0F] text-[10px] font-extrabold whitespace-nowrap transition-colors"
                  >
                    {isAr ? 'نهاية الجملة هنا' : 'Set End Here'}
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* Multi-Track Headers + Classic Horizontal Scrollable Tracks */}
      <div className="flex">
        {/* Track Header Column matching reference screenshot */}
        <div className="w-[112px] sm:w-[144px] shrink-0 bg-[#262B35] border-e border-[#111419] flex flex-col text-[11px] text-[#C5CDD9]">
          {/* Spacer aligned with top playhead scrubber rail */}
          <div className="h-5 px-2 bg-[#21252D] border-b border-[#181C22] flex items-center text-[10px] font-mono text-[#98A3B3]" dir="ltr">
            <span>{formatTimecode(currentTime, fps)}</span>
          </div>
          {/* Track 1: Titles/Captions (Green Overlay Lane) */}
          <div
            className={`${
              captions.length > 1 && onMergeCaptionsIntoThreeWords && onExtendCaptionsForSinging
                ? 'h-[78px] lg:h-[82px] py-1'
                : (captions.length > 1 && onMergeCaptionsIntoThreeWords) ||
                    (captions.length > 0 && onExtendCaptionsForSinging)
                  ? 'h-[54px] lg:h-[58px] py-1'
                  : 'h-[34px] lg:h-[46px]'
            } px-2 border-b border-[#181C22] flex flex-col justify-center gap-1`}
          >
            <div className="flex items-center justify-between gap-1">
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
            {captions.length > 1 && onMergeCaptionsIntoThreeWords && (
              <button
                type="button"
                onClick={onMergeCaptionsIntoThreeWords}
                title={
                  isAr
                    ? 'دمج الشرائح المتفرقة إلى كل 3 كلمات متتالية مع الحفاظ على التوقيت'
                    : 'Merge slices into 3-word groups'
                }
                className="h-[20px] w-full px-1 rounded bg-[#E2C275]/15 hover:bg-[#E2C275] border border-[#E2C275]/45 text-[#FDE68A] hover:text-[#090A0F] text-[9px] font-extrabold flex items-center justify-center whitespace-nowrap transition-colors"
              >
                {isAr ? '🔗 دمج (3 كلمات)' : '🔗 Merge (3 words)'}
              </button>
            )}
            {captions.length > 0 && onExtendCaptionsForSinging && (
              <button
                type="button"
                onClick={onExtendCaptionsForSinging}
                title={
                  isAr
                    ? '↔️ تمديد ومطابقة طول الصوت: سد الفراغات القصيرة وتمديد بقاء الشريحة لمطابقة مدّ الغناء'
                    : '↔️ Extend & Match Singing Duration'
                }
                className="h-[20px] w-full px-1 rounded bg-emerald-500/15 hover:bg-emerald-400 border border-emerald-400/45 text-emerald-200 hover:text-[#090A0F] text-[9px] font-extrabold flex items-center justify-center whitespace-nowrap transition-colors"
              >
                {isAr ? '⏱️ تمديد للغناء' : '⏱️ Extend Singing'}
              </button>
            )}
          </div>

          {/* Optional Video Track 2: Secondary Overlay / B-Roll Track */}
          {secondaryVideoEnabled && (
            <div className="h-[40px] lg:h-[52px] px-2 border-b border-[#181C22] bg-[#29243A] flex items-center justify-between gap-1">
              <input
                ref={video2FileInputRef}
                type="file"
                accept="image/*,video/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    onImportMediaToTrack2(file);
                    e.target.value = '';
                  }
                }}
              />
              <div className="flex items-center gap-1 min-w-0">
                <button
                  type="button"
                  onClick={() => setVideo2Locked((l) => !l)}
                  className={video2Locked ? 'text-[#E88224]' : 'text-[#A78BFA] hover:text-white'}
                  title={isAr ? 'قفل مسار الفيديو الثاني' : 'Lock Video Track 2'}
                >
                  {video2Locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                </button>
                <span className="truncate font-semibold text-[#DDD6FE]">
                  {isAr ? 'الفيديو (2)' : 'Video (2)'}
                </span>
              </div>
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => video2FileInputRef.current?.click()}
                  title={isAr ? 'إضافة صورة أو فيديو للمسار الثاني' : 'Add image or video to track 2'}
                  className="p-0.5 text-[#C4B5FD] hover:text-white"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onToggleSecondaryVideoVisible}
                  title={isAr ? 'إظهار / إخفاء المسار الثاني' : 'Toggle Track 2 visibility'}
                  className={secondaryVideoVisible ? 'p-0.5 text-[#A78BFA] hover:text-white' : 'p-0.5 text-[#E88224]'}
                >
                  {secondaryVideoVisible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                </button>
                <button
                  type="button"
                  onClick={onCloseSecondaryVideoTrack}
                  title={isAr ? 'إغلاق حقل الفيديو الثاني' : 'Close Video Track 2'}
                  aria-label={isAr ? 'إغلاق حقل الفيديو الثاني' : 'Close Video Track 2'}
                  className="p-0.5 text-[#98A3B3] hover:text-rose-400"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Track 2 (Primary): Video (with mute toggle) */}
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
                {isAr ? 'الفيديو (1)' : 'A/V Track (1)'}
              </span>
            </div>
            {onToggleMuteVideoTrack && (
              <button
                type="button"
                onClick={onToggleMuteVideoTrack}
                title={
                  isVideoTrackMuted
                    ? isAr
                      ? 'إظهار صوت الفيديو الأصلي'
                      : 'Unmute video audio'
                    : isAr
                      ? 'كتم صوت الفيديو الأصلي'
                      : 'Mute video audio'
                }
                className={`p-0.5 rounded transition-colors ${
                  isVideoTrackMuted
                    ? 'text-rose-400 hover:text-rose-300'
                    : 'text-[#E2C275] hover:text-[#FDE68A]'
                }`}
              >
                {isVideoTrackMuted ? (
                  <VolumeX className="w-3.5 h-3.5" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
              </button>
            )}
          </div>

          {/* Audio Track 1 (Closable) */}
          {primaryAudioVisible && (
            <div className="h-[34px] lg:h-[46px] px-2 border-b border-[#181C22] flex items-center justify-between gap-1">
              <input
                ref={audioFileInputRef}
                type="file"
                accept="audio/*,video/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    onImportAudioFileToSlot(file, 1);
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
                  {isAr ? 'الصوت (1)' : 'Audio (1)'}
                </span>
              </div>
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => audioFileInputRef.current?.click()}
                  title={isAr ? 'إضافة ملف صوتي أو استخراج الصوت من فيديو' : 'Add audio or extract from video'}
                  aria-label={isAr ? 'إضافة صوت 1' : 'Add audio 1'}
                  className="p-0.5 text-[#E88224] hover:text-[#F6AD67]"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                {hasAudio && (
                  <>
                    <button
                      type="button"
                      onClick={() => onClearAudioSlot(1)}
                      title={isAr ? 'تفريغ مسار الصوت الأول' : 'Clear audio track 1'}
                      aria-label={isAr ? 'حذف الصوت 1' : 'Clear audio 1'}
                      className="p-0.5 text-[#8B949E] hover:text-rose-400"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleSoloAudioSlot(1)}
                      title={isAr ? 'سولو — سماع الصوت الأول فقط' : 'Solo Audio Track 1'}
                      className={`px-1 py-0.5 rounded-sm text-[9px] font-bold leading-none border ${
                        soloAudioSlot === 1
                          ? 'bg-[#E88224] text-[#111419] border-[#F29238]'
                          : 'text-[#98A3B3] border-transparent hover:text-white'
                      }`}
                    >
                      S
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleAudioMuteSlot(1)}
                      title={audio.muted ? copy.unmute : copy.mute}
                      className="p-0.5 text-[#98A3B3] hover:text-[#E2E8F0]"
                    >
                      {audio.muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5" />}
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => onCloseAudioTrack(1)}
                  title={isAr ? 'إغلاق حقل الصوت الأول' : 'Close Audio Track 1'}
                  aria-label={isAr ? 'إغلاق حقل الصوت الأول' : 'Close Audio Track 1'}
                  className="p-0.5 text-[#8B949E] hover:text-rose-400"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Optional Audio Track 2 (Closable) */}
          {audio2 && (
            <div className="h-[34px] lg:h-[46px] px-2 border-b border-[#181C22] bg-[#182930] flex items-center justify-between gap-1">
              <input
                ref={audio2FileInputRef}
                type="file"
                accept="audio/*,video/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    onImportAudioFileToSlot(file, 2);
                    e.target.value = '';
                  }
                }}
              />
              <div className="flex items-center gap-1 min-w-0">
                <button
                  type="button"
                  onClick={() => setAudio2Locked((l) => !l)}
                  className={audio2Locked ? 'text-[#E88224]' : 'text-[#67E8F9] hover:text-white'}
                  title={isAr ? 'قفل المسار الصوتي الثاني' : 'Lock Audio Track 2'}
                >
                  {audio2Locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                </button>
                <span className="truncate font-medium text-[#CFFAFE]">
                  {isAr ? 'الصوت (2)' : 'Audio (2)'}
                </span>
              </div>
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => audio2FileInputRef.current?.click()}
                  title={isAr ? 'إضافة ملف صوتي ثاني أو استخراج صوت من فيديو' : 'Add second audio or extract from video'}
                  aria-label={isAr ? 'إضافة صوت 2' : 'Add audio 2'}
                  className="p-0.5 text-[#22D3EE] hover:text-white"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                {hasAudio2 && (
                  <>
                    <button
                      type="button"
                      onClick={() => onClearAudioSlot(2)}
                      title={isAr ? 'تفريغ مسار الصوت الثاني' : 'Clear audio track 2'}
                      aria-label={isAr ? 'حذف الصوت 2' : 'Clear audio 2'}
                      className="p-0.5 text-[#8B949E] hover:text-rose-400"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleSoloAudioSlot(2)}
                      title={isAr ? 'سولو — سماع الصوت الثاني فقط' : 'Solo Audio Track 2'}
                      className={`px-1 py-0.5 rounded-sm text-[9px] font-bold leading-none border ${
                        soloAudioSlot === 2
                          ? 'bg-[#22D3EE] text-[#082F49] border-[#67E8F9]'
                          : 'text-[#98A3B3] border-transparent hover:text-white'
                      }`}
                    >
                      S
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleAudioMuteSlot(2)}
                      title={audio2.muted ? copy.unmute : copy.mute}
                      className="p-0.5 text-[#98A3B3] hover:text-[#E2E8F0]"
                    >
                      {audio2.muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-[#67E8F9]" />}
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => onCloseAudioTrack(2)}
                  title={isAr ? 'إغلاق حقل الصوت الثاني' : 'Close Audio Track 2'}
                  aria-label={isAr ? 'إغلاق حقل الصوت الثاني' : 'Close Audio Track 2'}
                  className="p-0.5 text-[#98A3B3] hover:text-rose-400"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* SFX & Transition Sounds Track Header (Warm Gold) */}
          {sfxEvents.length > 0 && (
            <div className="h-[32px] lg:h-[38px] px-2 border-b border-[#181C22] bg-[#1F1A0D] flex items-center justify-between gap-1">
              <div className="flex items-center gap-1 min-w-0">
                <Volume2 className="w-3 h-3 text-[#E2C275] shrink-0" />
                <span className="truncate font-semibold text-[#FDE68A] text-[10px]">
                  {isAr ? 'المؤثرات' : 'SFX'}
                </span>
              </div>
              <span className="text-[9px] font-mono text-[#E2C275]/80">{sfxEvents.length}</span>
            </div>
          )}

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

        {/* Scrollable Tracks Area (both horizontal & vertical scroll with full-height playhead) */}
        <div
          ref={scrollRef}
          dir="ltr"
          className="flex-1 overflow-x-auto overflow-y-auto studio-scroll bg-[#1A1E25] relative"
        >
          <div className="relative min-h-full" style={{ width: timelineWidth }}>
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
              className={`${
                captions.length > 1 && onMergeCaptionsIntoThreeWords && onExtendCaptionsForSinging
                  ? 'h-[78px] lg:h-[82px]'
                  : (captions.length > 1 && onMergeCaptionsIntoThreeWords) ||
                      (captions.length > 0 && onExtendCaptionsForSinging)
                    ? 'h-[54px] lg:h-[58px]'
                    : 'h-[34px] lg:h-[46px]'
              } border-b border-[#252A34] relative bg-[#1C2027] cursor-pointer`}
            >
              {captionVisible &&
                captions.map((cap) => {
                  const isSelected = cap.id === selectedCaptionId;
                  const isDraggingThis = draggingCapPreview?.id === cap.id;
                  const hasCustom = Boolean(cap.templateId) || cap.sfxId !== undefined;
                  const widthPx = Math.max(46, (cap.end - cap.start) * pxPerSec);
                  return (
                    <div
                      key={cap.id}
                      onPointerDown={(e) => startCaptionTrackDrag(e, cap, 'move')}
                      onPointerMove={moveCaptionTrackDrag}
                      onPointerUp={(e) => endCaptionTrackDrag(e, cap)}
                      onPointerCancel={(e) => endCaptionTrackDrag(e, cap)}
                      title={`${cap.text} (${cap.start.toFixed(2)}s – ${cap.end.toFixed(2)}s)`}
                      className={`group absolute top-1 bottom-1 rounded-[5px] px-3.5 text-left overflow-visible flex flex-col justify-center border select-none touch-none cursor-grab active:cursor-grabbing transition-colors ${
                        isSelected
                          ? 'bg-[#3A2E75] border-[#E2C275] ring-1 ring-[#E2C275]/75 text-white z-20'
                          : 'bg-[#5B843D] border-[#7AA858] text-[#F1F5F9] hover:border-[#E2C275]/80 hover:brightness-110'
                      }`}
                      style={{ left: cap.start * pxPerSec, width: widthPx }}
                    >
                      {isDraggingThis && draggingCapPreview && (
                        <span
                          dir="ltr"
                          className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-[#090A0F] border border-[#E2C275] text-[9px] font-mono tabular-nums text-[#E2C275] whitespace-nowrap shadow-md z-30"
                        >
                          {draggingCapPreview.start.toFixed(2)}s–{draggingCapPreview.end.toFixed(2)}s
                        </span>
                      )}
                      <span className="flex items-center gap-1 w-full min-w-0 pointer-events-none">
                        {hasCustom && (
                          <span
                            className="w-1.5 h-1.5 rounded-full bg-[#FACC15] shrink-0"
                            title="تخصيص مستقل"
                          />
                        )}
                        <span dir="auto" className="text-[11px] font-semibold truncate flex-1">
                          {cap.text}
                        </span>
                      </span>
                      <span className="h-[2px] w-full bg-[#E2C275]/45 mt-0.5 rounded-full pointer-events-none" />
                      {/* Prominent Gold Left Trim Handle (adjusts start) */}
                      <span
                        onPointerDown={(e) => startCaptionTrackDrag(e, cap, 'left')}
                        onPointerMove={moveCaptionTrackDrag}
                        onPointerUp={(e) => endCaptionTrackDrag(e, cap)}
                        onPointerCancel={(e) => endCaptionTrackDrag(e, cap)}
                        aria-label={isAr ? 'تعديل وقت البداية' : 'Trim caption start'}
                        className={`absolute -inset-y-[1px] -left-[2px] w-3 rounded-l-[5px] cursor-ew-resize touch-none flex items-center justify-center transition-colors ${
                          isSelected
                            ? 'bg-[#E2C275] shadow-[0_0_8px_rgba(226,194,117,0.55)]'
                            : 'bg-[#E2C275]/40 opacity-75 group-hover:opacity-100 group-hover:bg-[#E2C275]'
                        }`}
                      >
                        <span className="w-[1.5px] h-3.5 rounded-full bg-[#090A0F]/85 pointer-events-none" />
                      </span>
                      {/* Prominent Gold Right Trim Handle (adjusts end) */}
                      <span
                        onPointerDown={(e) => startCaptionTrackDrag(e, cap, 'right')}
                        onPointerMove={moveCaptionTrackDrag}
                        onPointerUp={(e) => endCaptionTrackDrag(e, cap)}
                        onPointerCancel={(e) => endCaptionTrackDrag(e, cap)}
                        aria-label={isAr ? 'تعديل وقت النهاية' : 'Trim caption end'}
                        className={`absolute -inset-y-[1px] -right-[2px] w-3 rounded-r-[5px] cursor-ew-resize touch-none flex items-center justify-center transition-colors ${
                          isSelected
                            ? 'bg-[#E2C275] shadow-[0_0_8px_rgba(226,194,117,0.55)]'
                            : 'bg-[#E2C275]/40 opacity-75 group-hover:opacity-100 group-hover:bg-[#E2C275]'
                        }`}
                      >
                        <span className="w-[1.5px] h-3.5 rounded-full bg-[#090A0F]/85 pointer-events-none" />
                      </span>
                    </div>
                  );
                })}
            </div>

            {/* Optional Video Track 2: Purple Overlay / B-Roll Track */}
            {secondaryVideoEnabled && (
              <div
                onPointerDown={(e) => {
                  if (e.target === e.currentTarget && secondaryClips.length > 0) {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setScrubbing(true);
                    onSeek(clientXToTime(e.clientX));
                  }
                }}
                onPointerMove={(e) => {
                  if (scrubbing) onSeek(clientXToTime(e.clientX));
                }}
                onPointerUp={() => setScrubbing(false)}
                className={`h-[40px] lg:h-[52px] border-b border-[#252A34] relative bg-[#1D1928] ${
                  secondaryVideoVisible ? '' : 'opacity-45'
                }`}
              >
                {secondaryClips.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => video2FileInputRef.current?.click()}
                    dir={isAr ? 'rtl' : 'ltr'}
                    className="sticky left-2 right-2 my-1 h-[calc(100%-8px)] w-[min(420px,calc(100%-16px))] px-3 rounded-sm border border-dashed border-[#8B5CF6]/70 bg-[#2E1E4A]/40 hover:bg-[#3B2660]/70 hover:border-[#C4B5FD] text-[#DDD6FE] hover:text-white text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#C4B5FD] shrink-0" />
                    <span className="truncate">
                      {isAr
                        ? 'اضغط لإضافة صورة أو فيديو للمسار الثاني (طبقة علوية)'
                        : 'Click to add image or video to Overlay Track 2'}
                    </span>
                  </button>
                ) : (
                  secondaryClips.map((clip) => {
                    const isSelected = clip.id === selectedClipId;
                    const isDraggingThis = drag?.clipId === clip.id;
                    const widthPx = Math.max(44, clip.duration * pxPerSec);
                    return (
                      <div
                        key={clip.id}
                        onPointerDown={(e) => startClipDrag(e, clip, 'move')}
                        className={`absolute top-1 bottom-1 rounded-sm overflow-hidden select-none touch-none cursor-grab active:cursor-grabbing border ${
                          isSelected
                            ? 'border-[#E88224] z-20'
                            : 'border-[#A78BFA]/70 hover:border-[#DDD6FE]'
                        } ${isDraggingThis ? 'opacity-90 ring-1 ring-[#FDE68A]/70' : ''}`}
                        style={{
                          left: clip.start * pxPerSec,
                          width: widthPx,
                          background: 'linear-gradient(180deg, #7C3AED 0%, #5B21B6 100%)',
                        }}
                      >
                        {isSelected && <div className="h-1.5 w-full bg-[#E88224]" />}
                        <div className="relative h-full flex items-center justify-between">
                          {clip.kind === 'image' && (
                            <img
                              src={clip.src}
                              alt=""
                              crossOrigin="anonymous"
                              draggable={false}
                              className="h-full w-9 object-cover border-e border-black/30 shrink-0 pointer-events-none"
                            />
                          )}
                          <div className="flex-1 min-w-0 px-2 h-full flex flex-col justify-center pointer-events-none">
                            <span dir="auto" className="text-[10px] font-semibold text-white truncate drop-shadow-sm">
                              {clip.name}
                            </span>
                            <span className="text-[9px] font-mono text-white/75">
                              {clip.duration.toFixed(1)}s
                            </span>
                          </div>
                        </div>
                        <div
                          onPointerDown={(e) => startClipDrag(e, clip, 'left')}
                          className="absolute inset-y-0 left-0 w-3 cursor-ew-resize touch-none hover:bg-[#E88224]/80"
                        />
                        <div
                          onPointerDown={(e) => startClipDrag(e, clip, 'right')}
                          className="absolute inset-y-0 right-0 w-3 cursor-ew-resize touch-none hover:bg-[#E88224]/80"
                        />
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* Track 2 (Primary): Video Track (Orange selection bar + start/end thumbnails) */}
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
              {primaryClips.map((clip, clipIdx) => {
                const isSelected = clip.id === selectedClipId;
                const isDraggingThis = drag?.clipId === clip.id;
                const widthPx = Math.max(44, clip.duration * pxPerSec);
                const hasCutBefore = clipIdx > 0;
                const hasTransition = clip.transitionIn !== 'none';
                return (
                  <React.Fragment key={clip.id}>
                  <div
                    onPointerDown={(e) => startClipDrag(e, clip, 'move')}
                    className={`absolute top-1.5 bottom-1.5 rounded-sm overflow-hidden select-none touch-none cursor-grab active:cursor-grabbing border ${
                      isSelected
                        ? 'border-[#E88224] z-20'
                        : 'border-[#5D87B8]/70 hover:border-[#8BB3DF]'
                    } ${isDraggingThis ? 'opacity-90 ring-1 ring-[#FDE68A]/70' : ''}`}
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
                          crossOrigin="anonymous"
                          draggable={false}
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
                          crossOrigin="anonymous"
                          draggable={false}
                          className="h-full w-10 object-cover border-s border-black/30 shrink-0 pointer-events-none"
                        />
                      )}
                    </div>

                    {/* Embedded video audio waveform (gold/cyan) */}
                    <div
                      className={`absolute inset-x-1 bottom-0.5 h-3.5 flex items-end gap-[1.5px] pointer-events-none transition-opacity ${
                        clip.muted ? 'opacity-20' : 'opacity-85'
                      }`}
                    >
                      {Array.from({ length: Math.min(48, Math.max(8, Math.floor(widthPx / 6))) }, (_, i) => {
                        const peak =
                          audio.peaks?.length > 0
                            ? audio.peaks[i % audio.peaks.length]
                            : Math.abs(Math.sin(i * 0.65 + clipIdx)) * 0.6 + 0.25;
                        return (
                          <span
                            key={i}
                            className={`flex-1 rounded-t-[1px] ${
                              i % 2 === 0 ? 'bg-[#E2C275]/70' : 'bg-[#4FD1C5]/60'
                            }`}
                            style={{
                              height: clip.muted ? '12%' : `${Math.max(15, Math.round(peak * 100))}%`,
                            }}
                          />
                        );
                      })}
                    </div>

                    {/* Left / Right trim handles */}
                    <div
                      onPointerDown={(e) => startClipDrag(e, clip, 'left')}
                      className="absolute inset-y-0 left-0 w-3 cursor-ew-resize touch-none hover:bg-[#E88224]/80"
                    />
                    <div
                      onPointerDown={(e) => startClipDrag(e, clip, 'right')}
                      className="absolute inset-y-0 right-0 w-3 cursor-ew-resize touch-none hover:bg-[#E88224]/80"
                    />
                  </div>
                  {hasCutBefore && onOpenTransitionAtClip && (() => {
                    const trMeta = hasTransition ? getTransitionMeta(clip.transitionIn) : null;
                    return (
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectClip(clip.id);
                          onOpenTransitionAtClip(clip.id);
                        }}
                        title={
                          hasTransition && trMeta
                            ? `${isAr ? trMeta.labelAr : trMeta.labelEn} · ${clip.transitionDuration.toFixed(1)}s`
                            : isAr
                              ? 'اختر انتقالاً لهذه النقطة'
                              : 'Choose transition'
                        }
                        style={{ left: Math.max(2, clip.start * pxPerSec) }}
                        className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 z-40 border flex items-center gap-1 shadow-lg transition-transform hover:scale-105 active:scale-95 ${
                          hasTransition && trMeta
                            ? 'h-6 px-1.5 rounded-md bg-[#E2C275] border-[#FDE68A] text-[#090A0F] text-[9px] font-black whitespace-nowrap'
                            : 'w-[22px] h-[22px] rounded-md bg-[#13151D] border-[#E2C275]/70 text-[#E2C275] hover:bg-[#1E2230] justify-center'
                        }`}
                      >
                        <Zap className="w-2.5 h-2.5 fill-current shrink-0" />
                        {hasTransition && trMeta && (
                          <>
                            <span className="max-w-[54px] truncate leading-none">
                              {isAr ? trMeta.labelAr.split(' ')[0] : trMeta.labelEn}
                            </span>
                            <span className="font-mono opacity-80 leading-none">
                              {clip.transitionDuration.toFixed(1)}s
                            </span>
                          </>
                        )}
                      </button>
                    );
                  })()}
                  </React.Fragment>
                );
              })}
            </div>

            {/* Audio Track 1 (Closable) */}
            {primaryAudioVisible && (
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
                    onPointerDown={(e) => startAudioOrSfxDrag(e, 'audio1', audio.start)}
                    onPointerMove={moveAudioOrSfxDrag}
                    onPointerUp={endAudioOrSfxDrag}
                    onPointerCancel={endAudioOrSfxDrag}
                    onDoubleClick={() => audioFileInputRef.current?.click()}
                    title={isAr ? 'اسحب لتغيير التوقيت أو انقر مرتين لتبديل الصوت' : 'Drag to reposition or double-click to replace'}
                    className={`absolute top-1.5 bottom-1.5 rounded-sm border overflow-hidden flex items-center cursor-grab active:cursor-grabbing touch-none ${
                      audio.muted
                        ? 'bg-[#262B35] border-[rgba(180,194,214,0.16)] opacity-45'
                        : 'bg-emerald-950/90 border-emerald-400/60 hover:border-emerald-300'
                    }`}
                    style={{
                      left: audio.start * pxPerSec,
                      width: Math.max(96, Math.max(2, audio.duration || duration) * pxPerSec),
                    }}
                  >
                    <div className="absolute inset-x-1 top-1 bottom-1 flex items-center justify-between gap-[1.5px] pointer-events-none opacity-55">
                      {audio.peaks.map((p, idx) => (
                        <span
                          key={idx}
                          className="flex-1 bg-emerald-300 rounded-full"
                          style={{ height: `${Math.max(12, Math.round(p * 100))}%` }}
                        />
                      ))}
                    </div>
                    <span
                      dir="auto"
                      className="relative z-10 mx-1.5 px-1.5 py-0.5 rounded-sm bg-[#062016]/85 text-[10px] font-bold text-emerald-50"
                    >
                      {audio.name}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Audio Track 2 (Optional & Closable — Teal) */}
            {audio2 && (
              <div
                onPointerDown={(e) => {
                  if (!hasAudio2) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setScrubbing(true);
                  onSeek(clientXToTime(e.clientX));
                }}
                onPointerMove={(e) => {
                  if (scrubbing && hasAudio2) onSeek(clientXToTime(e.clientX));
                }}
                onPointerUp={() => setScrubbing(false)}
                className="h-[34px] lg:h-[46px] border-b border-[#252A34] relative bg-[#152329]"
              >
                {!hasAudio2 ? (
                  <button
                    type="button"
                    onClick={() => audio2FileInputRef.current?.click()}
                    dir={isAr ? 'rtl' : 'ltr'}
                    className="sticky left-2 right-2 my-1 h-[calc(100%-8px)] w-[min(420px,calc(100%-16px))] px-3 rounded-sm border border-dashed border-[#0EA5E9]/60 bg-[#0E7490]/20 hover:bg-[#0E7490]/40 hover:border-[#67E8F9] text-[#CFFAFE] hover:text-white text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#22D3EE] shrink-0" />
                    <span className="truncate">
                      {isAr
                        ? 'اضغط لإضافة صوت ثاني أو استخراج الصوت من فيديو'
                        : 'Click to add second audio or extract from video'}
                    </span>
                  </button>
                ) : (
                  <div
                    onPointerDown={(e) => startAudioOrSfxDrag(e, 'audio2', audio2.start)}
                    onPointerMove={moveAudioOrSfxDrag}
                    onPointerUp={endAudioOrSfxDrag}
                    onPointerCancel={endAudioOrSfxDrag}
                    onDoubleClick={() => audio2FileInputRef.current?.click()}
                    title={isAr ? 'اسحب لتغيير التوقيت أو انقر مرتين لتبديل الصوت الثاني' : 'Drag to reposition or double-click to replace'}
                    className={`absolute top-1.5 bottom-1.5 rounded-sm border overflow-hidden flex items-center cursor-grab active:cursor-grabbing touch-none ${
                      audio2.muted
                        ? 'bg-[#262B35] border-[rgba(180,194,214,0.16)] opacity-45'
                        : 'bg-emerald-950/90 border-teal-400/60 hover:border-teal-300'
                    }`}
                    style={{
                      left: audio2.start * pxPerSec,
                      width: Math.max(96, Math.max(2, audio2.duration || duration) * pxPerSec),
                    }}
                  >
                    <div className="absolute inset-x-1 top-1 bottom-1 flex items-center justify-between gap-[1.5px] pointer-events-none opacity-55">
                      {audio2.peaks.map((p, idx) => (
                        <span
                          key={idx}
                          className="flex-1 bg-teal-300 rounded-full"
                          style={{ height: `${Math.max(12, Math.round(p * 100))}%` }}
                        />
                      ))}
                    </div>
                    <span
                      dir="auto"
                      className="relative z-10 mx-1.5 px-1.5 py-0.5 rounded-sm bg-[#06201C]/85 text-[10px] font-bold text-teal-50"
                    >
                      {audio2.name}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Dedicated Warm Gold SFX & Transition Sounds Track */}
            {sfxEvents.length > 0 && (
              <div className="h-[32px] lg:h-[38px] border-b border-[#252A34] relative bg-[#17130A]">
                {sfxEvents.map((ev) => {
                  const isSel = selectedSfxId === ev.id;
                  const widthPx = Math.max(54, Math.max(0.4, ev.duration) * pxPerSec);
                  return (
                    <div
                      key={ev.id}
                      onPointerDown={(e) => startAudioOrSfxDrag(e, 'sfx', ev.start, ev.id)}
                      onPointerMove={moveAudioOrSfxDrag}
                      onPointerUp={endAudioOrSfxDrag}
                      onPointerCancel={endAudioOrSfxDrag}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedSfxId(ev.id);
                        previewLibrarySfx(ev.sfxId, ev.volume);
                      }}
                      title={`${ev.name} (${ev.duration.toFixed(1)}s)`}
                      style={{ left: ev.start * pxPerSec, width: widthPx }}
                      className={`absolute top-1 bottom-1 rounded-sm border px-1.5 flex items-center gap-1 overflow-hidden cursor-grab active:cursor-grabbing touch-none ${
                        isSel
                          ? 'bg-[#E2C275] border-[#FDE68A] text-[#090A0F] font-black z-20'
                          : 'bg-[#E2C275]/25 border-[#E2C275]/80 text-[#FDE68A] hover:bg-[#E2C275]/35'
                      }`}
                    >
                      <Volume2 className="w-3 h-3 shrink-0" />
                      <span className="text-[10px] font-bold truncate flex-1">{ev.name}</span>
                      {isSel && onDeleteSfxEvent && (
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteSfxEvent(ev.id);
                            setSelectedSfxId(null);
                          }}
                          className="shrink-0 p-0.5 rounded hover:bg-black/20"
                          title={isAr ? 'حذف المؤثر' : 'Delete SFX'}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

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
                className="pointer-events-none absolute top-5 bottom-0 left-1/2 -translate-x-1/2 w-0.5"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ChevronRight,
  Clock,
  Flag,
  Layers,
  Maximize2,
  Minus,
  Music2,
  Palette,
  Pause,
  Play,
  Plus,
  Redo2,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ASPECT_RATIOS, COLOR_FILTER_PRESETS, mapLutToColorFilter } from '../data/presets';
import { getTransitionMeta } from '../data/transitions';
import {
  AspectRatio,
  AudioTrackState,
  CaptionItem,
  CaptionSfxSettings,
  CaptionSfxType,
  CaptionStyleId,
  ColorFilterId,
  FloatingPipCard,
  InspectorTab,
  Locale,
  MediaAsset,
  MotionEffectId,
  MotionTemplateId,
  ProjectState,
  SafeZoneMode,
  SpeakerLowerThird,
  TextAnimationId,
  TimelineSfxEvent,
  TransitionType,
  VideoClip,
} from '../types/editor';
import { AudioBottomSheet } from './AudioBottomSheet';
import { CaptionQuickEditSheet } from './CaptionQuickEditSheet';
import { CaptionsBottomSheet } from './CaptionsBottomSheet';
import { EditorialNewsSheet } from './EditorialNewsSheet';
import { EditorBottomToolbar, EditorToolbarAction } from './EditorBottomToolbar';
import { InspectorPanel } from './InspectorPanel';
import { MotionTemplatesSheet } from './MotionTemplatesSheet';
import { AiEditPreset } from '../data/aiPresets';
import { MotionZoomSheet } from './MotionZoomSheet';
import { TextPanelSheet } from './TextPanelSheet';
import { Timeline } from './Timeline';
import { TransitionsSheet } from './TransitionsSheet';
import { extractVideoFilmstrip, getCachedFilmstrip } from '../utils/filmstrip';
import { previewCaptionSfx } from '../utils/captionSfx';
import {
  getTimelineCutPoints,
  isSfxAtCutPoint,
  previewLibrarySfx,
} from '../utils/sfxLibrary';

interface EditorWorkspaceProps {
  project: ProjectState;
  duration: number;
  currentTime: number;
  isPlaying: boolean;
  isLooping: boolean;
  canUndo: boolean;
  canRedo: boolean;
  hasApiKey: boolean;
  locale: Locale;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  canvasSize: { width: number; height: number };
  selectedClip: VideoClip | null;
  selectedClipId: string | null;
  selectedCaptionId: string | null;
  assets: MediaAsset[];
  inspectorTab: InspectorTab;
  autoOpenSheetNonce?: number;
  autoOpenEditorialNonce?: number;
  renderTick: number;
  snapEnabled: boolean;
  zoom: number;
  soloAudioSlot: 1 | 2 | null;
  isRecordingVoice: boolean;
  recordingSeconds: number;
  onBackHome: () => void;
  onUnmountCleanup?: () => void;
  onExportClick: () => void;
  onOpenAiModal: () => void;
  onSelectAiPreset?: (preset: AiEditPreset) => void;
  onOpenPhotoToVideo?: () => void;
  onOpenCaptions: () => void;
  onOpenMedia: () => void;
  onOpenAiStudio: () => void;
  onTogglePlay: () => void;
  onPausePlayback?: () => void;
  onSeek: (time: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  onAddMarker: () => void;
  onRemoveMarker: (id: string) => void;
  onSplit: () => void;
  onAutoSplitForTransitions?: () => string | null;
  onDuplicate: () => void;
  onDeleteClip: () => void;
  onGrabFrame: () => void;
  onSmartCutSilence: () => void;
  onDetectBeats: () => void;
  onDetectSilence: () => void;
  onAddCaption: () => void;
  onUpdateCaption: (id: string, patch: Partial<CaptionItem>) => void;
  onUpdateAllCaptions?: (patch: Partial<CaptionItem>) => void;
  onShiftAllCaptions?: (updates: { id: string; start: number; end: number }[]) => void;
  onMergeCaptionsIntoThreeWords?: () => void;
  onExtendCaptionsForSinging?: () => void;
  onApplyCaptionTemplateAll?: (
    style: CaptionStyleId,
    highlightColor?: string,
    color?: string,
    extra?: Partial<CaptionItem>
  ) => void;
  onToggleWordPopAutoZoom?: (enabled: boolean) => void;
  onApplyEditorialNewsSuite?: (speakerName?: string) => void;
  onToggleEditorialSlowZoom?: (enabled: boolean) => void;
  onToggleEditorialDucking?: (enabled: boolean) => void;
  onAddFloatingCard?: (file: File) => void;
  onUpdateFloatingCard?: (id: string, patch: Partial<FloatingPipCard>) => void;
  onDeleteFloatingCard?: (id: string) => void;
  onUpdateSpeakerBadge?: (patch: Partial<SpeakerLowerThird>) => void;
  onUpdateCaptionSfx?: (
    patch: Partial<CaptionSfxSettings>,
    applyAllLines?: boolean
  ) => void;
  onProofreadCaptions?: () => Promise<{ changedCount: number; error: string | null }>;
  onDeleteCaption?: (id: string) => void;
  onSelectClip: (id: string) => void;
  onSelectCaption: (id: string | null) => void;
  onUpdateClip: (id: string, updater: (clip: VideoClip) => VideoClip) => void;
  onApplyTransitionToAll: (
    type: TransitionType,
    transitionDuration: number,
    autoSfx?: { sfxId: string; name: string; duration: number } | null
  ) => void;
  onApplyMotionToAll?: (effect: MotionEffectId | 'auto-variety', intensity: number) => void;
  onAttachAutoSfxAtCut?: (
    cutTime: number,
    sfxId: string,
    name: string,
    duration: number
  ) => void;
  onUpdateAudio: (updater: (audio: AudioTrackState) => AudioTrackState) => void;
  onUpdateAudio2: (updater: (audio: AudioTrackState) => AudioTrackState) => void;
  onAddAudioTrack2: () => void;
  onAddAssetToTimeline: (asset: MediaAsset) => void;
  onAutoColor: () => void;
  onApplyColorFilter?: (filterId: ColorFilterId, applyAll?: boolean) => void;
  compareSplit?: number | null;
  onCompareSplitChange?: (split: number | null) => void;
  onAspectChange: (r: AspectRatio) => void;
  onSafeZoneChange: (z: SafeZoneMode) => void;
  onToggleFullscreen: () => void;
  onInspectorTabChange: (tab: InspectorTab) => void;
  onToggleSnap: () => void;
  onZoomChange: (zoom: number) => void;
  onToggleRecordVoice: () => void;
  onImportAudioFileToSlot: (file: File, slot: 1 | 2) => void;
  onImportMediaToTrack2: (file: File) => void;
  onAddSecondaryVideoTrack: () => void;
  onCloseSecondaryVideoTrack: () => void;
  onToggleSecondaryVideoVisible: () => void;
  onReopenAudioTrack1: () => void;
  onCloseAudioTrack: (slot: 1 | 2) => void;
  onToggleAudioMuteSlot: (slot: 1 | 2) => void;
  onToggleSoloAudioSlot: (slot: 1 | 2) => void;
  onClearAudioSlot: (slot: 1 | 2) => void;
  onResizeClip: (id: string, newStart: number, newDuration: number, newSourceIn?: number) => void;
  onDragClipStart?: () => void;
  onAddSfxEvent?: (sfxId: string, name: string, duration: number) => void;
  onApplyTransitionSfxToAll?: (
    sfxId: string,
    name: string,
    duration: number,
    replaceExisting: boolean
  ) => void;
  onUpdateSfxEvent?: (id: string, patch: Partial<TimelineSfxEvent>) => void;
  onDeleteSfxEvent?: (id: string) => void;
  onToggleMuteVideoTrack?: () => void;
  onUseMusicPreset?: (label: string, bpm: number, duration: number) => void;
  onVoiceoverGenerated?: (payload: {
    blobUrl: string;
    duration: number;
    peaks: number[];
    text: string;
    voiceLabel: string;
  }) => void;
  onAddCustomCaption?: (payload: {
    text: string;
    style: CaptionStyleId;
    color: string;
    highlightColor: string;
    positionY: number;
    fontScale?: number;
    sfxId?: CaptionSfxType;
    textTemplateId?: string;
    animationId?: TextAnimationId;
    animationSpeed?: number;
    fontFamily?: string;
  }) => void;
  onAddMotionGraphic?: (payload: {
    templateId: MotionTemplateId;
    text: string;
    subText?: string;
    extraLines?: string[];
    accentColor: string;
    duration: number;
    sfxId: CaptionSfxType;
  }) => void;
  onDeleteMotionGraphic?: (id: string) => void;
  onToolbarAction?: (action: EditorToolbarAction) => void;
}

function formatShortTime(sec: number): string {
  const safe = Math.max(0, Number.isFinite(sec) ? sec : 0);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  const whole = Math.floor(rem);
  const tenth = Math.floor((rem - whole) * 10);
  return `${mins}:${String(whole).padStart(2, '0')}.${tenth}`;
}

function formatRulerTick(sec: number): string {
  const safe = Math.max(0, Math.round(sec));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

const ASPECT_CLASS_MAP: Record<AspectRatio, string> = {
  '9:16': 'aspect-[9/16] h-full max-w-full',
  '16:9': 'aspect-video w-full max-h-full',
  '1:1': 'aspect-square h-full max-h-full max-w-full',
  '4:5': 'aspect-[4/5] h-full max-w-full',
};

export function EditorWorkspace({
  project,
  duration,
  currentTime,
  isPlaying,
  canUndo,
  canRedo,
  hasApiKey,
  locale,
  canvasRef,
  canvasSize,
  selectedClip,
  selectedClipId,
  selectedCaptionId,
  assets,
  inspectorTab,
  autoOpenSheetNonce = 0,
  autoOpenEditorialNonce = 0,
  renderTick,
  snapEnabled,
  zoom,
  soloAudioSlot,
  isRecordingVoice,
  recordingSeconds,
  onBackHome,
  onUnmountCleanup,
  onExportClick,
  onOpenAiModal,
  onSelectAiPreset,
  onOpenPhotoToVideo,
  onOpenCaptions,
  onOpenMedia,
  onOpenAiStudio,
  onTogglePlay,
  onPausePlayback,
  onSeek,
  onUndo,
  onRedo,
  onAddMarker,
  onRemoveMarker,
  onSplit,
  onAutoSplitForTransitions,
  onDuplicate,
  onDeleteClip,
  onGrabFrame,
  onSmartCutSilence,
  onDetectBeats,
  onDetectSilence,
  onAddCaption,
  onUpdateCaption,
  onUpdateAllCaptions,
  onShiftAllCaptions,
  onMergeCaptionsIntoThreeWords,
  onExtendCaptionsForSinging,
  onApplyCaptionTemplateAll,
  onToggleWordPopAutoZoom,
  onApplyEditorialNewsSuite,
  onToggleEditorialSlowZoom,
  onToggleEditorialDucking,
  onAddFloatingCard,
  onUpdateFloatingCard,
  onDeleteFloatingCard,
  onUpdateSpeakerBadge,
  onUpdateCaptionSfx,
  onProofreadCaptions,
  onDeleteCaption,
  onSelectClip,
  onSelectCaption,
  onUpdateClip,
  onApplyTransitionToAll,
  onApplyMotionToAll,
  onAttachAutoSfxAtCut,
  onUpdateAudio,
  onUpdateAudio2,
  onAddAudioTrack2,
  onAddAssetToTimeline,
  onAutoColor,
  onApplyColorFilter,
  compareSplit = null,
  onCompareSplitChange,
  onAspectChange,
  onSafeZoneChange,
  onToggleFullscreen,
  onInspectorTabChange,
  onToggleSnap,
  onZoomChange,
  onToggleRecordVoice,
  onImportAudioFileToSlot,
  onImportMediaToTrack2,
  onAddSecondaryVideoTrack,
  onCloseSecondaryVideoTrack,
  onToggleSecondaryVideoVisible,
  onReopenAudioTrack1,
  onCloseAudioTrack,
  onToggleAudioMuteSlot,
  onToggleSoloAudioSlot,
  onClearAudioSlot,
  onResizeClip,
  onDragClipStart,
  onAddSfxEvent,
  onApplyTransitionSfxToAll,
  onUpdateSfxEvent,
  onDeleteSfxEvent,
  onToggleMuteVideoTrack,
  onUseMusicPreset,
  onVoiceoverGenerated,
  onAddCustomCaption,
  onAddMotionGraphic,
  onDeleteMotionGraphic,
  onToolbarAction,
}: EditorWorkspaceProps) {
  const isAr = locale === 'ar';
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const videoForAudioInputRef = useRef<HTMLInputElement | null>(null);
  const stripRef = useRef<HTMLDivElement | null>(null);
  const timelineScrollRef = useRef<HTMLDivElement | null>(null);
  const scrubbingRef = useRef(false);
  const isUserScrollingRef = useRef(false);
  const lastProgrammaticScrollRef = useRef(0);
  const scrollIdleTimerRef = useRef<number | null>(null);
  const pinchRef = useRef<{
    active: boolean;
    startDist: number;
    startZoom: number;
    anchorTime: number;
    anchorOffsetX: number;
  }>({
    active: false,
    startDist: 0,
    startZoom: 1,
    anchorTime: 0,
    anchorOffsetX: 0,
  });

  const [sheetOpen, setSheetOpen] = useState(false);
  const [proTimelineOpen, setProTimelineOpen] = useState(false);
  const [captionsSheetOpen, setCaptionsSheetOpen] = useState(false);
  const [textSheetOpen, setTextSheetOpen] = useState(false);
  const [motionSheetOpen, setMotionSheetOpen] = useState(false);
  const [transitionsSheetOpen, setTransitionsSheetOpen] = useState(false);
  const [motionZoomSheetOpen, setMotionZoomSheetOpen] = useState(false);
  const [editorialSheetOpen, setEditorialSheetOpen] = useState(false);
  const [selectedCutId, setSelectedCutId] = useState<string | null>(null);
  const [singleClipPromptOpen, setSingleClipPromptOpen] = useState(false);
  const [audioSheetOpen, setAudioSheetOpen] = useState(false);
  const [audioSheetTab, setAudioSheetTab] = useState<'music' | 'sfx' | 'voiceover' | 'studio'>('sfx');
  const [quickEditCaptionId, setQuickEditCaptionId] = useState<string | null>(null);
  const [captionSyncOpen, setCaptionSyncOpen] = useState(false);
  const [syncCustomInput, setSyncCustomInput] = useState('0');
  const [syncDeltaTotal, setSyncDeltaTotal] = useState(0);
  const syncBaseRef = useRef<Map<string, { start: number; end: number }>>(new Map());
  const [quickPopover, setQuickPopover] = useState<'none' | 'aspect' | 'bg' | 'filters'>('none');
  const [filterApplyAll, setFilterApplyAll] = useState(true);
  const compareDraggingRef = useRef(false);
  const [stageBg, setStageBg] = useState<string>('#090A0F');
  const [filmstripMap, setFilmstripMap] = useState<Record<string, string[]>>({});
  const [selectedTimelineAudio, setSelectedTimelineAudio] = useState<
    null | { kind: 'audio1' } | { kind: 'audio2' } | { kind: 'sfx'; id: string }
  >(null);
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
  const stageRef = useRef<HTMLDivElement | null>(null);
  const previewFrameRef = useRef<HTMLDivElement | null>(null);
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const canvasCaptionDragRef = useRef<{
    id: string;
    pointerId: number;
    originClientX: number;
    originClientY: number;
    moved: boolean;
  } | null>(null);
  const suppressStageClickRef = useRef(false);
  const [draggingCanvasCap, setDraggingCanvasCap] = useState<{
    id: string;
    x: number;
    y: number;
    snapX: boolean;
    snapY: boolean;
  } | null>(null);

  const activePreviewCaptions = useMemo(
    () => project.captions.filter((c) => currentTime >= c.start && currentTime <= c.end),
    [project.captions, currentTime]
  );

  const pauseMediaForTextEdit = () => {
    onPausePlayback?.();
    if (typeof document !== 'undefined') {
      document.querySelectorAll('video, audio').forEach((node) => {
        try {
          (node as HTMLMediaElement).pause();
        } catch {
          // ignore
        }
      });
    }
  };

  const openQuickEditCaption = (id: string) => {
    pauseMediaForTextEdit();
    onSelectCaption(id);
    setQuickEditCaptionId(id);
  };

  useEffect(() => {
    if (quickEditCaptionId) {
      pauseMediaForTextEdit();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quickEditCaptionId]);

  const toggleCaptionSyncBar = () => {
    setCaptionSyncOpen((prev) => {
      const next = !prev;
      if (next) {
        const snap = new Map<string, { start: number; end: number }>();
        project.captions.forEach((c) => snap.set(c.id, { start: c.start, end: c.end }));
        syncBaseRef.current = snap;
        setSyncDeltaTotal(0);
        setSyncCustomInput('0');
      }
      return next;
    });
  };

  const applyCaptionSyncDelta = (deltaSec: number) => {
    if (!Number.isFinite(deltaSec) || project.captions.length === 0) return;
    const clampedDelta = Number(Math.max(-10, Math.min(10, deltaSec)).toFixed(3));
    const maxDur = Math.max(duration, 1);
    const updates = project.captions.map((c) => {
      const span = Math.max(0.08, c.end - c.start);
      const nextStart = Number(Math.max(0, Math.min(maxDur - 0.05, c.start + clampedDelta)).toFixed(3));
      const nextEnd = Number(Math.min(maxDur, Math.max(nextStart + 0.08, nextStart + span)).toFixed(3));
      return { id: c.id, start: nextStart, end: nextEnd };
    });
    if (onShiftAllCaptions) {
      onShiftAllCaptions(updates);
    } else {
      updates.forEach((u) => onUpdateCaption(u.id, { start: u.start, end: u.end }));
    }
    setSyncDeltaTotal((prev) => Number((prev + clampedDelta).toFixed(2)));
  };

  const resetCaptionSync = () => {
    if (syncBaseRef.current.size === 0 || project.captions.length === 0) return;
    const updates: { id: string; start: number; end: number }[] = [];
    project.captions.forEach((c) => {
      const base = syncBaseRef.current.get(c.id);
      if (base) updates.push({ id: c.id, start: base.start, end: base.end });
    });
    if (!updates.length) return;
    if (onShiftAllCaptions) {
      onShiftAllCaptions(updates);
    } else {
      updates.forEach((u) => onUpdateCaption(u.id, { start: u.start, end: u.end }));
    }
    setSyncDeltaTotal(0);
    setSyncCustomInput('0');
  };

  const handleCanvasCaptionPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    cap: CaptionItem
  ) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    canvasCaptionDragRef.current = {
      id: cap.id,
      pointerId: e.pointerId,
      originClientX: e.clientX,
      originClientY: e.clientY,
      moved: false,
    };
    const startX = Math.round(cap.positionX ?? 50);
    const startY = Math.round(cap.positionY ?? 85);
    setDraggingCanvasCap({
      id: cap.id,
      x: startX,
      y: startY,
      snapX: startX === 50,
      snapY: startY === 50,
    });
  };

  const handleCanvasCaptionPointerMove = (
    e: React.PointerEvent<HTMLDivElement>,
    cap: CaptionItem
  ) => {
    const drag = canvasCaptionDragRef.current;
    const frameEl = previewFrameRef.current;
    if (!drag || drag.id !== cap.id || drag.pointerId !== e.pointerId || !frameEl) return;
    e.stopPropagation();

    const dist = Math.hypot(e.clientX - drag.originClientX, e.clientY - drag.originClientY);
    if (!drag.moved && dist < 4) return;
    drag.moved = true;
    suppressStageClickRef.current = true;

    const rect = frameEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const rawX = ((e.clientX - rect.left) / rect.width) * 100;
    const rawY = ((e.clientY - rect.top) / rect.height) * 100;

    let nextX = Math.max(8, Math.min(92, Math.round(rawX)));
    let nextY = Math.max(10, Math.min(90, Math.round(rawY)));
    let snapX = false;
    let snapY = false;

    if (Math.abs(rawX - 50) <= 3.5) {
      nextX = 50;
      snapX = true;
    }
    if (Math.abs(rawY - 50) <= 3.5) {
      nextY = 50;
      snapY = true;
    }

    setDraggingCanvasCap({ id: cap.id, x: nextX, y: nextY, snapX, snapY });
    onUpdateCaption(cap.id, { positionX: nextX, positionY: nextY });
  };

  const handleCanvasCaptionPointerEnd = (
    e: React.PointerEvent<HTMLDivElement>,
    cap: CaptionItem
  ) => {
    const drag = canvasCaptionDragRef.current;
    if (!drag || drag.id !== cap.id || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore release errors
    }
    const wasMoved = drag.moved;
    canvasCaptionDragRef.current = null;
    setDraggingCanvasCap(null);
    if (!wasMoved) {
      // Quick tap on a caption immediately pauses playback & opens its editor cleanly
      suppressStageClickRef.current = true;
      openQuickEditCaption(cap.id);
    }
    window.setTimeout(() => {
      suppressStageClickRef.current = false;
    }, 80);
  };

  useEffect(() => {
    if (autoOpenSheetNonce > 0) {
      setCaptionsSheetOpen(false);
      setTextSheetOpen(false);
      setMotionSheetOpen(false);
      setTransitionsSheetOpen(false);
      setAudioSheetOpen(false);
      setProTimelineOpen(false);
      setEditorialSheetOpen(false);
      setSheetOpen(true);
    }
  }, [autoOpenSheetNonce]);

  useEffect(() => {
    if (autoOpenEditorialNonce > 0) {
      setSheetOpen(false);
      setCaptionsSheetOpen(false);
      setTextSheetOpen(false);
      setMotionSheetOpen(false);
      setTransitionsSheetOpen(false);
      setAudioSheetOpen(false);
      setProTimelineOpen(false);
      setEditorialSheetOpen(true);
    }
  }, [autoOpenEditorialNonce]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      const nextW = Math.max(80, Math.floor(rect.width - 4));
      const nextH = Math.max(80, Math.floor(rect.height - 2));
      setStageSize((prev) =>
        prev.w === nextW && prev.h === nextH ? prev : { w: nextW, h: nextH }
      );
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    window.addEventListener('resize', update);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', update);
    };
  }, []);

  const [liveCanvasSize, setLiveCanvasSize] = useState<{ w: number; h: number } | null>(null);

  const ratioObj = ASPECT_RATIOS.find((r) => r.id === project.aspectRatio) || ASPECT_RATIOS[1];
  const propWidth = canvasSize.width || ratioObj.width;
  const propHeight = canvasSize.height || ratioObj.height;

  // Keep container aspect ratio synced to the actual rendered canvas dimensions
  // (drawFrame updates canvas.width/height directly once video metadata loads)
  useEffect(() => {
    const c = canvasRef.current;
    if (!c || c.width <= 0 || c.height <= 0) return;
    setLiveCanvasSize((prev) =>
      prev && prev.w === c.width && prev.h === c.height ? prev : { w: c.width, h: c.height }
    );
  }, [canvasRef, propWidth, propHeight, renderTick, project.aspectRatio, project.clips]);

  // Always follow the selected project aspect ratio immediately (propWidth/propHeight)
  const displayWidth = propWidth || liveCanvasSize?.w || 720;
  const displayHeight = propHeight || liveCanvasSize?.h || 1280;

  const fittedFrameSize = useMemo(() => {
    const mediaRatio = Math.max(0.1, displayWidth / Math.max(1, displayHeight));
    if (stageSize.w <= 0 || stageSize.h <= 0) return null;
    const stageRatio = stageSize.w / Math.max(1, stageSize.h);
    if (mediaRatio > stageRatio) {
      const w = Math.floor(stageSize.w);
      return {
        width: w,
        height: Math.floor(w / mediaRatio),
      };
    }
    const h = Math.floor(stageSize.h);
    return {
      width: Math.floor(h * mediaRatio),
      height: h,
    };
  }, [displayWidth, displayHeight, stageSize.w, stageSize.h]);

  const track1Clips = useMemo(
    () =>
      project.clips
        .filter((c) => (c.track ?? 1) === 1)
        .sort((a, b) => a.start - b.start),
    [project.clips]
  );

  const requestedFilmstripSrcsRef = useRef<Set<string>>(new Set());
  const track1VideoSrcKey = useMemo(
    () =>
      Array.from(
        new Set(track1Clips.filter((c) => c.kind === 'video' && c.src).map((c) => c.src))
      ).join('|'),
    [track1Clips]
  );

  // Extract real sequential filmstrip thumbnails ONCE per source video — never during live playback!
  useEffect(() => {
    if (isPlaying || !track1VideoSrcKey) return;
    let active = true;
    const videoSrcs = track1VideoSrcKey.split('|').filter(Boolean);
    videoSrcs.forEach((src) => {
      const cached = getCachedFilmstrip(src);
      if (cached && cached.length > 0) {
        setFilmstripMap((prev) => (prev[src] ? prev : { ...prev, [src]: cached }));
        requestedFilmstripSrcsRef.current.add(src);
        return;
      }
      if (requestedFilmstripSrcsRef.current.has(src)) return;
      requestedFilmstripSrcsRef.current.add(src);
      extractVideoFilmstrip(src, 1.5).then((frames) => {
        if (!active || frames.length === 0) return;
        setFilmstripMap((prev) => (prev[src] ? prev : { ...prev, [src]: frames }));
      });
    });
    return () => {
      active = false;
    };
  }, [track1VideoSrcKey, isPlaying]);

  const safeDuration = Math.max(duration, 4);
  const clampedZoom = Math.max(0.5, Math.min(4.0, zoom || 1));
  // Balanced timeline zoom scaled smoothly by `zoom` (supports pinch-to-zoom & +/- buttons)
  const basePxPerSec = safeDuration > 60 ? 22 : safeDuration > 25 ? 30 : 38;
  const pxPerSec = Math.max(14, Math.min(180, Math.round(basePxPerSec * clampedZoom)));
  const TILE_WIDTH_PX = 36;
  const stripTotalWidth = Math.max(420, Math.ceil(safeDuration * pxPerSec));

  const rulerMarks = useMemo(() => {
    const step =
      pxPerSec >= 90
        ? 1
        : pxPerSec >= 48
          ? 2
          : safeDuration > 90
            ? 10
            : safeDuration > 35
              ? 5
              : safeDuration > 15
                ? 4
                : 2;
    const arr: number[] = [];
    for (let t = 0; t <= Math.ceil(safeDuration); t += step) {
      arr.push(t);
    }
    return arr;
  }, [safeDuration, pxPerSec]);

  const waveformBars = useMemo(() => {
    const sourcePeaks = project.audio.peaks?.length
      ? project.audio.peaks
      : project.audio2?.peaks?.length
        ? project.audio2.peaks
        : [];
    const targetCount = Math.min(320, Math.max(64, Math.floor(stripTotalWidth / 7)));
    if (sourcePeaks.length > 0) {
      return Array.from({ length: targetCount }, (_, i) => {
        const idx = Math.floor((i / targetCount) * sourcePeaks.length);
        return Math.max(0.14, Math.min(1, sourcePeaks[idx] || 0.25));
      });
    }
    return Array.from({ length: targetCount }, (_, i) => {
      const wave =
        Math.abs(Math.sin(i * 0.42)) * 0.55 +
        Math.abs(Math.cos(i * 0.17)) * 0.3 +
        0.12;
      return Math.min(0.95, wave);
    });
  }, [project.audio.peaks, project.audio2?.peaks, stripTotalWidth]);

  // Keep playhead in view while playing back on zoomed timelines
  useEffect(() => {
    if (!isPlaying || isUserScrollingRef.current || pinchRef.current.active) return;
    const scroller = timelineScrollRef.current;
    if (!scroller) return;
    const playheadX = (currentTime / safeDuration) * stripTotalWidth;
    const viewW = scroller.clientWidth;
    if (playheadX < scroller.scrollLeft + 24 || playheadX > scroller.scrollLeft + viewW - 40) {
      lastProgrammaticScrollRef.current = Date.now();
      scroller.scrollLeft = Math.max(0, playheadX - viewW * 0.28);
    }
  }, [currentTime, isPlaying, safeDuration, stripTotalWidth]);

  const onUnmountCleanupRef = useRef(onUnmountCleanup);
  useEffect(() => {
    onUnmountCleanupRef.current = onUnmountCleanup;
  }, [onUnmountCleanup]);

  // Mandatory cleanup when leaving the editor for any reason (Back button, navigation, error recovery, etc.)
  useEffect(() => {
    const requestedSrcs = requestedFilmstripSrcsRef.current;
    return () => {
      if (scrollIdleTimerRef.current !== null) {
        window.clearTimeout(scrollIdleTimerRef.current);
        scrollIdleTimerRef.current = null;
      }
      requestedSrcs.clear();
      if (typeof document !== 'undefined') {
        document.querySelectorAll('video, audio').forEach((node) => {
          try {
            const mediaEl = node as HTMLMediaElement;
            mediaEl.pause();
            mediaEl.muted = true;
          } catch {
            // ignore teardown errors
          }
        });
      }
      onUnmountCleanupRef.current?.();
    };
  }, []);

  const applyTimelineZoom = (nextZoomRaw: number, anchorClientX?: number) => {
    const nextZoom = Number(Math.max(0.5, Math.min(4.0, nextZoomRaw)).toFixed(2));
    const scroller = timelineScrollRef.current;
    if (scroller && anchorClientX !== undefined) {
      const rect = scroller.getBoundingClientRect();
      const offsetX = Math.max(0, Math.min(rect.width, anchorClientX - rect.left));
      const timeAtAnchor =
        ((scroller.scrollLeft + offsetX) / Math.max(1, stripTotalWidth)) * safeDuration;
      onZoomChange(nextZoom);
      const nextPxPerSec = Math.max(14, Math.min(180, Math.round(basePxPerSec * nextZoom)));
      const nextWidth = Math.max(420, Math.ceil(safeDuration * nextPxPerSec));
      requestAnimationFrame(() => {
        if (!timelineScrollRef.current) return;
        const nextAnchorX = (timeAtAnchor / safeDuration) * nextWidth;
        lastProgrammaticScrollRef.current = Date.now();
        timelineScrollRef.current.scrollLeft = Math.max(0, nextAnchorX - offsetX);
      });
      return;
    }
    onZoomChange(nextZoom);
  };

  const getTouchDistance = (t1: React.Touch, t2: React.Touch) =>
    Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

  const handleTimelineTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      const scroller = timelineScrollRef.current;
      if (!scroller) return;
      const dist = getTouchDistance(e.touches[0], e.touches[1]);
      const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
      const rect = scroller.getBoundingClientRect();
      const offsetX = Math.max(0, Math.min(rect.width, midX - rect.left));
      pinchRef.current = {
        active: true,
        startDist: Math.max(10, dist),
        startZoom: clampedZoom,
        anchorTime:
          ((scroller.scrollLeft + offsetX) / Math.max(1, stripTotalWidth)) * safeDuration,
        anchorOffsetX: offsetX,
      };
      isUserScrollingRef.current = false;
      return;
    }
    isUserScrollingRef.current = true;
    if (scrollIdleTimerRef.current !== null) {
      window.clearTimeout(scrollIdleTimerRef.current);
      scrollIdleTimerRef.current = null;
    }
  };

  const handleTimelineTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchRef.current.active) {
      const scroller = timelineScrollRef.current;
      if (!scroller) return;
      const dist = getTouchDistance(e.touches[0], e.touches[1]);
      const ratio = dist / Math.max(10, pinchRef.current.startDist);
      const nextZoom = Number(
        Math.max(0.5, Math.min(4.0, pinchRef.current.startZoom * ratio)).toFixed(2)
      );
      if (Math.abs(nextZoom - clampedZoom) >= 0.03) {
        onZoomChange(nextZoom);
        const nextPxPerSec = Math.max(14, Math.min(180, Math.round(basePxPerSec * nextZoom)));
        const nextWidth = Math.max(420, Math.ceil(safeDuration * nextPxPerSec));
        const nextAnchorX = (pinchRef.current.anchorTime / safeDuration) * nextWidth;
        lastProgrammaticScrollRef.current = Date.now();
        scroller.scrollLeft = Math.max(0, nextAnchorX - pinchRef.current.anchorOffsetX);
      }
    }
  };

  // Prevent browser page-zoom during two-finger pinch or Ctrl/Cmd+Wheel inside the timeline
  useEffect(() => {
    const el = timelineScrollRef.current;
    if (!el) return;
    const onNativeTouchMove = (ev: TouchEvent) => {
      if (ev.touches.length === 2 && pinchRef.current.active) {
        ev.preventDefault();
      }
    };
    const onNativeWheel = (ev: WheelEvent) => {
      if (ev.ctrlKey || ev.metaKey) {
        ev.preventDefault();
      }
    };
    el.addEventListener('touchmove', onNativeTouchMove, { passive: false });
    el.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => {
      el.removeEventListener('touchmove', onNativeTouchMove);
      el.removeEventListener('wheel', onNativeWheel);
    };
  }, []);

  const handleTimelineTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2 && pinchRef.current.active) {
      pinchRef.current.active = false;
    }
    if (scrollIdleTimerRef.current !== null) {
      window.clearTimeout(scrollIdleTimerRef.current);
    }
    scrollIdleTimerRef.current = window.setTimeout(() => {
      isUserScrollingRef.current = false;
    }, 220);
  };

  const handleTimelineScroll = () => {
    const scroller = timelineScrollRef.current;
    if (
      !scroller ||
      duration <= 0.1 ||
      !isUserScrollingRef.current ||
      pinchingOrScrubbing() ||
      Date.now() - lastProgrammaticScrollRef.current < 120
    ) {
      return;
    }
    const maxScroll = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
    if (maxScroll <= 4) return;
    const ratio = Math.max(0, Math.min(1, scroller.scrollLeft / maxScroll));
    const nextTime = Number(Math.max(0, Math.min(duration, ratio * duration)).toFixed(3));
    if (Math.abs(nextTime - currentTime) >= 0.04) {
      onSeek(nextTime);
    }
    if (scrollIdleTimerRef.current !== null) {
      window.clearTimeout(scrollIdleTimerRef.current);
    }
    scrollIdleTimerRef.current = window.setTimeout(() => {
      isUserScrollingRef.current = false;
    }, 220);
  };

  const pinchingOrScrubbing = () =>
    pinchRef.current.active ||
    scrubbingRef.current ||
    audioDragRef.current !== null ||
    captionDragRef.current !== null;

  const handleTimelineWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey) {
      const delta = e.deltaY < 0 ? 0.2 : -0.2;
      applyTimelineZoom(clampedZoom + delta, e.clientX);
      return;
    }
    isUserScrollingRef.current = true;
    if (scrollIdleTimerRef.current !== null) {
      window.clearTimeout(scrollIdleTimerRef.current);
    }
    scrollIdleTimerRef.current = window.setTimeout(() => {
      isUserScrollingRef.current = false;
    }, 220);
  };

  const seekFromClientX = (clientX: number) => {
    const el = stripRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const offset = clientX - rect.left;
    const ratio = Math.max(0, Math.min(1, offset / Math.max(1, rect.width)));
    onSeek(Number((ratio * safeDuration).toFixed(3)));
  };

  const handleRulerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    scrubbingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    seekFromClientX(e.clientX);
  };

  const handleRulerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!scrubbingRef.current) return;
    e.stopPropagation();
    seekFromClientX(e.clientX);
  };

  const handleRulerPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!scrubbingRef.current) return;
    scrubbingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore release errors
    }
  };

  const handleStripClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (audioDragRef.current || captionDragRef.current || pinchRef.current.active) return;
    if (e.target === e.currentTarget) {
      setSelectedTimelineAudio(null);
    }
    seekFromClientX(e.clientX);
  };

  const hasAudio1Clip = Boolean(
    project.audio.src || project.audio.isAmbientSynth
  );
  const hasAudio2Clip = Boolean(
    project.audio2 && (project.audio2.src || project.audio2.isAmbientSynth)
  );
  const isVideoTrackMuted =
    track1Clips.length > 0 && track1Clips.every((c) => Boolean(c.muted));
  const selectedSfxEvent =
    selectedTimelineAudio?.kind === 'sfx'
      ? (project.sfxEvents || []).find((e) => e.id === selectedTimelineAudio.id) || null
      : null;

  const startTrackAudioDrag = (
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
    if (kind === 'sfx' && id) {
      setSelectedTimelineAudio({ kind: 'sfx', id });
    } else if (kind === 'audio1' || kind === 'audio2') {
      setSelectedTimelineAudio({ kind });
    }
  };

  const moveTrackAudioDrag = (e: React.PointerEvent<HTMLElement>) => {
    const drag = audioDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - drag.originX;
    const nextStart = Math.max(
      0,
      Number(Math.min(safeDuration - 0.1, drag.originStart + dx / Math.max(8, pxPerSec)).toFixed(2))
    );
    if (drag.kind === 'audio1') {
      onUpdateAudio((a) => ({ ...a, start: nextStart }));
    } else if (drag.kind === 'audio2') {
      onUpdateAudio2((a) => ({ ...a, start: nextStart }));
    } else if (drag.kind === 'sfx' && drag.id) {
      onUpdateSfxEvent?.(drag.id, { start: nextStart, cutTime: undefined });
    }
  };

  const endTrackAudioDrag = (e: React.PointerEvent<HTMLElement>) => {
    const drag = audioDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore release errors
    }
    audioDragRef.current = null;
  };

  const startCaptionBarDrag = (
    e: React.PointerEvent<HTMLElement>,
    cap: CaptionItem,
    edge: 'move' | 'left' | 'right'
  ) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    if (edge !== 'move') {
      pauseMediaForTextEdit();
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

  const moveCaptionBarDrag = (e: React.PointerEvent<HTMLElement>) => {
    const drag = captionDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - drag.originX;
    if (Math.abs(dx) > 4) drag.moved = true;
    const dt = dx / Math.max(8, pxPerSec);
    const minDur = 0.25;
    if (drag.edge === 'move') {
      const capDur = Math.max(minDur, drag.originEnd - drag.originStart);
      const nextStart = Math.max(
        0,
        Math.min(Math.max(0, safeDuration - capDur), drag.originStart + dt)
      );
      const s = Number(nextStart.toFixed(2));
      const en = Number((nextStart + capDur).toFixed(2));
      setDraggingCapPreview({ id: drag.id, start: s, end: en });
      onUpdateCaption(drag.id, { start: s, end: en });
    } else if (drag.edge === 'left') {
      const nextStart = Math.max(
        0,
        Math.min(drag.originEnd - minDur, drag.originStart + dt)
      );
      const s = Number(nextStart.toFixed(2));
      setDraggingCapPreview({ id: drag.id, start: s, end: drag.originEnd });
      onUpdateCaption(drag.id, { start: s });
    } else {
      const nextEnd = Math.min(
        safeDuration,
        Math.max(drag.originStart + minDur, drag.originEnd + dt)
      );
      const en = Number(nextEnd.toFixed(2));
      setDraggingCapPreview({ id: drag.id, start: drag.originStart, end: en });
      onUpdateCaption(drag.id, { end: en });
    }
  };

  const endCaptionBarDrag = (e: React.PointerEvent<HTMLElement>, cap: CaptionItem) => {
    const drag = captionDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    const wasTap = !drag.moved && drag.edge === 'move';
    captionDragRef.current = null;
    setDraggingCapPreview(null);
    if (wasTap) {
      pauseMediaForTextEdit();
      onSelectCaption(cap.id);
      onSeek(cap.start + 0.05);
      setQuickEditCaptionId(cap.id);
    }
  };

  const handleSplitSelectedAudio = () => {
    if (!selectedTimelineAudio) return;
    if (selectedTimelineAudio.kind === 'audio1' && hasAudio1Clip) {
      const a = project.audio;
      const aDur = a.duration || safeDuration;
      if (currentTime > a.start + 0.25 && currentTime < a.start + aDur - 0.25) {
        onUpdateAudio((prev) => ({
          ...prev,
          duration: Number((currentTime - prev.start).toFixed(2)),
        }));
      }
    } else if (selectedTimelineAudio.kind === 'audio2' && project.audio2 && hasAudio2Clip) {
      const a = project.audio2;
      const aDur = a.duration || safeDuration;
      if (currentTime > a.start + 0.25 && currentTime < a.start + aDur - 0.25) {
        onUpdateAudio2((prev) => ({
          ...prev,
          duration: Number((currentTime - prev.start).toFixed(2)),
        }));
      }
    } else if (selectedSfxEvent) {
      const end = selectedSfxEvent.start + selectedSfxEvent.duration;
      if (
        currentTime > selectedSfxEvent.start + 0.12 &&
        currentTime < end - 0.12
      ) {
        onUpdateSfxEvent?.(selectedSfxEvent.id, {
          duration: Number((currentTime - selectedSfxEvent.start).toFixed(2)),
        });
      }
    }
  };

  const openInspectorSheet = (tab: InspectorTab) => {
    onInspectorTabChange(tab);
    setCaptionsSheetOpen(false);
    setTextSheetOpen(false);
    setMotionSheetOpen(false);
    setAudioSheetOpen(false);
    setProTimelineOpen(false);
    setSheetOpen(true);
  };

  const openCaptionsSheet = () => {
    setSheetOpen(false);
    setTextSheetOpen(false);
    setMotionSheetOpen(false);
    setAudioSheetOpen(false);
    setProTimelineOpen(false);
    setCaptionsSheetOpen(true);
  };

  const openTextSheet = () => {
    setSheetOpen(false);
    setCaptionsSheetOpen(false);
    setMotionSheetOpen(false);
    setAudioSheetOpen(false);
    setProTimelineOpen(false);
    setTextSheetOpen(true);
  };

  const openMotionSheet = () => {
    setSheetOpen(false);
    setCaptionsSheetOpen(false);
    setTextSheetOpen(false);
    setTransitionsSheetOpen(false);
    setAudioSheetOpen(false);
    setProTimelineOpen(false);
    setMotionSheetOpen(true);
  };

  const openTransitionsSheet = (targetClipId?: string) => {
    if (track1Clips.length < 2 && !targetClipId) {
      setSingleClipPromptOpen(true);
      return;
    }
    setSingleClipPromptOpen(false);
    if (targetClipId) {
      setSelectedCutId(targetClipId);
      onSelectClip(targetClipId);
    } else if (track1Clips.length >= 2) {
      // Focus the cut junction closest to the playhead
      const candidates = track1Clips.slice(1);
      const nearest = candidates.reduce((best, c) =>
        Math.abs(c.start - currentTime) < Math.abs(best.start - currentTime) ? c : best
      );
      setSelectedCutId(nearest.id);
      onSelectClip(nearest.id);
    }
    setSheetOpen(false);
    setCaptionsSheetOpen(false);
    setTextSheetOpen(false);
    setMotionSheetOpen(false);
    setAudioSheetOpen(false);
    setProTimelineOpen(false);
    setTransitionsSheetOpen(true);
  };

  const openAudioSheet = (initialTab: 'music' | 'sfx' | 'voiceover' | 'studio' = 'sfx') => {
    setSheetOpen(false);
    setCaptionsSheetOpen(false);
    setTextSheetOpen(false);
    setMotionSheetOpen(false);
    setTransitionsSheetOpen(false);
    setProTimelineOpen(false);
    setAudioSheetTab(initialTab);
    setAudioSheetOpen(true);
  };

  const handleAudioPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportAudioFileToSlot(file, 2);
    }
    e.target.value = '';
  };

  const playheadPercent = Math.max(0, Math.min(100, (currentTime / safeDuration) * 100));

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[#090A0F] text-[#F4F5F7] relative overflow-hidden">
      {/* Hidden audio & video-to-audio file pickers */}
      <input
        ref={audioInputRef}
        type="file"
        accept="audio/*"
        onChange={handleAudioPick}
        className="hidden"
      />
      <input
        ref={videoForAudioInputRef}
        type="file"
        accept="video/*"
        onChange={handleAudioPick}
        className="hidden"
      />

      {/* Clean Minimal Top Bar (matches Screenshot 1) */}
      <header className="shrink-0 h-14 px-3 sm:px-5 bg-[#090A0F] border-b border-white/[0.06] flex items-center justify-between gap-3">
        {/* Right side (RTL start): Back arrow + Project title + Meta */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBackHome}
            className="w-9 h-9 rounded-full bg-white/[0.05] hover:bg-white/[0.1] flex items-center justify-center text-[#F4F5F7] shrink-0 transition-colors"
            aria-label={isAr ? 'العودة للرئيسية' : 'Back to Home'}
          >
            <ChevronRight className={`w-5 h-5 ${isAr ? '' : 'rotate-180'}`} />
          </button>
          <div className="min-w-0 leading-tight">
            <h1 className="text-sm font-bold text-white truncate max-w-[180px] sm:max-w-xs">
              {project.title || (isAr ? 'مشروع جديد' : 'Untitled Project')}
            </h1>
            <p
              dir="ltr"
              className="text-[11px] font-mono tabular-nums text-[#98A0B3] truncate text-start"
            >
              {formatShortTime(duration)} · {displayWidth}×{displayHeight}
            </p>
          </div>
        </div>

        {/* Left side (RTL end): AI Auto-Edit + Multi-track toggle + Warm Gold Export button */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenAiModal}
            className={`w-9 h-9 rounded-full border flex items-center justify-center transition-colors relative ${
              hasApiKey
                ? 'bg-[#E2C275]/15 border-[#E2C275]/55 text-[#E2C275] hover:bg-[#E2C275]/25'
                : 'bg-[#13151D] border-white/10 text-[#C5CBD9] hover:text-[#E2C275]'
            }`}
            title={isAr ? 'مونتاج ذكي' : 'AI Auto-Edit'}
            aria-label={isAr ? 'مونتاج ذكي' : 'AI Auto-Edit'}
          >
            <Sparkles className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() =>
              setProTimelineOpen((v) => {
                const next = !v;
                if (next) {
                  setSheetOpen(false);
                  setCaptionsSheetOpen(false);
                }
                return next;
              })
            }
            className={`w-9 h-9 rounded-full border flex items-center justify-center transition-colors ${
              proTimelineOpen
                ? 'bg-[#E2C275]/15 border-[#E2C275]/60 text-[#E2C275]'
                : 'bg-[#13151D] border-white/10 text-[#C5CBD9] hover:text-white'
            }`}
            title={isAr ? 'المخطط الزمني المتعدد' : 'Multi-track Timeline'}
            aria-label={isAr ? 'المخطط الزمني المتعدد' : 'Multi-track Timeline'}
          >
            <Layers className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onExportClick}
            className="h-9 px-4 rounded-2xl bg-[#E2C275] hover:bg-[#ECD08B] text-[#090A0F] font-extrabold text-sm flex items-center gap-1.5 shadow-lg shadow-[#E2C275]/15 transition-colors whitespace-nowrap"
          >
            <Upload className="w-4 h-4 stroke-[2.4]" />
            <span>{isAr ? 'تصدير' : 'Export'}</span>
          </button>
        </div>
      </header>

      {/* Rounded Video Preview Stage */}
      <div
        ref={stageRef}
        className="flex-1 min-h-0 relative flex items-center justify-center px-0.5 py-0 overflow-hidden transition-colors"
        style={{ backgroundColor: stageBg }}
      >
        {/* Soft ambient dark aura behind canvas */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none opacity-60"
          style={{
            background:
              'radial-gradient(50% 65% at 50% 50%, rgba(79,209,197,0.08), rgba(168,85,247,0.07) 45%, transparent 78%)',
          }}
        />

        <div
          ref={previewFrameRef}
          onClick={() => {
            if (suppressStageClickRef.current) return;
            onTogglePlay();
          }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onTogglePlay();
            }
          }}
          aria-label={isPlaying ? (isAr ? 'إيقاف مؤقت' : 'Pause') : isAr ? 'تشغيل' : 'Play'}
          className={`relative z-10 inline-flex w-fit h-fit max-w-full max-h-full items-center justify-center rounded-2xl overflow-hidden bg-black shadow-2xl shadow-black/70 border border-white/10 ${
            fittedFrameSize ? '' : ASPECT_CLASS_MAP[project.aspectRatio]
          }`}
          style={
            fittedFrameSize
              ? {
                  width: `${fittedFrameSize.width}px`,
                  height: `${fittedFrameSize.height}px`,
                  aspectRatio: `${displayWidth} / ${displayHeight}`,
                  willChange: 'transform',
                  transform: 'translateZ(0)',
                }
              : {
                  aspectRatio: `${displayWidth} / ${displayHeight}`,
                  willChange: 'transform',
                  transform: 'translateZ(0)',
                }
          }
        >
          <canvas
            ref={canvasRef}
            width={propWidth}
            height={propHeight}
            className="w-full h-full block"
            style={{ willChange: 'transform', transform: 'translateZ(0)' }}
          />

          {/* Interactive Before/After Drag Overlay when compareSplit is active */}
          {compareSplit !== null && onCompareSplitChange && (
            <div
              className="absolute inset-0 z-20 cursor-ew-resize touch-none"
              onClick={(e) => e.stopPropagation()}
              onPointerDown={(e) => {
                e.stopPropagation();
                compareDraggingRef.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
                const rect = previewFrameRef.current?.getBoundingClientRect();
                if (rect && rect.width > 0) {
                  onCompareSplitChange(
                    Math.max(0.05, Math.min(0.95, (e.clientX - rect.left) / rect.width))
                  );
                }
              }}
              onPointerMove={(e) => {
                if (!compareDraggingRef.current) return;
                e.stopPropagation();
                const rect = previewFrameRef.current?.getBoundingClientRect();
                if (rect && rect.width > 0) {
                  onCompareSplitChange(
                    Math.max(0.05, Math.min(0.95, (e.clientX - rect.left) / rect.width))
                  );
                }
              }}
              onPointerUp={(e) => {
                if (!compareDraggingRef.current) return;
                compareDraggingRef.current = false;
                e.stopPropagation();
                try {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                } catch {
                  // ignore
                }
              }}
            />
          )}

          {/* Quick Floating Before / After Comparison Toggle */}
          {project.clips.length > 0 &&
            onCompareSplitChange &&
            ((selectedClip?.colorFilter && selectedClip.colorFilter !== 'natural') ||
              (selectedClip?.grade.lutId && selectedClip.grade.lutId !== 'none') ||
              quickPopover === 'filters' ||
              compareSplit !== null) && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCompareSplitChange(compareSplit === null ? 0.5 : null);
                }}
                className={`absolute top-2.5 end-2.5 z-30 h-7 px-2.5 rounded-full border text-[10.5px] font-extrabold backdrop-blur-md transition-colors shadow-lg ${
                  compareSplit !== null
                    ? 'bg-[#E2C275] border-[#E2C275] text-[#090A0F]'
                    : 'bg-[#090A0F]/80 border-[#E2C275]/55 text-[#E2C275] hover:bg-[#E2C275]/20'
                }`}
                title={isAr ? 'مقارنة قبل وبعد الفلتر' : 'Compare Before / After'}
              >
                {compareSplit !== null
                  ? isAr
                    ? 'إخفاء المقارنة'
                    : 'Hide Split'
                  : isAr
                    ? 'قبل / بعد'
                    : 'Before / After'}
              </button>
            )}

          {/* Dashed Gold Center Guide Lines while dragging a caption directly on the preview */}
          {draggingCanvasCap?.snapX && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 border-l-2 border-dashed border-[#E2C275]/90 z-20"
            />
          )}
          {draggingCanvasCap?.snapY && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 border-t-2 border-dashed border-[#E2C275]/90 z-20"
            />
          )}
          {draggingCanvasCap && (
            <div
              dir="ltr"
              aria-hidden="true"
              className="pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 z-30 px-2.5 py-0.5 rounded-full bg-[#090A0F]/85 border border-[#E2C275]/60 text-[10px] font-mono tabular-nums font-bold text-[#E2C275] shadow"
            >
              X: {draggingCanvasCap.x}% · Y: {draggingCanvasCap.y}%
            </div>
          )}

          {/* Direct Touch-Drag Handles for Active On-Screen Captions */}
          {project.clips.length > 0 &&
            activePreviewCaptions.map((cap) => {
              const cx = Math.max(8, Math.min(92, cap.positionX ?? 50));
              const cy = Math.max(10, Math.min(90, cap.positionY ?? 85));
              const isDraggingThis = draggingCanvasCap?.id === cap.id;
              return (
                <div
                  key={`drag-${cap.id}`}
                  role="button"
                  tabIndex={-1}
                  aria-label={isAr ? 'اسحب لتغيير مكان النص' : 'Drag to move caption'}
                  title={isAr ? 'اسحب لتحريك النص أو اضغط للتعديل' : 'Drag to move or tap to edit'}
                  onClick={(e) => e.stopPropagation()}
                  onPointerDown={(e) => handleCanvasCaptionPointerDown(e, cap)}
                  onPointerMove={(e) => handleCanvasCaptionPointerMove(e, cap)}
                  onPointerUp={(e) => handleCanvasCaptionPointerEnd(e, cap)}
                  onPointerCancel={(e) => handleCanvasCaptionPointerEnd(e, cap)}
                  style={{
                    left: `${cx}%`,
                    top: `${cy}%`,
                    transform: 'translate(-50%, -50%)',
                  }}
                  className={`absolute z-20 min-w-[132px] max-w-[88%] min-h-[44px] px-4 py-2 rounded-xl touch-none select-none cursor-grab active:cursor-grabbing transition-colors ${
                    isDraggingThis
                      ? 'border-2 border-dashed border-[#E2C275] bg-[#E2C275]/10'
                      : 'border border-transparent hover:border-[#E2C275]/55 hover:bg-[#E2C275]/5'
                  }`}
                />
              );
            })}

          {project.clips.length === 0 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenMedia();
              }}
              className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#090A0F]/85 text-center p-4"
            >
              <span className="w-12 h-12 rounded-2xl bg-[#E2C275]/15 border border-[#E2C275]/40 text-[#E2C275] flex items-center justify-center">
                <Plus className="w-6 h-6" />
              </span>
              <span className="text-sm font-bold text-white">
                {isAr ? 'اختر فيديو للبدء' : 'Pick a video to begin'}
              </span>
            </button>
          )}

          {/* Floating Fullscreen Toggle anchored to bottom-left corner of the video frame itself */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFullscreen();
            }}
            onKeyDown={(e) => e.stopPropagation()}
            className="absolute left-2.5 bottom-2.5 z-20 w-9 h-9 rounded-xl bg-[#13151D]/80 backdrop-blur border border-white/15 flex items-center justify-center text-[#F4F5F7] hover:border-[#E2C275]/60 transition-colors"
            aria-label={isAr ? 'ملء الشاشة' : 'Fullscreen'}
            title={isAr ? 'ملء الشاشة' : 'Fullscreen'}
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>

        {/* Compact Recording Live Pill */}
        {isRecordingVoice && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-red-600/90 text-white text-xs font-bold flex items-center gap-2 shadow-lg">
            <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
            <span className="font-mono tabular-nums">
              {isAr ? 'تسجيل' : 'REC'} 0:{String(recordingSeconds).padStart(2, '0')}
            </span>
          </div>
        )}
      </div>

      {/* Transport Row: Marker Flag | Redo / White Circular Play / Undo | Live Time Counter */}
      <div className="shrink-0 h-13 px-3 bg-[#090A0F] flex items-center justify-between gap-2">
        {/* Time readout (RTL start / right) */}
        <div
          dir="ltr"
          className="min-w-[92px] text-xs font-mono tabular-nums text-[#98A0B3] flex items-center gap-1"
        >
          <span>{formatShortTime(duration)}</span>
          <span className="text-white/30">/</span>
          <span className="text-white font-bold">{formatShortTime(currentTime)}</span>
        </div>

        {/* Center Transport: Undo | Big White Play/Pause | Redo */}
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#C5CBD9] hover:text-white hover:bg-white/[0.06] disabled:opacity-30 transition-colors"
            aria-label={isAr ? 'تراجع' : 'Undo'}
          >
            <Undo2 className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            className="w-13 h-13 rounded-full bg-white hover:bg-[#F4F5F7] text-[#090A0F] flex items-center justify-center shadow-xl shadow-white/10 active:scale-95 transition-transform"
            aria-label={isPlaying ? (isAr ? 'إيقاف مؤقت' : 'Pause') : isAr ? 'تشغيل' : 'Play'}
          >
            {isPlaying ? (
              <Pause className="w-6 h-6 fill-[#090A0F]" />
            ) : (
              <Play className="w-6 h-6 fill-[#090A0F] translate-x-[1px]" />
            )}
          </button>

          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#C5CBD9] hover:text-white hover:bg-white/[0.06] disabled:opacity-30 transition-colors"
            aria-label={isAr ? 'إعادة' : 'Redo'}
          >
            <Redo2 className="w-5 h-5" />
          </button>
        </div>

        {/* Marker Flag + Quick Sync + Quick Split on left (RTL end) */}
        <div className="min-w-[92px] flex items-center justify-end gap-1">
          {project.captions.length > 0 && (
            <button
              type="button"
              onClick={toggleCaptionSyncBar}
              className={`h-8 px-2 rounded-lg border text-[10px] font-bold flex items-center gap-1 whitespace-nowrap transition-colors ${
                captionSyncOpen
                  ? 'bg-[#E2C275] border-[#E2C275] text-[#090A0F]'
                  : 'bg-[#13151D] border-[#E2C275]/40 text-[#E2C275] hover:bg-[#E2C275]/15'
              }`}
              title={isAr ? 'ضبط تزامن الترجمة مع الصوت' : 'Adjust caption timing sync'}
            >
              <span>⏱️ {isAr ? 'ضبط التزامن' : 'Sync'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onSplit}
            disabled={!selectedClip}
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#C5CBD9] hover:text-[#E2C275] hover:bg-white/[0.06] disabled:opacity-30 transition-colors"
            aria-label={isAr ? 'تقسيم عند المؤشر' : 'Split at playhead'}
            title={isAr ? 'تقسيم اللقطة' : 'Split clip'}
          >
            <Scissors className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onAddMarker}
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#C5CBD9] hover:text-[#E2C275] hover:bg-white/[0.06] transition-colors"
            aria-label={isAr ? 'إضافة علامة' : 'Add marker'}
            title={isAr ? 'إضافة علامة مرجعية' : 'Add marker'}
          >
            <Flag className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Inline Caption Sync Bar (shift all captions + Set Start / Set End at playhead) */}
      {captionSyncOpen && project.captions.length > 0 && (() => {
        const syncTarget =
          project.captions.find((c) => c.id === selectedCaptionId) ||
          project.captions.find((c) => currentTime >= c.start && currentTime <= c.end) ||
          [...project.captions].sort(
            (a, b) => Math.abs(a.start - currentTime) - Math.abs(b.start - currentTime)
          )[0] ||
          null;
        const setTargetStartHere = () => {
          if (!syncTarget) return;
          const t = Number(Math.max(0, Math.min(safeDuration - 0.25, currentTime)).toFixed(2));
          const nextEnd =
            t >= syncTarget.end - 0.25
              ? Number(Math.min(safeDuration, Math.max(t + 0.4, syncTarget.end)).toFixed(2))
              : syncTarget.end;
          onSelectCaption(syncTarget.id);
          onUpdateCaption(syncTarget.id, {
            start: t,
            ...(nextEnd !== syncTarget.end ? { end: nextEnd } : {}),
          });
        };
        const setTargetEndHere = () => {
          if (!syncTarget) return;
          const t = Number(Math.max(0.25, Math.min(safeDuration, currentTime)).toFixed(2));
          const nextEnd = Number(Math.max(syncTarget.start + 0.25, t).toFixed(2));
          onSelectCaption(syncTarget.id);
          onUpdateCaption(syncTarget.id, { end: nextEnd });
        };
        return (
          <div className="shrink-0 bg-[#13151D] border-t border-[#E2C275]/45 px-3 py-2 space-y-2 text-[11px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[#E2C275] font-bold">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>{isAr ? 'ضبط تزامن جميع الترجمات' : 'Shift all captions'}</span>
                <span dir="ltr" className="font-mono tabular-nums text-[10px] px-1.5 py-0.5 rounded bg-[#090A0F] border border-[#E2C275]/35 text-[#FDE68A]">
                  {syncDeltaTotal > 0 ? `+${syncDeltaTotal.toFixed(2)}s` : `${syncDeltaTotal.toFixed(2)}s`}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => applyCaptionSyncDelta(-0.5)}
                  className="h-7 px-2 rounded-md bg-[#090A0F] hover:bg-[#E2C275] hover:text-[#090A0F] border border-[#E2C275]/40 text-white font-mono text-[10.5px] font-bold transition-colors"
                  title={isAr ? 'تقديم الترجمة نصف ثانية' : 'Shift 0.5s earlier'}
                >
                  -0.5s
                </button>
                <button
                  type="button"
                  onClick={() => applyCaptionSyncDelta(0.5)}
                  className="h-7 px-2 rounded-md bg-[#090A0F] hover:bg-[#E2C275] hover:text-[#090A0F] border border-[#E2C275]/40 text-white font-mono text-[10.5px] font-bold transition-colors"
                  title={isAr ? 'تأخير الترجمة نصف ثانية' : 'Shift 0.5s later'}
                >
                  +0.5s
                </button>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const val = Number(syncCustomInput);
                    if (Number.isFinite(val) && val !== 0) {
                      applyCaptionSyncDelta(val);
                    }
                  }}
                  className="flex items-center gap-1"
                >
                  <input
                    type="number"
                    step="0.05"
                    min={-10}
                    max={10}
                    dir="ltr"
                    value={syncCustomInput}
                    onChange={(e) => setSyncCustomInput(e.target.value)}
                    aria-label={isAr ? 'مقدار الإزاحة بالثواني' : 'Offset in seconds'}
                    className="w-16 h-7 px-1.5 rounded-md bg-[#090A0F] border border-white/15 focus:border-[#E2C275] text-white font-mono text-[11px] text-center outline-none"
                  />
                  <button
                    type="submit"
                    className="h-7 px-2 rounded-md bg-[#E2C275] hover:bg-[#ECD08B] text-[#090A0F] font-extrabold text-[10.5px] transition-colors"
                  >
                    {isAr ? 'تطبيق' : 'Apply'}
                  </button>
                </form>
                {onMergeCaptionsIntoThreeWords && project.captions.length > 1 && (
                  <button
                    type="button"
                    onClick={onMergeCaptionsIntoThreeWords}
                    title={
                      isAr
                        ? 'دمج الشرائح المتفرقة إلى كل 3 كلمات متتالية مع الحفاظ على التوقيت'
                        : 'Merge caption slices into 3-word synced groups'
                    }
                    className="h-7 px-2.5 rounded-md bg-[#E2C275]/18 hover:bg-[#E2C275] border border-[#E2C275]/55 text-[#FDE68A] hover:text-[#090A0F] text-[10.5px] font-extrabold whitespace-nowrap transition-colors"
                  >
                    {isAr ? '🔗 دمج (3 كلمات)' : '🔗 Merge (3 words)'}
                  </button>
                )}
                {onExtendCaptionsForSinging && project.captions.length > 0 && (
                  <button
                    type="button"
                    onClick={onExtendCaptionsForSinging}
                    title={
                      isAr
                        ? '↔️ تمديد ومطابقة طول الصوت: سد الفراغات القصيرة وتمديد بقاء الشريحة (1.8 ثانية كحد أدنى)'
                        : '↔️ Extend & Match Singing Duration (min 1.8s, bridges short gaps)'
                    }
                    className="h-7 px-2.5 rounded-md bg-emerald-500/15 hover:bg-emerald-400 border border-emerald-400/50 text-emerald-200 hover:text-[#090A0F] text-[10.5px] font-extrabold whitespace-nowrap transition-colors"
                  >
                    {isAr ? '⏱️ تمديد للغناء' : '⏱️ Extend Singing'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={resetCaptionSync}
                  disabled={syncDeltaTotal === 0}
                  className="h-7 px-2 rounded-md bg-white/[0.06] hover:bg-white/15 text-[#C5CBD9] text-[10.5px] font-bold disabled:opacity-35 transition-colors"
                >
                  {isAr ? 'تصفير' : 'Reset'}
                </button>
                <button
                  type="button"
                  onClick={() => setCaptionSyncOpen(false)}
                  className="w-7 h-7 rounded-md bg-white/[0.05] hover:bg-white/15 text-[#98A0B3] hover:text-white flex items-center justify-center"
                  aria-label={isAr ? 'إغلاق' : 'Close'}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {syncTarget && (
              <div className="pt-1.5 border-t border-white/8 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[10.5px] text-[#98A0B3] whitespace-nowrap">
                    {isAr ? 'الشريحة النشطة:' : 'Target line:'}
                  </span>
                  <span dir="auto" className="text-[11px] font-bold text-white truncate max-w-[140px]">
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
                    className="h-7 px-2.5 rounded-lg bg-[#E2C275]/15 hover:bg-[#E2C275] border border-[#E2C275]/55 text-[#FDE68A] hover:text-[#090A0F] text-[10.5px] font-extrabold whitespace-nowrap transition-colors"
                  >
                    {isAr ? 'بداية الجملة هنا' : 'Set Start Here'}
                  </button>
                  <button
                    type="button"
                    onClick={setTargetEndHere}
                    className="h-7 px-2.5 rounded-lg bg-[#E2C275]/15 hover:bg-[#E2C275] border border-[#E2C275]/55 text-[#FDE68A] hover:text-[#090A0F] text-[10.5px] font-extrabold whitespace-nowrap transition-colors"
                  >
                    {isAr ? 'نهاية الجملة هنا' : 'Set End Here'}
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* Visual Multi-Track Timeline (Video + Gold Waveform, Text/Captions, Audio/SFX) */}
      <div className="shrink-0 bg-[#0D0F16] border-t border-white/[0.08] relative">
        {/* Vertically scrollable container wrapping BOTH fixed RTL headers & horizontally scrollable time lanes */}
        <div className="overflow-y-auto studio-scroll max-h-[214px] sm:max-h-[244px]">
          <div className="flex items-stretch min-h-full">
            {/* RIGHT (RTL start): Sticky Track Headers Rail with + نص & + صوت fully contained */}
            <div
              dir={isAr ? 'rtl' : 'ltr'}
              className="sticky start-0 z-30 w-[122px] sm:w-[138px] shrink-0 bg-[#10121B] border-e border-white/[0.1] overflow-hidden flex flex-col"
              style={{ boxShadow: isAr ? '-6px 0 14px rgba(0,0,0,0.42)' : '6px 0 14px rgba(0,0,0,0.42)' }}
            >
              {/* Ruler corner with compact timeline zoom controls */}
              <div className="sticky top-0 z-30 h-5 px-1 bg-[#10121B] border-b border-white/[0.06] flex items-center justify-between gap-0.5 text-[8.5px] font-bold text-[#8B949E]">
                <button
                  type="button"
                  onClick={() => applyTimelineZoom(clampedZoom - 0.3)}
                  disabled={clampedZoom <= 0.5}
                  title={isAr ? 'تصغير الخط الزمني' : 'Zoom out timeline'}
                  aria-label={isAr ? 'تصغير الخط الزمني' : 'Zoom out'}
                  className="w-4 h-4 rounded flex items-center justify-center text-[#E2C275] hover:bg-white/10 disabled:opacity-30 shrink-0"
                >
                  <Minus className="w-2.5 h-2.5" />
                </button>
                <button
                  type="button"
                  onClick={() => applyTimelineZoom(1)}
                  title={isAr ? 'إعادة ضبط التكبير' : 'Reset zoom'}
                  className="font-mono tabular-nums text-[8.5px] text-[#E2C275]/90 hover:text-white px-0.5 shrink-0"
                >
                  {clampedZoom.toFixed(1)}×
                </button>
                <button
                  type="button"
                  onClick={() => applyTimelineZoom(clampedZoom + 0.3)}
                  disabled={clampedZoom >= 4.0}
                  title={isAr ? 'تكبير الخط الزمني' : 'Zoom in timeline'}
                  aria-label={isAr ? 'تكبير الخط الزمني' : 'Zoom in'}
                  className="w-4 h-4 rounded flex items-center justify-center text-[#E2C275] hover:bg-white/10 disabled:opacity-30 shrink-0"
                >
                  <Plus className="w-2.5 h-2.5" />
                </button>
              </div>

              {/* Video Track Header + Mute Original Audio Button */}
              <div className="h-14 px-2 border-b border-white/[0.06] flex items-center justify-between gap-1 shrink-0 bg-[#10121B]">
                <span className="text-[10.5px] font-extrabold text-white truncate min-w-0">
                  {isAr ? 'الفيديو' : 'Video'}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleMuteVideoTrack?.();
                  }}
                  title={
                    isVideoTrackMuted
                      ? isAr
                        ? 'إظهار صوت الفيديو الأصلي'
                        : 'Unmute video audio'
                      : isAr
                        ? 'كتم صوت الفيديو الأصلي'
                        : 'Mute video audio'
                  }
                  aria-label={
                    isVideoTrackMuted
                      ? isAr
                        ? 'إظهار صوت الفيديو الأصلي'
                        : 'Unmute video'
                      : isAr
                        ? 'كتم صوت الفيديو الأصلي'
                        : 'Mute video'
                  }
                  className={`w-6 h-6 rounded-md border flex items-center justify-center transition-colors shrink-0 ${
                    isVideoTrackMuted
                      ? 'bg-rose-500/20 border-rose-400/50 text-rose-300'
                      : 'bg-[#171A26] border-[#E2C275]/40 text-[#E2C275] hover:bg-[#E2C275]/15'
                  }`}
                >
                  {isVideoTrackMuted ? (
                    <VolumeX className="w-3.5 h-3.5" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              {/* Text & Captions Track Header + Quick "+ نص", "🔗 دمج (3 كلمات)", & "⏱️ تمديد للغناء" */}
              <div
                className={`${
                  project.captions.length > 1 && onMergeCaptionsIntoThreeWords && onExtendCaptionsForSinging
                    ? 'h-[82px] py-1'
                    : (project.captions.length > 1 && onMergeCaptionsIntoThreeWords) ||
                        (project.captions.length > 0 && onExtendCaptionsForSinging)
                      ? 'h-[60px] py-1'
                      : 'h-10'
                } px-2 border-b border-white/[0.06] flex flex-col justify-center gap-1 shrink-0 bg-[#121524] overflow-hidden`}
              >
                <div className="flex items-center justify-between gap-1 min-w-0">
                  <span className="text-[10px] font-extrabold text-[#C7D2FE] truncate flex items-center gap-1 min-w-0 flex-1">
                    <Type className="w-3 h-3 text-[#818CF8] shrink-0" />
                    <span className="truncate">{isAr ? 'النص' : 'Text'}</span>
                    {project.captions.length > 0 && (
                      <span className="text-[8.5px] font-mono tabular-nums text-[#A5B4FC]/85 shrink-0">
                        ({project.captions.length})
                      </span>
                    )}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    {project.captions.length > 0 && (
                      <button
                        type="button"
                        onClick={toggleCaptionSyncBar}
                        title={isAr ? '⏱️ ضبط التزامن' : 'Adjust caption sync'}
                        aria-label={isAr ? 'ضبط التزامن' : 'Adjust caption sync'}
                        className={`w-[22px] h-[22px] rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                          captionSyncOpen
                            ? 'bg-[#E2C275] border-[#E2C275] text-[#090A0F]'
                            : 'bg-[#191D33] border-[#E2C275]/45 text-[#E2C275] hover:bg-[#E2C275]/15'
                        }`}
                      >
                        <Clock className="w-3 h-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={openTextSheet}
                      title={isAr ? 'إضافة نص جديد' : 'Add text'}
                      aria-label={isAr ? 'إضافة نص' : 'Add text'}
                      className="h-[22px] px-1.5 rounded-md bg-[#232A4F] hover:bg-[#2F396B] border border-[#818CF8]/45 text-[#E0E7FF] text-[9px] font-extrabold flex items-center gap-0.5 shrink-0 whitespace-nowrap"
                    >
                      <Plus className="w-2.5 h-2.5 shrink-0" />
                      <span>{isAr ? 'نص' : 'Text'}</span>
                    </button>
                  </div>
                </div>
                {project.captions.length > 1 && onMergeCaptionsIntoThreeWords && (
                  <button
                    type="button"
                    onClick={onMergeCaptionsIntoThreeWords}
                    title={
                      isAr
                        ? 'دمج الشرائح المتفرقة إلى كل 3 كلمات متتالية مع الحفاظ على التوقيت'
                        : 'Merge slices into 3-word groups'
                    }
                    className="h-[20px] w-full px-1.5 rounded bg-[#E2C275]/15 hover:bg-[#E2C275] border border-[#E2C275]/45 text-[#FDE68A] hover:text-[#090A0F] text-[9px] font-extrabold flex items-center justify-center whitespace-nowrap transition-colors"
                  >
                    {isAr ? '🔗 دمج (3 كلمات)' : '🔗 Merge (3 words)'}
                  </button>
                )}
                {project.captions.length > 0 && onExtendCaptionsForSinging && (
                  <button
                    type="button"
                    onClick={onExtendCaptionsForSinging}
                    title={
                      isAr
                        ? '↔️ تمديد ومطابقة طول الصوت: سد الفراغات القصيرة وتمديد بقاء الشريحة لمطابقة مدّ الغناء'
                        : '↔️ Extend & Match Singing Duration'
                    }
                    className="h-[20px] w-full px-1.5 rounded bg-emerald-500/15 hover:bg-emerald-400 border border-emerald-400/45 text-emerald-200 hover:text-[#090A0F] text-[9px] font-extrabold flex items-center justify-center whitespace-nowrap transition-colors"
                  >
                    {isAr ? '⏱️ تمديد للغناء' : '⏱️ Extend Singing'}
                  </button>
                )}
              </div>

              {/* Audio & SFX Track Header + Quick "+ صوت" Shortcut (contained inside sticky header) */}
              <div className="h-10 px-2 border-b border-white/[0.06] flex items-center justify-between gap-1.5 shrink-0 bg-[#14130D] overflow-hidden">
                <span className="text-[10px] font-extrabold text-[#FDE68A] truncate flex items-center gap-1 min-w-0 flex-1">
                  <Music2 className="w-3 h-3 text-[#E2C275] shrink-0" />
                  <span className="truncate">{isAr ? 'الصوت' : 'Audio'}</span>
                  {(hasAudio1Clip ? 1 : 0) +
                    (hasAudio2Clip ? 1 : 0) +
                    (project.sfxEvents?.length || 0) >
                    0 && (
                    <span className="text-[8.5px] font-mono tabular-nums text-[#FDE68A]/80 shrink-0">
                      (
                      {(hasAudio1Clip ? 1 : 0) +
                        (hasAudio2Clip ? 1 : 0) +
                        (project.sfxEvents?.length || 0)}
                      )
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => openAudioSheet('sfx')}
                  title={isAr ? 'إضافة صوت أو مؤثر' : 'Add audio or SFX'}
                  aria-label={isAr ? 'إضافة صوت' : 'Add audio'}
                  className="h-[22px] px-1.5 rounded-md bg-[#2A2210] hover:bg-[#3A2F16] border border-[#E2C275]/55 text-[#FDE68A] text-[9px] font-extrabold flex items-center gap-0.5 shrink-0 whitespace-nowrap"
                >
                  <Plus className="w-2.5 h-2.5 shrink-0" />
                  <span>{isAr ? 'صوت' : 'Audio'}</span>
                </button>
              </div>

              {/* Separate Music / Original Audio Row Header */}
              {hasAudio1Clip && (
                <div className="h-8 px-2 border-b border-white/[0.06] flex items-center justify-between gap-1 shrink-0 bg-[#0D1915] overflow-hidden">
                  <span className="text-[9px] font-bold text-emerald-300 truncate min-w-0 flex-1">
                    {project.audio.isAmbientSynth
                      ? isAr
                        ? 'موسيقى'
                        : 'Music'
                      : isAr
                        ? 'صوت / موسيقى'
                        : 'Audio 1'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleAudioMuteSlot(1)}
                    className={`w-5 h-5 rounded flex items-center justify-center shrink-0 ${
                      project.audio.muted
                        ? 'text-rose-300'
                        : 'text-emerald-300 hover:text-white'
                    }`}
                    title={isAr ? 'كتم/تشغيل الصوت' : 'Toggle mute'}
                  >
                    {project.audio.muted ? (
                      <VolumeX className="w-3 h-3" />
                    ) : (
                      <Volume2 className="w-3 h-3" />
                    )}
                  </button>
                </div>
              )}

              {/* Separate Voiceover / Audio 2 Row Header (no overlap with Audio 1!) */}
              {hasAudio2Clip && (
                <div className="h-8 px-2 border-b border-white/[0.06] flex items-center justify-between gap-1 shrink-0 bg-[#0B1719] overflow-hidden">
                  <span className="text-[9px] font-bold text-teal-300 truncate min-w-0 flex-1">
                    {isAr ? 'تعليق / صوت 2' : 'VO / Track 2'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleAudioMuteSlot(2)}
                    className={`w-5 h-5 rounded flex items-center justify-center shrink-0 ${
                      project.audio2?.muted
                        ? 'text-rose-300'
                        : 'text-teal-300 hover:text-white'
                    }`}
                    title={isAr ? 'كتم/تشغيل الصوت الثاني' : 'Toggle mute track 2'}
                  >
                    {project.audio2?.muted ? (
                      <VolumeX className="w-3 h-3" />
                    ) : (
                      <Volume2 className="w-3 h-3" />
                    )}
                  </button>
                </div>
              )}
            </div>

            {/* LEFT: Horizontally Scrollable & Pinch-Zoomable Time Lanes (strictly separated under header z-index) */}
            <div
              ref={timelineScrollRef}
              onTouchStart={handleTimelineTouchStart}
              onTouchMove={handleTimelineTouchMove}
              onTouchEnd={handleTimelineTouchEnd}
              onTouchCancel={handleTimelineTouchEnd}
              onScroll={handleTimelineScroll}
              onWheel={handleTimelineWheel}
              className="relative z-10 flex-1 min-w-0 overflow-x-auto no-scrollbar touch-pan-x touch-pan-y overscroll-x-contain"
              style={{ WebkitOverflowScrolling: 'touch' }}
              dir="ltr"
            >
              <div
                ref={stripRef}
                onClick={handleStripClick}
                className="relative select-none touch-pan-x touch-pan-y"
                style={{ width: `${stripTotalWidth}px` }}
              >
                {/* Sticky Time Ruler (0:00, 0:05, 0:10...) — Direct Touch Scrubbing */}
                <div
                  onPointerDown={handleRulerPointerDown}
                  onPointerMove={handleRulerPointerMove}
                  onPointerUp={handleRulerPointerUp}
                  onPointerCancel={handleRulerPointerUp}
                  className="sticky top-0 z-20 h-5 bg-[#0D0F16]/95 backdrop-blur-sm border-b border-white/[0.06] text-[10px] font-mono tabular-nums text-[#8B949E] cursor-ew-resize touch-none"
                >
                  {rulerMarks.map((tick) => {
                    const leftPct = (tick / safeDuration) * 100;
                    return (
                      <div
                        key={tick}
                        className="absolute top-0 bottom-0 flex flex-col justify-end pointer-events-none"
                        style={{ left: `${leftPct}%` }}
                      >
                        <span className="leading-none pl-0.5 mb-0.5">{formatRulerTick(tick)}</span>
                        <span className="w-px h-1.5 bg-white/25" />
                      </div>
                    );
                  })}
                </div>

                {/* LANE 1: Video Filmstrip + Continuous Transparent Gold Waveform + Cut Transition Buttons */}
                <div className="h-14 border-b border-white/[0.06] bg-[#131620] relative overflow-visible">
                  {track1Clips.map((clip) => {
                    const leftPct = (clip.start / safeDuration) * 100;
                    const widthPct = Math.max(2, (clip.duration / safeDuration) * 100);
                    const clipPxWidth = Math.max(
                      TILE_WIDTH_PX,
                      (clip.duration / safeDuration) * stripTotalWidth
                    );
                    const tileCount = Math.max(1, Math.ceil(clipPxWidth / TILE_WIDTH_PX));
                    const isSelected = clip.id === selectedClipId;
                    const matchedAsset = assets.find((a) => a.src === clip.src);
                    const extractedFrames = filmstripMap[clip.src];
                    const fallbackThumb =
                      clip.kind === 'image' ? clip.src : matchedAsset?.thumbnail || '';

                    return (
                      <div
                        key={clip.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedTimelineAudio(null);
                          onSelectClip(clip.id);
                        }}
                        className={`absolute top-0.5 bottom-0.5 overflow-hidden rounded-[6px] transition-all ${
                          isSelected
                            ? 'ring-2 ring-inset ring-[#E2C275] z-10'
                            : 'border-r border-[#090A0F]'
                        }`}
                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                      >
                        {extractedFrames && extractedFrames.length > 0 ? (
                          <div className="flex flex-nowrap h-full w-full overflow-hidden">
                            {Array.from({ length: tileCount }, (_, i) => {
                              const srcIdx = Math.min(
                                extractedFrames.length - 1,
                                Math.floor((i / Math.max(1, tileCount)) * extractedFrames.length)
                              );
                              return (
                                <img
                                  key={i}
                                  src={extractedFrames[srcIdx]}
                                  alt=""
                                  crossOrigin="anonymous"
                                  draggable={false}
                                  className="w-[36px] shrink-0 h-full object-cover border-r border-black/25 select-none pointer-events-none"
                                />
                              );
                            })}
                          </div>
                        ) : fallbackThumb ? (
                          <div className="flex flex-nowrap h-full w-full overflow-hidden">
                            {Array.from({ length: tileCount }, (_, i) => (
                              <img
                                key={i}
                                src={fallbackThumb}
                                alt=""
                                crossOrigin="anonymous"
                                draggable={false}
                                className="w-[36px] shrink-0 h-full object-cover border-r border-black/25 brightness-90 select-none pointer-events-none"
                              />
                            ))}
                          </div>
                        ) : (
                          <div className="absolute inset-0 bg-gradient-to-r from-[#1D2233] via-[#262E45] to-[#1D2233]" />
                        )}
                      </div>
                    );
                  })}

                  {/* Continuous Transparent Gold Original Video Audio Waveform */}
                  <div
                    className={`absolute inset-x-0 bottom-0.5 h-5 flex items-end gap-[1.5px] px-0.5 pointer-events-none bg-gradient-to-t from-black/80 via-black/30 to-transparent z-10 transition-opacity ${
                      isVideoTrackMuted ? 'opacity-20' : 'opacity-95'
                    }`}
                  >
                    {waveformBars.map((h, idx) => (
                      <span
                        key={idx}
                        className="flex-1 rounded-t-[1px] bg-[#E2C275]/65"
                        style={{
                          height: isVideoTrackMuted
                            ? '10%'
                            : `${Math.max(14, Math.round(h * 100))}%`,
                        }}
                      />
                    ))}
                  </div>

                  {/* Motion Graphics Indicators along top edge of video strip */}
                  {(project.motionGraphics || []).map((mg) => {
                    const leftPct = (mg.start / safeDuration) * 100;
                    const widthPct = Math.max(2, (mg.duration / safeDuration) * 100);
                    return (
                      <button
                        key={mg.id}
                        type="button"
                        title={mg.text}
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSeek(mg.start + 0.05);
                          if (mg.sfxId) previewCaptionSfx(mg.sfxId, 0.85);
                        }}
                        className="absolute top-0.5 h-2 rounded-sm z-20 opacity-90 hover:opacity-100"
                        style={{
                          left: `${leftPct}%`,
                          width: `${widthPct}%`,
                          backgroundColor: mg.accentColor || '#4FD1C5',
                        }}
                      />
                    );
                  })}

                  {/* Prominent Gold-Framed Transition Cut Buttons between Adjacent Video Clips */}
                  {track1Clips.slice(1).map((clip) => {
                    const junctionLeftPct = (clip.start / safeDuration) * 100;
                    const hasTransition = clip.transitionIn !== 'none';
                    const meta = hasTransition ? getTransitionMeta(clip.transitionIn) : null;
                    return (
                      <button
                        key={`junc-${clip.id}`}
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          openTransitionsSheet(clip.id);
                        }}
                        title={
                          hasTransition && meta
                            ? `${isAr ? meta.labelAr : meta.labelEn} · ${clip.transitionDuration.toFixed(1)}s`
                            : isAr
                              ? 'اختر انتقالاً لهذه اللقطة'
                              : 'Choose cut transition'
                        }
                        style={{ left: `${junctionLeftPct}%` }}
                        className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 z-30 shadow-lg transition-transform hover:scale-105 active:scale-95 flex items-center gap-1 ${
                          hasTransition && meta
                            ? 'h-6 px-1.5 rounded-md bg-[#E2C275] border border-[#FDE68A] text-[#090A0F] text-[9px] font-black whitespace-nowrap'
                            : 'w-6 h-6 rounded-md bg-[#13151D] border-[1.5px] border-[#E2C275] text-[#E2C275] hover:bg-[#1E2230] justify-center shadow-[0_0_8px_rgba(226,194,117,0.35)]'
                        }`}
                      >
                        <ArrowLeftRight className="w-2.5 h-2.5 stroke-[2.6] shrink-0" />
                        {hasTransition && meta && (
                          <>
                            <span className="max-w-[52px] truncate leading-none">
                              {isAr ? meta.labelAr.split(' ')[0] : meta.labelEn}
                            </span>
                            <span className="font-mono opacity-80 leading-none">
                              {clip.transitionDuration.toFixed(1)}s
                            </span>
                          </>
                        )}
                      </button>
                    );
                  })}

                  {/* Markers */}
                  {project.markers.map((m) => (
                    <span
                      key={m.id}
                      className="absolute top-0 bottom-0 w-[2px] bg-[#EC4899] pointer-events-none z-20"
                      style={{ left: `${(m.time / safeDuration) * 100}%` }}
                      title={m.label}
                    />
                  ))}
                </div>

                {/* LANE 2: Real Text & Captions Track (Dark Blue/Purple Draggable & Gold Trim Bars) */}
                <div
                  className={`${
                    project.captions.length > 1 && onMergeCaptionsIntoThreeWords && onExtendCaptionsForSinging
                      ? 'h-[82px]'
                      : (project.captions.length > 1 && onMergeCaptionsIntoThreeWords) ||
                          (project.captions.length > 0 && onExtendCaptionsForSinging)
                        ? 'h-[60px]'
                        : 'h-10'
                  } border-b border-white/[0.06] bg-[#101322] relative`}
                >
                  {project.captions.length === 0 ? (
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={openTextSheet}
                      className="absolute inset-y-1.5 left-2 px-3 rounded-md border border-dashed border-[#818CF8]/35 bg-[#1B203B]/45 hover:bg-[#232A4F]/70 text-[10px] font-bold text-[#A5B4FC] flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>
                        {isAr ? 'اضغط لإضافة نص أو ترجمة تلقائية' : 'Click to add text or captions'}
                      </span>
                    </button>
                  ) : (
                    project.captions.map((cap) => {
                      const leftPct = (cap.start / safeDuration) * 100;
                      const widthPct = Math.max(
                        3.2,
                        ((cap.end - cap.start) / safeDuration) * 100
                      );
                      const isSelCap = cap.id === selectedCaptionId;
                      const isDraggingThis = draggingCapPreview?.id === cap.id;
                      return (
                        <div
                          key={cap.id}
                          onPointerDown={(e) => startCaptionBarDrag(e, cap, 'move')}
                          onPointerMove={moveCaptionBarDrag}
                          onPointerUp={(e) => endCaptionBarDrag(e, cap)}
                          onPointerCancel={(e) => endCaptionBarDrag(e, cap)}
                          title={`${cap.text} (${cap.start.toFixed(2)}s – ${cap.end.toFixed(2)}s)`}
                          style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                          className={`group absolute top-1 bottom-1 rounded-[5px] border px-3 flex items-center overflow-visible cursor-grab active:cursor-grabbing touch-none transition-colors ${
                            isSelCap
                              ? 'bg-[#3A2E75] border-[#E2C275] ring-1 ring-[#E2C275]/75 text-white z-20'
                              : 'bg-[#22284B]/95 border-[#6366F1]/60 hover:border-[#E2C275]/80 text-[#EEF2FF]'
                          }`}
                        >
                          {isDraggingThis && draggingCapPreview && (
                            <span
                              dir="ltr"
                              className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-[#090A0F] border border-[#E2C275] text-[9px] font-mono tabular-nums text-[#E2C275] whitespace-nowrap shadow-md z-30"
                            >
                              {draggingCapPreview.start.toFixed(2)}s–{draggingCapPreview.end.toFixed(2)}s
                            </span>
                          )}
                          <span
                            dir="auto"
                            className="text-[10px] font-bold truncate pointer-events-none leading-none flex-1 text-center"
                          >
                            {cap.text}
                          </span>
                          {/* Prominent Gold Left Trim Handle (adjusts start) */}
                          <span
                            onPointerDown={(e) => startCaptionBarDrag(e, cap, 'left')}
                            onPointerMove={moveCaptionBarDrag}
                            onPointerUp={(e) => endCaptionBarDrag(e, cap)}
                            onPointerCancel={(e) => endCaptionBarDrag(e, cap)}
                            aria-label={isAr ? 'تعديل وقت البداية' : 'Trim caption start'}
                            className={`absolute -inset-y-[1px] -left-[2px] w-3 rounded-l-[5px] cursor-ew-resize touch-none flex items-center justify-center transition-colors ${
                              isSelCap
                                ? 'bg-[#E2C275] shadow-[0_0_8px_rgba(226,194,117,0.55)]'
                                : 'bg-[#E2C275]/35 opacity-70 group-hover:opacity-100 group-hover:bg-[#E2C275]/90'
                            }`}
                          >
                            <span className="w-[1.5px] h-3 rounded-full bg-[#090A0F]/85 pointer-events-none" />
                          </span>
                          {/* Prominent Gold Right Trim Handle (adjusts end) */}
                          <span
                            onPointerDown={(e) => startCaptionBarDrag(e, cap, 'right')}
                            onPointerMove={moveCaptionBarDrag}
                            onPointerUp={(e) => endCaptionBarDrag(e, cap)}
                            onPointerCancel={(e) => endCaptionBarDrag(e, cap)}
                            aria-label={isAr ? 'تعديل وقت النهاية' : 'Trim caption end'}
                            className={`absolute -inset-y-[1px] -right-[2px] w-3 rounded-r-[5px] cursor-ew-resize touch-none flex items-center justify-center transition-colors ${
                              isSelCap
                                ? 'bg-[#E2C275] shadow-[0_0_8px_rgba(226,194,117,0.55)]'
                                : 'bg-[#E2C275]/35 opacity-70 group-hover:opacity-100 group-hover:bg-[#E2C275]/90'
                            }`}
                          >
                            <span className="w-[1.5px] h-3 rounded-full bg-[#090A0F]/85 pointer-events-none" />
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* LANE 3: Real SFX & Transition Sounds Track (Warm Gold #E2C275 Bars) */}
                <div className="h-10 border-b border-white/[0.06] bg-[#16130B] relative">
                  {(project.sfxEvents?.length || 0) === 0 ? (
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => openAudioSheet('sfx')}
                      className="absolute inset-y-1.5 left-2 px-3 rounded-md border border-dashed border-[#E2C275]/35 bg-[#241E10]/45 hover:bg-[#312814]/70 text-[10px] font-bold text-[#FDE68A]/85 flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>
                        {isAr ? 'اضغط لإضافة مؤثر أو صوت انتقال' : 'Click to add SFX or transition'}
                      </span>
                    </button>
                  ) : (
                    (project.sfxEvents || []).map((ev) => {
                      const leftPct = (ev.start / safeDuration) * 100;
                      const widthPct = Math.max(
                        5,
                        (Math.max(0.45, ev.duration) / safeDuration) * 100
                      );
                      const isSel =
                        selectedTimelineAudio?.kind === 'sfx' &&
                        selectedTimelineAudio.id === ev.id;
                      return (
                        <button
                          key={ev.id}
                          type="button"
                          title={`${ev.name} (${ev.duration.toFixed(1)}s)`}
                          onPointerDown={(e) => startTrackAudioDrag(e, 'sfx', ev.start, ev.id)}
                          onPointerMove={moveTrackAudioDrag}
                          onPointerUp={endTrackAudioDrag}
                          onPointerCancel={endTrackAudioDrag}
                          onClick={(e) => {
                            e.stopPropagation();
                            previewLibrarySfx(ev.sfxId, ev.volume);
                          }}
                          style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                          className={`absolute top-1.5 bottom-1.5 rounded-[5px] border px-1.5 flex items-center gap-1 overflow-hidden cursor-grab active:cursor-grabbing touch-none transition-colors ${
                            isSel
                              ? 'bg-[#E2C275] border-[#FDE68A] text-[#090A0F] font-black z-20'
                              : 'bg-[#E2C275]/25 border-[#E2C275]/80 text-[#FDE68A] hover:bg-[#E2C275]/38'
                          }`}
                        >
                          <Volume2 className="w-3 h-3 shrink-0" />
                          <span className="text-[9.5px] font-bold truncate leading-none">
                            {ev.name}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>

                {/* LANE 4A: Primary Audio / Music Track (separate non-overlapping row) */}
                {hasAudio1Clip && (
                  <div className="h-8 border-b border-white/[0.06] bg-[#0B1612] relative overflow-hidden">
                    {(() => {
                      const dur = Math.max(0.5, project.audio.duration || safeDuration);
                      const leftPct = (project.audio.start / safeDuration) * 100;
                      const widthPct = Math.max(6, (dur / safeDuration) * 100);
                      const isSel = selectedTimelineAudio?.kind === 'audio1';
                      const audioLabel = project.audio.name || (isAr ? 'موسيقى الخلفية' : 'Music');
                      return (
                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedTimelineAudio({ kind: 'audio1' });
                          }}
                          onPointerDown={
                            isSel
                              ? (e) => startTrackAudioDrag(e, 'audio1', project.audio.start)
                              : undefined
                          }
                          onPointerMove={isSel ? moveTrackAudioDrag : undefined}
                          onPointerUp={isSel ? endTrackAudioDrag : undefined}
                          onPointerCancel={isSel ? endTrackAudioDrag : undefined}
                          title={audioLabel}
                          style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                          className={`absolute top-1 bottom-1 rounded-[5px] border overflow-hidden flex items-center px-1.5 gap-1.5 transition-colors ${
                            isSel ? 'cursor-grab active:cursor-grabbing touch-none' : 'cursor-pointer touch-pan-x touch-pan-y'
                          } ${
                            project.audio.muted
                              ? 'bg-emerald-950/35 border-emerald-500/20 opacity-50'
                              : isSel
                                ? 'bg-emerald-900/95 border-[#E2C275] ring-1 ring-[#E2C275]/70 z-20'
                                : 'bg-emerald-950/90 border-emerald-400/55 hover:border-emerald-300'
                          }`}
                        >
                          <div className="absolute inset-0 flex items-center gap-[1.5px] px-0.5 opacity-35 pointer-events-none">
                            {(project.audio.peaks?.length
                              ? project.audio.peaks.slice(0, 64)
                              : waveformBars.slice(0, 48)
                            ).map((p, i) => (
                              <span
                                key={i}
                                className="flex-1 bg-emerald-300 rounded-full"
                                style={{ height: `${Math.max(16, Math.round(p * 85))}%` }}
                              />
                            ))}
                          </div>
                          <Music2 className="w-3 h-3 text-emerald-300 shrink-0 relative z-10" />
                          <span
                            dir="auto"
                            className="min-w-0 flex-1 overflow-hidden whitespace-nowrap text-ellipsis text-[9.5px] font-bold text-emerald-50 relative z-10 bg-black/25 px-1 py-0.5 rounded"
                          >
                            {audioLabel}
                          </span>
                        </div>
                      );
                    })()}
                  </div>
                )}

                {/* LANE 4B: Secondary Audio / Voiceover Track (dedicated row, zero overlap with Audio 1!) */}
                {hasAudio2Clip && project.audio2 && (
                  <div className="h-8 border-b border-white/[0.06] bg-[#0A1517] relative overflow-hidden">
                    {(() => {
                      const a2 = project.audio2;
                      const dur = Math.max(0.5, a2.duration || safeDuration);
                      const leftPct = (a2.start / safeDuration) * 100;
                      const widthPct = Math.max(6, (dur / safeDuration) * 100);
                      const isSel = selectedTimelineAudio?.kind === 'audio2';
                      const audio2Label = a2.name || (isAr ? 'تعليق صوتي' : 'Voiceover');
                      return (
                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedTimelineAudio({ kind: 'audio2' });
                          }}
                          onPointerDown={
                            isSel
                              ? (e) => startTrackAudioDrag(e, 'audio2', a2.start)
                              : undefined
                          }
                          onPointerMove={isSel ? moveTrackAudioDrag : undefined}
                          onPointerUp={isSel ? endTrackAudioDrag : undefined}
                          onPointerCancel={isSel ? endTrackAudioDrag : undefined}
                          title={audio2Label}
                          style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                          className={`absolute top-1 bottom-1 rounded-[5px] border overflow-hidden flex items-center px-1.5 gap-1.5 transition-colors ${
                            isSel ? 'cursor-grab active:cursor-grabbing touch-none' : 'cursor-pointer touch-pan-x touch-pan-y'
                          } ${
                            a2.muted
                              ? 'bg-teal-950/35 border-teal-500/20 opacity-50'
                              : isSel
                                ? 'bg-teal-900/95 border-[#E2C275] ring-1 ring-[#E2C275]/70 z-20'
                                : 'bg-teal-950/90 border-teal-400/55 hover:border-teal-300'
                          }`}
                        >
                          <div className="absolute inset-0 flex items-center gap-[1.5px] px-0.5 opacity-35 pointer-events-none">
                            {(a2.peaks?.length
                              ? a2.peaks.slice(0, 64)
                              : waveformBars.slice(0, 48)
                            ).map((p, i) => (
                              <span
                                key={i}
                                className="flex-1 bg-teal-300 rounded-full"
                                style={{ height: `${Math.max(16, Math.round(p * 85))}%` }}
                              />
                            ))}
                          </div>
                          <Volume2 className="w-3 h-3 text-teal-200 shrink-0 relative z-10" />
                          <span
                            dir="auto"
                            className="min-w-0 flex-1 overflow-hidden whitespace-nowrap text-ellipsis text-[9.5px] font-bold text-teal-50 relative z-10 bg-black/25 px-1 py-0.5 rounded"
                          >
                            {audio2Label}
                          </span>
                        </div>
                      );
                    })()}
                  </div>
                )}

                {/* Unified Vertical White/Gold Playhead Line spanning Ruler → Bottom of Last Track */}
                <div
                  className="absolute top-0 bottom-0 w-[2px] bg-gradient-to-b from-white via-[#E2C275] to-[#E2C275] pointer-events-none z-40"
                  style={{
                    left: `${playheadPercent}%`,
                    boxShadow: '0 0 12px rgba(226, 194, 117, 0.85)',
                  }}
                >
                  <span className="sticky top-0 block -ml-[4px] w-[10px] h-[10px] rounded-full bg-white border-2 border-[#E2C275] shadow" />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Inline Selected Audio / SFX Control Bar (Change Sound, Volume, Split, Delete) */}
        {selectedTimelineAudio && (
          <div className="px-3 py-1.5 bg-[#13151D] border-t border-[#E2C275]/45 flex items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  selectedTimelineAudio.kind === 'sfx' ? 'bg-[#E2C275]' : 'bg-emerald-400'
                }`}
              />
              <span className="font-bold text-white truncate">
                {selectedTimelineAudio.kind === 'audio1'
                  ? project.audio.name || (isAr ? 'موسيقى الخلفية' : 'Music')
                  : selectedTimelineAudio.kind === 'audio2'
                    ? project.audio2?.name || (isAr ? 'تعليق صوتي' : 'Voiceover')
                    : selectedSfxEvent?.name || (isAr ? 'مؤثر صوتي' : 'SFX')}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {selectedSfxEvent && (
                <button
                  type="button"
                  onClick={() => openAudioSheet('sfx')}
                  className="h-6 px-2 rounded-md bg-[#E2C275] hover:bg-[#ECD08B] text-[#090A0F] text-[10px] font-extrabold whitespace-nowrap"
                >
                  {isAr ? 'تغيير الصوت' : 'Change'}
                </button>
              )}
              <input
                type="range"
                min={0}
                max={1.5}
                step={0.05}
                value={
                  selectedTimelineAudio.kind === 'audio1'
                    ? project.audio.volume
                    : selectedTimelineAudio.kind === 'audio2'
                      ? project.audio2?.volume ?? 1
                      : selectedSfxEvent?.volume ?? 1
                }
                onChange={(e) => {
                  const vol = Number(e.target.value);
                  if (selectedTimelineAudio.kind === 'audio1') {
                    onUpdateAudio((a) => ({ ...a, volume: vol }));
                  } else if (selectedTimelineAudio.kind === 'audio2') {
                    onUpdateAudio2((a) => ({ ...a, volume: vol }));
                  } else if (selectedSfxEvent) {
                    onUpdateSfxEvent?.(selectedSfxEvent.id, { volume: vol });
                  }
                }}
                className="w-16 sm:w-20 accent-[#E2C275]"
                aria-label={isAr ? 'مستوى الصوت' : 'Volume'}
              />
              <button
                type="button"
                onClick={handleSplitSelectedAudio}
                title={isAr ? 'قصّ عند موضع المؤشر' : 'Trim at playhead'}
                className="w-6 h-6 rounded-md bg-white/[0.06] hover:bg-[#E2C275]/20 text-[#D6DCE8] hover:text-[#E2C275] flex items-center justify-center"
              >
                <Scissors className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (selectedTimelineAudio.kind === 'audio1') {
                    onClearAudioSlot(1);
                  } else if (selectedTimelineAudio.kind === 'audio2') {
                    onClearAudioSlot(2);
                  } else if (selectedSfxEvent) {
                    onDeleteSfxEvent?.(selectedSfxEvent.id);
                  }
                  setSelectedTimelineAudio(null);
                }}
                title={isAr ? 'حذف' : 'Delete'}
                className="w-6 h-6 rounded-md bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 flex items-center justify-center"
              >
                <Trash2 className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => setSelectedTimelineAudio(null)}
                aria-label={isAr ? 'إغلاق' : 'Close'}
                className="text-[#98A0B3] hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Compact Aspect Ratio / Background Quick Popovers */}
      {quickPopover === 'aspect' && (
        <div className="shrink-0 bg-[#13151D] border-t border-white/10 px-3 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            {ASPECT_RATIOS.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  onAspectChange(r.id);
                  setQuickPopover('none');
                }}
                className={`h-9 px-3.5 rounded-xl border text-xs font-bold whitespace-nowrap transition-colors ${
                  project.aspectRatio === r.id
                    ? 'bg-[#E2C275] border-[#E2C275] text-[#090A0F]'
                    : 'bg-[#090A0F] border-white/10 text-[#D6DCE8] hover:border-[#E2C275]/50'
                }`}
              >
                {isAr ? r.labelAr : r.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setQuickPopover('none')}
            className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-[#98A0B3] shrink-0"
            aria-label={isAr ? 'إغلاق' : 'Close'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {quickPopover === 'bg' && (
        <div className="shrink-0 bg-[#13151D] border-t border-white/10 px-3 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar">
            <span className="text-[11px] font-bold text-[#98A0B3] shrink-0">
              {isAr ? 'لون الخلفية:' : 'Backdrop:'}
            </span>
            {[
              { color: '#090A0F', label: isAr ? 'فحمي' : 'Charcoal' },
              { color: '#000000', label: isAr ? 'أسود' : 'Black' },
              { color: '#141729', label: isAr ? 'ليلي' : 'Indigo' },
              { color: '#1D1221', label: isAr ? 'بنفسجي' : 'Plum' },
              { color: '#1F1711', label: isAr ? 'دافئ' : 'Warm' },
              { color: '#0F1C20', label: isAr ? 'تركواز' : 'Teal' },
            ].map((swatch) => (
              <button
                key={swatch.color}
                type="button"
                onClick={() => {
                  setStageBg(swatch.color);
                  setQuickPopover('none');
                }}
                className={`h-8 px-2.5 rounded-full border flex items-center gap-1.5 text-[11px] font-semibold shrink-0 transition-colors ${
                  stageBg === swatch.color
                    ? 'border-[#E2C275] text-[#E2C275] bg-white/5'
                    : 'border-white/10 text-[#C5CBD9]'
                }`}
              >
                <span
                  className="w-4 h-4 rounded-full border border-white/25"
                  style={{ backgroundColor: swatch.color }}
                />
                <span>{swatch.label}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setQuickPopover('none')}
            className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-[#98A0B3] shrink-0"
            aria-label={isAr ? 'إغلاق' : 'Close'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Quick 8-Filter Cinematic Color Picker Bar */}
      {quickPopover === 'filters' && (() => {
        const activeFilterId: ColorFilterId =
          selectedClip?.colorFilter && selectedClip.colorFilter !== 'natural'
            ? selectedClip.colorFilter
            : mapLutToColorFilter(selectedClip?.grade.lutId);
        return (
          <div className="shrink-0 bg-[#10121B] border-t border-[#E2C275]/45 px-3 py-2.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-1.5 text-[#E2C275] font-extrabold">
                <Palette className="w-3.5 h-3.5 shrink-0" />
                <span>{isAr ? 'ألوان / فلاتر سينمائية (8)' : 'Cinematic Color Filters (8)'}</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setFilterApplyAll((v) => !v)}
                  className={`h-6 px-2 rounded-md border text-[10px] font-bold transition-colors ${
                    filterApplyAll
                      ? 'bg-[#E2C275]/15 border-[#E2C275]/55 text-[#E2C275]'
                      : 'bg-[#090A0F] border-white/15 text-[#C5CBD9]'
                  }`}
                >
                  {filterApplyAll
                    ? isAr
                      ? 'الكل'
                      : 'All Clips'
                    : isAr
                      ? 'اللقطة فقط'
                      : 'Current'}
                </button>
                {onCompareSplitChange && (
                  <button
                    type="button"
                    onClick={() =>
                      onCompareSplitChange(compareSplit === null ? 0.5 : null)
                    }
                    className={`h-6 px-2 rounded-md border text-[10px] font-extrabold transition-colors ${
                      compareSplit !== null
                        ? 'bg-[#E2C275] border-[#E2C275] text-[#090A0F]'
                        : 'bg-[#090A0F] border-[#E2C275]/45 text-[#E2C275] hover:bg-[#E2C275]/15'
                    }`}
                  >
                    {isAr ? 'قبل / بعد' : 'Before/After'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setQuickPopover('none');
                    openInspectorSheet('color');
                  }}
                  className="h-6 px-2 rounded-md bg-white/[0.06] hover:bg-white/15 border border-white/10 text-[#D6DCE8] text-[10px] font-bold flex items-center gap-1"
                  title={isAr ? 'ضبط الألوان يدوياً' : 'Fine-tune sliders'}
                >
                  <SlidersHorizontal className="w-3 h-3" />
                  <span>{isAr ? 'ضبط' : 'Tune'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setQuickPopover('none')}
                  className="w-6 h-6 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-[#98A0B3] hover:text-white"
                  aria-label={isAr ? 'إغلاق' : 'Close'}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex items-stretch gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {COLOR_FILTER_PRESETS.map((preset) => {
                const isActive = activeFilterId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      if (onApplyColorFilter) {
                        onApplyColorFilter(preset.id, filterApplyAll);
                      } else if (selectedClip) {
                        onUpdateClip(selectedClip.id, (c) => ({
                          ...c,
                          colorFilter: preset.id,
                          grade: {
                            ...c.grade,
                            ...preset.values,
                            lutId: preset.lutId,
                          },
                        }));
                      }
                    }}
                    className={`shrink-0 w-[76px] rounded-xl p-1 border transition-all flex flex-col items-center gap-1 ${
                      isActive
                        ? 'bg-[#E2C275]/15 border-[#E2C275] ring-1 ring-[#E2C275]/60'
                        : 'bg-[#090A0F] border-white/10 hover:border-[#E2C275]/45'
                    }`}
                  >
                    <span
                      className="w-full h-9 rounded-lg border border-white/15 relative overflow-hidden"
                      style={{ background: preset.swatch }}
                    >
                      {isActive && (
                        <span className="absolute inset-0 flex items-center justify-center bg-black/25 text-white text-[11px] font-black">
                          ✓
                        </span>
                      )}
                    </span>
                    <span
                      className={`text-[9.5px] font-bold leading-tight text-center truncate w-full ${
                        isActive ? 'text-[#E2C275]' : 'text-[#D6DCE8]'
                      }`}
                    >
                      {isAr ? preset.labelAr : preset.labelEn}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* Full 40-Tool Scrollable Editor Bottom Toolbar */}
      <EditorBottomToolbar
        locale={locale}
        isRecordingVoice={isRecordingVoice}
        onAction={(action) => {
          if (action === 'photo-to-video') {
            onOpenPhotoToVideo?.();
            return;
          }
          if (action === 'add-audio') {
            openAudioSheet('sfx');
            return;
          }
          if (action === 'voiceover') {
            openAudioSheet('voiceover');
            return;
          }
          if (action === 'trim-split') {
            onSplit();
            return;
          }
          if (action === 'aspect-ratio') {
            setQuickPopover((p) => (p === 'aspect' ? 'none' : 'aspect'));
            return;
          }
          if (action === 'background') {
            setQuickPopover((p) => (p === 'bg' ? 'none' : 'bg'));
            return;
          }
          if (action === 'media') {
            onOpenMedia();
            return;
          }
          if (action === 'reels') {
            onAspectChange('9:16');
            onSafeZoneChange('reels');
            return;
          }
          if (action === 'remove-silence' || action === 'cut-repeat') {
            onSmartCutSilence();
            return;
          }
          if (action === 'isolate-audio') {
            openInspectorSheet('audio');
            return;
          }
          if (action === 'color-looks' || action === 'filters') {
            setQuickPopover((p) => (p === 'filters' ? 'none' : 'filters'));
            return;
          }
          if (action === 'adjust-color') {
            setQuickPopover('none');
            openInspectorSheet('color');
            return;
          }
          if (action === 'transitions') {
            openTransitionsSheet();
            return;
          }
          if (action === 'camera-motion' || action === 'motion') {
            setSheetOpen(false);
            setCaptionsSheetOpen(false);
            setTextSheetOpen(false);
            setMotionSheetOpen(false);
            setTransitionsSheetOpen(false);
            setAudioSheetOpen(false);
            setProTimelineOpen(false);
            setMotionZoomSheetOpen(true);
            return;
          }
          if (action === 'speed-ramp') {
            openInspectorSheet('motion');
            return;
          }
          if (action === 'add-text') {
            openTextSheet();
            return;
          }
          if (action === 'templates') {
            openMotionSheet();
            return;
          }
          if (action === 'caption-styles' || action === 'edit-captions') {
            openCaptionsSheet();
            return;
          }
          if (action === 'ai-auto') {
            onOpenAiModal();
            return;
          }
          if (onToolbarAction) {
            onToolbarAction(action);
            return;
          }
          // Sensible direct fallbacks
          if (action === 'auto-captions') {
            onOpenCaptions();
          } else {
            openInspectorSheet('color');
          }
        }}
      />

      {/* Slide-Up Bottom Sheet for Inspector Tools (Color / Audio / Motion / Composite / Scopes) */}
      {sheetOpen && (
        <div
          className="fixed inset-x-0 bottom-0 z-40 h-[56dvh] bg-[#13151D] border-t border-white/12 rounded-t-3xl shadow-2xl flex flex-col overflow-hidden"
          role="dialog"
          aria-modal="false"
        >
          <div className="shrink-0 h-11 px-4 border-b border-white/8 flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#E2C275]">
              {isAr ? 'أدوات التعديل المتقدمة' : 'Pro Editing Controls'}
            </span>
            <button
              type="button"
              onClick={() => setSheetOpen(false)}
              className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-[#98A0B3] hover:text-white"
              aria-label={isAr ? 'إغلاق' : 'Close'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 min-h-0 flex overflow-hidden">
            <InspectorPanel
              activeTab={inspectorTab}
              onTabChange={onInspectorTabChange}
              clip={selectedClip}
              captions={project.captions}
              assets={assets}
              audio={project.audio}
              audio2={project.audio2 ?? null}
              sourceCanvasRef={canvasRef}
              renderTick={renderTick}
              locale={locale}
              onUpdateClip={onUpdateClip}
              onApplyTransitionToAll={onApplyTransitionToAll}
              onUpdateAudio={onUpdateAudio}
              onUpdateAudio2={onUpdateAudio2}
              onAddAudioTrack2={onAddAudioTrack2}
              onAddAssetToTimeline={onAddAssetToTimeline}
              onAddCaption={onAddCaption}
              onUpdateCaption={onUpdateCaption}
              onAutoColor={onAutoColor}
              onOpenAiStudio={() => {
                setSheetOpen(false);
                onOpenAiStudio();
              }}
              onDetectBeats={onDetectBeats}
              onDetectSilence={onDetectSilence}
            />
          </div>
        </div>
      )}

      {/* Full Multi-Track Pro Timeline Drawer */}
      {proTimelineOpen && (
        <div
          className="fixed inset-x-0 bottom-0 z-40 h-[52dvh] bg-[#0F1118] border-t border-white/15 rounded-t-3xl shadow-2xl flex flex-col overflow-hidden"
          role="dialog"
          aria-modal="false"
        >
          <div className="shrink-0 h-10 px-4 border-b border-white/8 flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#E2C275]">
              {isAr ? 'المخطط الزمني المتعدد المسارات' : 'Multi-Track Timeline'}
            </span>
            <button
              type="button"
              onClick={() => setProTimelineOpen(false)}
              className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-[#98A0B3] hover:text-white"
              aria-label={isAr ? 'إغلاق' : 'Close'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <Timeline
              clips={project.clips}
              captions={project.captions}
              audio={project.audio}
              audio2={project.audio2 ?? null}
              primaryAudioVisible={project.primaryAudioVisible !== false}
              secondaryVideoEnabled={Boolean(project.secondaryVideoEnabled)}
              secondaryVideoVisible={project.secondaryVideoVisible !== false}
              markers={project.markers}
              currentTime={currentTime}
              duration={duration}
              fps={project.fps}
              isPlaying={isPlaying}
              selectedClipId={selectedClip?.id ?? null}
              selectedCaptionId={selectedCaptionId}
              snapEnabled={snapEnabled}
              zoom={zoom}
              locale={locale}
              onSeek={onSeek}
              onSelectClip={(id) => {
                onSelectClip(id);
                onSelectCaption(null);
              }}
              onSelectCaption={(id) => {
                pauseMediaForTextEdit();
                onSelectCaption(id);
              }}
              onOpenCaptionQuickEdit={(id) => {
                openQuickEditCaption(id);
              }}
              onShiftAllCaptions={onShiftAllCaptions}
              onMergeCaptionsIntoThreeWords={onMergeCaptionsIntoThreeWords}
              onExtendCaptionsForSinging={onExtendCaptionsForSinging}
              onUpdateCaption={onUpdateCaption}
              onSplit={onSplit}
              onDuplicate={onDuplicate}
              onDeleteClip={onDeleteClip}
              onGrabFrame={onGrabFrame}
              onAddCaption={onAddCaption}
              onOpenAiVoice={onOpenAiStudio}
              onToggleSnap={onToggleSnap}
              onZoomChange={onZoomChange}
              onAddMarker={onAddMarker}
              onRemoveMarker={onRemoveMarker}
              onDetectBeats={onDetectBeats}
              onDetectSilence={onDetectSilence}
              onSmartCutSilence={onSmartCutSilence}
              onAddSecondaryVideoTrack={onAddSecondaryVideoTrack}
              onCloseSecondaryVideoTrack={onCloseSecondaryVideoTrack}
              onToggleSecondaryVideoVisible={onToggleSecondaryVideoVisible}
              onImportMediaToTrack2={onImportMediaToTrack2}
              onAddAudioTrack2={onAddAudioTrack2}
              onReopenAudioTrack1={onReopenAudioTrack1}
              onCloseAudioTrack={onCloseAudioTrack}
              onToggleAudioMuteSlot={onToggleAudioMuteSlot}
              soloAudioSlot={soloAudioSlot}
              onToggleSoloAudioSlot={onToggleSoloAudioSlot}
              isRecordingVoice={isRecordingVoice}
              recordingSeconds={recordingSeconds}
              onToggleRecordVoice={onToggleRecordVoice}
              onImportAudioFileToSlot={onImportAudioFileToSlot}
              onClearAudioSlot={onClearAudioSlot}
              onResizeClip={onResizeClip}
              onDragClipStart={onDragClipStart}
              onOpenTransitionAtClip={(clipId) => openTransitionsSheet(clipId)}
              sfxEvents={project.sfxEvents || []}
              onUpdateSfxEvent={onUpdateSfxEvent}
              onDeleteSfxEvent={onDeleteSfxEvent}
              onToggleMuteVideoTrack={onToggleMuteVideoTrack}
              onUpdateAudio={onUpdateAudio}
              onUpdateAudio2={onUpdateAudio2}
            />
          </div>
        </div>
      )}

      {/* Slide-Up Captions & Templates Bottom Sheet */}
      <CaptionsBottomSheet
        open={captionsSheetOpen}
        captions={project.captions}
        currentTime={currentTime}
        selectedCaptionId={selectedCaptionId}
        captionSfx={project.captionSfx}
        locale={locale}
        onClose={() => setCaptionsSheetOpen(false)}
        onOpenFullStudio={onOpenCaptions}
        onSeek={onSeek}
        onSelectCaption={(id) => {
          pauseMediaForTextEdit();
          onSelectCaption(id);
        }}
        onAddCaption={onAddCaption}
        onUpdateCaption={onUpdateCaption}
        onUpdateAllCaptions={(patch) => {
          if (onUpdateAllCaptions) {
            onUpdateAllCaptions(patch);
          } else {
            project.captions.forEach((c) => onUpdateCaption(c.id, patch));
          }
        }}
        onApplyTemplateAll={(style, highlightColor, color) => {
          if (onApplyCaptionTemplateAll) {
            onApplyCaptionTemplateAll(style, highlightColor, color);
          } else {
            project.captions.forEach((c) =>
              onUpdateCaption(c.id, {
                style,
                ...(highlightColor ? { highlightColor } : {}),
                ...(color ? { color } : {}),
              })
            );
          }
        }}
        onUpdateCaptionSfx={(patch, applyAllLines) =>
          onUpdateCaptionSfx?.(patch, applyAllLines)
        }
        onOpenQuickEdit={(id) => openQuickEditCaption(id)}
        onProofreadCaptions={onProofreadCaptions}
        onMergeCaptionsIntoThreeWords={onMergeCaptionsIntoThreeWords}
        onExtendCaptionsForSinging={onExtendCaptionsForSinging}
        onDeleteCaption={(id) => onDeleteCaption?.(id)}
        wordPopAutoZoom={Boolean(project.wordPopAutoZoom)}
        onToggleWordPopAutoZoom={onToggleWordPopAutoZoom}
        onOpenEditorialNews={() => {
          setCaptionsSheetOpen(false);
          setEditorialSheetOpen(true);
        }}
      />

      {/* Per-Caption Quick Edit Card (Text + 12 Templates + 8 SFX / Mute + Single vs All) */}
      <CaptionQuickEditSheet
        caption={
          quickEditCaptionId
            ? project.captions.find((c) => c.id === quickEditCaptionId) || null
            : null
        }
        lineNumber={(() => {
          if (!quickEditCaptionId) return undefined;
          const ordered = [...project.captions].sort((a, b) => a.start - b.start);
          const idx = ordered.findIndex((c) => c.id === quickEditCaptionId);
          return idx >= 0 ? idx + 1 : undefined;
        })()}
        currentTime={currentTime}
        totalDuration={safeDuration}
        globalSfx={project.captionSfx}
        locale={locale}
        onClose={() => setQuickEditCaptionId(null)}
        onSeek={onSeek}
        onApplySingle={onUpdateCaption}
        onApplyAll={(style, highlightColor, color, sfxType: CaptionSfxType | 'inherit', extra) => {
          if (onApplyCaptionTemplateAll) {
            onApplyCaptionTemplateAll(style, highlightColor, color, extra);
          } else {
            project.captions.forEach((c) =>
              onUpdateCaption(c.id, {
                style,
                templateId: undefined,
                ...(highlightColor ? { highlightColor } : {}),
                ...(color ? { color } : {}),
                ...(extra || {}),
              })
            );
          }
          if (sfxType === 'none') {
            onUpdateCaptionSfx?.({ enabled: false, type: 'none' }, true);
          } else if (sfxType !== 'inherit') {
            onUpdateCaptionSfx?.({ enabled: true, type: sfxType }, true);
          }
        }}
        onDelete={(id) => onDeleteCaption?.(id)}
      />
      {/* Slide-Up Audio & Comprehensive SFX Library Bottom Sheet */}
      <AudioBottomSheet
        open={audioSheetOpen}
        initialTab={audioSheetTab}
        locale={locale}
        currentTime={currentTime}
        audio={project.audio}
        audio2={project.audio2 ?? null}
        sfxEvents={project.sfxEvents || []}
        isRecordingVoice={isRecordingVoice}
        recordingSeconds={recordingSeconds}
        onClose={() => setAudioSheetOpen(false)}
        onPickAudioFile={() => audioInputRef.current?.click()}
        onPickVideoForAudio={() => videoForAudioInputRef.current?.click()}
        onToggleRecordVoice={onToggleRecordVoice}
        onOpenAudioMixer={() => openInspectorSheet('audio')}
        onTogglePrimaryAudioMute={() => onToggleAudioMuteSlot(1)}
        onUseAmbientPreset={(label, bpm, presetDur) =>
          onUseMusicPreset?.(label, bpm, presetDur)
        }
        onAddSfxEvent={(sfxId, name, dur) => onAddSfxEvent?.(sfxId, name, dur)}
        onApplyTransitionSfxToAll={onApplyTransitionSfxToAll}
        cutCount={getTimelineCutPoints(project.clips).length}
        existingTransitionSfxCount={(() => {
          const cuts = getTimelineCutPoints(project.clips);
          return (project.sfxEvents || []).filter((ev) => isSfxAtCutPoint(ev, cuts)).length;
        })()}
        editingSfxEvent={selectedSfxEvent}
        onSelectEditingSfx={(ev) =>
          setSelectedTimelineAudio(ev ? { kind: 'sfx', id: ev.id } : null)
        }
        onReplaceSfxEvent={(id, sfxId, name, sfxDur) => {
          const target = (project.sfxEvents || []).find((e) => e.id === id);
          const nextStart =
            target?.cutTime !== undefined
              ? Math.max(0, Number((target.cutTime - sfxDur / 2).toFixed(2)))
              : target?.start ?? 0;
          onUpdateSfxEvent?.(id, {
            sfxId,
            name,
            duration: sfxDur,
            start: nextStart,
          });
        }}
        onDeleteSfxEvent={(id) => onDeleteSfxEvent?.(id)}
        onVoiceoverGenerated={onVoiceoverGenerated}
        onSeek={onSeek}
      />

      {/* Slide-Up Text & Motion Styles Bottom Sheet (EditFast Screenshot Match) */}
      <TextPanelSheet
        open={textSheetOpen}
        locale={locale}
        selectedCaption={
          selectedCaptionId
            ? project.captions.find((c) => c.id === selectedCaptionId) || null
            : null
        }
        onClose={() => setTextSheetOpen(false)}
        onAddCustomCaption={(payload) => {
          if (onAddCustomCaption) {
            onAddCustomCaption(payload);
          } else {
            onAddCaption();
          }
        }}
        onUpdateCaption={onUpdateCaption}
        onApplyStyleAll={(style, highlightColor, color, positionY, extra) => {
          if (onApplyCaptionTemplateAll) {
            onApplyCaptionTemplateAll(style, highlightColor, color, extra);
          }
          if (positionY !== undefined) {
            if (onUpdateAllCaptions) {
              onUpdateAllCaptions({ positionY });
            } else {
              project.captions.forEach((c) => onUpdateCaption(c.id, { positionY }));
            }
          }
        }}
        onOpenAutoCaptions={onOpenCaptions}
        onOpenFullStyles={openCaptionsSheet}
        onOpenMotionTemplates={openMotionSheet}
        wordPopAutoZoom={Boolean(project.wordPopAutoZoom)}
        onToggleWordPopAutoZoom={onToggleWordPopAutoZoom}
        onOpenEditorialNews={() => {
          setTextSheetOpen(false);
          setEditorialSheetOpen(true);
        }}
      />

      {/* Slide-Up Editorial News Style Controls (Slow Zoom, Auto-Ducking, Floating PiP Cards, Speaker Badge) */}
      <EditorialNewsSheet
        open={editorialSheetOpen}
        locale={locale}
        currentTime={currentTime}
        duration={duration}
        editorialSlowZoom={Boolean(project.editorialSlowZoom)}
        editorialDucking={Boolean(project.editorialDucking)}
        floatingCards={project.floatingCards || []}
        speakerBadge={project.speakerBadge}
        onClose={() => setEditorialSheetOpen(false)}
        onApplyFullSuite={() => onApplyEditorialNewsSuite?.(project.speakerBadge?.name)}
        onToggleSlowZoom={(enabled) => onToggleEditorialSlowZoom?.(enabled)}
        onToggleDucking={(enabled) => onToggleEditorialDucking?.(enabled)}
        onAddFloatingCard={(file) => onAddFloatingCard?.(file)}
        onUpdateFloatingCard={(id, patch) => onUpdateFloatingCard?.(id, patch)}
        onDeleteFloatingCard={(id) => onDeleteFloatingCard?.(id)}
        onUpdateSpeakerBadge={(patch) => onUpdateSpeakerBadge?.(patch)}
        onSeek={onSeek}
      />

      {/* Slide-Up Ready-Made Motion Graphics Templates Bottom Sheet */}
      <MotionTemplatesSheet
        open={motionSheetOpen}
        locale={locale}
        currentTime={currentTime}
        motionGraphics={project.motionGraphics || []}
        onClose={() => setMotionSheetOpen(false)}
        onAddMotionGraphic={(payload) => onAddMotionGraphic?.(payload)}
        onDeleteMotionGraphic={(id) => onDeleteMotionGraphic?.(id)}
        onSeek={onSeek}
        onSelectAiPreset={onSelectAiPreset}
      />

      {/* Slide-Up Visual Transitions Library Bottom Sheet */}
      {(() => {
        const activeCutClip =
          (selectedCutId ? track1Clips.find((c) => c.id === selectedCutId) : null) ||
          (selectedClip && track1Clips.findIndex((c) => c.id === selectedClip.id) > 0
            ? selectedClip
            : track1Clips[1] || selectedClip);
        const activeCutIdx = activeCutClip
          ? track1Clips.findIndex((c) => c.id === activeCutClip.id)
          : -1;
        return (
          <TransitionsSheet
            open={transitionsSheetOpen}
            locale={locale}
            clip={activeCutClip || null}
            clipNumber={activeCutIdx >= 0 ? activeCutIdx + 1 : undefined}
            clipsCount={track1Clips.length}
            onClose={() => setTransitionsSheetOpen(false)}
            onUpdateClip={onUpdateClip}
            onApplyTransitionToAll={onApplyTransitionToAll}
            onAttachAutoSfxAtCut={onAttachAutoSfxAtCut}
          />
        );
      })()}

      {/* Slide-Up Camera Zoom & Motion (Ken Burns) Bottom Sheet */}
      {(() => {
        const activeClip = selectedClip || track1Clips[0] || null;
        const activeIdx = activeClip
          ? track1Clips.findIndex((c) => c.id === activeClip.id)
          : -1;
        return (
          <MotionZoomSheet
            open={motionZoomSheetOpen}
            locale={locale}
            clip={activeClip}
            clipNumber={activeIdx >= 0 ? activeIdx + 1 : undefined}
            clipsCount={track1Clips.length}
            onClose={() => setMotionZoomSheetOpen(false)}
            onUpdateClip={onUpdateClip}
            onApplyMotionAll={(effect, intensity) => {
              if (onApplyMotionToAll) {
                onApplyMotionToAll(effect, intensity);
              } else {
                const variety: MotionEffectId[] = ['zoom-in', 'pan-right', 'punch-zoom', 'zoom-out', 'pan-left', 'handheld'];
                track1Clips.forEach((c, idx) => {
                  const chosen = effect === 'auto-variety' ? variety[idx % variety.length] : effect;
                  onUpdateClip(c.id, (prev) => ({
                    ...prev,
                    motion: { ...prev.motion, motionEffect: chosen, motionIntensity: intensity },
                  }));
                });
              }
            }}
            onSeekToClipStart={(target) => onSeek(target.start)}
          />
        );
      })()}

      {/* Dark & Gold Confirmation Modal when tapping Transitions on a single uncut clip */}
      {singleClipPromptOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setSingleClipPromptOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            dir={isAr ? 'rtl' : 'ltr'}
            className="w-full max-w-sm rounded-3xl bg-[#13151D] border border-[#E2C275]/45 shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-10 h-10 rounded-2xl bg-[#E2C275]/15 border border-[#E2C275]/50 text-[#E2C275] flex items-center justify-center shrink-0">
                  <ArrowLeftRight className="w-5 h-5" />
                </span>
                <h3 className="text-sm font-extrabold text-white">
                  {isAr ? 'إضافة انتقالات الفيديو' : 'Add Video Transitions'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSingleClipPromptOpen(false)}
                aria-label={isAr ? 'إغلاق' : 'Close'}
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-[#98A0B3] hover:text-white flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-[#D6DCE8] leading-relaxed">
              {isAr
                ? 'الفيديو حالياً لقطة واحدة. هل تريد تقسيمه تلقائياً إلى لقطات لإضافة الانتقالات؟'
                : 'Your video is currently a single clip. Would you like to split it automatically into clips to add transitions?'}
            </p>

            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  const newClipId = onAutoSplitForTransitions?.();
                  setSingleClipPromptOpen(false);
                  if (newClipId) {
                    setSelectedCutId(newClipId);
                    onSelectClip(newClipId);
                    setSheetOpen(false);
                    setCaptionsSheetOpen(false);
                    setTextSheetOpen(false);
                    setMotionSheetOpen(false);
                    setAudioSheetOpen(false);
                    setProTimelineOpen(false);
                    setTransitionsSheetOpen(true);
                  } else {
                    onSplit();
                  }
                }}
                className="w-full h-11 rounded-2xl bg-[#E2C275] hover:bg-[#ECD08B] text-[#090A0F] font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-lg shadow-[#E2C275]/20 transition-colors"
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  {isAr
                    ? 'تقسيم تلقائي وفتح الانتقالات'
                    : 'Auto-Split & Open Transitions'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setSingleClipPromptOpen(false)}
                className="w-full h-10 rounded-2xl bg-white/[0.05] hover:bg-white/[0.09] text-[#C5CBD9] font-bold text-xs transition-colors"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronRight,
  Flag,
  Layers,
  Maximize2,
  Music2,
  Pause,
  Play,
  Plus,
  Redo2,
  Scissors,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { ASPECT_RATIOS } from '../data/presets';
import {
  AspectRatio,
  AudioTrackState,
  CaptionItem,
  CaptionSfxSettings,
  CaptionSfxType,
  CaptionStyleId,
  InspectorTab,
  Locale,
  MediaAsset,
  MotionTemplateId,
  ProjectState,
  SafeZoneMode,
  TransitionType,
  VideoClip,
} from '../types/editor';
import { AudioBottomSheet } from './AudioBottomSheet';
import { CaptionQuickEditSheet } from './CaptionQuickEditSheet';
import { CaptionsBottomSheet } from './CaptionsBottomSheet';
import { EditorBottomToolbar, EditorToolbarAction } from './EditorBottomToolbar';
import { InspectorPanel } from './InspectorPanel';
import { MotionTemplatesSheet } from './MotionTemplatesSheet';
import { TextPanelSheet } from './TextPanelSheet';
import { Timeline } from './Timeline';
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
  renderTick: number;
  snapEnabled: boolean;
  zoom: number;
  soloAudioSlot: 1 | 2 | null;
  isRecordingVoice: boolean;
  recordingSeconds: number;
  onBackHome: () => void;
  onExportClick: () => void;
  onOpenAiModal: () => void;
  onOpenCaptions: () => void;
  onOpenMedia: () => void;
  onOpenAiStudio: () => void;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  onAddMarker: () => void;
  onRemoveMarker: (id: string) => void;
  onSplit: () => void;
  onDuplicate: () => void;
  onDeleteClip: () => void;
  onGrabFrame: () => void;
  onSmartCutSilence: () => void;
  onDetectBeats: () => void;
  onDetectSilence: () => void;
  onAddCaption: () => void;
  onUpdateCaption: (id: string, patch: Partial<CaptionItem>) => void;
  onUpdateAllCaptions?: (patch: Partial<CaptionItem>) => void;
  onApplyCaptionTemplateAll?: (
    style: CaptionStyleId,
    highlightColor?: string,
    color?: string
  ) => void;
  onUpdateCaptionSfx?: (
    patch: Partial<CaptionSfxSettings>,
    applyAllLines?: boolean
  ) => void;
  onDeleteCaption?: (id: string) => void;
  onSelectClip: (id: string) => void;
  onSelectCaption: (id: string | null) => void;
  onUpdateClip: (id: string, updater: (clip: VideoClip) => VideoClip) => void;
  onApplyTransitionToAll: (type: TransitionType, transitionDuration: number) => void;
  onUpdateAudio: (updater: (audio: AudioTrackState) => AudioTrackState) => void;
  onUpdateAudio2: (updater: (audio: AudioTrackState) => AudioTrackState) => void;
  onAddAudioTrack2: () => void;
  onAddAssetToTimeline: (asset: MediaAsset) => void;
  onAutoColor: () => void;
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
  onDeleteSfxEvent?: (id: string) => void;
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
  renderTick,
  snapEnabled,
  zoom,
  soloAudioSlot,
  isRecordingVoice,
  recordingSeconds,
  onBackHome,
  onExportClick,
  onOpenAiModal,
  onOpenCaptions,
  onOpenMedia,
  onOpenAiStudio,
  onTogglePlay,
  onSeek,
  onUndo,
  onRedo,
  onAddMarker,
  onRemoveMarker,
  onSplit,
  onDuplicate,
  onDeleteClip,
  onGrabFrame,
  onSmartCutSilence,
  onDetectBeats,
  onDetectSilence,
  onAddCaption,
  onUpdateCaption,
  onUpdateAllCaptions,
  onApplyCaptionTemplateAll,
  onUpdateCaptionSfx,
  onDeleteCaption,
  onSelectClip,
  onSelectCaption,
  onUpdateClip,
  onApplyTransitionToAll,
  onUpdateAudio,
  onUpdateAudio2,
  onAddAudioTrack2,
  onAddAssetToTimeline,
  onAutoColor,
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
  onDeleteSfxEvent,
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
  const scrubbingRef = useRef(false);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [proTimelineOpen, setProTimelineOpen] = useState(false);
  const [captionsSheetOpen, setCaptionsSheetOpen] = useState(false);
  const [textSheetOpen, setTextSheetOpen] = useState(false);
  const [motionSheetOpen, setMotionSheetOpen] = useState(false);
  const [audioSheetOpen, setAudioSheetOpen] = useState(false);
  const [audioSheetTab, setAudioSheetTab] = useState<'music' | 'sfx' | 'voiceover' | 'studio'>('sfx');
  const [quickEditCaptionId, setQuickEditCaptionId] = useState<string | null>(null);
  const [quickPopover, setQuickPopover] = useState<'none' | 'aspect' | 'bg'>('none');
  const [stageBg, setStageBg] = useState<string>('#090A0F');
  const [filmstripMap, setFilmstripMap] = useState<Record<string, string[]>>({});
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  useEffect(() => {
    if (autoOpenSheetNonce > 0) {
      setCaptionsSheetOpen(false);
      setTextSheetOpen(false);
      setMotionSheetOpen(false);
      setAudioSheetOpen(false);
      setProTimelineOpen(false);
      setSheetOpen(true);
    }
  }, [autoOpenSheetNonce]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      // Keep minimal hairline breathing room so the video fills virtually the entire stage height
      setStageSize({
        w: Math.max(80, Math.floor(rect.width - 4)),
        h: Math.max(80, Math.floor(rect.height - 2)),
      });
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
  }, [canvasRef, propWidth, propHeight, renderTick, project.aspectRatio, project.clips, currentTime]);

  const displayWidth = liveCanvasSize?.w || propWidth;
  const displayHeight = liveCanvasSize?.h || propHeight;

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

  // Extract real sequential filmstrip thumbnails for video clips on Track 1
  useEffect(() => {
    let active = true;
    const videoSrcs = Array.from(
      new Set(track1Clips.filter((c) => c.kind === 'video' && c.src).map((c) => c.src))
    );
    videoSrcs.forEach((src) => {
      const cached = getCachedFilmstrip(src);
      if (cached && cached.length > 0) {
        setFilmstripMap((prev) => (prev[src] ? prev : { ...prev, [src]: cached }));
        return;
      }
      extractVideoFilmstrip(src, 1.5).then((frames) => {
        if (!active || frames.length === 0) return;
        setFilmstripMap((prev) => ({ ...prev, [src]: frames }));
      });
    });
    return () => {
      active = false;
    };
  }, [track1Clips]);

  const safeDuration = Math.max(duration, 4);
  // Balanced timeline zoom: wider overview of the video with crisp 36px sequential frames
  const pxPerSec = safeDuration > 60 ? 22 : safeDuration > 25 ? 30 : 38;
  const TILE_WIDTH_PX = 36;
  const stripTotalWidth = Math.max(420, Math.ceil(safeDuration * pxPerSec));

  const rulerMarks = useMemo(() => {
    const step = safeDuration > 90 ? 10 : safeDuration > 35 ? 5 : safeDuration > 15 ? 4 : 2;
    const arr: number[] = [];
    for (let t = 0; t <= Math.ceil(safeDuration); t += step) {
      arr.push(t);
    }
    return arr;
  }, [safeDuration]);

  const waveformBars = useMemo(() => {
    const sourcePeaks = project.audio.peaks?.length
      ? project.audio.peaks
      : project.audio2?.peaks?.length
        ? project.audio2.peaks
        : [];
    const targetCount = Math.min(180, Math.max(64, Math.floor(stripTotalWidth / 7)));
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

  const seekFromClientX = (clientX: number) => {
    const el = stripRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const offset = clientX - rect.left;
    const ratio = Math.max(0, Math.min(1, offset / Math.max(1, rect.width)));
    onSeek(Number((ratio * safeDuration).toFixed(3)));
  };

  const handleStripPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    scrubbingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    seekFromClientX(e.clientX);
  };

  const handleStripPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!scrubbingRef.current) return;
    seekFromClientX(e.clientX);
  };

  const handleStripPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!scrubbingRef.current) return;
    scrubbingRef.current = false;
    e.currentTarget.releasePointerCapture(e.pointerId);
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
    setAudioSheetOpen(false);
    setProTimelineOpen(false);
    setMotionSheetOpen(true);
  };

  const openAudioSheet = (initialTab: 'music' | 'sfx' | 'voiceover' | 'studio' = 'sfx') => {
    setSheetOpen(false);
    setCaptionsSheetOpen(false);
    setTextSheetOpen(false);
    setMotionSheetOpen(false);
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

        {/* Left side (RTL end): Multi-track toggle + Warm Gold Export button */}
        <div className="flex items-center gap-2 shrink-0">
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
          onClick={onTogglePlay}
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
                }
              : {
                  aspectRatio: `${displayWidth} / ${displayHeight}`,
                }
          }
        >
          <canvas
            ref={canvasRef}
            width={propWidth}
            height={propHeight}
            className="w-full h-full block"
          />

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

        {/* Marker Flag + Quick Split on left (RTL end) */}
        <div className="min-w-[92px] flex items-center justify-end gap-1">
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

      {/* Compact Visual Strip Timeline (matches Screenshot 1) */}
      <div className="shrink-0 bg-[#0D0F16] border-t border-white/[0.06] relative pt-1.5 pb-2.5">
        <div className="overflow-x-auto no-scrollbar px-3" dir="ltr">
          <div
            ref={stripRef}
            onPointerDown={handleStripPointerDown}
            onPointerMove={handleStripPointerMove}
            onPointerUp={handleStripPointerUp}
            onPointerCancel={handleStripPointerUp}
            className="relative select-none touch-none"
            style={{ width: `${stripTotalWidth}px` }}
          >
            {/* Ruler */}
            <div className="h-5 relative text-[10px] font-mono tabular-nums text-[#6E768A]">
              {rulerMarks.map((tick) => {
                const leftPct = (tick / safeDuration) * 100;
                return (
                  <div
                    key={tick}
                    className="absolute top-0 bottom-0 flex flex-col items-start"
                    style={{ left: `${leftPct}%` }}
                  >
                    <span className="leading-none">{formatRulerTick(tick)}</span>
                    <span className="w-px h-1.5 bg-white/15 mt-0.5" />
                  </div>
                );
              })}
            </div>

            {/* Video Strip with Fixed 36px Sequential Filmstrip Tiles + Thin Waveform */}
            <div className="h-14 rounded-lg bg-[#161923] border border-white/10 relative overflow-hidden">
              {/* Clips */}
              {track1Clips.map((clip) => {
                const leftPct = (clip.start / safeDuration) * 100;
                const widthPct = Math.max(2, (clip.duration / safeDuration) * 100);
                const clipPxWidth = Math.max(TILE_WIDTH_PX, (clip.duration / safeDuration) * stripTotalWidth);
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
                      onSelectClip(clip.id);
                    }}
                    className={`absolute top-0 bottom-0 overflow-hidden transition-all ${
                      isSelected
                        ? 'ring-2 ring-inset ring-[#E2C275] z-10'
                        : 'border-r border-[#090A0F]'
                    }`}
                    style={{
                      left: `${leftPct}%`,
                      width: `${widthPct}%`,
                    }}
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

              {/* Crisp Thin Audio Waveform Line along bottom edge (EditFast style) */}
              <div className="absolute inset-x-0 bottom-0 h-4 flex items-end gap-[1.5px] px-0.5 pointer-events-none bg-gradient-to-t from-black/75 via-black/30 to-transparent z-10">
                {waveformBars.map((h, idx) => (
                  <span
                    key={idx}
                    className="flex-1 rounded-t-[1px] bg-white/90"
                    style={{ height: `${Math.max(12, Math.round(h * 100))}%` }}
                  />
                ))}
              </div>

              {/* Caption Segment Indicators along top edge (clickable to quick-edit line) */}
              {project.captions.map((cap) => {
                const leftPct = (cap.start / safeDuration) * 100;
                const widthPct = Math.max(1.8, ((cap.end - cap.start) / safeDuration) * 100);
                const hasCustom = Boolean(cap.templateId) || cap.sfxId !== undefined;
                const isSelectedCap = cap.id === selectedCaptionId;
                return (
                  <button
                    key={cap.id}
                    type="button"
                    title={cap.text}
                    aria-label={isAr ? `تعديل الجملة: ${cap.text}` : `Edit caption: ${cap.text}`}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectCaption(cap.id);
                      onSeek(cap.start + 0.05);
                      setQuickEditCaptionId(cap.id);
                    }}
                    className={`absolute top-0 h-2.5 rounded-b-sm z-20 transition-all hover:h-3 ${
                      isSelectedCap
                        ? 'bg-[#E2C275] ring-1 ring-white/80'
                        : hasCustom
                          ? 'bg-[#FACC15] opacity-95'
                          : 'bg-[#4FD1C5] opacity-90 hover:opacity-100'
                    }`}
                    style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                  />
                );
              })}

              {/* Motion Graphics Segment Indicators */}
              {(project.motionGraphics || []).map((mg) => {
                const leftPct = (mg.start / safeDuration) * 100;
                const widthPct = Math.max(2, (mg.duration / safeDuration) * 100);
                return (
                  <button
                    key={mg.id}
                    type="button"
                    title={mg.text}
                    aria-label={isAr ? `قالب موشن: ${mg.text}` : `Motion graphic: ${mg.text}`}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSeek(mg.start + 0.05);
                      if (mg.sfxId) previewCaptionSfx(mg.sfxId, 0.85);
                    }}
                    className="absolute top-3 h-2 rounded-sm z-20 opacity-90 hover:opacity-100 hover:h-2.5 transition-all"
                    style={{
                      left: `${leftPct}%`,
                      width: `${widthPct}%`,
                      backgroundColor: mg.accentColor || '#4FD1C5',
                    }}
                  />
                );
              })}

              {/* Placed Timeline SFX markers along bottom edge */}
              {(project.sfxEvents || []).map((ev) => {
                const leftPct = (ev.start / safeDuration) * 100;
                const widthPct = Math.max(1.2, (ev.duration / safeDuration) * 100);
                return (
                  <button
                    key={ev.id}
                    type="button"
                    title={`${ev.name} (${ev.duration.toFixed(1)}s)`}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSeek(ev.start);
                      previewLibrarySfx(ev.sfxId, ev.volume);
                    }}
                    className="absolute bottom-0 h-2 bg-[#E2C275] rounded-t-sm z-20 opacity-95 hover:opacity-100 hover:h-2.5 transition-all"
                    style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                  />
                );
              })}

              {/* Markers */}
              {project.markers.map((m) => {
                const leftPct = (m.time / safeDuration) * 100;
                return (
                  <span
                    key={m.id}
                    className="absolute top-0 bottom-0 w-[2px] bg-[#EC4899] pointer-events-none"
                    style={{ left: `${leftPct}%` }}
                    title={m.label}
                  />
                );
              })}
            </div>

            {/* Warm Gold Playhead Line */}
            <div
              className="absolute top-0 bottom-[-6px] w-[2px] bg-[#E2C275] pointer-events-none z-20"
              style={{
                left: `${playheadPercent}%`,
                boxShadow: '0 0 12px rgba(226, 194, 117, 0.75)',
              }}
            >
              <span className="absolute -top-0.5 -left-[4px] w-[10px] h-[10px] rounded-full bg-[#E2C275] shadow" />
            </div>
          </div>
        </div>

        {/* Compact Side-by-Side "+ أضف نصاً" & "أضف صوتاً" quick pills */}
        <div className="mt-1.5 flex items-center justify-center gap-2 px-16">
          <button
            type="button"
            onClick={openTextSheet}
            className="h-7.5 px-3.5 rounded-xl bg-[#161923] hover:bg-[#1E2230] border border-white/10 text-[11px] font-semibold text-[#D6DCE8] flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isAr ? 'أضف نصاً' : 'Add Text'}</span>
            {project.captions.length > 0 && (
              <span className="text-[10px] font-mono px-1.5 rounded-full bg-[#4FD1C5]/20 text-[#4FD1C5]">
                {project.captions.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => openAudioSheet('sfx')}
            className="h-7.5 px-3.5 rounded-xl bg-[#24131A] hover:bg-[#311923] border border-[#EC4899]/35 text-[11px] font-semibold text-[#F9A8D4] flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Music2 className="w-3.5 h-3.5" />
            <span>{isAr ? 'أضف صوتاً' : 'Add Audio'}</span>
            {(project.sfxEvents?.length || 0) > 0 && (
              <span className="text-[10px] font-mono px-1.5 rounded-full bg-[#E2C275]/20 text-[#E2C275]">
                {project.sfxEvents?.length}
              </span>
            )}
          </button>
        </div>

        {/* Selected Clip Micro-Action Pill (only if user wants quick delete/duplicate) */}
        {selectedClip && (
          <button
            type="button"
            onClick={onDeleteClip}
            className="absolute right-3 bottom-3 w-8 h-8 rounded-full bg-[#161923] border border-white/10 text-[#98A0B3] hover:text-red-400 hover:border-red-400/40 flex items-center justify-center transition-colors"
            title={isAr ? 'حذف اللقطة المحددة' : 'Delete selected clip'}
            aria-label={isAr ? 'حذف اللقطة المحددة' : 'Delete selected clip'}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}

        {/* Floating Glowing Circular AI Orb Button on left (matches Screenshot 1) */}
        <button
          type="button"
          onClick={onOpenAiModal}
          className="absolute left-3 bottom-3 z-30 w-13 h-13 rounded-full p-[3px] ai-orb-ring ai-orb-glow flex items-center justify-center active:scale-95 transition-transform"
          aria-label={isAr ? 'المساعد الذكي AI' : 'AI Assistant'}
          title={isAr ? 'مونتاج بالذكاء الاصطناعي' : 'AI Auto-Edit'}
        >
          <span className="w-full h-full rounded-full bg-[#171224] flex items-center justify-center text-white">
            <Sparkles className="w-5 h-5" />
          </span>
          {!hasApiKey && (
            <span
              className="absolute -top-0.5 -left-0.5 w-3.5 h-3.5 rounded-full bg-[#EF4444] border-2 border-[#090A0F]"
              title={isAr ? 'أضف مفتاح Gemini API' : 'Add Gemini API Key'}
            />
          )}
        </button>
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

      {/* Full 40-Tool Scrollable Editor Bottom Toolbar */}
      <EditorBottomToolbar
        locale={locale}
        isRecordingVoice={isRecordingVoice}
        onAction={(action) => {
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
          if (action === 'color-looks' || action === 'filters' || action === 'adjust-color') {
            openInspectorSheet('color');
            return;
          }
          if (action === 'speed-ramp' || action === 'motion' || action === 'transitions') {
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
                onSelectCaption(id);
                if (id) setQuickEditCaptionId(id);
              }}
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
        onSelectCaption={(id) => onSelectCaption(id)}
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
        onOpenQuickEdit={(id) => setQuickEditCaptionId(id)}
        onDeleteCaption={(id) => onDeleteCaption?.(id)}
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
        globalSfx={project.captionSfx}
        locale={locale}
        onClose={() => setQuickEditCaptionId(null)}
        onSeek={onSeek}
        onApplySingle={onUpdateCaption}
        onApplyAll={(style, highlightColor, color, sfxType: CaptionSfxType | 'inherit') => {
          if (onApplyCaptionTemplateAll) {
            onApplyCaptionTemplateAll(style, highlightColor, color);
          } else {
            project.captions.forEach((c) =>
              onUpdateCaption(c.id, {
                style,
                templateId: undefined,
                ...(highlightColor ? { highlightColor } : {}),
                ...(color ? { color } : {}),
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
        onApplyStyleAll={(style, highlightColor, color, positionY) => {
          if (onApplyCaptionTemplateAll) {
            onApplyCaptionTemplateAll(style, highlightColor, color);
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
      />
    </div>
  );
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Sparkles, Upload } from 'lucide-react';
import { AiAutoEditModal, AutoEditFeatures, AutoEditPlan } from './components/AiAutoEditModal';
import { AiStudioView } from './components/AiStudioView';
import { CaptionsView } from './components/CaptionsView';
import { EditorWorkspace } from './components/EditorWorkspace';
import { ExportView } from './components/ExportView';
import { HomeScreen, QuickToolId } from './components/HomeScreen';
import { ManualEditSheet } from './components/ManualEditSheet';
import { MediaView } from './components/MediaView';
import { NewProjectModal, NewProjectOptions } from './components/NewProjectModal';
import { PhotoToVideoModal } from './components/PhotoToVideoModal';
import { SettingsModal } from './components/SettingsModal';
import { SplashScreen } from './components/SplashScreen';
import {
  ASPECT_RATIOS,
  CAPTION_STYLES,
  DEFAULT_CAPTION_SFX,
  DEFAULT_CHROMA,
  DEFAULT_GRADE,
  DEFAULT_MOTION,
  LUT_PRESETS,
  SAFE_ZONES,
  SAMPLE_MEDIA_ASSETS,
  UI_COPY,
  createInitialProject,
  getColorFilterPreset,
  mapLutToColorFilter,
} from './data/presets';
import {
  AspectRatio,
  AudioTrackState,
  CaptionItem,
  CaptionSfxSettings,
  CaptionSfxType,
  CaptionStyleId,
  ColorFilterId,
  ColorGrade,
  FloatingPipCard,
  InspectorTab,
  Locale,
  MediaAsset,
  MotionEffectId,
  MotionGraphicItem,
  MotionTemplateId,
  ProjectSnapshot,
  ProjectState,
  SafeZoneMode,
  SilenceRegion,
  SpeakerLowerThird,
  SpeedRampId,
  TextAnimationId,
  TimelineMarker,
  TimelineSfxEvent,
  TransitionType,
  VideoClip,
  WorkspaceTab,
} from './types/editor';
import {
  AmbientSynthEngine,
  CaptionDialectMode,
  analyzeAudioBuffer,
  detectBeatMarkersFromPeaks,
  extendCaptionItemsForSinging,
  getStoredCaptionOffset,
  getStoredGeminiApiKey,
  mergeCaptionItemsIntoThreeWords,
  proofreadCaptionsWithGemini,
  transcribeMediaUrl,
} from './utils/audioAnalysis';
import { generateBackgroundMusicWav } from './utils/musicGenerator';
import {
  buildEditorialWhooshEvent,
  createDefaultSpeakerBadge,
  getEditorialDuckedMusicVolume,
  normalizeEditorialNumbersInText,
} from './utils/editorialNews';
import {
  computePreviewCanvasDimensions,
  getProjectDuration,
  renderProjectFrame,
} from './utils/canvasRenderer';
import {
  closeCaptionSfxCtx,
  previewCaptionSfx,
  resolveCaptionSfxCue,
  resumeCaptionSfxCtx,
  suspendCaptionSfxCtx,
} from './utils/captionSfx';
import { buildVoiceoverCaptionLines } from './utils/geminiTts';
import {
  idbGet,
  idbSet,
  safeLocalStorageGet,
  safeLocalStorageRemove,
  sanitizeHeavyMediaUrls,
} from './utils/idbStorage';
import {
  closeSfxPreviewCtx,
  getTimelineCutPoints,
  isSfxAtCutPoint,
  previewLibrarySfx,
  resumeSfxPreviewCtx,
  suspendSfxPreviewCtx,
} from './utils/sfxLibrary';
import {
  exportCMX3600EDL,
  exportCurrentFramePNG,
  exportProjectJSON,
  exportSRT,
  exportTimelineWebM,
  exportVTT,
  importSRTText,
  shareExportedVideo,
} from './utils/exporters';
import { computeAutoColorBalance } from './utils/scopes';
import {
  attachMediaElementToStore,
  clearProjectMediaStore,
  ensureVideoElementLoaded,
  getLatestMasterVideo,
  isProtectedMediaUrl,
  pauseRegisteredVideos,
  registerProjectMedia,
  resolveClipMediaEntry,
  resolveClipSourceUrl,
} from './utils/projectMediaStore';

const STORAGE_PROJECT_KEY = 'edit_adel_project_v1';
const STORAGE_SNAPSHOTS_KEY = 'edit_adel_snapshots_v1';
const LEGACY_PROJECT_KEY = 'clearcut_studio_project_v1';
const LEGACY_SNAPSHOTS_KEY = 'clearcut_studio_snapshots_v1';

function loadInitialProject(): ProjectState {
  try {
    const raw =
      safeLocalStorageGet(STORAGE_PROJECT_KEY) ||
      safeLocalStorageGet(LEGACY_PROJECT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ProjectState;
      if (parsed && Array.isArray(parsed.clips)) {
        return {
          ...parsed,
          safeZone: 'none',
        };
      }
    }
  } catch {
    // fallback to default sample project
  }
  return createInitialProject();
}

function loadSnapshots(): ProjectSnapshot[] {
  try {
    const raw =
      safeLocalStorageGet(STORAGE_SNAPSHOTS_KEY) ||
      safeLocalStorageGet(LEGACY_SNAPSHOTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ProjectSnapshot[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore corrupted storage
  }
  return [];
}

function detachMediaElement(el: HTMLMediaElement | null | undefined): void {
  if (!el) return;
  try {
    el.pause();
    el.muted = true;
    el.volume = 0;
    try {
      el.currentTime = 0;
    } catch {
      // ignore if element is not seekable yet
    }
    el.removeAttribute('src');
    el.load();
  } catch {
    // ignore element teardown errors
  }
}

function isUrlReferenced(
  url: string,
  proj: ProjectState,
  assetsList: MediaAsset[]
): boolean {
  if (!url) return false;
  if (proj.clips.some((c) => c.src === url)) return true;
  if (proj.audio.src === url) return true;
  if (proj.audio2?.src === url) return true;
  if (assetsList.some((a) => a.src === url)) return true;
  return false;
}

function safeRevokeBlobUrl(url: string | null | undefined): void {
  if (!url || !url.startsWith('blob:')) return;
  // NEVER revoke any video/image/audio URL registered in projectMediaStore while the project is open
  if (isProtectedMediaUrl(url)) return;
  try {
    URL.revokeObjectURL(url);
  } catch {
    // ignore revoke failures
  }
}

function detectClosestAspectRatio(width: number, height: number): AspectRatio {
  if (!width || !height) return '9:16';
  const r = width / height;
  if (r <= 0.68) return '9:16';
  if (r <= 0.9) return '4:5';
  if (r <= 1.2) return '1:1';
  return '16:9';
}

async function lockLandscapeOrientation(): Promise<boolean> {
  try {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen();
    }
    const orient = screen.orientation as ScreenOrientation & {
      lock?: (mode: 'landscape') => Promise<void>;
    };
    if (orient && typeof orient.lock === 'function') {
      await orient.lock('landscape');
    }
    return true;
  } catch {
    return false;
  }
}

export default function App() {
  const [locale, setLocale] = useState<Locale>('ar');
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('home');
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('color');

  const [project, setProject] = useState<ProjectState>(loadInitialProject);
  const [past, setPast] = useState<ProjectState[]>([]);
  const [future, setFuture] = useState<ProjectState[]>([]);
  const [assets, setAssets] = useState<MediaAsset[]>(SAMPLE_MEDIA_ASSETS);
  const [snapshots, setSnapshots] = useState<ProjectSnapshot[]>(loadSnapshots);

  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLooping, setIsLooping] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [, setIsPortraitMobile] = useState(false);
  const [, setDismissedPortraitGate] = useState(false);

  const [snapEnabled, setSnapEnabled] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [compareSplit, setCompareSplit] = useState<number | null>(null);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(() => loadInitialProject().clips[0]?.id ?? null);
  const [selectedCaptionId, setSelectedCaptionId] = useState<string | null>(null);
  const [renderTick, setRenderTick] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [manualSheetOpen, setManualSheetOpen] = useState(false);
  const [autoEditOpen, setAutoEditOpen] = useState(false);
  const [photoToVideoOpen, setPhotoToVideoOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [aiInitialPrompt, setAiInitialPrompt] = useState<string | undefined>(undefined);
  const [aiInitialPresetId, setAiInitialPresetId] = useState<string | null>(null);
  const [autoOpenSheetNonce, setAutoOpenSheetNonce] = useState(0);
  const [resumeTimeSec, setResumeTimeSec] = useState<number>(0);
  const [lastEditedLabel, setLastEditedLabel] = useState<string | undefined>(undefined);
  const [mediaViewSection, setMediaViewSection] = useState<'projects' | 'media'>('media');
  const [hasApiKey, setHasApiKey] = useState<boolean>(() => Boolean(getStoredGeminiApiKey()));
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [inPoint, setInPoint] = useState<number | null>(null);
  const [outPoint, setOutPoint] = useState<number | null>(null);
  const [soloAudioSlot, setSoloAudioSlot] = useState<1 | 2 | null>(null);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaMapRef = useRef<Map<string, HTMLImageElement | HTMLVideoElement>>(new Map());
  const lastActiveClipIdBySrcRef = useRef<Map<string, string>>(new Map());
  const lastSeekTimeBySrcRef = useRef<Map<string, number>>(new Map());
  const inFlightPlayBySrcRef = useRef<Set<string>>(new Set());
  const inFlightPlayTsBySrcRef = useRef<Map<string, number>>(new Map());
  const pendingSeekRef = useRef<boolean>(false);
  const playbackRafRef = useRef<number | null>(null);
  const rafGenerationRef = useRef<number>(0);
  const activeTabRef = useRef<WorkspaceTab>(activeTab);
  const historyPushedRef = useRef<boolean>(false);
  const drawFrameRef = useRef<(time: number, playingOverride?: boolean) => void>(() => undefined);
  const audioElRef = useRef<HTMLMediaElement | null>(null);
  const audio2ElRef = useRef<HTMLMediaElement | null>(null);
  const synthRef = useRef<AmbientSynthEngine>(new AmbientSynthEngine());
  const timeRef = useRef(0);
  const isPlayingRef = useRef(false);
  const playbackSpeedRef = useRef(1);
  const lastSfxCueRef = useRef<string | null>(null);
  const sfxEventsRef = useRef<TimelineSfxEvent[]>(project.sfxEvents || []);
  const firedSfxIdsRef = useRef<Set<string>>(new Set());
  const motionGraphicsRef = useRef<MotionGraphicItem[]>(project.motionGraphics || []);
  const firedMotionIdsRef = useRef<Set<string>>(new Set());
  const captionsRef = useRef<CaptionItem[]>(project.captions);
  const captionSfxRef = useRef<CaptionSfxSettings | undefined>(project.captionSfx);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const copy = UI_COPY[locale];
  const duration = useMemo(() => getProjectDuration(project), [project]);
  const selectedClip = useMemo(
    () => project.clips.find((c) => c.id === selectedClipId) || project.clips[0] || null,
    [project.clips, selectedClipId]
  );

  const previewCanvasSize = useMemo(() => {
    const ratioObj =
      ASPECT_RATIOS.find((r) => r.id === project.aspectRatio) || ASPECT_RATIOS[1];
    return computePreviewCanvasDimensions(
      project,
      mediaMapRef.current,
      { width: ratioObj.width, height: ratioObj.height },
      currentTime
    );
    // renderTick intentionally included so canvasSize updates immediately when video metadata loads
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project, currentTime, renderTick]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    const delay = msg.length > 50 ? 7000 : 3500;
    toastTimerRef.current = window.setTimeout(() => setToast(null), delay);
  }, []);

  // Track portrait mobile state & attempt automatic landscape orientation lock
  useEffect(() => {
    const checkOrientation = () => {
      const portrait = window.innerHeight > window.innerWidth && window.innerWidth < 900;
      setIsPortraitMobile(portrait);
      if (!portrait) setDismissedPortraitGate(false);
    };
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    document.addEventListener('fullscreenchange', handleFsChange);

    // Best-effort auto-lock when opened inside supporting browsers/PWAs
    const orient = screen.orientation as ScreenOrientation & {
      lock?: (mode: 'landscape') => Promise<void>;
    };
    if (orient && typeof orient.lock === 'function') {
      orient.lock('landscape').catch(() => undefined);
    }

    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
      document.removeEventListener('fullscreenchange', handleFsChange);
    };
  }, []);

  const handleToggleLandscapeFullscreen = useCallback(async () => {
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => undefined);
      const orient = screen.orientation as ScreenOrientation & { unlock?: () => void };
      if (orient && typeof orient.unlock === 'function') orient.unlock();
      return;
    }
    const ok = await lockLandscapeOrientation();
    if (ok) {
      setDismissedPortraitGate(true);
      showToast(locale === 'ar' ? 'تم تفعيل الوضع الأفقي بملء الشاشة' : 'Landscape fullscreen enabled');
    } else {
      showToast(
        locale === 'ar'
          ? 'يرجى تدوير الجهاز يدوياً للوضع الأفقي'
          : 'Please rotate your device horizontally'
      );
    }
  }, [locale, showToast]);

  // Sync HTML direction & language for authentic Arabic RTL / English LTR
  useEffect(() => {
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = locale;
  }, [locale]);

  const idbHydratedRef = useRef(false);
  const projectSaveTimerRef = useRef<number | null>(null);
  const snapshotSaveTimerRef = useRef<number | null>(null);

  // Hydrate saved project & snapshots from IndexedDB once on mount (keeping localStorage lightweight)
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [savedProj, savedSnaps] = await Promise.all([
          idbGet<ProjectState>(STORAGE_PROJECT_KEY),
          idbGet<ProjectSnapshot[]>(STORAGE_SNAPSHOTS_KEY),
        ]);
        if (!active) return;

        if (savedProj && Array.isArray(savedProj.clips)) {
          // Only hydrate if the user hasn't already started a new project or imported volatile blob clips during boot
          setProject((prev) => {
            const hasActiveBlob =
              prev.clips.some((c) => c.src.startsWith('blob:')) ||
              Boolean(prev.audio.src?.startsWith('blob:'));
            const startedNewProject =
              Boolean(prev.id && prev.id.startsWith('proj-') && prev.id !== savedProj.id);
            if (hasActiveBlob || startedNewProject) return prev;
            return {
              ...savedProj,
              safeZone: 'none',
            };
          });
          setSelectedClipId((prev) => prev ?? savedProj.clips[0]?.id ?? null);
        }

        if (Array.isArray(savedSnaps) && savedSnaps.length > 0) {
          setSnapshots(savedSnaps);
        }

        // Migrate off legacy localStorage keys so quota stays free for settings & API key only
        safeLocalStorageRemove(STORAGE_PROJECT_KEY);
        safeLocalStorageRemove(STORAGE_SNAPSHOTS_KEY);
        safeLocalStorageRemove(LEGACY_PROJECT_KEY);
        safeLocalStorageRemove(LEGACY_SNAPSHOTS_KEY);
      } catch {
        // ignore IndexedDB hydration failures
      } finally {
        if (active) idbHydratedRef.current = true;
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  // Persist project metadata safely in IndexedDB (debounced; never stores heavy data in localStorage)
  useEffect(() => {
    if (!idbHydratedRef.current) return;
    if (projectSaveTimerRef.current) {
      window.clearTimeout(projectSaveTimerRef.current);
    }
    projectSaveTimerRef.current = window.setTimeout(() => {
      try {
        const serializable: ProjectState = sanitizeHeavyMediaUrls({
          ...project,
          clips: project.clips.filter((c) => !c.src.startsWith('blob:')),
          audio: project.audio.src?.startsWith('blob:')
            ? { ...project.audio, src: null, isAmbientSynth: false }
            : project.audio,
          audio2: project.audio2?.src?.startsWith('blob:')
            ? { ...project.audio2, src: null, isAmbientSynth: false, muted: true }
            : project.audio2 ?? null,
        });
        void idbSet(STORAGE_PROJECT_KEY, serializable);
      } catch {
        // ignore storage quota errors
      }
    }, 380);

    return () => {
      if (projectSaveTimerRef.current) {
        window.clearTimeout(projectSaveTimerRef.current);
      }
    };
  }, [project]);

  // Persist snapshots safely in IndexedDB (debounced)
  useEffect(() => {
    if (!idbHydratedRef.current) return;
    if (snapshotSaveTimerRef.current) {
      window.clearTimeout(snapshotSaveTimerRef.current);
    }
    snapshotSaveTimerRef.current = window.setTimeout(() => {
      try {
        void idbSet(STORAGE_SNAPSHOTS_KEY, sanitizeHeavyMediaUrls(snapshots));
      } catch {
        // ignore storage quota errors
      }
    }, 420);

    return () => {
      if (snapshotSaveTimerRef.current) {
        window.clearTimeout(snapshotSaveTimerRef.current);
      }
    };
  }, [snapshots]);

  // Pause playback, audio, rAF loops & recorders safely WITHOUT detaching video src or clearing projectMediaStore
  const releaseEditorResources = useCallback(() => {
    isPlayingRef.current = false;
    setIsPlaying(false);
    pendingSeekRef.current = false;
    rafGenerationRef.current += 1;
    if (playbackRafRef.current !== null) {
      cancelAnimationFrame(playbackRafRef.current);
      playbackRafRef.current = null;
    }
    if (recordTimerRef.current !== null) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    const activeRecorder = mediaRecorderRef.current;
    if (activeRecorder) {
      try {
        if (activeRecorder.state !== 'inactive') activeRecorder.stop();
        activeRecorder.stream?.getTracks().forEach((tr) => tr.stop());
      } catch {
        // ignore recorder teardown errors
      }
      mediaRecorderRef.current = null;
    }
    setIsRecordingVoice(false);
    lastSfxCueRef.current = null;
    firedSfxIdsRef.current.clear();
    firedMotionIdsRef.current.clear();
    lastActiveClipIdBySrcRef.current.clear();
    lastSeekTimeBySrcRef.current.clear();
    inFlightPlayBySrcRef.current.clear();
    try {
      synthRef.current.stop();
    } catch {
      // ignore synth stop errors
    }
    try {
      if (audioElRef.current) {
        audioElRef.current.pause();
        audioElRef.current.muted = true;
      }
    } catch {
      // ignore
    }
    try {
      if (audio2ElRef.current) {
        audio2ElRef.current.pause();
        audio2ElRef.current.muted = true;
      }
    } catch {
      // ignore
    }
    closeSfxPreviewCtx();
    closeCaptionSfxCtx();

    // Pause active HTMLVideoElement decoders while KEEPING their `src` and projectMediaStore registry intact!
    mediaMapRef.current.forEach((media) => {
      if (media instanceof HTMLVideoElement) {
        try {
          media.pause();
          media.muted = true;
        } catch {
          // ignore
        }
      }
    });
    pauseRegisteredVideos(true);

    // Final DOM sweep: ensure zero stray <video> or <audio> elements continue playing in the background
    if (typeof document !== 'undefined') {
      document.querySelectorAll('video, audio').forEach((node) => {
        try {
          const mediaEl = node as HTMLMediaElement;
          mediaEl.pause();
          mediaEl.muted = true;
        } catch {
          // ignore
        }
      });
    }
  }, []);

  // Immediately pause playback when selecting/editing text while KEEPING video.src, listeners, and AudioContext active
  const pausePlaybackNow = useCallback(() => {
    isPlayingRef.current = false;
    setIsPlaying(false);
    pendingSeekRef.current = false;
    rafGenerationRef.current += 1;
    inFlightPlayBySrcRef.current.clear();
    inFlightPlayTsBySrcRef.current.clear();
    if (playbackRafRef.current !== null) {
      cancelAnimationFrame(playbackRafRef.current);
      playbackRafRef.current = null;
    }
    try {
      synthRef.current.stop();
    } catch {
      // ignore
    }
    try {
      if (audioElRef.current) audioElRef.current.pause();
    } catch {
      // ignore
    }
    try {
      if (audio2ElRef.current) audio2ElRef.current.pause();
    } catch {
      // ignore
    }
    suspendSfxPreviewCtx();
    suspendCaptionSfxCtx();
    mediaMapRef.current.forEach((media) => {
      if (media instanceof HTMLVideoElement) {
        try {
          media.pause();
        } catch {
          // ignore
        }
      }
    });
    pauseRegisteredVideos(false);
    if (typeof document !== 'undefined') {
      document.querySelectorAll('video, audio').forEach((node) => {
        try {
          (node as HTMLMediaElement).pause();
        } catch {
          // ignore
        }
      });
    }
  }, []);

  const resetEditorToCleanProject = useCallback(
    (opts?: {
      title?: string;
      aspectRatio?: AspectRatio;
      fps?: number;
      clips?: VideoClip[];
      captions?: CaptionItem[];
      motionGraphics?: MotionGraphicItem[];
      sfxEvents?: TimelineSfxEvent[];
      audio?: AudioTrackState;
      assets?: MediaAsset[];
      mediaEntries?: Array<{ asset: MediaAsset; file?: File }>;
      openEditor?: boolean;
      saveBackup?: boolean;
    }) => {
      // Save previous non-blob draft as a snapshot only when explicitly requested
      if (opts?.saveBackup && project.clips.length > 0) {
        const hasPersistableClips = project.clips.some((c) => !c.src.startsWith('blob:'));
        if (hasPersistableClips) {
          const prevTitle =
            project.title?.trim() || (locale === 'ar' ? 'مسودة سابقة' : 'Previous draft');
          const snap: ProjectSnapshot = {
            id: `snap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: `${prevTitle} (${locale === 'ar' ? 'نسخة تلقائية' : 'Auto Backup'})`,
            savedAt: new Date().toLocaleTimeString(locale === 'ar' ? 'ar-SA' : 'en-US', {
              hour: '2-digit',
              minute: '2-digit',
            }),
            project: sanitizeHeavyMediaUrls(JSON.parse(JSON.stringify(project)) as ProjectState),
          };
          setSnapshots((prev) => [snap, ...prev].slice(0, 12));
        }
      }

      // 1) Completely stop & detach previous playback, audio, video elements & session media store
      releaseEditorResources();
      detachMediaElement(audioElRef.current);
      audioElRef.current = null;
      detachMediaElement(audio2ElRef.current);
      audio2ElRef.current = null;
      mediaMapRef.current.forEach((media) => {
        if (media instanceof HTMLVideoElement) {
          detachMediaElement(media);
        }
      });
      mediaMapRef.current.clear();
      lastActiveClipIdBySrcRef.current.clear();
      lastSeekTimeBySrcRef.current.clear();
      inFlightPlayBySrcRef.current.clear();
      clearProjectMediaStore();

      // 2) Synchronously wipe all caption, SFX, and motion graphic refs (no leftover overlays like "كل عام وأنتم بخير")
      const nextClips = opts?.clips ? opts.clips : [];
      const nextCaptions = opts?.captions ? opts.captions : [];
      const nextMotionGraphics = opts?.motionGraphics ? opts.motionGraphics : [];
      const nextSfxEvents = opts?.sfxEvents ? opts.sfxEvents : [];
      const nextAssets = opts?.assets ? opts.assets : [];

      captionsRef.current = nextCaptions;
      captionSfxRef.current = undefined;
      sfxEventsRef.current = nextSfxEvents;
      motionGraphicsRef.current = nextMotionGraphics;
      firedSfxIdsRef.current.clear();
      firedMotionIdsRef.current.clear();
      lastSfxCueRef.current = null;

      // 3) Reset timeline, playhead, playback, zoom, ranges & undo/redo stacks
      isPlayingRef.current = false;
      setIsPlaying(false);
      setPlaybackSpeed(1);
      playbackSpeedRef.current = 1;
      timeRef.current = 0;
      setCurrentTime(0);
      pendingSeekRef.current = true;
      setResumeTimeSec(0);
      setLastEditedLabel(locale === 'ar' ? 'الآن' : 'Just now');
      setZoom(1);
      setInPoint(null);
      setOutPoint(null);
      setSoloAudioSlot(null);
      setCompareSplit(null);
      setPast([]);
      setFuture([]);

      // 4) Register strictly the new project's media assets in projectMediaStore
      if (opts?.mediaEntries && opts.mediaEntries.length > 0) {
        opts.mediaEntries.forEach(({ asset, file }) => {
          registerProjectMedia({
            mediaId: asset.id,
            name: asset.name,
            kind: asset.kind,
            file,
            blobUrl: asset.src,
            duration: asset.duration,
            width: asset.width,
            height: asset.height,
            isMasterVideo: asset.kind === 'video',
          });
        });
      } else if (nextAssets.length > 0) {
        nextAssets.forEach((asset) => {
          registerProjectMedia({
            mediaId: asset.id,
            name: asset.name,
            kind: asset.kind,
            blobUrl: asset.src,
            duration: asset.duration,
            width: asset.width,
            height: asset.height,
            isMasterVideo: asset.kind === 'video',
          });
        });
      }

      // 5) Construct a brand-new clean ProjectState with a fresh unique ID
      const newProjectId = `proj-${Date.now()}`;
      const emptyAudio: AudioTrackState = {
        id: `audio-empty-${Date.now()}`,
        name: locale === 'ar' ? 'بدون صوت' : 'No audio track',
        src: null,
        isAmbientSynth: false,
        start: 0,
        duration: 0,
        volume: 1,
        muted: true,
        fadeIn: 0,
        fadeOut: 0,
        peaks: Array(72).fill(0.06),
      };

      const cleanProject: ProjectState = {
        id: newProjectId,
        title: opts?.title?.trim() || (locale === 'ar' ? 'مشروع جديد' : 'New Project'),
        aspectRatio: opts?.aspectRatio ?? '9:16',
        safeZone: 'none',
        fps: opts?.fps ?? 30,
        clips: nextClips,
        captions: nextCaptions,
        audio: opts?.audio ?? emptyAudio,
        audio2: null,
        primaryAudioVisible: true,
        secondaryVideoEnabled: false,
        secondaryVideoVisible: true,
        captionSfx: undefined,
        wordPopAutoZoom: false,
        editorialSlowZoom: false,
        editorialDucking: false,
        floatingCards: [],
        speakerBadge: undefined,
        sfxEvents: nextSfxEvents,
        motionGraphics: nextMotionGraphics,
        markers: [],
      };

      setAssets(nextAssets);
      setProject(cleanProject);
      setSelectedClipId(nextClips[0]?.id ?? null);
      setSelectedCaptionId(null);

      if (opts?.openEditor) {
        setActiveTab('editor');
      }

      return cleanProject;
    },
    [project, locale, releaseEditorResources]
  );

  // Wipe ALL previous template layers (texts, transitions, extra cuts, music/SFX, grades, zooms)
  // while keeping the ORIGINAL master video file, URL, and single <video> element loaded in memory!
  const resetTemplateLayersOnly = useCallback(
    (opts?: {
      commitState?: boolean;
      preservePrimaryAudioIfExternal?: boolean;
    }): {
      fullClip: VideoClip | null;
      masterVideoEntry: ReturnType<typeof getLatestMasterVideo> | null;
      preservedMasterUrl: string;
      preservedMasterId: string;
      preservedMasterDuration: number;
      hasExternalAudio: boolean;
      audioMatchesPrimaryVideo: boolean;
      cleanAudioTrack: AudioTrackState;
    } => {
      // 1) Immediately stop all playback, rAF loops & template-added audio elements
      rafGenerationRef.current += 1;
      if (playbackRafRef.current !== null) {
        cancelAnimationFrame(playbackRafRef.current);
        playbackRafRef.current = null;
      }
      isPlayingRef.current = false;
      setIsPlaying(false);
      pendingSeekRef.current = true;
      try {
        synthRef.current.stop();
      } catch {
        // ignore synth stop errors
      }
      closeSfxPreviewCtx();
      closeCaptionSfxCtx();
      // Pause & detach any template-added secondary audio (music bed / AI voiceover)
      if (audio2ElRef.current) {
        try {
          audio2ElRef.current.pause();
          audio2ElRef.current.muted = true;
          detachMediaElement(audio2ElRef.current);
        } catch {
          // ignore
        }
        audio2ElRef.current = null;
      }

      // 2) Locate the ORIGINAL master video file/URL WITHOUT reloading or detaching its <video> element
      const rawTrack1Clips = project.clips.filter((c) => (c.track ?? 1) === 1);
      const firstExistingVideo =
        rawTrack1Clips.find((c) => c.kind === 'video') ||
        project.clips.find((c) => c.kind === 'video') ||
        null;
      const masterVideoEntry =
        resolveClipMediaEntry(firstExistingVideo) || getLatestMasterVideo() || null;
      const preservedMasterUrl =
        masterVideoEntry?.blobUrl ||
        (firstExistingVideo ? resolveClipSourceUrl(firstExistingVideo) : '') ||
        '';
      const preservedMasterId =
        masterVideoEntry?.mediaId ||
        firstExistingVideo?.mediaId ||
        firstExistingVideo?.assetId ||
        '';
      const videoElFromMap = preservedMasterUrl ? mediaMapRef.current.get(preservedMasterUrl) : null;
      const decoderDuration =
        videoElFromMap instanceof HTMLVideoElement && Number.isFinite(videoElFromMap.duration)
          ? videoElFromMap.duration
          : 0;
      const totalExistingTrack1Span = rawTrack1Clips.reduce((sum, c) => sum + (c.duration || 0), 0);
      const preservedMasterDuration = Math.max(
        masterVideoEntry?.duration || 0,
        decoderDuration,
        firstExistingVideo?.sourceDuration || 0,
        totalExistingTrack1Span,
        firstExistingVideo?.duration || 0
      );

      // Pause the existing <video> element in place (do NOT clear src or remove from mediaMapRef!)
      mediaMapRef.current.forEach((media) => {
        if (media instanceof HTMLVideoElement) {
          try {
            media.pause();
            media.muted = true;
          } catch {
            // ignore
          }
        }
      });

      const hasExistingRealAudio = Boolean(project.audio.src && !project.audio.isAmbientSynth);
      const audioMatchesPrimaryVideo = Boolean(
        hasExistingRealAudio && preservedMasterUrl && project.audio.src === preservedMasterUrl
      );
      const hasExternalAudio = Boolean(
        opts?.preservePrimaryAudioIfExternal && hasExistingRealAudio && !audioMatchesPrimaryVideo
      );

      // Pause & detach primary audio element if it was added by a previous template (music/voiceover/synth)
      if (!hasExternalAudio && !audioMatchesPrimaryVideo && audioElRef.current) {
        try {
          audioElRef.current.pause();
          audioElRef.current.muted = true;
          if (!(audioElRef.current instanceof HTMLVideoElement)) {
            detachMediaElement(audioElRef.current);
          }
        } catch {
          // ignore
        }
        audioElRef.current = null;
      } else if (audioElRef.current) {
        try {
          audioElRef.current.pause();
          audioElRef.current.muted = true;
        } catch {
          // ignore
        }
      }

      // 3) Clear all transient playback/SFX/overlay tracking refs
      captionsRef.current = [];
      captionSfxRef.current = undefined;
      sfxEventsRef.current = [];
      motionGraphicsRef.current = [];
      firedSfxIdsRef.current.clear();
      firedMotionIdsRef.current.clear();
      lastSfxCueRef.current = null;
      lastActiveClipIdBySrcRef.current.clear();
      lastSeekTimeBySrcRef.current.clear();
      inFlightPlayBySrcRef.current.clear();

      // 4) Rebuild ONE single contiguous fullOriginalVideoClip with default grade, motion, and zero transitions
      const cleanDuration = Math.max(0.5, Number(preservedMasterDuration.toFixed(2)));
      const fullClip: VideoClip | null = preservedMasterUrl
        ? {
            id: firstExistingVideo?.id || `clip-master-${Date.now()}`,
            assetId: preservedMasterId || firstExistingVideo?.assetId || `asset-master-${Date.now()}`,
            mediaId: preservedMasterId || firstExistingVideo?.mediaId,
            sourceUrl: preservedMasterUrl,
            name: masterVideoEntry?.name || firstExistingVideo?.name || project.title,
            kind: 'video',
            src: preservedMasterUrl,
            start: 0,
            duration: cleanDuration,
            sourceIn: 0,
            sourceDuration: cleanDuration,
            opacity: 1,
            blendMode: 'source-over',
            transitionIn: 'none',
            transitionDuration: 0.45,
            grade: { ...DEFAULT_GRADE },
            colorFilter: 'natural' as ColorFilterId,
            chromaKey: { ...DEFAULT_CHROMA },
            motion: { ...DEFAULT_MOTION },
            volume: 1,
            muted: false,
            track: 1,
          }
        : null;

      // Reset primary audio back to original embedded video audio (or clean silent track)
      const cleanAudioTrack: AudioTrackState = hasExternalAudio
        ? { ...project.audio, start: 0, volume: 1, muted: false }
        : audioMatchesPrimaryVideo && preservedMasterUrl
          ? {
              ...project.audio,
              src: preservedMasterUrl,
              isAmbientSynth: false,
              start: 0,
              duration: cleanDuration,
              volume: 1,
              muted: false,
              fadeIn: 0,
              fadeOut: 0,
            }
          : {
              id: `audio-clean-${Date.now()}`,
              name: locale === 'ar' ? 'بدون صوت' : 'No audio track',
              src: null,
              isAmbientSynth: false,
              start: 0,
              duration: 0,
              volume: 1,
              muted: true,
              fadeIn: 0,
              fadeOut: 0,
              peaks: Array(72).fill(0.06),
            };

      timeRef.current = 0;
      setCurrentTime(0);
      setInPoint(null);
      setOutPoint(null);
      setSoloAudioSlot(null);
      setCompareSplit(null);

      if (opts?.commitState !== false) {
        const preservedImageClips = !fullClip
          ? rawTrack1Clips.map((c) => ({
              ...c,
              transitionIn: 'none' as TransitionType,
              grade: { ...DEFAULT_GRADE },
              motion: { ...DEFAULT_MOTION },
              chromaKey: { ...DEFAULT_CHROMA },
            }))
          : [];
        setProject((prev) => ({
          ...prev,
          clips: fullClip ? [fullClip] : preservedImageClips,
          captions: [],
          motionGraphics: [],
          floatingCards: [],
          speakerBadge: undefined,
          sfxEvents: [],
          captionSfx: undefined,
          markers: [],
          audio: cleanAudioTrack,
          audio2: null,
          primaryAudioVisible: true,
          secondaryVideoEnabled: false,
          wordPopAutoZoom: false,
          editorialSlowZoom: false,
          editorialDucking: false,
        }));
        setSelectedClipId(fullClip?.id ?? preservedImageClips[0]?.id ?? null);
        setSelectedCaptionId(null);
      }

      return {
        fullClip,
        masterVideoEntry,
        preservedMasterUrl,
        preservedMasterId,
        preservedMasterDuration: cleanDuration,
        hasExternalAudio,
        audioMatchesPrimaryVideo,
        cleanAudioTrack,
      };
    },
    [project, locale]
  );

  const handleBackHome = useCallback(() => {
    const savedPos = Math.max(0, Number.isFinite(timeRef.current) ? timeRef.current : 0);
    setResumeTimeSec(savedPos);
    setLastEditedLabel(
      new Date().toLocaleTimeString(locale === 'ar' ? 'ar-SA' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
      })
    );
    activeTabRef.current = 'home';
    historyPushedRef.current = false;
    releaseEditorResources();
    timeRef.current = 0;
    setCurrentTime(0);
    setAutoEditOpen(false);
    setManualSheetOpen(false);
    setSettingsOpen(false);
    setActiveTab('home');
  }, [releaseEditorResources, locale]);

  const handleContinueCurrentProject = useCallback(() => {
    const target = Math.max(0, Math.min(duration, resumeTimeSec || 0));
    timeRef.current = target;
    setCurrentTime(target);
    pendingSeekRef.current = true;
    setActiveTab('editor');
  }, [duration, resumeTimeSec]);

  // Keep activeTabRef fresh & immediately stop/mute ALL playback whenever leaving the editor view
  useEffect(() => {
    activeTabRef.current = activeTab;
    if (activeTab === 'home') {
      releaseEditorResources();
      historyPushedRef.current = false;
    } else if (activeTab !== 'editor') {
      releaseEditorResources();
    } else if (!historyPushedRef.current && typeof window !== 'undefined') {
      // Push a lightweight history entry so Android hardware Back button returns home cleanly
      try {
        window.history.pushState({ editadelView: 'editor' }, '');
        historyPushedRef.current = true;
      } catch {
        // ignore sandboxed history errors
      }
    }
  }, [activeTab, releaseEditorResources]);

  // Android Hardware Back Button (Capacitor App / Cordova backbutton) & Browser popstate
  useEffect(() => {
    const onHardwareOrBrowserBack = () => {
      const tab = activeTabRef.current;
      if (tab === 'editor') {
        handleBackHome();
      } else if (tab !== 'home') {
        releaseEditorResources();
        setActiveTab('editor');
      } else {
        releaseEditorResources();
      }
    };

    window.addEventListener('popstate', onHardwareOrBrowserBack);
    document.addEventListener('backbutton', onHardwareOrBrowserBack);

    type CapBackHandle = { remove?: () => void };
    const capApp = (
      window as unknown as {
        Capacitor?: {
          Plugins?: {
            App?: {
              addListener?: (
                eventName: string,
                cb: () => void
              ) => Promise<CapBackHandle> | CapBackHandle;
            };
          };
        };
      }
    )?.Capacitor?.Plugins?.App;

    let capHandle: CapBackHandle | null = null;
    let capCancelled = false;
    if (capApp?.addListener) {
      try {
        const res = capApp.addListener('backButton', onHardwareOrBrowserBack);
        if (res && typeof (res as Promise<CapBackHandle>).then === 'function') {
          (res as Promise<CapBackHandle>)
            .then((h) => {
              if (capCancelled) h?.remove?.();
              else capHandle = h;
            })
            .catch(() => undefined);
        } else {
          capHandle = res as CapBackHandle;
        }
      } catch {
        // ignore if Capacitor App plugin is not available
      }
    }

    return () => {
      capCancelled = true;
      window.removeEventListener('popstate', onHardwareOrBrowserBack);
      document.removeEventListener('backbutton', onHardwareOrBrowserBack);
      try {
        capHandle?.remove?.();
      } catch {
        // ignore listener removal errors
      }
    };
  }, [handleBackHome, releaseEditorResources]);

  // Listen for ErrorBoundary recovery events, pagehide & visibilitychange cleanup
  useEffect(() => {
    const onRecover = () => {
      handleBackHome();
      setNewProjectOpen(false);
    };
    const onPageHide = () => {
      // Pause & mute media cleanly on background/hide WITHOUT revoking protected project blob URLs
      releaseEditorResources();
    };
    const onVisibilityChange = () => {
      if (document.hidden) {
        releaseEditorResources();
      }
    };
    window.addEventListener('editadel:recover', onRecover);
    window.addEventListener('pagehide', onPageHide);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('editadel:recover', onRecover);
      window.removeEventListener('pagehide', onPageHide);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
    };
  }, [handleBackHome, releaseEditorResources]);

  // Load media elements (images & videos) for compositor backed by persistent projectMediaStore
  useEffect(() => {
    const map = mediaMapRef.current;
    const activeKeys = new Set<string>();
    project.clips.forEach((c) => {
      const resolvedSrc = resolveClipSourceUrl(c);
      if (c.src) activeKeys.add(c.src);
      if (resolvedSrc) activeKeys.add(resolvedSrc);
      if (c.sourceUrl) activeKeys.add(c.sourceUrl);
      if (c.mediaId) activeKeys.add(c.mediaId);
    });
    (project.floatingCards || []).forEach((card) => {
      if (card.imageUrl) activeKeys.add(card.imageUrl);
      if (card.mediaId) activeKeys.add(card.mediaId);
    });

    // Only detach media elements that are genuinely unused across ALL activeKeys (shared elements stay intact)
    const activeElements = new Set<HTMLImageElement | HTMLVideoElement>();
    map.forEach((media, key) => {
      if (activeKeys.has(key) || isProtectedMediaUrl(key)) {
        activeElements.add(media);
      }
    });
    map.forEach((media, key) => {
      if (!activeKeys.has(key) && !isProtectedMediaUrl(key)) {
        if (media instanceof HTMLVideoElement && !activeElements.has(media)) {
          detachMediaElement(media);
        }
        map.delete(key);
      }
    });

    let cancelled = false;
    const triggerDraw = () => {
      if (!cancelled) setRenderTick((n) => n + 1);
    };

    project.clips.forEach((clip) => {
      const resolvedSrc = resolveClipSourceUrl(clip);
      if (!resolvedSrc) return;

      // Ensure every project clip is registered in projectMediaStore (without overwriting existing File refs)
      const registered = registerProjectMedia({
        mediaId: clip.mediaId || clip.assetId || clip.id,
        name: clip.name,
        kind: clip.kind,
        blobUrl: resolvedSrc,
        duration: Math.max(clip.sourceDuration || 0, clip.duration || 0),
        isMasterVideo: clip.kind === 'video' && (clip.track ?? 1) === 1,
      });

      const existing =
        map.get(resolvedSrc) ||
        map.get(clip.src) ||
        (clip.mediaId ? map.get(clip.mediaId) : undefined) ||
        registered.element;

      if (existing) {
        // Only assign src once if the element lost its attribute — NEVER call load() repeatedly in useEffect
        if (clip.kind === 'video' && existing instanceof HTMLVideoElement) {
          const curAttr = existing.getAttribute('src') || '';
          if (!curAttr) {
            if (!resolvedSrc.startsWith('data:')) existing.crossOrigin = 'anonymous';
            existing.muted = false;
            existing.volume = 1.0;
            existing.playbackRate = 1.0;
            existing.src = resolvedSrc;
            existing.onloadedmetadata = triggerDraw;
            existing.onloadeddata = triggerDraw;
          }
          attachMediaElementToStore(registered.mediaId, existing);
        }
        if (clip.src) map.set(clip.src, existing);
        map.set(resolvedSrc, existing);
        if (clip.mediaId) map.set(clip.mediaId, existing);
        return;
      }

      if (activeTab === 'home') return;

      if (clip.kind === 'image') {
        const img = new Image();
        if (!resolvedSrc.startsWith('data:')) img.crossOrigin = 'anonymous';
        img.onload = triggerDraw;
        img.src = resolvedSrc;
        attachMediaElementToStore(registered.mediaId, img);
        if (clip.src) map.set(clip.src, img);
        map.set(resolvedSrc, img);
        if (clip.mediaId) map.set(clip.mediaId, img);
      } else {
        const vid = document.createElement('video');
        if (!resolvedSrc.startsWith('data:')) vid.crossOrigin = 'anonymous';
        // Direct unmuted native playback for mobile & desktop preview (never routed through MediaElementSource)
        vid.muted = false;
        vid.volume = 1.0;
        vid.playbackRate = 1.0;
        vid.playsInline = true;
        vid.preload = 'auto';
        vid.onloadedmetadata = triggerDraw;
        vid.onloadeddata = triggerDraw;
        vid.src = resolvedSrc;
        attachMediaElementToStore(registered.mediaId, vid);
        if (clip.src) map.set(clip.src, vid);
        map.set(resolvedSrc, vid);
        if (clip.mediaId) map.set(clip.mediaId, vid);
      }
    });

    // Hydrate Floating PiP Card images for Editorial News Style
    (project.floatingCards || []).forEach((card) => {
      if (!card.imageUrl) return;
      const existingCard = map.get(card.imageUrl) || (card.mediaId ? map.get(card.mediaId) : undefined);
      if (existingCard) {
        map.set(card.imageUrl, existingCard);
        if (card.mediaId) map.set(card.mediaId, existingCard);
        return;
      }
      const img = new Image();
      if (!card.imageUrl.startsWith('data:')) img.crossOrigin = 'anonymous';
      img.onload = triggerDraw;
      img.src = card.imageUrl;
      map.set(card.imageUrl, img);
      if (card.mediaId) map.set(card.mediaId, img);
    });

    return () => {
      cancelled = true;
    };
  }, [project.clips, project.floatingCards, activeTab]);

  // Sync HTMLMediaElement for audio track 1 (supports both audio files AND audio inside video files)
  useEffect(() => {
    if (activeTab === 'home') {
      detachMediaElement(audioElRef.current);
      audioElRef.current = null;
      return;
    }
    if (activeTab !== 'editor') {
      if (audioElRef.current) {
        audioElRef.current.pause();
        audioElRef.current.muted = true;
      }
      return;
    }
    if (project.audio.src && project.primaryAudioVisible !== false) {
      let created = false;
      if (!audioElRef.current || audioElRef.current.src !== project.audio.src) {
        detachMediaElement(audioElRef.current);
        const mediaEl = document.createElement('video');
        mediaEl.crossOrigin = 'anonymous';
        mediaEl.playsInline = true;
        mediaEl.preload = 'metadata';
        mediaEl.muted = true;
        mediaEl.src = project.audio.src;
        audioElRef.current = mediaEl;
        created = true;
      }
      const el = audioElRef.current;
      const shouldUnmute = isPlayingRef.current && !project.audio.muted;
      el.muted = !shouldUnmute;
      el.volume = project.audio.muted ? 0 : project.audio.volume;
      if (created && isPlayingRef.current && !project.audio.muted) {
        const sharesTrack1Vid = project.clips.some(
          (c) =>
            (c.track ?? 1) === 1 &&
            c.kind === 'video' &&
            c.src === project.audio.src &&
            timeRef.current >= c.start &&
            timeRef.current < c.start + c.duration
        );
        if (!sharesTrack1Vid) {
          const target = Math.max(0, timeRef.current - project.audio.start);
          const startSynced = () => {
            if (!isPlayingRef.current || activeTabRef.current !== 'editor' || audioElRef.current !== el) {
              el.pause();
              el.muted = true;
              return;
            }
            try {
              el.currentTime = target;
            } catch {
              // ignore seek before ready
            }
            el.muted = false;
            el.play().then(
              () => {
                if (!isPlayingRef.current || activeTabRef.current !== 'editor') {
                  el.pause();
                  el.muted = true;
                }
              },
              () => undefined
            );
          };
          el.addEventListener('canplay', startSynced, { once: true });
          startSynced();
        }
      }
    } else {
      detachMediaElement(audioElRef.current);
      if (!project.audio.src) audioElRef.current = null;
    }
  }, [activeTab, project.audio.src, project.audio.start, project.audio.volume, project.audio.muted, project.primaryAudioVisible, project.clips]);

  // Sync HTMLMediaElement for audio track 2 (simultaneous secondary track)
  useEffect(() => {
    if (activeTab === 'home') {
      detachMediaElement(audio2ElRef.current);
      audio2ElRef.current = null;
      return;
    }
    if (activeTab !== 'editor') {
      if (audio2ElRef.current) {
        audio2ElRef.current.pause();
        audio2ElRef.current.muted = true;
      }
      return;
    }
    if (project.audio2?.src) {
      let created = false;
      if (!audio2ElRef.current || audio2ElRef.current.src !== project.audio2.src) {
        detachMediaElement(audio2ElRef.current);
        const mediaEl = document.createElement('video');
        mediaEl.crossOrigin = 'anonymous';
        mediaEl.playsInline = true;
        mediaEl.preload = 'metadata';
        mediaEl.muted = true;
        mediaEl.src = project.audio2.src;
        audio2ElRef.current = mediaEl;
        created = true;
      }
      const el = audio2ElRef.current;
      const shouldUnmute = isPlayingRef.current && !project.audio2.muted;
      el.muted = !shouldUnmute;
      el.volume = project.audio2.muted ? 0 : project.audio2.volume;
      if (created && isPlayingRef.current && !project.audio2.muted) {
        const audio2Start = project.audio2.start;
        const startSynced = () => {
          if (!isPlayingRef.current || activeTabRef.current !== 'editor' || audio2ElRef.current !== el) {
            el.pause();
            el.muted = true;
            return;
          }
          try {
            el.currentTime = Math.max(0, timeRef.current - audio2Start);
          } catch {
            // ignore seek before ready
          }
          el.muted = false;
          el.play().then(
            () => {
              if (!isPlayingRef.current || activeTabRef.current !== 'editor') {
                el.pause();
                el.muted = true;
              }
            },
            () => undefined
          );
        };
        el.addEventListener('canplay', startSynced, { once: true });
        startSynced();
      }
    } else {
      detachMediaElement(audio2ElRef.current);
      audio2ElRef.current = null;
    }
  }, [activeTab, project.audio2?.src, project.audio2?.start, project.audio2?.volume, project.audio2?.muted]);

  // Safe zone localized label
  const safeZoneLabel = useMemo(() => {
    const found = SAFE_ZONES.find((z) => z.id === project.safeZone);
    if (!found || found.id === 'none') return undefined;
    return locale === 'ar' ? found.labelAr : found.labelEn;
  }, [project.safeZone, locale]);

  // Keep refs in sync for zero-overhead RAF playback
  useEffect(() => {
    isPlayingRef.current = isPlaying;
    playbackSpeedRef.current = playbackSpeed;
  }, [isPlaying, playbackSpeed]);

  // Resolve active clip <video> element and self-heal missing/unloaded src from projectMediaStore
  const resolveActiveVideoElement = useCallback(
    (clip: VideoClip): { vid: HTMLVideoElement | null; src: string } => {
      const masterEntry = getLatestMasterVideo();
      const resolvedSrc =
        resolveClipSourceUrl(clip) ||
        clip.src ||
        ((clip.track ?? 1) === 1 ? masterEntry?.blobUrl || '' : '');
      const map = mediaMapRef.current;
      const candidate =
        (clip.src ? map.get(clip.src) : undefined) ||
        (resolvedSrc ? map.get(resolvedSrc) : undefined) ||
        (clip.mediaId ? map.get(clip.mediaId) : undefined) ||
        map.get(clip.id) ||
        resolveClipMediaEntry(clip)?.element ||
        ((clip.track ?? 1) === 1 ? masterEntry?.element : undefined);

      let vid = candidate instanceof HTMLVideoElement ? candidate : null;
      if (!vid && resolvedSrc) {
        vid = document.createElement('video');
        if (!resolvedSrc.startsWith('data:')) vid.crossOrigin = 'anonymous';
        vid.muted = false;
        vid.volume = 1.0;
        vid.playbackRate = 1.0;
        vid.playsInline = true;
        vid.preload = 'auto';
        vid.onloadedmetadata = () => setRenderTick((n) => n + 1);
        vid.onloadeddata = () => setRenderTick((n) => n + 1);
      }
      if (vid && resolvedSrc) {
        const curAttr = vid.getAttribute('src') || '';
        if (!curAttr || vid.error) {
          if (!resolvedSrc.startsWith('data:')) vid.crossOrigin = 'anonymous';
          vid.playsInline = true;
          vid.preload = 'auto';
          vid.src = resolvedSrc;
          if (!vid.onloadedmetadata) vid.onloadedmetadata = () => setRenderTick((n) => n + 1);
          if (!vid.onloadeddata) vid.onloadeddata = () => setRenderTick((n) => n + 1);
          try {
            vid.load();
          } catch {
            // ignore load errors
          }
        }
        if (clip.src) map.set(clip.src, vid);
        map.set(resolvedSrc, vid);
        if (clip.mediaId) map.set(clip.mediaId, vid);
        map.set(clip.id, vid);
        attachMediaElementToStore(clip.mediaId || clip.assetId || clip.id, vid);
      }
      return { vid, src: resolvedSrc };
    },
    []
  );

  // Render helper — uses native vid.play() during playback so video never stutters or plays in slow motion
  const drawFrame = useCallback(
    (time: number, playingOverride?: boolean) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ratioObj =
        ASPECT_RATIOS.find((r) => r.id === project.aspectRatio) || ASPECT_RATIOS[1];
      const dims = computePreviewCanvasDimensions(
        project,
        mediaMapRef.current,
        { width: ratioObj.width, height: ratioObj.height },
        time
      );
      if (canvas.width !== dims.width) canvas.width = dims.width;
      if (canvas.height !== dims.height) canvas.height = dims.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const playingNow =
        Boolean(playingOverride ?? isPlayingRef.current) &&
        isPlayingRef.current &&
        activeTabRef.current === 'editor';
      const speedNow = playbackSpeedRef.current;

      // Track active HTMLVideoElement instances by identity so alias keys (src / resolvedSrc / mediaId)
      // NEVER cause an active playing video to be paused or muted on the same frame!
      const activeVideoEls = new Set<HTMLVideoElement>();
      const activeClips = project.clips.filter(
        (c) =>
          c.kind === 'video' &&
          time >= c.start &&
          time < c.start + c.duration &&
          ((c.track ?? 1) === 1 ||
            (project.secondaryVideoEnabled !== false && project.secondaryVideoVisible !== false))
      );

      const audio1AllowedNow = soloAudioSlot === null || soloAudioSlot === 1;
      const audio1ActiveNow =
        audio1AllowedNow && project.primaryAudioVisible !== false && !project.audio.muted;

      const nowMs = performance.now();
      const safePlayVideo = (src: string, vid: HTMLVideoElement) => {
        if (!isPlayingRef.current || activeTabRef.current !== 'editor') {
          vid.pause();
          return;
        }
        if (!vid.paused) {
          inFlightPlayBySrcRef.current.delete(src);
          inFlightPlayTsBySrcRef.current.delete(src);
          return;
        }
        const pendingTs = inFlightPlayTsBySrcRef.current.get(src) ?? 0;
        if (inFlightPlayBySrcRef.current.has(src) && nowMs - pendingTs < 1200) return;
        inFlightPlayBySrcRef.current.add(src);
        inFlightPlayTsBySrcRef.current.set(src, nowMs);
        vid.play().then(
          () => {
            inFlightPlayBySrcRef.current.delete(src);
            inFlightPlayTsBySrcRef.current.delete(src);
            // Guard against race condition where user tapped Back while play() promise was resolving
            if (!isPlayingRef.current || activeTabRef.current !== 'editor') {
              vid.pause();
            }
          },
          () => {
            inFlightPlayBySrcRef.current.delete(src);
            inFlightPlayTsBySrcRef.current.delete(src);
          }
        );
      };

      const safeSeekVideo = (
        src: string,
        vid: HTMLVideoElement,
        targetSec: number,
        force = false
      ) => {
        if (!force && vid.seeking) return;
        const lastSeekMs = lastSeekTimeBySrcRef.current.get(src) ?? 0;
        if (!force && nowMs - lastSeekMs < 350) return;
        if (!force && Math.abs(vid.currentTime - targetSec) < 0.15) return;
        lastSeekTimeBySrcRef.current.set(src, nowMs);
        try {
          vid.currentTime = targetSec;
        } catch {
          // ignore seek before metadata
        }
      };

      activeClips.forEach((activeClip) => {
        const { vid, src: resolvedClipSrc } = resolveActiveVideoElement(activeClip);
        if (vid instanceof HTMLVideoElement) {
          activeVideoEls.add(vid);
          const clipRate =
            speedNow === 1 && (!activeClip.motion.speed || Math.abs(activeClip.motion.speed - 1) < 0.01)
              ? 1.0
              : Math.max(0.25, Math.min(4, speedNow * (activeClip.motion.speed || 1)));
          const target = Math.max(
            0,
            activeClip.sourceIn + (time - activeClip.start) * (activeClip.motion.speed || 1)
          );
          const safeTarget =
            Number.isFinite(vid.duration) && vid.duration > 0.05
              ? Math.min(vid.duration - 0.02, target)
              : target;

          const prevClipId = lastActiveClipIdBySrcRef.current.get(resolvedClipSrc);
          const clipSwitched = prevClipId !== activeClip.id;
          const prevClipObj =
            clipSwitched && prevClipId ? project.clips.find((c) => c.id === prevClipId) ?? null : null;
          const prevSpeed = prevClipObj ? Math.max(0.25, Math.min(4, prevClipObj.motion.speed || 1)) : 1;
          const prevSourceEnd = prevClipObj
            ? (prevClipObj.sourceIn || 0) + prevClipObj.duration * prevSpeed
            : -1;
          const isContinuousFromPrev = Boolean(
            prevClipObj &&
              prevClipObj.kind === 'video' &&
              (prevClipObj.src === activeClip.src || resolveClipSourceUrl(prevClipObj) === resolvedClipSrc) &&
              Math.abs(activeClip.start - (prevClipObj.start + prevClipObj.duration)) < 0.15 &&
              Math.abs((activeClip.sourceIn || 0) - prevSourceEnd) < 0.15
          );
          lastActiveClipIdBySrcRef.current.set(resolvedClipSrc, activeClip.id);

          // Direct unmuted native audio straight from <video> (no MediaElementSource during live preview)
          const matchesPrimaryAudio =
            !project.audio.src ||
            project.audio.src === activeClip.src ||
            project.audio.src === resolvedClipSrc;
          const usesNativeVideoAudio =
            (activeClip.track ?? 1) === 1 &&
            audio1ActiveNow &&
            !activeClip.muted &&
            matchesPrimaryAudio;

          if (playingNow) {
            if (usesNativeVideoAudio) {
              vid.muted = false;
              const targetVol = Number.isFinite(project.audio.volume) ? project.audio.volume : 1.0;
              vid.volume = Math.max(0, Math.min(1, targetVol));
            } else if (!isContinuousFromPrev) {
              vid.muted = true;
            }
            if (Math.abs(vid.playbackRate - clipRate) > 0.02) {
              vid.playbackRate = clipRate;
            }
            if (vid.readyState < 2) {
              if (vid.networkState === HTMLMediaElement.NETWORK_EMPTY && resolvedClipSrc) {
                try {
                  vid.src = resolvedClipSrc;
                  vid.load();
                } catch {
                  // ignore load error
                }
              }
              safePlayVideo(resolvedClipSrc, vid);
              return;
            }
            const explicitSeek = pendingSeekRef.current;
            const drift = Math.abs(vid.currentTime - safeTarget);

            if (explicitSeek) {
              // Explicit user scrub / loop restart — seek cleanly once
              safeSeekVideo(resolvedClipSrc, vid, safeTarget, true);
              safePlayVideo(resolvedClipSrc, vid);
            } else if (clipSwitched && isContinuousFromPrev) {
              // Adjacent clips from the same source video: NEVER reset video.currentTime
              if (vid.paused) safePlayVideo(resolvedClipSrc, vid);
            } else if (clipSwitched && !isContinuousFromPrev) {
              // Real timeline jump (e.g., deleted long silence interval) — seek once only if jump >= 0.15s
              if (drift >= 0.15) {
                safeSeekVideo(resolvedClipSrc, vid, safeTarget, false);
              }
              if (vid.paused || vid.ended) safePlayVideo(resolvedClipSrc, vid);
            } else if (vid.ended) {
              safeSeekVideo(resolvedClipSrc, vid, safeTarget, true);
              safePlayVideo(resolvedClipSrc, vid);
            } else if (vid.paused) {
              if (!vid.seeking && drift > 0.45) {
                safeSeekVideo(resolvedClipSrc, vid, safeTarget, false);
              }
              safePlayVideo(resolvedClipSrc, vid);
            }
          } else {
            if (!vid.paused) vid.pause();
            if (vid.readyState >= 1 && Math.abs(vid.currentTime - safeTarget) > 0.05 && !vid.seeking) {
              try {
                vid.currentTime = safeTarget;
              } catch {
                // ignore seek errors before metadata loads
              }
            }
          }
        }
      });

      if (pendingSeekRef.current) {
        pendingSeekRef.current = false;
      }

      // Pause ONLY genuinely inactive HTMLVideoElement instances (checked by element identity!)
      mediaMapRef.current.forEach((media) => {
        if (media instanceof HTMLVideoElement && !activeVideoEls.has(media)) {
          if (!media.paused) media.pause();
          if (playingNow) {
            media.muted = true;
          }
        }
      });

      renderProjectFrame(ctx, project, time, {
        mediaMap: mediaMapRef.current,
        showSafeZone: true,
        isPlaying: playingNow,
        compareSplit,
        compareLabels: {
          original: copy.compareOriginal,
          graded: copy.compareGraded,
        },
        safeZoneLabel,
        emptyStateText:
          locale === 'ar'
            ? 'مشروع جديد فارغ — أضف فيديو أو صورة للبدء'
            : 'Empty project — import video or images to begin',
      });
    },
    [
      project,
      compareSplit,
      copy.compareOriginal,
      copy.compareGraded,
      safeZoneLabel,
      locale,
      soloAudioSlot,
      resolveActiveVideoElement,
    ]
  );

  // Keep drawFrameRef updated so requestAnimationFrame paints directly without blocking on React renders
  useEffect(() => {
    drawFrameRef.current = drawFrame;
  }, [drawFrame]);

  // Draw immediately on scrub/edit/pause; during active playback the rAF loop owns Canvas drawing directly
  useEffect(() => {
    if (isPlaying) return;
    timeRef.current = currentTime;
    drawFrame(currentTime, false);
    setRenderTick((t) => t + 1);
  }, [currentTime, isPlaying, project, compareSplit, activeTab, drawFrame]);

  // Keep live caption & SFX refs fresh without restarting the playback loop
  useEffect(() => {
    captionsRef.current = project.captions;
    captionSfxRef.current = project.captionSfx;
    sfxEventsRef.current = project.sfxEvents || [];
    motionGraphicsRef.current = project.motionGraphics || [];
  }, [project.captions, project.captionSfx, project.sfxEvents, project.motionGraphics]);

  // Synchronous user-gesture Play handler so video, external audio, and AudioContext always resume cleanly after text edits
  const handlePlay = useCallback(() => {
    if (activeTabRef.current !== 'editor') return;

    void resumeSfxPreviewCtx();
    void resumeCaptionSfxCtx();
    inFlightPlayBySrcRef.current.clear();
    inFlightPlayTsBySrcRef.current.clear();

    const rangeStart = inPoint !== null && outPoint !== null && outPoint > inPoint ? inPoint : 0;
    const rangeEnd = inPoint !== null && outPoint !== null && outPoint > inPoint ? outPoint : duration;
    let startAt = timeRef.current;
    if (startAt < rangeStart || startAt >= rangeEnd) {
      startAt = rangeStart;
      timeRef.current = startAt;
      setCurrentTime(startAt);
    }

    isPlayingRef.current = true;
    setIsPlaying(true);

    const audio1Allowed = soloAudioSlot === null || soloAudioSlot === 1;
    const audio2Allowed = soloAudioSlot === null || soloAudioSlot === 2;
    const audio1Active = audio1Allowed && project.primaryAudioVisible !== false && !project.audio.muted;
    const audio2 = project.audio2 ?? null;
    const audio2Active = audio2Allowed && Boolean(audio2 && !audio2.muted && audio2.src);

    const activeClipsNow = project.clips.filter(
      (c) =>
        c.kind === 'video' &&
        startAt >= c.start &&
        startAt < c.start + c.duration &&
        ((c.track ?? 1) === 1 ||
          (project.secondaryVideoEnabled !== false && project.secondaryVideoVisible !== false))
    );

    let startsWithSharedVideoAudio = false;
    activeClipsNow.forEach((clip) => {
      const { vid, src: resolvedSrc } = resolveActiveVideoElement(clip);
      if (!vid) return;

      const matchesPrimaryAudio =
        !project.audio.src ||
        project.audio.src === clip.src ||
        project.audio.src === resolvedSrc;
      const usesNativeVideoAudio =
        (clip.track ?? 1) === 1 &&
        audio1Active &&
        !clip.muted &&
        matchesPrimaryAudio;
      if (usesNativeVideoAudio) startsWithSharedVideoAudio = true;

      const clipRate =
        playbackSpeedRef.current === 1 &&
        (!clip.motion.speed || Math.abs(clip.motion.speed - 1) < 0.01)
          ? 1.0
          : Math.max(0.25, Math.min(4, playbackSpeedRef.current * (clip.motion.speed || 1)));
      const target = Math.max(0, clip.sourceIn + (startAt - clip.start) * (clip.motion.speed || 1));
      const safeTarget =
        Number.isFinite(vid.duration) && vid.duration > 0.05
          ? Math.min(vid.duration - 0.02, target)
          : target;

      vid.muted = !usesNativeVideoAudio;
      if (usesNativeVideoAudio) {
        const vol = Number.isFinite(project.audio.volume) ? project.audio.volume : 1.0;
        vid.volume = Math.max(0, Math.min(1, vol));
      }
      vid.playbackRate = clipRate;

      const startVideoPlay = () => {
        if (!isPlayingRef.current || activeTabRef.current !== 'editor') return;
        if (Math.abs(vid.currentTime - safeTarget) > 0.08 && !vid.seeking) {
          try {
            vid.currentTime = safeTarget;
          } catch {
            // ignore seek error before metadata
          }
        }
        vid.muted = !usesNativeVideoAudio;
        if (usesNativeVideoAudio) {
          const vol = Number.isFinite(project.audio.volume) ? project.audio.volume : 1.0;
          vid.volume = Math.max(0, Math.min(1, vol));
        }
        inFlightPlayBySrcRef.current.add(resolvedSrc);
        inFlightPlayTsBySrcRef.current.set(resolvedSrc, performance.now());
        vid.play().then(
          () => {
            inFlightPlayBySrcRef.current.delete(resolvedSrc);
            inFlightPlayTsBySrcRef.current.delete(resolvedSrc);
            if (!isPlayingRef.current || activeTabRef.current !== 'editor') {
              vid.pause();
            }
          },
          () => {
            inFlightPlayBySrcRef.current.delete(resolvedSrc);
            inFlightPlayTsBySrcRef.current.delete(resolvedSrc);
          }
        );
      };

      if (vid.readyState >= 2) {
        startVideoPlay();
      } else if (resolvedSrc) {
        startVideoPlay();
        void ensureVideoElementLoaded(vid, resolvedSrc, 4500).then((loaded) => {
          if (loaded) startVideoPlay();
        });
      }
    });

    // Synchronize external primary audio track immediately inside user gesture
    if (audio1Active && !startsWithSharedVideoAudio && project.audio.src) {
      if (!audioElRef.current || !audioElRef.current.getAttribute('src')) {
        const mediaEl = audioElRef.current || document.createElement('video');
        mediaEl.crossOrigin = 'anonymous';
        if (mediaEl instanceof HTMLVideoElement) {
          mediaEl.playsInline = true;
        }
        mediaEl.preload = 'auto';
        mediaEl.src = project.audio.src;
        audioElRef.current = mediaEl;
      }
      const a1 = audioElRef.current;
      const audioEnd = project.audio.start + Math.max(0.5, project.audio.duration || duration);
      if (a1 && startAt >= project.audio.start && startAt < audioEnd) {
        try {
          a1.currentTime = Math.max(0, startAt - project.audio.start);
        } catch {
          // ignore before ready
        }
        a1.muted = false;
        a1.volume = Math.max(0, Math.min(1, project.audio.volume));
        a1.playbackRate = playbackSpeedRef.current;
        a1.play().catch(() => undefined);
      }
    } else if (audio1Active && project.audio.isAmbientSynth) {
      synthRef.current.start(project.audio.volume);
    }

    // Synchronize secondary audio track immediately inside user gesture
    if (audio2Active && audio2 && audio2.src) {
      if (!audio2ElRef.current || !audio2ElRef.current.getAttribute('src')) {
        const mediaEl = audio2ElRef.current || document.createElement('video');
        mediaEl.crossOrigin = 'anonymous';
        if (mediaEl instanceof HTMLVideoElement) {
          mediaEl.playsInline = true;
        }
        mediaEl.preload = 'auto';
        mediaEl.src = audio2.src;
        audio2ElRef.current = mediaEl;
      }
      const a2 = audio2ElRef.current;
      const audio2End = audio2.start + Math.max(0.5, audio2.duration || duration);
      if (a2 && startAt >= audio2.start && startAt < audio2End) {
        try {
          a2.currentTime = Math.max(0, startAt - audio2.start);
        } catch {
          // ignore before ready
        }
        a2.muted = false;
        a2.volume = Math.max(0, Math.min(1, audio2.volume));
        a2.playbackRate = playbackSpeedRef.current;
        a2.play().catch(() => undefined);
      }
    }

    drawFrameRef.current(startAt, true);
  }, [
    duration,
    inPoint,
    outPoint,
    project.audio,
    project.audio2,
    project.clips,
    project.primaryAudioVisible,
    project.secondaryVideoEnabled,
    project.secondaryVideoVisible,
    resolveActiveVideoElement,
    soloAudioSlot,
  ]);

  const handlePause = useCallback(() => {
    pausePlaybackNow();
  }, [pausePlaybackNow]);

  const handleTogglePlay = useCallback(() => {
    if (isPlayingRef.current) {
      handlePause();
    } else {
      handlePlay();
    }
  }, [handlePause, handlePlay]);

  // Playback Loop (syncs Video, Audio Track 1, Audio Track 2, Caption SFX, Timeline SFX, playbackSpeed, Solo & In/Out range)
  useEffect(() => {
    // Always invalidate any previous rAF loop before deciding whether to start a fresh one
    rafGenerationRef.current += 1;
    const loopGen = rafGenerationRef.current;
    let cancelled = false;
    if (playbackRafRef.current !== null) {
      cancelAnimationFrame(playbackRafRef.current);
      playbackRafRef.current = null;
    }

    if (!isPlaying || activeTab !== 'editor') {
      lastSfxCueRef.current = null;
      firedSfxIdsRef.current.clear();
      firedMotionIdsRef.current.clear();
      synthRef.current.stop();
      suspendSfxPreviewCtx();
      suspendCaptionSfxCtx();
      if (audioElRef.current) {
        audioElRef.current.pause();
      }
      if (audio2ElRef.current) {
        audio2ElRef.current.pause();
      }
      mediaMapRef.current.forEach((m) => {
        if (m instanceof HTMLVideoElement) {
          m.pause();
        }
      });
      pauseRegisteredVideos(false);
      return;
    }

    void resumeSfxPreviewCtx();
    void resumeCaptionSfxCtx();

    const audio1Allowed = soloAudioSlot === null || soloAudioSlot === 1;
    const audio2Allowed = soloAudioSlot === null || soloAudioSlot === 2;
    const audio1Active = audio1Allowed && project.primaryAudioVisible !== false && !project.audio.muted;
    const audio2 = project.audio2 ?? null;
    const audio2Active = audio2Allowed && Boolean(audio2 && !audio2.muted && audio2.src);

    const rangeStart = inPoint !== null && outPoint !== null && outPoint > inPoint ? inPoint : 0;
    const rangeEnd = inPoint !== null && outPoint !== null && outPoint > inPoint ? outPoint : duration;

    if (timeRef.current < rangeStart || timeRef.current >= rangeEnd) {
      timeRef.current = rangeStart;
      setCurrentTime(rangeStart);
    }

    // Mute inactive audio elements immediately
    if (!audio1Active) {
      if (audioElRef.current) {
        audioElRef.current.pause();
        audioElRef.current.muted = true;
      }
      synthRef.current.stop();
    }
    if (!audio2Active && audio2ElRef.current) {
      audio2ElRef.current.pause();
      audio2ElRef.current.muted = true;
    }

    const initialTrack1Clip = project.clips.find(
      (c) =>
        (c.track ?? 1) === 1 &&
        c.kind === 'video' &&
        timeRef.current >= c.start &&
        timeRef.current < c.start + c.duration
    );
    const initialResolvedSrc = initialTrack1Clip
      ? resolveClipSourceUrl(initialTrack1Clip) || initialTrack1Clip.src
      : '';
    const startsWithSharedVideoAudio = Boolean(
      initialTrack1Clip &&
        project.audio.src &&
        (project.audio.src === initialTrack1Clip.src || project.audio.src === initialResolvedSrc)
    );

    if (audio1Active) {
      if (startsWithSharedVideoAudio) {
        if (audioElRef.current) {
          audioElRef.current.pause();
          audioElRef.current.muted = true;
        }
      } else if (project.audio.src && audioElRef.current) {
        const a1 = audioElRef.current;
        const audioEnd = project.audio.start + Math.max(0.5, project.audio.duration || duration);
        a1.playbackRate = playbackSpeed;
        if (timeRef.current >= project.audio.start && timeRef.current < audioEnd) {
          const targetA1 = Math.max(0, timeRef.current - project.audio.start);
          a1.muted = false;
          a1.volume = project.audio.volume;
          if (a1.paused || Math.abs(a1.currentTime - targetA1) > 0.25) {
            try {
              a1.currentTime = targetA1;
            } catch {
              // ignore seek before metadata
            }
          }
          if (a1.paused) {
            a1.play().then(
              () => {
                if (!isPlayingRef.current || activeTabRef.current !== 'editor') {
                  a1.pause();
                }
              },
              () => undefined
            );
          }
        }
      } else if (project.audio.isAmbientSynth) {
        synthRef.current.start(project.audio.volume);
      }
    }

    if (audio2Active && audio2 && audio2ElRef.current) {
      const a2 = audio2ElRef.current;
      const audio2End = audio2.start + Math.max(0.5, audio2.duration || duration);
      a2.playbackRate = playbackSpeed;
      if (timeRef.current >= audio2.start && timeRef.current < audio2End) {
        const targetA2 = Math.max(0, timeRef.current - audio2.start);
        a2.muted = false;
        a2.volume = audio2.volume;
        if (a2.paused || Math.abs(a2.currentTime - targetA2) > 0.25) {
          try {
            a2.currentTime = targetA2;
          } catch {
            // ignore seek before metadata
          }
        }
        if (a2.paused) {
          a2.play().then(
            () => {
              if (!isPlayingRef.current || activeTabRef.current !== 'editor') {
                a2.pause();
              }
            },
            () => undefined
          );
        }
      }
    }

    let lastTs = performance.now();
    let lastUiSyncTs = 0;

    // Immediately kick off the first painted frame so playback starts without waiting a render cycle
    drawFrameRef.current(timeRef.current, true);

    const loop = (now: number) => {
      if (
        cancelled ||
        loopGen !== rafGenerationRef.current ||
        !isPlayingRef.current ||
        activeTabRef.current !== 'editor'
      ) {
        playbackRafRef.current = null;
        return;
      }
      const dt = Math.min(0.08, (now - lastTs) / 1000) * playbackSpeedRef.current;
      lastTs = now;
      let next = timeRef.current + dt;

      // Use active playing Track 1 <video> element as master clock so playhead and captions never run ahead of video/audio
      const activeTrack1Clip = project.clips.find(
        (c) =>
          (c.track ?? 1) === 1 &&
          c.kind === 'video' &&
          timeRef.current >= c.start &&
          timeRef.current < c.start + c.duration
      );
      const activeVideoResolved = activeTrack1Clip
        ? resolveActiveVideoElement(activeTrack1Clip)
        : { vid: null, src: '' };
      const activeResolvedSrc = activeVideoResolved.src;
      const activeVid = activeVideoResolved.vid;
      const vidSharesAudio1 = Boolean(
        activeTrack1Clip &&
          project.audio.src &&
          (project.audio.src === activeTrack1Clip.src || project.audio.src === activeResolvedSrc)
      );

      if (activeTrack1Clip && activeVid instanceof HTMLVideoElement) {
        if (!activeVid.paused && !activeVid.seeking && activeVid.readyState >= 2) {
          const clipSpeed = Math.max(0.25, activeTrack1Clip.motion.speed || 1);
          const derived =
            activeTrack1Clip.start + (activeVid.currentTime - (activeTrack1Clip.sourceIn || 0)) / clipSpeed;
          if (derived >= activeTrack1Clip.start && derived <= activeTrack1Clip.start + activeTrack1Clip.duration + 0.15) {
            next = Math.max(timeRef.current, derived);
          }
        } else if (!activeVid.ended) {
          // Hold playhead in lockstep while video decoder seeks/buffers/resumes so captions never drift ahead alone
          next = timeRef.current;
        }
      }

      if (next >= rangeEnd) {
        if (isLooping) {
          next = rangeStart;
          lastSfxCueRef.current = null;
          firedSfxIdsRef.current.clear();
          firedMotionIdsRef.current.clear();
          pendingSeekRef.current = true;
          if (audioElRef.current) {
            audioElRef.current.pause();
            audioElRef.current.currentTime = Math.max(0, rangeStart - project.audio.start);
          }
          if (audio2ElRef.current && audio2) {
            audio2ElRef.current.pause();
            audio2ElRef.current.currentTime = Math.max(0, rangeStart - audio2.start);
          }
        } else {
          next = rangeEnd;
          setIsPlaying(false);
        }
      }

      if (audio1Active) {
        const fadeInFactor = project.audio.fadeIn > 0 ? Math.min(1, next / project.audio.fadeIn) : 1;
        const fadeOutFactor =
          project.audio.fadeOut > 0 ? Math.min(1, (duration - next) / project.audio.fadeOut) : 1;
        const envVol = project.audio.volume * Math.max(0, Math.min(fadeInFactor, fadeOutFactor));
        if (vidSharesAudio1) {
          // Single-decoder mode: native video element plays its own audio, keep duplicate audioEl paused
          if (audioElRef.current && !audioElRef.current.paused) {
            audioElRef.current.pause();
          }
        } else if (audioElRef.current && project.audio.src) {
          const audioEnd = project.audio.start + Math.max(0.5, project.audio.duration || duration);
          if (Math.abs(audioElRef.current.playbackRate - playbackSpeedRef.current) > 0.02) {
            audioElRef.current.playbackRate = playbackSpeedRef.current;
          }
          if (next >= project.audio.start && next < audioEnd) {
            const targetA1 = Math.max(0, next - project.audio.start);
            const a1 = audioElRef.current;
            a1.muted = false;
            a1.volume = envVol;
            if (a1.paused || a1.ended) {
              try {
                a1.currentTime = targetA1;
              } catch {
                // ignore seek before ready
              }
              a1.play().then(
                () => {
                  if (!isPlayingRef.current || activeTabRef.current !== 'editor') {
                    a1.pause();
                    a1.muted = true;
                  }
                },
                () => undefined
              );
            } else if (Math.abs(a1.currentTime - targetA1) > 0.35) {
              try {
                a1.currentTime = targetA1;
              } catch {
                // ignore seek error
              }
            }
          } else if (!audioElRef.current.paused) {
            audioElRef.current.pause();
            audioElRef.current.muted = true;
          }
        } else if (project.audio.isAmbientSynth) {
          synthRef.current.setVolume(envVol);
        }
      }

      if (audio2Active && audio2 && audio2ElRef.current) {
        const a2 = audio2ElRef.current;
        const fadeIn2 = audio2.fadeIn > 0 ? Math.min(1, next / audio2.fadeIn) : 1;
        const fadeOut2 = audio2.fadeOut > 0 ? Math.min(1, (duration - next) / audio2.fadeOut) : 1;
        const baseVol2 = project.editorialDucking
          ? getEditorialDuckedMusicVolume(audio2.volume, captionsRef.current, next)
          : audio2.volume;
        const envVol2 = baseVol2 * Math.max(0, Math.min(fadeIn2, fadeOut2));
        const audio2End = audio2.start + Math.max(0.5, audio2.duration || duration);
        if (Math.abs(a2.playbackRate - playbackSpeedRef.current) > 0.02) {
          a2.playbackRate = playbackSpeedRef.current;
        }
        if (next >= audio2.start && next < audio2End) {
          const targetA2 = Math.max(0, next - audio2.start);
          a2.muted = false;
          a2.volume = envVol2;
          if (a2.paused || a2.ended) {
            try {
              a2.currentTime = targetA2;
            } catch {
              // ignore seek before ready
            }
            a2.play().then(
              () => {
                if (!isPlayingRef.current || activeTabRef.current !== 'editor') {
                  a2.pause();
                  a2.muted = true;
                }
              },
              () => undefined
            );
          } else if (Math.abs(a2.currentTime - targetA2) > 0.35) {
            try {
              a2.currentTime = targetA2;
            } catch {
              // ignore seek error
            }
          }
        } else if (!a2.paused) {
          a2.pause();
          a2.muted = true;
        }
      }

      const resolvedSfx = resolveCaptionSfxCue(captionsRef.current, next, captionSfxRef.current);
      if (resolvedSfx.cueKey !== lastSfxCueRef.current) {
        lastSfxCueRef.current = resolvedSfx.cueKey;
        if (resolvedSfx.cueKey && resolvedSfx.sfxType !== 'none') {
          previewCaptionSfx(resolvedSfx.sfxType, resolvedSfx.volume);
        }
      }

      // Fire standalone SFX library clips added to the timeline
      const events = sfxEventsRef.current;
      for (let i = 0; i < events.length; i++) {
        const ev = events[i];
        if (
          !firedSfxIdsRef.current.has(ev.id) &&
          next >= ev.start &&
          next < ev.start + Math.max(0.25, ev.duration)
        ) {
          firedSfxIdsRef.current.add(ev.id);
          previewLibrarySfx(ev.sfxId, ev.volume);
        }
      }

      // Fire paired entrance SFX for ready-made Motion Graphics overlays
      const motions = motionGraphicsRef.current;
      for (let i = 0; i < motions.length; i++) {
        const mg = motions[i];
        if (
          !firedMotionIdsRef.current.has(mg.id) &&
          next >= mg.start &&
          next < mg.start + Math.max(0.25, mg.duration)
        ) {
          firedMotionIdsRef.current.add(mg.id);
          if (mg.sfxId) {
            previewCaptionSfx(mg.sfxId, 0.95);
          }
        }
      }

      timeRef.current = next;
      // Draw directly onto the Canvas every single rAF tick without waiting for React or onseeked!
      drawFrameRef.current(next, true);
      // Throttle React UI clock/playhead updates to ~25fps so component tree re-renders never stall playback
      if (now - lastUiSyncTs >= 40 || next >= rangeEnd || next === rangeStart) {
        lastUiSyncTs = now;
        setCurrentTime(next);
      }
      if (!cancelled && loopGen === rafGenerationRef.current) {
        playbackRafRef.current = requestAnimationFrame(loop);
      }
    };

    playbackRafRef.current = requestAnimationFrame(loop);
    return () => {
      cancelled = true;
      if (rafGenerationRef.current === loopGen) {
        rafGenerationRef.current += 1;
      }
      if (playbackRafRef.current !== null) {
        cancelAnimationFrame(playbackRafRef.current);
        playbackRafRef.current = null;
      }
      synthRef.current.stop();
      suspendSfxPreviewCtx();
      suspendCaptionSfxCtx();
      if (audioElRef.current) {
        audioElRef.current.pause();
      }
      if (audio2ElRef.current) {
        audio2ElRef.current.pause();
      }
      mediaMapRef.current.forEach((m) => {
        if (m instanceof HTMLVideoElement) {
          m.pause();
        }
      });
      pauseRegisteredVideos(false);
    };
  }, [
    isPlaying,
    activeTab,
    duration,
    isLooping,
    project.clips,
    project.primaryAudioVisible,
    project.audio.muted,
    project.audio.src,
    project.audio.isAmbientSynth,
    project.audio.volume,
    project.audio.fadeIn,
    project.audio.fadeOut,
    project.audio.start,
    project.audio.duration,
    project.audio2,
    soloAudioSlot,
    playbackSpeed,
    inPoint,
    outPoint,
    resolveActiveVideoElement,
  ]);

  // History-aware project updater
  const commitProject = useCallback((updater: (prev: ProjectState) => ProjectState) => {
    setProject((prev) => {
      const next = updater(prev);
      setPast((p) => [...p.slice(-39), prev]);
      setFuture([]);
      return next;
    });
  }, []);

  const handleUndo = useCallback(() => {
    setPast((p) => {
      if (p.length === 0) return p;
      const previous = p[p.length - 1];
      setFuture((f) => [project, ...f.slice(0, 39)]);
      setProject(previous);
      showToast(locale === 'ar' ? 'تم التراجع عن آخر تعديل' : 'Undid last edit');
      return p.slice(0, -1);
    });
  }, [project, locale, showToast]);

  const handleRedo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const next = f[0];
      setPast((p) => [...p.slice(-39), project]);
      setProject(next);
      showToast(locale === 'ar' ? 'تمت إعادة التعديل' : 'Redid edit');
      return f.slice(1);
    });
  }, [project, locale, showToast]);

  // Clip actions
  const handleUpdateClip = useCallback((id: string, updater: (clip: VideoClip) => VideoClip) => {
    setProject((prev) => ({
      ...prev,
      clips: prev.clips.map((c) => (c.id === id ? updater(c) : c)),
    }));
  }, []);

  const handleDragClipStart = useCallback(() => {
    setPast((p) => [...p.slice(-39), project]);
    setFuture([]);
  }, [project]);

  const handleResizeClip = useCallback(
    (id: string, newStart: number, newDuration: number, newSourceIn?: number) => {
      setProject((prev) => ({
        ...prev,
        clips: prev.clips.map((c) =>
          c.id === id
            ? {
                ...c,
                start: newStart,
                duration: newDuration,
                ...(typeof newSourceIn === 'number' ? { sourceIn: newSourceIn } : {}),
              }
            : c
        ),
      }));
    },
    []
  );

  const handleSplit = useCallback(() => {
    const t = timeRef.current;
    const isInside = (c: VideoClip) => t > c.start + 0.35 && t < c.start + c.duration - 0.35;
    const target =
      (selectedClip && isInside(selectedClip) ? selectedClip : null) ||
      project.clips.find(isInside);
    if (!target) {
      showToast(
        locale === 'ar'
          ? 'حرّك المؤشر داخل منتصف إحدى اللقطات للتقسيم'
          : 'Move playhead inside a clip to split it'
      );
      return;
    }
    const leftDur = Number((t - target.start).toFixed(2));
    const rightDur = Number((target.duration - leftDur).toFixed(2));
    const newClip: VideoClip = {
      ...target,
      id: `clip-${Date.now()}`,
      start: Number(t.toFixed(2)),
      duration: rightDur,
      sourceIn: Number((target.sourceIn + leftDur).toFixed(2)),
      transitionIn: 'none',
    };
    commitProject((prev) => ({
      ...prev,
      clips: prev.clips
        .flatMap((c) => (c.id === target.id ? [{ ...c, duration: leftDur }, newClip] : [c]))
        .sort((a, b) => a.start - b.start),
    }));
    setSelectedClipId(newClip.id);
    showToast(locale === 'ar' ? 'تم تقسيم اللقطة عند المؤشر' : 'Split clip at playhead');
  }, [project.clips, selectedClip, commitProject, locale, showToast]);

  const handleAutoSplitForTransitions = useCallback((): string | null => {
    const track1 = project.clips
      .filter((c) => (c.track ?? 1) === 1)
      .sort((a, b) => a.start - b.start);
    if (track1.length >= 2) {
      return track1[1].id;
    }
    const base = track1[0];
    if (!base || base.duration < 0.8) {
      showToast(
        locale === 'ar'
          ? 'مدة الفيديو قصيرة جداً للتقسيم التلقائي'
          : 'Clip is too short to split automatically'
      );
      return null;
    }

    const t = timeRef.current;
    const playheadInside = t > base.start + 0.6 && t < base.start + base.duration - 0.6;
    const cutOffsets: number[] = [];

    if (playheadInside && base.duration < 6.5) {
      cutOffsets.push(Number((t - base.start).toFixed(2)));
    } else if (base.duration >= 6) {
      for (let off = 3; off < base.duration - 1.2; off += 3) {
        cutOffsets.push(Number(off.toFixed(2)));
      }
      if (cutOffsets.length === 0) {
        cutOffsets.push(Number((base.duration / 2).toFixed(2)));
      }
    } else {
      cutOffsets.push(Number((base.duration / 2).toFixed(2)));
    }

    const boundaries = [0, ...cutOffsets, Number(base.duration.toFixed(2))];
    const stamp = Date.now();
    const parts: VideoClip[] = [];
    for (let i = 0; i < boundaries.length - 1; i++) {
      const startOff = boundaries[i];
      const segDur = Number((boundaries[i + 1] - startOff).toFixed(2));
      if (segDur < 0.25) continue;
      parts.push({
        ...base,
        id: i === 0 ? base.id : `clip-${stamp}-${i}`,
        start: Number((base.start + startOff).toFixed(2)),
        duration: segDur,
        sourceIn: Number((base.sourceIn + startOff).toFixed(2)),
        transitionIn: i === 0 ? base.transitionIn : 'crossfade',
        transitionDuration: i === 0 ? base.transitionDuration : 0.6,
      });
    }

    if (parts.length < 2) return null;

    const overlays = project.clips.filter((c) => c.track === 2);
    commitProject((prev) => ({
      ...prev,
      clips: [...parts, ...overlays].sort((a, b) => a.start - b.start),
    }));
    const secondId = parts[1].id;
    setSelectedClipId(secondId);
    showToast(
      locale === 'ar'
        ? `تم تقسيم الفيديو إلى ${parts.length} لقطات — اختر انتقالك الآن`
        : `Split into ${parts.length} clips — choose your transition`
    );
    return secondId;
  }, [project.clips, commitProject, locale, showToast]);

  const handleDuplicate = useCallback(() => {
    if (!selectedClip) return;
    const newClip: VideoClip = {
      ...selectedClip,
      id: `clip-${Date.now()}`,
      start: Number((selectedClip.start + selectedClip.duration).toFixed(2)),
      transitionIn: 'crossfade',
    };
    commitProject((prev) => ({
      ...prev,
      clips: [...prev.clips, newClip].sort((a, b) => a.start - b.start),
    }));
    setSelectedClipId(newClip.id);
    showToast(locale === 'ar' ? 'تم تكرار اللقطة' : 'Duplicated clip');
  }, [selectedClip, commitProject, locale, showToast]);

  const handleDeleteClip = useCallback(() => {
    if (!selectedClip) return;
    const isTrack2 = selectedClip.track === 2;
    const hasTrack2Clips = project.clips.some((c) => c.track === 2);
    const deletedSrc = selectedClip.src;
    const resolvedDeletedSrc = resolveClipSourceUrl(selectedClip) || deletedSrc;

    const remainingProjectClips = project.clips.filter((c) => c.id !== selectedClip.id);
    const stillUsedInTimeline =
      remainingProjectClips.some(
        (c) =>
          c.src === deletedSrc ||
          resolveClipSourceUrl(c) === resolvedDeletedSrc
      ) ||
      project.audio.src === deletedSrc ||
      project.audio.src === resolvedDeletedSrc ||
      project.audio2?.src === deletedSrc ||
      project.audio2?.src === resolvedDeletedSrc;

    if (!stillUsedInTimeline) {
      const existingMedia =
        mediaMapRef.current.get(deletedSrc) || mediaMapRef.current.get(resolvedDeletedSrc);
      if (existingMedia instanceof HTMLVideoElement) {
        if (isProtectedMediaUrl(deletedSrc) || isProtectedMediaUrl(resolvedDeletedSrc)) {
          existingMedia.pause();
        } else {
          detachMediaElement(existingMedia);
          mediaMapRef.current.delete(deletedSrc);
          mediaMapRef.current.delete(resolvedDeletedSrc);
        }
      } else {
        mediaMapRef.current.delete(deletedSrc);
      }
      if (!assets.some((a) => a.src === deletedSrc) && !isProtectedMediaUrl(deletedSrc)) {
        safeRevokeBlobUrl(deletedSrc);
      }
    }

    commitProject((prev) => {
      if (isTrack2) {
        return {
          ...prev,
          clips: prev.clips.filter((c) => c.id !== selectedClip.id),
        };
      }
      const overlayClips = prev.clips.filter((c) => c.track === 2);
      const remaining = prev.clips
        .filter((c) => (c.track ?? 1) === 1 && c.id !== selectedClip.id)
        .sort((a, b) => a.start - b.start);
      // Keep remaining Track 1 clips in place when Track 2 exists so timeline sync stays intact
      if (overlayClips.length > 0) {
        return { ...prev, clips: [...remaining, ...overlayClips] };
      }
      let cursor = 0;
      const rippled = remaining.map((c) => {
        const next = { ...c, start: Number(cursor.toFixed(2)) };
        cursor += c.duration;
        return next;
      });
      return { ...prev, clips: rippled };
    });
    const nextSelected = project.clips.find((c) => c.id !== selectedClip.id)?.id ?? null;
    setSelectedClipId(nextSelected);
    showToast(
      isTrack2
        ? locale === 'ar'
          ? 'تم حذف اللقطة من المسار الثاني'
          : 'Removed overlay clip'
        : hasTrack2Clips
          ? locale === 'ar'
            ? 'تم حذف اللقطة من المسار الأول مع إبقاء المسار الثاني'
            : 'Deleted clip from Track 1, kept Track 2'
          : locale === 'ar'
            ? 'تم حذف اللقطة'
            : 'Deleted clip'
    );
  }, [selectedClip, project.clips, project.audio.src, project.audio2?.src, assets, commitProject, locale, showToast]);

  // Markers & Audio Analysis
  const handleAddMarker = useCallback(() => {
    const t = Number(timeRef.current.toFixed(2));
    const mk: TimelineMarker = {
      id: `mk-${Date.now()}`,
      time: t,
      label: `${locale === 'ar' ? 'علامة' : 'Marker'} ${project.markers.length + 1}`,
      kind: 'manual',
    };
    commitProject((prev) => ({ ...prev, markers: [...prev.markers, mk] }));
    showToast(locale === 'ar' ? 'تمت إضافة علامة زمنية' : 'Marker added');
  }, [project.markers.length, commitProject, locale, showToast]);

  const handleRemoveMarker = useCallback(
    (id: string) => {
      commitProject((prev) => ({ ...prev, markers: prev.markers.filter((m) => m.id !== id) }));
    },
    [commitProject]
  );

  const handleDetectBeats = useCallback(async () => {
    if (project.audio.src) {
      try {
        const result = await analyzeAudioBuffer(project.audio.src, 108);
        const beatMarkers: TimelineMarker[] = result.beatTimes.slice(0, 24).map((t, i) => ({
          id: `beat-${Date.now()}-${i}`,
          time: t,
          label: `${locale === 'ar' ? 'إيقاع' : 'Beat'} ${i + 1}`,
          kind: 'beat',
        }));
        commitProject((prev) => ({
          ...prev,
          audio: { ...prev.audio, peaks: result.peaks },
          markers: [...prev.markers.filter((m) => m.kind !== 'beat'), ...beatMarkers],
        }));
        showToast(
          locale === 'ar'
            ? `تم رصد ${beatMarkers.length} نبضة إيقاعية`
            : `Detected ${beatMarkers.length} beat markers`
        );
        return;
      } catch {
        // fallback to peak detection
      }
    }
    const beats = detectBeatMarkersFromPeaks(
      project.audio.peaks,
      duration,
      locale === 'ar' ? 'إيقاع' : 'Beat'
    );
    commitProject((prev) => ({
      ...prev,
      markers: [...prev.markers.filter((m) => m.kind !== 'beat'), ...beats],
    }));
    showToast(
      locale === 'ar'
        ? `تم رصد ${beats.length} علامة إيقاع تلقائياً`
        : `Placed ${beats.length} beat markers`
    );
  }, [project.audio.src, project.audio.peaks, duration, commitProject, locale, showToast]);

  const handleDetectSilence = useCallback(async () => {
    if (project.audio.src) {
      try {
        const result = await analyzeAudioBuffer(project.audio.src, 108);
        const silenceMarkers: TimelineMarker[] = result.silences.map((s, i) => ({
          id: `sil-${Date.now()}-${i}`,
          time: s.start,
          label: `${locale === 'ar' ? 'صمت' : 'Silence'} ${i + 1}`,
          kind: 'silence',
        }));
        commitProject((prev) => ({
          ...prev,
          markers: [...prev.markers.filter((m) => m.kind !== 'silence'), ...silenceMarkers],
        }));
        showToast(
          silenceMarkers.length > 0
            ? locale === 'ar'
              ? `تم تحديد ${silenceMarkers.length} فترة صمت`
              : `Found ${silenceMarkers.length} silence regions`
            : locale === 'ar'
              ? 'لم يتم العثور على فترات صمت طويلة'
              : 'No long silence regions found'
        );
        return;
      } catch {
        // fallback below
      }
    }
    const quiet = project.audio.peaks
      .map((p, idx) => ({ p, t: Number(((idx / project.audio.peaks.length) * duration).toFixed(2)) }))
      .filter((x) => x.p < 0.28)
      .slice(0, 4);
    const silenceMarkers: TimelineMarker[] = quiet.map((q, i) => ({
      id: `sil-${Date.now()}-${i}`,
      time: q.t,
      label: `${locale === 'ar' ? 'هدوء' : 'Quiet'} ${i + 1}`,
      kind: 'silence',
    }));
    commitProject((prev) => ({
      ...prev,
      markers: [...prev.markers.filter((m) => m.kind !== 'silence'), ...silenceMarkers],
    }));
    showToast(
      locale === 'ar'
        ? `تم تحديد ${silenceMarkers.length} نقطة هدوء صوتي`
        : `Marked ${silenceMarkers.length} quiet spots`
    );
  }, [project.audio.src, project.audio.peaks, duration, commitProject, locale, showToast]);

  // EditFast-style One-Click Smart Cut Silence & Gap Removal
  const handleSmartCutSilence = useCallback(async () => {
    if (project.clips.length === 0) return;

    let silenceSeconds = 0;
    if (project.audio.src) {
      try {
        const analysis = await analyzeAudioBuffer(project.audio.src, 108);
        silenceSeconds = analysis.silences.reduce((sum, s) => sum + (s.end - s.start), 0);
      } catch {
        silenceSeconds = 0;
      }
    }

    const overlayClips = project.clips.filter((c) => c.track === 2);
    const sorted = project.clips
      .filter((c) => (c.track ?? 1) === 1)
      .sort((a, b) => a.start - b.start);
    const prevTotal = sorted.reduce((m, c) => Math.max(m, c.start + c.duration), 0);

    // Close all dead-air gaps between primary clips and gently tighten pauses on longer clips
    let cursor = 0;
    let totalSaved = 0;
    const avgTrimRatio = silenceSeconds > 0.6 ? Math.min(0.28, silenceSeconds / Math.max(2, prevTotal)) : 0.1;

    const tightenedClips = sorted.map((clip) => {
      const gap = Math.max(0, clip.start - cursor);
      const minKeep = Math.min(clip.duration, 1.8);
      const nextDur = Number(
        Math.max(minKeep, clip.duration * (1 - avgTrimRatio)).toFixed(2)
      );
      totalSaved += gap + Math.max(0, clip.duration - nextDur);
      const updated = {
        ...clip,
        start: Number(cursor.toFixed(2)),
        duration: nextDur,
      };
      cursor += nextDur;
      return updated;
    });

    const newTotal = Math.max(1, cursor);
    const scaleFactor = newTotal / Math.max(1, prevTotal);
    const adjustedCaptions = project.captions.map((cap) => {
      const start = Number((cap.start * scaleFactor).toFixed(2));
      const end = Number(Math.max(start + 0.6, Math.min(newTotal, cap.end * scaleFactor)).toFixed(2));
      return { ...cap, start, end };
    });

    commitProject((prev) => ({
      ...prev,
      clips: [...tightenedClips, ...overlayClips],
      captions: adjustedCaptions,
      markers: prev.markers.filter((m) => m.kind !== 'silence'),
    }));
    setCurrentTime(0);
    timeRef.current = 0;
    showToast(
      locale === 'ar'
        ? `تم قص الصمت والفراغات تلقائياً (اختُصر ${totalSaved.toFixed(1)} ثانية)`
        : `Smart cut removed ${totalSaved.toFixed(1)}s of pauses & gaps`
    );
  }, [project.clips, project.captions, project.audio.src, commitProject, locale, showToast]);

  const handleAutoColor = useCallback(() => {
    if (!selectedClip || !canvasRef.current) return;
    const autoPatch = computeAutoColorBalance(canvasRef.current);
    const cinePreset = getColorFilterPreset('cinematic');
    commitProject((prev) => ({
      ...prev,
      clips: prev.clips.map((c) =>
        c.id === selectedClip.id
          ? {
              ...c,
              colorFilter: 'cinematic',
              grade: {
                ...c.grade,
                ...cinePreset.values,
                ...autoPatch,
                contrast: Math.max(18, autoPatch.contrast ?? 18),
                saturation: Math.max(20, autoPatch.saturation ?? 20),
                lutId: 'cinema-amber',
              },
            }
          : c
      ),
    }));
    showToast(
      locale === 'ar'
        ? 'تم تطبيق تنسيق الألوان السينمائي تلقائياً'
        : 'Applied cinematic auto color grade'
    );
  }, [selectedClip, commitProject, locale, showToast]);

  const handleApplyColorFilter = useCallback(
    (filterId: ColorFilterId, applyAll = true) => {
      const preset = getColorFilterPreset(filterId);
      commitProject((prev) => ({
        ...prev,
        clips: prev.clips.map((c) => {
          if (!applyAll && selectedClip && c.id !== selectedClip.id) return c;
          return {
            ...c,
            colorFilter: filterId,
            grade: {
              ...DEFAULT_GRADE,
              ...preset.values,
              lutId: preset.lutId,
            },
          };
        }),
      }));
    },
    [commitProject, selectedClip]
  );

  // Capture clean current frame (JPEG base64) for AI Smart Color Director
  const handleCaptureFrameBase64 = useCallback((): string | null => {
    const off = document.createElement('canvas');
    off.width = 640;
    off.height = 360;
    const ctx = off.getContext('2d');
    if (!ctx) return null;
    renderProjectFrame(ctx, project, timeRef.current, {
      mediaMap: mediaMapRef.current,
      showSafeZone: false,
      compareSplit: null,
    });
    try {
      return off.toDataURL('image/jpeg', 0.8);
    } catch {
      return null;
    }
  }, [project]);

  // Apply AI Voiceover directly onto Timeline Audio Track
  const handleApplyVoiceover = useCallback(
    async (audioUrl: string, label: string) => {
      let peaks = project.audio.peaks;
      let dur = duration;
      try {
        const analysis = await analyzeAudioBuffer(audioUrl, 108);
        peaks = analysis.peaks;
        dur = Math.max(2, Number(analysis.duration.toFixed(2)));
      } catch {
        // fallback if decoding fails
      }
      commitProject((prev) => ({
        ...prev,
        audio: {
          ...prev.audio,
          name: label,
          src: audioUrl,
          isAmbientSynth: false,
          start: 0,
          duration: dur,
          volume: 0.9,
          muted: false,
          peaks,
        },
      }));
      setActiveTab('editor');
      showToast(
        locale === 'ar'
          ? 'تم إدراج التعليق الصوتي على المخطط الزمني'
          : 'AI voiceover added to timeline'
      );
    },
    [project.audio.peaks, duration, commitProject, locale, showToast]
  );

  // Apply AI Color Grade to selected clip
  const handleApplyAiGrade = useCallback(
    (patch: Partial<ColorGrade>, note: string) => {
      if (!selectedClip) return;
      commitProject((prev) => ({
        ...prev,
        clips: prev.clips.map((c) =>
          c.id === selectedClip.id ? { ...c, grade: { ...c.grade, ...patch, lutId: 'custom' } } : c
        ),
      }));
      setActiveTab('editor');
      setInspectorTab('color');
      showToast(note || (locale === 'ar' ? 'تم تطبيق التلوين الذكي' : 'Applied AI color grade'));
    },
    [selectedClip, commitProject, locale, showToast]
  );

  // One-click AI Auto-Montage execution (cuts real silences, Reels captions, motion/zoom/transitions/color, clean audio + real music bed + optional voiceover)
  const handleApplyAutoEdit = useCallback(
    async (
      plan: AutoEditPlan,
      features: AutoEditFeatures,
      voiceover?: { audioBase64: string; mimeType: string; script: string },
      pacing: 'fast' | 'medium' | 'cinematic' = 'fast',
      detectedSilences: SilenceRegion[] = []
    ) => {
      const validTransitions: TransitionType[] = [
        'none',
        'crossfade',
        'dip-black',
        'dip-white',
        'wipe-right',
        'wipe-up',
        'zoom-in',
        'slide-left',
        'whip-right',
        'whip-left',
      ];
      const crispTransitions: TransitionType[] = [
        'zoom-in',
        'whip-right',
        'crossfade',
        'whip-left',
        'wipe-right',
        'slide-left',
        'dip-black',
      ];
      const validRamps: SpeedRampId[] = [
        'normal',
        'slow-mo',
        'hyper',
        'flash-in',
        'hero-slow',
        'ease-out',
        'montage',
      ];
      const defaultRamps: SpeedRampId[] =
        pacing === 'fast'
          ? ['flash-in', 'montage', 'hyper']
          : pacing === 'cinematic'
            ? ['hero-slow', 'slow-mo', 'ease-out']
            : ['ease-out', 'hero-slow', 'normal'];
      const validStyles: CaptionStyleId[] = [
        'word-pop',
        'editorial-news',
        'bold-pop',
        'neon-green',
        'modern-pill',
        'white-pill',
        'neon-glow',
        'luxury-gold',
        'breaking-red',
        'cyan-glow',
        'cinema',
        'bold-stroke',
        'fire-gradient',
        'frosted-glass',
        'lower-third',
        'minimal',
      ];
      const clamp = (n: unknown, min: number, max: number, fallback: number) => {
        const val = Number(n);
        return Number.isFinite(val) ? Math.max(min, Math.min(max, val)) : fallback;
      };

      // 1) IMMEDIATELY wipe all previous template layers (captions, transitions, extra cuts, music/SFX, grades, zooms)
      // while KEEPING the original master video file, URL, and single <video> element loaded in memory!
      const resetInfo = resetTemplateLayersOnly({
        commitState: false,
        preservePrimaryAudioIfExternal: true,
      });
      const {
        fullClip,
        masterVideoEntry,
        preservedMasterUrl,
        preservedMasterId,
        hasExternalAudio: resetHasExternalAudio,
        audioMatchesPrimaryVideo: resetAudioMatchesVideo,
        cleanAudioTrack,
      } = resetInfo;

      // Always rebuild Track 1 from the ONE single contiguous original video clip when a video exists,
      // so repeated template switches or AI re-edits NEVER pile slices/transitions/grades on top of old ones!
      const rawTrack1Clips = project.clips.filter((c) => (c.track ?? 1) === 1);
      const overlayClips: VideoClip[] = [];
      let track1Clips: VideoClip[] = fullClip
        ? [fullClip]
        : rawTrack1Clips.map((c) => ({
            ...c,
            transitionIn: 'none' as TransitionType,
            grade: { ...DEFAULT_GRADE },
            motion: { ...DEFAULT_MOTION },
            chromaKey: { ...DEFAULT_CHROMA },
          }));

      if (track1Clips.length === 0 && masterVideoEntry && preservedMasterUrl) {
        const restoredDur = Math.max(2, resetInfo.preservedMasterDuration || 5);
        track1Clips = [
          {
            id: `clip-restored-${Date.now()}`,
            assetId: preservedMasterId || masterVideoEntry.mediaId,
            mediaId: preservedMasterId || masterVideoEntry.mediaId,
            sourceUrl: preservedMasterUrl,
            name: masterVideoEntry.name || project.title,
            kind: 'video',
            src: preservedMasterUrl,
            start: 0,
            duration: restoredDur,
            sourceIn: 0,
            sourceDuration: restoredDur,
            opacity: 1,
            blendMode: 'source-over',
            transitionIn: 'none',
            transitionDuration: 0.45,
            grade: { ...DEFAULT_GRADE },
            chromaKey: { ...DEFAULT_CHROMA },
            motion: { ...DEFAULT_MOTION },
            volume: 1,
            muted: false,
            track: 1,
          },
        ];
      }

      const existingMap = new Map<string, VideoClip>(track1Clips.map((c) => [c.id, c]));
      const orderedIds: string[] = [];
      const editMap = new Map<string, NonNullable<AutoEditPlan['clipEdits']>[number]>();
      (plan.clipEdits || []).forEach((edit) => {
        if (existingMap.has(edit.clipId) && !editMap.has(edit.clipId)) {
          orderedIds.push(edit.clipId);
          editMap.set(edit.clipId, edit);
        }
      });
      track1Clips.forEach((c) => {
        if (!editMap.has(c.id)) orderedIds.push(c.id);
      });

      const maxSegs = pacing === 'fast' ? 16 : pacing === 'cinematic' ? 9 : 12;
      const targetSegDur = pacing === 'fast' ? 2.8 : pacing === 'cinematic' ? 5.0 : 3.8;
      const splitThreshold = pacing === 'fast' ? 4.8 : pacing === 'cinematic' ? 8.0 : 6.2;
      const trDefaultDur = pacing === 'fast' ? 0.34 : pacing === 'cinematic' ? 0.65 : 0.48;
      const canAutoSplit =
        features.autoPacing ||
        features.autoTransitions ||
        features.autoMotion ||
        features.autoCutSilence;

      // Check if Track 1 audio is an EXTERNAL file vs embedded audio from the primary video clip
      const hasExistingRealAudio = resetHasExternalAudio || resetAudioMatchesVideo;
      const audioMatchesPrimaryVideo = resetAudioMatchesVideo;
      const hasExternalAudio = resetHasExternalAudio;
      // Allow real silence cutting on imported videos whose audio plays natively through the shared <video> decoder!
      const allowTimelineSilenceCut = features.autoCutSilence && !hasExternalAudio;

      // Expand any long video clip into crisp dynamic scenes across its REAL sourceDuration
      const expanded: { clip: VideoClip; edit?: NonNullable<AutoEditPlan['clipEdits']>[number]; segSourceIn: number; segDur: number }[] = [];
      for (const id of orderedIds) {
        const clip = existingMap.get(id)!;
        const edit = editMap.get(id);
        const fullSourceDur = Math.max(clip.duration, clip.sourceDuration || clip.duration);

        if (clip.kind === 'video' && allowTimelineSilenceCut && detectedSilences.length > 0 && orderedIds.indexOf(id) === 0 && clip.duration >= 4) {
          // Cut out REAL detected silence intervals while keeping all spoken moments
          const clipEnd = (clip.sourceIn || 0) + clip.duration;
          let pos = clip.sourceIn || 0;
          const voicedRanges: { start: number; dur: number }[] = [];
          const sortedSil = [...detectedSilences]
            .filter((s) => s.end > pos + 0.1 && s.start < clipEnd - 0.1 && s.end - s.start >= 0.55)
            .sort((a, b) => a.start - b.start);

          for (const sil of sortedSil) {
            const segEnd = Math.max(pos, Math.min(clipEnd, sil.start + 0.08));
            if (segEnd - pos >= 0.8) {
              voicedRanges.push({ start: pos, dur: segEnd - pos });
            }
            pos = Math.max(pos, sil.end - 0.06);
          }
          if (clipEnd - pos >= 0.8) {
            voicedRanges.push({ start: pos, dur: clipEnd - pos });
          }

          // Sub-split any long continuous speaking block so the camera still gets dynamic zoom cuts!
          const dynamicRanges: { start: number; dur: number }[] = [];
          for (const vr of voicedRanges) {
            if (canAutoSplit && vr.dur > targetSegDur * 1.75) {
              const parts = Math.max(2, Math.round(vr.dur / targetSegDur));
              const partDur = vr.dur / parts;
              for (let p = 0; p < parts; p++) {
                dynamicRanges.push({
                  start: vr.start + p * partDur,
                  dur: partDur,
                });
              }
            } else {
              dynamicRanges.push(vr);
            }
          }

          if (dynamicRanges.length >= 2) {
            dynamicRanges.slice(0, maxSegs).forEach((vr) => {
              expanded.push({
                clip,
                edit,
                segSourceIn: Number(vr.start.toFixed(2)),
                segDur: Number(Math.max(1.2, vr.dur).toFixed(2)),
              });
            });
            continue;
          }
        }

        if (clip.kind === 'video' && canAutoSplit && clip.duration >= splitThreshold) {
          const segCount = Math.min(maxSegs, Math.max(3, Math.round(clip.duration / targetSegDur)));
          // Keep fallback dynamic splits strictly continuous (zero artificial gaps) so <video> never seeks/stutters
          const silenceTrim = 0;
          const totalGap = silenceTrim * (segCount - 1);
          const usableTotal = Math.max(segCount * 1.6, clip.duration - totalGap);
          const segDur = Number((usableTotal / segCount).toFixed(2));
          let srcCursor = clip.sourceIn || 0;

          for (let s = 0; s < segCount; s++) {
            const safeSrcIn = Math.max(0, Math.min(fullSourceDur - Math.min(fullSourceDur, segDur), srcCursor));
            expanded.push({
              clip,
              edit,
              segSourceIn: Number(safeSrcIn.toFixed(2)),
              segDur: Number(Math.max(1.4, segDur).toFixed(2)),
            });
            srcCursor += segDur + silenceTrim;
          }
        } else {
          const rawDur =
            features.autoPacing && clip.kind === 'image' && edit?.duration
              ? clamp(edit.duration, 2.0, 8.0, clip.duration)
              : features.autoPacing && clip.kind === 'video' && edit?.duration && clip.duration <= 8
                ? clamp(edit.duration, 2.0, Math.max(2.0, clip.duration), clip.duration)
                : clip.duration;
          const nextDur = allowTimelineSilenceCut
            ? Number(Math.max(1.6, rawDur * 0.92).toFixed(2))
            : Number(Math.max(1.6, rawDur).toFixed(2));
          expanded.push({
            clip,
            edit,
            segSourceIn: clip.sourceIn || 0,
            segDur: nextDur,
          });
        }
      }

      const isEditorialNews = Boolean(
        features.editorialNewsMode || features.captionStyle === 'editorial-news'
      );
      const editorialTransitions: TransitionType[] = ['crossfade', 'whip-right', 'crossfade', 'whip-left'];

      const stamp = Date.now();
      let cursor = 0;
      const updatedTrack1: VideoClip[] = expanded.map(({ clip, edit, segSourceIn, segDur }, idx) => {
        const aiTransition =
          edit?.transitionIn && edit.transitionIn !== 'none' && validTransitions.includes(edit.transitionIn)
            ? edit.transitionIn
            : null;
        const preferredTr =
          features.transitionStyle &&
          features.transitionStyle !== 'none' &&
          validTransitions.includes(features.transitionStyle)
            ? features.transitionStyle
            : null;
        const transitionIn: TransitionType = isEditorialNews
          ? idx === 0
            ? 'none'
            : idx === 1 && preferredTr
              ? preferredTr
              : editorialTransitions[(idx - 1) % editorialTransitions.length]
          : features.autoTransitions && idx > 0
            ? preferredTr && (idx % 2 === 1 || idx === 1)
              ? preferredTr
              : idx === 1 && aiTransition
                ? aiTransition
                : crispTransitions[idx % crispTransitions.length]
            : idx === 0
              ? 'none'
              : clip.transitionIn;
        const transitionDuration = isEditorialNews
          ? transitionIn === 'crossfade'
            ? 0.45
            : 0.34
          : features.autoTransitions
            ? Number(clamp(edit?.transitionDuration, 0.25, 1.0, trDefaultDur).toFixed(2))
            : clip.transitionDuration;

        // Assign genuine 60fps Ken Burns camera motion presets automatically across clips
        const validMotionEffects: MotionEffectId[] = [
          'zoom-in',
          'zoom-out',
          'punch-zoom',
          'pan-left',
          'pan-right',
          'handheld',
        ];
        const pacingMotionCycle: MotionEffectId[] =
          pacing === 'fast'
            ? ['punch-zoom', 'zoom-in', 'handheld', 'zoom-out', 'pan-right', 'pan-left']
            : pacing === 'cinematic'
              ? ['zoom-in', 'pan-right', 'zoom-out', 'pan-left']
              : ['zoom-in', 'zoom-out', 'punch-zoom', 'pan-right', 'pan-left'];
        const aiMotionEffect =
          edit?.motionEffect && validMotionEffects.includes(edit.motionEffect)
            ? edit.motionEffect
            : null;
        const chosenMotionEffect: MotionEffectId = isEditorialNews
          ? 'none'
          : features.autoMotion
            ? idx === 0 && aiMotionEffect
              ? aiMotionEffect
              : pacingMotionCycle[idx % pacingMotionCycle.length]
            : 'none';
        const zoomInScene = idx % 2 === 0;
        const rawPanStart = Number(edit?.panXStart);
        const rawPanEnd = Number(edit?.panXEnd);
        const hasRealPan = Number.isFinite(rawPanStart) && Math.abs(rawPanStart) >= 2 && Math.abs(rawPanEnd) >= 2;
        const motion = features.autoMotion && !isEditorialNews
          ? {
              ...clip.motion,
              speed: 1, // Keep native 1x decoding smooth & audio-synced
              motionEffect: chosenMotionEffect,
              motionIntensity: pacing === 'fast' ? 1.1 : pacing === 'cinematic' ? 0.9 : 1.0,
              scaleStart: zoomInScene ? 1.0 : 1.25,
              scaleEnd: zoomInScene ? 1.25 : 1.0,
              panXStart: hasRealPan
                ? Math.round(clamp(rawPanStart, -8, 8, zoomInScene ? -5 : 5))
                : zoomInScene
                  ? -5
                  : 5,
              panXEnd: hasRealPan
                ? Math.round(clamp(rawPanEnd, -8, 8, zoomInScene ? 5 : -5))
                : zoomInScene
                  ? 5
                  : -5,
              panYStart: zoomInScene ? 0 : -2,
              panYEnd: zoomInScene ? -2 : 1,
              speedRamp:
                idx === 0 && edit?.speedRamp && validRamps.includes(edit.speedRamp)
                  ? edit.speedRamp
                  : defaultRamps[idx % defaultRamps.length],
            }
          : {
              ...clip.motion,
              motionEffect: 'none' as MotionEffectId,
              scaleStart: 1,
              scaleEnd: 1,
              panXStart: 0,
              panXEnd: 0,
              panYStart: 0,
              panYEnd: 0,
            };

        const presetLutMeta =
          features.colorLut && features.colorLut !== 'none'
            ? LUT_PRESETS.find((l) => l.id === features.colorLut)
            : undefined;

        const mappedColorFilter: ColorFilterId = features.autoColor
          ? features.colorFilter && features.colorFilter !== 'natural'
            ? features.colorFilter
            : presetLutMeta
              ? (() => {
                  const m = mapLutToColorFilter(presetLutMeta.id);
                  return m === 'natural' ? 'cinematic' : m;
                })()
              : 'cinematic'
          : clip.colorFilter || 'natural';

        const activeFilterPreset =
          mappedColorFilter !== 'natural' ? getColorFilterPreset(mappedColorFilter) : null;

        const grade = features.autoColor
          ? activeFilterPreset
            ? {
                ...clip.grade,
                ...DEFAULT_GRADE,
                ...(presetLutMeta ? presetLutMeta.values : {}),
                ...activeFilterPreset.values,
                lutId: presetLutMeta?.id || activeFilterPreset.lutId || 'cinema-amber',
              }
            : {
                ...clip.grade,
                ...DEFAULT_GRADE,
                exposure: Math.round(clamp(edit?.exposure, -10, 18, 6)),
                contrast: Math.round(clamp(edit?.contrast, 18, 36, 22)),
                saturation: Math.round(clamp(edit?.saturation, 18, 38, 24)),
                temperature: Math.round(clamp(edit?.temperature, -20, 26, 12)),
                fade: Math.round(clamp(edit?.fade, 0, 12, 4)),
                vignette: Math.round(clamp(edit?.vignette, 16, 36, 22)),
                lutId: 'cinema-amber',
              }
          : clip.grade;

        const resolvedEntry = clip.kind === 'video' ? resolveClipMediaEntry(clip) || masterVideoEntry : undefined;
        const resolvedUrl =
          clip.kind === 'video'
            ? resolvedEntry?.blobUrl || clip.sourceUrl || clip.src || preservedMasterUrl
            : clip.src;
        const resolvedMediaId =
          clip.kind === 'video'
            ? clip.mediaId || resolvedEntry?.mediaId || preservedMasterId || clip.assetId
            : clip.mediaId || clip.assetId;

        const outClip: VideoClip = {
          ...clip,
          id: expanded.length > track1Clips.length ? `ai-scene-${stamp}-${idx}` : clip.id,
          assetId: clip.assetId || resolvedMediaId,
          mediaId: resolvedMediaId,
          sourceUrl: resolvedUrl,
          src: resolvedUrl,
          start: Number(cursor.toFixed(2)),
          duration: segDur,
          sourceIn: segSourceIn,
          sourceDuration: Math.max(
            clip.sourceDuration || clip.duration,
            resolvedEntry?.duration || 0,
            segSourceIn + segDur
          ),
          transitionIn,
          transitionDuration,
          motion,
          grade,
          colorFilter: mappedColorFilter,
          track: 1,
        };
        cursor += segDur;
        return outClip;
      });

      const totalLen = Math.max(2, Number(cursor.toFixed(2)));
      const ctaDur = features.addCtaCard ? Math.min(2.0, totalLen * 0.3) : 0;

      // Use ONLY real transcribed spoken captions — never invent fake editing-feature captions!
      const rawCaptions =
        (features.autoCaptions || features.wordByWord) && Array.isArray(plan.captions)
          ? plan.captions.filter((c) => c && typeof c.text === 'string' && c.text.trim())
          : [];

      // When Gemini 2.5 Flash already transcribed the post-cut stitched audio (plan.captionsAlreadyPostCut),
      // its timestamps already match 0.00s..totalLen 1:1 with ZERO drift!
      // Otherwise map source timestamps piecewise through clip.sourceIn and skip removed silence gaps.
      const primarySrcName = updatedTrack1[0]?.src || '';
      const mapSourceTimeToTimeline = (srcT: number): number | null => {
        if (plan.captionsAlreadyPostCut || hasExternalAudio || !primarySrcName) return srcT;
        const matchingClips = updatedTrack1.filter((c) => c.src === primarySrcName);
        if (!matchingClips.length) return srcT;
        for (const c of matchingClips) {
          const sIn = c.sourceIn || 0;
          const sOut = sIn + c.duration;
          if (srcT >= sIn && srcT <= sOut) {
            return c.start + (srcT - sIn);
          }
          if (srcT < sIn) {
            // Fell strictly inside a deleted silence interval
            return null;
          }
        }
        return null;
      };

      const maxCaptionEnd = totalLen;
      const rawBaseCaptions: CaptionItem[] =
        rawCaptions.length > 0
          ? rawCaptions
              .map((c, i): CaptionItem | null => {
                const hasRealTiming =
                  typeof c.start === 'number' && typeof c.end === 'number' && c.end > c.start + 0.08;
                let mappedStart: number | null = hasRealTiming
                  ? mapSourceTimeToTimeline(c.start)
                  : (i * maxCaptionEnd) / rawCaptions.length;
                let mappedEnd: number | null = hasRealTiming
                  ? mapSourceTimeToTimeline(c.end)
                  : ((i + 1) * maxCaptionEnd) / rawCaptions.length - 0.05;

                // If one boundary landed in a deleted silence gap, clamp to the nearest kept clip edge
                if (hasRealTiming && mappedStart === null && mappedEnd !== null) {
                  mappedStart = Math.max(0, mappedEnd - 0.65);
                } else if (hasRealTiming && mappedEnd === null && mappedStart !== null) {
                  mappedEnd = Math.min(maxCaptionEnd, mappedStart + 0.85);
                }
                if (mappedStart === null || mappedEnd === null) return null;
                const start = Number(Math.max(0, Math.min(maxCaptionEnd - 0.2, mappedStart)).toFixed(3));
                const end = Number(Math.max(start + 0.24, Math.min(maxCaptionEnd, mappedEnd)).toFixed(3));
                const resolvedStyle = (
                  isEditorialNews
                    ? 'editorial-news'
                    : features.captionStyle && features.captionStyle !== 'auto'
                      ? features.captionStyle
                      : c.style && validStyles.includes(c.style)
                        ? c.style
                        : features.wordByWord
                          ? 'bold-pop'
                          : 'cinema'
                ) as CaptionStyleId;
                const styleMeta = CAPTION_STYLES.find((s) => s.id === resolvedStyle);
                const resolvedHighlight = isEditorialNews
                  ? features.captionHighlight &&
                    features.captionHighlight !== '#FF3B30' &&
                    features.captionHighlight !== '#EF4444'
                    ? features.captionHighlight
                    : '#FF2D55'
                  : c.highlightColor ||
                    (features.captionStyle && features.captionStyle !== 'auto'
                      ? features.captionHighlight
                      : undefined) ||
                    (features.wordByWord ? '#E2C275' : styleMeta?.defaultHighlight || '#E2C275');
                const resolvedColor =
                  features.captionColor || styleMeta?.defaultColor || '#FFFFFF';
                const cleanedText = isEditorialNews
                  ? normalizeEditorialNumbersInText(c.text.trim())
                  : c.text.trim();
                return {
                  id: `ai-cap-${stamp}-${i}`,
                  text: cleanedText,
                  start,
                  end,
                  style: resolvedStyle,
                  positionY: isEditorialNews ? 23 : 82,
                  fontScale: 1,
                  fontFamily: isEditorialNews ? 'Cairo' : undefined,
                  color: resolvedColor,
                  highlightColor: resolvedHighlight,
                  ...(features.captionAnimation
                    ? { animationId: features.captionAnimation }
                    : isEditorialNews
                      ? { animationId: 'news-ticker' as TextAnimationId }
                      : styleMeta?.defaultAnimation
                        ? { animationId: styleMeta.defaultAnimation }
                        : {}),
                };
              })
              .filter((c): c is CaptionItem => Boolean(c && c.end > c.start + 0.05))
          : [];

      // Strict max 3 words guard per spoken caption slice (never modifies neighboring timestamps)
      const baseCaptions: CaptionItem[] = [];
      for (const item of rawBaseCaptions) {
        const words = item.text.trim().split(/\s+/).filter(Boolean);
        if (words.length <= 3) {
          baseCaptions.push({ ...item, text: words.join(' ') });
        } else {
          const chunkCount = Math.ceil(words.length / 3);
          const baseSz = Math.floor(words.length / chunkCount);
          const rem = words.length % chunkCount;
          const chunks: string[][] = [];
          let wc = 0;
          for (let ci = 0; ci < chunkCount; ci++) {
            const sz = baseSz + (ci < rem ? 1 : 0);
            chunks.push(words.slice(wc, wc + sz));
            wc += sz;
          }
          const weights = chunks.map((ch) => Math.max(1, ch.join(' ').length));
          const totalW = weights.reduce((s, v) => s + v, 0);
          const span = Math.max(0.05, item.end - item.start);
          let cumW = 0;
          chunks.forEach((ch, ci) => {
            const cStart = Number((item.start + (cumW / totalW) * span).toFixed(3));
            cumW += weights[ci];
            const isLast = ci === chunks.length - 1;
            const cEnd = Number((isLast ? item.end : item.start + (cumW / totalW) * span).toFixed(3));
            baseCaptions.push({
              ...item,
              id: ci === 0 ? item.id : `${item.id}-s${ci}`,
              text: ch.join(' '),
              start: cStart,
              end: Math.max(Number((cStart + 0.05).toFixed(3)), cEnd),
            });
          });
        }
      }

      // Keep captions strictly non-overlapping after mapping without shifting starts early
      for (let i = 1; i < baseCaptions.length; i++) {
        const prev = baseCaptions[i - 1];
        const cur = baseCaptions[i];
        if (prev.end > cur.start) {
          prev.end = Number(Math.max(prev.start + 0.05, cur.start).toFixed(3));
        }
      }

      const nextCaptions: CaptionItem[] = [
        ...extendCaptionItemsForSinging(
          mergeCaptionItemsIntoThreeWords(baseCaptions, 1.5, 3),
          totalLen
        ),
      ];

      // Auto Title Hook during the first ~2 seconds:
      // Skip when Editorial News Style is active (uses upper subtitle zone) or when no real speech captions exist (no hallucinated text on silent/music clips)
      if (features.autoCaptions && !isEditorialNews && rawCaptions.length > 0) {
        const rawHook =
          (plan.hookTitle && plan.hookTitle.trim()) ||
          (plan.transcript
            ? plan.transcript.trim().split(/\s+/).filter(Boolean).slice(0, 5).join(' ')
            : '') ||
          (project.title && project.title !== 'مشروع جديد' && project.title !== 'Untitled Project'
            ? project.title.trim()
            : '') ||
          (locale === 'ar' ? 'اكتشف التفاصيل ✨' : 'Watch This ✨');
        const hookText = rawHook.length > 38 ? `${rawHook.slice(0, 36).trim()}…` : rawHook;
        nextCaptions.unshift({
          id: `ai-hook-${stamp}`,
          text: hookText,
          start: 0.05,
          end: Number(Math.min(2.2, totalLen * 0.45).toFixed(2)),
          style: 'luxury-gold',
          positionY: 20,
          fontScale: 1.06,
          color: '#FFFFFF',
          highlightColor: '#E2C275',
          animationId: 'pop',
        });
      }

      // Dark & gold Outro CTA card during the final ~2 seconds (never inject during silent closing outro of Editorial News Style)
      if (features.addCtaCard && !isEditorialNews) {
        nextCaptions.push({
          id: `ai-cta-${stamp}`,
          text: locale === 'ar' ? 'تابعنا للمزيد ✨' : 'Follow for More ✨',
          start: Number(Math.max(0, totalLen - ctaDur).toFixed(2)),
          end: totalLen,
          style: 'luxury-gold',
          positionY: 50,
          fontScale: 1.04,
          color: '#FFFFFF',
          highlightColor: '#E2C275',
          animationId: 'pop',
        });
      }

      // Place markers right on each real scene cut when auto-splitting, otherwise clamp AI markers
      const nextMarkers: TimelineMarker[] = features.autoMarkers
        ? updatedTrack1.length > 1
          ? updatedTrack1.map((c, i) => ({
              id: `ai-mk-${stamp}-${i}`,
              time: c.start,
              label:
                (Array.isArray(plan.markers) && plan.markers[i]?.label) ||
                (locale === 'ar' ? `مشهد ${i + 1}` : `Scene ${i + 1}`),
              kind: 'beat',
            }))
          : Array.isArray(plan.markers) && plan.markers.length > 0
            ? plan.markers.map((m, i) => ({
                id: `ai-mk-${stamp}-${i}`,
                time: Number(clamp(m.time, 0, totalLen, i * 2).toFixed(2)),
                label: m.label || (locale === 'ar' ? 'مشهد' : 'Beat'),
                kind: 'beat',
              }))
            : project.markers
        : project.markers;

      // Always start audio tracks clean from resetTemplateLayersOnly (no leftover audio2 music beds from previous templates!)
      let nextAudio: AudioTrackState = cleanAudioTrack;
      let nextAudio2: AudioTrackState | null = null;
      let nextPrimaryAudioVisible = true;
      let addedVoiceover = false;
      let addedMusic = false;

      if (hasExistingRealAudio) {
        nextAudio = {
          ...cleanAudioTrack,
          duration: Math.min(cleanAudioTrack.duration || totalLen, totalLen),
          volume: isEditorialNews || plan.speechDetected ? 1 : cleanAudioTrack.volume,
        };
      }

      if (voiceover?.audioBase64) {
        try {
          const byteChars = atob(voiceover.audioBase64);
          const byteArr = new Uint8Array(byteChars.length);
          for (let i = 0; i < byteChars.length; i++) {
            byteArr[i] = byteChars.charCodeAt(i);
          }
          const blob = new Blob([byteArr], { type: voiceover.mimeType || 'audio/wav' });
          const audioUrl = URL.createObjectURL(blob);
          registerProjectMedia({
            mediaId: `ai-vo-${stamp}`,
            name: locale === 'ar' ? 'تعليق صوتي ذكي' : 'AI Voiceover',
            kind: 'audio',
            blobUrl: audioUrl,
            duration: totalLen,
            isMasterVideo: false,
          });
          let peaks = project.audio.peaks;
          let audioDur = totalLen;
          try {
            const analysis = await analyzeAudioBuffer(audioUrl, 108);
            if (analysis.peaks.length > 0) peaks = analysis.peaks;
            if (analysis.duration > 0.3) audioDur = Number(analysis.duration.toFixed(2));
          } catch {
            // keep fallback peaks
          }
          const voiceTrack: AudioTrackState = {
            id: `ai-vo-${stamp}`,
            name: locale === 'ar' ? 'تعليق صوتي ذكي' : 'AI Voiceover',
            src: audioUrl,
            isAmbientSynth: false,
            start: 0,
            duration: audioDur,
            volume: 1,
            fadeIn: 0.12,
            fadeOut: 0.35,
            muted: false,
            peaks,
          };
          if (hasExistingRealAudio) {
            nextAudio = { ...nextAudio, volume: Math.min(nextAudio.volume, 0.3) };
            nextAudio2 = voiceTrack;
          } else {
            nextAudio = voiceTrack;
            nextPrimaryAudioVisible = true;
          }
          addedVoiceover = true;
        } catch {
          // ignore voiceover decode error
        }
      }

      // Generate a real, clean, royalty-free WAV music bed matched to pacing (or documentary for Editorial News Style)
      if ((features.autoMusic || isEditorialNews) && features.musicVolume !== 0) {
        try {
          const musicPacing = isEditorialNews ? 'documentary' : pacing;
          const music = generateBackgroundMusicWav(totalLen, musicPacing);
          const musicTrack: AudioTrackState = {
            id: `ai-music-${stamp}`,
            name: isEditorialNews
              ? locale === 'ar'
                ? 'موسيقى وثائقية هادئة'
                : 'Documentary Bed'
              : pacing === 'fast'
                ? locale === 'ar'
                  ? 'مزيكا ريلز حماسية'
                  : 'Reels Beat Bed'
                : pacing === 'cinematic'
                  ? locale === 'ar'
                    ? 'مزيكا سينمائية هادئة'
                    : 'Cinema Ambient Bed'
                  : locale === 'ar'
                    ? 'مزيكا دافئة متوازنة'
                    : 'Warm Groove Bed',
            src: music.url,
            isAmbientSynth: false,
            start: 0,
            duration: music.duration,
            volume: isEditorialNews
              ? 0.12
              : typeof features.musicVolume === 'number'
                ? Math.max(0.06, Math.min(0.48, features.musicVolume))
                : plan.speechDetected || addedVoiceover || hasExistingRealAudio
                  ? 0.15
                  : 0.45,
            fadeIn: isEditorialNews ? 0.5 : 0.3,
            fadeOut: isEditorialNews ? 0.85 : 0.65,
            muted: false,
            peaks: music.peaks,
          };
          if (!hasExistingRealAudio && !addedVoiceover) {
            nextAudio = musicTrack;
            nextPrimaryAudioVisible = true;
            addedMusic = true;
          } else if (!(hasExistingRealAudio && addedVoiceover)) {
            nextAudio2 = musicTrack;
            addedMusic = true;
          }
        } catch {
          // ignore synthesis failure
        }
      }

      const nextCaptionSfx: CaptionSfxSettings | undefined =
        features.captionSfxEnabled !== undefined
          ? {
              enabled: Boolean(features.captionSfxEnabled),
              type: features.captionSfxType || 'soft-pop',
              volume: clamp(features.captionSfxVolume, 0, 1.5, DEFAULT_CAPTION_SFX.volume),
              trigger: features.captionSfxTrigger || 'line',
            }
          : project.captionSfx;

      // Strictly avoid injecting transition SFX unless the user enabled "أصوات انتقالات (SFX)", Editorial News Style, or requested it in the prompt
      const existingNonTransitionSfx = (prevSfx: TimelineSfxEvent[]) =>
        prevSfx.filter((ev) => ev.kind !== 'transition');
      let nextSfxEvents: TimelineSfxEvent[] | undefined = undefined;
      if (isEditorialNews) {
        const cutPoints = getTimelineCutPoints(updatedTrack1);
        if (cutPoints.length > 0) {
          nextSfxEvents = cutPoints.map((cutTime, idx) =>
            buildEditorialWhooshEvent(
              cutTime,
              `sfx-ed-tr-${stamp}-${idx}`,
              locale === 'ar' ? 'ووش ناعم' : 'Soft Whoosh',
              'transition',
              cutTime
            )
          );
        }
      } else if (features.autoTransitionSfx) {
        const cutPoints = getTimelineCutPoints(updatedTrack1);
        if (cutPoints.length > 0) {
          const sfxChoice =
            pacing === 'cinematic'
              ? { sfxId: 'air-soft', name: locale === 'ar' ? 'سحب هواء ناعم' : 'Soft Air', duration: 0.5 }
              : { sfxId: 'whoosh-fast', name: locale === 'ar' ? 'ووش سريع' : 'Fast Whoosh', duration: 0.45 };
          const generated: TimelineSfxEvent[] = cutPoints.map((cutTime, idx) => ({
            id: `sfx-ai-tr-${stamp}-${idx}`,
            sfxId: sfxChoice.sfxId,
            name: sfxChoice.name,
            start: Math.max(0, Number((cutTime - sfxChoice.duration / 2).toFixed(2))),
            duration: sfxChoice.duration,
            volume: 0.55,
            kind: 'transition',
            cutTime,
          }));
          nextSfxEvents = generated;
        }
      }

      const nextSpeakerBadge: SpeakerLowerThird | undefined = isEditorialNews
        ? createDefaultSpeakerBadge(
            features.editorialSpeakerName?.trim() ||
              (locale === 'ar' ? 'المتحدث الرئيسي' : 'Lead Speaker'),
            locale === 'ar' ? 'تحليل وتقرير خاص' : 'Special Report',
            totalLen
          )
        : undefined;

      resumeSfxPreviewCtx();
      resumeCaptionSfxCtx();
      lastActiveClipIdBySrcRef.current.clear();
      lastSeekTimeBySrcRef.current.clear();
      inFlightPlayBySrcRef.current.clear();
      firedSfxIdsRef.current.clear();
      firedMotionIdsRef.current.clear();
      lastSfxCueRef.current = null;
      captionsRef.current = nextCaptions;
      captionSfxRef.current = nextCaptionSfx;
      motionGraphicsRef.current = [];
      setInPoint(null);
      setOutPoint(null);
      commitProject((prev) => {
        const mergedSfx = nextSfxEvents
          ? [...nextSfxEvents].sort((a, b) => a.start - b.start)
          : [];
        sfxEventsRef.current = mergedSfx;
        return {
          ...prev,
          title: plan.projectTitle?.trim() || prev.title,
          clips: [...updatedTrack1, ...overlayClips],
          captions: nextCaptions,
          captionSfx: nextCaptionSfx,
          motionGraphics: [],
          floatingCards: [],
          wordPopAutoZoom: isEditorialNews
            ? false
            : features.cameraMotion === 'punch-zoom'
              ? true
              : Boolean(features.wordPopAutoZoom),
          editorialSlowZoom:
            isEditorialNews || features.cameraMotion === 'slow-zoom'
              ? true
              : false,
          editorialDucking: isEditorialNews,
          speakerBadge: nextSpeakerBadge,
          markers: nextMarkers,
          audio: nextAudio,
          audio2: nextAudio2,
          sfxEvents: mergedSfx,
          primaryAudioVisible: nextPrimaryAudioVisible,
        };
      });
      setSelectedClipId(updatedTrack1[0]?.id ?? null);
      setCurrentTime(0);
      timeRef.current = 0;
      pendingSeekRef.current = true;
      setActiveTab('editor');
      setIsPlaying(true);

      const captionMsg =
        baseCaptions.length > 0
          ? locale === 'ar'
            ? ` + تفريغ ${baseCaptions.length} جملة منطوقة`
            : ` + ${baseCaptions.length} real captions`
          : features.autoCaptions || features.wordByWord
            ? plan.transcribeError
              ? ` (${plan.transcribeError})`
              : locale === 'ar'
                ? ' (لم يُرصد كلام واضح للتفريغ)'
                : ' (no clear speech detected)'
            : '';

      showToast(
        locale === 'ar'
          ? `جاهز! ${updatedTrack1.length} مشاهد ديناميكية${features.autoMotion ? ' + زووم وانتقالات' : ''}${
              addedMusic ? ' + مزيكا' : ''
            }${addedVoiceover ? ' + تعليق صوتي' : ''}${captionMsg}`
          : `Ready! ${updatedTrack1.length} dynamic scenes${addedMusic ? ' + music' : ''}${
              addedVoiceover ? ' + voiceover' : ''
            }${captionMsg}`
      );
    },
    [project, commitProject, resetTemplateLayersOnly, locale, showToast]
  );

  // Media Import
  const handleImportFiles = useCallback(
    async (files: FileList) => {
      const addedAssets: MediaAsset[] = [];
      for (const file of Array.from(files)) {
        const url = URL.createObjectURL(file);
        const kind = file.type.startsWith('video/')
          ? 'video'
          : file.type.startsWith('audio/')
            ? 'audio'
            : 'image';
        let dur = 4.5;
        let mediaW: number | undefined;
        let mediaH: number | undefined;
        if (kind === 'video' || kind === 'audio') {
          const meta = await new Promise<{ dur: number; w?: number; h?: number }>((resolve) => {
            const el = document.createElement(kind);
            el.preload = 'metadata';
            el.onloadedmetadata = () => {
              const v = el as HTMLVideoElement;
              resolve({
                dur: Number((el.duration || 5).toFixed(2)),
                w: kind === 'video' && v.videoWidth > 0 ? v.videoWidth : undefined,
                h: kind === 'video' && v.videoHeight > 0 ? v.videoHeight : undefined,
              });
            };
            el.onerror = () => resolve({ dur: 5 });
            el.src = url;
          });
          dur = meta.dur;
          mediaW = meta.w;
          mediaH = meta.h;
        }
        const assetId = `asset-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        registerProjectMedia({
          mediaId: assetId,
          name: file.name.replace(/\.[^/.]+$/, ''),
          kind,
          file,
          blobUrl: url,
          duration: dur,
          width: mediaW,
          height: mediaH,
          isMasterVideo: kind === 'video',
        });
        addedAssets.push({
          id: assetId,
          name: file.name.replace(/\.[^/.]+$/, ''),
          kind,
          src: url,
          duration: dur,
          width: mediaW,
          height: mediaH,
          isBlob: true,
        });
      }
      setAssets((prev) => [...addedAssets, ...prev]);
      showToast(
        locale === 'ar'
          ? `تم استيراد ${addedAssets.length} ملف بنجاح`
          : `Imported ${addedAssets.length} media item(s)`
      );
    },
    [locale, showToast]
  );

  const handleExtractAudioFromAssetToSlot = useCallback(
    async (asset: MediaAsset, slot: 1 | 2, startAt = 0, switchToEditor = true) => {
      let peaks = Array(72)
        .fill(0)
        .map((_, idx) => 0.22 + Math.abs(Math.sin(idx * 0.43)) * 0.52);
      let dur = asset.duration;
      try {
        const analysis = await analyzeAudioBuffer(asset.src, 108);
        if (analysis.peaks.length > 0) peaks = analysis.peaks;
        if (analysis.duration > 0.2) dur = Number(analysis.duration.toFixed(2));
      } catch {
        // fallback waveform bars; native video/audio playback still plays the real sound
      }
      const nextTrack: AudioTrackState = {
        id: `audio-${slot}-${Date.now()}`,
        name:
          asset.kind === 'video'
            ? `${asset.name} (${locale === 'ar' ? 'صوت الفيديو' : 'Video Audio'})`
            : asset.name,
        src: asset.src,
        isAmbientSynth: false,
        start: Number(startAt.toFixed(2)),
        duration: Math.max(0.5, dur),
        volume: 1,
        fadeIn: 0,
        fadeOut: 0,
        muted: false,
        peaks,
      };
      commitProject((prev) =>
        slot === 1
          ? { ...prev, primaryAudioVisible: true, audio: nextTrack }
          : { ...prev, audio2: nextTrack }
      );
      if (switchToEditor) setActiveTab('editor');
      showToast(
        asset.kind === 'video'
          ? locale === 'ar'
            ? `تم استخراج صوت الفيديو وإدراجه في حقل الصوت ${slot}`
            : `Extracted video audio onto Audio Track ${slot}`
          : locale === 'ar'
            ? `تم إدراج الملف الصوتي في حقل الصوت ${slot}`
            : `Added audio to Audio Track ${slot}`
      );
    },
    [commitProject, locale, showToast]
  );

  const handleExtractAudioFromAsset = useCallback(
    async (asset: MediaAsset, startAt = 0, switchToEditor = true) => {
      await handleExtractAudioFromAssetToSlot(asset, 1, startAt, switchToEditor);
    },
    [handleExtractAudioFromAssetToSlot]
  );

  const handleImportAudioFileToSlot = useCallback(
    async (file: File, slot: 1 | 2) => {
      const url = URL.createObjectURL(file);
      const isVideo = file.type.startsWith('video/');
      const dur = await new Promise<number>((resolve) => {
        const el = document.createElement(isVideo ? 'video' : 'audio');
        el.preload = 'metadata';
        el.onloadedmetadata = () => resolve(Number((el.duration || 5).toFixed(2)));
        el.onerror = () => resolve(5);
        el.src = url;
      });
      const newAssetId = `asset-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      registerProjectMedia({
        mediaId: newAssetId,
        name: file.name.replace(/\.[^/.]+$/, ''),
        kind: isVideo ? 'video' : 'audio',
        file,
        blobUrl: url,
        duration: dur,
        isMasterVideo: isVideo,
      });
      const newAsset: MediaAsset = {
        id: newAssetId,
        name: file.name.replace(/\.[^/.]+$/, ''),
        kind: isVideo ? 'video' : 'audio',
        src: url,
        duration: dur,
        isBlob: true,
      };
      setAssets((prev) => [newAsset, ...prev]);
      await handleExtractAudioFromAssetToSlot(newAsset, slot, 0, false);
    },
    [handleExtractAudioFromAssetToSlot]
  );

  const handleClearAudioSlot = useCallback(
    (slot: 1 | 2) => {
      const emptyTrack: AudioTrackState = {
        id: `audio-empty-${slot}-${Date.now()}`,
        name: locale === 'ar' ? 'بدون صوت' : 'No audio track',
        src: null,
        isAmbientSynth: false,
        start: 0,
        duration: 0,
        volume: 0.9,
        fadeIn: 0,
        fadeOut: 0,
        muted: true,
        peaks: Array(72).fill(0.06),
      };
      if (slot === 1) {
        audioElRef.current?.pause();
        synthRef.current.stop();
        commitProject((prev) => ({ ...prev, audio: emptyTrack }));
      } else {
        audio2ElRef.current?.pause();
        commitProject((prev) => ({ ...prev, audio2: emptyTrack }));
      }
      showToast(
        locale === 'ar'
          ? `تم تفريغ حقل الصوت ${slot}`
          : `Cleared Audio Track ${slot}`
      );
    },
    [commitProject, locale, showToast]
  );

  const handleAddSecondaryVideoTrack = useCallback(() => {
    commitProject((prev) => ({
      ...prev,
      secondaryVideoEnabled: true,
      secondaryVideoVisible: true,
    }));
    showToast(
      locale === 'ar'
        ? 'تم فتح حقل الصور والفيديو الثاني'
        : 'Added second video/image overlay track'
    );
  }, [commitProject, locale, showToast]);

  const handleCloseSecondaryVideoTrack = useCallback(() => {
    commitProject((prev) => ({
      ...prev,
      secondaryVideoEnabled: false,
    }));
    showToast(
      locale === 'ar'
        ? 'تم إغلاق حقل الصور والفيديو الثاني'
        : 'Closed Video Track 2'
    );
  }, [commitProject, locale, showToast]);

  const handleToggleSecondaryVideoVisible = useCallback(() => {
    setProject((prev) => ({
      ...prev,
      secondaryVideoVisible: prev.secondaryVideoVisible === false ? true : false,
    }));
  }, []);

  const handleImportMediaToTrack2 = useCallback(
    async (file: File) => {
      const url = URL.createObjectURL(file);
      const isVideo = file.type.startsWith('video/');
      let dur = 4.5;
      if (isVideo) {
        dur = await new Promise<number>((resolve) => {
          const el = document.createElement('video');
          el.crossOrigin = 'anonymous';
          el.preload = 'metadata';
          el.onloadedmetadata = () => resolve(Number((el.duration || 5).toFixed(2)));
          el.onerror = () => resolve(5);
          el.src = url;
        });
      }
      const newAssetId = `asset-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      registerProjectMedia({
        mediaId: newAssetId,
        name: file.name.replace(/\.[^/.]+$/, ''),
        kind: isVideo ? 'video' : 'image',
        file,
        blobUrl: url,
        duration: dur,
        isMasterVideo: false,
      });
      const newAsset: MediaAsset = {
        id: newAssetId,
        name: file.name.replace(/\.[^/.]+$/, ''),
        kind: isVideo ? 'video' : 'image',
        src: url,
        duration: dur,
        isBlob: true,
      };
      setAssets((prev) => [newAsset, ...prev]);

      const newClip: VideoClip = {
        id: `clip-t2-${Date.now()}`,
        assetId: newAsset.id,
        mediaId: newAsset.id,
        sourceUrl: newAsset.src,
        name: newAsset.name,
        kind: isVideo ? 'video' : 'image',
        src: newAsset.src,
        start: Number(timeRef.current.toFixed(2)),
        duration: Math.max(1.5, Math.min(180, dur)),
        sourceIn: 0,
        sourceDuration: dur,
        opacity: 1,
        blendMode: 'source-over',
        transitionIn: 'crossfade',
        transitionDuration: 0.4,
        grade: { ...DEFAULT_GRADE },
        chromaKey: { ...DEFAULT_CHROMA },
        motion: { ...DEFAULT_MOTION },
        volume: 1,
        muted: true,
        track: 2,
      };
      commitProject((prev) => ({
        ...prev,
        secondaryVideoEnabled: true,
        secondaryVideoVisible: true,
        clips: [...prev.clips, newClip],
      }));
      setSelectedClipId(newClip.id);
      showToast(
        locale === 'ar'
          ? 'تمت إضافة الوسائط إلى حقل الصور والفيديو الثاني'
          : 'Added media to Video Track 2'
      );
    },
    [commitProject, locale, showToast]
  );

  const handleAddAudioTrack2 = useCallback(() => {
    commitProject((prev) => ({
      ...prev,
      audio2: prev.audio2 ?? {
        id: `audio2-empty-${Date.now()}`,
        name: locale === 'ar' ? 'بدون صوت' : 'No audio track',
        src: null,
        isAmbientSynth: false,
        start: 0,
        duration: 0,
        volume: 0.9,
        fadeIn: 0,
        fadeOut: 0,
        muted: true,
        peaks: Array(72).fill(0.06),
      },
    }));
    showToast(
      locale === 'ar'
        ? 'تمت إضافة حقل الصوت الثاني'
        : 'Added second audio track'
    );
  }, [commitProject, locale, showToast]);

  const handleAddSfxEvent = useCallback(
    (sfxId: string, name: string, sfxDuration: number) => {
      const startAt = Number(Math.max(0, timeRef.current).toFixed(2));
      const newEv: TimelineSfxEvent = {
        id: `sfx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sfxId,
        name,
        start: startAt,
        duration: sfxDuration,
        volume: 1.0,
      };
      commitProject((prev) => ({
        ...prev,
        sfxEvents: [...(prev.sfxEvents || []), newEv],
      }));
      showToast(
        locale === 'ar'
          ? `تمت إضافة «${name}» عند ${startAt.toFixed(1)}ث`
          : `Added "${name}" at ${startAt.toFixed(1)}s`
      );
    },
    [commitProject, locale, showToast]
  );

  const handleDeleteSfxEvent = useCallback(
    (id: string) => {
      commitProject((prev) => ({
        ...prev,
        sfxEvents: (prev.sfxEvents || []).filter((e) => e.id !== id),
      }));
    },
    [commitProject]
  );

  const handleUpdateSfxEvent = useCallback(
    (id: string, patch: Partial<TimelineSfxEvent>) => {
      firedSfxIdsRef.current.delete(id);
      setProject((prev) => {
        const nextEvents = (prev.sfxEvents || []).map((ev) =>
          ev.id === id ? { ...ev, ...patch } : ev
        );
        sfxEventsRef.current = nextEvents;
        return {
          ...prev,
          sfxEvents: nextEvents,
        };
      });
    },
    []
  );

  const handleToggleMuteVideoTrack = useCallback(() => {
    commitProject((prev) => {
      const track1 = prev.clips.filter((c) => (c.track ?? 1) === 1);
      const allMuted = track1.length > 0 && track1.every((c) => Boolean(c.muted));
      const nextMuted = !allMuted;
      return {
        ...prev,
        clips: prev.clips.map((c) =>
          (c.track ?? 1) === 1 ? { ...c, muted: nextMuted } : c
        ),
      };
    });
  }, [commitProject]);

  const handleApplyTransitionSfxToAll = useCallback(
    (sfxId: string, name: string, sfxDuration: number, replaceExisting: boolean) => {
      const cutPoints = getTimelineCutPoints(project.clips);
      if (cutPoints.length === 0) {
        showToast(
          locale === 'ar'
            ? 'لا توجد نقاط قص أو انتقال بين اللقطات حالياً — قسّم اللقطة أو أضف مقاطع أخرى أولاً.'
            : 'No cuts found between clips yet — split a clip or add more clips first.'
        );
        return;
      }

      const now = Date.now();
      const transitionEvents: TimelineSfxEvent[] = cutPoints.map((cutTime, idx) => ({
        id: `sfx-tr-${now}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        sfxId,
        name,
        // Center the sound effect precisely between end of previous clip and start of next clip
        start: Math.max(0, Number((cutTime - sfxDuration / 2).toFixed(2))),
        duration: sfxDuration,
        volume: 1.0,
        kind: 'transition',
        cutTime,
      }));

      commitProject((prev) => {
        const existing = prev.sfxEvents || [];
        const kept = replaceExisting
          ? existing.filter(
              (ev) => ev.kind !== 'transition' && !isSfxAtCutPoint(ev, cutPoints)
            )
          : existing;
        const nextEvents = [...kept, ...transitionEvents].sort((a, b) => a.start - b.start);
        sfxEventsRef.current = nextEvents;
        return {
          ...prev,
          sfxEvents: nextEvents,
        };
      });

      firedSfxIdsRef.current.clear();
      showToast(
        locale === 'ar'
          ? `تم استبدال وتطبيق «${name}» على جميع اللقطات (${cutPoints.length}) بنجاح`
          : `Applied transition SFX "${name}" across all ${cutPoints.length} cuts`
      );
    },
    [project.clips, commitProject, locale, showToast]
  );

  const handleUseMusicPreset = useCallback(
    (label: string, bpm: number, presetDur: number) => {
      const pacing: 'fast' | 'medium' | 'cinematic' =
        bpm >= 120 ? 'fast' : bpm >= 95 ? 'medium' : 'cinematic';
      const targetDur = Math.max(4, Math.min(90, Math.max(duration, presetDur)));
      const wav = generateBackgroundMusicWav(targetDur, pacing);
      commitProject((prev) => ({
        ...prev,
        audio2: {
          id: `audio2-preset-${Date.now()}`,
          name: locale === 'ar' ? `موسيقى ${label}` : `${label} Music`,
          src: wav.url,
          isAmbientSynth: false,
          start: 0,
          duration: wav.duration,
          volume: 0.28,
          fadeIn: 0.4,
          fadeOut: 0.8,
          muted: false,
          peaks: wav.peaks,
        },
      }));
      showToast(
        locale === 'ar'
          ? `تمت إضافة موسيقى «${label}» في الخلفية`
          : `Added "${label}" background music`
      );
    },
    [commitProject, duration, locale, showToast]
  );

  // Editorial News Style standalone handlers (Floating PiP Cards, Speaker Lower Third Badge, Slow Zoom, Auto-Ducking)
  const [autoOpenEditorialNonce, setAutoOpenEditorialNonce] = useState(0);

  const handleToggleEditorialSlowZoom = useCallback(
    (enabled: boolean) => {
      commitProject((prev) => ({
        ...prev,
        editorialSlowZoom: enabled,
      }));
    },
    [commitProject]
  );

  const handleToggleEditorialDucking = useCallback(
    (enabled: boolean) => {
      commitProject((prev) => ({
        ...prev,
        editorialDucking: enabled,
      }));
    },
    [commitProject]
  );

  const handleAddFloatingCard = useCallback(
    (file: File) => {
      const url = URL.createObjectURL(file);
      const stamp = Date.now();
      const mediaId = `pip-media-${stamp}`;
      const cardId = `pip-${stamp}`;
      registerProjectMedia({
        mediaId,
        name: file.name,
        kind: 'image',
        file,
        blobUrl: url,
        duration: 3.2,
        isMasterVideo: false,
      });
      const startAt = Number(Math.max(0, Math.min(Math.max(0, duration - 0.5), timeRef.current)).toFixed(2));
      const endAt = Number(Math.min(Math.max(duration, startAt + 3.2), startAt + 3.2).toFixed(2));
      const newCard: FloatingPipCard = {
        id: cardId,
        mediaId,
        imageUrl: url,
        name: file.name.replace(/\.[^/.]+$/, '') || (locale === 'ar' ? 'بطاقة صورة' : 'PiP Card'),
        start: startAt,
        end: endAt,
        borderRadius: 16,
      };
      const syncedWhoosh = buildEditorialWhooshEvent(
        startAt,
        `sfx-pip-${cardId}`,
        locale === 'ar' ? 'ووش البطاقة' : 'Card Whoosh',
        'manual'
      );
      resumeSfxPreviewCtx();
      commitProject((prev) => {
        const nextSfx = [...(prev.sfxEvents || []), syncedWhoosh].sort((a, b) => a.start - b.start);
        sfxEventsRef.current = nextSfx;
        return {
          ...prev,
          floatingCards: [...(prev.floatingCards || []), newCard].sort((a, b) => a.start - b.start),
          sfxEvents: nextSfx,
        };
      });
      showToast(
        locale === 'ar'
          ? 'تم إدراج بطاقة الصورة المنبثقة مع مؤثر ووش ناعم (25%).'
          : 'Floating PiP card inserted with 25% soft whoosh SFX.'
      );
    },
    [commitProject, duration, locale, showToast]
  );

  const handleUpdateFloatingCard = useCallback(
    (id: string, patch: Partial<FloatingPipCard>) => {
      commitProject((prev) => {
        const nextCards = (prev.floatingCards || []).map((card) =>
          card.id === id ? { ...card, ...patch } : card
        );
        let nextSfx = prev.sfxEvents || [];
        if (typeof patch.start === 'number') {
          const sfxId = `sfx-pip-${id}`;
          nextSfx = nextSfx
            .map((ev) =>
              ev.id === sfxId
                ? { ...ev, start: Math.max(0, Number((patch.start! - 0.08).toFixed(2))) }
                : ev
            )
            .sort((a, b) => a.start - b.start);
          sfxEventsRef.current = nextSfx;
        }
        return {
          ...prev,
          floatingCards: nextCards,
          sfxEvents: nextSfx,
        };
      });
    },
    [commitProject]
  );

  const handleDeleteFloatingCard = useCallback(
    (id: string) => {
      commitProject((prev) => {
        const nextCards = (prev.floatingCards || []).filter((c) => c.id !== id);
        const nextSfx = (prev.sfxEvents || []).filter((ev) => ev.id !== `sfx-pip-${id}`);
        sfxEventsRef.current = nextSfx;
        return {
          ...prev,
          floatingCards: nextCards,
          sfxEvents: nextSfx,
        };
      });
    },
    [commitProject]
  );

  const handleUpdateSpeakerBadge = useCallback(
    (patch: Partial<SpeakerLowerThird>) => {
      commitProject((prev) => {
        const base =
          prev.speakerBadge ||
          createDefaultSpeakerBadge(
            locale === 'ar' ? 'المتحدث الرئيسي' : 'Lead Speaker',
            locale === 'ar' ? 'تحليل وتقرير خاص' : 'Special Report',
            duration || 8
          );
        return {
          ...prev,
          speakerBadge: { ...base, ...patch },
        };
      });
    },
    [commitProject, duration, locale]
  );

  const handleApplyEditorialNewsSuite = useCallback(
    (speakerName?: string) => {
      const totalDur = Math.max(4, duration || getProjectDuration(project));
      const stamp = Date.now();
      const editorialTransitions: TransitionType[] = ['crossfade', 'whip-right', 'crossfade', 'whip-left'];
      const docMusic = generateBackgroundMusicWav(totalDur, 'documentary');
      resumeSfxPreviewCtx();

      commitProject((prev) => {
        let track1Idx = 0;
        const nextClips = prev.clips.map((c) => {
          if ((c.track ?? 1) !== 1) return c;
          const idx = track1Idx++;
          const transitionIn: TransitionType =
            idx === 0 ? 'none' : editorialTransitions[(idx - 1) % editorialTransitions.length];
          return {
            ...c,
            volume: 1.0,
            muted: false,
            transitionIn,
            transitionDuration: transitionIn === 'crossfade' ? 0.45 : 0.34,
          };
        });

        const nextCaptions = prev.captions.map((c) => ({
          ...c,
          text: normalizeEditorialNumbersInText(c.text),
          style: 'editorial-news' as CaptionStyleId,
          templateId: undefined,
          textTemplateId: undefined,
          positionY: 23,
          fontFamily: 'Cairo',
          animationId: 'news-ticker' as TextAnimationId,
          color: '#FFFFFF',
          highlightColor: '#FF2D55',
        }));

        const track1ClipsOnly = nextClips
          .filter((c) => (c.track ?? 1) === 1)
          .sort((a, b) => a.start - b.start);
        const cutPoints = getTimelineCutPoints(track1ClipsOnly);
        const cutWhooshes = cutPoints.map((cutTime, idx) =>
          buildEditorialWhooshEvent(
            cutTime,
            `sfx-ed-cut-${stamp}-${idx}`,
            locale === 'ar' ? 'ووش ناعم' : 'Soft Whoosh',
            'transition',
            cutTime
          )
        );
        const existingOther = (prev.sfxEvents || []).filter(
          (ev) => ev.kind !== 'transition' && !ev.id.startsWith('sfx-pip-')
        );
        const cardWhooshes = (prev.floatingCards || []).map((card) =>
          buildEditorialWhooshEvent(
            card.start,
            `sfx-pip-${card.id}`,
            locale === 'ar' ? 'ووش البطاقة' : 'Card Whoosh',
            'manual'
          )
        );
        const nextSfx = [...existingOther, ...cutWhooshes, ...cardWhooshes].sort(
          (a, b) => a.start - b.start
        );
        sfxEventsRef.current = nextSfx;

        const docTrack: AudioTrackState = {
          id: `ed-doc-music-${stamp}`,
          name: locale === 'ar' ? 'موسيقى وثائقية هادئة' : 'Documentary Bed',
          src: docMusic.url,
          isAmbientSynth: false,
          start: 0,
          duration: docMusic.duration,
          volume: 0.12,
          fadeIn: 0.5,
          fadeOut: 0.85,
          muted: false,
          peaks: docMusic.peaks,
        };

        const nextBadge = createDefaultSpeakerBadge(
          speakerName?.trim() ||
            prev.speakerBadge?.name ||
            (locale === 'ar' ? 'المتحدث الرئيسي' : 'Lead Speaker'),
          prev.speakerBadge?.role || (locale === 'ar' ? 'تحليل وتقرير خاص' : 'Special Report'),
          totalDur
        );

        return {
          ...prev,
          clips: nextClips,
          captions: nextCaptions,
          editorialSlowZoom: true,
          editorialDucking: true,
          wordPopAutoZoom: false,
          speakerBadge: nextBadge,
          audio: prev.audio.src ? { ...prev.audio, volume: 1.0, muted: false } : prev.audio,
          audio2: docTrack,
          sfxEvents: nextSfx,
        };
      });

      showToast(
        locale === 'ar'
          ? 'تم تطبيق قالب ريلز إخباري ووثائقي بالكامل بنجاح.'
          : 'Editorial News Style suite applied.'
      );
    },
    [commitProject, duration, locale, project, showToast]
  );

  const handleVoiceoverGenerated = useCallback(
    (payload: {
      blobUrl: string;
      duration: number;
      peaks: number[];
      text: string;
      voiceLabel: string;
    }) => {
      const startAt = Number(Math.max(0, timeRef.current).toFixed(2));
      const newLines = buildVoiceoverCaptionLines(payload.text, startAt, payload.duration, 4);

      commitProject((prev) => {
        const refCap = prev.captions[0];
        const capStyle = refCap?.style || 'bold-pop';
        const capMeta = CAPTION_STYLES.find((s) => s.id === capStyle) || CAPTION_STYLES[0];
        const generatedCaptions: CaptionItem[] = newLines.map((ln, idx) => ({
          id: `cap-vo-${Date.now()}-${idx}`,
          text: ln.text,
          start: ln.start,
          end: ln.end,
          style: capStyle,
          positionY: refCap?.positionY ?? 82,
          fontScale: refCap?.fontScale ?? 1,
          color: refCap?.color || capMeta.defaultColor,
          highlightColor: refCap?.highlightColor || capMeta.defaultHighlight,
        }));

        return {
          ...prev,
          audio2: {
            id: `audio2-vo-${Date.now()}`,
            name:
              locale === 'ar'
                ? `تعليق صوتي (${payload.voiceLabel})`
                : `Voiceover (${payload.voiceLabel})`,
            src: payload.blobUrl,
            isAmbientSynth: false,
            start: startAt,
            duration: payload.duration,
            volume: 1.0,
            fadeIn: 0.04,
            fadeOut: 0.08,
            muted: false,
            peaks: payload.peaks,
          },
          captions: [...prev.captions, ...generatedCaptions].sort((a, b) => a.start - b.start),
        };
      });

      showToast(
        locale === 'ar'
          ? `تمت إضافة التعليق الصوتي و${newLines.length} جملة ترجمة متزامنة`
          : `Added voiceover and ${newLines.length} synced caption lines`
      );
    },
    [commitProject, locale, showToast]
  );

  const handleReopenAudioTrack1 = useCallback(() => {
    commitProject((prev) => ({
      ...prev,
      primaryAudioVisible: true,
    }));
    showToast(
      locale === 'ar'
        ? 'تم إظهار حقل الصوت الأول'
        : 'Restored Audio Track 1'
    );
  }, [commitProject, locale, showToast]);

  const handleCloseAudioTrack = useCallback(
    (slot: 1 | 2) => {
      if (slot === 1) {
        audioElRef.current?.pause();
        synthRef.current.stop();
        commitProject((prev) => ({
          ...prev,
          primaryAudioVisible: false,
          audio: { ...prev.audio, muted: true },
        }));
        showToast(
          locale === 'ar'
            ? 'تم إغلاق حقل الصوت الأول (يمكنك إعادته من زر + صوت 1)'
            : 'Closed Audio Track 1'
        );
      } else {
        const removedSrc = project.audio2?.src || null;
        detachMediaElement(audio2ElRef.current);
        audio2ElRef.current = null;
        commitProject((prev) => {
          const next = {
            ...prev,
            audio2: null,
          };
          if (removedSrc && !isUrlReferenced(removedSrc, next, assets)) {
            safeRevokeBlobUrl(removedSrc);
          }
          return next;
        });
        showToast(
          locale === 'ar'
            ? 'تم إغلاق حقل الصوت الثاني'
            : 'Closed Audio Track 2'
        );
      }
    },
    [commitProject, locale, showToast, project.audio2?.src, assets]
  );

  const handleToggleAudioMuteSlot = useCallback((slot: 1 | 2) => {
    setProject((prev) => {
      if (slot === 1) {
        return { ...prev, audio: { ...prev.audio, muted: !prev.audio.muted } };
      }
      if (!prev.audio2) return prev;
      return { ...prev, audio2: { ...prev.audio2, muted: !prev.audio2.muted } };
    });
  }, []);

  const handleAddAssetToTimeline = useCallback(
    async (asset: MediaAsset) => {
      if (asset.kind === 'audio') {
        await handleExtractAudioFromAsset(asset, 0, true);
        return;
      }

      const startAt = project.clips
        .filter((c) => (c.track ?? 1) === 1)
        .reduce((m, c) => Math.max(m, c.start + c.duration), 0);
      const clipDuration = Math.max(1.5, Math.min(180, asset.duration));
      const registered = registerProjectMedia({
        mediaId: asset.id,
        name: asset.name,
        kind: asset.kind,
        blobUrl: asset.src,
        duration: asset.duration,
        width: asset.width,
        height: asset.height,
        isMasterVideo: asset.kind === 'video',
      });
      const newClip: VideoClip = {
        id: `clip-${Date.now()}`,
        assetId: asset.id,
        mediaId: registered.mediaId,
        sourceUrl: registered.blobUrl || asset.src,
        name: asset.name,
        kind: asset.kind,
        src: registered.blobUrl || asset.src,
        start: Number(startAt.toFixed(2)),
        duration: clipDuration,
        sourceIn: 0,
        sourceDuration: Math.max(asset.duration, registered.duration || 0),
        opacity: 1,
        blendMode: 'source-over',
        transitionIn: 'crossfade',
        transitionDuration: 0.7,
        grade: { ...DEFAULT_GRADE },
        chromaKey: { ...DEFAULT_CHROMA },
        motion: { ...DEFAULT_MOTION },
        volume: 1,
        muted: false,
      };

      const shouldAutoAttachAudio =
        asset.kind === 'video' && (!project.audio.src || project.audio.isAmbientSynth);

      let videoAudioPeaks: number[] | null = null;
      let videoAudioDur = clipDuration;
      if (shouldAutoAttachAudio) {
        videoAudioPeaks = Array(72)
          .fill(0)
          .map((_, idx) => 0.22 + Math.abs(Math.sin(idx * 0.43)) * 0.52);
        try {
          const analysis = await analyzeAudioBuffer(asset.src, 108);
          if (analysis.peaks.length > 0) videoAudioPeaks = analysis.peaks;
          if (analysis.duration > 0.2) videoAudioDur = Math.min(clipDuration, Number(analysis.duration.toFixed(2)));
        } catch {
          // keep native playback + fallback waveform
        }
      }

      const isFirstClip = project.clips.filter((c) => (c.track ?? 1) === 1).length === 0;
      const autoAspect =
        isFirstClip && asset.width && asset.height
          ? detectClosestAspectRatio(asset.width, asset.height)
          : null;

      commitProject((prev) => ({
        ...prev,
        aspectRatio: autoAspect || prev.aspectRatio,
        clips: [...prev.clips, newClip],
        audio:
          shouldAutoAttachAudio && videoAudioPeaks
            ? {
                ...prev.audio,
                id: `audio-vid-${Date.now()}`,
                name: `${asset.name} (${locale === 'ar' ? 'صوت الفيديو' : 'Video Audio'})`,
                src: asset.src,
                isAmbientSynth: false,
                start: Number(startAt.toFixed(2)),
                duration: videoAudioDur,
                volume: 1,
                fadeIn: 0,
                fadeOut: 0,
                muted: false,
                peaks: videoAudioPeaks,
              }
            : prev.audio,
      }));
      setSelectedClipId(newClip.id);
      setActiveTab('editor');
      showToast(
        shouldAutoAttachAudio
          ? locale === 'ar'
            ? 'أُضيف الفيديو مع الصوت التابع له تلقائياً'
            : 'Added video with its audio track automatically'
          : locale === 'ar'
            ? 'أُضيفت اللقطة للمخطط الزمني'
            : 'Added clip to timeline'
      );
    },
    [project.clips, project.audio.src, project.audio.isAmbientSynth, handleExtractAudioFromAsset, commitProject, locale, showToast]
  );

  // Snapshots
  const handleSaveSnapshot = useCallback(
    (name: string) => {
      const snap: ProjectSnapshot = {
        id: `snap-${Date.now()}`,
        name,
        savedAt: new Date().toLocaleTimeString(locale === 'ar' ? 'ar-EG' : 'en-US', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        project: JSON.parse(JSON.stringify(project)) as ProjectState,
      };
      setSnapshots((prev) => [snap, ...prev].slice(0, 12));
      showToast(locale === 'ar' ? 'تم حفظ نسخة المشروع محلياً' : 'Snapshot saved locally');
    },
    [project, locale, showToast]
  );

  const handleRestoreSnapshot = useCallback(
    (id: string) => {
      const found = snapshots.find((s) => s.id === id);
      if (!found) return;
      const cloned = JSON.parse(JSON.stringify(found.project)) as ProjectState;
      releaseEditorResources();
      captionsRef.current = cloned.captions || [];
      captionSfxRef.current = cloned.captionSfx;
      sfxEventsRef.current = cloned.sfxEvents || [];
      motionGraphicsRef.current = cloned.motionGraphics || [];
      firedSfxIdsRef.current.clear();
      firedMotionIdsRef.current.clear();
      lastSfxCueRef.current = null;
      timeRef.current = 0;
      setCurrentTime(0);
      pendingSeekRef.current = true;
      setResumeTimeSec(0);
      setInPoint(null);
      setOutPoint(null);
      setCompareSplit(null);
      setProject({
        ...cloned,
        safeZone: 'none',
        captions: cloned.captions || [],
        motionGraphics: cloned.motionGraphics || [],
        sfxEvents: cloned.sfxEvents || [],
        markers: cloned.markers || [],
      });
      setSelectedClipId(cloned.clips[0]?.id ?? null);
      setSelectedCaptionId(null);
      setActiveTab('editor');
      showToast(locale === 'ar' ? 'تمت استعادة النسخة المحفوظة' : 'Snapshot restored');
    },
    [snapshots, releaseEditorResources, locale, showToast]
  );

  const handleCreateNewProject = useCallback(
    (opts: NewProjectOptions) => {
      if (opts.mode === 'demo') {
        if (opts.saveBackup && project.clips.length > 0) {
          const snap: ProjectSnapshot = {
            id: `snap-${Date.now()}`,
            name: `${project.title} (${locale === 'ar' ? 'نسخة تلقائية' : 'Auto Backup'})`,
            savedAt: new Date().toLocaleTimeString(locale === 'ar' ? 'ar-SA' : 'en-US', {
              hour: '2-digit',
              minute: '2-digit',
            }),
            project: sanitizeHeavyMediaUrls(JSON.parse(JSON.stringify(project)) as ProjectState),
          };
          setSnapshots((prev) => [snap, ...prev].slice(0, 12));
        }
        const demoProj = createInitialProject();
        resetEditorToCleanProject({
          title: opts.title,
          aspectRatio: opts.aspectRatio,
          fps: opts.fps,
          clips: demoProj.clips,
          captions: demoProj.captions,
          audio: demoProj.audio,
          assets: SAMPLE_MEDIA_ASSETS,
          openEditor: true,
        });
      } else {
        resetEditorToCleanProject({
          title: opts.title,
          aspectRatio: opts.aspectRatio,
          fps: opts.fps,
          saveBackup: opts.saveBackup,
          openEditor: true,
        });
      }

      setNewProjectOpen(false);
      showToast(
        locale === 'ar'
          ? `تم إنشاء المشروع "${opts.title}"`
          : `Created project "${opts.title}"`
      );
    },
    [project, resetEditorToCleanProject, locale, showToast]
  );

  // Captions
  const handleAddCaption = useCallback(() => {
    const start = Number(timeRef.current.toFixed(2));
    const cap: CaptionItem = {
      id: `cap-${Date.now()}`,
      text: locale === 'ar' ? 'نص ترجمة جديد' : 'New caption line',
      start,
      end: Number((start + 2.8).toFixed(2)),
      style: 'cinema',
      positionY: 84,
      fontScale: 1,
      color: '#FFFFFF',
    };
    commitProject((prev) => ({ ...prev, captions: [...prev.captions, cap] }));
    setSelectedCaptionId(cap.id);
  }, [commitProject, locale]);

  const handleAddCustomCaption = useCallback(
    (payload: {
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
    }) => {
      const start = Number(timeRef.current.toFixed(2));
      const cap: CaptionItem = {
        id: `cap-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        text: payload.text,
        start,
        end: Number((start + 3.0).toFixed(2)),
        style: payload.style,
        templateId: payload.style,
        positionY: payload.positionY,
        fontScale: payload.fontScale ?? 1,
        color: payload.color,
        highlightColor: payload.highlightColor,
        ...(payload.sfxId ? { sfxId: payload.sfxId } : {}),
        ...(payload.textTemplateId ? { textTemplateId: payload.textTemplateId } : {}),
        ...(payload.animationId ? { animationId: payload.animationId } : {}),
        ...(payload.animationSpeed !== undefined ? { animationSpeed: payload.animationSpeed } : {}),
        ...(payload.fontFamily ? { fontFamily: payload.fontFamily } : {}),
      };
      commitProject((prev) => ({
        ...prev,
        captions: [...prev.captions, cap].sort((a, b) => a.start - b.start),
      }));
      setSelectedCaptionId(cap.id);
      showToast(
        locale === 'ar' ? 'تمت إضافة النص على الخط الزمني' : 'Text added to timeline'
      );
    },
    [commitProject, locale, showToast]
  );

  const handleUpdateCaption = useCallback((id: string, patch: Partial<CaptionItem>) => {
    setProject((prev) => ({
      ...prev,
      captions: prev.captions.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  }, []);

  const handleDeleteCaption = useCallback(
    (id: string) => {
      commitProject((prev) => ({
        ...prev,
        captions: prev.captions.filter((c) => c.id !== id),
      }));
    },
    [commitProject]
  );

  const handleShiftAllCaptions = useCallback(
    (updates: { id: string; start: number; end: number }[]) => {
      const byId = new Map(updates.map((u) => [u.id, u]));
      commitProject((prev) => ({
        ...prev,
        captions: prev.captions.map((c) => {
          const next = byId.get(c.id);
          return next ? { ...c, start: next.start, end: next.end } : c;
        }),
      }));
    },
    [commitProject]
  );

  const handleMergeCaptionsIntoThreeWords = useCallback(() => {
    const beforeCount = project.captions.length;
    if (beforeCount <= 1) {
      showToast(
        locale === 'ar'
          ? 'تحتاج إلى أكثر من شريحة نص واحدة للدمج.'
          : 'Need at least two caption slices to merge.'
      );
      return;
    }
    const merged = mergeCaptionItemsIntoThreeWords(project.captions, 1.5, 3);
    const changed =
      merged.length !== beforeCount ||
      merged.some((item, idx) => item.text !== project.captions[idx]?.text);

    if (!changed) {
      showToast(
        locale === 'ar'
          ? 'الشرائح مجمّعة بالفعل في مجموعات من 3 كلمات متتالية.'
          : 'Captions are already grouped into 3-word slices.'
      );
      return;
    }

    commitProject((prev) => ({
      ...prev,
      captions: mergeCaptionItemsIntoThreeWords(prev.captions, 1.5, 3),
    }));
    setSelectedCaptionId((curId) => {
      if (!curId) return null;
      if (merged.some((c) => c.id === curId)) return curId;
      return merged[0]?.id ?? null;
    });
    showToast(
      locale === 'ar'
        ? `تم دمج ${beforeCount} شريحة إلى ${merged.length} شريحة (3 كلمات) مع الحفاظ على التوقيت!`
        : `Merged ${beforeCount} slices into ${merged.length} 3-word synced slices!`
    );
  }, [commitProject, locale, project.captions, showToast]);

  const handleExtendCaptionsForSinging = useCallback(() => {
    if (project.captions.length === 0) {
      showToast(
        locale === 'ar'
          ? 'لا توجد شرائح ترجمة لتمديد مدتها بعد.'
          : 'No caption slices to extend yet.'
      );
      return;
    }
    const maxTotal = Math.max(duration || 0, ...project.captions.map((c) => c.end + 1.8));
    const extended = extendCaptionItemsForSinging(project.captions, maxTotal);
    const changedCount = extended.filter((next) => {
      const orig = project.captions.find((c) => c.id === next.id);
      return orig && Math.abs(orig.end - next.end) > 0.02;
    }).length;

    if (changedCount === 0) {
      showToast(
        locale === 'ar'
          ? 'جميع شرائح النصوص ممتدة ومتزامنة بالفعل بحد أدنى 1.8 ثانية!'
          : 'All caption slices are already extended and comfortably paced!'
      );
      return;
    }

    commitProject((prev) => {
      const targetMax = Math.max(duration || 0, ...prev.captions.map((c) => c.end + 1.8));
      return {
        ...prev,
        captions: extendCaptionItemsForSinging(prev.captions, targetMax),
      };
    });
    showToast(
      locale === 'ar'
        ? `تم تمديد ${changedCount} شريحة وسدّ الفراغات القصيرة لمطابقة مدّ الغناء!`
        : `Extended ${changedCount} caption slices and bridged short pauses for singing!`
    );
  }, [commitProject, duration, locale, project.captions, showToast]);

  const handleProofreadCaptions = useCallback(
    async (dialect: CaptionDialectMode = 'auto') => {
      const current = project.captions;
      if (!current.length) {
        return { changedCount: 0, error: null };
      }
      const res = await proofreadCaptionsWithGemini(
        current.map((c) => ({ id: c.id, text: c.text })),
        dialect,
        locale
      );
      if (!res.ok) {
        return {
          changedCount: 0,
          error:
            res.error ||
            (locale === 'ar' ? 'تعذّر تصحيح النصوص الآن.' : 'Could not proofread captions.'),
        };
      }
      if (res.updated.length > 0 && res.changedCount > 0) {
        const textById = new Map(res.updated.map((u) => [u.id, u.text]));
        commitProject((prev) => ({
          ...prev,
          captions: prev.captions.map((c) => {
            const nextText = textById.get(c.id);
            return nextText ? { ...c, text: nextText } : c;
          }),
        }));
      }
      showToast(
        res.changedCount > 0
          ? locale === 'ar'
            ? `تم تصحيح ${res.changedCount} جملة بنجاح دون تغيير التوقيت`
            : `Corrected ${res.changedCount} caption lines`
          : locale === 'ar'
            ? 'جميع النصوص سليمة إملائياً بالفعل'
            : 'All caption lines already look accurate'
      );
      return { changedCount: res.changedCount, error: null };
    },
    [commitProject, locale, project.captions, showToast]
  );

  const handleAddMotionGraphic = useCallback(
    (payload: {
      templateId: MotionTemplateId;
      text: string;
      subText?: string;
      extraLines?: string[];
      accentColor: string;
      duration: number;
      sfxId: CaptionSfxType;
    }) => {
      const start = Number(timeRef.current.toFixed(2));
      const item: MotionGraphicItem = {
        id: `mg-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        templateId: payload.templateId,
        text: payload.text,
        subText: payload.subText,
        extraLines: payload.extraLines,
        accentColor: payload.accentColor,
        start,
        duration: Math.max(0.8, Number(payload.duration.toFixed(2))),
        sfxId: payload.sfxId,
      };
      commitProject((prev) => ({
        ...prev,
        motionGraphics: [...(prev.motionGraphics || []), item].sort((a, b) => a.start - b.start),
      }));
      firedMotionIdsRef.current.delete(item.id);
      showToast(
        locale === 'ar'
          ? 'تمت إضافة قالب الموشن جرافيكس إلى الفيديو'
          : 'Motion graphic added to timeline'
      );
    },
    [commitProject, locale, showToast]
  );

  const handleDeleteMotionGraphic = useCallback(
    (id: string) => {
      commitProject((prev) => ({
        ...prev,
        motionGraphics: (prev.motionGraphics || []).filter((g) => g.id !== id),
      }));
      firedMotionIdsRef.current.delete(id);
      showToast(
        locale === 'ar' ? 'تم حذف قالب الموشن جرافيكس' : 'Motion graphic removed'
      );
    },
    [commitProject, locale, showToast]
  );

  const handleImportSRT = useCallback(
    (raw: string) => {
      const items = importSRTText(raw);
      if (items.length === 0) {
        showToast(locale === 'ar' ? 'تعذّرت قراءة ملف الترجمة' : 'No captions found in file');
        return;
      }
      commitProject((prev) => ({ ...prev, captions: items }));
      showToast(
        locale === 'ar' ? `تم استيراد ${items.length} سطر ترجمة` : `Imported ${items.length} captions`
      );
    },
    [commitProject, locale, showToast]
  );

  const handleUpdateAudio = useCallback((updater: (audio: AudioTrackState) => AudioTrackState) => {
    setProject((prev) => ({ ...prev, audio: updater(prev.audio) }));
  }, []);

  const handleUpdateAudio2 = useCallback((updater: (audio: AudioTrackState) => AudioTrackState) => {
    setProject((prev) => (prev.audio2 ? { ...prev, audio2: updater(prev.audio2) } : prev));
  }, []);

  const handleAttachAutoSfxAtCut = useCallback(
    (cutTime: number, sfxId: string, name: string, sfxDuration: number) => {
      const now = Date.now();
      const newEv: TimelineSfxEvent = {
        id: `sfx-tr-${now}-${Math.random().toString(36).slice(2, 6)}`,
        sfxId,
        name,
        start: Math.max(0, Number((cutTime - sfxDuration / 2).toFixed(2))),
        duration: sfxDuration,
        volume: 0.95,
        kind: 'transition',
        cutTime,
      };
      commitProject((prev) => {
        const existing = prev.sfxEvents || [];
        const kept = existing.filter((ev) => !isSfxAtCutPoint(ev, [cutTime]));
        return {
          ...prev,
          sfxEvents: [...kept, newEv].sort((a, b) => a.start - b.start),
        };
      });
      firedSfxIdsRef.current.clear();
    },
    [commitProject]
  );

  const handleApplyTransitionToAll = useCallback(
    (
      type: TransitionType,
      transitionDuration: number,
      autoSfx?: { sfxId: string; name: string; duration: number } | null
    ) => {
      commitProject((prev) => {
        const firstTrack1Id = prev.clips
          .filter((c) => (c.track ?? 1) === 1)
          .sort((a, b) => a.start - b.start)[0]?.id;
        const nextClips = prev.clips.map((c) =>
          (c.track ?? 1) === 1 && c.id !== firstTrack1Id
            ? { ...c, transitionIn: type, transitionDuration }
            : c
        );
        let nextSfxEvents = prev.sfxEvents || [];
        if (autoSfx && type !== 'none') {
          const cutPoints = getTimelineCutPoints(nextClips);
          const now = Date.now();
          const transitionEvents: TimelineSfxEvent[] = cutPoints.map((cutTime, idx) => ({
            id: `sfx-tr-${now}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
            sfxId: autoSfx.sfxId,
            name: autoSfx.name,
            start: Math.max(0, Number((cutTime - autoSfx.duration / 2).toFixed(2))),
            duration: autoSfx.duration,
            volume: 0.95,
            kind: 'transition',
            cutTime,
          }));
          const kept = nextSfxEvents.filter((ev) => !isSfxAtCutPoint(ev, cutPoints));
          nextSfxEvents = [...kept, ...transitionEvents].sort((a, b) => a.start - b.start);
        }
        return {
          ...prev,
          clips: nextClips,
          sfxEvents: nextSfxEvents,
        };
      });
      firedSfxIdsRef.current.clear();
      showToast(
        locale === 'ar'
          ? autoSfx && type !== 'none'
            ? `تم تطبيق الانتقال والصوت «${autoSfx.name}» على جميع اللقطات`
            : 'تم تطبيق الانتقال على جميع اللقطات'
          : 'Applied transition to all clips'
      );
    },
    [commitProject, locale, showToast]
  );

  const handleApplyMotionToAll = useCallback(
    (effect: MotionEffectId | 'auto-variety', intensity: number) => {
      const varietyCycle: MotionEffectId[] = [
        'zoom-in',
        'pan-right',
        'punch-zoom',
        'zoom-out',
        'pan-left',
        'handheld',
      ];
      commitProject((prev) => {
        const sortedIds = prev.clips
          .filter((c) => (c.track ?? 1) === 1)
          .sort((a, b) => a.start - b.start)
          .map((c) => c.id);
        const indexMap = new Map(sortedIds.map((id, i) => [id, i]));
        return {
          ...prev,
          clips: prev.clips.map((c) => {
            if ((c.track ?? 1) !== 1) return c;
            const i = indexMap.get(c.id) ?? 0;
            const chosen: MotionEffectId =
              effect === 'auto-variety' ? varietyCycle[i % varietyCycle.length] : effect;
            return {
              ...c,
              motion: {
                ...c.motion,
                motionEffect: chosen,
                motionIntensity: intensity,
                scaleStart: chosen === 'zoom-out' ? 1.25 : 1.0,
                scaleEnd: chosen === 'zoom-in' ? 1.25 : chosen === 'punch-zoom' ? 1.28 : 1.0,
              },
            };
          }),
        };
      });
      showToast(
        locale === 'ar'
          ? effect === 'auto-variety'
            ? 'تم توزيع حركات كاميرا متنوعة على جميع اللقطات'
            : 'تم تطبيق الحركة على جميع اللقطات'
          : 'Applied motion to all clips'
      );
    },
    [commitProject, locale, showToast]
  );

  const handleToggleSoloAudioSlot = useCallback((slot: 1 | 2) => {
    setSoloAudioSlot((curr) => (curr === slot ? null : slot));
  }, []);

  const handleToggleRecordVoice = useCallback(async () => {
    if (isRecordingVoice && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecordingVoice(false);
      if (recordTimerRef.current) {
        window.clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      showToast(
        locale === 'ar'
          ? 'المتصفح لا يدعم تسجيل الميكروفون المباشر'
          : 'Microphone recording is not supported here'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const startAt = Number(timeRef.current.toFixed(2));
      recordChunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) recordChunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(recordChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const url = URL.createObjectURL(blob);
        let peaks = Array(72)
          .fill(0)
          .map((_, idx) => 0.25 + Math.abs(Math.sin(idx * 0.5)) * 0.55);
        let dur = Math.max(1, recordingSeconds || 3);
        try {
          const analysis = await analyzeAudioBuffer(url, 108);
          if (analysis.peaks.length > 0) peaks = analysis.peaks;
          if (analysis.duration > 0.2) dur = Number(analysis.duration.toFixed(2));
        } catch {
          // keep fallback waveform
        }
        const recAsset: MediaAsset = {
          id: `rec-asset-${Date.now()}`,
          name: locale === 'ar' ? 'تعليق ميكروفون' : 'Voiceover Recording',
          kind: 'audio',
          src: url,
          duration: dur,
          isBlob: true,
        };
        setAssets((prev) => [recAsset, ...prev]);
        commitProject((prev) => ({
          ...prev,
          audio2: {
            id: `audio2-rec-${Date.now()}`,
            name: recAsset.name,
            src: url,
            isAmbientSynth: false,
            start: startAt,
            duration: dur,
            volume: 1,
            fadeIn: 0.05,
            fadeOut: 0.1,
            muted: false,
            peaks,
          },
        }));
        setRecordingSeconds(0);
        showToast(
          locale === 'ar'
            ? 'تم حفظ التسجيل الصوتي وإدراجه على حقل الصوت الثاني'
            : 'Voiceover saved onto Audio Track 2'
        );
      };

      setRecordingSeconds(0);
      setIsRecordingVoice(true);
      recordTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
      recorder.start();
      showToast(
        locale === 'ar'
          ? 'جاري تسجيل التعليق الصوتي... اضغط إيقاف عند الانتهاء'
          : 'Recording voiceover... press Stop when done'
      );
    } catch {
      showToast(
        locale === 'ar'
          ? 'يرجى السماح بالوصول إلى الميكروفون للتسجيل'
          : 'Please allow microphone access to record'
      );
    }
  }, [isRecordingVoice, recordingSeconds, commitProject, locale, showToast]);

  const handleGrabFrame = useCallback(() => {
    if (canvasRef.current) {
      exportCurrentFramePNG(canvasRef.current, project.title);
      showToast(locale === 'ar' ? 'تم حفظ الإطار الحالي كصورة' : 'Saved frame PNG');
    } else {
      const off = document.createElement('canvas');
      off.width = 1280;
      off.height = 720;
      const ctx = off.getContext('2d');
      if (ctx) {
        renderProjectFrame(ctx, project, currentTime, { mediaMap: mediaMapRef.current });
        exportCurrentFramePNG(off, project.title);
        showToast(locale === 'ar' ? 'تم حفظ الإطار الحالي كصورة' : 'Saved frame PNG');
      }
    }
  }, [project, currentTime, locale, showToast]);

  // Keyboard shortcuts (including Pinnacle Studio J/K/L shuttle & I/O In/Out marks)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const key = e.key.toLowerCase();

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (key === 'k') {
        e.preventDefault();
        handlePause();
        setPlaybackSpeed(1);
      } else if (key === 'l') {
        e.preventDefault();
        if (!isPlayingRef.current) {
          handlePlay();
        }
        setPlaybackSpeed((sp) => (sp < 1 ? 1 : sp === 1 ? 1.5 : 2));
      } else if (key === 'j') {
        e.preventDefault();
        handlePause();
        setCurrentTime((t) => Math.max(0, Number((t - 1).toFixed(2))));
      } else if (key === 'i') {
        e.preventDefault();
        setInPoint(Number(timeRef.current.toFixed(2)));
        showToast(locale === 'ar' ? 'تم تحديد نقطة البداية [' : 'Marked In [');
      } else if (key === 'o') {
        e.preventDefault();
        setOutPoint(Number(timeRef.current.toFixed(2)));
        showToast(locale === 'ar' ? 'تم تحديد نقطة النهاية ]' : 'Marked Out ]');
      } else if (key === 's' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        handleSplit();
      } else if (key === 'm') {
        e.preventDefault();
        handleAddMarker();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        // Respect RTL vs LTR frame step direction
        const dirDelta = locale === 'ar' ? -1 : 1;
        setCurrentTime((t) =>
          Math.max(0, Math.min(duration, Number((t + dirDelta / project.fps).toFixed(3))))
        );
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const dirDelta = locale === 'ar' ? 1 : -1;
        setCurrentTime((t) =>
          Math.max(0, Math.min(duration, Number((t + dirDelta / project.fps).toFixed(3))))
        );
      } else if ((e.metaKey || e.ctrlKey) && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && key === 'y') {
        e.preventDefault();
        handleRedo();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        handleDeleteClip();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    duration,
    project.fps,
    locale,
    handleSplit,
    handleAddMarker,
    handleUndo,
    handleRedo,
    handleDeleteClip,
    handleTogglePlay,
    handlePlay,
    handlePause,
    showToast,
  ]);

  const openEditorWithSheet = useCallback((tab: InspectorTab) => {
    setInspectorTab(tab);
    setActiveTab('editor');
    setAutoOpenSheetNonce((n) => n + 1);
  }, []);

  const handleLaunchQuickTool = useCallback(
    (toolId: QuickToolId) => {
      const targetClipId = selectedClip?.id;
      const isArNow = locale === 'ar';

      switch (toolId) {
        case 'ai-auto':
          setAiInitialPrompt(undefined);
          setAutoEditOpen(true);
          return;
        case 'edit-captions':
          setActiveTab('captions');
          return;
        case 'map-route':
          setAiInitialPrompt(
            isArNow
              ? 'أضف مساراً متحركاً وتقريباً سينمائياً مع عناوين توضح المراحل'
              : 'Add animated route motion with clear stage titles'
          );
          setAutoEditOpen(true);
          return;
        case 'split-screen':
          handleAddSecondaryVideoTrack();
          openEditorWithSheet('composite');
          showToast(
            isArNow
              ? 'تم تفعيل المسار الثاني لتقسيم الشاشة'
              : 'Enabled Video Track 2 for split screen'
          );
          return;
        case 'cinema-looks':
          if (targetClipId) {
            handleUpdateClip(targetClipId, (c) => ({
              ...c,
              grade: {
                ...c.grade,
                contrast: 16,
                saturation: 12,
                temperature: 8,
                vignette: 26,
                lutId: 'cinema-amber',
              },
            }));
          }
          openEditorWithSheet('color');
          showToast(isArNow ? 'تم تطبيق فلتر سينمائي على اللقطة' : 'Applied cinematic look');
          return;
        case 'chroma-key':
          if (targetClipId) {
            handleUpdateClip(targetClipId, (c) => ({
              ...c,
              chromaKey: { ...c.chromaKey, enabled: true },
            }));
          }
          openEditorWithSheet('composite');
          showToast(
            isArNow ? 'تم تفعيل إزالة الكروما والخلفية الخضراء' : 'Chroma key enabled'
          );
          return;
        case 'wave-motion':
          if (targetClipId) {
            handleUpdateClip(targetClipId, (c) => ({
              ...c,
              motion: {
                ...c.motion,
                scaleStart: 1.0,
                scaleEnd: 1.12,
                panXStart: -4,
                panXEnd: 4,
              },
              transitionIn: 'crossfade',
            }));
          }
          openEditorWithSheet('motion');
          showToast(isArNow ? 'تم تطبيق حركة الموجة الناعمة' : 'Wave motion applied');
          return;
        case 'text-3d':
        case 'stretch-text':
        case 'text-path': {
          const textMap: Record<string, string> = {
            'text-3d': isArNow ? 'عنوان بارز مميّز' : 'Featured 3D Title',
            'stretch-text': isArNow ? 'نـــص مـــمـــدود' : 'STRETCHED TITLE',
            'text-path': isArNow ? 'نص متناغم مع الحركة' : 'Dynamic Path Title',
          };
          const newCap: CaptionItem = {
            id: `tool-cap-${Date.now()}`,
            text: textMap[toolId],
            start: Number(Math.max(0, Math.min(duration - 0.5, currentTime)).toFixed(2)),
            end: Number(Math.min(Math.max(duration, currentTime + 2.5), currentTime + 2.5).toFixed(2)),
            style: toolId === 'text-3d' ? 'bold-pop' : 'cinema',
            positionY: toolId === 'text-path' ? 78 : 50,
            fontScale: toolId === 'stretch-text' ? 1.2 : 1.15,
            color: toolId === 'stretch-text' ? '#E2C275' : '#FFFFFF',
          };
          commitProject((prev) => ({ ...prev, captions: [...prev.captions, newCap] }));
          setSelectedCaptionId(newCap.id);
          setActiveTab('editor');
          showToast(
            isArNow ? 'تمت إضافة النص فوق الفيديو عند المؤشر' : 'Added title onto preview'
          );
          return;
        }
        case 'flash':
          if (targetClipId) {
            handleUpdateClip(targetClipId, (c) => ({
              ...c,
              transitionIn: 'dip-white',
              transitionDuration: 0.35,
              grade: { ...c.grade, exposure: Math.min(40, c.grade.exposure + 14) },
            }));
          }
          setActiveTab('editor');
          showToast(
            isArNow ? 'تم تفعيل مؤثر الفلاش الضوئي على اللقطة' : 'Flash effect activated'
          );
          return;
        case 'scenes-3d':
        case 'shapes-3d':
          setAiInitialPrompt(
            toolId === 'scenes-3d'
              ? isArNow
                ? 'حوّل المشاهد بحركة كاميرا ديناميكية وانتقالات ثلاثية الأبعاد'
                : 'Add dynamic 3D-style camera motion and transitions'
              : isArNow
                ? 'أضف إيقاعاً بصرياً حديثاً مع عناوين وأشكال جرافيك متناسقة'
                : 'Add sleek geometric motion titles and pacing'
          );
          setAutoEditOpen(true);
          return;
        case 'face-retouch':
          if (targetClipId) {
            handleUpdateClip(targetClipId, (c) => ({
              ...c,
              grade: {
                ...c.grade,
                exposure: 8,
                highlights: -8,
                shadows: 12,
                temperature: 6,
                sharpen: 14,
                fade: 4,
              },
            }));
          }
          openEditorWithSheet('color');
          showToast(isArNow ? 'تم تطبيق تحسين الإضاءة والبشرة' : 'Portrait enhancement applied');
          return;
        case 'long-to-reels':
          commitProject((prev) => ({
            ...prev,
            aspectRatio: '9:16',
            safeZone: 'none',
          }));
          setAiInitialPrompt(
            isArNow
              ? 'حوّل هذا الفيديو إلى مقطع ريلز 30 ثانية مع ترجمة عربية وتكبير سريع'
              : 'Turn this into a 30s vertical Reel with synced captions and zoom cuts'
          );
          setAutoEditOpen(true);
          return;
        case 'vfx-fx':
          if (targetClipId) {
            handleUpdateClip(targetClipId, (c) => ({
              ...c,
              grade: { ...c.grade, contrast: 20, grain: 16, vignette: 30 },
              transitionIn: 'zoom-in',
            }));
          }
          openEditorWithSheet('color');
          showToast(isArNow ? 'تم تفعيل المؤثرات البصرية' : 'Visual FX applied');
          return;
        case 'liquid-glass':
          if (targetClipId) {
            handleUpdateClip(targetClipId, (c) => ({
              ...c,
              grade: {
                ...c.grade,
                temperature: -12,
                fade: 16,
                highlights: 14,
                contrast: 10,
                saturation: -8,
              },
            }));
          }
          openEditorWithSheet('color');
          showToast(isArNow ? 'تم تطبيق تأثير الزجاج السائل' : 'Liquid glass grade applied');
          return;
        case 'music':
        case 'studio-audio':
        case 'sound-library':
          if (toolId === 'studio-audio') {
            handleUpdateAudio((a) => ({
              ...a,
              volume: 0.9,
              fadeIn: 0.25,
              fadeOut: 0.4,
              muted: false,
            }));
          } else if (toolId === 'music') {
            handleUpdateAudio((a) => ({ ...a, muted: false }));
          }
          openEditorWithSheet('audio');
          showToast(
            isArNow ? 'تم فتح لوحة الصوت والموسيقى' : 'Opened Audio & Music controls'
          );
          return;
        case 'stickers': {
          const sticker: CaptionItem = {
            id: `sticker-${Date.now()}`,
            text: isArNow ? '★ مميّز ★' : '★ FEATURED ★',
            start: Number(Math.max(0, Math.min(duration - 0.5, currentTime)).toFixed(2)),
            end: Number(Math.min(Math.max(duration, currentTime + 2.5), currentTime + 2.5).toFixed(2)),
            style: 'bold-pop',
            positionY: 22,
            fontScale: 1.0,
            color: '#E2C275',
          };
          commitProject((prev) => ({ ...prev, captions: [...prev.captions, sticker] }));
          setSelectedCaptionId(sticker.id);
          setActiveTab('editor');
          showToast(isArNow ? 'تمت إضافة الملصق على الشاشة' : 'Sticker added to canvas');
          return;
        }
        case 'templates':
          if (targetClipId) {
            handleUpdateClip(targetClipId, (c) => ({
              ...c,
              grade: {
                ...c.grade,
                contrast: 14,
                saturation: 10,
                vignette: 22,
                lutId: 'kodak-matte',
              },
              transitionIn: 'crossfade',
            }));
          }
          handleAddCaption();
          setActiveTab('editor');
          showToast(
            isArNow ? 'تم تطبيق قالب الألوان والعنوان الجاهز' : 'Applied ready template'
          );
          return;
        case 'pixel':
          if (targetClipId) {
            handleUpdateClip(targetClipId, (c) => ({
              ...c,
              grade: { ...c.grade, contrast: 28, sharpen: 40, grain: 28, fade: 8 },
            }));
          }
          openEditorWithSheet('color');
          showToast(isArNow ? 'تم تطبيق طابع البكسل الكلاسيكي' : 'Retro pixel look applied');
          return;
        case 'carousel-3d':
          if (targetClipId) {
            handleUpdateClip(targetClipId, (c) => ({
              ...c,
              motion: {
                ...c.motion,
                scaleStart: 1.05,
                scaleEnd: 1.15,
                panXStart: 5,
                panXEnd: -5,
                rotation: 1.5,
              },
            }));
          }
          openEditorWithSheet('motion');
          showToast(isArNow ? 'تم تفعيل حركة العرض الدائري' : '3D carousel motion enabled');
          return;
      }
    },
    [
      selectedClip,
      locale,
      duration,
      currentTime,
      handleAddSecondaryVideoTrack,
      openEditorWithSheet,
      handleUpdateClip,
      handleUpdateAudio,
      handleAddCaption,
      commitProject,
      showToast,
    ]
  );

  return (
    <div className="h-dvh w-full overflow-hidden bg-[#090A0F] text-[#F4F5F7] flex flex-col">
      <SplashScreen />
      {/* Compact Header for Secondary Views */}
      {activeTab !== 'home' && activeTab !== 'editor' && (
        <header className="shrink-0 h-14 px-3 sm:px-5 bg-[#090A0F] border-b border-white/[0.06] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setActiveTab('editor')}
              className="w-9 h-9 rounded-full bg-white/[0.05] hover:bg-white/[0.1] flex items-center justify-center text-[#F4F5F7] shrink-0 transition-colors"
              aria-label={locale === 'ar' ? 'العودة للمحرر' : 'Back to Editor'}
            >
              <ChevronRight className={`w-5 h-5 ${locale === 'ar' ? '' : 'rotate-180'}`} />
            </button>
            <h1 className="text-sm font-bold text-white truncate">
              {activeTab === 'media' &&
                (mediaViewSection === 'projects'
                  ? locale === 'ar'
                    ? 'مشاريعي والمسودات'
                    : 'My Projects & Drafts'
                  : locale === 'ar'
                    ? 'الوسائط والمشاريع'
                    : 'Media & Projects')}
              {activeTab === 'captions' && (locale === 'ar' ? 'استوديو النصوص والترجمة' : 'Captions Studio')}
              {activeTab === 'ai' && (locale === 'ar' ? 'المحادثات ومساعد الذكاء الاصطناعي' : 'AI Studio')}
              {activeTab === 'export' && (locale === 'ar' ? 'تصدير الفيديو النهائي' : 'Export Video')}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleBackHome}
              className="h-9 px-3 rounded-full bg-[#13151D] border border-white/10 text-xs font-semibold text-[#C5CBD9] hover:text-white transition-colors"
            >
              {locale === 'ar' ? 'الرئيسية' : 'Home'}
            </button>
            {activeTab !== 'export' && (
              <button
                type="button"
                onClick={() => setActiveTab('export')}
                className="h-9 px-4 rounded-2xl bg-[#E2C275] hover:bg-[#ECD08B] text-[#090A0F] text-xs font-extrabold flex items-center gap-1.5 transition-colors"
              >
                <Upload className="w-3.5 h-3.5 stroke-[2.4]" />
                <span>{locale === 'ar' ? 'تصدير' : 'Export'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setAiInitialPrompt(undefined);
                setAutoEditOpen(true);
              }}
              className="w-9 h-9 rounded-full p-[2px] ai-orb-ring flex items-center justify-center"
              aria-label={locale === 'ar' ? 'المساعد الذكي AI' : 'AI Assistant'}
            >
              <span className="w-full h-full rounded-full bg-[#13151D] flex items-center justify-center text-white">
                <Sparkles className="w-4 h-4" />
              </span>
            </button>
          </div>
        </header>
      )}

      {activeTab === 'home' && (
        <HomeScreen
          locale={locale}
          hasApiKey={hasApiKey}
          currentProject={project}
          resumeTimeSec={resumeTimeSec}
          lastEditedLabel={lastEditedLabel}
          assets={assets}
          recentSnapshots={snapshots}
          onStartManual={() => setManualSheetOpen(true)}
          onContinueCurrentProject={handleContinueCurrentProject}
          onOpenAiWithPrompt={(prompt, applyToCurrent = true) => {
            setAiInitialPresetId(null);
            setAiInitialPrompt(prompt);
            if (applyToCurrent && project.clips.length > 0) {
              handleContinueCurrentProject();
            } else if (!applyToCurrent) {
              resetEditorToCleanProject();
            }
            setAutoEditOpen(true);
          }}
          onOpenPhotoToVideo={() => setPhotoToVideoOpen(true)}
          onSelectAiPreset={(preset) => {
            // Wipe previous template layers immediately while keeping the original video file/element intact
            if (project.clips.length > 0) {
              resetTemplateLayersOnly({
                commitState: true,
                preservePrimaryAudioIfExternal: true,
              });
            }
            setAiInitialPresetId(preset.id);
            setAiInitialPrompt(locale === 'ar' ? preset.promptAr : preset.promptEn);
            setAutoEditOpen(true);
          }}
          onOpenProjects={() => {
            setMediaViewSection('projects');
            setActiveTab('media');
          }}
          onOpenChat={() => setActiveTab('ai')}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenFeature={(target) => {
            if (target === 'captions') setActiveTab('captions');
            else if (target === 'silence') {
              handleContinueCurrentProject();
              handleSmartCutSilence();
            } else if (target === 'flash') {
              handleLaunchQuickTool('flash');
            } else {
              handleLaunchQuickTool('templates');
            }
          }}
          onLaunchQuickTool={handleLaunchQuickTool}
          onRestoreSnapshot={(id) => {
            handleRestoreSnapshot(id);
            setResumeTimeSec(0);
            setActiveTab('editor');
          }}
        />
      )}

      {activeTab === 'editor' && (
        <EditorWorkspace
          project={project}
          duration={duration}
          currentTime={currentTime}
          isPlaying={isPlaying}
          isLooping={isLooping}
          canUndo={past.length > 0}
          canRedo={future.length > 0}
          hasApiKey={hasApiKey}
          locale={locale}
          canvasRef={canvasRef}
          canvasSize={previewCanvasSize}
          selectedClip={selectedClip}
          selectedClipId={selectedClip?.id ?? null}
          selectedCaptionId={selectedCaptionId}
          assets={assets}
          inspectorTab={inspectorTab}
          autoOpenSheetNonce={autoOpenSheetNonce}
          autoOpenEditorialNonce={autoOpenEditorialNonce}
          renderTick={renderTick}
          snapEnabled={snapEnabled}
          zoom={zoom}
          soloAudioSlot={soloAudioSlot}
          isRecordingVoice={isRecordingVoice}
          recordingSeconds={recordingSeconds}
          onBackHome={handleBackHome}
          onUnmountCleanup={releaseEditorResources}
          onExportClick={() => setActiveTab('export')}
          onOpenAiModal={() => {
            setAiInitialPresetId(null);
            setAiInitialPrompt(undefined);
            setAutoEditOpen(true);
          }}
          onSelectAiPreset={(preset) => {
            if (project.clips.length > 0) {
              resetTemplateLayersOnly({
                commitState: true,
                preservePrimaryAudioIfExternal: true,
              });
            }
            setAiInitialPresetId(preset.id);
            setAiInitialPrompt(locale === 'ar' ? preset.promptAr : preset.promptEn);
            setAutoEditOpen(true);
          }}
          onOpenPhotoToVideo={() => setPhotoToVideoOpen(true)}
          onOpenCaptions={() => setActiveTab('captions')}
          onOpenMedia={() => {
            setMediaViewSection('media');
            setActiveTab('media');
          }}
          onOpenAiStudio={() => setActiveTab('ai')}
          onTogglePlay={handleTogglePlay}
          onPausePlayback={pausePlaybackNow}
          onSeek={(t) => {
            const clamped = Math.max(0, Math.min(duration, t));
            if (Math.abs(clamped - timeRef.current) < 0.005) return;
            timeRef.current = clamped;
            pendingSeekRef.current = true;
            firedSfxIdsRef.current.clear();
            firedMotionIdsRef.current.clear();
            setCurrentTime(clamped);
            const seekClip = project.clips.find(
              (c) => (c.track ?? 1) === 1 && c.kind === 'video' && clamped >= c.start && clamped < c.start + c.duration
            );
            if (seekClip) {
              const { vid } = resolveActiveVideoElement(seekClip);
              if (vid && vid.readyState >= 1 && !vid.seeking) {
                const target = Math.max(0, seekClip.sourceIn + (clamped - seekClip.start) * (seekClip.motion.speed || 1));
                const safeTarget =
                  Number.isFinite(vid.duration) && vid.duration > 0.05
                    ? Math.min(vid.duration - 0.02, target)
                    : target;
                try {
                  vid.currentTime = safeTarget;
                } catch {
                  // ignore seek error before metadata
                }
              }
            }
            drawFrameRef.current(clamped, isPlayingRef.current);
          }}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onAddMarker={handleAddMarker}
          onRemoveMarker={handleRemoveMarker}
          onSplit={handleSplit}
          onAutoSplitForTransitions={handleAutoSplitForTransitions}
          onDuplicate={handleDuplicate}
          onDeleteClip={handleDeleteClip}
          onGrabFrame={handleGrabFrame}
          onSmartCutSilence={handleSmartCutSilence}
          onDetectBeats={handleDetectBeats}
          onDetectSilence={handleDetectSilence}
          onAddCaption={handleAddCaption}
          onUpdateCaption={handleUpdateCaption}
          onUpdateAllCaptions={(patch) => {
            commitProject((prev) => ({
              ...prev,
              captions: prev.captions.map((c) => ({ ...c, ...patch })),
            }));
          }}
          onApplyCaptionTemplateAll={(style, highlightColor, color, extra) => {
            commitProject((prev) => {
              const isEd = style === 'editorial-news';
              const nextHighlight =
                highlightColor &&
                (!isEd || (highlightColor !== '#FF3B30' && highlightColor !== '#EF4444'))
                  ? highlightColor
                  : isEd
                    ? '#FF2D55'
                    : undefined;
              const mapped = prev.captions.map((c) => ({
                ...c,
                ...(isEd ? { text: normalizeEditorialNumbersInText(c.text) } : {}),
                style,
                templateId: undefined,
                textTemplateId: undefined,
                ...(extra || {}),
                ...(isEd ? { positionY: 23, fontFamily: 'Cairo', animationId: 'news-ticker' as TextAnimationId } : {}),
                ...(nextHighlight ? { highlightColor: nextHighlight } : {}),
                ...(color ? { color } : {}),
              }));
              return {
                ...prev,
                captions: mapped,
              };
            });
          }}
          onToggleWordPopAutoZoom={(enabled) => {
            commitProject((prev) => ({
              ...prev,
              wordPopAutoZoom: enabled,
            }));
          }}
          onApplyEditorialNewsSuite={handleApplyEditorialNewsSuite}
          onToggleEditorialSlowZoom={handleToggleEditorialSlowZoom}
          onToggleEditorialDucking={handleToggleEditorialDucking}
          onAddFloatingCard={handleAddFloatingCard}
          onUpdateFloatingCard={handleUpdateFloatingCard}
          onDeleteFloatingCard={handleDeleteFloatingCard}
          onUpdateSpeakerBadge={handleUpdateSpeakerBadge}
          onUpdateCaptionSfx={(patch, applyAllLines) => {
            commitProject((prev) => ({
              ...prev,
              captionSfx: {
                ...DEFAULT_CAPTION_SFX,
                ...(prev.captionSfx || {}),
                ...patch,
              },
              ...(applyAllLines
                ? {
                    captions: prev.captions.map((c) => ({
                      ...c,
                      sfxId: undefined,
                    })),
                  }
                : {}),
            }));
          }}
          onProofreadCaptions={() => handleProofreadCaptions('auto')}
          onDeleteCaption={handleDeleteCaption}
          onSelectClip={(id) => {
            setSelectedClipId(id);
            setSelectedCaptionId(null);
          }}
          onSelectCaption={setSelectedCaptionId}
          onShiftAllCaptions={handleShiftAllCaptions}
          onMergeCaptionsIntoThreeWords={handleMergeCaptionsIntoThreeWords}
          onExtendCaptionsForSinging={handleExtendCaptionsForSinging}
          onUpdateClip={handleUpdateClip}
          onApplyTransitionToAll={handleApplyTransitionToAll}
          onApplyMotionToAll={handleApplyMotionToAll}
          onAttachAutoSfxAtCut={handleAttachAutoSfxAtCut}
          onUpdateAudio={handleUpdateAudio}
          onUpdateAudio2={handleUpdateAudio2}
          onAddAudioTrack2={handleAddAudioTrack2}
          onAddAssetToTimeline={handleAddAssetToTimeline}
          onAutoColor={handleAutoColor}
          onApplyColorFilter={handleApplyColorFilter}
          compareSplit={compareSplit}
          onCompareSplitChange={setCompareSplit}
          onAspectChange={(r: AspectRatio) => commitProject((prev) => ({ ...prev, aspectRatio: r }))}
          onSafeZoneChange={(z: SafeZoneMode) => commitProject((prev) => ({ ...prev, safeZone: z }))}
          onToggleFullscreen={handleToggleLandscapeFullscreen}
          onInspectorTabChange={setInspectorTab}
          onToggleSnap={() => setSnapEnabled((s) => !s)}
          onZoomChange={setZoom}
          onToggleRecordVoice={handleToggleRecordVoice}
          onImportAudioFileToSlot={handleImportAudioFileToSlot}
          onImportMediaToTrack2={handleImportMediaToTrack2}
          onAddSecondaryVideoTrack={handleAddSecondaryVideoTrack}
          onCloseSecondaryVideoTrack={handleCloseSecondaryVideoTrack}
          onToggleSecondaryVideoVisible={handleToggleSecondaryVideoVisible}
          onReopenAudioTrack1={handleReopenAudioTrack1}
          onCloseAudioTrack={handleCloseAudioTrack}
          onToggleAudioMuteSlot={handleToggleAudioMuteSlot}
          onToggleSoloAudioSlot={handleToggleSoloAudioSlot}
          onClearAudioSlot={handleClearAudioSlot}
          onResizeClip={handleResizeClip}
          onDragClipStart={handleDragClipStart}
          onAddSfxEvent={handleAddSfxEvent}
          onApplyTransitionSfxToAll={handleApplyTransitionSfxToAll}
          onUpdateSfxEvent={handleUpdateSfxEvent}
          onDeleteSfxEvent={handleDeleteSfxEvent}
          onToggleMuteVideoTrack={handleToggleMuteVideoTrack}
          onUseMusicPreset={handleUseMusicPreset}
          onVoiceoverGenerated={handleVoiceoverGenerated}
          onAddCustomCaption={handleAddCustomCaption}
          onAddMotionGraphic={handleAddMotionGraphic}
          onDeleteMotionGraphic={handleDeleteMotionGraphic}
          onToolbarAction={(action) => {
            switch (action) {
              case 'bg-lines':
                handleLaunchQuickTool('text-3d');
                return;
              case 'chroma-key':
                handleLaunchQuickTool('chroma-key');
                return;
              case 'wave':
                handleLaunchQuickTool('wave-motion');
                return;
              case 'edit-captions':
              case 'caption-styles':
              case 'auto-captions':
                setActiveTab('captions');
                return;
              case 'map-route':
                handleLaunchQuickTool('map-route');
                return;
              case 'popout-3d':
                handleLaunchQuickTool('text-3d');
                return;
              case 'split-screen':
                handleLaunchQuickTool('split-screen');
                return;
              case 'stretch-text':
                handleLaunchQuickTool('stretch-text');
                return;
              case 'flash':
                handleLaunchQuickTool('flash');
                return;
              case 'face-retouch':
                handleLaunchQuickTool('face-retouch');
                return;
              case 'scenes-3d':
                handleLaunchQuickTool('scenes-3d');
                return;
              case 'add-text':
                handleAddCaption();
                return;
              case 'liquid-glass':
                handleLaunchQuickTool('liquid-glass');
                return;
              case 'stickers':
                handleLaunchQuickTool('stickers');
                return;
              case 'visual-fx':
                handleLaunchQuickTool('vfx-fx');
                return;
              case 'templates':
                handleLaunchQuickTool('templates');
                return;
              case 'pixel':
                handleLaunchQuickTool('pixel');
                return;
              case 'text-path':
                handleLaunchQuickTool('text-path');
                return;
              case 'shapes-3d':
                handleLaunchQuickTool('shapes-3d');
                return;
              case 'carousel-3d':
                handleLaunchQuickTool('carousel-3d');
                return;
              case 'cut-by-speech':
                setAiInitialPrompt(
                  locale === 'ar'
                    ? 'احذف الصمت والتكرار واقطع اللقطات بناءً على الكلام المنطوق'
                    : 'Trim pauses and cut clips based on spoken transcript'
                );
                setAutoEditOpen(true);
                return;
              default:
                openEditorWithSheet('color');
            }
          }}
        />
      )}

      {activeTab === 'media' && (
        <MediaView
          assets={assets}
          snapshots={snapshots}
          locale={locale}
          initialSection={mediaViewSection}
          currentProject={project}
          resumeTimeSec={resumeTimeSec}
          onContinueCurrentProject={handleContinueCurrentProject}
          onImportFiles={handleImportFiles}
          onAddAssetToTimeline={handleAddAssetToTimeline}
          onSaveSnapshot={handleSaveSnapshot}
          onRestoreSnapshot={(id) => {
            handleRestoreSnapshot(id);
            setResumeTimeSec(0);
            setActiveTab('editor');
          }}
          onDeleteSnapshot={(id) => setSnapshots((prev) => prev.filter((s) => s.id !== id))}
          onNewProject={() => setNewProjectOpen(true)}
          onExtractAudioFromAsset={(asset) => handleExtractAudioFromAsset(asset, 0, true)}
        />
      )}

      {activeTab === 'captions' && (
        <CaptionsView
          captions={project.captions}
          currentTime={currentTime}
          duration={duration}
          selectedCaptionId={selectedCaptionId}
          locale={locale}
          captionSfx={project.captionSfx}
          onSelectCaption={setSelectedCaptionId}
          onPausePlayback={pausePlaybackNow}
          onAddCaption={handleAddCaption}
          onUpdateCaption={handleUpdateCaption}
          onUpdateAllCaptions={(patch) => {
            commitProject((prev) => ({
              ...prev,
              captions: prev.captions.map((c) => ({ ...c, ...patch })),
            }));
          }}
          wordPopAutoZoom={Boolean(project.wordPopAutoZoom)}
          onToggleWordPopAutoZoom={(enabled) => {
            commitProject((prev) => ({
              ...prev,
              wordPopAutoZoom: enabled,
            }));
          }}
          onOpenEditorialNews={() => {
            setActiveTab('editor');
            setAutoOpenEditorialNonce((n) => n + 1);
          }}
          onApplyTemplateAll={(style, highlightColor, color) => {
            commitProject((prev) => {
              const isEd = style === 'editorial-news';
              const nextHighlight =
                highlightColor &&
                (!isEd || (highlightColor !== '#FF3B30' && highlightColor !== '#EF4444'))
                  ? highlightColor
                  : isEd
                    ? '#FF2D55'
                    : undefined;
              const mapped = prev.captions.map((c) => ({
                ...c,
                ...(isEd ? { text: normalizeEditorialNumbersInText(c.text) } : {}),
                style,
                templateId: undefined,
                textTemplateId: undefined,
                ...(isEd ? { positionY: 23, fontFamily: 'Cairo', animationId: 'news-ticker' as TextAnimationId } : {}),
                ...(nextHighlight ? { highlightColor: nextHighlight } : {}),
                ...(color ? { color } : {}),
              }));
              return {
                ...prev,
                captions: mapped,
              };
            });
          }}
          onUpdateCaptionSfx={(patch, applyAllLines) => {
            commitProject((prev) => ({
              ...prev,
              captionSfx: {
                ...DEFAULT_CAPTION_SFX,
                ...(prev.captionSfx || {}),
                ...patch,
              },
              ...(applyAllLines
                ? {
                    captions: prev.captions.map((c) => ({
                      ...c,
                      sfxId: undefined,
                    })),
                  }
                : {}),
            }));
          }}
          onShiftAllCaptions={handleShiftAllCaptions}
          onMergeCaptionsIntoThreeWords={handleMergeCaptionsIntoThreeWords}
          onExtendCaptionsForSinging={handleExtendCaptionsForSinging}
          onDeleteCaption={handleDeleteCaption}
          onJumpTo={(t) => {
            setCurrentTime(Math.max(0, Math.min(duration, t)));
            setActiveTab('editor');
          }}
          onImportSRT={handleImportSRT}
          onExportSRT={() => {
            exportSRT(project);
            showToast(copy.downloadReady);
          }}
          onExportVTT={() => {
            exportVTT(project);
            showToast(copy.downloadReady);
          }}
          onAutoTranscribeVideo={async (onStatus, dialect, contextHint) => {
            try {
              const targetVideo =
                project.clips.find((c) => (c.track ?? 1) === 1 && c.kind === 'video') ||
                project.clips.find((c) => c.kind === 'video');
              const src =
                (targetVideo ? resolveClipSourceUrl(targetVideo) || targetVideo.src : null) ||
                (project.audio.src && !project.audio.isAmbientSynth ? project.audio.src : null) ||
                (project.audio2?.src && !project.audio2.isAmbientSynth ? project.audio2.src : null);
              if (!src) {
                return {
                  count: 0,
                  error:
                    locale === 'ar'
                      ? 'أضف فيديو أو ملف صوت إلى المخطط الزمني أولاً.'
                      : 'Add a video or audio clip to the timeline first.',
                };
              }
              const res = await transcribeMediaUrl(
                src,
                locale,
                onStatus,
                undefined,
                dialect,
                undefined,
                contextHint
              );
              const rawCaps = res.captions?.length ? res.captions : res.segments || [];
              if (!rawCaps.length) {
                return {
                  count: 0,
                  error:
                    res.error ||
                    (locale === 'ar'
                      ? 'لم يتم رصد كلام مع توقيت واضح في الفيديو.'
                      : 'No clear timestamped speech detected.'),
                };
              }
              const trackForDur = targetVideo ? (targetVideo.track ?? 1) : 1;
              const totalVideoDur = Math.max(
                1,
                project.clips
                  .filter((c) => (c.track ?? 1) === trackForDur)
                  .reduce((m, c) => Math.max(m, c.start + c.duration), 0) || res.duration
              );
              const savedOffset = getStoredCaptionOffset();
              const stamp = Date.now();
              const existingCap = project.captions[0];
              const inheritedStyle: CaptionStyleId =
                existingCap?.style ||
                (project.editorialDucking || project.editorialSlowZoom
                  ? 'editorial-news'
                  : 'cinema');
              const isEdStyle = inheritedStyle === 'editorial-news';
              const styleMeta = CAPTION_STYLES.find((s) => s.id === inheritedStyle);
              // Use Gemini's captions array DIRECTLY with its exact start/end timestamps + user offset!
              const items: CaptionItem[] = rawCaps.map((seg, i) => {
                const start = Number(
                  Math.max(0, Math.min(totalVideoDur - 0.05, seg.start + savedOffset)).toFixed(3)
                );
                const end = Number(
                  Math.max(start + 0.08, Math.min(totalVideoDur, seg.end + savedOffset)).toFixed(3)
                );
                return {
                  id: `auto-cap-${stamp}-${i}`,
                  text: isEdStyle ? normalizeEditorialNumbersInText(seg.text) : seg.text,
                  start,
                  end,
                  style: inheritedStyle,
                  positionY: isEdStyle ? 23 : existingCap?.positionY ?? 82,
                  fontScale: existingCap?.fontScale ?? 1,
                  ...(isEdStyle ? { fontFamily: 'Cairo', animationId: 'news-ticker' as TextAnimationId } : {}),
                  color: existingCap?.color || styleMeta?.defaultColor || '#FFFFFF',
                  highlightColor: isEdStyle
                    ? '#FF2D55'
                    : existingCap?.highlightColor || styleMeta?.defaultHighlight,
                };
              });
              commitProject((prev) => ({ ...prev, captions: items }));
              showToast(
                locale === 'ar'
                  ? `تم تفريغ ${items.length} شريحة منطوقة بتوقيتها الدقيق فوق الفيديو!`
                  : `Transcribed ${items.length} accurately synced captions!`
              );
              return { count: items.length, error: null };
            } catch (err) {
              return {
                count: 0,
                error:
                  (err as Error)?.message ||
                  (locale === 'ar'
                    ? 'حدث خطأ أثناء تفريغ كلام الفيديو.'
                    : 'Unexpected error while transcribing video.'),
              };
            }
          }}
          onProofreadCaptions={handleProofreadCaptions}
        />
      )}

      {activeTab === 'ai' && (
        <AiStudioView
          project={project}
          duration={duration}
          locale={locale}
          onCaptureFrameBase64={handleCaptureFrameBase64}
          onApplyCaptions={(items) => {
            commitProject((prev) => ({ ...prev, captions: items }));
            setActiveTab('editor');
            showToast(
              locale === 'ar'
                ? `تم إدراج ${items.length} شريحة ترجمة على المخطط الزمني`
                : `Inserted ${items.length} captions onto timeline`
            );
          }}
          onApplyVoiceover={handleApplyVoiceover}
          onApplyAiGrade={handleApplyAiGrade}
          onUpdateProjectTitle={(title) => {
            setProject((prev) => ({ ...prev, title }));
            showToast(locale === 'ar' ? 'تم تحديث اسم المشروع' : 'Project title updated');
          }}
        />
      )}

      {activeTab === 'export' && (
        <ExportView
          project={project}
          duration={duration}
          locale={locale}
          onUpdateTitle={(title) => setProject((prev) => ({ ...prev, title }))}
          onAspectChange={(r) => commitProject((prev) => ({ ...prev, aspectRatio: r }))}
          onExportWebM={async (onProgress) => {
            const res = await exportTimelineWebM(project, mediaMapRef.current, onProgress);
            if (res.ok) {
              showToast(
                res.isNative && res.displayPath
                  ? locale === 'ar'
                    ? `تم حفظ الفيديو في: ${res.displayPath}`
                    : `Saved to: ${res.displayPath}`
                  : copy.downloadReady
              );
            }
            return res;
          }}
          onShareExport={(result) => shareExportedVideo(result, locale)}
          onExportPNG={handleGrabFrame}
          onExportSRT={() => {
            exportSRT(project);
            showToast(copy.downloadReady);
          }}
          onExportVTT={() => {
            exportVTT(project);
            showToast(copy.downloadReady);
          }}
          onExportEDL={() => {
            exportCMX3600EDL(project);
            showToast(copy.downloadReady);
          }}
          onExportJSON={() => {
            exportProjectJSON(project);
            showToast(copy.downloadReady);
          }}
        />
      )}

      <NewProjectModal
        open={newProjectOpen}
        locale={locale}
        hasCurrentClips={project.clips.length > 0}
        onClose={() => setNewProjectOpen(false)}
        onCreate={handleCreateNewProject}
      />

      <AiAutoEditModal
        open={autoEditOpen}
        project={project}
        locale={locale}
        initialPrompt={aiInitialPrompt}
        initialPresetId={aiInitialPresetId}
        onAspectChange={(ratio) => commitProject((prev) => ({ ...prev, aspectRatio: ratio }))}
        onClose={() => {
          setAutoEditOpen(false);
          setAiInitialPresetId(null);
          setHasApiKey(Boolean(getStoredGeminiApiKey()));
        }}
        onGoManual={() => {
          setAutoEditOpen(false);
          setActiveTab('editor');
        }}
        onImportClick={() => {
          setMediaViewSection('media');
          setActiveTab('media');
        }}
        onImportVideoDirect={async (file) => {
          const url = URL.createObjectURL(file);
          const isVideo = file.type.startsWith('video/');
          let dur = 4.5;
          let mediaW: number | undefined;
          let mediaH: number | undefined;
          if (isVideo) {
            const meta = await new Promise<{ dur: number; w?: number; h?: number }>((resolve) => {
              const el = document.createElement('video');
              el.crossOrigin = 'anonymous';
              el.preload = 'metadata';
              el.onloadedmetadata = () =>
                resolve({
                  dur: Number((el.duration || 5).toFixed(2)),
                  w: el.videoWidth > 0 ? el.videoWidth : undefined,
                  h: el.videoHeight > 0 ? el.videoHeight : undefined,
                });
              el.onerror = () => resolve({ dur: 5 });
              el.src = url;
            });
            dur = meta.dur;
            mediaW = meta.w;
            mediaH = meta.h;
          }
          const newAssetId = `asset-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          registerProjectMedia({
            mediaId: newAssetId,
            name: file.name.replace(/\.[^/.]+$/, ''),
            kind: isVideo ? 'video' : 'image',
            file,
            blobUrl: url,
            duration: dur,
            width: mediaW,
            height: mediaH,
            isMasterVideo: isVideo,
          });
          const newAsset: MediaAsset = {
            id: newAssetId,
            name: file.name.replace(/\.[^/.]+$/, ''),
            kind: isVideo ? 'video' : 'image',
            src: url,
            duration: dur,
            width: mediaW,
            height: mediaH,
            isBlob: true,
          };
          setAssets((prev) => [newAsset, ...prev]);
          await handleAddAssetToTimeline(newAsset);
        }}
        onApplyAutoEdit={handleApplyAutoEdit}
      />

      <SettingsModal
        open={settingsOpen}
        locale={locale}
        onClose={() => {
          setSettingsOpen(false);
          setHasApiKey(Boolean(getStoredGeminiApiKey()));
        }}
        onToggleLocale={() => setLocale((l) => (l === 'ar' ? 'en' : 'ar'))}
        onSaved={(msg) => {
          setHasApiKey(Boolean(getStoredGeminiApiKey()));
          showToast(msg);
        }}
      />

      <ManualEditSheet
        open={manualSheetOpen}
        locale={locale}
        initialAspectRatio="9:16"
        onClose={() => setManualSheetOpen(false)}
        onSelectMedia={async (files, chosenAspect) => {
          setManualSheetOpen(false);
          if (files.length === 0) return;

          const newEntries: Array<{ asset: MediaAsset; file: File }> = [];
          const newAssets: MediaAsset[] = [];
          const newClips: VideoClip[] = [];
          let cursor = 0;
          let firstVideoAsset: MediaAsset | null = null;

          for (const file of files) {
            const url = URL.createObjectURL(file);
            const isVideo = file.type.startsWith('video/');
            let dur = 4.5;
            let mediaW: number | undefined;
            let mediaH: number | undefined;

            if (isVideo) {
              const meta = await new Promise<{ dur: number; w?: number; h?: number }>((resolve) => {
                const el = document.createElement('video');
                el.crossOrigin = 'anonymous';
                el.preload = 'metadata';
                el.onloadedmetadata = () =>
                  resolve({
                    dur: Number((el.duration || 5).toFixed(2)),
                    w: el.videoWidth > 0 ? el.videoWidth : undefined,
                    h: el.videoHeight > 0 ? el.videoHeight : undefined,
                  });
                el.onerror = () => resolve({ dur: 5 });
                el.src = url;
              });
              dur = Math.max(1.5, Math.min(180, meta.dur));
              mediaW = meta.w;
              mediaH = meta.h;
            }

            const assetId = `asset-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
            const asset: MediaAsset = {
              id: assetId,
              name: file.name.replace(/\.[^/.]+$/, ''),
              kind: isVideo ? 'video' : 'image',
              src: url,
              duration: dur,
              width: mediaW,
              height: mediaH,
              isBlob: true,
            };
            newEntries.push({ asset, file });
            newAssets.push(asset);
            if (isVideo && !firstVideoAsset) firstVideoAsset = asset;

            newClips.push({
              id: `clip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              assetId,
              mediaId: assetId,
              sourceUrl: asset.src,
              name: asset.name,
              kind: isVideo ? 'video' : 'image',
              src: asset.src,
              start: Number(cursor.toFixed(2)),
              duration: dur,
              sourceIn: 0,
              sourceDuration: dur,
              opacity: 1,
              blendMode: 'source-over',
              transitionIn: newClips.length === 0 ? 'none' : 'crossfade',
              transitionDuration: 0.6,
              grade: { ...DEFAULT_GRADE },
              chromaKey: { ...DEFAULT_CHROMA },
              motion: { ...DEFAULT_MOTION },
              volume: 1,
              muted: false,
            });
            cursor += dur;
          }

          let audioTrack: AudioTrackState = {
            id: `audio-manual-${Date.now()}`,
            name: locale === 'ar' ? 'بدون صوت' : 'No audio',
            src: null,
            isAmbientSynth: false,
            start: 0,
            duration: 0,
            volume: 1,
            fadeIn: 0,
            fadeOut: 0,
            muted: true,
            peaks: Array(72).fill(0.06),
          };

          if (firstVideoAsset) {
            let peaks = Array(72)
              .fill(0)
              .map((_, idx) => 0.22 + Math.abs(Math.sin(idx * 0.43)) * 0.52);
            let audioDur = firstVideoAsset.duration;
            try {
              const analysis = await analyzeAudioBuffer(firstVideoAsset.src, 108);
              if (analysis.peaks.length > 0) peaks = analysis.peaks;
              if (analysis.duration > 0.2) audioDur = Number(analysis.duration.toFixed(2));
            } catch {
              // keep native video audio playback with fallback waveform
            }
            audioTrack = {
              id: `audio-vid-${Date.now()}`,
              name: `${firstVideoAsset.name} (${locale === 'ar' ? 'صوت الفيديو' : 'Video Audio'})`,
              src: firstVideoAsset.src,
              isAmbientSynth: false,
              start: 0,
              duration: audioDur,
              volume: 1,
              fadeIn: 0,
              fadeOut: 0,
              muted: false,
              peaks,
            };
          }

          // Start a 100% clean new project — wipes old clips, captions, "كل عام وأنتم بخير" motion graphics, audio & SFX
          resetEditorToCleanProject({
            title: newAssets[0]?.name || (locale === 'ar' ? 'مشروع جديد' : 'New Project'),
            aspectRatio: chosenAspect,
            clips: newClips,
            captions: [],
            motionGraphics: [],
            sfxEvents: [],
            audio: audioTrack,
            assets: newAssets,
            mediaEntries: newEntries,
            openEditor: true,
          });
          showToast(
            locale === 'ar'
              ? `تم فتح مشروع جديد نظيف بـ ${newAssets.length} ملف بمقاس ${chosenAspect}`
              : `Started clean project with ${newAssets.length} item(s) at ${chosenAspect}`
          );
        }}
      />

      <PhotoToVideoModal
        open={photoToVideoOpen}
        locale={locale}
        onClose={() => setPhotoToVideoOpen(false)}
        onComplete={(result) => {
          const normalizedClips = result.project.clips.map((c) => ({
            ...c,
            mediaId: c.mediaId || c.assetId,
            sourceUrl: c.sourceUrl || c.src,
            motion: { ...c.motion, fitMode: 'cover' as const },
          }));

          // Wipe previous session completely and load strictly the chosen template's photos, audio & captions
          resetEditorToCleanProject({
            title: result.project.title || (locale === 'ar' ? 'مشروع جديد' : 'New Project'),
            aspectRatio: result.project.aspectRatio,
            fps: result.project.fps,
            clips: normalizedClips,
            captions: result.project.captions,
            motionGraphics: result.project.motionGraphics || [],
            sfxEvents: [],
            audio: result.project.audio,
            assets: result.assets,
            openEditor: true,
          });
          showToast(
            result.transcriptionWarning
              ? result.transcriptionWarning
              : locale === 'ar'
                ? `تم إنشاء الفيديو الذكي (${normalizedClips.length} صور${result.captionCount > 0 ? ` + ${result.captionCount} جملة ترجمة` : ''})`
                : `Smart video ready (${normalizedClips.length} photos${result.captionCount > 0 ? ` + ${result.captionCount} captions` : ''})`
          );
        }}
      />

      {/* Subtle transient feedback toast */}
      {toast && (
        <div className="fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 pointer-events-none">
          <div
            role="status"
            className="px-4 py-2.5 rounded-2xl bg-[#13151D]/95 backdrop-blur border border-[#E2C275]/55 text-xs font-semibold text-[#F4F5F7] shadow-2xl"
          >
            {toast}
          </div>
        </div>
      )}
    </div>
  );
}

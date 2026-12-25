/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCw } from 'lucide-react';
import { AiAutoEditModal, AutoEditFeatures, AutoEditPlan } from './components/AiAutoEditModal';
import { AiStudioView } from './components/AiStudioView';
import { CaptionsView } from './components/CaptionsView';
import { ExportView } from './components/ExportView';
import { InspectorPanel } from './components/InspectorPanel';
import { MediaView } from './components/MediaView';
import { NewProjectModal, NewProjectOptions } from './components/NewProjectModal';
import { PreviewMonitor } from './components/PreviewMonitor';
import { Timeline } from './components/Timeline';
import { TopBar } from './components/TopBar';
import {
  DEFAULT_CHROMA,
  DEFAULT_GRADE,
  DEFAULT_MOTION,
  SAFE_ZONES,
  SAMPLE_MEDIA_ASSETS,
  UI_COPY,
  createInitialProject,
} from './data/presets';
import {
  AspectRatio,
  AudioTrackState,
  CaptionItem,
  CaptionStyleId,
  ColorGrade,
  InspectorTab,
  Locale,
  MediaAsset,
  ProjectSnapshot,
  ProjectState,
  SafeZoneMode,
  SpeedRampId,
  TimelineMarker,
  TransitionType,
  VideoClip,
  WorkspaceTab,
} from './types/editor';
import {
  AmbientSynthEngine,
  analyzeAudioBuffer,
  detectBeatMarkersFromPeaks,
} from './utils/audioAnalysis';
import { getProjectDuration, renderProjectFrame } from './utils/canvasRenderer';
import {
  exportCMX3600EDL,
  exportCurrentFramePNG,
  exportProjectJSON,
  exportSRT,
  exportTimelineWebM,
  exportVTT,
  importSRTText,
} from './utils/exporters';
import { computeAutoColorBalance } from './utils/scopes';

const STORAGE_PROJECT_KEY = 'clearcut_studio_project_v1';
const STORAGE_SNAPSHOTS_KEY = 'clearcut_studio_snapshots_v1';

function loadInitialProject(): ProjectState {
  try {
    const raw = localStorage.getItem(STORAGE_PROJECT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ProjectState;
      if (parsed && Array.isArray(parsed.clips)) {
        return parsed;
      }
    }
  } catch {
    // fallback to default sample project
  }
  return createInitialProject();
}

function loadSnapshots(): ProjectSnapshot[] {
  try {
    const raw = localStorage.getItem(STORAGE_SNAPSHOTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ProjectSnapshot[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore corrupted storage
  }
  return [];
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
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('editor');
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
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);
  const [dismissedPortraitGate, setDismissedPortraitGate] = useState(false);

  const [snapEnabled, setSnapEnabled] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [compareSplit, setCompareSplit] = useState<number | null>(null);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(() => loadInitialProject().clips[0]?.id ?? null);
  const [selectedCaptionId, setSelectedCaptionId] = useState<string | null>(null);
  const [renderTick, setRenderTick] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [autoEditOpen, setAutoEditOpen] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaMapRef = useRef<Map<string, HTMLImageElement | HTMLVideoElement>>(new Map());
  const audioElRef = useRef<HTMLMediaElement | null>(null);
  const synthRef = useRef<AmbientSynthEngine>(new AmbientSynthEngine());
  const timeRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);

  const copy = UI_COPY[locale];
  const duration = useMemo(() => getProjectDuration(project), [project]);
  const selectedClip = useMemo(
    () => project.clips.find((c) => c.id === selectedClipId) || project.clips[0] || null,
    [project.clips, selectedClipId]
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2800);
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

  // Persist project & snapshots locally
  useEffect(() => {
    try {
      const serializable: ProjectState = {
        ...project,
        clips: project.clips.filter((c) => !c.src.startsWith('blob:')),
        audio: project.audio.src?.startsWith('blob:')
          ? { ...project.audio, src: null, isAmbientSynth: true }
          : project.audio,
      };
      localStorage.setItem(STORAGE_PROJECT_KEY, JSON.stringify(serializable));
    } catch {
      // ignore storage quota errors
    }
  }, [project]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SNAPSHOTS_KEY, JSON.stringify(snapshots));
    } catch {
      // ignore storage quota errors
    }
  }, [snapshots]);

  // Load media elements (images & videos) for compositor
  useEffect(() => {
    const map = mediaMapRef.current;
    let cancelled = false;
    const triggerDraw = () => {
      if (!cancelled) setRenderTick((n) => n + 1);
    };

    project.clips.forEach((clip) => {
      if (map.has(clip.src)) return;
      if (clip.kind === 'image') {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = triggerDraw;
        img.src = clip.src;
        map.set(clip.src, img);
      } else {
        const vid = document.createElement('video');
        vid.crossOrigin = 'anonymous';
        vid.muted = true;
        vid.playsInline = true;
        vid.preload = 'auto';
        vid.onloadeddata = triggerDraw;
        vid.src = clip.src;
        map.set(clip.src, vid);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [project.clips]);

  // Sync HTMLMediaElement for audio tracks (supports both audio files AND audio inside video files)
  useEffect(() => {
    if (project.audio.src) {
      if (!audioElRef.current || audioElRef.current.src !== project.audio.src) {
        audioElRef.current?.pause();
        const mediaEl = document.createElement('video');
        mediaEl.src = project.audio.src;
        mediaEl.playsInline = true;
        mediaEl.preload = 'auto';
        audioElRef.current = mediaEl;
      }
      audioElRef.current.muted = project.audio.muted;
      audioElRef.current.volume = project.audio.muted ? 0 : project.audio.volume;
    } else {
      audioElRef.current?.pause();
      audioElRef.current = null;
    }
  }, [project.audio.src, project.audio.volume, project.audio.muted]);

  // Safe zone localized label
  const safeZoneLabel = useMemo(() => {
    const found = SAFE_ZONES.find((z) => z.id === project.safeZone);
    if (!found || found.id === 'none') return undefined;
    return locale === 'ar' ? found.labelAr : found.labelEn;
  }, [project.safeZone, locale]);

  // Render helper
  const drawFrame = useCallback(
    (time: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const activeClip = project.clips.find((c) => time >= c.start && time < c.start + c.duration);
      if (activeClip && activeClip.kind === 'video') {
        const vid = mediaMapRef.current.get(activeClip.src);
        if (vid instanceof HTMLVideoElement) {
          const target = Math.max(0, activeClip.sourceIn + (time - activeClip.start) * activeClip.motion.speed);
          if (Math.abs(vid.currentTime - target) > 0.14) {
            try {
              vid.currentTime = Math.min(vid.duration || target, target);
            } catch {
              // ignore seek errors before metadata loads
            }
          }
        }
      }

      renderProjectFrame(ctx, project, time, {
        mediaMap: mediaMapRef.current,
        showSafeZone: true,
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
    [project, compareSplit, copy.compareOriginal, copy.compareGraded, safeZoneLabel, locale]
  );

  useEffect(() => {
    timeRef.current = currentTime;
    drawFrame(currentTime);
    setRenderTick((t) => t + 1);
  }, [currentTime, project, compareSplit, activeTab, drawFrame]);

  // Playback Loop
  useEffect(() => {
    if (!isPlaying) {
      synthRef.current.stop();
      audioElRef.current?.pause();
      return;
    }

    if (!project.audio.muted) {
      if (project.audio.src && audioElRef.current) {
        const audioEnd = project.audio.start + Math.max(0.5, project.audio.duration || duration);
        if (timeRef.current >= project.audio.start && timeRef.current < audioEnd) {
          audioElRef.current.currentTime = Math.max(0, timeRef.current - project.audio.start);
          audioElRef.current.volume = project.audio.volume;
          audioElRef.current.play().catch(() => undefined);
        }
      } else if (project.audio.isAmbientSynth) {
        synthRef.current.start(project.audio.volume);
      }
    }

    let rafId = 0;
    let lastTs = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;
      let next = timeRef.current + dt;

      if (next >= duration) {
        if (isLooping) {
          next = 0;
          if (audioElRef.current) {
            audioElRef.current.pause();
            audioElRef.current.currentTime = 0;
          }
        } else {
          next = duration;
          setIsPlaying(false);
        }
      }

      if (!project.audio.muted) {
        const fadeInFactor = project.audio.fadeIn > 0 ? Math.min(1, next / project.audio.fadeIn) : 1;
        const fadeOutFactor =
          project.audio.fadeOut > 0 ? Math.min(1, (duration - next) / project.audio.fadeOut) : 1;
        const envVol = project.audio.volume * Math.max(0, Math.min(fadeInFactor, fadeOutFactor));
        if (audioElRef.current && project.audio.src) {
          const audioEnd = project.audio.start + Math.max(0.5, project.audio.duration || duration);
          if (next >= project.audio.start && next < audioEnd) {
            audioElRef.current.volume = envVol;
            if (audioElRef.current.paused) {
              audioElRef.current.currentTime = Math.max(0, next - project.audio.start);
              audioElRef.current.play().catch(() => undefined);
            }
          } else if (!audioElRef.current.paused) {
            audioElRef.current.pause();
          }
        } else {
          synthRef.current.setVolume(envVol);
        }
      }

      timeRef.current = next;
      setCurrentTime(next);
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      synthRef.current.stop();
      audioElRef.current?.pause();
    };
  }, [isPlaying, duration, isLooping, project.audio.muted, project.audio.src, project.audio.isAmbientSynth, project.audio.volume, project.audio.fadeIn, project.audio.fadeOut, project.audio.start]);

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

  const handleResizeClip = useCallback((id: string, newStart: number, newDuration: number) => {
    setProject((prev) => ({
      ...prev,
      clips: prev.clips.map((c) => (c.id === id ? { ...c, start: newStart, duration: newDuration } : c)),
    }));
  }, []);

  const handleSplit = useCallback(() => {
    const t = timeRef.current;
    const target = project.clips.find((c) => t > c.start + 0.35 && t < c.start + c.duration - 0.35);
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
    if (!selectedClip || project.clips.length <= 1) return;
    commitProject((prev) => {
      const remaining = prev.clips
        .filter((c) => c.id !== selectedClip.id)
        .sort((a, b) => a.start - b.start);
      let cursor = 0;
      const rippled = remaining.map((c) => {
        const next = { ...c, start: Number(cursor.toFixed(2)) };
        cursor += c.duration;
        return next;
      });
      return { ...prev, clips: rippled };
    });
    setSelectedClipId(project.clips.find((c) => c.id !== selectedClip.id)?.id ?? null);
    showToast(locale === 'ar' ? 'تم حذف اللقطة وإغلاق الفراغ' : 'Ripple-deleted clip');
  }, [selectedClip, project.clips, commitProject, locale, showToast]);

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

    const sorted = [...project.clips].sort((a, b) => a.start - b.start);
    const prevTotal = sorted.reduce((m, c) => Math.max(m, c.start + c.duration), 0);

    // Close all dead-air gaps between clips and gently tighten pauses on longer clips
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
      clips: tightenedClips,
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
    commitProject((prev) => ({
      ...prev,
      clips: prev.clips.map((c) =>
        c.id === selectedClip.id ? { ...c, grade: { ...c.grade, ...autoPatch, lutId: 'custom' } } : c
      ),
    }));
    showToast(
      locale === 'ar' ? 'تمت الموازنة اللونية التلقائية للقطة' : 'Applied auto color balance'
    );
  }, [selectedClip, commitProject, locale, showToast]);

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
    return off.toDataURL('image/jpeg', 0.8);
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

  // One-click AI Auto-Montage execution
  const handleApplyAutoEdit = useCallback(
    async (
      plan: AutoEditPlan,
      features: AutoEditFeatures,
      voiceover?: { audioBase64: string; mimeType: string; script: string }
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
      const validStyles: CaptionStyleId[] = ['cinema', 'bold-pop', 'lower-third', 'minimal'];
      const clamp = (n: unknown, min: number, max: number, fallback: number) => {
        const val = Number(n);
        return Number.isFinite(val) ? Math.max(min, Math.min(max, val)) : fallback;
      };

      const existingMap = new Map<string, VideoClip>(project.clips.map((c) => [c.id, c]));
      const orderedIds: string[] = [];
      const editMap = new Map<string, NonNullable<AutoEditPlan['clipEdits']>[number]>();
      (plan.clipEdits || []).forEach((edit) => {
        if (existingMap.has(edit.clipId) && !editMap.has(edit.clipId)) {
          orderedIds.push(edit.clipId);
          editMap.set(edit.clipId, edit);
        }
      });
      project.clips.forEach((c) => {
        if (!editMap.has(c.id)) orderedIds.push(c.id);
      });

      const nextDurMultiplier = features.autoCutSilence ? 0.86 : 1;
      let cursor = 0;
      const updatedClips: VideoClip[] = orderedIds.map((id, idx) => {
        const clip = existingMap.get(id)!;
        const edit = editMap.get(id);
        const rawDur =
          features.autoPacing && edit?.duration
            ? clamp(edit.duration, 2, 10, clip.duration)
            : clip.duration;
        const nextDur = Number(Math.max(1.6, rawDur * nextDurMultiplier).toFixed(2));
        const transitionIn =
          features.autoTransitions && idx > 0 && edit?.transitionIn && validTransitions.includes(edit.transitionIn)
            ? edit.transitionIn
            : features.autoTransitions && idx > 0
              ? 'crossfade'
              : clip.transitionIn;
        const transitionDuration =
          features.autoTransitions && edit?.transitionDuration
            ? Number(clamp(edit.transitionDuration, 0.25, 1.4, 0.6).toFixed(2))
            : clip.transitionDuration;
        const motion = features.autoMotion
          ? {
              ...clip.motion,
              scaleStart: Number(clamp(edit?.scaleStart, 1, 1.25, 1).toFixed(2)),
              scaleEnd: Number(clamp(edit?.scaleEnd, 1, 1.3, 1.12).toFixed(2)),
              panXStart: Math.round(clamp(edit?.panXStart, -12, 12, idx % 2 === 0 ? -3 : 3)),
              panXEnd: Math.round(clamp(edit?.panXEnd, -12, 12, idx % 2 === 0 ? 3 : -3)),
              speedRamp:
                edit?.speedRamp && validRamps.includes(edit.speedRamp)
                  ? edit.speedRamp
                  : 'ease-out',
            }
          : clip.motion;
        const grade = features.autoColor
          ? {
              ...clip.grade,
              exposure: Math.round(clamp(edit?.exposure, -35, 35, 4)),
              contrast: Math.round(clamp(edit?.contrast, -20, 45, 14)),
              saturation: Math.round(clamp(edit?.saturation, -50, 40, 8)),
              temperature: Math.round(clamp(edit?.temperature, -40, 40, 6)),
              fade: Math.round(clamp(edit?.fade, 0, 30, 6)),
              vignette: Math.round(clamp(edit?.vignette, 0, 45, 16)),
              lutId: 'custom',
            }
          : clip.grade;

        const outClip: VideoClip = {
          ...clip,
          start: Number(cursor.toFixed(2)),
          duration: nextDur,
          transitionIn,
          transitionDuration,
          motion,
          grade,
        };
        cursor += nextDur;
        return outClip;
      });

      const totalLen = Math.max(2, cursor);
      const baseCaptions: CaptionItem[] =
        features.autoCaptions && Array.isArray(plan.captions) && plan.captions.length > 0
          ? plan.captions
              .filter((c) => c && typeof c.text === 'string' && c.text.trim())
              .map((c, i) => {
                const start = Number(clamp(c.start, 0, Math.max(0.1, totalLen - 0.8), i * 2.2).toFixed(2));
                const end = Number(clamp(c.end, start + 0.8, totalLen, Math.min(totalLen, start + 2.4)).toFixed(2));
                return {
                  id: `ai-cap-${Date.now()}-${i}`,
                  text: c.text.trim(),
                  start,
                  end,
                  style: features.wordByWord
                    ? 'bold-pop'
                    : c.style && validStyles.includes(c.style)
                      ? c.style
                      : 'cinema',
                  positionY: 84,
                  fontScale: 1,
                  color: '#FFFFFF',
                };
              })
          : features.wordByWord
            ? project.captions.map((c) => ({ ...c, style: 'bold-pop' as CaptionStyleId }))
            : project.captions;

      const nextCaptions: CaptionItem[] = features.addCtaCard
        ? [
            ...baseCaptions,
            {
              id: `ai-cta-${Date.now()}`,
              text: locale === 'ar' ? 'تابعنا للمزيد ولا تنسَ الإعجاب' : 'Follow & Like for More',
              start: Number(Math.max(0, totalLen - 2.3).toFixed(2)),
              end: Number(totalLen.toFixed(2)),
              style: 'lower-third',
              positionY: 80,
              fontScale: 0.96,
              color: '#FFFFFF',
            },
          ]
        : baseCaptions;

      const nextMarkers: TimelineMarker[] =
        features.autoMarkers && Array.isArray(plan.markers) && plan.markers.length > 0
          ? plan.markers.map((m, i) => ({
              id: `ai-mk-${Date.now()}-${i}`,
              time: Number(clamp(m.time, 0, totalLen, i * 2).toFixed(2)),
              label: m.label || (locale === 'ar' ? 'مشهد' : 'Beat'),
              kind: 'beat',
            }))
          : project.markers;

      let nextAudio: AudioTrackState = project.audio;
      if (voiceover?.audioBase64) {
        try {
          const byteChars = atob(voiceover.audioBase64);
          const byteArr = new Uint8Array(byteChars.length);
          for (let i = 0; i < byteChars.length; i++) {
            byteArr[i] = byteChars.charCodeAt(i);
          }
          const blob = new Blob([byteArr], { type: voiceover.mimeType || 'audio/wav' });
          const audioUrl = URL.createObjectURL(blob);
          let peaks = project.audio.peaks;
          let audioDur = totalLen;
          try {
            const analysis = await analyzeAudioBuffer(audioUrl, 108);
            peaks = analysis.peaks;
            audioDur = Math.max(2, Number(analysis.duration.toFixed(2)));
          } catch {
            // keep fallback peaks
          }
          nextAudio = {
            id: `ai-vo-${Date.now()}`,
            name: locale === 'ar' ? 'تعليق صوتي ذكي' : 'AI Voiceover',
            src: audioUrl,
            isAmbientSynth: false,
            start: 0,
            duration: audioDur,
            volume: 0.95,
            fadeIn: 0.15,
            fadeOut: 0.4,
            muted: false,
            peaks,
          };
        } catch {
          // ignore voiceover decode error
        }
      }

      commitProject((prev) => ({
        ...prev,
        title: plan.projectTitle?.trim() || prev.title,
        clips: updatedClips,
        captions: nextCaptions,
        markers: nextMarkers,
        audio: nextAudio,
      }));
      setSelectedClipId(updatedClips[0]?.id ?? null);
      setCurrentTime(0);
      timeRef.current = 0;
      setActiveTab('editor');
      showToast(
        plan.summary?.trim() ||
          (locale === 'ar'
            ? 'اكتمل المونتاج الذكي! يمكنك التشغيل الآن أو التراجع بأي وقت.'
            : 'Auto-montage complete! Press Play to preview.')
      );
    },
    [project, commitProject, locale, showToast]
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
        if (kind === 'video' || kind === 'audio') {
          dur = await new Promise<number>((resolve) => {
            const el = document.createElement(kind);
            el.preload = 'metadata';
            el.onloadedmetadata = () => resolve(Number((el.duration || 5).toFixed(2)));
            el.onerror = () => resolve(5);
            el.src = url;
          });
        }
        addedAssets.push({
          id: `asset-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name.replace(/\.[^/.]+$/, ''),
          kind,
          src: url,
          duration: dur,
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

  const handleExtractAudioFromAsset = useCallback(
    async (asset: MediaAsset, startAt = 0, switchToEditor = true) => {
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
      commitProject((prev) => ({
        ...prev,
        audio: {
          ...prev.audio,
          id: `audio-${Date.now()}`,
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
        },
      }));
      if (switchToEditor) setActiveTab('editor');
      showToast(
        asset.kind === 'video'
          ? locale === 'ar'
            ? 'تم استخراج صوت الفيديو وإدراجه في مسار الصوت'
            : 'Extracted video audio onto audio track'
          : locale === 'ar'
            ? 'تم إدراج الملف الصوتي على المخطط الزمني'
            : 'Added audio track to timeline'
      );
    },
    [commitProject, locale, showToast]
  );

  const handleImportAudioFile = useCallback(
    async (file: File) => {
      const url = URL.createObjectURL(file);
      const isVideo = file.type.startsWith('video/');
      const dur = await new Promise<number>((resolve) => {
        const el = document.createElement(isVideo ? 'video' : 'audio');
        el.preload = 'metadata';
        el.onloadedmetadata = () => resolve(Number((el.duration || 5).toFixed(2)));
        el.onerror = () => resolve(5);
        el.src = url;
      });
      const newAsset: MediaAsset = {
        id: `asset-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: file.name.replace(/\.[^/.]+$/, ''),
        kind: isVideo ? 'video' : 'audio',
        src: url,
        duration: dur,
        isBlob: true,
      };
      setAssets((prev) => [newAsset, ...prev]);
      await handleExtractAudioFromAsset(newAsset, 0, false);
    },
    [handleExtractAudioFromAsset]
  );

  const handleClearAudio = useCallback(() => {
    audioElRef.current?.pause();
    synthRef.current.stop();
    commitProject((prev) => ({
      ...prev,
      audio: {
        id: `audio-empty-${Date.now()}`,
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
    showToast(locale === 'ar' ? 'تم تفريغ مسار الصوت' : 'Audio track cleared');
  }, [commitProject, locale, showToast]);

  const handleAddAssetToTimeline = useCallback(
    async (asset: MediaAsset) => {
      if (asset.kind === 'audio') {
        await handleExtractAudioFromAsset(asset, 0, true);
        return;
      }

      const startAt = project.clips.reduce((m, c) => Math.max(m, c.start + c.duration), 0);
      const clipDuration = Math.max(1.5, Math.min(180, asset.duration));
      const newClip: VideoClip = {
        id: `clip-${Date.now()}`,
        assetId: asset.id,
        name: asset.name,
        kind: asset.kind,
        src: asset.src,
        start: Number(startAt.toFixed(2)),
        duration: clipDuration,
        sourceIn: 0,
        sourceDuration: asset.duration,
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

      commitProject((prev) => ({
        ...prev,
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
      commitProject(() => JSON.parse(JSON.stringify(found.project)) as ProjectState);
      setActiveTab('editor');
      showToast(locale === 'ar' ? 'تمت استعادة النسخة المحفوظة' : 'Snapshot restored');
    },
    [snapshots, commitProject, locale, showToast]
  );

  const handleCreateNewProject = useCallback(
    (opts: NewProjectOptions) => {
      if (opts.saveBackup && project.clips.length > 0) {
        const snap: ProjectSnapshot = {
          id: `snap-${Date.now()}`,
          name: `${project.title} (${locale === 'ar' ? 'نسخة تلقائية' : 'Auto Backup'})`,
          savedAt: new Date().toLocaleTimeString(locale === 'ar' ? 'ar-EG' : 'en-US', {
            hour: '2-digit',
            minute: '2-digit',
          }),
          project: JSON.parse(JSON.stringify(project)) as ProjectState,
        };
        setSnapshots((prev) => [snap, ...prev].slice(0, 12));
      }

      const nextProject: ProjectState =
        opts.mode === 'demo'
          ? {
              ...createInitialProject(),
              title: opts.title,
              aspectRatio: opts.aspectRatio,
              fps: opts.fps,
            }
          : {
              title: opts.title,
              fps: opts.fps,
              aspectRatio: opts.aspectRatio,
              safeZone: 'none',
              clips: [],
              captions: [],
              markers: [],
              audio: {
                id: `audio-empty-${Date.now()}`,
                name: locale === 'ar' ? 'بدون صوت' : 'No audio track',
                src: null,
                isAmbientSynth: false,
                start: 0,
                duration: 0,
                volume: 0.9,
                muted: true,
                fadeIn: 0,
                fadeOut: 0,
                peaks: Array(72).fill(0.06),
              },
            };

      setIsPlaying(false);
      synthRef.current.stop();
      audioElRef.current?.pause();
      setCurrentTime(0);
      timeRef.current = 0;
      setPast([]);
      setFuture([]);
      setCompareSplit(null);
      setProject(nextProject);
      setSelectedClipId(nextProject.clips[0]?.id ?? null);
      setSelectedCaptionId(null);
      setNewProjectOpen(false);
      setActiveTab('editor');
      showToast(
        locale === 'ar'
          ? `تم إنشاء المشروع "${opts.title}"`
          : `Created project "${opts.title}"`
      );
    },
    [project, locale, showToast]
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

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key.toLowerCase() === 's' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        handleSplit();
      } else if (e.key.toLowerCase() === 'm') {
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
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        handleDeleteClip();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [duration, project.fps, locale, handleSplit, handleAddMarker, handleUndo, handleRedo, handleDeleteClip]);

  return (
    <div className="h-dvh w-full overflow-hidden bg-[#1B1F26] text-[#E2E8F0] flex flex-col">
      <TopBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onExportClick={() => setActiveTab('export')}
        locale={locale}
        canUndo={past.length > 0}
        canRedo={future.length > 0}
        isFullscreen={isFullscreen}
        currentTime={currentTime}
        duration={duration}
        fps={project.fps}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onNewProject={() => setNewProjectOpen(true)}
        onAutoEdit={() => setAutoEditOpen(true)}
        onToggleLocale={() => setLocale((l) => (l === 'ar' ? 'en' : 'ar'))}
        onToggleFullscreen={handleToggleLandscapeFullscreen}
      />

      {activeTab === 'editor' && (
        <main className="flex-1 min-h-0 flex flex-col relative">
          {/* Portrait mobile gate encouraging / forcing horizontal landscape editing */}
          {isPortraitMobile && !dismissedPortraitGate && (
            <div className="fixed inset-0 z-50 bg-[#1B1F26]/96 flex flex-col items-center justify-center p-6 text-center gap-5">
              <div className="w-16 h-16 rounded-full bg-[#252A34] border border-[#E88224]/50 flex items-center justify-center text-[#E88224]">
                <RotateCw className="w-8 h-8" />
              </div>
              <div className="space-y-2 max-w-xs">
                <h2 className="text-lg font-semibold text-[#E2E8F0]">
                  {locale === 'ar' ? 'شاشة المونتاج تعمل بالوضع الأفقي' : 'Rotate to Landscape'}
                </h2>
                <p className="text-sm text-[#98A3B3] leading-relaxed">
                  {locale === 'ar'
                    ? 'لأفضل مساحة معاينة وتحكّم كامل في المخطط الزمني، اضغط لتفعيل الوضع الأفقي أو أدِر جهازك.'
                    : 'For full monitor visibility and timeline control, lock landscape orientation or rotate your device.'}
                </p>
              </div>
              <div className="flex flex-col gap-2.5 w-full max-w-xs">
                <button
                  type="button"
                  onClick={handleToggleLandscapeFullscreen}
                  className="w-full py-3 px-4 rounded-sm bg-[#E88224] text-[#111419] text-sm font-semibold hover:bg-[#F29238]"
                >
                  {locale === 'ar' ? 'تفعيل الوضع الأفقي الآن' : 'Enter Landscape Mode'}
                </button>
                <button
                  type="button"
                  onClick={() => setDismissedPortraitGate(true)}
                  className="w-full py-2.5 px-4 rounded-sm text-xs text-[#98A3B3] hover:text-[#E2E8F0]"
                >
                  {locale === 'ar' ? 'متابعة بدون تدوير' : 'Continue anyway'}
                </button>
              </div>
            </div>
          )}

          {/* Classic Desktop NLE upper split: Inspector alongside prominent Preview Monitor */}
          <div className="flex-1 min-h-0 flex flex-col landscape:flex-row lg:flex-row bg-[#14171D] p-1 gap-1 overflow-hidden">
            <InspectorPanel
              activeTab={inspectorTab}
              onTabChange={setInspectorTab}
              clip={selectedClip}
              captions={project.captions}
              assets={assets}
              audio={project.audio}
              sourceCanvasRef={canvasRef}
              renderTick={renderTick}
              locale={locale}
              onUpdateClip={handleUpdateClip}
              onUpdateAudio={handleUpdateAudio}
              onAddAssetToTimeline={handleAddAssetToTimeline}
              onAddCaption={handleAddCaption}
              onUpdateCaption={handleUpdateCaption}
              onAutoColor={handleAutoColor}
              onOpenAiStudio={() => setActiveTab('ai')}
              onDetectBeats={handleDetectBeats}
              onDetectSilence={handleDetectSilence}
            />

            <PreviewMonitor
              canvasRef={canvasRef}
              currentTime={currentTime}
              duration={duration}
              fps={project.fps}
              isPlaying={isPlaying}
              isLooping={isLooping}
              isMuted={project.audio.muted}
              aspectRatio={project.aspectRatio}
              safeZone={project.safeZone}
              compareSplit={compareSplit}
              isEmpty={project.clips.length === 0}
              locale={locale}
              onTogglePlay={() => setIsPlaying((p) => !p)}
              onSeek={(t) => setCurrentTime(Math.max(0, Math.min(duration, t)))}
              onStepFrame={(delta) =>
                setCurrentTime((t) => Math.max(0, Math.min(duration, Number((t + delta / project.fps).toFixed(3)))))
              }
              onToggleLoop={() => setIsLooping((l) => !l)}
              onToggleMute={() => handleUpdateAudio((a) => ({ ...a, muted: !a.muted }))}
              onAspectChange={(r: AspectRatio) => commitProject((prev) => ({ ...prev, aspectRatio: r }))}
              onSafeZoneChange={(z: SafeZoneMode) => commitProject((prev) => ({ ...prev, safeZone: z }))}
              onCompareSplitChange={setCompareSplit}
              onGrabFrame={handleGrabFrame}
              onOpenAiColor={() => setActiveTab('ai')}
              onImportClick={() => setActiveTab('media')}
            />
          </div>

          <Timeline
            clips={project.clips}
            captions={project.captions}
            audio={project.audio}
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
            onSeek={(t) => setCurrentTime(Math.max(0, Math.min(duration, t)))}
            onSelectClip={(id) => {
              setSelectedClipId(id);
              setSelectedCaptionId(null);
            }}
            onSelectCaption={(id) => setSelectedCaptionId(id)}
            onSplit={handleSplit}
            onDuplicate={handleDuplicate}
            onDeleteClip={handleDeleteClip}
            onGrabFrame={handleGrabFrame}
            onAddCaption={handleAddCaption}
            onOpenAiVoice={() => setActiveTab('ai')}
            onToggleSnap={() => setSnapEnabled((s) => !s)}
            onZoomChange={setZoom}
            onAddMarker={handleAddMarker}
            onRemoveMarker={handleRemoveMarker}
            onDetectBeats={handleDetectBeats}
            onDetectSilence={handleDetectSilence}
            onSmartCutSilence={handleSmartCutSilence}
            onToggleAudioMute={() => handleUpdateAudio((a) => ({ ...a, muted: !a.muted }))}
            onImportAudioFile={handleImportAudioFile}
            onClearAudio={handleClearAudio}
            onResizeClip={handleResizeClip}
          />
        </main>
      )}

      {activeTab === 'media' && (
        <MediaView
          assets={assets}
          snapshots={snapshots}
          locale={locale}
          onImportFiles={handleImportFiles}
          onAddAssetToTimeline={handleAddAssetToTimeline}
          onSaveSnapshot={handleSaveSnapshot}
          onRestoreSnapshot={handleRestoreSnapshot}
          onDeleteSnapshot={(id) => setSnapshots((prev) => prev.filter((s) => s.id !== id))}
          onNewProject={() => setNewProjectOpen(true)}
          onExtractAudioFromAsset={(asset) => handleExtractAudioFromAsset(asset, 0, true)}
        />
      )}

      {activeTab === 'captions' && (
        <CaptionsView
          captions={project.captions}
          currentTime={currentTime}
          selectedCaptionId={selectedCaptionId}
          locale={locale}
          onSelectCaption={setSelectedCaptionId}
          onAddCaption={handleAddCaption}
          onUpdateCaption={handleUpdateCaption}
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
                ? `تم إدراج ${items.length} جملة ترجمة على المخطط الزمني`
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
          onExportWebM={(onProgress) => exportTimelineWebM(project, mediaMapRef.current, onProgress)}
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
        onClose={() => setAutoEditOpen(false)}
        onImportClick={() => setActiveTab('media')}
        onApplyAutoEdit={handleApplyAutoEdit}
      />

      {/* Subtle transient feedback toast */}
      {toast && (
        <div className="fixed inset-x-0 bottom-5 z-50 flex justify-center px-4 pointer-events-none">
          <div
            role="status"
            className="px-4 py-2 rounded-sm bg-[#282E38] border border-[#E88224]/60 text-xs font-medium text-[#E2E8F0] shadow-lg"
          >
            {toast}
          </div>
        </div>
      )}
    </div>
  );
}

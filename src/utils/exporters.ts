import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { ASPECT_RATIOS, formatTimecode } from '../data/presets';
import { AudioTrackState, CaptionItem, ProjectState, VideoClip } from '../types/editor';
import { computeCanvasDimensions, getProjectDuration, renderProjectFrame } from './canvasRenderer';

export interface VideoExportResult {
  ok: boolean;
  isNative?: boolean;
  fileName?: string;
  displayPath?: string;
  uri?: string;
  mimeType?: string;
  error?: string;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('BASE64_READ_FAILED'));
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.readAsDataURL(blob);
  });
}

function buildSafeVideoFileName(ext: 'mp4' | 'webm'): string {
  const now = new Date();
  const stamp = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
    String(now.getHours()).padStart(2, '0'),
    String(now.getMinutes()).padStart(2, '0'),
    String(now.getSeconds()).padStart(2, '0'),
  ].join('');
  return `clearcut_video_${stamp}.${ext}`;
}

async function saveVideoBlobNative(
  blob: Blob,
  fileName: string,
  mimeType: string
): Promise<VideoExportResult> {
  const base64Data = await blobToBase64(blob);
  const attempts: { directory: Directory; path: string; displayPath: string }[] = [
    {
      directory: Directory.Documents,
      path: `ClearCut/${fileName}`,
      displayPath: `Documents/ClearCut/${fileName}`,
    },
    {
      directory: Directory.ExternalStorage,
      path: `Download/ClearCut/${fileName}`,
      displayPath: `Download/ClearCut/${fileName}`,
    },
    {
      directory: Directory.Cache,
      path: fileName,
      displayPath: `Cache/${fileName}`,
    },
  ];

  let lastErr = '';
  for (let i = 0; i < attempts.length; i++) {
    const target = attempts[i];
    try {
      if (i === 1) {
        try {
          await Filesystem.requestPermissions();
        } catch {
          // continue and attempt write anyway
        }
      }
      const saved = await Filesystem.writeFile({
        path: target.path,
        data: base64Data,
        directory: target.directory,
        recursive: true,
      });
      return {
        ok: true,
        isNative: true,
        fileName,
        displayPath: target.displayPath,
        uri: saved.uri,
        mimeType,
      };
    } catch (err) {
      lastErr = (err as Error)?.message || String(err);
    }
  }

  return {
    ok: false,
    isNative: true,
    fileName,
    mimeType,
    error: lastErr || 'FAILED_TO_SAVE_FILE',
  };
}

export async function shareExportedVideo(
  result: VideoExportResult,
  locale: 'ar' | 'en' = 'ar'
): Promise<{ shared: boolean; error?: string }> {
  if (!result.uri) {
    return {
      shared: false,
      error: locale === 'ar' ? 'مسار الملف غير متاح للمشاركة.' : 'File URI unavailable for sharing.',
    };
  }
  const title = result.fileName || 'clearcut_video.mp4';
  const text =
    locale === 'ar'
      ? 'فيديو مُصدّر من ClearCut Studio'
      : 'Exported video from ClearCut Studio';

  try {
    if (Capacitor.isNativePlatform()) {
      await Share.share({
        title,
        text,
        url: result.uri,
        files: [result.uri],
        dialogTitle:
          locale === 'ar' ? 'مشاركة الفيديو أو حفظه في المعرض' : 'Share or Save Video to Gallery',
      });
      return { shared: true };
    }
    return { shared: false };
  } catch (err) {
    const msg = (err as Error)?.message || '';
    // Ignore user cancellation
    if (/cancel|dismiss/i.test(msg)) return { shared: false };
    // Retry without `files` if an older WebView/Share sheet rejects both url & files
    try {
      await Share.share({
        title,
        text,
        url: result.uri,
        dialogTitle:
          locale === 'ar' ? 'مشاركة الفيديو أو حفظه في المعرض' : 'Share or Save Video to Gallery',
      });
      return { shared: true };
    } catch (retryErr) {
      const rMsg = (retryErr as Error)?.message || '';
      if (/cancel|dismiss/i.test(rMsg)) return { shared: false };
      return {
        shared: false,
        error:
          rMsg ||
          (locale === 'ar' ? 'تعذّرت مشاركة الفيديو.' : 'Could not open share dialog.'),
      };
    }
  }
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function toSrtTime(sec: number): string {
  const safe = Math.max(0, sec);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

function toVttTime(sec: number): string {
  return toSrtTime(sec).replace(',', '.');
}

export function exportSRT(project: ProjectState) {
  const sorted = [...project.captions].sort((a, b) => a.start - b.start);
  const content = sorted
    .map((cap, idx) => `${idx + 1}\n${toSrtTime(cap.start)} --> ${toSrtTime(cap.end)}\n${cap.text}`)
    .join('\n\n');
  triggerDownload(new Blob([content], { type: 'text/plain;charset=utf-8' }), `${slugify(project.title)}.srt`);
}

export function exportVTT(project: ProjectState) {
  const sorted = [...project.captions].sort((a, b) => a.start - b.start);
  const content =
    'WEBVTT\n\n' +
    sorted
      .map((cap) => `${toVttTime(cap.start)} --> ${toVttTime(cap.end)}\n${cap.text}`)
      .join('\n\n');
  triggerDownload(new Blob([content], { type: 'text/vtt;charset=utf-8' }), `${slugify(project.title)}.vtt`);
}

export function importSRTText(raw: string): CaptionItem[] {
  const blocks = raw.replace(/\r\n/g, '\n').split(/\n{2,}/);
  const items: CaptionItem[] = [];
  const parseTs = (ts: string) => {
    const m = ts.trim().match(/(\d+):(\d+):(\d+)[,.](\d+)/);
    if (!m) return 0;
    return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000;
  };
  for (let i = 0; i < blocks.length; i++) {
    const lines = blocks[i].split('\n').filter(Boolean);
    const timeLineIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeLineIdx < 0) continue;
    const [startStr, endStr] = lines[timeLineIdx].split('-->');
    const text = lines.slice(timeLineIdx + 1).join(' ').trim();
    if (!text) continue;
    const start = Number(parseTs(startStr).toFixed(2));
    const end = Math.max(start + 0.5, Number(parseTs(endStr).toFixed(2)));
    items.push({
      id: `cap-imp-${Date.now()}-${i}`,
      text,
      start,
      end,
      style: 'cinema',
      positionY: 84,
      fontScale: 1,
      color: '#FFFFFF',
    });
  }
  return items;
}

export function exportCMX3600EDL(project: ProjectState) {
  const fps = project.fps || 30;
  const header = `TITLE: ${project.title}\nFCM: NON-DROP FRAME\n\n`;
  const lines = [...project.clips]
    .sort((a, b) => a.start - b.start)
    .map((clip, i) => {
      const eventNum = String(i + 1).padStart(3, '0');
      const srcIn = `00:${formatTimecode(clip.sourceIn, fps)}`;
      const srcOut = `00:${formatTimecode(clip.sourceIn + clip.duration, fps)}`;
      const recIn = `00:${formatTimecode(clip.start, fps)}`;
      const recOut = `00:${formatTimecode(clip.start + clip.duration, fps)}`;
      const tr = clip.transitionIn === 'crossfade' ? `D    0${Math.round(clip.transitionDuration * fps)}` : 'C        ';
      return `${eventNum}  AX       V     ${tr} ${srcIn} ${srcOut} ${recIn} ${recOut}\n* FROM CLIP NAME: ${clip.name}`;
    })
    .join('\n\n');
  triggerDownload(new Blob([header + lines], { type: 'text/plain;charset=utf-8' }), `${slugify(project.title)}.edl`);
}

export function exportProjectJSON(project: ProjectState) {
  const payload = JSON.stringify(
    {
      app: 'ClearCut Studio',
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      project,
    },
    null,
    2
  );
  triggerDownload(new Blob([payload], { type: 'application/json;charset=utf-8' }), `${slugify(project.title)}.clearcut.json`);
}

export function exportCurrentFramePNG(canvas: HTMLCanvasElement, projectTitle: string) {
  canvas.toBlob((blob) => {
    if (blob) {
      triggerDownload(blob, `${slugify(projectTitle)}-frame.png`);
    }
  }, 'image/png');
}

function pickRecorderMimeType(): { mimeType: string; ext: 'mp4' | 'webm' } {
  const candidates: Array<{ mimeType: string; ext: 'mp4' | 'webm' }> = [
    { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
    { mimeType: 'video/mp4;codecs=avc1,mp4a.40.2', ext: 'mp4' },
    { mimeType: 'video/mp4', ext: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp9', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp8', ext: 'webm' },
    { mimeType: 'video/webm', ext: 'webm' },
  ];
  for (const c of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(c.mimeType)) return c;
    } catch {
      // ignore unsupported check
    }
  }
  return { mimeType: 'video/webm', ext: 'webm' };
}

function getExtFromMime(mime: string, fallback: 'mp4' | 'webm'): 'mp4' | 'webm' {
  const lower = (mime || '').toLowerCase();
  if (lower.includes('mp4')) return 'mp4';
  if (lower.includes('webm')) return 'webm';
  return fallback;
}

function applyCrossOriginIfNeeded(el: HTMLMediaElement | HTMLImageElement, src: string) {
  if (!src.startsWith('blob:') && !src.startsWith('data:')) {
    el.crossOrigin = 'anonymous';
  }
}

function waitForMediaReady(el: HTMLVideoElement, timeoutMs = 6000): Promise<void> {
  if (el.readyState >= 2) return Promise.resolve();
  return new Promise((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      el.removeEventListener('loadeddata', done);
      el.removeEventListener('canplay', done);
      el.removeEventListener('error', done);
      resolve();
    };
    const timer = window.setTimeout(done, timeoutMs);
    el.addEventListener('loadeddata', done, { once: true });
    el.addEventListener('canplay', done, { once: true });
    el.addEventListener('error', done, { once: true });
    try {
      el.load();
    } catch {
      done();
    }
  });
}

function waitForSeeked(vid: HTMLVideoElement, targetTime: number, timeoutMs = 2000): Promise<void> {
  const maxDur = Number.isFinite(vid.duration) && vid.duration > 0 ? vid.duration : Math.max(targetTime, 0);
  const clamped = Math.max(0, maxDur > 0.05 ? Math.min(targetTime, maxDur - 0.03) : targetTime);

  if (Math.abs(vid.currentTime - clamped) <= 0.018 && vid.readyState >= 2 && !vid.seeking) {
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      vid.removeEventListener('seeked', onSeeked);
      vid.removeEventListener('error', finish);
      resolve();
    };
    const onSeeked = () => {
      // Allow a single rAF so the decoded frame uploads to the compositor on Android WebView
      requestAnimationFrame(() => finish());
    };
    const timer = window.setTimeout(finish, timeoutMs);
    vid.addEventListener('seeked', onSeeked, { once: true });
    vid.addEventListener('error', finish, { once: true });
    try {
      vid.currentTime = clamped;
    } catch {
      finish();
    }
  });
}

function getClipSourceTime(clip: VideoClip, timelineTime: number): number {
  const speed = Math.max(0.25, Math.min(4, clip.motion?.speed || 1));
  const local = Math.max(0, timelineTime - clip.start);
  return Math.max(0, (clip.sourceIn || 0) + local * speed);
}

function getActiveClipsAtTime(project: ProjectState, t: number): VideoClip[] {
  const result: VideoClip[] = [];
  const track1 = [...project.clips]
    .filter((c) => (c.track ?? 1) === 1)
    .sort((a, b) => a.start - b.start);
  const idx = track1.findIndex((c) => t >= c.start && t < c.start + c.duration);
  if (idx >= 0) {
    const active = track1[idx];
    result.push(active);
    const elapsed = t - active.start;
    const trDur = Math.max(0.15, Math.min(active.transitionDuration, active.duration * 0.45));
    if (active.transitionIn !== 'none' && elapsed >= 0 && elapsed < trDur && idx > 0) {
      result.push(track1[idx - 1]);
    }
  }
  if (project.secondaryVideoEnabled !== false && project.secondaryVideoVisible !== false) {
    const overlays = project.clips.filter((c) => c.track === 2 && t >= c.start && t < c.start + c.duration);
    result.push(...overlays);
  }
  return result;
}

async function createExportMediaMap(
  project: ProjectState,
  fallbackMediaMap: Map<string, HTMLImageElement | HTMLVideoElement>,
  muteVideos: boolean
): Promise<{
  exportMap: Map<string, HTMLImageElement | HTMLVideoElement>;
  videos: HTMLVideoElement[];
  dispose: () => void;
}> {
  const exportMap = new Map<string, HTMLImageElement | HTMLVideoElement>();
  const videos: HTMLVideoElement[] = [];

  for (const clip of project.clips) {
    if (clip.kind === 'video') {
      const vid = document.createElement('video');
      applyCrossOriginIfNeeded(vid, clip.src);
      vid.playsInline = true;
      vid.setAttribute('playsinline', '');
      vid.preload = 'auto';
      vid.muted = muteVideos;
      vid.volume = 1;
      vid.src = clip.src;
      await waitForMediaReady(vid, 7000);
      if (vid.readyState >= 1) {
        exportMap.set(clip.id, vid);
        videos.push(vid);
      } else {
        const fb = fallbackMediaMap.get(clip.id) || fallbackMediaMap.get(clip.src);
        if (fb) exportMap.set(clip.id, fb);
      }
    } else {
      const fb = fallbackMediaMap.get(clip.id) || fallbackMediaMap.get(clip.src);
      if (fb) {
        exportMap.set(clip.id, fb);
      } else {
        const img = new Image();
        applyCrossOriginIfNeeded(img, clip.src);
        await new Promise<void>((resolve) => {
          img.onload = () => resolve();
          img.onerror = () => resolve();
          img.src = clip.src;
        });
        exportMap.set(clip.id, img);
      }
    }
  }

  const dispose = () => {
    for (const v of videos) {
      try {
        v.pause();
        v.removeAttribute('src');
        v.load();
      } catch {
        // ignore cleanup error
      }
    }
    exportMap.clear();
  };

  return { exportMap, videos, dispose };
}

function projectHasActiveAudio(project: ProjectState): boolean {
  const audio1Active = project.primaryAudioVisible !== false && !project.audio.muted;
  const audio2Active = Boolean(project.audio2 && !project.audio2.muted && project.audio2.src);

  if (audio2Active) return true;
  if (audio1Active && project.audio.src && project.audio.volume > 0) return true;

  for (const clip of project.clips) {
    if (clip.kind !== 'video' || clip.muted || clip.volume <= 0) continue;
    const sharesAudio1 = Boolean(project.audio.src && project.audio.src === clip.src);
    if (sharesAudio1) {
      if (audio1Active && project.audio.volume > 0) return true;
    } else {
      return true;
    }
  }
  return false;
}

async function decodeAudioCached(
  ctx: BaseAudioContext,
  cache: Map<string, AudioBuffer | null>,
  src: string
): Promise<AudioBuffer | null> {
  if (cache.has(src)) return cache.get(src) ?? null;
  try {
    const res = await fetch(src);
    if (!res.ok) {
      cache.set(src, null);
      return null;
    }
    const arr = await res.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arr);
    cache.set(src, decoded);
    return decoded;
  } catch {
    cache.set(src, null);
    return null;
  }
}

function scheduleTrackFade(
  gainNode: GainNode,
  startSec: number,
  endSec: number,
  volume: number,
  fadeIn: number,
  fadeOut: number
) {
  const safeVol = Math.max(0, Math.min(2, volume));
  const safeEnd = Math.max(startSec + 0.02, endSec);
  const fIn = Math.max(0, Math.min(fadeIn, (safeEnd - startSec) * 0.45));
  const fOut = Math.max(0, Math.min(fadeOut, (safeEnd - startSec) * 0.45));

  if (fIn > 0.01) {
    gainNode.gain.setValueAtTime(0, startSec);
    gainNode.gain.linearRampToValueAtTime(safeVol, startSec + fIn);
  } else {
    gainNode.gain.setValueAtTime(safeVol, startSec);
  }

  if (fOut > 0.01) {
    gainNode.gain.setValueAtTime(safeVol, safeEnd - fOut);
    gainNode.gain.linearRampToValueAtTime(0, safeEnd);
  }
}

async function mixProjectAudioOffline(
  project: ProjectState,
  totalDur: number,
  sampleRate: number
): Promise<{ buffer: AudioBuffer | null; hadScheduledSource: boolean; hadSourceAttempt: boolean }> {
  const totalFrames = Math.max(1, Math.ceil(totalDur * sampleRate));
  const offline = new OfflineAudioContext(2, totalFrames, sampleRate);
  const cache = new Map<string, AudioBuffer | null>();

  const audio1Active = project.primaryAudioVisible !== false && !project.audio.muted;
  const audio2: AudioTrackState | null = project.audio2 ?? null;
  const audio2Active = Boolean(audio2 && !audio2.muted && audio2.src);

  const track1VideoSrcs = new Set(
    project.clips.filter((c) => (c.track ?? 1) === 1 && c.kind === 'video').map((c) => c.src)
  );

  let hadSourceAttempt = false;
  let hadScheduledSource = false;

  // 1) Schedule video clip audio slices (exact clip trim, start, speed, volume)
  for (const clip of project.clips) {
    if (clip.kind !== 'video' || clip.muted || clip.volume <= 0) continue;
    if (clip.track === 2 && (project.secondaryVideoEnabled === false || project.secondaryVideoVisible === false)) {
      continue;
    }

    const sharesAudio1 = Boolean(project.audio.src && project.audio.src === clip.src);
    let effectiveVol = clip.volume;
    if (sharesAudio1) {
      if (!audio1Active || project.audio.volume <= 0) continue;
      effectiveVol = clip.volume * project.audio.volume;
    }

    hadSourceAttempt = true;
    const buf = await decodeAudioCached(offline, cache, clip.src);
    if (!buf) continue;

    const speed = Math.max(0.25, Math.min(4, clip.motion?.speed || 1));
    const offset = Math.max(0, clip.sourceIn || 0);
    if (offset >= buf.duration) continue;

    const availableSourceDur = buf.duration - offset;
    const desiredSourceDur = clip.duration * speed;
    const sourceDur = Math.min(availableSourceDur, desiredSourceDur);
    if (sourceDur <= 0.02) continue;

    const outStart = Math.max(0, clip.start);
    const outDur = Math.min(totalDur - outStart, sourceDur / speed);
    if (outDur <= 0.02) continue;

    const srcNode = offline.createBufferSource();
    srcNode.buffer = buf;
    srcNode.playbackRate.value = speed;

    const gain = offline.createGain();
    scheduleTrackFade(
      gain,
      outStart,
      outStart + outDur,
      effectiveVol,
      sharesAudio1 ? Math.min(project.audio.fadeIn, 0.25) : 0.02,
      sharesAudio1 ? Math.min(project.audio.fadeOut, 0.25) : 0.02
    );

    srcNode.connect(gain);
    gain.connect(offline.destination);
    srcNode.start(outStart, offset, sourceDur);
    hadScheduledSource = true;
  }

  // 2) Schedule primary audio track if it is NOT already a Track 1 video clip source
  if (audio1Active && project.audio.src && project.audio.volume > 0 && !track1VideoSrcs.has(project.audio.src)) {
    hadSourceAttempt = true;
    const buf = await decodeAudioCached(offline, cache, project.audio.src);
    if (buf) {
      const outStart = Math.max(0, project.audio.start);
      const trackDur = Math.max(0.2, project.audio.duration || buf.duration);
      const maxPlay = Math.min(buf.duration, trackDur, totalDur - outStart);
      if (maxPlay > 0.02) {
        const srcNode = offline.createBufferSource();
        srcNode.buffer = buf;
        const gain = offline.createGain();
        scheduleTrackFade(gain, outStart, outStart + maxPlay, project.audio.volume, project.audio.fadeIn, project.audio.fadeOut);
        srcNode.connect(gain);
        gain.connect(offline.destination);
        srcNode.start(outStart, 0, maxPlay);
        hadScheduledSource = true;
      }
    }
  }

  // 3) Schedule secondary audio / music bed track
  if (audio2Active && audio2 && audio2.src && audio2.volume > 0) {
    hadSourceAttempt = true;
    const buf = await decodeAudioCached(offline, cache, audio2.src);
    if (buf) {
      const outStart = Math.max(0, audio2.start);
      const trackDur = Math.max(0.2, audio2.duration || buf.duration);
      const maxPlay = Math.min(buf.duration, trackDur, totalDur - outStart);
      if (maxPlay > 0.02) {
        const srcNode = offline.createBufferSource();
        srcNode.buffer = buf;
        const gain = offline.createGain();
        scheduleTrackFade(gain, outStart, outStart + maxPlay, audio2.volume, audio2.fadeIn, audio2.fadeOut);
        srcNode.connect(gain);
        gain.connect(offline.destination);
        srcNode.start(outStart, 0, maxPlay);
        hadScheduledSource = true;
      }
    }
  }

  if (!hadScheduledSource) {
    return { buffer: null, hadScheduledSource: false, hadSourceAttempt };
  }

  const rendered = await offline.startRendering();
  return { buffer: rendered, hadScheduledSource: true, hadSourceAttempt };
}

async function pickSupportedVideoEncoderConfig(
  width: number,
  height: number,
  fps: number
): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return null;

  const bitrate = Math.max(2_500_000, Math.min(8_000_000, Math.round(width * height * 4.5)));
  const codecs = [
    'avc1.64002a',
    'avc1.640028',
    'avc1.4d002a',
    'avc1.4d0028',
    'avc1.420028',
    'avc1.42001f',
    'avc1.42E01E',
  ];

  for (const codec of codecs) {
    try {
      const cfg: VideoEncoderConfig = {
        codec,
        width,
        height,
        bitrate,
        framerate: fps,
        avc: { format: 'avc' },
      };
      const support = await VideoEncoder.isConfigSupported(cfg);
      if (support.supported) return support.config ?? cfg;
    } catch {
      // try next profile
    }
  }
  return null;
}

async function pickSupportedAudioEncoderConfig(
  sampleRate = 48000,
  numberOfChannels = 2
): Promise<AudioEncoderConfig | null> {
  if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined') return null;
  const cfg: AudioEncoderConfig = {
    codec: 'mp4a.40.2',
    sampleRate,
    numberOfChannels,
    bitrate: 128_000,
  };
  try {
    const support = await AudioEncoder.isConfigSupported(cfg);
    if (support.supported) return support.config ?? cfg;
  } catch {
    // unsupported
  }
  return null;
}

async function exportWithWebCodecsMp4(
  project: ProjectState,
  fallbackMediaMap: Map<string, HTMLImageElement | HTMLVideoElement>,
  dims: { width: number; height: number },
  totalDur: number,
  onProgress: (pct: number) => void
): Promise<Blob | null> {
  const fps = 30;
  const sampleRate = 48000;
  const vConfig = await pickSupportedVideoEncoderConfig(dims.width, dims.height, fps);
  if (!vConfig) return null;

  const needsAudio = projectHasActiveAudio(project);
  const aConfig = needsAudio ? await pickSupportedAudioEncoderConfig(sampleRate, 2) : null;
  // If project has audio but AudioEncoder is unavailable, fall back to MediaRecorder + Web Audio
  if (needsAudio && !aConfig) return null;

  onProgress(4);

  // Mix audio offline first so we abort cleanly to MediaRecorder if decoding fails
  let mixedAudio: AudioBuffer | null = null;
  if (needsAudio && aConfig) {
    const mixResult = await mixProjectAudioOffline(project, totalDur, sampleRate);
    if (mixResult.hadSourceAttempt && !mixResult.hadScheduledSource) {
      return null;
    }
    mixedAudio = mixResult.buffer;
  }
  onProgress(16);

  const { exportMap, dispose } = await createExportMediaMap(project, fallbackMediaMap, true);
  let videoEncoder: VideoEncoder | null = null;
  let audioEncoder: AudioEncoder | null = null;

  try {
    const target = new ArrayBufferTarget();
    const muxer = new Muxer({
      target,
      video: {
        codec: 'avc',
        width: dims.width,
        height: dims.height,
      },
      audio:
        mixedAudio && aConfig
          ? {
              codec: 'aac',
              numberOfChannels: 2,
              sampleRate,
            }
          : undefined,
      fastStart: 'in-memory',
      firstTimestampBehavior: 'offset',
    });

    let encodeErr: Error | null = null;

    videoEncoder = new VideoEncoder({
      output: (chunk, meta) => {
        try {
          muxer.addVideoChunk(chunk, meta);
        } catch (err) {
          encodeErr = err as Error;
        }
      },
      error: (err) => {
        encodeErr = err as Error;
      },
    });
    videoEncoder.configure(vConfig);

    if (mixedAudio && aConfig) {
      audioEncoder = new AudioEncoder({
        output: (chunk, meta) => {
          try {
            muxer.addAudioChunk(chunk, meta);
          } catch (err) {
            encodeErr = err as Error;
          }
        },
        error: (err) => {
          encodeErr = err as Error;
        },
      });
      audioEncoder.configure(aConfig);
    }

    const offCanvas = document.createElement('canvas');
    offCanvas.width = dims.width;
    offCanvas.height = dims.height;
    const ctx = offCanvas.getContext('2d');
    if (!ctx) return null;

    const totalFrames = Math.max(1, Math.ceil(totalDur * fps));
    const frameDurUs = Math.round(1_000_000 / fps);

    // Encode all video frames with exact seeking & `seeked` synchronization
    for (let i = 0; i < totalFrames; i++) {
      if (encodeErr) throw encodeErr;
      const t = Math.min(i / fps, Math.max(0, totalDur - 0.005));

      const activeClips = getActiveClipsAtTime(project, t);
      for (const clip of activeClips) {
        if (clip.kind !== 'video') continue;
        const media = exportMap.get(clip.id) || exportMap.get(clip.src);
        if (media instanceof HTMLVideoElement) {
          const targetSec = getClipSourceTime(clip, t);
          // Clamp previous clip during transition to its end frame
          const isPrevTransition = t >= clip.start + clip.duration;
          const seekTarget = isPrevTransition
            ? Math.max(0, (clip.sourceIn || 0) + clip.duration * Math.max(0.25, clip.motion?.speed || 1) - 0.04)
            : targetSec;
          await waitForSeeked(media, seekTarget, 2200);
        }
      }

      renderProjectFrame(ctx, project, t, {
        mediaMap: exportMap,
        showSafeZone: false,
        compareSplit: null,
        forceFullQuality: true,
      });

      const frame = new VideoFrame(offCanvas, {
        timestamp: i * frameDurUs,
        duration: frameDurUs,
      });
      videoEncoder.encode(frame, { keyFrame: i % 60 === 0 });
      frame.close();

      // Gentle backpressure for Android WebView memory stability
      if (videoEncoder.encodeQueueSize > 8) {
        await new Promise<void>((resolve) => {
          const check = () => {
            if (!videoEncoder || videoEncoder.encodeQueueSize <= 4 || encodeErr) {
              resolve();
            } else {
              setTimeout(check, 8);
            }
          };
          check();
        });
      }

      if (i % 2 === 0 || i === totalFrames - 1) {
        onProgress(16 + Math.round(((i + 1) / totalFrames) * 72));
      }
    }

    await videoEncoder.flush();
    if (encodeErr) throw encodeErr;

    // Encode mixed AAC audio track
    if (mixedAudio && audioEncoder) {
      const ch0 = mixedAudio.getChannelData(0);
      const ch1 = mixedAudio.numberOfChannels > 1 ? mixedAudio.getChannelData(1) : ch0;
      const totalSamples = mixedAudio.length;
      const chunkSize = 1024;

      for (let offset = 0; offset < totalSamples; offset += chunkSize) {
        if (encodeErr) throw encodeErr;
        const frames = Math.min(chunkSize, totalSamples - offset);
        const planar = new Float32Array(frames * 2);
        planar.set(ch0.subarray(offset, offset + frames), 0);
        planar.set(ch1.subarray(offset, offset + frames), frames);

        const audioData = new AudioData({
          format: 'f32-planar',
          sampleRate,
          numberOfFrames: frames,
          numberOfChannels: 2,
          timestamp: Math.round((offset / sampleRate) * 1_000_000),
          data: planar,
        });
        audioEncoder.encode(audioData);
        audioData.close();

        if (audioEncoder.encodeQueueSize > 16) {
          await new Promise<void>((resolve) => {
            const check = () => {
              if (!audioEncoder || audioEncoder.encodeQueueSize <= 8 || encodeErr) {
                resolve();
              } else {
                setTimeout(check, 4);
              }
            };
            check();
          });
        }
      }

      await audioEncoder.flush();
      if (encodeErr) throw encodeErr;
    }

    onProgress(95);
    muxer.finalize();
    const blob = new Blob([target.buffer], { type: 'video/mp4' });
    return blob.size > 0 ? blob : null;
  } catch {
    return null;
  } finally {
    try {
      videoEncoder?.close();
    } catch {
      // ignore
    }
    try {
      audioEncoder?.close();
    } catch {
      // ignore
    }
    dispose();
  }
}

async function exportWithMediaRecorderSynced(
  project: ProjectState,
  fallbackMediaMap: Map<string, HTMLImageElement | HTMLVideoElement>,
  dims: { width: number; height: number },
  totalDur: number,
  onProgress: (pct: number) => void
): Promise<{ blob: Blob; ext: 'mp4' | 'webm'; mimeType: string } | { error: string }> {
  const offCanvas = document.createElement('canvas');
  offCanvas.width = dims.width;
  offCanvas.height = dims.height;
  const ctx = offCanvas.getContext('2d');
  if (!ctx || typeof MediaRecorder === 'undefined') {
    return { error: 'MEDIA_RECORDER_UNAVAILABLE' };
  }

  onProgress(6);
  const { exportMap, videos, dispose } = await createExportMediaMap(project, fallbackMediaMap, false);

  const AudioCtxCtor =
    window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx: AudioContext | null = AudioCtxCtor ? new AudioCtxCtor() : null;
  const audioDest = audioCtx ? audioCtx.createMediaStreamDestination() : null;

  const clipGains = new Map<string, GainNode>();
  const extraAudioEls: HTMLAudioElement[] = [];
  let audio1El: HTMLAudioElement | null = null;
  let audio1Gain: GainNode | null = null;
  let audio2El: HTMLAudioElement | null = null;
  let audio2Gain: GainNode | null = null;
  let keepAliveOsc: OscillatorNode | null = null;

  const track1VideoSrcs = new Set(
    project.clips.filter((c) => (c.track ?? 1) === 1 && c.kind === 'video').map((c) => c.src)
  );
  const audio1Active = project.primaryAudioVisible !== false && !project.audio.muted;
  const audio2: AudioTrackState | null = project.audio2 ?? null;
  const audio2Active = Boolean(audio2 && !audio2.muted && audio2.src);

  const cleanup = () => {
    if (audio1El) {
      try {
        audio1El.pause();
        audio1El.removeAttribute('src');
        audio1El.load();
      } catch {
        // ignore
      }
    }
    if (audio2El) {
      try {
        audio2El.pause();
        audio2El.removeAttribute('src');
        audio2El.load();
      } catch {
        // ignore
      }
    }
    for (const el of extraAudioEls) {
      try {
        el.pause();
      } catch {
        // ignore
      }
    }
    try {
      keepAliveOsc?.stop();
    } catch {
      // ignore
    }
    if (audioCtx && audioCtx.state !== 'closed') {
      audioCtx.close().catch(() => undefined);
    }
    dispose();
  };

  try {
    if (audioCtx && audioDest) {
      await audioCtx.resume().catch(() => undefined);

      // Keep the Web Audio stream clock continuously alive across silent gaps
      try {
        const osc = audioCtx.createOscillator();
        const silentGain = audioCtx.createGain();
        silentGain.gain.value = 0.00001;
        osc.connect(silentGain);
        silentGain.connect(audioDest);
        osc.start();
        keepAliveOsc = osc;
      } catch {
        // ignore
      }

      // Connect every exported video element via createMediaElementSource -> Gain -> audioDest
      for (const clip of project.clips) {
        if (clip.kind !== 'video') continue;
        const el = exportMap.get(clip.id);
        if (el instanceof HTMLVideoElement) {
          el.muted = false;
          el.volume = 1;
          try {
            const srcNode = audioCtx.createMediaElementSource(el);
            const gNode = audioCtx.createGain();
            gNode.gain.value = 0;
            srcNode.connect(gNode);
            gNode.connect(audioDest);
            clipGains.set(clip.id, gNode);
          } catch {
            // ignore if element was already attached
          }
        }
      }

      // Connect primary audio track if separate from Track 1 video clips
      if (audio1Active && project.audio.src && !track1VideoSrcs.has(project.audio.src)) {
        audio1El = new Audio();
        applyCrossOriginIfNeeded(audio1El, project.audio.src);
        audio1El.preload = 'auto';
        audio1El.muted = false;
        audio1El.volume = 1;
        audio1El.src = project.audio.src;
        extraAudioEls.push(audio1El);
        try {
          const srcNode = audioCtx.createMediaElementSource(audio1El);
          audio1Gain = audioCtx.createGain();
          audio1Gain.gain.value = project.audio.volume;
          srcNode.connect(audio1Gain);
          audio1Gain.connect(audioDest);
        } catch {
          // ignore
        }
      }

      // Connect secondary audio / music bed
      if (audio2Active && audio2 && audio2.src) {
        audio2El = new Audio();
        applyCrossOriginIfNeeded(audio2El, audio2.src);
        audio2El.preload = 'auto';
        audio2El.muted = false;
        audio2El.volume = 1;
        audio2El.src = audio2.src;
        extraAudioEls.push(audio2El);
        try {
          const srcNode = audioCtx.createMediaElementSource(audio2El);
          audio2Gain = audioCtx.createGain();
          audio2Gain.gain.value = audio2.volume;
          srcNode.connect(audio2Gain);
          audio2Gain.connect(audioDest);
        } catch {
          // ignore
        }
      }
    }

    // Prepare initial frame at t = 0 before starting MediaRecorder
    const initialClips = getActiveClipsAtTime(project, 0);
    for (const clip of initialClips) {
      if (clip.kind !== 'video') continue;
      const el = exportMap.get(clip.id);
      if (el instanceof HTMLVideoElement) {
        await waitForSeeked(el, clip.sourceIn || 0, 2000);
      }
    }
    renderProjectFrame(ctx, project, 0, {
      mediaMap: exportMap,
      showSafeZone: false,
      compareSplit: null,
      forceFullQuality: true,
    });

    const canvasStream = offCanvas.captureStream(30);
    const combinedTracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];
    if (audioDest) {
      combinedTracks.push(...audioDest.stream.getAudioTracks());
    }
    const combinedStream = new MediaStream(combinedTracks);

    const picked = pickRecorderMimeType();
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(combinedStream, {
        mimeType: picked.mimeType,
        videoBitsPerSecond: 4_500_000,
        audioBitsPerSecond: 128_000,
      });
    } catch {
      try {
        recorder = new MediaRecorder(combinedStream, { mimeType: picked.mimeType });
      } catch {
        recorder = new MediaRecorder(combinedStream);
      }
    }

    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    const result = await new Promise<{ blob: Blob; ext: 'mp4' | 'webm'; mimeType: string } | { error: string }>(
      (resolve) => {
        let stopped = false;
        let rafId = 0;

        recorder.onerror = () => {
          stopped = true;
          cancelAnimationFrame(rafId);
          resolve({ error: 'RECORDER_ERROR' });
        };

        recorder.onstop = () => {
          cancelAnimationFrame(rafId);
          const actualMime = (recorder.mimeType || picked.mimeType).split(';')[0] || `video/${picked.ext}`;
          const actualExt = getExtFromMime(actualMime, picked.ext);
          const blob = new Blob(chunks, { type: actualMime });
          if (blob.size === 0) {
            resolve({ error: 'EMPTY_VIDEO_BLOB' });
            return;
          }
          resolve({ blob, ext: actualExt, mimeType: actualMime });
        };

        try {
          recorder.start(250);
        } catch (err) {
          resolve({ error: (err as Error)?.message || 'RECORDER_START_FAILED' });
          return;
        }

        const startPerf = performance.now();

        const syncElements = (t: number) => {
          const active = getActiveClipsAtTime(project, t);
          const activeIds = new Set(active.map((c) => c.id));

          for (const clip of project.clips) {
            if (clip.kind !== 'video') continue;
            const el = exportMap.get(clip.id);
            if (!(el instanceof HTMLVideoElement)) continue;
            const gNode = clipGains.get(clip.id);

            if (activeIds.has(clip.id) && t >= clip.start && t < clip.start + clip.duration) {
              const speed = Math.max(0.25, Math.min(4, clip.motion?.speed || 1));
              const target = getClipSourceTime(clip, t);
              const sharesAudio1 = Boolean(project.audio.src && project.audio.src === clip.src);
              const vol =
                clip.muted || (sharesAudio1 && !audio1Active)
                  ? 0
                  : sharesAudio1
                    ? clip.volume * project.audio.volume
                    : clip.volume;

              el.muted = false;
              if (Math.abs(el.playbackRate - speed) > 0.02) el.playbackRate = speed;
              if (gNode && audioCtx) {
                gNode.gain.setTargetAtTime(Math.max(0, Math.min(2, vol)), audioCtx.currentTime, 0.02);
              }
              if (el.paused) {
                if (Math.abs(el.currentTime - target) > 0.2 && !el.seeking) {
                  try {
                    el.currentTime = target;
                  } catch {
                    // ignore
                  }
                }
                el.play().catch(() => undefined);
              } else if (Math.abs(el.currentTime - target) > 0.35 && !el.seeking) {
                try {
                  el.currentTime = target;
                } catch {
                  // ignore
                }
              }
            } else {
              if (!el.paused) el.pause();
              if (gNode && audioCtx) {
                gNode.gain.setTargetAtTime(0, audioCtx.currentTime, 0.015);
              }
            }
          }

          if (audio1El && audio1Gain && audioCtx) {
            const aEnd = project.audio.start + Math.max(0.5, project.audio.duration || totalDur);
            if (t >= project.audio.start && t < aEnd) {
              const fadeIn = project.audio.fadeIn > 0 ? Math.min(1, (t - project.audio.start) / project.audio.fadeIn) : 1;
              const fadeOut = project.audio.fadeOut > 0 ? Math.min(1, (aEnd - t) / project.audio.fadeOut) : 1;
              audio1Gain.gain.setTargetAtTime(project.audio.volume * Math.max(0, Math.min(fadeIn, fadeOut)), audioCtx.currentTime, 0.02);
              if (audio1El.paused) {
                try {
                  audio1El.currentTime = Math.max(0, t - project.audio.start);
                } catch {
                  // ignore
                }
                audio1El.play().catch(() => undefined);
              }
            } else if (!audio1El.paused) {
              audio1El.pause();
            }
          }

          if (audio2El && audio2Gain && audio2 && audioCtx) {
            const aEnd = audio2.start + Math.max(0.5, audio2.duration || totalDur);
            if (t >= audio2.start && t < aEnd) {
              const fadeIn = audio2.fadeIn > 0 ? Math.min(1, (t - audio2.start) / audio2.fadeIn) : 1;
              const fadeOut = audio2.fadeOut > 0 ? Math.min(1, (aEnd - t) / audio2.fadeOut) : 1;
              audio2Gain.gain.setTargetAtTime(audio2.volume * Math.max(0, Math.min(fadeIn, fadeOut)), audioCtx.currentTime, 0.02);
              if (audio2El.paused) {
                try {
                  audio2El.currentTime = Math.max(0, t - audio2.start);
                } catch {
                  // ignore
                }
                audio2El.play().catch(() => undefined);
              }
            } else if (!audio2El.paused) {
              audio2El.pause();
            }
          }
        };

        const tick = () => {
          if (stopped) return;
          const elapsed = Math.min(totalDur, (performance.now() - startPerf) / 1000);
          syncElements(elapsed);

          renderProjectFrame(ctx, project, Math.min(elapsed, Math.max(0, totalDur - 0.005)), {
            mediaMap: exportMap,
            showSafeZone: false,
            compareSplit: null,
            forceFullQuality: true,
          });
          onProgress(Math.min(96, 8 + Math.round((elapsed / totalDur) * 88)));

          if (elapsed < totalDur) {
            rafId = requestAnimationFrame(tick);
          } else {
            stopped = true;
            videos.forEach((v) => v.pause());
            audio1El?.pause();
            audio2El?.pause();
            window.setTimeout(() => {
              try {
                if (recorder.state !== 'inactive') recorder.stop();
              } catch (err) {
                resolve({ error: (err as Error)?.message || 'RECORDER_STOP_FAILED' });
              }
            }, 220);
          }
        };

        syncElements(0);
        rafId = requestAnimationFrame(tick);
      }
    );

    return result;
  } finally {
    cleanup();
  }
}

export async function exportTimelineWebM(
  project: ProjectState,
  mediaMap: Map<string, HTMLImageElement | HTMLVideoElement>,
  onProgress: (pct: number) => void
): Promise<VideoExportResult> {
  const ratio = ASPECT_RATIOS.find((r) => r.id === project.aspectRatio) || ASPECT_RATIOS[1];
  const dims = computeCanvasDimensions(
    project,
    mediaMap,
    { width: ratio.width, height: ratio.height },
    1280
  );
  const totalDur = Math.max(0.5, getProjectDuration(project));
  const isNative = Capacitor.isNativePlatform();

  let finalBlob: Blob | null = null;
  let finalExt: 'mp4' | 'webm' = 'mp4';
  let finalMime = 'video/mp4';

  // Engine A: Frame-accurate WebCodecs (H.264 + AAC) + mp4-muxer (fastStart real MP4)
  try {
    const mp4Blob = await exportWithWebCodecsMp4(project, mediaMap, dims, totalDur, onProgress);
    if (mp4Blob && mp4Blob.size > 0) {
      finalBlob = mp4Blob;
      finalExt = 'mp4';
      finalMime = 'video/mp4';
    }
  } catch {
    // Fall back smoothly to Engine B
  }

  // Engine B: Real-time synchronized <video> playback + Web Audio API + MediaRecorder
  if (!finalBlob) {
    const recRes = await exportWithMediaRecorderSynced(project, mediaMap, dims, totalDur, onProgress);
    if ('error' in recRes) {
      return { ok: false, isNative, error: recRes.error };
    }
    finalBlob = recRes.blob;
    finalExt = recRes.ext;
    finalMime = recRes.mimeType;
  }

  try {
    if (isNative) {
      const nativeName = buildSafeVideoFileName(finalExt);
      const saved = await saveVideoBlobNative(finalBlob, nativeName, finalMime);
      onProgress(100);
      return saved;
    }

    const fileName = `${slugify(project.title)}.${finalExt}`;
    triggerDownload(finalBlob, fileName);
    onProgress(100);
    return {
      ok: true,
      isNative: false,
      fileName,
      displayPath: fileName,
      mimeType: finalMime,
    };
  } catch (err) {
    return { ok: false, isNative, error: (err as Error)?.message || 'EXPORT_SAVE_FAILED' };
  }
}

function slugify(name: string): string {
  const cleaned = name.trim().replace(/\s+/g, '-').replace(/[^\w\u0600-\u06FF-]/g, '');
  return cleaned || 'clearcut-project';
}

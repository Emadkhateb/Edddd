import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { ASPECT_RATIOS, formatTimecode } from '../data/presets';
import { AudioTrackState, CaptionItem, ProjectState, VideoClip } from '../types/editor';
import { computeCanvasDimensions, getProjectDuration, renderProjectFrame } from './canvasRenderer';
import { resolveCaptionSfxCue, triggerCaptionSfx } from './captionSfx';
import { getEditorialDuckedMusicVolume } from './editorialNews';
import { tryExportTimelineMP4 } from './mp4Exporter';
import { ensureVideoElementLoaded, resolveClipSourceUrl } from './projectMediaStore';
import { triggerLibrarySfx } from './sfxLibrary';
import { remuxWebmWithSeekIndex } from './webmFixer';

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
  const datePart = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('');
  const timePart = [
    String(now.getHours()).padStart(2, '0'),
    String(now.getMinutes()).padStart(2, '0'),
    String(now.getSeconds()).padStart(2, '0'),
  ].join('');
  return `Edit_Adel_Video_${datePart}_${timePart}.${ext}`;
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
      path: `Edit.Adel/${fileName}`,
      displayPath: `Documents/Edit.Adel/${fileName}`,
    },
    {
      directory: Directory.ExternalStorage,
      path: `Download/Edit.Adel/${fileName}`,
      displayPath: `Download/Edit.Adel/${fileName}`,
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
  const title = result.fileName || 'Edit_Adel_Video.mp4';
  const text =
    locale === 'ar'
      ? 'فيديو مُصدّر من Edit.Adel'
      : 'Exported video from Edit.Adel';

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
    const start = Number(parseTs(startStr).toFixed(3));
    const end = Math.max(start + 0.35, Number(parseTs(endStr).toFixed(3)));
    const words = text.split(/\s+/).filter(Boolean);
    if (words.length <= 3) {
      items.push({
        id: `cap-imp-${Date.now()}-${i}`,
        text: words.join(' '),
        start,
        end,
        style: 'cinema',
        positionY: 80,
        fontScale: 1,
        color: '#FFFFFF',
      });
    } else {
      const chunkCount = Math.ceil(words.length / 3);
      const baseSz = Math.floor(words.length / chunkCount);
      const rem = words.length % chunkCount;
      const chunks: string[][] = [];
      let wc = 0;
      for (let c = 0; c < chunkCount; c++) {
        const sz = baseSz + (c < rem ? 1 : 0);
        chunks.push(words.slice(wc, wc + sz));
        wc += sz;
      }
      const weights = chunks.map((ch) => Math.max(1, ch.join(' ').length));
      const totalW = weights.reduce((s, v) => s + v, 0);
      const span = end - start;
      let tc = start;
      chunks.forEach((ch, idx) => {
        const isLast = idx === chunks.length - 1;
        const d = isLast ? Math.max(0.18, end - tc) : Math.max(0.18, (weights[idx] / totalW) * span);
        const cStart = Number(tc.toFixed(3));
        const cEnd = Number(Math.min(end, isLast ? end : Math.max(cStart + 0.18, tc + d - 0.01)).toFixed(3));
        items.push({
          id: `cap-imp-${Date.now()}-${i}-${idx}`,
          text: ch.join(' '),
          start: cStart,
          end: Math.max(cStart + 0.15, cEnd),
          style: 'cinema',
          positionY: 80,
          fontScale: 1,
          color: '#FFFFFF',
        });
        tc = Math.min(end, tc + d);
      });
    }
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
      app: 'Edit.Adel',
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      project,
    },
    null,
    2
  );
  triggerDownload(new Blob([payload], { type: 'application/json;charset=utf-8' }), `${slugify(project.title)}.editadel.json`);
}

export function exportCurrentFramePNG(canvas: HTMLCanvasElement, projectTitle: string) {
  try {
    canvas.toBlob((blob) => {
      if (blob) {
        triggerDownload(blob, `${slugify(projectTitle)}-frame.png`);
      }
    }, 'image/png');
  } catch {
    // Gracefully ignore SecurityError if canvas contains cross-origin media without CORS headers.
  }
}

function pickRecorderMimeType(): { mimeType: string; ext: 'mp4' | 'webm' } {
  const candidates: Array<{ mimeType: string; ext: 'mp4' | 'webm' }> = [
    // Prefer WebM VP8/VP9 + Opus for MediaRecorder fallback because remuxWebmWithSeekIndex
    // guarantees an exact Duration, SeekHead, and fast-start Cues seeking index.
    { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mimeType: 'video/webm', ext: 'webm' },
    // Safari/iOS fallback (does not support WebM; writes standard seekable MP4 natively)
    { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
    { mimeType: 'video/mp4;codecs=avc1.4d002a,mp4a.40.2', ext: 'mp4' },
    { mimeType: 'video/mp4;codecs=avc1,mp4a.40.2', ext: 'mp4' },
    { mimeType: 'video/mp4', ext: 'mp4' },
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
  if (!src.startsWith('data:')) {
    el.crossOrigin = 'anonymous';
  }
}

function waitForAudioReady(el: HTMLMediaElement, timeoutMs = 4000): Promise<void> {
  if (el.readyState >= 2) return Promise.resolve();
  return new Promise((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      el.removeEventListener('canplay', done);
      el.removeEventListener('loadeddata', done);
      el.removeEventListener('error', done);
      resolve();
    };
    const timer = window.setTimeout(done, timeoutMs);
    el.addEventListener('canplay', done, { once: true });
    el.addEventListener('loadeddata', done, { once: true });
    el.addEventListener('error', done, { once: true });
    try {
      el.load();
    } catch {
      done();
    }
  });
}

function waitForSeeked(vid: HTMLVideoElement, targetTime: number, timeoutMs = 1500): Promise<void> {
  const maxDur = Number.isFinite(vid.duration) && vid.duration > 0 ? vid.duration : Math.max(targetTime, 0);
  const clamped = Math.max(0, maxDur > 0.05 ? Math.min(targetTime, maxDur - 0.04) : targetTime);

  if (Math.abs(vid.currentTime - clamped) <= 0.04 && vid.readyState >= 2 && !vid.seeking) {
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      vid.onseeked = null;
      vid.removeEventListener('error', done);
      resolve();
    };
    const timer = window.setTimeout(done, timeoutMs);
    vid.onseeked = () => {
      requestAnimationFrame(() => done());
    };
    vid.addEventListener('error', done, { once: true });
    try {
      vid.currentTime = clamped;
    } catch {
      done();
    }
  });
}



function getClipSourceTime(clip: VideoClip, timelineTime: number): number {
  const speed = Math.max(0.25, Math.min(4, clip.motion?.speed || 1));
  const local = Math.max(0, timelineTime - clip.start);
  return Math.max(0, (clip.sourceIn || 0) + local * speed);
}

function getActiveTrack1Clip(project: ProjectState, t: number): { clip: VideoClip | null; idx: number; sorted: VideoClip[] } {
  const sorted = [...project.clips]
    .filter((c) => (c.track ?? 1) === 1)
    .sort((a, b) => a.start - b.start);
  const idx = sorted.findIndex((c) => t >= c.start && t < c.start + c.duration);
  return { clip: idx >= 0 ? sorted[idx] : null, idx, sorted };
}

function getEffectiveClipVolume(project: ProjectState, clip: VideoClip): number {
  const audio1Active = project.primaryAudioVisible !== false && !project.audio.muted;
  const sharesAudio1 = Boolean(project.audio.src && project.audio.src === clip.src);
  if (clip.muted) return 0;
  if (sharesAudio1) {
    if (!audio1Active) return 0;
    return Math.max(0, Math.min(2, clip.volume * project.audio.volume));
  }
  return Math.max(0, Math.min(2, clip.volume));
}

function computeAudioFadeMultiplier(track: AudioTrackState, t: number, totalDur: number): number {
  const aEnd = track.start + Math.max(0.5, track.duration || totalDur);
  const elapsed = t - track.start;
  const remain = aEnd - t;
  const fadeIn = track.fadeIn > 0 ? Math.min(1, Math.max(0, elapsed / track.fadeIn)) : 1;
  const fadeOut = track.fadeOut > 0 ? Math.min(1, Math.max(0, remain / track.fadeOut)) : 1;
  return Math.max(0, Math.min(fadeIn, fadeOut));
}

function isDirectContinuation(prevClip: VideoClip | null | undefined, nextClip: VideoClip | null | undefined): boolean {
  if (!prevClip || !nextClip) return false;
  if (prevClip.kind !== 'video' || nextClip.kind !== 'video') return false;
  if (prevClip.src !== nextClip.src) return false;
  const prevEnd = prevClip.start + prevClip.duration;
  const timelineGap = Math.abs(nextClip.start - prevEnd);
  if (timelineGap >= 0.15) return false;
  const prevSpeed = Math.max(0.25, Math.min(4, prevClip.motion?.speed || 1));
  const expectedNextSourceIn = (prevClip.sourceIn || 0) + prevClip.duration * prevSpeed;
  const sourceGap = Math.abs((nextClip.sourceIn || 0) - expectedNextSourceIn);
  return sourceGap < 0.15;
}

function hasOverlappingSameSrc(project: ProjectState, targetClip: VideoClip): boolean {
  const tStart = targetClip.start;
  const tEnd = targetClip.start + targetClip.duration;
  return project.clips.some((other) => {
    if (other.id === targetClip.id || other.src !== targetClip.src || other.kind !== 'video') return false;
    // Direct continuations of the same speaker video MUST share the single <video> element
    // and AudioContext node so audio never dips or restarts during visual transitions!
    if (isDirectContinuation(other, targetClip) || isDirectContinuation(targetClip, other)) {
      return false;
    }
    const oStart = other.start;
    const oEnd = other.start + other.duration;
    // Only duplicate for true timeline overlaps (e.g. Track 2 PiP) or non-continuous transitions
    if (Math.max(tStart, oStart) < Math.min(tEnd, oEnd)) return true;
    const adjacent =
      Math.abs(tEnd - oStart) < 0.08 && targetClip.transitionIn === 'none'
        ? false
        : (Math.abs(tStart - oEnd) < 0.08 && targetClip.transitionIn !== 'none') ||
          (Math.abs(oStart - tEnd) < 0.08 && other.transitionIn !== 'none');
    return adjacent;
  });
}

export async function exportTimelineWebM(
  project: ProjectState,
  mediaMap: Map<string, HTMLImageElement | HTMLVideoElement>,
  onProgress: (pct: number) => void
): Promise<VideoExportResult> {
  const isNative = Capacitor.isNativePlatform();

  // 1) SYNCHRONOUS gesture-safe setup BEFORE any await!
  // Pause preview <video> elements so Android hardware decoder slot is immediately freed
  mediaMap.forEach((m) => {
    if (m instanceof HTMLVideoElement) {
      try {
        m.pause();
      } catch {
        // ignore
      }
    }
  });

  // Normalize clip sources against the persistent Master Media Registry so no clip ever exports with an empty/stale src
  const normalizedClips: VideoClip[] = project.clips.map((c) => {
    const resolvedSrc = resolveClipSourceUrl(c);
    if (!resolvedSrc) return c;
    return {
      ...c,
      src: resolvedSrc,
      sourceUrl: c.sourceUrl || resolvedSrc,
    };
  });
  const exportProject: ProjectState = {
    ...project,
    clips: normalizedClips,
  };

  // Fast-start MP4 path (WebCodecs + mp4-muxer): exact duration, moov at front, forced 1s keyframes
  try {
    const mp4Res = await tryExportTimelineMP4(exportProject, mediaMap, onProgress);
    if (mp4Res) {
      const mp4FileName = buildSafeVideoFileName(mp4Res.ext);
      if (isNative) {
        const saved = await saveVideoBlobNative(mp4Res.blob, mp4FileName, mp4Res.mimeType);
        onProgress(100);
        return saved;
      }
      triggerDownload(mp4Res.blob, mp4FileName);
      onProgress(100);
      return {
        ok: true,
        isNative: false,
        fileName: mp4FileName,
        displayPath: mp4FileName,
        mimeType: mp4Res.mimeType,
      };
    }
  } catch {
    // Seamless fallback to MediaRecorder + full EBML WebM remuxer below
  }

  if (typeof MediaRecorder === 'undefined') {
    return { ok: false, isNative, error: 'MEDIA_RECORDER_UNAVAILABLE' };
  }

  const AudioCtxCtor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx: AudioContext | null = AudioCtxCtor ? new AudioCtxCtor() : null;
  let audioDest: MediaStreamAudioDestinationNode | null = null;
  if (audioCtx) {
    // Unlock immediately during user tap gesture; audioDest itself is created
    // right before MediaRecorder.start() so audio timestamps begin strictly at 00:00.
    audioCtx.resume().catch(() => undefined);
  }

  // Mount a tiny, compositor-live container inside document.body so Chromium Android WebView
  // keeps hardware video decoding, rVFC, and frame updates active throughout export.
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText =
    'position:fixed;left:0;bottom:0;width:4px;height:4px;opacity:0.01;pointer-events:none;overflow:hidden;z-index:-1;';
  document.body.appendChild(host);

  const ratio = ASPECT_RATIOS.find((r) => r.id === project.aspectRatio) || ASPECT_RATIOS[1];
  const dims = computeCanvasDimensions(
    project,
    mediaMap,
    { width: ratio.width, height: ratio.height },
    1280
  );
  const offCanvas = document.createElement('canvas');
  offCanvas.width = Math.max(2, dims.width & ~1);
  offCanvas.height = Math.max(2, dims.height & ~1);
  offCanvas.style.cssText = 'width:4px;height:4px;';
  host.appendChild(offCanvas);

  const ctx = offCanvas.getContext('2d');
  if (!ctx) {
    host.remove();
    audioCtx?.close().catch(() => undefined);
    return { ok: false, isNative, error: 'CANVAS_CONTEXT_UNAVAILABLE' };
  }

  const totalDur = Math.max(0.5, getProjectDuration(exportProject));
  const exportMap = new Map<string, HTMLImageElement | HTMLVideoElement>();
  const videoPoolBySrc = new Map<string, HTMLVideoElement>();
  const uniqueVideos: HTMLVideoElement[] = [];
  const videoGains = new WeakMap<HTMLVideoElement, GainNode>();
  const retainedAudioNodes: AudioNode[] = [];
  let audio1El: HTMLAudioElement | null = null;
  let audio1Gain: GainNode | null = null;
  let audio2El: HTMLAudioElement | null = null;
  let audio2Gain: GainNode | null = null;
  let keepAliveOsc: OscillatorNode | null = null;

  const cleanup = () => {
    for (const v of uniqueVideos) {
      try {
        v.onseeked = null;
        v.pause();
        v.removeAttribute('src');
        v.load();
      } catch {
        // ignore
      }
    }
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
    try {
      keepAliveOsc?.stop();
    } catch {
      // ignore
    }
    if (audioCtx && audioCtx.state !== 'closed') {
      audioCtx.close().catch(() => undefined);
    }
    retainedAudioNodes.length = 0;
    host.remove();
    exportMap.clear();
  };

  const attachElementToAudio = (el: HTMLMediaElement, initialVol: number): GainNode | null => {
    if (!audioCtx || !audioDest) return null;
    try {
      // CRITICAL: element must NOT be muted, otherwise createMediaElementSource outputs silence!
      el.muted = false;
      el.volume = 1;
      const srcNode = audioCtx.createMediaElementSource(el);
      const gainNode = audioCtx.createGain();
      gainNode.gain.value = Math.max(0, Math.min(2, initialVol));
      srcNode.connect(gainNode);
      gainNode.connect(audioDest);
      retainedAudioNodes.push(srcNode, gainNode);
      return gainNode;
    } catch {
      return null;
    }
  };

  try {
    onProgress(4);

    // 2) Create DOM-mounted, unmuted <video> elements (1 per unique src unless overlapping transition)
    const videoClips = exportProject.clips.filter((c) => c.kind === 'video');
    for (const clip of exportProject.clips) {
      const resolvedSrc = resolveClipSourceUrl(clip);
      if (clip.kind === 'image') {
        const fb = mediaMap.get(clip.id) || mediaMap.get(clip.src) || mediaMap.get(resolvedSrc);
        if (fb) {
          exportMap.set(clip.id, fb);
          if (resolvedSrc) exportMap.set(resolvedSrc, fb);
        } else if (resolvedSrc) {
          const img = new Image();
          applyCrossOriginIfNeeded(img, resolvedSrc);
          await new Promise<void>((resolve) => {
            img.onload = () => resolve();
            img.onerror = () => resolve();
            img.src = resolvedSrc;
          });
          exportMap.set(clip.id, img);
          exportMap.set(resolvedSrc, img);
        }
        continue;
      }

      if (!resolvedSrc) continue;

      const needsDedicated = hasOverlappingSameSrc(exportProject, clip);
      const existing = !needsDedicated ? videoPoolBySrc.get(resolvedSrc) : undefined;
      if (existing) {
        if (existing.readyState < 2 || !(existing.getAttribute('src') || '')) {
          await ensureVideoElementLoaded(existing, resolvedSrc, 7000);
        }
        exportMap.set(clip.id, existing);
        exportMap.set(resolvedSrc, existing);
        continue;
      }

      const vid = document.createElement('video');
      applyCrossOriginIfNeeded(vid, resolvedSrc);
      vid.playsInline = true;
      vid.setAttribute('playsinline', '');
      vid.setAttribute('webkit-playsinline', '');
      vid.preload = 'auto';
      vid.muted = false;
      vid.volume = 1;
      vid.style.cssText = 'width:4px;height:4px;display:block;';
      vid.src = resolvedSrc;
      host.appendChild(vid);

      const loaded = await ensureVideoElementLoaded(vid, resolvedSrc, 7000);
      if (!loaded) {
        // One extra load retry with fresh attribute binding before giving up
        await ensureVideoElementLoaded(vid, resolvedSrc, 5000);
      }
      vid.muted = false;
      vid.volume = 1;

      uniqueVideos.push(vid);
      if (!needsDedicated && !videoPoolBySrc.has(resolvedSrc)) {
        videoPoolBySrc.set(resolvedSrc, vid);
      }
      exportMap.set(clip.id, vid);
      exportMap.set(resolvedSrc, vid);
    }

    // Preload Floating PiP Card images for Editorial News Style
    for (const card of exportProject.floatingCards || []) {
      if (!card.imageUrl) continue;
      const existingCard = mediaMap.get(card.imageUrl) || (card.mediaId ? mediaMap.get(card.mediaId) : undefined);
      if (existingCard) {
        exportMap.set(card.imageUrl, existingCard);
        if (card.mediaId) exportMap.set(card.mediaId, existingCard);
      } else {
        const img = new Image();
        applyCrossOriginIfNeeded(img, card.imageUrl);
        await new Promise<void>((resolve) => {
          img.onload = () => resolve();
          img.onerror = () => resolve();
          img.src = card.imageUrl;
        });
        exportMap.set(card.imageUrl, img);
        if (card.mediaId) exportMap.set(card.mediaId, img);
      }
    }

    // Recompute dims from the freshly loaded video dimensions if available
    const freshDims = computeCanvasDimensions(
      exportProject,
      exportMap,
      { width: ratio.width, height: ratio.height },
      1280
    );
    const freshW = Math.max(2, freshDims.width & ~1);
    const freshH = Math.max(2, freshDims.height & ~1);
    if (freshW !== offCanvas.width || freshH !== offCanvas.height) {
      offCanvas.width = freshW;
      offCanvas.height = freshH;
    }

    // 3) Preload separate primary audio track (only when not shared with a Track 1 video clip)
    const track1VideoSrcs = new Set(
      videoClips.filter((c) => (c.track ?? 1) === 1).map((c) => c.src)
    );
    const audio1Active =
      project.primaryAudioVisible !== false && !project.audio.muted && Boolean(project.audio.src);
    if (audio1Active && project.audio.src && !track1VideoSrcs.has(project.audio.src)) {
      audio1El = document.createElement('audio');
      applyCrossOriginIfNeeded(audio1El, project.audio.src);
      audio1El.preload = 'auto';
      audio1El.muted = false;
      audio1El.volume = 1;
      audio1El.src = project.audio.src;
      host.appendChild(audio1El);
      await waitForAudioReady(audio1El, 4000);
    }

    // Preload secondary audio / music bed track
    const audio2: AudioTrackState | null = project.audio2 ?? null;
    const audio2Active = Boolean(audio2 && !audio2.muted && audio2.src);
    if (audio2Active && audio2 && audio2.src) {
      audio2El = document.createElement('audio');
      applyCrossOriginIfNeeded(audio2El, audio2.src);
      audio2El.preload = 'auto';
      audio2El.muted = false;
      audio2El.volume = 1;
      audio2El.src = audio2.src;
      host.appendChild(audio2El);
      await waitForAudioReady(audio2El, 4000);
    }

    // 4) Export Guard: verify initial video clip has valid `src` and readyState >= 2, then seek cleanly before frame 0
    const initial = getActiveTrack1Clip(exportProject, 0);
    let initVid: HTMLVideoElement | null = null;
    if (initial.clip && initial.clip.kind === 'video') {
      const initSrc = resolveClipSourceUrl(initial.clip);
      const candidate = exportMap.get(initial.clip.id) || (initSrc ? exportMap.get(initSrc) : undefined);
      if (candidate instanceof HTMLVideoElement) {
        initVid = candidate;
        if (initSrc && (initVid.readyState < 2 || !(initVid.getAttribute('src') || ''))) {
          await ensureVideoElementLoaded(initVid, initSrc, 7000);
        }
        initVid.muted = false;
        initVid.playbackRate = Math.max(0.25, Math.min(4, initial.clip.motion?.speed || 1));
        await waitForSeeked(initVid, initial.clip.sourceIn || 0, 1800);
      }
    }

    if (audioCtx) {
      await audioCtx.resume().catch(() => undefined);
    }

    // 5) SYNCHRONOUSLY create fresh audioDest, connect all media elements, start keepAliveOsc,
    // paint frame 0, create MediaRecorder, start recording, and start video.play() TOGETHER
    // so both video and audio streams begin strictly at 00:00.000 (eliminating any 6-7s offset!).
    if (audioCtx) {
      audioDest = audioCtx.createMediaStreamDestination();
      try {
        const osc = audioCtx.createOscillator();
        const silentGain = audioCtx.createGain();
        silentGain.gain.value = 0.00001;
        osc.connect(silentGain);
        silentGain.connect(audioDest);
        osc.start();
        keepAliveOsc = osc;
        retainedAudioNodes.push(osc, silentGain);
      } catch {
        // ignore
      }

      for (const vid of uniqueVideos) {
        const matchingClip = exportProject.clips.find(
          (c) => c.kind === 'video' && exportMap.get(c.id) === vid && c.start <= 0.05
        );
        const startVol = matchingClip ? getEffectiveClipVolume(exportProject, matchingClip) : 0;
        const gNode = attachElementToAudio(vid, startVol);
        if (gNode) videoGains.set(vid, gNode);
      }
      if (audio1El) {
        audio1Gain = attachElementToAudio(audio1El, exportProject.audio.start <= 0.05 ? exportProject.audio.volume : 0);
      }
      if (audio2El && audio2) {
        audio2Gain = attachElementToAudio(audio2El, audio2.start <= 0.05 ? audio2.volume : 0);
      }
    }

    // Paint frame 0 cleanly
    renderProjectFrame(ctx, exportProject, 0, {
      mediaMap: exportMap,
      showSafeZone: false,
      compareSplit: null,
      forceFullQuality: false,
      isPlaying: true,
    });

    const canvasStream = offCanvas.captureStream(30);
    const combinedTracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];
    if (audioDest) {
      combinedTracks.push(...audioDest.stream.getAudioTracks());
    }
    const combinedStream = new MediaStream(combinedTracks);

    const picked = pickRecorderMimeType();
    let recorder: MediaRecorder;
    const baseOpts: MediaRecorderOptions & { videoKeyFrameIntervalDuration?: number } = {
      mimeType: picked.mimeType,
      videoBitsPerSecond: 4_500_000,
      audioBitsPerSecond: 128_000,
      // Force a keyframe every 1 second (W3C spec unit is milliseconds) for instant scrubbing
      videoKeyFrameIntervalDuration: 1000,
    };
    try {
      recorder = new MediaRecorder(combinedStream, baseOpts);
    } catch {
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
    }

    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    const recResult = await new Promise<
      { blob: Blob; ext: 'mp4' | 'webm'; mimeType: string } | { error: string }
    >((resolve) => {
      let stopped = false;
      let rafId = 0;
      let timelineTime = 0;
      let lastWallMs = performance.now();
      let recStartMs = lastWallMs;
      let activeClipId: string | null = initial.clip?.id ?? null;
      let seekBusy = false;

      recorder.onerror = () => {
        stopped = true;
        cancelAnimationFrame(rafId);
        resolve({ error: 'RECORDER_ERROR' });
      };

      recorder.onstop = async () => {
        cancelAnimationFrame(rafId);
        const actualMime = (recorder.mimeType || picked.mimeType).split(';')[0] || `video/${picked.ext}`;
        const actualExt = getExtFromMime(actualMime, picked.ext);
        let blob = new Blob(chunks, { type: actualMime });
        if (blob.size === 0) {
          resolve({ error: 'EMPTY_VIDEO_BLOB' });
          return;
        }
        // Repair WebM header completely: exact Segment size, SeekHead, Duration, and fast-start Cues index
        if (actualExt === 'webm') {
          const exactDurationMs = Math.max(
            500,
            Math.round(Math.max(totalDur * 1000, timelineTime * 1000))
          );
          blob = await remuxWebmWithSeekIndex(blob, exactDurationMs);
        }
        resolve({ blob, ext: actualExt, mimeType: actualMime });
      };

      try {
        // 1000ms timeslice aligns emitted clusters with the 1s keyframe interval
        recorder.start(1000);
        recStartMs = performance.now();
        lastWallMs = recStartMs;
      } catch (err) {
        resolve({ error: (err as Error)?.message || 'RECORDER_START_FAILED' });
        return;
      }

      if (initVid) {
        initVid.play().catch(() => {
          if (audioCtx) audioCtx.resume().catch(() => undefined);
          initVid?.play().catch(() => undefined);
        });
      }

      const syncAudioTracks = (t: number) => {
        if (audio1El && audio1Gain && audioCtx) {
          const aEnd = project.audio.start + Math.max(0.5, project.audio.duration || totalDur);
          if (t >= project.audio.start && t < aEnd) {
            const mult = computeAudioFadeMultiplier(project.audio, t, totalDur);
            audio1Gain.gain.setTargetAtTime(project.audio.volume * mult, audioCtx.currentTime, 0.02);
            audio1El.muted = false;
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
            audio1Gain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.015);
          }
        }

        if (audio2El && audio2Gain && audio2 && audioCtx) {
          const aEnd = audio2.start + Math.max(0.5, audio2.duration || totalDur);
          if (t >= audio2.start && t < aEnd) {
            const mult = computeAudioFadeMultiplier(audio2, t, totalDur);
            const targetVol2 = exportProject.editorialDucking
              ? getEditorialDuckedMusicVolume(audio2.volume, exportProject.captions, t)
              : audio2.volume;
            audio2Gain.gain.setTargetAtTime(targetVol2 * mult, audioCtx.currentTime, 0.08);
            audio2El.muted = false;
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
            audio2Gain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.015);
          }
        }
      };

      const syncVideoClips = (t: number) => {
        const { clip: curClip, idx, sorted } = getActiveTrack1Clip(exportProject, t);
        const keepPlayingIds = new Set<string>();
        if (curClip) keepPlayingIds.add(curClip.id);

        // Keep previous clip alive during transition if it has a distinct video element
        let prevTransitionClip: VideoClip | null = null;
        if (curClip && idx > 0 && curClip.transitionIn !== 'none') {
          const elapsedIn = t - curClip.start;
          const trDur = Math.max(0.15, Math.min(curClip.transitionDuration, curClip.duration * 0.45));
          if (elapsedIn >= 0 && elapsedIn < trDur) {
            prevTransitionClip = sorted[idx - 1];
            keepPlayingIds.add(prevTransitionClip.id);
          }
        }

        // Keep active Track 2 overlays alive
        if (exportProject.secondaryVideoEnabled !== false && exportProject.secondaryVideoVisible !== false) {
          for (const ov of exportProject.clips) {
            if (ov.track === 2 && t >= ov.start && t < ov.start + ov.duration) {
              keepPlayingIds.add(ov.id);
            }
          }
        }

        // Determine which video elements are actively needed
        const activeVidElements = new Set<HTMLVideoElement>();
        for (const id of keepPlayingIds) {
          const el = exportMap.get(id);
          if (el instanceof HTMLVideoElement) activeVidElements.add(el);
        }

        // Pause unused video elements and smoothly fade their GainNodes (0.03s anti-click ramp)
        for (const v of uniqueVideos) {
          if (!activeVidElements.has(v)) {
            if (!v.paused) v.pause();
            const gNode = videoGains.get(v);
            if (gNode && audioCtx) {
              gNode.gain.setTargetAtTime(0, audioCtx.currentTime, 0.01);
            }
          }
        }

        // Activate & play current clip(s) seamlessly
        for (const clip of exportProject.clips) {
          if (!keepPlayingIds.has(clip.id) || clip.kind !== 'video') continue;
          const el = exportMap.get(clip.id);
          if (!(el instanceof HTMLVideoElement)) continue;

          // Skip touching previous transition clip when it shares the exact element with curClip
          if (prevTransitionClip && clip.id === prevTransitionClip.id && curClip) {
            const curEl = exportMap.get(curClip.id);
            if (curEl === el) continue;
          }

          const speed = Math.max(0.25, Math.min(4, clip.motion?.speed || 1));
          const target = getClipSourceTime(clip, t);

          const isSameSpeakerTransition = Boolean(
            prevTransitionClip &&
              curClip &&
              (clip.id === prevTransitionClip.id || clip.id === curClip.id) &&
              prevTransitionClip.src === curClip.src
          );

          // Keep audio smooth across transitions: never hard-zero same-speaker speech;
          // use a tiny 0.03s crossfade only when swapping between distinct clips.
          let vol = getEffectiveClipVolume(exportProject, clip);
          if (prevTransitionClip && curClip && clip.id === prevTransitionClip.id && !isSameSpeakerTransition) {
            const elapsedIn = Math.max(0, t - curClip.start);
            vol = elapsedIn < 0.03 ? vol * (1 - elapsedIn / 0.03) : 0;
          } else if (prevTransitionClip && curClip && clip.id === curClip.id && !isSameSpeakerTransition) {
            const elapsedIn = Math.max(0, t - curClip.start);
            if (elapsedIn < 0.03) vol = vol * (elapsedIn / 0.03);
          }

          el.muted = false;
          if (Math.abs(el.playbackRate - speed) > 0.02) el.playbackRate = speed;

          const gNode = videoGains.get(el);
          if (gNode && audioCtx) {
            // Time constant 0.01s reaches ~95% in 0.03s -> silky pop-free micro crossfade
            gNode.gain.setTargetAtTime(vol, audioCtx.currentTime, 0.01);
          }

          const switchedClip = curClip && clip.id === curClip.id && activeClipId !== curClip.id;
          if (switchedClip) {
            const prevClipObj = exportProject.clips.find((c) => c.id === activeClipId) ?? null;
            const continuousCut =
              isDirectContinuation(prevClipObj, curClip) &&
              exportMap.get(prevClipObj?.id || '') === el;
            activeClipId = curClip.id;

            if (continuousCut) {
              // Seamless continuation of the SAME source video: NEVER pause or seek currentTime!
              if (el.paused) {
                el.play().catch(() => undefined);
              }
            } else if (!seekBusy && Math.abs(el.currentTime - target) > 0.15) {
              seekBusy = true;
              waitForSeeked(el, target, 800).finally(() => {
                seekBusy = false;
                el.play().catch(() => undefined);
              });
            } else if (el.paused) {
              el.play().catch(() => undefined);
            }
          } else if (el.paused && !seekBusy) {
            if (Math.abs(el.currentTime - target) > 0.35 && !el.seeking) {
              try {
                el.currentTime = target;
              } catch {
                // ignore
              }
            }
            el.play().catch(() => undefined);
          } else if (Math.abs(el.currentTime - target) > 1.5 && !el.seeking && !seekBusy) {
            // Extreme desync guard only — prevents micro-seeks & audio drops mid-sentence
            try {
              el.currentTime = target;
            } catch {
              // ignore
            }
          }
        }
      };

      const finishExport = () => {
        if (stopped) return;
        stopped = true;
        cancelAnimationFrame(rafId);
        uniqueVideos.forEach((v) => v.pause());
        audio1El?.pause();
        audio2El?.pause();
        window.setTimeout(() => {
          try {
            if (recorder.state !== 'inactive') recorder.stop();
          } catch (err) {
            resolve({ error: (err as Error)?.message || 'RECORDER_STOP_FAILED' });
          }
        }, 250);
      };

      let lastSfxCueKey: string | null = null;
      const firedSfxEventIds = new Set<string>();
      const firedMotionIds = new Set<string>();

      const tick = (nowMs: number) => {
        if (stopped) return;
        const dt = Math.min(0.08, Math.max(0, (nowMs - lastWallMs) / 1000));
        lastWallMs = nowMs;

        // Use the live playing Track 1 <video> element as the master clock when possible
        const { clip: activeClip } = getActiveTrack1Clip(exportProject, timelineTime);
        const activeVid =
          activeClip && activeClip.kind === 'video' ? exportMap.get(activeClip.id) : null;

        if (
          activeClip &&
          activeVid instanceof HTMLVideoElement &&
          !activeVid.paused &&
          !activeVid.seeking &&
          !seekBusy &&
          activeVid.readyState >= 2
        ) {
          const speed = Math.max(0.25, Math.min(4, activeClip.motion?.speed || 1));
          const derived = activeClip.start + (activeVid.currentTime - (activeClip.sourceIn || 0)) / speed;
          if (Number.isFinite(derived) && derived >= timelineTime - 0.15 && derived <= activeClip.start + activeClip.duration + 0.15) {
            timelineTime = Math.max(timelineTime, derived);
          } else {
            timelineTime += dt;
          }
        } else {
          timelineTime += dt;
        }

        if (timelineTime >= totalDur) {
          onProgress(96);
          finishExport();
          return;
        }

        syncVideoClips(timelineTime);
        syncAudioTracks(timelineTime);

        // Bake Caption Motion SFX (honoring per-caption sfxId overrides) directly into export AudioContext
        if (audioCtx && audioDest) {
          const resolvedSfx = resolveCaptionSfxCue(
            exportProject.captions,
            timelineTime,
            exportProject.captionSfx
          );
          if (resolvedSfx.cueKey !== lastSfxCueKey) {
            lastSfxCueKey = resolvedSfx.cueKey;
            if (resolvedSfx.cueKey && resolvedSfx.sfxType !== 'none') {
              triggerCaptionSfx(audioCtx, audioDest, resolvedSfx.sfxType, resolvedSfx.volume);
            }
          }

          // Bake standalone SFX Library events placed on the timeline
          const sfxList = exportProject.sfxEvents || [];
          for (const ev of sfxList) {
            if (
              !firedSfxEventIds.has(ev.id) &&
              timelineTime >= ev.start &&
              timelineTime < ev.start + Math.max(0.25, ev.duration)
            ) {
              firedSfxEventIds.add(ev.id);
              triggerLibrarySfx(audioCtx, audioDest, ev.sfxId, ev.volume);
            }
          }

          // Bake Motion Graphics paired entrance SFX
          const mgList = exportProject.motionGraphics || [];
          for (const mg of mgList) {
            if (
              !firedMotionIds.has(mg.id) &&
              timelineTime >= mg.start &&
              timelineTime < mg.start + Math.max(0.25, mg.duration)
            ) {
              firedMotionIds.add(mg.id);
              if (mg.sfxId) {
                triggerCaptionSfx(audioCtx, audioDest, mg.sfxId, 0.95);
              }
            }
          }
        }

        renderProjectFrame(ctx, exportProject, Math.min(timelineTime, Math.max(0, totalDur - 0.005)), {
          mediaMap: exportMap,
          showSafeZone: false,
          compareSplit: null,
          forceFullQuality: false,
          isPlaying: true,
        });

        onProgress(Math.min(95, 8 + Math.round((timelineTime / totalDur) * 87)));
        rafId = requestAnimationFrame(tick);
      };

      syncAudioTracks(0);
      syncVideoClips(0);
      rafId = requestAnimationFrame(tick);
    });

    if ('error' in recResult) {
      return { ok: false, isNative, error: recResult.error };
    }

    const fileName = buildSafeVideoFileName(recResult.ext);
    if (isNative) {
      const saved = await saveVideoBlobNative(recResult.blob, fileName, recResult.mimeType);
      onProgress(100);
      return saved;
    }

    triggerDownload(recResult.blob, fileName);
    onProgress(100);
    return {
      ok: true,
      isNative: false,
      fileName,
      displayPath: fileName,
      mimeType: recResult.mimeType,
    };
  } catch (err) {
    return { ok: false, isNative, error: (err as Error)?.message || 'EXPORT_SAVE_FAILED' };
  } finally {
    cleanup();
  }
}

function slugify(name: string): string {
  const cleaned = name.trim().replace(/\s+/g, '-').replace(/[^\w\u0600-\u06FF-]/g, '');
  return cleaned || 'editadel-project';
}

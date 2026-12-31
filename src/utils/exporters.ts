import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { ASPECT_RATIOS, formatTimecode } from '../data/presets';
import { AudioTrackState, CaptionItem, ProjectState, VideoClip } from '../types/editor';
import { computeCanvasDimensions, getProjectDuration, renderProjectFrame } from './canvasRenderer';
import { resolveCaptionSfxCue, triggerCaptionSfx } from './captionSfx';
import { triggerLibrarySfx } from './sfxLibrary';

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
  return `edit_adel_video_${stamp}.${ext}`;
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
  const title = result.fileName || 'edit_adel_video.mp4';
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
    // Prefer MP4 only when an explicit audio codec is supported alongside H.264
    { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
    { mimeType: 'video/mp4;codecs=avc1.4d002a,mp4a.40.2', ext: 'mp4' },
    { mimeType: 'video/mp4;codecs=avc1,mp4a.40.2', ext: 'mp4' },
    // WebM VP8/VP9 + Opus reliably records BOTH canvas video and Web Audio on Android WebView
    { mimeType: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mimeType: 'video/webm', ext: 'webm' },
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

function readEbmlVint(bytes: Uint8Array, pos: number, maskFlag: boolean): { value: number; length: number; unknown: boolean } | null {
  if (pos >= bytes.length) return null;
  const first = bytes[pos];
  if (first === 0) return null;
  let mask = 0x80;
  let length = 1;
  while (length <= 8 && (first & mask) === 0) {
    mask >>= 1;
    length++;
  }
  if (length > 8 || pos + length > bytes.length) return null;
  let value = maskFlag ? first & (mask - 1) : first;
  for (let i = 1; i < length; i++) {
    value = value * 256 + bytes[pos + i];
  }
  const unknown =
    maskFlag &&
    ((length === 1 && value === 0x7f) ||
      (length === 2 && value === 0x3fff) ||
      (length === 3 && value === 0x1fffff) ||
      (length === 4 && value === 0x0fffffff) ||
      (length === 8 &&
        bytes[pos] === 0x01 &&
        bytes[pos + 1] === 0xff &&
        bytes[pos + 2] === 0xff &&
        bytes[pos + 3] === 0xff &&
        bytes[pos + 4] === 0xff &&
        bytes[pos + 5] === 0xff &&
        bytes[pos + 6] === 0xff &&
        bytes[pos + 7] === 0xff));
  return { value, length, unknown };
}

function encodeEbmlSize(size: number, preferredLength: number): Uint8Array {
  const minLen =
    size < 0x7f ? 1 : size < 0x3fff ? 2 : size < 0x1fffff ? 3 : size < 0x0fffffff ? 4 : 8;
  const len = Math.max(preferredLength, minLen);
  const out = new Uint8Array(len);
  let val = size;
  for (let i = len - 1; i >= 0; i--) {
    out[i] = val & 0xff;
    val = Math.floor(val / 256);
  }
  out[0] |= 1 << (8 - len);
  return out;
}

/**
 * Injects or updates the EBML Segment -> Info -> Duration element inside a recorded WebM blob
 * so Android Gallery, Google Photos, and WhatsApp display the exact duration starting at 00:00.
 */
async function patchWebmDuration(blob: Blob, durationMs: number): Promise<Blob> {
  if (!Number.isFinite(durationMs) || durationMs <= 0) return blob;
  try {
    const raw = new Uint8Array(await blob.arrayBuffer());
    // Must start with EBML header ID 0x1A45DFA3
    if (raw.length < 32 || raw[0] !== 0x1a || raw[1] !== 0x45 || raw[2] !== 0xdf || raw[3] !== 0xa3) {
      return blob;
    }

    const headerSizeVint = readEbmlVint(raw, 4, true);
    if (!headerSizeVint) return blob;
    const segStart = 4 + headerSizeVint.length + headerSizeVint.value;
    if (segStart + 12 >= raw.length) return blob;

    // Segment ID 0x18538067
    if (raw[segStart] !== 0x18 || raw[segStart + 1] !== 0x53 || raw[segStart + 2] !== 0x80 || raw[segStart + 3] !== 0x67) {
      return blob;
    }
    const segSizePos = segStart + 4;
    const segSizeVint = readEbmlVint(raw, segSizePos, true);
    if (!segSizeVint) return blob;
    const segDataStart = segSizePos + segSizeVint.length;
    const segDataEnd = segSizeVint.unknown
      ? raw.length
      : Math.min(raw.length, segDataStart + segSizeVint.value);

    // Scan top-level children of Segment to locate Info (0x1549A966)
    let cursor = segDataStart;
    let infoStart = -1;
    let infoSizePos = -1;
    let infoSizeVint: { value: number; length: number; unknown: boolean } | null = null;

    while (cursor < segDataEnd) {
      const idVint = readEbmlVint(raw, cursor, false);
      if (!idVint) break;
      const szVint = readEbmlVint(raw, cursor + idVint.length, true);
      if (!szVint) break;
      const payloadStart = cursor + idVint.length + szVint.length;
      if (idVint.value === 0x1549a966) {
        infoStart = cursor;
        infoSizePos = cursor + idVint.length;
        infoSizeVint = szVint;
        break;
      }
      if (szVint.unknown) break;
      cursor = payloadStart + szVint.value;
    }

    if (infoStart < 0 || !infoSizeVint || infoSizeVint.unknown) return blob;
    const infoDataStart = infoSizePos + infoSizeVint.length;
    const infoDataEnd = infoDataStart + infoSizeVint.value;
    if (infoDataEnd > raw.length) return blob;

    // Scan Info children for TimecodeScale (0x2AD7B1) and existing Duration (0x4489)
    let timecodeScale = 1_000_000;
    let durPayloadPos = -1;
    let durLength = 0;

    let p = infoDataStart;
    while (p < infoDataEnd) {
      const idVint = readEbmlVint(raw, p, false);
      if (!idVint) break;
      const szVint = readEbmlVint(raw, p + idVint.length, true);
      if (!szVint) break;
      const valStart = p + idVint.length + szVint.length;
      const valEnd = valStart + szVint.value;
      if (valEnd > infoDataEnd) break;

      if (idVint.value === 0x2ad7b1 && szVint.value > 0 && szVint.value <= 8) {
        let scale = 0;
        for (let i = valStart; i < valEnd; i++) scale = scale * 256 + raw[i];
        if (scale > 0) timecodeScale = scale;
      } else if (idVint.value === 0x4489) {
        durPayloadPos = valStart;
        durLength = szVint.value;
      }
      p = valEnd;
    }

    const durationValue = durationMs * (1_000_000 / timecodeScale);

    // Case 1: Duration element already exists -> overwrite in place!
    if (durPayloadPos >= 0 && (durLength === 8 || durLength === 4)) {
      const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
      if (durLength === 8) {
        view.setFloat64(durPayloadPos, durationValue, false);
      } else {
        view.setFloat32(durPayloadPos, durationValue, false);
      }
      return new Blob([raw], { type: blob.type || 'video/webm' });
    }

    // Case 2: Insert new Duration element (0x4489, size 0x88 = 8, IEEE754 float64 BE) at end of Info
    const durEl = new Uint8Array(11);
    durEl[0] = 0x44;
    durEl[1] = 0x89;
    durEl[2] = 0x88;
    new DataView(durEl.buffer).setFloat64(3, durationValue, false);

    const newInfoSize = infoSizeVint.value + durEl.length;
    const newInfoSizeBytes = encodeEbmlSize(newInfoSize, infoSizeVint.length);
    const infoSizeDelta = newInfoSizeBytes.length - infoSizeVint.length;
    const totalDelta = durEl.length + infoSizeDelta;

    const newSegSizeBytes = segSizeVint.unknown
      ? raw.subarray(segSizePos, segDataStart)
      : encodeEbmlSize(segSizeVint.value + totalDelta, segSizeVint.length);

    if (!segSizeVint.unknown && newSegSizeBytes.length !== segSizeVint.length) {
      // Avoid shifting EBML offsets if Segment size width itself changes
      return blob;
    }

    const out = new Uint8Array(raw.length + totalDelta);
    let w = 0;
    out.set(raw.subarray(0, segSizePos), w);
    w += segSizePos;
    out.set(newSegSizeBytes, w);
    w += newSegSizeBytes.length;
    out.set(raw.subarray(segDataStart, infoSizePos), w);
    w += infoSizePos - segDataStart;
    out.set(newInfoSizeBytes, w);
    w += newInfoSizeBytes.length;
    out.set(raw.subarray(infoDataStart, infoDataEnd), w);
    w += infoDataEnd - infoDataStart;
    out.set(durEl, w);
    w += durEl.length;
    out.set(raw.subarray(infoDataEnd), w);

    return new Blob([out], { type: blob.type || 'video/webm' });
  } catch {
    return blob;
  }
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
  if (typeof MediaRecorder === 'undefined') {
    return { ok: false, isNative, error: 'MEDIA_RECORDER_UNAVAILABLE' };
  }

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
  offCanvas.width = dims.width;
  offCanvas.height = dims.height;
  offCanvas.style.cssText = 'width:4px;height:4px;';
  host.appendChild(offCanvas);

  const ctx = offCanvas.getContext('2d');
  if (!ctx) {
    host.remove();
    audioCtx?.close().catch(() => undefined);
    return { ok: false, isNative, error: 'CANVAS_CONTEXT_UNAVAILABLE' };
  }

  const totalDur = Math.max(0.5, getProjectDuration(project));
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
    const videoClips = project.clips.filter((c) => c.kind === 'video');
    for (const clip of project.clips) {
      if (clip.kind === 'image') {
        const fb = mediaMap.get(clip.id) || mediaMap.get(clip.src);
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
        continue;
      }

      const needsDedicated = hasOverlappingSameSrc(project, clip);
      const existing = !needsDedicated ? videoPoolBySrc.get(clip.src) : undefined;
      if (existing) {
        exportMap.set(clip.id, existing);
        continue;
      }

      const vid = document.createElement('video');
      applyCrossOriginIfNeeded(vid, clip.src);
      vid.playsInline = true;
      vid.setAttribute('playsinline', '');
      vid.setAttribute('webkit-playsinline', '');
      vid.preload = 'auto';
      vid.muted = false;
      vid.volume = 1;
      vid.style.cssText = 'width:4px;height:4px;display:block;';
      vid.src = clip.src;
      host.appendChild(vid);

      await waitForMediaReady(vid, 7000);
      vid.muted = false;
      vid.volume = 1;

      uniqueVideos.push(vid);
      if (!needsDedicated && !videoPoolBySrc.has(clip.src)) {
        videoPoolBySrc.set(clip.src, vid);
      }
      exportMap.set(clip.id, vid);
    }

    // Recompute dims from the freshly loaded video dimensions if available
    const freshDims = computeCanvasDimensions(
      project,
      exportMap,
      { width: ratio.width, height: ratio.height },
      1280
    );
    if (freshDims.width !== offCanvas.width || freshDims.height !== offCanvas.height) {
      offCanvas.width = freshDims.width;
      offCanvas.height = freshDims.height;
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

    // 4) Seek initial video clip cleanly to exact start frame while still paused
    const initial = getActiveTrack1Clip(project, 0);
    let initVid: HTMLVideoElement | null = null;
    if (initial.clip && initial.clip.kind === 'video') {
      const candidate = exportMap.get(initial.clip.id);
      if (candidate instanceof HTMLVideoElement) {
        initVid = candidate;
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
        const matchingClip = project.clips.find(
          (c) => c.kind === 'video' && exportMap.get(c.id) === vid && c.start <= 0.05
        );
        const startVol = matchingClip ? getEffectiveClipVolume(project, matchingClip) : 0;
        const gNode = attachElementToAudio(vid, startVol);
        if (gNode) videoGains.set(vid, gNode);
      }
      if (audio1El) {
        audio1Gain = attachElementToAudio(audio1El, project.audio.start <= 0.05 ? project.audio.volume : 0);
      }
      if (audio2El && audio2) {
        audio2Gain = attachElementToAudio(audio2El, audio2.start <= 0.05 ? audio2.volume : 0);
      }
    }

    // Paint frame 0 cleanly
    renderProjectFrame(ctx, project, 0, {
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
        // Inject exact Duration header into WebM files so Android players start at 00:00 with full duration
        if (actualExt === 'webm') {
          const recordedMs = Math.max(500, Math.round(Math.max(timelineTime * 1000, performance.now() - recStartMs)));
          blob = await patchWebmDuration(blob, recordedMs);
        }
        resolve({ blob, ext: actualExt, mimeType: actualMime });
      };

      try {
        recorder.start(500);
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
            audio2Gain.gain.setTargetAtTime(audio2.volume * mult, audioCtx.currentTime, 0.02);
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
        const { clip: curClip, idx, sorted } = getActiveTrack1Clip(project, t);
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
        if (project.secondaryVideoEnabled !== false && project.secondaryVideoVisible !== false) {
          for (const ov of project.clips) {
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
        for (const clip of project.clips) {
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
          let vol = getEffectiveClipVolume(project, clip);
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
            const prevClipObj = project.clips.find((c) => c.id === activeClipId) ?? null;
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
        const { clip: activeClip } = getActiveTrack1Clip(project, timelineTime);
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
            project.captions,
            timelineTime,
            project.captionSfx
          );
          if (resolvedSfx.cueKey !== lastSfxCueKey) {
            lastSfxCueKey = resolvedSfx.cueKey;
            if (resolvedSfx.cueKey && resolvedSfx.sfxType !== 'none') {
              triggerCaptionSfx(audioCtx, audioDest, resolvedSfx.sfxType, resolvedSfx.volume);
            }
          }

          // Bake standalone SFX Library events placed on the timeline
          const sfxList = project.sfxEvents || [];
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
          const mgList = project.motionGraphics || [];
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

        renderProjectFrame(ctx, project, Math.min(timelineTime, Math.max(0, totalDur - 0.005)), {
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

    if (isNative) {
      const nativeName = buildSafeVideoFileName(recResult.ext);
      const saved = await saveVideoBlobNative(recResult.blob, nativeName, recResult.mimeType);
      onProgress(100);
      return saved;
    }

    const fileName = `${slugify(project.title)}.${recResult.ext}`;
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

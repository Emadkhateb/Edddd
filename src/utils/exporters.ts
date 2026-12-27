import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { ASPECT_RATIOS, formatTimecode } from '../data/presets';
import { CaptionItem, ProjectState } from '../types/editor';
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
    { mimeType: 'video/mp4;codecs=avc1.42E01E', ext: 'mp4' },
    { mimeType: 'video/mp4', ext: 'mp4' },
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

export async function exportTimelineWebM(
  project: ProjectState,
  mediaMap: Map<string, HTMLImageElement | HTMLVideoElement>,
  onProgress: (pct: number) => void
): Promise<VideoExportResult> {
  const ratio = ASPECT_RATIOS.find((r) => r.id === project.aspectRatio) || ASPECT_RATIOS[1];
  const offCanvas = document.createElement('canvas');
  const dims = computeCanvasDimensions(
    project,
    mediaMap,
    { width: ratio.width, height: ratio.height },
    1280
  );
  offCanvas.width = dims.width;
  offCanvas.height = dims.height;
  const ctx = offCanvas.getContext('2d');
  if (!ctx || typeof MediaRecorder === 'undefined') {
    return { ok: false, error: 'MEDIA_RECORDER_UNAVAILABLE' };
  }

  const stream = offCanvas.captureStream(30);
  const { mimeType, ext } = pickRecorderMimeType();
  const baseMime = mimeType.split(';')[0] || `video/${ext}`;

  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_500_000 });
  } catch {
    try {
      recorder = new MediaRecorder(stream);
    } catch (err) {
      return { ok: false, error: (err as Error)?.message || 'RECORDER_INIT_FAILED' };
    }
  }

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const totalDur = Math.max(0.5, getProjectDuration(project));
  const fps = 24;
  const frameStep = 1 / fps;
  const isNative = Capacitor.isNativePlatform();

  return new Promise<VideoExportResult>((resolve) => {
    recorder.onerror = () => {
      resolve({ ok: false, isNative, error: 'RECORDER_ERROR' });
    };

    recorder.onstop = async () => {
      try {
        const blob = new Blob(chunks, { type: baseMime });
        if (blob.size === 0) {
          resolve({ ok: false, isNative, error: 'EMPTY_VIDEO_BLOB' });
          return;
        }

        if (isNative) {
          const nativeName = buildSafeVideoFileName(ext);
          const saved = await saveVideoBlobNative(blob, nativeName, baseMime);
          onProgress(100);
          resolve(saved);
          return;
        }

        const fileName = `${slugify(project.title)}.${ext}`;
        triggerDownload(blob, fileName);
        onProgress(100);
        resolve({
          ok: true,
          isNative: false,
          fileName,
          displayPath: fileName,
          mimeType: baseMime,
        });
      } catch (err) {
        resolve({ ok: false, isNative, error: (err as Error)?.message || 'EXPORT_SAVE_FAILED' });
      }
    };

    try {
      recorder.start();
    } catch (err) {
      resolve({ ok: false, isNative, error: (err as Error)?.message || 'RECORDER_START_FAILED' });
      return;
    }

    let t = 0;

    const tick = () => {
      renderProjectFrame(ctx, project, t, {
        mediaMap,
        showSafeZone: false,
        compareSplit: null,
        forceFullQuality: true,
      });
      onProgress(Math.min(98, Math.round((t / totalDur) * 100)));
      t += frameStep;
      if (t <= totalDur) {
        setTimeout(tick, Math.round(1000 / fps));
      } else {
        setTimeout(() => {
          try {
            recorder.stop();
          } catch (err) {
            resolve({ ok: false, isNative, error: (err as Error)?.message || 'RECORDER_STOP_FAILED' });
          }
        }, 180);
      }
    };

    tick();
  });
}

function slugify(name: string): string {
  const cleaned = name.trim().replace(/\s+/g, '-').replace(/[^\w\u0600-\u06FF-]/g, '');
  return cleaned || 'clearcut-project';
}

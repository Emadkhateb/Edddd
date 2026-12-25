import { ASPECT_RATIOS, formatTimecode } from '../data/presets';
import { CaptionItem, ProjectState } from '../types/editor';
import { getProjectDuration, renderProjectFrame } from './canvasRenderer';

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

export async function exportTimelineWebM(
  project: ProjectState,
  mediaMap: Map<string, HTMLImageElement | HTMLVideoElement>,
  onProgress: (pct: number) => void
): Promise<boolean> {
  const ratio = ASPECT_RATIOS.find((r) => r.id === project.aspectRatio) || ASPECT_RATIOS[0];
  const offCanvas = document.createElement('canvas');
  offCanvas.width = Math.min(1280, ratio.width);
  offCanvas.height = Math.round((offCanvas.width * ratio.height) / ratio.width);
  const ctx = offCanvas.getContext('2d');
  if (!ctx || typeof MediaRecorder === 'undefined') return false;

  const stream = offCanvas.captureStream(30);
  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
      ? 'video/webm;codecs=vp8'
      : 'video/webm';

  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_500_000 });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const totalDur = getProjectDuration(project);
  const fps = 24;
  const frameStep = 1 / fps;

  return new Promise<boolean>((resolve) => {
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: mimeType });
      triggerDownload(blob, `${slugify(project.title)}.webm`);
      onProgress(100);
      resolve(true);
    };

    recorder.start();
    let t = 0;

    const tick = () => {
      renderProjectFrame(ctx, project, t, {
        mediaMap,
        showSafeZone: false,
        compareSplit: null,
        forceFullQuality: true,
      });
      onProgress(Math.min(99, Math.round((t / totalDur) * 100)));
      t += frameStep;
      if (t <= totalDur) {
        setTimeout(tick, Math.round(1000 / fps));
      } else {
        setTimeout(() => recorder.stop(), 180);
      }
    };

    tick();
  });
}

function slugify(name: string): string {
  const cleaned = name.trim().replace(/\s+/g, '-').replace(/[^\w\u0600-\u06FF-]/g, '');
  return cleaned || 'clearcut-project';
}

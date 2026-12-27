const filmstripCache = new Map<string, string[]>();
const inflightMap = new Map<string, Promise<string[]>>();

/**
 * Extracts crisp, center-cropped sequential filmstrip tiles (2x Retina 72x112 for 36x56 CSS tiles)
 * at ~1 frame every 1–2 seconds depending on clip length. Zero aspect stretching.
 */
export async function extractVideoFilmstrip(
  src: string,
  targetIntervalSec = 1.5
): Promise<string[]> {
  if (!src) return [];
  const cached = filmstripCache.get(src);
  if (cached && cached.length > 0) return cached;

  const existing = inflightMap.get(src);
  if (existing) return existing;

  const task = (async (): Promise<string[]> => {
    const frames: string[] = [];
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.crossOrigin = 'anonymous';
    video.preload = 'metadata';

    try {
      await new Promise<void>((resolve, reject) => {
        const timer = window.setTimeout(() => reject(new Error('METADATA_TIMEOUT')), 5000);
        video.onloadedmetadata = () => {
          window.clearTimeout(timer);
          resolve();
        };
        video.onerror = () => {
          window.clearTimeout(timer);
          reject(new Error('VIDEO_LOAD_ERROR'));
        };
        video.src = src;
      });

      const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 1;
      const vw = video.videoWidth || 320;
      const vh = video.videoHeight || 568;

      // 2x Retina dimensions for crisp 36px × 56px timeline tile
      const tileW = 72;
      const tileH = 112;
      const tileAspect = tileW / tileH;
      const srcAspect = vw / Math.max(1, vh);

      // Compute exact center-crop source rectangle (cover) so frames are never stretched
      let sx = 0;
      let sy = 0;
      let sw = vw;
      let sh = vh;
      if (srcAspect > tileAspect) {
        sw = vh * tileAspect;
        sx = (vw - sw) / 2;
      } else {
        sh = vw / tileAspect;
        sy = (vh - sh) / 2;
      }

      const canvas = document.createElement('canvas');
      canvas.width = tileW;
      canvas.height = tileH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return [];

      // One frame every ~1–2 seconds, clamped to a fast, responsive budget (max 36 tiles)
      const desiredCount = Math.ceil(dur / Math.max(0.8, targetIntervalSec));
      const safeCount = Math.max(4, Math.min(36, desiredCount));

      for (let i = 0; i < safeCount; i++) {
        const frac = safeCount === 1 ? 0.5 : i / (safeCount - 1);
        const t = Math.min(
          Math.max(0.05, frac * Math.max(0.1, dur - 0.15)),
          Math.max(0.05, dur - 0.05)
        );
        const ok = await new Promise<boolean>((resolve) => {
          const timer = window.setTimeout(() => resolve(false), 1800);
          const onSeeked = () => {
            window.clearTimeout(timer);
            video.removeEventListener('seeked', onSeeked);
            resolve(true);
          };
          video.addEventListener('seeked', onSeeked);
          try {
            video.currentTime = t;
          } catch {
            window.clearTimeout(timer);
            video.removeEventListener('seeked', onSeeked);
            resolve(false);
          }
        });
        if (ok) {
          try {
            ctx.drawImage(video, sx, sy, sw, sh, 0, 0, tileW, tileH);
            frames.push(canvas.toDataURL('image/jpeg', 0.72));
          } catch {
            break;
          }
        }
      }

      if (frames.length > 0) {
        filmstripCache.set(src, frames);
      }
      return frames;
    } catch {
      return [];
    } finally {
      video.src = '';
      video.load();
      inflightMap.delete(src);
    }
  })();

  inflightMap.set(src, task);
  return task;
}

export function getCachedFilmstrip(src: string): string[] | null {
  return filmstripCache.get(src) || null;
}

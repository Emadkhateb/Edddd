import type { VideoClip } from '../types/editor';

export interface ProjectMediaEntry {
  mediaId: string;
  name: string;
  kind: 'video' | 'image' | 'audio';
  file?: File;
  blobUrl: string;
  duration: number;
  width?: number;
  height?: number;
  element?: HTMLVideoElement | HTMLImageElement;
  createdAt: number;
  isMasterVideo?: boolean;
}

const entriesById = new Map<string, ProjectMediaEntry>();
const idByBlobUrl = new Map<string, string>();
let latestMasterVideoId: string | null = null;

function isValidSrc(url: string | null | undefined): url is string {
  return typeof url === 'string' && url.trim().length > 0;
}

/**
 * Registers an imported video, image, or audio file inside the session-persistent
 * Master Media Registry so its original File, Blob URL, duration, and loaded
 * media element remain safely available across AI re-edits, tab switches, and export.
 * Existing File/Blob references are never overwritten with empty values.
 */
export function registerProjectMedia(
  input: Omit<ProjectMediaEntry, 'createdAt'>
): ProjectMediaEntry {
  const existing =
    entriesById.get(input.mediaId) ||
    (isValidSrc(input.blobUrl) && idByBlobUrl.has(input.blobUrl)
      ? entriesById.get(idByBlobUrl.get(input.blobUrl)!)
      : undefined);

  const merged: ProjectMediaEntry = {
    mediaId: input.mediaId || existing?.mediaId || `media-${Date.now()}`,
    name: input.name || existing?.name || 'media',
    kind: input.kind || existing?.kind || 'video',
    file: input.file ?? existing?.file,
    blobUrl: isValidSrc(input.blobUrl) ? input.blobUrl : existing?.blobUrl || '',
    duration:
      Number.isFinite(input.duration) && input.duration > 0
        ? input.duration
        : existing?.duration || 0,
    width: input.width ?? existing?.width,
    height: input.height ?? existing?.height,
    element: input.element ?? existing?.element,
    createdAt: existing?.createdAt ?? Date.now(),
    isMasterVideo:
      input.kind === 'video'
        ? input.isMasterVideo !== false
        : existing?.isMasterVideo ?? false,
  };

  entriesById.set(merged.mediaId, merged);
  if (isValidSrc(merged.blobUrl)) {
    idByBlobUrl.set(merged.blobUrl, merged.mediaId);
  }
  if (merged.kind === 'video' && merged.isMasterVideo && isValidSrc(merged.blobUrl)) {
    latestMasterVideoId = merged.mediaId;
  }
  return merged;
}

export function attachMediaElementToStore(
  mediaIdOrUrl: string | null | undefined,
  el: HTMLVideoElement | HTMLImageElement
): void {
  if (!mediaIdOrUrl) return;
  const entry = getProjectMedia(mediaIdOrUrl);
  if (entry) {
    entry.element = el;
  }
}

export function getProjectMedia(
  mediaIdOrUrl: string | null | undefined
): ProjectMediaEntry | undefined {
  if (!mediaIdOrUrl) return undefined;
  const direct = entriesById.get(mediaIdOrUrl);
  if (direct) return direct;
  const mappedId = idByBlobUrl.get(mediaIdOrUrl);
  if (mappedId) return entriesById.get(mappedId);
  return undefined;
}

export function getLatestMasterVideo(): ProjectMediaEntry | undefined {
  if (latestMasterVideoId) {
    const entry = entriesById.get(latestMasterVideoId);
    if (entry && entry.kind === 'video' && isValidSrc(entry.blobUrl)) {
      return entry;
    }
  }
  // Fallback: newest registered video with a valid URL
  let newest: ProjectMediaEntry | undefined;
  entriesById.forEach((entry) => {
    if (entry.kind === 'video' && isValidSrc(entry.blobUrl)) {
      if (!newest || entry.createdAt >= newest.createdAt) {
        newest = entry;
      }
    }
  });
  if (newest) {
    latestMasterVideoId = newest.mediaId;
  }
  return newest;
}

export function isProtectedMediaUrl(url: string | null | undefined): boolean {
  if (!isValidSrc(url)) return false;
  return idByBlobUrl.has(url);
}

export function resolveClipMediaEntry(
  clip:
    | Pick<VideoClip, 'assetId' | 'mediaId' | 'sourceUrl' | 'src' | 'kind'>
    | null
    | undefined
): ProjectMediaEntry | undefined {
  if (!clip) return undefined;
  const byMediaId = getProjectMedia(clip.mediaId);
  if (byMediaId && isValidSrc(byMediaId.blobUrl)) return byMediaId;

  const byAssetId = getProjectMedia(clip.assetId);
  if (byAssetId && isValidSrc(byAssetId.blobUrl)) return byAssetId;

  const bySourceUrl = getProjectMedia(clip.sourceUrl);
  if (bySourceUrl && isValidSrc(bySourceUrl.blobUrl)) return bySourceUrl;

  const bySrc = getProjectMedia(clip.src);
  if (bySrc && isValidSrc(bySrc.blobUrl)) return bySrc;

  if (clip.kind === 'video') {
    return getLatestMasterVideo();
  }
  return undefined;
}

export function resolveClipSourceUrl(
  clip:
    | Pick<VideoClip, 'assetId' | 'mediaId' | 'sourceUrl' | 'src' | 'kind'>
    | null
    | undefined
): string {
  if (!clip) return '';
  const entry = resolveClipMediaEntry(clip);
  if (entry && isValidSrc(entry.blobUrl)) return entry.blobUrl;
  if (isValidSrc(clip.sourceUrl)) return clip.sourceUrl;
  if (isValidSrc(clip.src)) return clip.src;
  return '';
}

/**
 * Pause any registered HTMLVideoElement decoders safely WITHOUT detaching `src`
 * or clearing decoded URLs so the project always resumes cleanly with video intact.
 */
export function pauseRegisteredVideos(mute = false): void {
  entriesById.forEach((entry) => {
    if (entry.element instanceof HTMLMediaElement) {
      try {
        entry.element.pause();
        if (mute) {
          entry.element.muted = true;
        }
      } catch {
        // ignore pause errors
      }
    }
  });
}

/**
 * Clears all previous session entries from projectMediaStore when starting
 * a completely fresh project (e.g., Photo-to-Video Smart Templates) so no old
 * videos, images, or audio bleed into the new timeline.
 */
export function clearProjectMediaStore(): void {
  entriesById.forEach((entry) => {
    if (entry.element instanceof HTMLVideoElement) {
      try {
        entry.element.pause();
        entry.element.muted = true;
      } catch {
        // ignore pause errors
      }
    }
  });
  entriesById.clear();
  idByBlobUrl.clear();
  latestMasterVideoId = null;
}

/**
 * Ensures an HTMLVideoElement has a valid bound `src` and is loaded to at least
 * HAVE_CURRENT_DATA (readyState >= 2). Re-binds `sourceUrl`, calls `load()`,
 * and awaits `loadeddata` whenever needed before painting frame 0 during export.
 */
export function ensureVideoElementLoaded(
  vid: HTMLVideoElement,
  sourceUrl: string,
  timeoutMs = 7000
): Promise<boolean> {
  if (!isValidSrc(sourceUrl)) {
    return Promise.resolve(vid.readyState >= 2);
  }

  const currentAttr = vid.getAttribute('src') || '';
  const needsBind = !currentAttr || (currentAttr !== sourceUrl && vid.currentSrc !== sourceUrl);

  if (needsBind) {
    if (!sourceUrl.startsWith('data:')) {
      vid.crossOrigin = 'anonymous';
    }
    vid.src = sourceUrl;
  }

  if (!needsBind && vid.readyState >= 2) {
    return Promise.resolve(true);
  }

  return new Promise<boolean>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      vid.removeEventListener('loadeddata', finish);
      vid.removeEventListener('canplay', finish);
      vid.removeEventListener('error', finish);
      resolve(vid.readyState >= 2);
    };

    const timer = window.setTimeout(finish, timeoutMs);
    vid.addEventListener('loadeddata', finish, { once: true });
    vid.addEventListener('canplay', finish, { once: true });
    vid.addEventListener('error', finish, { once: true });

    try {
      vid.load();
    } catch {
      finish();
    }
  });
}

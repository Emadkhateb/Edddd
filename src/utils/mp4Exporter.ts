import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { ASPECT_RATIOS } from '../data/presets';
import { AudioTrackState, ProjectState, VideoClip } from '../types/editor';
import { computeCanvasDimensions, getProjectDuration, renderProjectFrame } from './canvasRenderer';
import { resolveCaptionSfxCue, triggerCaptionSfx } from './captionSfx';
import { getEditorialDuckedMusicVolume } from './editorialNews';
import { ensureVideoElementLoaded, resolveClipSourceUrl } from './projectMediaStore';
import { triggerLibrarySfx } from './sfxLibrary';

export interface Mp4MuxExportResult {
  blob: Blob;
  ext: 'mp4';
  mimeType: 'video/mp4';
}

const MAX_OFFLINE_AUDIO_SECONDS = 180;
const EXPORT_FPS = 30;
const EXPORT_SAMPLE_RATE = 48_000;
const EXPORT_CHANNELS = 2;

function applyCrossOrigin(el: HTMLMediaElement | HTMLImageElement, src: string) {
  if (!src.startsWith('data:')) {
    el.crossOrigin = 'anonymous';
  }
}

function getClipSourceTime(clip: VideoClip, timelineTime: number): number {
  const speed = Math.max(0.25, Math.min(4, clip.motion?.speed || 1));
  const local = Math.max(0, timelineTime - clip.start);
  return Math.max(0, (clip.sourceIn || 0) + local * speed);
}

function getActiveTrack1Clip(project: ProjectState, t: number) {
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

function isDirectContinuation(prevClip: VideoClip | null | undefined, nextClip: VideoClip | null | undefined): boolean {
  if (!prevClip || !nextClip) return false;
  if (prevClip.kind !== 'video' || nextClip.kind !== 'video') return false;
  if (prevClip.src !== nextClip.src) return false;
  if (Math.abs(nextClip.start - (prevClip.start + prevClip.duration)) >= 0.15) return false;
  const prevSpeed = Math.max(0.25, Math.min(4, prevClip.motion?.speed || 1));
  const expectedNextSourceIn = (prevClip.sourceIn || 0) + prevClip.duration * prevSpeed;
  return Math.abs((nextClip.sourceIn || 0) - expectedNextSourceIn) < 0.15;
}

function hasOverlappingSameSrc(project: ProjectState, targetClip: VideoClip): boolean {
  const tStart = targetClip.start;
  const tEnd = targetClip.start + targetClip.duration;
  return project.clips.some((other) => {
    if (other.id === targetClip.id || other.src !== targetClip.src || other.kind !== 'video') return false;
    if (isDirectContinuation(other, targetClip) || isDirectContinuation(targetClip, other)) return false;
    const oStart = other.start;
    const oEnd = other.start + other.duration;
    if (Math.max(tStart, oStart) < Math.min(tEnd, oEnd)) return true;
    return (
      (Math.abs(tStart - oEnd) < 0.08 && targetClip.transitionIn !== 'none') ||
      (Math.abs(oStart - tEnd) < 0.08 && other.transitionIn !== 'none')
    );
  });
}

function waitForSeeked(vid: HTMLVideoElement, targetTime: number, timeoutMs = 1200): Promise<void> {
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
    vid.onseeked = () => requestAnimationFrame(() => done());
    vid.addEventListener('error', done, { once: true });
    try {
      vid.currentTime = clamped;
    } catch {
      done();
    }
  });
}

async function pickSupportedVideoEncoderConfig(
  width: number,
  height: number,
  bitrate: number
): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return null;
  const codecs = ['avc1.4d002a', 'avc1.42E01E', 'avc1.42001f', 'avc1.640028'];
  for (const codec of codecs) {
    const cfg: VideoEncoderConfig = {
      codec,
      width,
      height,
      bitrate,
      framerate: EXPORT_FPS,
      avc: { format: 'avc' },
      latencyMode: 'quality',
    };
    try {
      const res = await VideoEncoder.isConfigSupported(cfg);
      if (res.supported) return res.config || cfg;
    } catch {
      // try next codec
    }
  }
  return null;
}

function projectHasActiveAudio(project: ProjectState): boolean {
  const anyClipAudio = project.clips.some(
    (c) => c.kind === 'video' && getEffectiveClipVolume(project, c) > 0.005
  );
  const track1VideoSrcs = new Set(
    project.clips.filter((c) => c.kind === 'video' && (c.track ?? 1) === 1).map((c) => c.src)
  );
  const audio1Separate =
    project.primaryAudioVisible !== false &&
    !project.audio.muted &&
    Boolean(project.audio.src) &&
    !track1VideoSrcs.has(project.audio.src!) &&
    project.audio.volume > 0.005;
  const audio2Active =
    Boolean(project.audio2 && !project.audio2.muted && project.audio2.src && project.audio2.volume > 0.005);
  const hasSfxEvents = (project.sfxEvents?.length ?? 0) > 0;
  const hasCaptionSfx =
    project.captions.length > 0 &&
    Boolean(
      (project.captionSfx?.enabled && project.captionSfx.type !== 'none') ||
        project.captions.some((c) => c.sfxId && c.sfxId !== 'none')
    );
  const hasMotionSfx = (project.motionGraphics || []).some((mg) => Boolean(mg.sfxId));
  return anyClipAudio || audio1Separate || audio2Active || hasSfxEvents || hasCaptionSfx || hasMotionSfx;
}

async function pickSupportedAudioEncoderConfig(): Promise<AudioEncoderConfig | null> {
  if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined') return null;
  const cfg: AudioEncoderConfig = {
    codec: 'mp4a.40.2',
    sampleRate: EXPORT_SAMPLE_RATE,
    numberOfChannels: EXPORT_CHANNELS,
    bitrate: 128_000,
  };
  try {
    const res = await AudioEncoder.isConfigSupported(cfg);
    return res.supported ? res.config || cfg : null;
  } catch {
    return null;
  }
}

/**
 * Fetches & decodes audio from a media URL.
 * Returns:
 *   - AudioBuffer on success
 *   - 'no-audio' if fetch succeeded but media contains no decodable audio track
 *   - 'cors-error' if fetch itself failed (caller should abort MP4 path and fall back)
 */
async function fetchAndDecodeAudio(
  ctx: BaseAudioContext,
  src: string
): Promise<AudioBuffer | 'no-audio' | 'cors-error'> {
  let buf: ArrayBuffer;
  try {
    const resp = await fetch(src);
    if (!resp.ok) return 'cors-error';
    buf = await resp.arrayBuffer();
  } catch {
    return 'cors-error';
  }
  if (!buf.byteLength) return 'no-audio';
  try {
    return await ctx.decodeAudioData(buf.slice(0));
  } catch {
    return 'no-audio';
  }
}

function scheduleTrackWithFades(
  offlineCtx: OfflineAudioContext,
  buffer: AudioBuffer,
  track: AudioTrackState,
  totalDur: number,
  duckingProject?: ProjectState
) {
  const start = Math.max(0, track.start);
  const dur = Math.min(totalDur - start, Math.max(0.1, track.duration || buffer.duration));
  if (dur <= 0 || start >= totalDur) return;

  const src = offlineCtx.createBufferSource();
  src.buffer = buffer;
  const gain = offlineCtx.createGain();
  const vol = Math.max(0, Math.min(2, track.volume));
  const fadeIn = Math.max(0, Math.min(track.fadeIn || 0, dur * 0.5));
  const fadeOut = Math.max(0, Math.min(track.fadeOut || 0, dur * 0.5));

  if (duckingProject?.editorialDucking && duckingProject.captions.length > 0) {
    const step = 0.25;
    const endT = start + dur;
    gain.gain.setValueAtTime(fadeIn > 0.01 ? 0.0001 : getEditorialDuckedMusicVolume(vol, duckingProject.captions, start), start);
    for (let t = start + step; t <= endT; t += step) {
      const elapsed = t - start;
      const remain = endT - t;
      const fIn = fadeIn > 0.01 ? Math.min(1, elapsed / fadeIn) : 1;
      const fOut = fadeOut > 0.01 ? Math.min(1, remain / fadeOut) : 1;
      const ducked = getEditorialDuckedMusicVolume(vol, duckingProject.captions, t);
      gain.gain.linearRampToValueAtTime(Math.max(0.0001, ducked * Math.min(fIn, fOut)), t);
    }
    if (fadeOut > 0.01) {
      gain.gain.linearRampToValueAtTime(0.0001, endT);
    }
  } else {
    if (fadeIn > 0.01) {
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(vol, start + fadeIn);
    } else {
      gain.gain.setValueAtTime(vol, start);
    }
    if (fadeOut > 0.01) {
      const fadeStart = Math.max(start + fadeIn, start + dur - fadeOut);
      gain.gain.setValueAtTime(vol, fadeStart);
      gain.gain.linearRampToValueAtTime(0.0001, start + dur);
    }
  }

  src.connect(gain);
  gain.connect(offlineCtx.destination);
  const offset = 0;
  const playDur = Math.min(dur, Math.max(0, buffer.duration - offset));
  if (playDur > 0.01) {
    src.start(start, offset, playDur);
  }
}

async function renderProjectAudioOffline(
  project: ProjectState,
  totalDur: number
): Promise<AudioBuffer | null> {
  const OfflineCtxCtor =
    window.OfflineAudioContext ||
    (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext })
      .webkitOfflineAudioContext;
  if (!OfflineCtxCtor) return null;

  const totalFrames = Math.max(1, Math.ceil(totalDur * EXPORT_SAMPLE_RATE));
  const offlineCtx = new OfflineCtxCtor(EXPORT_CHANNELS, totalFrames, EXPORT_SAMPLE_RATE);

  const uniqueSrcs = new Set<string>();
  for (const clip of project.clips) {
    if (clip.kind === 'video' && getEffectiveClipVolume(project, clip) > 0.005) {
      uniqueSrcs.add(clip.src);
    }
  }
  const track1VideoSrcs = new Set(
    project.clips.filter((c) => c.kind === 'video' && (c.track ?? 1) === 1).map((c) => c.src)
  );
  const audio1Separate =
    project.primaryAudioVisible !== false &&
    !project.audio.muted &&
    Boolean(project.audio.src) &&
    !track1VideoSrcs.has(project.audio.src!) &&
    project.audio.volume > 0.005;
  if (audio1Separate && project.audio.src) uniqueSrcs.add(project.audio.src);

  const audio2 = project.audio2 ?? null;
  const audio2Active = Boolean(audio2 && !audio2.muted && audio2.src && audio2.volume > 0.005);
  if (audio2Active && audio2?.src) uniqueSrcs.add(audio2.src);

  const decoded = new Map<string, AudioBuffer>();
  for (const src of uniqueSrcs) {
    const res = await fetchAndDecodeAudio(offlineCtx, src);
    if (res === 'cors-error') return null;
    if (res !== 'no-audio') decoded.set(src, res);
  }

  // Schedule video clips audio (with tiny 20ms anti-click micro-fades)
  for (const clip of project.clips) {
    if (clip.kind !== 'video') continue;
    const vol = getEffectiveClipVolume(project, clip);
    if (vol <= 0.005) continue;
    const buf = decoded.get(clip.src);
    if (!buf) continue;
    const start = Math.max(0, clip.start);
    if (start >= totalDur) continue;
    const speed = Math.max(0.25, Math.min(4, clip.motion?.speed || 1));
    const offset = Math.max(0, clip.sourceIn || 0);
    if (offset >= buf.duration - 0.01) continue;
    const maxPlayableOut = Math.min(totalDur - start, clip.duration);
    const srcSpan = Math.min(buf.duration - offset, maxPlayableOut * speed);
    if (srcSpan <= 0.01) continue;

    const node = offlineCtx.createBufferSource();
    node.buffer = buf;
    node.playbackRate.value = speed;
    const gain = offlineCtx.createGain();
    const outDur = srcSpan / speed;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(vol, start + Math.min(0.015, outDur * 0.25));
    if (outDur > 0.04) {
      gain.gain.setValueAtTime(vol, start + outDur - 0.015);
      gain.gain.linearRampToValueAtTime(0.0001, start + outDur);
    }
    node.connect(gain);
    gain.connect(offlineCtx.destination);
    node.start(start, offset, srcSpan);
  }

  if (audio1Separate && project.audio.src) {
    const buf = decoded.get(project.audio.src);
    if (buf) scheduleTrackWithFades(offlineCtx, buf, project.audio, totalDur);
  }
  if (audio2Active && audio2?.src) {
    const buf = decoded.get(audio2.src);
    if (buf) scheduleTrackWithFades(offlineCtx, buf, audio2, totalDur, project);
  }

  // Schedule Caption SFX, SFX Library events, and Motion Graphics SFX at exact timeline timestamps
  const dest = offlineCtx.destination;
  try {
    let lastCueKey: string | null = null;
    const step = 0.05;
    for (let t = 0; t < totalDur; t += step) {
      const resolved = resolveCaptionSfxCue(project.captions, t, project.captionSfx);
      if (resolved.cueKey !== lastCueKey) {
        lastCueKey = resolved.cueKey;
        if (resolved.cueKey && resolved.sfxType !== 'none') {
          triggerCaptionSfx(offlineCtx, dest, resolved.sfxType, resolved.volume, t);
        }
      }
    }
  } catch {
    // non-fatal if SFX synthesis fails
  }

  for (const ev of project.sfxEvents || []) {
    if (ev.start >= 0 && ev.start < totalDur) {
      try {
        triggerLibrarySfx(offlineCtx, dest, ev.sfxId, ev.volume, ev.start);
      } catch {
        // non-fatal
      }
    }
  }

  for (const mg of project.motionGraphics || []) {
    if (mg.sfxId && mg.start >= 0 && mg.start < totalDur) {
      try {
        triggerCaptionSfx(offlineCtx, dest, mg.sfxId, 0.95, mg.start);
      } catch {
        // non-fatal
      }
    }
  }

  try {
    return await offlineCtx.startRendering();
  } catch {
    return null;
  }
}

async function encodeAudioBufferToMuxer(
  audioBuffer: AudioBuffer,
  audioConfig: AudioEncoderConfig,
  muxer: Muxer<ArrayBufferTarget>
): Promise<boolean> {
  let encoderError: unknown = null;
  const encoder = new AudioEncoder({
    output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
    error: (err) => {
      encoderError = err;
    },
  });

  try {
    encoder.configure(audioConfig);
    const totalSamples = audioBuffer.length;
    const chunkSize = 1024;
    const channels = audioBuffer.numberOfChannels;

    for (let offset = 0; offset < totalSamples; offset += chunkSize) {
      if (encoderError) return false;
      const frames = Math.min(chunkSize, totalSamples - offset);
      const planar = new Float32Array(frames * channels);
      for (let ch = 0; ch < channels; ch++) {
        const chData = audioBuffer.getChannelData(ch);
        planar.set(chData.subarray(offset, offset + frames), ch * frames);
      }
      const data = new AudioData({
        format: 'f32-planar',
        sampleRate: audioBuffer.sampleRate,
        numberOfFrames: frames,
        numberOfChannels: channels,
        timestamp: Math.round((offset / audioBuffer.sampleRate) * 1_000_000),
        data: planar,
      });
      encoder.encode(data);
      data.close();
      if (encoder.encodeQueueSize > 32) {
        await new Promise<void>((r) => window.setTimeout(r, 4));
      }
    }
    await encoder.flush();
    return !encoderError;
  } catch {
    return false;
  } finally {
    try {
      if (encoder.state !== 'closed') encoder.close();
    } catch {
      // ignore
    }
  }
}

/**
 * Attempts a fast-start MP4 export using WebCodecs (VideoEncoder + AudioEncoder) + mp4-muxer.
 * Guarantees:
 *  - Exact duration in mvhd/tkhd/mdhd matching the timeline
 *  - Forced H.264 keyframe every 1 second (1,000,000 µs interval)
 *  - fastStart: 'in-memory' (moov atom placed at the front of the file for instant mobile seeking)
 *
 * Returns null if the browser lacks WebCodecs/AAC support, the video is too long for in-memory
 * OfflineAudioContext rendering, or any error occurs — allowing seamless fallback to MediaRecorder
 * + full EBML WebM SeekHead/Duration/Cues remuxing.
 */
export async function tryExportTimelineMP4(
  project: ProjectState,
  mediaMap: Map<string, HTMLImageElement | HTMLVideoElement>,
  onProgress: (pct: number) => void
): Promise<Mp4MuxExportResult | null> {
  const totalDur = Math.max(0.5, getProjectDuration(project));
  if (totalDur > MAX_OFFLINE_AUDIO_SECONDS) return null;

  const ratio = ASPECT_RATIOS.find((r) => r.id === project.aspectRatio) || ASPECT_RATIOS[1];
  const baseDims = computeCanvasDimensions(
    project,
    mediaMap,
    { width: ratio.width, height: ratio.height },
    1280
  );
  const width = Math.max(2, baseDims.width & ~1);
  const height = Math.max(2, baseDims.height & ~1);
  const videoBitrate = Math.min(8_000_000, Math.max(2_800_000, Math.round(width * height * 4.5)));

  const videoConfig = await pickSupportedVideoEncoderConfig(width, height, videoBitrate);
  if (!videoConfig) return null;

  const needsAudio = projectHasActiveAudio(project);
  let audioConfig: AudioEncoderConfig | null = null;
  if (needsAudio) {
    audioConfig = await pickSupportedAudioEncoderConfig();
    if (!audioConfig) return null;
  }

  onProgress(3);

  // Pre-render full audio mix offline so A/V sync is sample-accurate
  let mixedAudio: AudioBuffer | null = null;
  if (needsAudio && audioConfig) {
    mixedAudio = await renderProjectAudioOffline(project, totalDur);
    if (!mixedAudio) return null;
  }

  onProgress(8);

  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText =
    'position:fixed;left:0;bottom:0;width:4px;height:4px;opacity:0.01;pointer-events:none;overflow:hidden;z-index:-1;';
  document.body.appendChild(host);

  const offCanvas = document.createElement('canvas');
  offCanvas.width = width;
  offCanvas.height = height;
  offCanvas.style.cssText = 'width:4px;height:4px;';
  host.appendChild(offCanvas);
  const ctx = offCanvas.getContext('2d');
  if (!ctx) {
    host.remove();
    return null;
  }

  const exportMap = new Map<string, HTMLImageElement | HTMLVideoElement>();
  const videoPoolBySrc = new Map<string, HTMLVideoElement>();
  const uniqueVideos: HTMLVideoElement[] = [];

  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: {
      codec: 'avc',
      width,
      height,
      frameRate: EXPORT_FPS,
    },
    audio:
      mixedAudio && audioConfig
        ? {
            codec: 'aac',
            numberOfChannels: mixedAudio.numberOfChannels,
            sampleRate: mixedAudio.sampleRate,
          }
        : undefined,
    fastStart: 'in-memory',
    firstTimestampBehavior: 'offset',
  });

  let videoEncoderError: unknown = null;
  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (err) => {
      videoEncoderError = err;
    },
  });

  try {
    // 1) Prepare DOM-mounted muted <video> elements (audio is already mixed offline)
    const normalizedClips: VideoClip[] = project.clips.map((c) => {
      const resolvedSrc = resolveClipSourceUrl(c);
      if (!resolvedSrc) return c;
      return { ...c, src: resolvedSrc, sourceUrl: c.sourceUrl || resolvedSrc };
    });
    const exportProject: ProjectState = { ...project, clips: normalizedClips };

    for (const clip of exportProject.clips) {
      const resolvedSrc = resolveClipSourceUrl(clip);
      if (clip.kind === 'image') {
        const fb = mediaMap.get(clip.id) || mediaMap.get(clip.src) || mediaMap.get(resolvedSrc);
        if (fb) {
          exportMap.set(clip.id, fb);
          if (resolvedSrc) exportMap.set(resolvedSrc, fb);
        } else if (resolvedSrc) {
          const img = new Image();
          applyCrossOrigin(img, resolvedSrc);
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
      applyCrossOrigin(vid, resolvedSrc);
      vid.playsInline = true;
      vid.setAttribute('playsinline', '');
      vid.setAttribute('webkit-playsinline', '');
      vid.preload = 'auto';
      vid.muted = true;
      vid.volume = 0;
      vid.style.cssText = 'width:4px;height:4px;display:block;';
      vid.src = resolvedSrc;
      host.appendChild(vid);
      const loaded = await ensureVideoElementLoaded(vid, resolvedSrc, 7000);
      if (!loaded) {
        await ensureVideoElementLoaded(vid, resolvedSrc, 5000);
      }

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
        applyCrossOrigin(img, card.imageUrl);
        await new Promise<void>((resolve) => {
          img.onload = () => resolve();
          img.onerror = () => resolve();
          img.src = card.imageUrl;
        });
        exportMap.set(card.imageUrl, img);
        if (card.mediaId) exportMap.set(card.mediaId, img);
      }
    }

    // 2) Configure H.264 encoder
    videoEncoder.configure(videoConfig);

    // 3) Export Guard: ensure initial video clip is bound & loadeddata-ready before seeking frame 0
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
        initVid.playbackRate = Math.max(0.25, Math.min(4, initial.clip.motion?.speed || 1));
        await waitForSeeked(initVid, initial.clip.sourceIn || 0, 1500);
      }
    }

    // 4) Real-time playback sampling at exact 30fps timestamps with forced keyframe every 1s
    const totalFrames = Math.max(1, Math.round(totalDur * EXPORT_FPS));
    const frameDurUs = Math.round(1_000_000 / EXPORT_FPS);
    const keyFrameIntervalFrames = EXPORT_FPS; // 1 keyframe every 1.000 second (1,000,000 µs)

    let activeClipId: string | null = initial.clip?.id ?? null;
    let seekBusy = false;

    const syncVideos = (t: number) => {
      const { clip: curClip, idx, sorted } = getActiveTrack1Clip(exportProject, t);
      const keepIds = new Set<string>();
      if (curClip) keepIds.add(curClip.id);

      let prevTransitionClip: VideoClip | null = null;
      if (curClip && idx > 0 && curClip.transitionIn !== 'none') {
        const elapsedIn = t - curClip.start;
        const trDur = Math.max(0.15, Math.min(curClip.transitionDuration, curClip.duration * 0.45));
        if (elapsedIn >= 0 && elapsedIn < trDur) {
          prevTransitionClip = sorted[idx - 1];
          keepIds.add(prevTransitionClip.id);
        }
      }

      if (exportProject.secondaryVideoEnabled !== false && exportProject.secondaryVideoVisible !== false) {
        for (const ov of exportProject.clips) {
          if (ov.track === 2 && t >= ov.start && t < ov.start + ov.duration) {
            keepIds.add(ov.id);
          }
        }
      }

      const activeEls = new Set<HTMLVideoElement>();
      for (const id of keepIds) {
        const el = exportMap.get(id);
        if (el instanceof HTMLVideoElement) activeEls.add(el);
      }
      for (const v of uniqueVideos) {
        if (!activeEls.has(v) && !v.paused) v.pause();
      }

      for (const clip of exportProject.clips) {
        if (!keepIds.has(clip.id) || clip.kind !== 'video') continue;
        const el = exportMap.get(clip.id);
        if (!(el instanceof HTMLVideoElement)) continue;
        if (prevTransitionClip && clip.id === prevTransitionClip.id && curClip && exportMap.get(curClip.id) === el) {
          continue;
        }
        const speed = Math.max(0.25, Math.min(4, clip.motion?.speed || 1));
        const targetTime = getClipSourceTime(clip, t);
        if (Math.abs(el.playbackRate - speed) > 0.02) el.playbackRate = speed;

        const switched = curClip && clip.id === curClip.id && activeClipId !== curClip.id;
        if (switched) {
          const prevClipObj = exportProject.clips.find((c) => c.id === activeClipId) ?? null;
          const continuous =
            isDirectContinuation(prevClipObj, curClip) &&
            exportMap.get(prevClipObj?.id || '') === el;
          activeClipId = curClip.id;

          if (continuous) {
            if (el.paused) el.play().catch(() => undefined);
          } else if (!seekBusy && Math.abs(el.currentTime - targetTime) > 0.15) {
            seekBusy = true;
            waitForSeeked(el, targetTime, 800).finally(() => {
              seekBusy = false;
              el.play().catch(() => undefined);
            });
          } else if (el.paused) {
            el.play().catch(() => undefined);
          }
        } else if (el.paused && !seekBusy) {
          if (Math.abs(el.currentTime - targetTime) > 0.35 && !el.seeking) {
            try {
              el.currentTime = targetTime;
            } catch {
              // ignore
            }
          }
          el.play().catch(() => undefined);
        } else if (Math.abs(el.currentTime - targetTime) > 1.5 && !el.seeking && !seekBusy) {
          try {
            el.currentTime = targetTime;
          } catch {
            // ignore
          }
        }
      }
    };

    const encodedOk = await new Promise<boolean>((resolve) => {
      let frameIdx = 0;
      let stopped = false;
      let rafId = 0;
      const startWallMs = performance.now();

      const stopAll = (ok: boolean) => {
        if (stopped) return;
        stopped = true;
        cancelAnimationFrame(rafId);
        uniqueVideos.forEach((v) => v.pause());
        resolve(ok);
      };

      const stepFrame = () => {
        if (stopped) return;
        if (videoEncoderError) {
          stopAll(false);
          return;
        }
        const elapsedSec = (performance.now() - startWallMs) / 1000;
        const targetFrameIdx = Math.min(totalFrames, Math.floor(elapsedSec * EXPORT_FPS) + 1);

        if (frameIdx >= totalFrames) {
          stopAll(true);
          return;
        }

        const t = Math.min(frameIdx / EXPORT_FPS, Math.max(0, totalDur - 0.004));
        syncVideos(t);

        if (frameIdx < targetFrameIdx) {
          renderProjectFrame(ctx, exportProject, t, {
            mediaMap: exportMap,
            showSafeZone: false,
            compareSplit: null,
            forceFullQuality: false,
            isPlaying: true,
          });

          // Encode up to targetFrameIdx (capped so queue never explodes during slow frames)
          let caughtUp = 0;
          while (frameIdx < targetFrameIdx && frameIdx < totalFrames && caughtUp < 3) {
            if (videoEncoder.encodeQueueSize > 12) break;
            let frame: VideoFrame | null = null;
            try {
              frame = new VideoFrame(offCanvas, {
                timestamp: frameIdx * frameDurUs,
                duration: frameDurUs,
              });
              const isKeyFrame = frameIdx % keyFrameIntervalFrames === 0;
              videoEncoder.encode(frame, { keyFrame: isKeyFrame });
            } catch {
              frame?.close();
              stopAll(false);
              return;
            }
            frame.close();
            frameIdx++;
            caughtUp++;
          }

          onProgress(Math.min(88, 10 + Math.round((frameIdx / totalFrames) * 78)));
        }

        if (frameIdx >= totalFrames) {
          stopAll(true);
          return;
        }
        rafId = requestAnimationFrame(stepFrame);
      };

      syncVideos(0);
      if (initVid) initVid.play().catch(() => undefined);
      rafId = requestAnimationFrame(stepFrame);
    });

    if (!encodedOk || videoEncoderError) return null;

    onProgress(90);
    await videoEncoder.flush();

    // 5) Encode pre-rendered sample-accurate AAC audio track
    if (mixedAudio && audioConfig) {
      const audioOk = await encodeAudioBufferToMuxer(mixedAudio, audioConfig, muxer);
      if (!audioOk) return null;
    }

    onProgress(96);
    muxer.finalize();

    if (!target.buffer || target.buffer.byteLength < 1024) return null;
    return {
      blob: new Blob([target.buffer], { type: 'video/mp4' }),
      ext: 'mp4',
      mimeType: 'video/mp4',
    };
  } catch {
    return null;
  } finally {
    try {
      if (videoEncoder.state !== 'closed') videoEncoder.close();
    } catch {
      // ignore
    }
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
    exportMap.clear();
    host.remove();
  }
}

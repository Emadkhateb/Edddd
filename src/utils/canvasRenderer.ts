import {
  CaptionItem,
  ProjectState,
  SafeZoneMode,
  SpeedRampId,
  TextAnimationId,
  VideoClip,
} from '../types/editor';
import { CAPTION_STYLES, getColorFilterPreset, mapLutToColorFilter } from '../data/presets';
import { ArabicTextTemplate, getTextTemplateById } from '../data/textTemplates';
import { drawMotionGraphics } from './motionGraphicsRenderer';
import { classifyEditorialPhraseWords, normalizeEditorialNumbersInText } from './editorialNews';
import {
  getLatestMasterVideo,
  resolveClipMediaEntry,
  resolveClipSourceUrl,
} from './projectMediaStore';

export interface RenderOptions {
  showSafeZone?: boolean;
  compareSplit?: number | null; // 0..1 vertical divider position, null = off
  compareLabels?: { original: string; graded: string };
  safeZoneLabel?: string;
  emptyStateText?: string;
  mediaMap: Map<string, HTMLImageElement | HTMLVideoElement>;
  forceFullQuality?: boolean;
  isPlaying?: boolean;
}

// Reusable offscreen canvas pool to eliminate per-frame GC stalls during video playback
const offscreenPool: HTMLCanvasElement[] = [];
function getOffscreen(slot: number, w: number, h: number): HTMLCanvasElement {
  let c = offscreenPool[slot];
  if (!c) {
    c = document.createElement('canvas');
    offscreenPool[slot] = c;
  }
  if (c.width !== w) c.width = w;
  if (c.height !== h) c.height = h;
  return c;
}

/**
 * Multi-stage ultra-smooth Gaussian blur background shared identically by BOTH
 * the live Preview Canvas and the final Export Canvas (e.g., 9:16 video inside 16:9).
 * 1) High-quality bilinear downscale to a balanced helper canvas (no pixel blocks).
 * 2) Full GPU Gaussian blur (`blur(45px) brightness(0.42) saturate(1.15)`) drawn
 *    with 1.15x overscan (-7.5% on each side) to hide dark blur borders completely.
 * 3) Frosted glass tint (`rgba(9, 10, 15, 0.25)`) + soft radial edge vignette.
 */
export function drawSmoothBlurredBackground(
  ctx: CanvasRenderingContext2D,
  media: CanvasImageSource,
  mw: number,
  mh: number,
  w: number,
  h: number,
  fastPlayback = false
): void {
  const safeMw = Math.max(1, mw);
  const safeMh = Math.max(1, mh);
  const safeW = Math.max(1, w);
  const safeH = Math.max(1, h);

  ctx.save();
  ctx.fillStyle = '#090A0F';
  ctx.fillRect(0, 0, safeW, safeH);

  // Overscan by 1.15x (-7.5% beyond every side, exceeding -5% minimum) so blur edges never darken borders
  const overscan = 1.15;
  const destX = (-safeW * (overscan - 1)) / 2;
  const destY = (-safeH * (overscan - 1)) / 2;
  const destW = safeW * overscan;
  const destH = safeH * overscan;

  const supportsFilter = typeof ctx.filter === 'string';

  if (fastPlayback) {
    // Lightweight live-preview path: blur inside a small 320x180 offscreen canvas ONCE per frame
    // instead of running an expensive full-resolution blur(45px) pass on the mobile GPU/CPU!
    const bgW = Math.min(320, Math.max(160, Math.round(safeW * 0.35)));
    const bgH = Math.min(180, Math.max(90, Math.round((bgW * safeH) / safeW)));
    const smallCanvas = getOffscreen(7, bgW, bgH);
    const sCtx = smallCanvas.getContext('2d');

    if (sCtx) {
      sCtx.clearRect(0, 0, bgW, bgH);
      sCtx.imageSmoothingEnabled = true;
      sCtx.imageSmoothingQuality = 'low';
      sCtx.save();
      if (supportsFilter) {
        // Equivalent silky blur scaled proportionally to the 320x180 buffer (saves ~85% fillrate)
        sCtx.filter = 'blur(10px) brightness(0.42) saturate(1.15)';
      }
      const coverRatio = Math.max(bgW / safeMw, bgH / safeMh) * 1.12;
      const sw = safeMw * coverRatio;
      const sh = safeMh * coverRatio;
      sCtx.drawImage(media, (bgW - sw) / 2, (bgH - sh) / 2, sw, sh);
      sCtx.restore();

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'low';
      ctx.drawImage(smallCanvas, destX, destY, destW, destH);
    } else {
      ctx.drawImage(media, destX, destY, destW, destH);
    }

    ctx.fillStyle = supportsFilter ? 'rgba(9, 10, 15, 0.25)' : 'rgba(9, 10, 15, 0.58)';
    ctx.fillRect(0, 0, safeW, safeH);
    ctx.restore();
    return;
  }

  // High-quality paused preview & final Export path:
  // Stage 1: Downscale media onto a moderately sized helper canvas with high-quality bilinear smoothing
  const helperW = Math.max(160, Math.min(360, Math.round(safeW * 0.28)));
  const helperH = Math.max(120, Math.min(280, Math.round(safeH * 0.28)));
  const helper = getOffscreen(7, helperW, helperH);
  const hCtx = helper.getContext('2d');

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (hCtx) {
    hCtx.clearRect(0, 0, helperW, helperH);
    hCtx.imageSmoothingEnabled = true;
    hCtx.imageSmoothingQuality = 'high';
    const coverRatio = Math.max(helperW / safeMw, helperH / safeMh);
    const sw = safeMw * coverRatio;
    const sh = safeMh * coverRatio;
    hCtx.drawImage(media, (helperW - sw) / 2, (helperH - sh) / 2, sw, sh);

    // Stage 2: Draw smoothly blurred & overscanned onto target canvas
    ctx.save();
    if (supportsFilter) {
      ctx.filter = 'blur(45px) brightness(0.42) saturate(1.15)';
      ctx.drawImage(helper, destX, destY, destW, destH);
    } else {
      // Fallback progressive bilinear downsample for legacy WebViews without ctx.filter
      const softW = Math.max(64, Math.round(helperW * 0.35));
      const softH = Math.max(48, Math.round(helperH * 0.35));
      const soft = getOffscreen(8, softW, softH);
      const sCtx = soft.getContext('2d');
      if (sCtx) {
        sCtx.clearRect(0, 0, softW, softH);
        sCtx.imageSmoothingEnabled = true;
        sCtx.imageSmoothingQuality = 'high';
        sCtx.drawImage(helper, 0, 0, softW, softH);
        ctx.drawImage(soft, destX, destY, destW, destH);
      } else {
        ctx.drawImage(helper, destX, destY, destW, destH);
      }
      ctx.fillStyle = 'rgba(9, 10, 15, 0.56)';
      ctx.fillRect(0, 0, safeW, safeH);
    }
    ctx.restore();
  } else {
    ctx.save();
    if (supportsFilter) {
      ctx.filter = 'blur(45px) brightness(0.42) saturate(1.15)';
    }
    const bgRatio = Math.max(safeW / safeMw, safeH / safeMh) * overscan;
    const bgW = safeMw * bgRatio;
    const bgH = safeMh * bgRatio;
    ctx.drawImage(media, (safeW - bgW) / 2, (safeH - bgH) / 2, bgW, bgH);
    ctx.restore();
  }

  // Stage 3: Frosted Glass Vignette overlay for cinematic depth framing the sharp center video
  ctx.fillStyle = 'rgba(9, 10, 15, 0.25)';
  ctx.fillRect(0, 0, safeW, safeH);

  const cx = safeW / 2;
  const cy = safeH / 2;
  const innerR = Math.min(safeW, safeH) * 0.28;
  const outerR = Math.hypot(cx, cy);
  const vignette = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
  vignette.addColorStop(0, 'rgba(9, 10, 15, 0)');
  vignette.addColorStop(0.65, 'rgba(9, 10, 15, 0.14)');
  vignette.addColorStop(1, 'rgba(9, 10, 15, 0.48)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, safeW, safeH);

  ctx.restore();
}

function resolveEffectiveFilterId(clip: VideoClip) {
  if (clip.colorFilter && clip.colorFilter !== 'natural') {
    return clip.colorFilter;
  }
  return mapLutToColorFilter(clip.grade?.lutId);
}

function buildFastCssFilter(clip: VideoClip): string {
  const g = clip.grade;
  const effFilterId = resolveEffectiveFilterId(clip);
  const preset = effFilterId !== 'natural' ? getColorFilterPreset(effFilterId) : null;
  const parts: string[] = [];

  if (preset && preset.cssFilter !== 'none') {
    // Use the preset's unmistakable cinematic CSS filter directly (e.g. contrast(1.14) saturate(1.22) brightness(1.04))
    parts.push(preset.cssFilter);
    // Layer small relative slider tweaks only when user adjusted away from preset values
    const baseExp = preset.values.exposure ?? 0;
    const baseCon = preset.values.contrast ?? 0;
    const baseSat = preset.values.saturation ?? 0;
    const dExp = (g.exposure || 0) - baseExp;
    const dCon = (g.contrast || 0) - baseCon;
    const dSat = (g.saturation || 0) - baseSat;
    if (Math.abs(dExp) > 1) {
      parts.push(`brightness(${Math.max(0.35, Math.min(2.2, Math.pow(2, dExp / 72))).toFixed(3)})`);
    }
    if (Math.abs(dCon) > 1) {
      parts.push(`contrast(${Math.max(0.35, Math.min(2.2, (dCon + 100) / 100)).toFixed(3)})`);
    }
    if (effFilterId !== 'bw' && Math.abs(dSat) > 1) {
      parts.push(`saturate(${Math.max(0, Math.min(2.5, (dSat + 100) / 100)).toFixed(3)})`);
    }
    if (g.tint !== 0) {
      parts.push(`hue-rotate(${(g.tint * 0.25).toFixed(1)}deg)`);
    }
    return parts.join(' ');
  }

  const exposureBrightness = Math.pow(2, g.exposure / 72);
  const toneBalance = g.shadows * 0.0022 + g.highlights * 0.0018;
  const combinedBrightness = Math.max(0.15, Math.min(2.8, exposureBrightness + toneBalance));
  if (Math.abs(combinedBrightness - 1) > 0.005) {
    parts.push(`brightness(${combinedBrightness.toFixed(3)})`);
  }
  const contrastRaw = (g.contrast + 100) / 100;
  const contrastFactor = Math.max(0.2, Math.pow(Math.max(0.1, contrastRaw), 1.15) - g.fade * 0.0018);
  if (Math.abs(contrastFactor - 1) > 0.005) {
    parts.push(`contrast(${contrastFactor.toFixed(3)})`);
  }
  if (g.saturation !== 0) {
    parts.push(`saturate(${Math.max(0, (g.saturation + 100) / 100).toFixed(3)})`);
  }
  if (g.temperature > 0) {
    parts.push(`sepia(${Math.min(0.65, g.temperature / 120).toFixed(3)})`);
  } else if (g.temperature < 0) {
    parts.push(`hue-rotate(${Math.max(-28, g.temperature * 0.26).toFixed(1)}deg)`);
  }
  if (g.tint !== 0) {
    parts.push(`hue-rotate(${(g.tint * 0.25).toFixed(1)}deg)`);
  }
  return parts.length > 0 ? parts.join(' ') : 'none';
}

function applyGpuColorOverlays(
  ctx: CanvasRenderingContext2D,
  clip: VideoClip,
  w: number,
  h: number,
  seed: number,
  fastPlayback = false
) {
  const g = clip.grade;
  const effFilterId = resolveEffectiveFilterId(clip);
  const preset = effFilterId !== 'natural' ? getColorFilterPreset(effFilterId) : null;

  // 1. Guaranteed Preset Color Wash + Split-Tone Gradient (ensures unmistakable color grading on ALL phones)
  if (preset && preset.overlayAlpha > 0 && preset.overlayColor !== 'transparent') {
    ctx.save();
    ctx.globalCompositeOperation = preset.overlayMode;
    ctx.fillStyle = preset.overlayColor;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
  if (preset && (preset.splitTopColor || preset.splitBottomColor)) {
    ctx.save();
    ctx.globalCompositeOperation = effFilterId === 'dramatic' ? 'multiply' : 'soft-light';
    const splitGrad = ctx.createLinearGradient(0, 0, 0, h);
    splitGrad.addColorStop(0, preset.splitTopColor || 'rgba(0,0,0,0)');
    splitGrad.addColorStop(0.5, 'rgba(0,0,0,0)');
    splitGrad.addColorStop(1, preset.splitBottomColor || 'rgba(0,0,0,0)');
    ctx.fillStyle = splitGrad;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // Fallback contrast punch for phones/WebViews that ignore ctx.filter
  const supportsFilter = typeof ctx.filter === 'string';
  if (!supportsFilter && preset && effFilterId !== 'natural' && effFilterId !== 'vintage') {
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    ctx.fillStyle =
      effFilterId === 'dramatic'
        ? 'rgba(0, 0, 0, 0.16)'
        : effFilterId === 'vibrant'
          ? 'rgba(255, 255, 255, 0.10)'
          : 'rgba(255, 224, 178, 0.08)';
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // 2. Temperature warmth / coolness via GPU soft-light blending (zero getImageData)
  if (g.temperature !== 0 && !preset) {
    const tAmt = Math.min(0.38, Math.abs(g.temperature) / 145);
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle =
      g.temperature > 0
        ? `rgba(255, 178, 92, ${tAmt.toFixed(3)})`
        : `rgba(88, 168, 255, ${tAmt.toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // Green / Magenta tint balance via GPU soft-light blending
  if (g.tint !== 0) {
    const tintAmt = Math.min(0.28, Math.abs(g.tint) / 220);
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle =
      g.tint > 0
        ? `rgba(235, 118, 212, ${tintAmt.toFixed(3)})`
        : `rgba(98, 224, 152, ${tintAmt.toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // Shadow lift / highlight rolloff approximation via GPU overlay
  if (g.shadows > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = `rgba(38, 42, 54, ${Math.min(0.36, g.shadows / 240).toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  } else if (g.shadows < 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = `rgba(22, 24, 30, ${Math.min(0.32, Math.abs(g.shadows) / 240).toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // Matte fade (lifted blacks)
  if (g.fade > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = `rgba(28, 32, 39, ${Math.min(0.45, (g.fade / 100) * 0.45).toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // Subtle deterministic film grain speckles (skip during live playback to preserve locked 60fps on mobile)
  if (g.grain > 0 && !fastPlayback) {
    const alpha = Math.min(0.16, (g.grain / 100) * 0.16);
    const count = Math.min(180, Math.round((g.grain / 100) * 180));
    let rng = (Math.floor(seed * 997) ^ 0x5f3759df) >>> 0;
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    for (let i = 0; i < count; i++) {
      rng = (rng * 1664525 + 1013904223) >>> 0;
      const gx = (rng % 1000) * 0.001 * w;
      rng = (rng * 1664525 + 1013904223) >>> 0;
      const gy = (rng % 1000) * 0.001 * h;
      const bright = (rng & 1) === 0 ? 255 : 0;
      ctx.fillStyle = `rgba(${bright},${bright},${bright},${alpha.toFixed(3)})`;
      ctx.fillRect(gx, gy, 2, 2);
    }
    ctx.restore();
  }
}

export function getClipProgress(clip: VideoClip, timelineTime: number): number {
  const raw = (timelineTime - clip.start) / Math.max(0.05, clip.duration);
  return Math.max(0, Math.min(1, raw));
}

export function applySpeedRamp(t: number, ramp: SpeedRampId): number {
  switch (ramp) {
    case 'slow-mo':
      return t * 0.65;
    case 'hyper':
      return Math.min(1, t * 1.35);
    case 'flash-in':
      return Math.pow(t, 0.55);
    case 'hero-slow':
      return t < 0.5 ? 0.5 * Math.pow(t * 2, 1.8) : 1 - 0.5 * Math.pow((1 - t) * 2, 1.8);
    case 'ease-out':
      return 1 - Math.pow(1 - t, 2.2);
    case 'montage':
      return Math.max(0, Math.min(1, t + Math.sin(t * Math.PI * 3) * 0.08));
    case 'normal':
    default:
      return t;
  }
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0');
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function hasChromaKey(clip: VideoClip): boolean {
  return Boolean(clip.chromaKey.enabled);
}

function drawTransformedMedia(
  ctx: CanvasRenderingContext2D,
  media: HTMLImageElement | HTMLVideoElement,
  clip: VideoClip,
  w: number,
  h: number,
  localProgress: number,
  fastPlayback = false,
  extraZoom = 1.0
) {
  const mw = media instanceof HTMLVideoElement ? media.videoWidth || w : media.naturalWidth || w;
  const mh = media instanceof HTMLVideoElement ? media.videoHeight || h : media.naturalHeight || h;
  if (mw <= 0 || mh <= 0) return;

  const t = Math.max(0, Math.min(1, localProgress));
  const eased = applySpeedRamp(t, clip.motion.speedRamp);
  const smoothInOut = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  const effect = clip.motion.motionEffect;
  const intensity = Math.max(0.4, Math.min(1.6, clip.motion.motionIntensity ?? 1.0));

  let scale = clip.motion.scaleStart + (clip.motion.scaleEnd - clip.motion.scaleStart) * eased;
  let panX = (clip.motion.panXStart + (clip.motion.panXEnd - clip.motion.panXStart) * eased) * 0.01 * w;
  let panY = (clip.motion.panYStart + (clip.motion.panYEnd - clip.motion.panYStart) * eased) * 0.01 * h;
  let rotDeg = clip.motion.rotation || 0;

  if (effect === 'none') {
    scale = 1.0;
    panX = 0;
    panY = 0;
  } else if (effect === 'zoom-in') {
    // Smooth Ken Burns gradual zoom-in from 1.0 to 1.25 (scaled by intensity)
    scale = 1.0 + 0.25 * intensity * smoothInOut;
    panX = 0;
    panY = -0.015 * intensity * h * smoothInOut;
  } else if (effect === 'zoom-out') {
    // Smooth Ken Burns gradual zoom-out from 1.25 to 1.0 (scaled by intensity)
    scale = 1.0 + 0.25 * intensity * (1 - smoothInOut);
    panX = 0;
    panY = -0.015 * intensity * h * (1 - smoothInOut);
  } else if (effect === 'punch-zoom') {
    // Rapid snappy punch-in near the start of the clip, holding subtly with gentle drift
    const punchPhase = Math.min(1, t / 0.16);
    const punchEase = 1 - Math.pow(1 - punchPhase, 3.2);
    const punchBoost = 0.28 * intensity;
    const holdDrift = t > 0.16 ? (t - 0.16) * 0.04 * intensity : 0;
    scale = 1.0 + punchBoost * punchEase + holdDrift;
    panX = 0;
    panY = -0.01 * intensity * h * punchEase;
  } else if (effect === 'pan-right') {
    // Slow horizontal camera move rightward with guaranteed overscan to prevent black edges
    const overscan = 1.0 + 0.18 * intensity;
    const maxShift = ((overscan - 1) / 2) * w * 0.92;
    scale = overscan;
    panX = -maxShift + maxShift * 2 * smoothInOut;
    panY = 0;
  } else if (effect === 'pan-left') {
    // Slow horizontal camera move leftward with guaranteed overscan to prevent black edges
    const overscan = 1.0 + 0.18 * intensity;
    const maxShift = ((overscan - 1) / 2) * w * 0.92;
    scale = overscan;
    panX = maxShift - maxShift * 2 * smoothInOut;
    panY = 0;
  } else if (effect === 'handheld') {
    // Organic dual-frequency handheld breathing / micro-shake with safe overscan
    const dur = Math.max(0.5, clip.duration || 3);
    const sec = t * dur;
    const overscan = 1.0 + 0.12 * intensity;
    scale = overscan + Math.sin(sec * 1.4) * 0.018 * intensity;
    panX = (Math.sin(sec * 2.7) * 0.012 + Math.sin(sec * 5.3) * 0.005) * w * intensity;
    panY = (Math.cos(sec * 2.2) * 0.01 + Math.sin(sec * 4.1) * 0.004) * h * intensity;
    rotDeg += Math.sin(sec * 1.9) * 0.85 * intensity;
  }

  // Apply rhythmic Word-Pop auto-zoom (1.0 -> 1.12) cleanly to video/image shots only
  if (extraZoom > 1.0001) {
    scale *= extraZoom;
  }

  const srcRatio = mw / Math.max(1, mh);
  const canvasRatio = w / Math.max(1, h);
  const aspectMismatch = Math.abs(srcRatio - canvasRatio) / Math.max(srcRatio, canvasRatio);
  // Images with fitMode 'cover' ALWAYS fill the entire canvas (Object-Fit Cover) — never shrunk with dark bars!
  const needsBlurredBars =
    clip.motion.fitMode === 'contain'
      ? aspectMismatch > 0.08
      : clip.kind === 'video' && aspectMismatch > 0.22;

  if (needsBlurredBars) {
    // Pass 1: Compact 320x180 offscreen blur during live playback; full blur(45px) when paused/exporting
    drawSmoothBlurredBackground(ctx, media, mw, mh, w, h, fastPlayback);

    // Pass 2: Sharp centered video using object-fit: contain (skip expensive shadowBlur during live playback)
    const containRatio = Math.min(w / mw, h / mh);
    const drawW = mw * containRatio;
    const drawH = mh * containRatio;
    ctx.save();
    ctx.translate(w / 2 + panX * 0.5, h / 2 + panY * 0.5);
    if (rotDeg !== 0) {
      ctx.rotate((rotDeg * Math.PI) / 180);
    }
    ctx.scale(scale, scale);
    if (!fastPlayback) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 28;
    }
    try {
      ctx.drawImage(media, -drawW / 2, -drawH / 2, drawW, drawH);
    } catch {
      try {
        ctx.drawImage(media, 0, 0, w, h);
      } catch {
        // ignore
      }
    }
    ctx.restore();
    return;
  }

  // Ensure overscan covers panning offsets & never shrinks below full canvas coverage
  scale = Math.max(1.0, scale);
  if (Math.abs(panX) > 0.5 || Math.abs(panY) > 0.5) {
    const minScaleX = 1 + (Math.abs(panX) * 2) / Math.max(1, w);
    const minScaleY = 1 + (Math.abs(panY) * 2) / Math.max(1, h);
    scale = Math.max(scale, minScaleX, minScaleY);
  }

  const ratio = Math.max(w / mw, h / mh);
  const drawW = mw * ratio;
  const drawH = mh * ratio;

  ctx.save();
  ctx.translate(w / 2 + panX, h / 2 + panY);
  if (rotDeg !== 0) {
    ctx.rotate((rotDeg * Math.PI) / 180);
  }
  ctx.scale(scale, scale);
  try {
    ctx.drawImage(media, -drawW / 2, -drawH / 2, drawW, drawH);
  } catch {
    try {
      ctx.drawImage(media, 0, 0, w, h);
    } catch {
      // ignore
    }
  }
  ctx.restore();
}

function applyChromaKeySafely(
  ctx: CanvasRenderingContext2D,
  clip: VideoClip,
  w: number,
  h: number
) {
  if (!hasChromaKey(clip)) return;
  try {
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    const [kr, kg, kb] = hexToRgb(clip.chromaKey.color);
    const tolDist = (clip.chromaKey.tolerance / 100) * 210 + 18;
    const softDist = (clip.chromaKey.softness / 100) * 90 + 4;
    const spillAmount = clip.chromaKey.spill / 100;
    const [br, bg, bb] = hexToRgb(clip.chromaKey.backdropColor);

    for (let i = 0; i < d.length; i += 4) {
      let r = d[i];
      let gr = d[i + 1];
      let b = d[i + 2];

      const dr = r - kr;
      const dg = gr - kg;
      const db = b - kb;
      const dist = Math.sqrt(dr * dr + dg * dg + db * db);
      let alphaFactor = 1;
      if (dist <= tolDist) {
        alphaFactor = 0;
      } else if (dist < tolDist + softDist) {
        alphaFactor = (dist - tolDist) / softDist;
      }
      if (spillAmount > 0 && alphaFactor > 0) {
        const avgRB = (r + b) * 0.5;
        if (kg >= kr && kg >= kb && gr > avgRB) {
          gr = gr - (gr - avgRB) * spillAmount * (1 - alphaFactor * 0.45);
        }
      }
      if (alphaFactor < 1) {
        d[i] = Math.round(br * (1 - alphaFactor) + r * alphaFactor);
        d[i + 1] = Math.round(bg * (1 - alphaFactor) + gr * alphaFactor);
        d[i + 2] = Math.round(bb * (1 - alphaFactor) + b * alphaFactor);
      }
    }
    ctx.putImageData(imgData, 0, 0);
  } catch {
    // Gracefully skip pixel-level chroma keying if the source canvas is tainted by cross-origin media.
  }
}

function drawVignette(ctx: CanvasRenderingContext2D, w: number, h: number, amount: number) {
  if (amount <= 0) return;
  const radius = Math.max(w, h) * 0.72;
  const grad = ctx.createRadialGradient(w / 2, h / 2, radius * 0.3, w / 2, h / 2, radius);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, `rgba(0,0,0,${Math.min(0.88, amount / 100)})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

function renderClipToOffscreen(
  clip: VideoClip,
  media: HTMLImageElement | HTMLVideoElement,
  w: number,
  h: number,
  timelineTime: number,
  applyGrade: boolean,
  slot = 0,
  fastPlayback = false,
  extraZoom = 1.0
): HTMLCanvasElement {
  const off = getOffscreen(slot, w, h);
  const oCtx = off.getContext('2d');
  if (!oCtx) return off;

  oCtx.save();
  oCtx.filter = 'none';
  oCtx.clearRect(0, 0, w, h);

  const progress = getClipProgress(clip, timelineTime);

  // Always use GPU-accelerated ctx.filter & blend overlays (20x faster on phones, immune to tainted canvas errors)
  if (applyGrade && typeof oCtx.filter === 'string') {
    oCtx.filter = buildFastCssFilter(clip);
  }
  drawTransformedMedia(oCtx, media, clip, w, h, progress, fastPlayback, extraZoom);
  if (typeof oCtx.filter === 'string') {
    oCtx.filter = 'none';
  }

  if (applyGrade) {
    if (clip.chromaKey.enabled) {
      applyChromaKeySafely(oCtx, clip, w, h);
    }
    applyGpuColorOverlays(oCtx, clip, w, h, timelineTime, fastPlayback);
    const effPreset = resolveEffectiveFilterId(clip);
    const vigAmount = Math.max(
      clip.grade.vignette || 0,
      effPreset !== 'natural' ? getColorFilterPreset(effPreset).vignette : 0
    );
    drawVignette(oCtx, w, h, vigAmount);
  }
  oCtx.restore();
  return off;
}

interface TextAnimTransform {
  alpha: number;
  dx: number;
  dy: number;
  scaleX: number;
  scaleY: number;
  rotRad: number;
  blurPx: number;
  glitchOffset: number;
  typewriterProgress: number; // 0..1 RTL-safe clip reveal
  wordRevealProgress?: number; // 0..1 stepped word-by-word reveal
  glowBoost?: number; // 0..1 extra neon glow aura pulse
  flashAlpha?: number; // 0..1 crisp entry flash brightness
}

function computeTextAnimation(
  animationId: TextAnimationId,
  elapsed: number,
  remaining: number,
  speedRaw: number | undefined,
  w: number,
  h: number,
  duration = 1.2,
  wordCount = 3
): TextAnimTransform {
  const speed = Math.max(0.4, Math.min(2.5, speedRaw || 1));
  const inDur = 0.36 / speed;
  const outDur = 0.2 / speed;
  const tIn = Math.max(0, Math.min(1, elapsed / inDur));
  const tOut = Math.max(0, Math.min(1, remaining / outDur));
  const easeOut = 1 - Math.pow(1 - tIn, 3);
  const easeOutBack = 1 + 2.70158 * Math.pow(tIn - 1, 3) + 1.70158 * Math.pow(tIn - 1, 2);

  let alpha = Math.min(1, tOut);
  let dx = 0;
  let dy = 0;
  let scaleX = 1;
  let scaleY = 1;
  let rotRad = 0;
  let blurPx = 0;
  let glitchOffset = 0;
  let typewriterProgress = 1;
  let wordRevealProgress: number | undefined;
  let glowBoost = 0;
  let flashAlpha = 0;

  switch (animationId) {
    case 'none':
      alpha = 1;
      break;
    case 'elastic-pop': {
      // Fast scale-up with smooth elastic bounce on entry, quick scale-down on exit
      const eDur = 0.48 / speed;
      const te = Math.max(0, Math.min(1, elapsed / eDur));
      const elastic =
        te >= 1
          ? 1
          : te === 0
            ? 0.2
            : 1 + Math.pow(2, -9 * te) * Math.sin((te * 10 - 0.75) * ((2 * Math.PI) / 3)) * 0.42;
      const exitScale = tOut < 1 ? 0.65 + 0.35 * tOut : 1;
      const sc = Math.max(0.25, elastic * exitScale);
      scaleX = sc;
      scaleY = sc;
      alpha = Math.min(Math.min(1, te * 4.5), tOut);
      break;
    }
    case 'smooth-slide-up': {
      // Cinematic upward glide with Fade & TranslateY on entry + soft drift exit
      const enterY = (1 - easeOut) * Math.min(48, h * 0.055);
      const exitY = tOut < 1 ? -(1 - tOut) * Math.min(20, h * 0.025) : 0;
      dy = enterY + exitY;
      alpha = Math.min(easeOut, tOut);
      break;
    }
    case 'word-reveal': {
      // Progressive sequential reveal synced cleanly across the 3 spoken words
      const wc = Math.max(1, Math.min(4, wordCount));
      const safeDur = Math.max(0.35, duration * 0.86);
      const ratio = Math.max(0, Math.min(1, elapsed / safeDur));
      const stepIdx = Math.min(wc, Math.floor(ratio * wc) + 1);
      wordRevealProgress = stepIdx / wc;
      // Subtle micro-pop whenever a new word pops in
      const slotPos = (ratio * wc) % 1;
      const microPop = ratio < 0.99 && slotPos < 0.25 ? 1 + (1 - slotPos / 0.25) * 0.05 : 1;
      scaleX = microPop;
      scaleY = microPop;
      alpha = Math.min(Math.min(1, elapsed / 0.08), tOut);
      break;
    }
    case 'blur-flash': {
      // Fast motion-blur + crisp luminous flash settling razor sharp
      const bDur = 0.34 / speed;
      const tb = Math.max(0, Math.min(1, elapsed / bDur));
      const e = 1 - Math.pow(1 - tb, 3);
      blurPx = (1 - e) * 11 + (tOut < 1 ? (1 - tOut) * 6 : 0);
      flashAlpha = tb < 0.55 ? (1 - tb / 0.55) * 0.75 : 0;
      const sc = (1.14 - 0.14 * e) * (tOut < 1 ? 0.94 + 0.06 * tOut : 1);
      scaleX = sc;
      scaleY = sc;
      alpha = Math.min(Math.min(1, tb * 3.0), tOut);
      break;
    }
    case 'dynamic-expand': {
      // Gentle horizontal expansion on entry & smooth fade exit
      const exDur = 0.44 / speed;
      const tex = Math.max(0, Math.min(1, elapsed / exDur));
      const e = 1 - Math.pow(1 - tex, 3);
      const gentleDrift = Math.min(0.05, (elapsed / Math.max(1, duration)) * 0.04);
      scaleX = 0.84 + 0.16 * e + gentleDrift;
      scaleY = 0.94 + 0.06 * e;
      alpha = Math.min(e, tOut);
      break;
    }
    case 'news-ticker': {
      // Al Arabiya–style kinetic pop & glow on every frame:
      // 0.18s entry: fast scale pop (0.8 -> 1.04 -> 1.0) + progressive globalAlpha + subtle motion blur in
      // 0.12s exit: smooth fast fade out
      const nInDur = 0.18 / speed;
      const nOutDur = 0.12 / speed;
      const tn = Math.max(0, Math.min(1, elapsed / nInDur));
      let sc = 1.0;
      if (tn < 1) {
        if (tn <= 0.62) {
          const p1 = tn / 0.62;
          const e1 = 1 - Math.pow(1 - p1, 3);
          sc = 0.8 + (1.04 - 0.8) * e1;
        } else {
          const p2 = (tn - 0.62) / 0.38;
          const s2 = p2 * p2 * (3 - 2 * p2);
          sc = 1.04 - 0.04 * s2;
        }
      }
      const alphaIn = Math.min(1, tn < 0.08 ? (tn / 0.08) * 0.25 : 0.25 + 0.75 * Math.pow((tn - 0.08) / 0.92, 0.7));
      const alphaOut = Math.max(0, Math.min(1, remaining / nOutDur));
      scaleX = sc;
      scaleY = sc;
      blurPx = tn < 1 ? (1 - tn) * 4.5 : 0;
      alpha = Math.min(alphaIn, alphaOut);
      break;
    }
    case 'neon-pulse': {
      // Luminous pulsing glow aura around text on entry and breathing throughout
      const pDur = 0.3 / speed;
      const tp = Math.max(0, Math.min(1, elapsed / pDur));
      const entryBoost = tp < 1 ? 1 - tp : 0;
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 6.5 * speed);
      glowBoost = Math.min(1, entryBoost * 0.85 + pulse * 0.55);
      const sc = 0.92 + 0.08 * easeOut + pulse * 0.025;
      scaleX = sc;
      scaleY = sc;
      alpha = Math.min(easeOut, tOut);
      break;
    }
    case 'impact-shake': {
      // Quick subtle damped horizontal/vertical shake on entry for punchy words
      const sDur = 0.36 / speed;
      const ts = Math.max(0, Math.min(1, elapsed / sDur));
      const decay = ts < 1 ? Math.pow(1 - ts, 1.8) : 0;
      dx = Math.sin(elapsed * 78 * speed) * 8 * decay;
      dy = Math.cos(elapsed * 62 * speed) * 4 * decay;
      const punch = ts < 0.25 ? 1.14 - (ts / 0.25) * 0.14 : 1;
      scaleX = punch * (tOut < 1 ? 0.92 + 0.08 * tOut : 1);
      scaleY = punch * (tOut < 1 ? 0.92 + 0.08 * tOut : 1);
      alpha = Math.min(Math.min(1, ts * 6), tOut);
      break;
    }
    case 'typewriter': {
      const twDur = Math.max(0.28, 0.95 / speed);
      typewriterProgress = Math.max(0.02, Math.min(1, elapsed / twDur));
      alpha = Math.min(1, tOut);
      break;
    }
    case 'bounce': {
      const bounceT = Math.min(1, elapsed / (0.6 / speed));
      const b =
        bounceT < 1
          ? Math.abs(Math.cos(bounceT * Math.PI * 2.5)) * (1 - bounceT) * 42
          : 0;
      dy = -b;
      const sc = bounceT < 1 ? 0.85 + 0.15 * Math.min(1, bounceT * 2.2) : 1;
      scaleX = sc;
      scaleY = sc;
      alpha = Math.min(Math.min(1, tIn * 2.5), tOut);
      break;
    }
    case 'fade':
      alpha = Math.min(easeOut, tOut);
      break;
    case 'slide-right':
      dx = (1 - easeOut) * w * 0.24;
      alpha = Math.min(easeOut, tOut);
      break;
    case 'slide-left':
      dx = -(1 - easeOut) * w * 0.24;
      alpha = Math.min(easeOut, tOut);
      break;
    case 'slide-up':
      dy = (1 - easeOut) * h * 0.08;
      alpha = Math.min(easeOut, tOut);
      break;
    case 'slide-down':
      dy = -(1 - easeOut) * h * 0.08;
      alpha = Math.min(easeOut, tOut);
      break;
    case 'pop': {
      const sc = tIn < 1 ? Math.max(0.25, easeOutBack) : 1;
      scaleX = sc;
      scaleY = sc;
      alpha = Math.min(Math.min(1, tIn * 3), tOut);
      break;
    }
    case 'wave': {
      const phase = elapsed * 5.2 * speed;
      dy = Math.sin(phase) * 7;
      rotRad = Math.sin(phase * 0.8) * 0.032;
      alpha = Math.min(easeOut, tOut);
      break;
    }
    case 'zoom-in': {
      const sc = 0.65 + 0.35 * easeOut;
      scaleX = sc;
      scaleY = sc;
      alpha = Math.min(easeOut, tOut);
      break;
    }
    case 'zoom-out': {
      const sc = 1.48 - 0.48 * easeOut;
      scaleX = sc;
      scaleY = sc;
      alpha = Math.min(easeOut, tOut);
      break;
    }
    case 'flip': {
      scaleY = Math.max(0.06, easeOut);
      alpha = Math.min(Math.min(1, tIn * 1.8), tOut);
      break;
    }
    case 'swing': {
      const decay = Math.exp(-elapsed * 2.1 * speed);
      rotRad = Math.sin(elapsed * 11 * speed) * 0.14 * decay;
      alpha = Math.min(easeOut, tOut);
      break;
    }
    case 'glitch': {
      const pulse = elapsed < inDur * 1.4 || Math.sin(elapsed * 14 * speed) > 0.88;
      glitchOffset = pulse ? Math.sin(elapsed * 95 * speed) * 6 : 0;
      alpha = Math.min(1, tOut);
      break;
    }
    case 'blur-in': {
      blurPx = (1 - easeOut) * 9;
      const sc = 1.08 - 0.08 * easeOut;
      scaleX = sc;
      scaleY = sc;
      alpha = Math.min(easeOut, tOut);
      break;
    }
    default:
      alpha = Math.min(easeOut, tOut);
  }

  return {
    alpha,
    dx,
    dy,
    scaleX,
    scaleY,
    rotRad,
    blurPx,
    glitchOffset,
    typewriterProgress,
    wordRevealProgress,
    glowBoost,
    flashAlpha,
  };
}

/**
 * Renders the viral Two-Tier Word-Pop Style directly over video (no heavy box):
 * - Top Tier: Extra-large glowing ExtraBold active word (~56px at 720x1280) with pop bounce
 * - Bottom Tier: Remaining 2-3 short words (~28px at 720x1280) in pure white with crisp thin black stroke
 */
function drawWordPopTwoTier(
  ctx: CanvasRenderingContext2D,
  cap: CaptionItem,
  elapsed: number,
  w: number,
  h: number,
  isRtl: boolean,
  fontFamOverride?: string,
  highlightOverride?: string
) {
  const words = cap.text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return;

  const refEdge = w > h ? Math.min(w, h) * 0.96 : Math.min(w, h);
  const fScale = Math.max(0.65, Math.min(1.6, cap.fontScale || 1));
  const heroSize = Math.round(refEdge * 0.078 * fScale); // ~56px at 720x1280
  const subSize = Math.round(refEdge * 0.039 * fScale); // ~28px at 720x1280
  const fontFam = cap.fontFamily || fontFamOverride || 'Cairo';
  const glowColor = cap.highlightColor || highlightOverride || '#F59E0B';
  const subColor = cap.color || '#FFFFFF';

  const totalDur = Math.max(0.25, cap.end - cap.start);
  const progress = Math.max(0, Math.min(0.999, elapsed / totalDur));
  const wordSlot = progress * words.length;
  const activeIdx = Math.min(words.length - 1, Math.floor(wordSlot));
  const localT = wordSlot - activeIdx;
  const activeWord = words[activeIdx];

  // Crisp subtle pop scale animation when the active word enters
  let popScale = 1.0;
  if (localT < 0.18) {
    const p = localT / 0.18;
    const ease = 1 - Math.pow(1 - p, 3);
    popScale = 0.84 + ease * 0.3; // 0.84 -> 1.14
  } else if (localT < 0.44) {
    const p = (localT - 0.18) / 0.26;
    popScale = 1.14 - p * 0.14; // 1.14 -> 1.0
  }

  // Pick 2-3 remaining words for the lower tier (excluding the active word)
  const remainingAll = words
    .map((wd, idx) => ({ wd, idx }))
    .filter((entry) => entry.idx !== activeIdx);
  let lowerEntries = remainingAll;
  if (remainingAll.length > 3) {
    // Keep up to 3 closest context words in chronological order
    const startIdx = Math.max(0, Math.min(remainingAll.length - 3, activeIdx - 1));
    lowerEntries = remainingAll.slice(startIdx, startIdx + 3);
  }
  const lowerText = lowerEntries.map((e) => e.wd).join(' ');

  const heroY = lowerText ? -subSize * 0.88 : 0;
  const subY = heroSize * 0.52;

  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  // --- Top Tier: Current Active Word (ExtraBold ~56px, glowing #F59E0B / #E2C275) ---
  ctx.save();
  ctx.font = `900 ${heroSize}px "${fontFam}", "Cairo", "IBM Plex Sans Arabic", sans-serif`;
  const heroMeasure = ctx.measureText(activeWord).width;
  const maxHeroW = w * 0.88;
  const heroFit = heroMeasure > maxHeroW ? maxHeroW / heroMeasure : 1;
  ctx.translate(0, heroY);
  ctx.scale(popScale * heroFit, popScale * heroFit);

  // Soft outer drop shadow + warm glow halo
  ctx.shadowColor = 'rgba(0, 0, 0, 0.88)';
  ctx.shadowBlur = Math.round(heroSize * 0.34);
  ctx.shadowOffsetY = Math.round(heroSize * 0.08);
  ctx.strokeStyle = 'rgba(9, 10, 15, 0.78)';
  ctx.lineWidth = Math.max(4, Math.round(heroSize * 0.1));
  ctx.strokeText(activeWord, 0, 0);

  // Luminous warm golden-orange bloom
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = Math.round(heroSize * 0.42);
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = glowColor;
  ctx.fillText(activeWord, 0, 0);

  // Crisp hot inner pass so typography pops sharply
  ctx.shadowBlur = Math.round(heroSize * 0.12);
  ctx.fillStyle = glowColor;
  ctx.fillText(activeWord, 0, 0);
  ctx.restore();

  // --- Bottom Tier: Remaining 2-3 words (~28px, pure white + thin black stroke, NO box) ---
  if (lowerText) {
    ctx.save();
    ctx.font = `800 ${subSize}px "${fontFam}", "Cairo", "IBM Plex Sans Arabic", sans-serif`;
    const subMeasure = ctx.measureText(lowerText).width;
    const maxSubW = w * 0.88;
    const subFit = subMeasure > maxSubW ? maxSubW / subMeasure : 1;
    ctx.translate(0, subY);
    ctx.scale(subFit, subFit);

    ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
    ctx.shadowBlur = Math.round(subSize * 0.35);
    ctx.shadowOffsetY = Math.round(subSize * 0.09);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.9)';
    ctx.lineWidth = Math.max(2.5, Math.round(subSize * 0.14));
    ctx.strokeText(lowerText, 0, 0);

    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.fillStyle = subColor;
    ctx.fillText(lowerText, 0, 0);
    ctx.restore();
  }
}

/**
 * Computes snappy rhythmic stepped zoom (1.0 <-> 1.12) synced to active highlighted words
 * when project.wordPopAutoZoom is enabled.
 */
function computeWordPopZoom(project: ProjectState, time: number): number {
  if (!project.wordPopAutoZoom || !project.captions.length) return 1.0;
  const active = project.captions
    .filter((c) => time >= c.start && time < c.end)
    .sort((a, b) => b.start - a.start);
  if (!active.length) return 1.0;

  const cap = active[0];
  const words = cap.text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return 1.0;

  const elapsed = Math.max(0, time - cap.start);
  const totalDur = Math.max(0.2, cap.end - cap.start);
  const wordDur = totalDur / words.length;
  const wordSlot = Math.min(words.length - 0.001, elapsed / wordDur);
  const activeIdx = Math.floor(wordSlot);
  const localElapsed = elapsed - activeIdx * wordDur;
  const snapDur = Math.min(0.14, Math.max(0.06, wordDur * 0.35));
  const snapT = Math.max(0, Math.min(1, localElapsed / snapDur));
  const eased = 1 - Math.pow(1 - snapT, 3);

  // Alternate cleanly between punched-in (1.12) and baseline (1.0) on word beats
  const shouldZoomIn = words.length === 1 || activeIdx % 2 === 0;
  if (shouldZoomIn) {
    return Number((1.0 + 0.12 * eased).toFixed(4));
  }
  return Number((1.12 - 0.12 * eased).toFixed(4));
}

/**
 * Smooth slow gradual zoom-in (1.0 -> 1.06) across each speaker clip when
 * project.editorialSlowZoom is active to gently break static frame stillness.
 */
function computeEditorialSlowZoom(project: ProjectState, clip: VideoClip, time: number): number {
  if (!project.editorialSlowZoom) return 1.0;
  const progress = Math.max(0, Math.min(1, (time - clip.start) / Math.max(0.25, clip.duration)));
  const smooth = progress < 0.5 ? 2 * progress * progress : 1 - Math.pow(-2 * progress + 2, 2) / 2;
  return Number((1.0 + 0.06 * smooth).toFixed(4));
}

/**
 * Standalone Editorial News Style (Al Arabiya Reels) Smart Highlighted Caption renderer:
 * - Upper-zone centered Ultra-Bold Arabic typography (900 Cairo / Tajawal)
 * - Regular words: 44px (at 720p ref), pure white (#FFFFFF), 3px solid black border (#000000) + crisp shadow
 * - Key impact words & names: 48px (at 720p ref), vivid red (#FF2D55), 3px black border + soft red glow
 * - Numbers & years (converted to standard digits): 72px ExtraBold, sky-blue vertical gradient (#60A5FA -> #1D4ED8),
 *   2px crisp white border (#FFFFFF) + deep drop shadow (shadowBlur: 14, rgba(0,0,0,0.85))
 */
function drawEditorialNewsCaption(
  ctx: CanvasRenderingContext2D,
  cap: CaptionItem,
  w: number,
  h: number,
  isRtl: boolean,
  fontFamOverride?: string,
  impactColorOverride?: string
) {
  const normalizedText = normalizeEditorialNumbersInText(cap.text);
  const words = normalizedText.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return;

  const refEdge = w > h ? Math.min(w, h) * 0.96 : Math.min(w, h);
  const unit = refEdge / 720;
  const fScale = Math.max(0.85, Math.min(1.5, cap.fontScale || 1));
  const normalSz = Math.round(44 * unit * fScale); // 44px at 720x1280
  const impactSz = Math.round(48 * unit * fScale); // 48px at 720x1280
  const numberSz = Math.round(72 * unit * fScale); // 72px ExtraBold giant 3D numbers
  const fontFam = cap.fontFamily || fontFamOverride || 'Cairo';
  const impactColor =
    impactColorOverride &&
    impactColorOverride !== '#FFFFFF' &&
    impactColorOverride !== '#FF3B30' &&
    impactColorOverride !== '#EF4444' &&
    impactColorOverride !== '#FF2D55'
      ? impactColorOverride
      : '#FF2D55';
  const normalColor = cap.color || '#FFFFFF';

  const classified = classifyEditorialPhraseWords(words);
  const maxLineW = w * 0.9;

  const measureItem = (item: { word: string; kind: 'normal' | 'impact' | 'number' }) => {
    const sz = item.kind === 'number' ? numberSz : item.kind === 'impact' ? impactSz : normalSz;
    ctx.font = `900 ${sz}px "${fontFam}", "Cairo", "Tajawal", sans-serif`;
    return {
      ...item,
      sz,
      width: ctx.measureText(item.word).width,
    };
  };

  const measured = classified.map(measureItem);
  const baseGap = Math.round(normalSz * 0.28);

  const calcLineWidth = (items: typeof measured) =>
    items.reduce((s, it) => s + it.width, 0) + baseGap * Math.max(0, items.length - 1);

  const totalSingleW = calcLineWidth(measured);
  const hasNumber = measured.some((it) => it.kind === 'number');

  // Keep short phrases (e.g., "14 عاماً") on one bold line; if 3+ words with a giant 72px numeral
  // would exceed safe width and shrink the numeral, cleanly stack the numeral above its companion words!
  let rows: Array<typeof measured> = [measured];
  if (totalSingleW > maxLineW * 0.96 && measured.length >= 2) {
    if (hasNumber) {
      const numIdx = measured.findIndex((it) => it.kind === 'number');
      const rowNum = [measured[numIdx]];
      const rowRest = measured.filter((_, idx) => idx !== numIdx);
      rows = numIdx <= Math.floor(measured.length / 2) ? [rowNum, rowRest] : [rowRest, rowNum];
    } else {
      const splitAt = Math.ceil(measured.length / 2);
      rows = [measured.slice(0, splitAt), measured.slice(splitAt)];
    }
  }

  const widestRowW = Math.max(...rows.map(calcLineWidth), normalSz * 2);
  const fitScale = widestRowW > maxLineW ? maxLineW / widestRowW : 1;

  ctx.save();
  ctx.scale(fitScale, fitScale);
  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  const rowHeights = rows.map((row) =>
    Math.max(...row.map((it) => it.sz))
  );
  const rowGap = Math.round(normalSz * 0.28);
  const totalBlockH =
    rowHeights.reduce((s, rh) => s + rh, 0) + rowGap * Math.max(0, rows.length - 1);
  let yCursor = -totalBlockH / 2;

  rows.forEach((row, rIdx) => {
    const rowW = calcLineWidth(row);
    const ly = yCursor + rowHeights[rIdx] / 2;
    let cursor = isRtl ? rowW / 2 : -rowW / 2;

    for (const item of row) {
      const cx = isRtl ? cursor - item.width / 2 : cursor + item.width / 2;
      ctx.font = `900 ${item.sz}px "${fontFam}", "Cairo", "Tajawal", sans-serif`;

      if (item.kind === 'number') {
        // Giant 72px ExtraBold Sky-Blue Linear Gradient (#60A5FA -> #1D4ED8), 2px white border & deep black shadow
        const numY = rows.length === 1 && row.length > 1 ? ly - normalSz * 0.06 : ly;
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
        ctx.shadowBlur = Math.max(10, Math.round(14 * unit * fScale));
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = Math.max(3, Math.round(5 * unit * fScale));
        ctx.strokeStyle = '#FFFFFF';
        // 4px centered stroke -> 2px crisp visible white outer border around gradient fill
        ctx.lineWidth = Math.max(2.5, 4 * unit * fScale);
        ctx.strokeText(item.word, cx, numY);

        const grad = ctx.createLinearGradient(0, numY - item.sz * 0.48, 0, numY + item.sz * 0.48);
        grad.addColorStop(0, '#60A5FA');
        grad.addColorStop(1, '#1D4ED8');

        ctx.shadowColor = 'rgba(29, 78, 216, 0.55)';
        ctx.shadowBlur = Math.max(8, Math.round(14 * unit * fScale));
        ctx.shadowOffsetY = 0;
        ctx.fillStyle = grad;
        ctx.fillText(item.word, cx, numY);
        ctx.restore();
      } else if (item.kind === 'impact') {
        // Vivid Crimson Red (#FF2D55, 48px), 3px black border + soft red glow
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
        ctx.shadowBlur = Math.max(8, Math.round(12 * unit * fScale));
        ctx.shadowOffsetY = Math.max(2, Math.round(3 * unit * fScale));
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = Math.max(3, 6 * unit * fScale); // 3px visible outer black border
        ctx.strokeText(item.word, cx, ly);

        ctx.shadowColor =
          impactColor === '#FF2D55' ? 'rgba(255, 45, 85, 0.65)' : impactColor;
        ctx.shadowBlur = Math.max(8, Math.round(14 * unit * fScale));
        ctx.shadowOffsetY = 0;
        ctx.fillStyle = impactColor;
        ctx.fillText(item.word, cx, ly);
        ctx.restore();
      } else {
        // Normal crisp White (#FFFFFF, 44px), 3px black border + soft white glow
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
        ctx.shadowBlur = Math.max(8, Math.round(12 * unit * fScale));
        ctx.shadowOffsetY = Math.max(2, Math.round(3 * unit * fScale));
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = Math.max(3, 6 * unit * fScale); // 3px visible outer black border
        ctx.strokeText(item.word, cx, ly);

        ctx.shadowColor = 'rgba(255, 255, 255, 0.45)';
        ctx.shadowBlur = Math.max(6, Math.round(12 * unit * fScale));
        ctx.shadowOffsetY = 0;
        ctx.fillStyle = normalColor;
        ctx.fillText(item.word, cx, ly);
        ctx.restore();
      }

      cursor = isRtl ? cursor - item.width - baseGap : cursor + item.width + baseGap;
    }

    yCursor += rowHeights[rIdx] + rowGap;
  });

  ctx.restore();
}

function drawRichTextTemplate(
  ctx: CanvasRenderingContext2D,
  cap: CaptionItem,
  tpl: ArabicTextTemplate,
  elapsed: number,
  w: number,
  h: number,
  baseFontSize: number,
  isRtl: boolean
) {
  const fontFam = cap.fontFamily || tpl.fontFamily || 'Cairo';
  const weight = tpl.fontWeight || 800;
  const fontSize = Math.round(baseFontSize * (tpl.fontScale > 1 ? 1.04 : 1.0));
  const highlight = cap.highlightColor || tpl.highlightColor || '#E2C275';
  const textColor = cap.color || tpl.color || '#FFFFFF';
  const fontStr = `${weight} ${fontSize}px "${fontFam}", "Cairo", "IBM Plex Sans Arabic", sans-serif`;

  ctx.font = fontStr;
  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  const maxTextW = w * 0.84;

  switch (tpl.renderKind) {
    case 'word-pop-two-tier': {
      drawWordPopTwoTier(ctx, cap, elapsed, w, h, isRtl, fontFam, highlight);
      break;
    }
    case 'editorial-news-smart': {
      drawEditorialNewsCaption(ctx, cap, w, h, isRtl, fontFam, highlight);
      break;
    }
    case 'hormozi-word': {
      const words = cap.text.trim().split(/\s+/).filter(Boolean);
      if (!words.length) break;
      const totalDur = Math.max(0.25, cap.end - cap.start);
      const prog = Math.max(0, Math.min(0.999, elapsed / totalDur));
      const slot = prog * words.length;
      const activeIdx = Math.floor(slot);
      const localT = slot - activeIdx;
      const bounce = localT < 0.22 ? 1 + (localT / 0.22) * 0.2 : Math.max(1.05, 1.2 - ((localT - 0.22) / 0.45) * 0.15);

      const spaceW = ctx.measureText(' ').width * 1.4;
      const widths = words.map((wd) => ctx.measureText(wd).width);
      const totalW = widths.reduce((s, mw) => s + mw, 0) + spaceW * Math.max(0, words.length - 1);
      const fitScale = totalW > w * 0.86 ? (w * 0.86) / totalW : 1;

      ctx.save();
      ctx.scale(fitScale, fitScale);
      let cursor = isRtl ? totalW / 2 : -totalW / 2;
      for (let i = 0; i < words.length; i++) {
        const mw = widths[i];
        const cx = isRtl ? cursor - mw / 2 : cursor + mw / 2;
        if (i === activeIdx) {
          ctx.save();
          ctx.translate(cx, 0);
          ctx.scale(bounce, bounce);
          ctx.shadowColor = highlight;
          ctx.shadowBlur = Math.round(fontSize * 0.45);
          ctx.fillStyle = highlight;
          roundRect(ctx, -mw / 2 - 12, -fontSize * 0.68, mw + 24, fontSize * 1.36, 11);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.fillStyle = tpl.secondaryColor || '#090A0F';
          ctx.fillText(words[i], 0, 1);
          ctx.restore();
        } else {
          ctx.save();
          ctx.shadowColor = 'rgba(0,0,0,0.9)';
          ctx.shadowBlur = 10;
          ctx.strokeStyle = 'rgba(9,10,15,0.95)';
          ctx.lineWidth = Math.max(4, Math.round(fontSize * 0.16));
          ctx.strokeText(words[i], cx, 1);
          ctx.fillStyle = i < activeIdx ? '#FFFFFF' : 'rgba(241,245,249,0.88)';
          ctx.fillText(words[i], cx, 1);
          ctx.restore();
        }
        cursor = isRtl ? cursor - mw - spaceW : cursor + mw + spaceW;
      }
      ctx.restore();
      break;
    }
    case 'pill-solid':
    case 'pill-glass': {
      const m = ctx.measureText(cap.text);
      const padX = fontSize * 0.9;
      const boxW = Math.min(w * 0.9, m.width + padX * 2);
      const boxH = fontSize * 1.66;
      const r = boxH / 2;

      ctx.shadowColor = tpl.renderKind === 'pill-glass' ? 'rgba(0,0,0,0.4)' : 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 20;
      ctx.shadowOffsetY = 5;

      if (tpl.bgColor === 'gradient-fire') {
        const g = ctx.createLinearGradient(-boxW / 2, 0, boxW / 2, 0);
        g.addColorStop(0, '#F97316');
        g.addColorStop(0.55, '#F43F5E');
        g.addColorStop(1, '#EC4899');
        ctx.fillStyle = g;
      } else if (tpl.renderKind === 'pill-glass') {
        const g = ctx.createLinearGradient(0, -boxH / 2, 0, boxH / 2);
        g.addColorStop(0, 'rgba(255,255,255,0.28)');
        g.addColorStop(1, 'rgba(15,23,42,0.42)');
        ctx.fillStyle = g;
      } else {
        ctx.fillStyle = tpl.bgColor || 'rgba(0,0,0,0.8)';
      }

      roundRect(ctx, -boxW / 2, -boxH / 2, boxW, boxH, r);
      ctx.fill();
      ctx.shadowBlur = 0;

      if (tpl.borderColor) {
        ctx.strokeStyle = tpl.borderColor;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
      ctx.fillStyle = textColor;
      ctx.fillText(cap.text, 0, 1, maxTextW);
      break;
    }
    case 'stroke-bold': {
      ctx.shadowColor = 'rgba(0,0,0,0.75)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 3;
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = Math.max(8, Math.round(fontSize * 0.24));
      ctx.strokeText(cap.text, 0, 0, maxTextW);
      ctx.shadowBlur = 0;
      ctx.fillStyle = textColor;
      ctx.fillText(cap.text, 0, 0, maxTextW);
      break;
    }
    case 'gradient-fill':
    case 'title-gold-serif': {
      const grad = ctx.createLinearGradient(0, -fontSize * 0.75, 0, fontSize * 0.75);
      if (tpl.renderKind === 'title-gold-serif') {
        grad.addColorStop(0, '#FFF8D6');
        grad.addColorStop(0.5, highlight);
        grad.addColorStop(1, tpl.secondaryColor || '#A67C2E');
      } else {
        grad.addColorStop(0, '#FFFFFF');
        grad.addColorStop(0.55, highlight);
        grad.addColorStop(1, tpl.secondaryColor || '#94A3B8');
      }
      ctx.shadowColor = 'rgba(0,0,0,0.92)';
      ctx.shadowBlur = 22;
      ctx.shadowOffsetY = 5;
      ctx.strokeStyle = 'rgba(0,0,0,0.65)';
      ctx.lineWidth = Math.max(3, Math.round(fontSize * 0.08));
      ctx.strokeText(cap.text, 0, 0, maxTextW);
      ctx.fillStyle = grad;
      ctx.fillText(cap.text, 0, 0, maxTextW);
      if (tpl.renderKind === 'title-gold-serif') {
        ctx.shadowBlur = 0;
        const m = ctx.measureText(cap.text);
        const lineW = Math.min(w * 0.45, m.width * 0.65);
        ctx.fillStyle = highlight;
        ctx.fillRect(-lineW / 2, fontSize * 0.78, lineW, 2.5);
      }
      break;
    }
    case 'title-cinema-frame': {
      const m = ctx.measureText(cap.text);
      const boxW = Math.min(w * 0.9, m.width + fontSize * 1.8);
      const boxH = fontSize * 1.95;
      ctx.fillStyle = tpl.bgColor || 'rgba(9,10,15,0.72)';
      roundRect(ctx, -boxW / 2, -boxH / 2, boxW, boxH, 10);
      ctx.fill();
      ctx.strokeStyle = tpl.borderColor || highlight;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.globalAlpha *= 0.45;
      roundRect(ctx, -boxW / 2 + 6, -boxH / 2 + 6, boxW - 12, boxH - 12, 6);
      ctx.stroke();
      ctx.globalAlpha /= 0.45;
      ctx.fillStyle = textColor;
      ctx.fillText(cap.text, 0, 1, maxTextW);
      break;
    }
    case 'title-bracket': {
      const m = ctx.measureText(cap.text);
      const halfW = Math.min(w * 0.44, m.width / 2 + fontSize * 0.65);
      const bH = fontSize * 0.72;
      ctx.strokeStyle = highlight;
      ctx.lineWidth = 3.5;
      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = 12;
      // Right bracket
      ctx.beginPath();
      ctx.moveTo(halfW - 12, -bH);
      ctx.lineTo(halfW, -bH);
      ctx.lineTo(halfW, bH);
      ctx.lineTo(halfW - 12, bH);
      ctx.stroke();
      // Left bracket
      ctx.beginPath();
      ctx.moveTo(-halfW + 12, -bH);
      ctx.lineTo(-halfW, -bH);
      ctx.lineTo(-halfW, bH);
      ctx.lineTo(-halfW + 12, bH);
      ctx.stroke();
      ctx.fillStyle = textColor;
      ctx.fillText(cap.text, 0, 1, maxTextW);
      break;
    }
    case 'title-underline': {
      const m = ctx.measureText(cap.text);
      const lineW = Math.min(w * 0.78, m.width * 1.05);
      ctx.shadowColor = 'rgba(0,0,0,0.9)';
      ctx.shadowBlur = 18;
      ctx.fillStyle = textColor;
      ctx.fillText(cap.text, 0, -4, maxTextW);
      ctx.shadowColor = highlight;
      ctx.shadowBlur = 12;
      ctx.fillStyle = highlight;
      roundRect(ctx, -lineW / 2, fontSize * 0.56, lineW, 4.5, 3);
      ctx.fill();
      break;
    }
    case 'title-split-bar': {
      const m = ctx.measureText(cap.text);
      const badgeW = fontSize * 2.1;
      const boxW = Math.min(w * 0.9, m.width + badgeW + fontSize * 1.2);
      const boxH = fontSize * 1.65;
      ctx.fillStyle = tpl.bgColor || 'rgba(13,15,22,0.88)';
      roundRect(ctx, -boxW / 2, -boxH / 2, boxW, boxH, 10);
      ctx.fill();
      ctx.fillStyle = highlight;
      roundRect(ctx, boxW / 2 - badgeW, -boxH / 2, badgeW, boxH, 10);
      ctx.fill();
      ctx.font = `900 ${Math.round(fontSize * 0.52)}px "${fontFam}", sans-serif`;
      ctx.fillStyle = '#090A0F';
      ctx.fillText(tpl.badgeText || 'جديد', boxW / 2 - badgeW / 2, 1);
      ctx.font = fontStr;
      ctx.fillStyle = textColor;
      ctx.fillText(cap.text, -badgeW / 2, 1, boxW - badgeW - 18);
      break;
    }
    case 'social-subscribe': {
      const m = ctx.measureText(cap.text);
      const boxW = Math.min(w * 0.86, m.width + fontSize * 2.4);
      const boxH = fontSize * 1.68;
      ctx.shadowColor = 'rgba(220,38,38,0.55)';
      ctx.shadowBlur = 20;
      ctx.fillStyle = tpl.bgColor || '#DC2626';
      roundRect(ctx, -boxW / 2, -boxH / 2, boxW, boxH, boxH / 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      // Play dot icon on left side
      ctx.fillStyle = '#FFFFFF';
      const iconX = -boxW / 2 + fontSize * 0.9;
      ctx.beginPath();
      ctx.moveTo(iconX - 5, -7);
      ctx.lineTo(iconX + 7, 0);
      ctx.lineTo(iconX - 5, 7);
      ctx.closePath();
      ctx.fill();
      ctx.fillText(cap.text, fontSize * 0.25, 1, maxTextW);
      break;
    }
    case 'social-follow': {
      const m = ctx.measureText(cap.text);
      const boxW = Math.min(w * 0.86, m.width + fontSize * 2.3);
      const boxH = fontSize * 1.66;
      ctx.shadowColor = 'rgba(226,194,117,0.45)';
      ctx.shadowBlur = 20;
      ctx.fillStyle = tpl.bgColor || '#E2C275';
      roundRect(ctx, -boxW / 2, -boxH / 2, boxW, boxH, boxH / 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#090A0F';
      ctx.fillText(`+  ${cap.text}`, 0, 1, maxTextW);
      break;
    }
    case 'social-handle': {
      const m = ctx.measureText(cap.text);
      const boxW = Math.min(w * 0.86, m.width + fontSize * 2.5);
      const boxH = fontSize * 1.6;
      ctx.fillStyle = tpl.bgColor || 'rgba(15,23,42,0.88)';
      roundRect(ctx, -boxW / 2, -boxH / 2, boxW, boxH, boxH / 2);
      ctx.fill();
      ctx.strokeStyle = tpl.borderColor || 'rgba(56,189,248,0.5)';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Verified blue check circle
      const cx = -boxW / 2 + fontSize * 0.85;
      ctx.fillStyle = highlight;
      ctx.beginPath();
      ctx.arc(cx, 0, fontSize * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx - fontSize * 0.14, 0);
      ctx.lineTo(cx - fontSize * 0.02, fontSize * 0.12);
      ctx.lineTo(cx + fontSize * 0.16, -fontSize * 0.12);
      ctx.stroke();
      ctx.fillStyle = textColor;
      ctx.fillText(cap.text, fontSize * 0.25, 1, maxTextW);
      break;
    }
    case 'social-breaking': {
      const m = ctx.measureText(cap.text);
      const tagW = fontSize * 2.0;
      const boxW = Math.min(w * 0.94, m.width + tagW + fontSize * 1.4);
      const boxH = fontSize * 1.64;
      ctx.fillStyle = tpl.bgColor || 'rgba(13,15,22,0.92)';
      roundRect(ctx, -boxW / 2, -boxH / 2, boxW, boxH, 8);
      ctx.fill();
      ctx.fillStyle = highlight;
      roundRect(ctx, boxW / 2 - tagW, -boxH / 2, tagW, boxH, 8);
      ctx.fill();
      ctx.font = `900 ${Math.round(fontSize * 0.56)}px "${fontFam}", sans-serif`;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(tpl.badgeText || 'عاجل', boxW / 2 - tagW / 2, 1);
      ctx.font = fontStr;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(cap.text, -tagW / 2, 1, boxW - tagW - 18);
      break;
    }
    case 'social-like':
    case 'social-link': {
      const m = ctx.measureText(cap.text);
      const boxW = Math.min(w * 0.88, m.width + fontSize * 2.2);
      const boxH = fontSize * 1.64;
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 18;
      ctx.fillStyle = tpl.bgColor || '#FFFFFF';
      roundRect(ctx, -boxW / 2, -boxH / 2, boxW, boxH, boxH / 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      if (tpl.borderColor) {
        ctx.strokeStyle = tpl.borderColor;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.fillStyle = textColor;
      const prefix = tpl.renderKind === 'social-like' ? '♥  ' : '↗  ';
      ctx.fillText(`${prefix}${cap.text}`, 0, 1, maxTextW);
      break;
    }
    case 'neon-tube':
    case 'neon-double': {
      const breath = 1 + Math.sin(elapsed * 5) * 0.02;
      ctx.save();
      ctx.scale(breath, breath);
      ctx.shadowColor = highlight;
      ctx.shadowBlur = Math.round(fontSize * 0.9);
      ctx.strokeStyle = highlight;
      ctx.lineWidth = Math.max(5, Math.round(fontSize * 0.16));
      ctx.strokeText(cap.text, 0, 0, maxTextW);
      if (tpl.renderKind === 'neon-double') {
        ctx.shadowColor = tpl.secondaryColor || '#FDE68A';
        ctx.shadowBlur = Math.round(fontSize * 0.4);
        ctx.strokeStyle = tpl.secondaryColor || '#FDE68A';
        ctx.lineWidth = Math.max(2, Math.round(fontSize * 0.06));
        ctx.strokeText(cap.text, 0, 0, maxTextW);
      }
      ctx.shadowBlur = 0;
      ctx.fillStyle = textColor;
      ctx.fillText(cap.text, 0, 0, maxTextW);
      ctx.restore();
      break;
    }
    case 'neon-box': {
      const m = ctx.measureText(cap.text);
      const boxW = Math.min(w * 0.9, m.width + fontSize * 1.6);
      const boxH = fontSize * 1.76;
      ctx.shadowColor = highlight;
      ctx.shadowBlur = 24;
      ctx.fillStyle = tpl.bgColor || 'rgba(6,182,212,0.14)';
      roundRect(ctx, -boxW / 2, -boxH / 2, boxW, boxH, 12);
      ctx.fill();
      ctx.strokeStyle = tpl.borderColor || highlight;
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.shadowBlur = 10;
      ctx.fillStyle = textColor;
      ctx.fillText(cap.text, 0, 1, maxTextW);
      break;
    }
    case 'minimal-side-bar': {
      const m = ctx.measureText(cap.text);
      const boxW = Math.min(w * 0.88, m.width + fontSize * 1.2);
      const boxH = fontSize * 1.48;
      ctx.fillStyle = 'rgba(9,10,15,0.62)';
      roundRect(ctx, -boxW / 2, -boxH / 2, boxW, boxH, 6);
      ctx.fill();
      ctx.fillStyle = highlight;
      ctx.fillRect(boxW / 2 - 5, -boxH / 2, 5, boxH);
      ctx.fillStyle = textColor;
      ctx.fillText(cap.text, -5, 1, maxTextW);
      break;
    }
    case 'minimal-quote': {
      ctx.shadowColor = 'rgba(0,0,0,0.88)';
      ctx.shadowBlur = 18;
      ctx.fillStyle = highlight;
      ctx.font = `700 ${Math.round(fontSize * 1.3)}px "Amiri", serif`;
      ctx.fillText('”', 0, -fontSize * 0.72);
      ctx.font = fontStr;
      ctx.fillStyle = textColor;
      ctx.fillText(cap.text, 0, 6, maxTextW);
      break;
    }
    case 'minimal-podcast': {
      const m = ctx.measureText(cap.text);
      const boxW = Math.min(w * 0.9, m.width + fontSize * 1.8);
      const boxH = fontSize * 1.62;
      ctx.fillStyle = tpl.bgColor || 'rgba(19,21,29,0.78)';
      roundRect(ctx, -boxW / 2, -boxH / 2, boxW, boxH, 12);
      ctx.fill();
      ctx.strokeStyle = tpl.borderColor || 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = highlight;
      ctx.font = `700 ${Math.round(fontSize * 0.42)}px "${fontFam}", sans-serif`;
      ctx.fillText(tpl.badgeText || 'بودكاست', 0, -boxH / 2 - fontSize * 0.25);
      ctx.font = fontStr;
      ctx.fillStyle = textColor;
      ctx.fillText(cap.text, 0, 1, maxTextW);
      break;
    }
    case 'minimal-soft-box': {
      const m = ctx.measureText(cap.text);
      const boxW = Math.min(w * 0.88, m.width + fontSize * 1.6);
      const boxH = fontSize * 1.6;
      ctx.shadowColor = 'rgba(0,0,0,0.28)';
      ctx.shadowBlur = 16;
      ctx.fillStyle = tpl.bgColor || 'rgba(255,251,235,0.94)';
      roundRect(ctx, -boxW / 2, -boxH / 2, boxW, boxH, 12);
      ctx.fill();
      ctx.shadowBlur = 0;
      if (tpl.borderColor) {
        ctx.strokeStyle = tpl.borderColor;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
      ctx.fillStyle = textColor;
      ctx.fillText(cap.text, 0, 1, maxTextW);
      break;
    }
    case 'minimal-clean':
    default: {
      ctx.shadowColor = 'rgba(0,0,0,0.86)';
      ctx.shadowBlur = 16;
      ctx.shadowOffsetY = 2;
      ctx.fillStyle = textColor;
      ctx.fillText(cap.text, 0, 0, maxTextW);
      break;
    }
  }
}

function wrapCaptionLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 1) return words.length ? [words[0]] : [];

  const fullWidth = ctx.measureText(words.join(' ')).width;
  if (fullWidth <= maxWidth || words.length <= 2) {
    // Still split 2-word huge phrases only if wider than canvas
    if (fullWidth <= maxWidth) return [words.join(' ')];
  }

  // Prefer balanced 2-line split for 3-6 word Arabic subtitles so text stays big & centered
  if (maxLines >= 2) {
    let bestSplit = Math.ceil(words.length / 2);
    let bestScore = Infinity;
    for (let i = 1; i < words.length; i++) {
      const l1 = words.slice(0, i).join(' ');
      const l2 = words.slice(i).join(' ');
      const w1 = ctx.measureText(l1).width;
      const w2 = ctx.measureText(l2).width;
      const overflowPenalty = Math.max(0, w1 - maxWidth) * 6 + Math.max(0, w2 - maxWidth) * 6;
      const score = Math.abs(w1 - w2) + overflowPenalty;
      if (score < bestScore) {
        bestScore = score;
        bestSplit = i;
      }
    }
    return [words.slice(0, bestSplit).join(' '), words.slice(bestSplit).join(' ')];
  }

  return [words.join(' ')];
}

function drawCaptions(
  ctx: CanvasRenderingContext2D,
  captions: CaptionItem[],
  timelineTime: number,
  w: number,
  h: number
) {
  // Strictly ONE active caption per timestamp to prevent duplicate/overlapping text layers
  const active = captions
    .filter((c) => timelineTime >= c.start && timelineTime < c.end)
    .sort((a, b) => b.start - a.start);
  if (!active.length) return;
  const activeSingle = [active[0]];

  for (const cap of activeSingle) {
    const elapsed = Math.max(0, timelineTime - cap.start);
    const remaining = Math.max(0, cap.end - timelineTime);
    const enterT = Math.min(1, elapsed / 0.1);
    const easedEnter = 1 - Math.pow(1 - enterT, 3);
    const exitT = Math.min(1, remaining / 0.08);
    const baseAlpha = Math.max(0, Math.min(easedEnter, exitT));
    const slideOffset = (1 - easedEnter) * 10;

    // Crisp single-line standard caption size (36px at 720x1280 for default fontScale = 1.0)
    const refEdge = w > h ? Math.min(w, h) * 0.96 : Math.min(w, h);
    const scaled = Math.round(refEdge * 0.05 * cap.fontScale);
    const baseFontSize =
      cap.fontScale >= 0.85 ? Math.max(Math.round(refEdge * 0.044), scaled) : Math.max(20, scaled);
    const effectiveStyleForAnim = (cap.templateId || cap.style) as string;
    const isEditorialCap =
      effectiveStyleForAnim === 'editorial-news' ||
      effectiveStyleForAnim === 'alarabiya-news' ||
      (cap.style as string) === 'editorial-news' ||
      (cap.style as string) === 'alarabiya-news' ||
      cap.textTemplateId === 'cap-editorial-news-style';
    const normX = Math.max(0.08, Math.min(0.92, (cap.positionX ?? 50) / 100));
    const normY = Math.max(
      0.08,
      Math.min(0.9, (cap.positionY !== undefined ? cap.positionY : isEditorialCap ? 23 : 78) / 100)
    );
    const anchorX = normX * w;
    const anchorY = normY * h;
    const isRtl = /[\u0600-\u06FF]/.test(cap.text);
    const highlight = cap.highlightColor;
    // Never let a stale textTemplateId from another template hijack Editorial News Style
    const rawRichTemplate = getTextTemplateById(cap.textTemplateId);
    const richTemplate = isEditorialCap ? undefined : rawRichTemplate;
    const stylePresetMeta = CAPTION_STYLES.find((s) => s.id === effectiveStyleForAnim);
    const rawAnimId: TextAnimationId =
      cap.animationId || richTemplate?.defaultAnimation || stylePresetMeta?.defaultAnimation || 'none';
    const animId: TextAnimationId =
      isEditorialCap &&
      (!cap.animationId ||
        rawAnimId === 'none' ||
        rawAnimId === 'fade' ||
        rawAnimId === 'pop')
        ? 'news-ticker'
        : rawAnimId;
    const wordCountForAnim = cap.text.trim().split(/\s+/).filter(Boolean).length || 3;
    const anim =
      animId !== 'none'
        ? computeTextAnimation(
            animId,
            elapsed,
            remaining,
            cap.animationSpeed,
            w,
            h,
            Math.max(0.3, cap.end - cap.start),
            wordCountForAnim
          )
        : null;

    ctx.save();
    ctx.globalAlpha = anim ? Math.max(0, Math.min(1, anim.alpha)) : baseAlpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = isRtl ? 'rtl' : 'ltr';

    if (richTemplate) {
      const cx = anchorX + (anim ? anim.dx + anim.glitchOffset : 0);
      const cy = anchorY + (anim ? anim.dy : 0);
      const filterParts: string[] = [];
      if (anim && anim.blurPx > 0.2) filterParts.push(`blur(${anim.blurPx.toFixed(1)}px)`);
      if (anim && anim.flashAlpha && anim.flashAlpha > 0.02) {
        filterParts.push(`brightness(${(1 + anim.flashAlpha * 0.95).toFixed(2)})`);
      }
      if (filterParts.length && typeof ctx.filter === 'string') {
        ctx.filter = filterParts.join(' ');
      }
      if (anim && anim.glowBoost && anim.glowBoost > 0.05) {
        ctx.shadowColor = cap.highlightColor || richTemplate.highlightColor || '#E2C275';
        ctx.shadowBlur = Math.round(12 + anim.glowBoost * 22);
      }
      ctx.translate(cx, cy);
      if (anim) {
        if (anim.rotRad) ctx.rotate(anim.rotRad);
        ctx.scale(anim.scaleX, anim.scaleY);
        const clipProgress =
          animId === 'typewriter'
            ? anim.typewriterProgress
            : animId === 'word-reveal' && anim.wordRevealProgress !== undefined
              ? anim.wordRevealProgress
              : 1;
        if (clipProgress < 0.999) {
          const approxW = Math.min(w * 0.96, Math.max(w * 0.42, cap.text.length * baseFontSize * 0.62 + 80));
          const revealW = approxW * clipProgress;
          ctx.beginPath();
          if (isRtl) {
            ctx.rect(approxW / 2 - revealW, -h * 0.25, revealW + 12, h * 0.5);
          } else {
            ctx.rect(-approxW / 2 - 12, -h * 0.25, revealW + 12, h * 0.5);
          }
          ctx.clip();
        }
      }
      drawRichTextTemplate(ctx, cap, richTemplate, elapsed, w, h, baseFontSize, isRtl);
      ctx.restore();
      continue;
    }

    const effectiveStyle = cap.templateId || cap.style;
    const filterParts: string[] = [];
    if (anim && anim.blurPx > 0.2) filterParts.push(`blur(${anim.blurPx.toFixed(1)}px)`);
    if (anim && anim.flashAlpha && anim.flashAlpha > 0.02) {
      filterParts.push(`brightness(${(1 + anim.flashAlpha * 0.95).toFixed(2)})`);
    }
    if (filterParts.length && typeof ctx.filter === 'string') {
      ctx.filter = filterParts.join(' ');
    }
    if (anim && anim.glowBoost && anim.glowBoost > 0.05) {
      ctx.shadowColor = cap.highlightColor || stylePresetMeta?.defaultHighlight || '#E2C275';
      ctx.shadowBlur = Math.round(10 + anim.glowBoost * 24);
    }
    if (anim) {
      const cx = anchorX + anim.dx + anim.glitchOffset;
      const cy = anchorY + anim.dy;
      ctx.translate(cx, cy);
      if (anim.rotRad) ctx.rotate(anim.rotRad);
      ctx.scale(anim.scaleX, anim.scaleY);
      ctx.translate(-anchorX, -anchorY);
      const clipProgress =
        animId === 'typewriter'
          ? anim.typewriterProgress
          : animId === 'word-reveal' && anim.wordRevealProgress !== undefined
            ? anim.wordRevealProgress
            : 1;
      if (clipProgress < 0.999) {
        ctx.font = `800 ${baseFontSize}px "Cairo", "IBM Plex Sans Arabic", sans-serif`;
        const measuredW = Math.min(w * 0.94, Math.max(baseFontSize * 4, ctx.measureText(cap.text).width + baseFontSize * 1.4));
        const revealW = measuredW * clipProgress;
        const leftEdge = anchorX - measuredW / 2;
        const rightEdge = anchorX + measuredW / 2;
        ctx.beginPath();
        if (isRtl) {
          ctx.rect(rightEdge - revealW - 8, 0, revealW + 16, h);
        } else {
          ctx.rect(leftEdge - 8, 0, revealW + 16, h);
        }
        ctx.clip();
      }
    }
    const y = anchorY + (anim ? 0 : effectiveStyle === 'cinema' ? slideOffset : (1 - easedEnter) * 10);
    const x = anchorX;

    if (effectiveStyle === 'word-pop') {
      // Viral Two-Tier Word-Pop Style (no heavy box backdrop)
      ctx.save();
      ctx.translate(x, y);
      drawWordPopTwoTier(ctx, cap, elapsed, w, h, isRtl, cap.fontFamily || 'Cairo', highlight || '#F59E0B');
      ctx.restore();
    } else if (
      effectiveStyle === 'editorial-news' ||
      (effectiveStyle as string) === 'alarabiya-news' ||
      isEditorialCap
    ) {
      // Smart Editorial News Style (upper broadcast subtitle zone, 44px/48px/72px gradient blue)
      const upperSubtitleY = cap.positionY !== undefined ? y : Math.round(h * 0.23);
      ctx.save();
      ctx.translate(x, upperSubtitleY);
      drawEditorialNewsCaption(ctx, cap, w, h, isRtl, cap.fontFamily || 'Cairo', highlight);
      ctx.restore();
    } else if (effectiveStyle === 'bold-pop' || effectiveStyle === 'neon-green') {
      // Bold multi-line wrapped word-by-word highlight pill with crisp rgba(0,0,0,0.72) dark backdrop
      const isGreen = effectiveStyle === 'neon-green';
      const pillColor = highlight || (isGreen ? '#22C55E' : '#FACC15');
      const fontSize = Math.round(baseFontSize * 1.06);
      ctx.font = `900 ${fontSize}px "Cairo", "IBM Plex Sans Arabic", sans-serif`;
      const words = cap.text.trim().split(/\s+/).filter(Boolean);
      const totalDur = Math.max(0.2, cap.end - cap.start);
      const progress = Math.max(0, Math.min(0.999, elapsed / totalDur));
      const wordSlot = progress * Math.max(1, words.length);
      const activeIdx = Math.floor(wordSlot);
      const wordLocalT = wordSlot - activeIdx;
      const bounce =
        wordLocalT < 0.22
          ? 1 + (wordLocalT / 0.22) * 0.16
          : Math.max(1.04, 1.16 - ((wordLocalT - 0.22) / 0.45) * 0.12);

      const spaceW = ctx.measureText(' ').width * 1.32;
      const maxLineW = w * 0.86;
      const linesText = wrapCaptionLines(ctx, words.join(' '), maxLineW, 2);

      // Map each wrapped line back to its original word indices
      const wordLines: Array<Array<{ word: string; idx: number; width: number }>> = [];
      let wIdx = 0;
      for (const lt of linesText) {
        const lineWords = lt.split(/\s+/).filter(Boolean);
        const mapped = lineWords.map((word) => {
          const item = { word, idx: wIdx, width: ctx.measureText(word).width };
          wIdx++;
          return item;
        });
        wordLines.push(mapped);
      }

      const lineWidths = wordLines.map(
        (ln) =>
          ln.reduce((sum, it) => sum + it.width, 0) + spaceW * Math.max(0, ln.length - 1)
      );
      const widest = Math.max(...lineWidths, fontSize * 2);
      const fitScale = widest > maxLineW ? maxLineW / widest : 1;
      const lineStep = fontSize * 1.48;
      const padX = Math.round(fontSize * 0.65);
      const padY = Math.round(fontSize * 0.34);
      const boxW = Math.min(w * 0.94, widest * fitScale + padX * 2);
      const boxH = Math.round(wordLines.length * lineStep * fitScale + padY * 2);

      ctx.save();
      ctx.translate(x, y);

      // Soft rounded dark backdrop for razor-sharp readability over any bright video
      ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
      roundRect(ctx, -boxW / 2, -boxH / 2, boxW, boxH, Math.min(20, boxH * 0.32));
      ctx.fill();

      ctx.scale(fitScale, fitScale);
      ctx.direction = isRtl ? 'rtl' : 'ltr';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;

      wordLines.forEach((ln, lineIndex) => {
        const lineW = lineWidths[lineIndex];
        const lineY = (lineIndex - (wordLines.length - 1) / 2) * lineStep;
        let cursor = isRtl ? lineW / 2 : -lineW / 2;

        for (const item of ln) {
          const mw = item.width;
          const wordCenter = isRtl ? cursor - mw / 2 : cursor + mw / 2;
          if (item.idx === activeIdx) {
            ctx.save();
            ctx.translate(wordCenter, lineY);
            ctx.scale(bounce, bounce);
            ctx.shadowColor = pillColor;
            ctx.shadowBlur = Math.round(fontSize * 0.35);
            ctx.fillStyle = pillColor;
            roundRect(ctx, -mw / 2 - 10, -fontSize * 0.64, mw + 20, fontSize * 1.28, 12);
            ctx.fill();
            ctx.shadowBlur = 0;
            if (isGreen) {
              ctx.strokeStyle = '#000000';
              ctx.lineWidth = Math.max(3, Math.round(fontSize * 0.11));
              ctx.strokeText(item.word, 0, 1);
              ctx.fillStyle = cap.color || '#FFFFFF';
            } else {
              ctx.fillStyle = '#090A0F';
            }
            ctx.fillText(item.word, 0, 1);
            ctx.restore();
          } else {
            ctx.save();
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.92)';
            ctx.lineWidth = Math.max(3, Math.round(fontSize * 0.11));
            ctx.strokeText(item.word, wordCenter, lineY + 1);
            ctx.fillStyle =
              item.idx < activeIdx
                ? cap.color || '#FFFFFF'
                : cap.color && cap.color.toUpperCase() !== '#FFFFFF'
                  ? cap.color
                  : '#F8FAFC';
            ctx.fillText(item.word, wordCenter, lineY + 1);
            ctx.restore();
          }
          cursor = isRtl ? cursor - mw - spaceW : cursor + mw + spaceW;
        }
      });
      ctx.restore();
    } else if (effectiveStyle === 'neon-glow' || effectiveStyle === 'cyan-glow') {
      // Luminous stroke + vivid outer glow (Purple #A855F7 or Sky Cyan #0EA5E9)
      const isCyan = effectiveStyle === 'cyan-glow';
      const neonColor = highlight || (isCyan ? '#0EA5E9' : '#A855F7');
      const fontSize = Math.round(baseFontSize * 1.12);
      const popIn = 0.86 + 0.14 * easedEnter;
      const breath = 1 + Math.sin(elapsed * 5.2) * 0.018;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(popIn * breath, popIn * breath);
      ctx.font = `900 ${fontSize}px "Cairo", "IBM Plex Sans Arabic", sans-serif`;
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;

      if (isCyan) {
        // Glowing sky-blue highlight backdrop under crisp white text
        const m = ctx.measureText(cap.text);
        const boxW = Math.min(w * 0.9, m.width + fontSize * 0.95);
        const boxH = fontSize * 1.5;
        ctx.shadowColor = neonColor;
        ctx.shadowBlur = Math.round(fontSize * 0.65);
        ctx.fillStyle = neonColor;
        const prevAlpha = ctx.globalAlpha;
        ctx.globalAlpha = prevAlpha * 0.3;
        roundRect(ctx, -boxW / 2, -boxH / 2, boxW, boxH, 14);
        ctx.fill();
        ctx.globalAlpha = prevAlpha;
      }

      ctx.shadowColor = neonColor;
      ctx.shadowBlur = Math.round(fontSize * 0.8);
      ctx.strokeStyle = neonColor;
      ctx.lineWidth = Math.max(5, Math.round(fontSize * 0.16));
      ctx.strokeText(cap.text, 0, 0, w * 0.88);

      ctx.shadowBlur = Math.round(fontSize * 0.35);
      ctx.strokeStyle = neonColor;
      ctx.lineWidth = Math.max(2.5, Math.round(fontSize * 0.07));
      ctx.strokeText(cap.text, 0, 0, w * 0.88);

      ctx.shadowBlur = 0;
      ctx.fillStyle = cap.color || '#FFFFFF';
      ctx.fillText(cap.text, 0, 0, w * 0.88);
      ctx.restore();
    } else if (effectiveStyle === 'modern-pill') {
      // Black Capsule (#000000CC) rounded pill with pure white text
      const fontSize = Math.round(baseFontSize * 0.98);
      const pulse = 1 + Math.sin(elapsed * 4.0) * 0.018;
      const enterScale = 0.92 + 0.08 * easedEnter;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(pulse * enterScale, pulse * enterScale);
      ctx.font = `800 ${fontSize}px "Cairo", "IBM Plex Sans Arabic", sans-serif`;
      const metrics = ctx.measureText(cap.text);
      const padX = fontSize * 0.92;
      const boxW = Math.min(w * 0.9, metrics.width + padX * 2);
      const boxH = fontSize * 1.72;
      const radius = boxH / 2;

      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 6;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.80)';
      roundRect(ctx, -boxW / 2, -boxH / 2, boxW, boxH, radius);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.fillStyle = cap.color || '#FFFFFF';
      ctx.fillText(cap.text, 0, 1, w * 0.82);
      ctx.restore();
    } else if (effectiveStyle === 'white-pill') {
      // Crisp White Capsule (#FFFFFF) with luxury black text
      const fontSize = Math.round(baseFontSize * 0.98);
      const enterScale = 0.9 + 0.1 * easedEnter;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(enterScale, enterScale);
      ctx.font = `800 ${fontSize}px "Cairo", "IBM Plex Sans Arabic", sans-serif`;
      const metrics = ctx.measureText(cap.text);
      const padX = fontSize * 0.95;
      const boxW = Math.min(w * 0.9, metrics.width + padX * 2);
      const boxH = fontSize * 1.7;
      const radius = boxH / 2;

      ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
      ctx.shadowBlur = 20;
      ctx.shadowOffsetY = 6;
      ctx.fillStyle = '#FFFFFF';
      roundRect(ctx, -boxW / 2, -boxH / 2, boxW, boxH, radius);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.fillStyle =
        cap.color && cap.color.toUpperCase() !== '#FFFFFF' ? cap.color : '#090A0F';
      ctx.fillText(cap.text, 0, 1, w * 0.82);
      ctx.restore();
    } else if (effectiveStyle === 'luxury-gold') {
      // Metallic gold gradient (#FFF3C4 -> #E2C275 -> #B8862D) with deep black shadow
      const fontSize = Math.round(baseFontSize * 1.12);
      ctx.save();
      ctx.translate(x, y);
      ctx.font = `900 ${fontSize}px "Cairo", "IBM Plex Sans Arabic", sans-serif`;
      ctx.shadowColor = 'rgba(0, 0, 0, 0.95)';
      ctx.shadowBlur = 20;
      ctx.shadowOffsetY = 5;

      const grad = ctx.createLinearGradient(0, -fontSize * 0.7, 0, fontSize * 0.7);
      grad.addColorStop(0, '#FFF5C8');
      grad.addColorStop(0.5, highlight || '#E2C275');
      grad.addColorStop(1, '#A67C2E');

      const useCustomGoldColor =
        cap.color &&
        !['#FFFFFF', '#FFF3C4', '#FFF5C8', '#E2C275', '#FDE68A'].includes(
          cap.color.toUpperCase()
        );
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.72)';
      ctx.lineWidth = Math.max(3, Math.round(fontSize * 0.08));
      ctx.lineJoin = 'round';
      ctx.strokeText(cap.text, 0, 0, w * 0.9);
      ctx.fillStyle = useCustomGoldColor ? cap.color : grad;
      ctx.fillText(cap.text, 0, 0, w * 0.9);
      ctx.restore();
    } else if (effectiveStyle === 'breaking-red') {
      // Urgent Breaking Red (#EF4444) box with crisp bold white text
      const fontSize = Math.round(baseFontSize * 1.02);
      const enterScale = 0.88 + 0.12 * easedEnter;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(enterScale, enterScale);
      ctx.font = `900 ${fontSize}px "Cairo", "IBM Plex Sans Arabic", sans-serif`;
      const metrics = ctx.measureText(cap.text);
      const padX = fontSize * 0.78;
      const boxW = Math.min(w * 0.92, metrics.width + padX * 2);
      const boxH = fontSize * 1.62;

      ctx.shadowColor = 'rgba(239, 68, 68, 0.5)';
      ctx.shadowBlur = 18;
      ctx.fillStyle = '#EF4444';
      roundRect(ctx, -boxW / 2, -boxH / 2, boxW, boxH, 10);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.fillStyle = cap.color || '#FFFFFF';
      ctx.fillText(cap.text, 0, 1, w * 0.86);
      ctx.restore();
    } else if (effectiveStyle === 'bold-stroke') {
      // High-contrast crisp thick black outline (Stroke 4px+) with pure white text
      const fontSize = Math.round(baseFontSize * 1.14);
      ctx.save();
      ctx.translate(x, y);
      ctx.font = `900 ${fontSize}px "Cairo", "IBM Plex Sans Arabic", sans-serif`;
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;
      ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 3;
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = Math.max(8, Math.round(fontSize * 0.24));
      ctx.strokeText(cap.text, 0, 0, w * 0.9);
      ctx.shadowBlur = 0;
      ctx.fillStyle = cap.color || '#FFFFFF';
      ctx.fillText(cap.text, 0, 0, w * 0.9);
      ctx.restore();
    } else if (effectiveStyle === 'fire-gradient') {
      // Orange-to-Pink gradient pill with bold white text
      const fontSize = Math.round(baseFontSize * 1.0);
      const enterScale = 0.9 + 0.1 * easedEnter;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(enterScale, enterScale);
      ctx.font = `900 ${fontSize}px "Cairo", "IBM Plex Sans Arabic", sans-serif`;
      const metrics = ctx.measureText(cap.text);
      const padX = fontSize * 0.92;
      const boxW = Math.min(w * 0.92, metrics.width + padX * 2);
      const boxH = fontSize * 1.72;
      const radius = boxH / 2;

      const grad = ctx.createLinearGradient(-boxW / 2, 0, boxW / 2, 0);
      grad.addColorStop(0, '#F97316');
      grad.addColorStop(0.55, '#F43F5E');
      grad.addColorStop(1, '#EC4899');

      ctx.shadowColor = 'rgba(249, 115, 22, 0.45)';
      ctx.shadowBlur = 20;
      ctx.fillStyle = grad;
      roundRect(ctx, -boxW / 2, -boxH / 2, boxW, boxH, radius);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.fillStyle = cap.color || '#FFFFFF';
      ctx.fillText(cap.text, 0, 1, w * 0.84);
      ctx.restore();
    } else if (effectiveStyle === 'frosted-glass') {
      // Translucent frosted glass capsule with crisp thin white border
      const fontSize = Math.round(baseFontSize * 0.98);
      const enterScale = 0.92 + 0.08 * easedEnter;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(enterScale, enterScale);
      ctx.font = `800 ${fontSize}px "Cairo", "IBM Plex Sans Arabic", sans-serif`;
      const metrics = ctx.measureText(cap.text);
      const padX = fontSize * 0.92;
      const boxW = Math.min(w * 0.9, metrics.width + padX * 2);
      const boxH = fontSize * 1.7;
      const radius = boxH / 2;

      // Frosted translucent sheen gradient
      const glassGrad = ctx.createLinearGradient(0, -boxH / 2, 0, boxH / 2);
      glassGrad.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
      glassGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.14)');
      glassGrad.addColorStop(1, 'rgba(15, 23, 42, 0.34)');

      ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 6;
      ctx.fillStyle = glassGrad;
      roundRect(ctx, -boxW / 2, -boxH / 2, boxW, boxH, radius);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = cap.color || '#FFFFFF';
      ctx.fillText(cap.text, 0, 1, w * 0.82);
      ctx.restore();
    } else if (effectiveStyle === 'lower-third') {
      const fontSize = Math.round(baseFontSize * 0.98);
      ctx.font = `800 ${fontSize}px "Cairo", "IBM Plex Sans Arabic", sans-serif`;
      const lines = wrapCaptionLines(ctx, cap.text, w * 0.82, 2);
      const widest = Math.max(...lines.map((l) => ctx.measureText(l).width), fontSize * 2);
      const lineStep = fontSize * 1.38;
      const padX = Math.round(fontSize * 0.72);
      const padY = Math.round(fontSize * 0.34);
      const boxW = Math.min(w * 0.92, widest + padX * 2);
      const boxH = Math.round(lines.length * lineStep + padY * 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
      roundRect(ctx, x - boxW / 2, y - boxH / 2, boxW, boxH, 14);
      ctx.fill();
      ctx.fillStyle = highlight || '#E2C275';
      ctx.fillRect(x + boxW / 2 - 5, y - boxH / 2 + 8, 5, boxH - 16);
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.88)';
      ctx.lineWidth = Math.max(2.5, Math.round(fontSize * 0.09));
      ctx.fillStyle = cap.color || '#FFFFFF';
      lines.forEach((line, idx) => {
        const ly = y + (idx - (lines.length - 1) / 2) * lineStep + 1;
        ctx.strokeText(line, x - 4, ly, w * 0.84);
        ctx.fillText(line, x - 4, ly, w * 0.84);
      });
    } else if (effectiveStyle === 'minimal') {
      const fontSize = Math.round(baseFontSize * 0.98);
      ctx.font = `800 ${fontSize}px "Cairo", "IBM Plex Sans Arabic", sans-serif`;
      const lines = wrapCaptionLines(ctx, cap.text, w * 0.86, 2);
      const lineStep = fontSize * 1.36;
      ctx.lineJoin = 'round';
      ctx.shadowColor = 'rgba(0,0,0,0.88)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 2;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.92)';
      ctx.lineWidth = Math.max(3, Math.round(fontSize * 0.12));
      ctx.fillStyle = cap.color || '#FFFFFF';
      lines.forEach((line, idx) => {
        const ly = y + (idx - (lines.length - 1) / 2) * lineStep;
        ctx.strokeText(line, x, ly, w * 0.88);
        ctx.fillText(line, x, ly, w * 0.88);
      });
    } else {
      // Standard Crisp 36px Bold Caption: single wide centered line when <= 3 words, white #FFFFFF with soft black stroke & gentle shadow
      const fontSize = Math.round(baseFontSize * 1.0);
      const wordCount = cap.text.trim().split(/\s+/).filter(Boolean).length;
      ctx.save();
      ctx.translate(x, y);
      ctx.font = `800 ${fontSize}px "Cairo", "IBM Plex Sans Arabic", sans-serif`;
      const maxLineW = w * 0.9;
      const lines =
        wordCount <= 3 ? [cap.text.trim()] : wrapCaptionLines(ctx, cap.text, maxLineW, 2);
      const widest = Math.max(...lines.map((l) => ctx.measureText(l).width), fontSize * 2);
      const fitScale = widest > maxLineW ? maxLineW / widest : 1;
      const lineStep = fontSize * 1.38;

      ctx.scale(fitScale, fitScale);
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;
      ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
      ctx.shadowBlur = Math.round(fontSize * 0.24);
      ctx.shadowOffsetY = Math.max(2, Math.round(fontSize * 0.055));
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.88)';
      ctx.lineWidth = Math.max(2, Math.round(fontSize * 0.08));
      ctx.fillStyle = cap.color || '#FFFFFF';
      lines.forEach((line, idx) => {
        const ly = (idx - (lines.length - 1) / 2) * lineStep;
        ctx.strokeText(line, 0, ly);
        ctx.fillText(line, 0, ly);
      });
      ctx.restore();
    }

    ctx.restore();
  }
}

function drawSafeZoneOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  mode: SafeZoneMode,
  label?: string
) {
  if (mode === 'none') return;
  ctx.save();
  ctx.strokeStyle = 'rgba(229, 152, 56, 0.65)';
  ctx.fillStyle = 'rgba(13, 17, 23, 0.36)';
  ctx.setLineDash([6, 6]);
  ctx.lineWidth = 1.5;

  if (mode === 'broadcast') {
    const mx = w * 0.1;
    const my = h * 0.1;
    ctx.strokeRect(mx, my, w - mx * 2, h - my * 2);
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = 'rgba(230, 237, 243, 0.35)';
    ctx.strokeRect(w * 0.05, h * 0.05, w * 0.9, h * 0.9);
  } else {
    // Social vertical overlays (Reels / TikTok / Shorts)
    const topBand = mode === 'tiktok' ? h * 0.13 : h * 0.11;
    const bottomBand = mode === 'reels' ? h * 0.22 : h * 0.24;
    const sideRail = w * 0.15;

    ctx.fillRect(0, 0, w, topBand);
    ctx.fillRect(0, h - bottomBand, w, bottomBand);
    ctx.fillRect(w - sideRail, topBand, sideRail, h - topBand - bottomBand);
    ctx.strokeRect(w * 0.05, topBand, w - sideRail - w * 0.05, h - topBand - bottomBand);
  }

  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(229, 152, 56, 0.95)';
  ctx.font = '600 12px "IBM Plex Sans Arabic", "JetBrains Mono", sans-serif';
  const displayLabel =
    label ||
    (mode === 'broadcast' ? 'Action / Title Safe' : `${mode.toUpperCase()} Safe Area`);
  ctx.direction = /[\u0600-\u06FF]/.test(displayLabel) ? 'rtl' : 'ltr';
  ctx.textAlign = ctx.direction === 'rtl' ? 'right' : 'left';
  ctx.fillText(displayLabel, ctx.direction === 'rtl' ? w - 16 : 16, 22);
  ctx.restore();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawFramePass(
  ctx: CanvasRenderingContext2D,
  project: ProjectState,
  time: number,
  w: number,
  h: number,
  mediaMap: Map<string, HTMLImageElement | HTMLVideoElement>,
  applyGrade: boolean,
  fastPlayback = false
) {
  ctx.fillStyle = '#090A0F';
  ctx.fillRect(0, 0, w, h);

  const sorted = [...project.clips]
    .filter((c) => (c.track ?? 1) === 1)
    .sort((a, b) => a.start - b.start);
  const currentIdx = sorted.findIndex((c) => time >= c.start && time < c.start + c.duration);
  const activeClip = currentIdx >= 0 ? sorted[currentIdx] : null;

  if (activeClip) {
    let media =
      mediaMap.get(activeClip.id) ||
      mediaMap.get(activeClip.src) ||
      (activeClip.sourceUrl ? mediaMap.get(activeClip.sourceUrl) : undefined) ||
      (activeClip.mediaId ? mediaMap.get(activeClip.mediaId) : undefined);

    // Self-heal media element from projectMediaStore if missing or detached
    if (!media) {
      const mediaEntry = resolveClipMediaEntry(activeClip) || getLatestMasterVideo();
      if (mediaEntry?.element) {
        media = mediaEntry.element;
      } else if (mediaEntry?.blobUrl || activeClip.src) {
        const fallbackSrc = mediaEntry?.blobUrl || activeClip.src;
        if (activeClip.kind === 'video') {
          const vid = document.createElement('video');
          if (!fallbackSrc.startsWith('data:')) vid.crossOrigin = 'anonymous';
          vid.playsInline = true;
          vid.preload = 'auto';
          vid.src = fallbackSrc;
          media = vid;
        } else {
          const img = new Image();
          img.src = fallbackSrc;
          media = img;
        }
      }
      if (media) {
        mediaMap.set(activeClip.id, media);
        if (activeClip.src) mediaMap.set(activeClip.src, media);
        if (activeClip.mediaId) mediaMap.set(activeClip.mediaId, media);
      }
    }

    // Verify video element source and keep playing state synchronized
    if (media instanceof HTMLVideoElement) {
      const masterVid = getLatestMasterVideo();
      const resolvedClipSrc =
        resolveClipSourceUrl(activeClip) ||
        activeClip.src ||
        masterVid?.blobUrl ||
        '';

      const currentSrcAttr = media.getAttribute('src') || '';
      if ((!currentSrcAttr || !media.src || media.error) && resolvedClipSrc) {
        if (!resolvedClipSrc.startsWith('data:')) media.crossOrigin = 'anonymous';
        media.playsInline = true;
        media.preload = 'auto';
        media.src = resolvedClipSrc;
        try {
          media.load();
        } catch {}
      }

      if (fastPlayback && media.paused && !media.ended) {
        media.play().catch(() => {});
      }
    }

    if (!media) {
      ctx.fillStyle = '#141921';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#8B949E';
      ctx.font = '500 16px "IBM Plex Sans Arabic", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(activeClip.name, w / 2, h / 2);
    } else {
      const prevClip = currentIdx > 0 ? sorted[currentIdx - 1] : null;
      const elapsedInClip = time - activeClip.start;
      const trDur = Math.max(0.1, Math.min(activeClip.transitionDuration, activeClip.duration * 0.48));
      const inTransition =
        activeClip.transitionIn !== 'none' && elapsedInClip < trDur && elapsedInClip >= 0;

      const wordPopZoom = computeWordPopZoom(project, time);
      const editorialSlowZoom = computeEditorialSlowZoom(project, activeClip, time);
      const combinedZoom = Number((wordPopZoom * editorialSlowZoom).toFixed(4));
      const currentCanvas = renderClipToOffscreen(
        activeClip,
        media,
        w,
        h,
        time,
        applyGrade,
        0,
        fastPlayback,
        combinedZoom
      );

      if (inTransition && prevClip) {
        const t = Math.max(0, Math.min(1, elapsedInClip / trDur));
        const prevMedia =
          mediaMap.get(prevClip.id) ||
          mediaMap.get(prevClip.src) ||
          (prevClip.sourceUrl ? mediaMap.get(prevClip.sourceUrl) : undefined) ||
          (prevClip.mediaId ? mediaMap.get(prevClip.mediaId) : undefined);
        const sameLiveVideo =
          fastPlayback &&
          prevClip.kind === 'video' &&
          activeClip.kind === 'video' &&
          prevClip.src === activeClip.src &&
          prevMedia === media;
        const prevCanvas = sameLiveVideo
          ? currentCanvas
          : prevMedia
            ? renderClipToOffscreen(
                prevClip,
                prevMedia,
                w,
                h,
                prevClip.start + prevClip.duration - 0.02,
                applyGrade,
                1,
                fastPlayback
              )
            : null;

        if (prevCanvas) {
          ctx.drawImage(prevCanvas, 0, 0, w, h);
        }

        ctx.save();
        const eased = 1 - Math.pow(1 - t, 3);
        const tr = activeClip.transitionIn;
        if (tr === 'crossfade') {
          ctx.globalAlpha = eased * activeClip.opacity;
          ctx.globalCompositeOperation = applyGrade ? activeClip.blendMode : 'source-over';
          ctx.drawImage(currentCanvas, 0, 0, w, h);
        } else if (tr === 'dip-black') {
          ctx.fillStyle = '#000000';
          if (t < 0.5) {
            ctx.globalAlpha = t * 2;
            ctx.fillRect(0, 0, w, h);
          } else {
            ctx.drawImage(currentCanvas, 0, 0, w, h);
            ctx.globalAlpha = (1 - t) * 2;
            ctx.fillRect(0, 0, w, h);
          }
        } else if (tr === 'dip-white') {
          ctx.fillStyle = '#FFFFFF';
          if (t < 0.5) {
            ctx.globalAlpha = Math.min(0.95, t * 2.1);
            ctx.fillRect(0, 0, w, h);
          } else {
            ctx.drawImage(currentCanvas, 0, 0, w, h);
            ctx.globalAlpha = Math.min(0.95, (1 - t) * 2.1);
            ctx.fillRect(0, 0, w, h);
          }
        } else if (tr === 'wipe-right') {
          ctx.beginPath();
          ctx.rect(0, 0, w * eased, h);
          ctx.clip();
          ctx.drawImage(currentCanvas, 0, 0, w, h);
        } else if (tr === 'wipe-left') {
          ctx.beginPath();
          ctx.rect(w * (1 - eased), 0, w * eased, h);
          ctx.clip();
          ctx.drawImage(currentCanvas, 0, 0, w, h);
        } else if (tr === 'wipe-up') {
          ctx.beginPath();
          ctx.rect(0, h * (1 - eased), w, h * eased);
          ctx.clip();
          ctx.drawImage(currentCanvas, 0, 0, w, h);
        } else if (tr === 'wipe-down') {
          ctx.beginPath();
          ctx.rect(0, 0, w, h * eased);
          ctx.clip();
          ctx.drawImage(currentCanvas, 0, 0, w, h);
        } else if (tr === 'iris-circle') {
          const maxR = Math.hypot(w, h) * 0.55;
          ctx.beginPath();
          ctx.arc(w / 2, h / 2, maxR * eased, 0, Math.PI * 2);
          ctx.clip();
          ctx.drawImage(currentCanvas, 0, 0, w, h);
        } else if (tr === 'zoom-in') {
          const z = 1.48 - 0.48 * eased;
          ctx.globalAlpha = Math.min(1, t * 1.4);
          ctx.translate(w / 2, h / 2);
          ctx.scale(z, z);
          ctx.drawImage(currentCanvas, -w / 2, -h / 2, w, h);
        } else if (tr === 'zoom-out') {
          const z = 0.58 + 0.42 * eased;
          ctx.globalAlpha = Math.min(1, t * 1.4);
          ctx.translate(w / 2, h / 2);
          ctx.scale(z, z);
          ctx.drawImage(currentCanvas, -w / 2, -h / 2, w, h);
        } else if (tr === 'slide-left') {
          if (prevCanvas) ctx.drawImage(prevCanvas, -eased * w, 0, w, h);
          ctx.drawImage(currentCanvas, (1 - eased) * w, 0, w, h);
        } else if (tr === 'slide-right') {
          if (prevCanvas) ctx.drawImage(prevCanvas, eased * w, 0, w, h);
          ctx.drawImage(currentCanvas, -(1 - eased) * w, 0, w, h);
        } else if (tr === 'whip-right' || tr === 'whip-left') {
          const dir = tr === 'whip-right' ? 1 : -1;
          const blurAmt = Math.sin(t * Math.PI) * (fastPlayback ? 6 : 14);
          if (blurAmt > 0.5 && typeof ctx.filter === 'string') {
            ctx.filter = `blur(${blurAmt.toFixed(1)}px)`;
          }
          if (prevCanvas) ctx.drawImage(prevCanvas, dir * eased * w, 0, w, h);
          ctx.drawImage(currentCanvas, -dir * (1 - eased) * w, 0, w, h);
        } else if (tr === 'whip-up' || tr === 'whip-down') {
          const dir = tr === 'whip-up' ? -1 : 1;
          const blurAmt = Math.sin(t * Math.PI) * (fastPlayback ? 6 : 14);
          if (blurAmt > 0.5 && typeof ctx.filter === 'string') {
            ctx.filter = `blur(${blurAmt.toFixed(1)}px)`;
          }
          if (prevCanvas) ctx.drawImage(prevCanvas, 0, dir * eased * h, w, h);
          ctx.drawImage(currentCanvas, 0, -dir * (1 - eased) * h, w, h);
        } else if (tr === 'spin-cw') {
          const angle = (1 - eased) * Math.PI * 0.9;
          const sc = 0.65 + 0.35 * eased;
          ctx.globalAlpha = Math.min(1, t * 1.45);
          ctx.translate(w / 2, h / 2);
          ctx.rotate(angle);
          ctx.scale(sc, sc);
          ctx.drawImage(currentCanvas, -w / 2, -h / 2, w, h);
        } else if (tr === 'glitch') {
          ctx.drawImage(t < 0.5 && prevCanvas ? prevCanvas : currentCanvas, 0, 0, w, h);
          const slices = 7;
          const sliceH = h / slices;
          for (let s = 0; s < slices; s++) {
            const jitter = Math.sin(t * 62 + s * 3.7) * w * 0.08 * Math.sin(t * Math.PI);
            const src = (s + Math.floor(t * 10)) % 2 === 0 ? currentCanvas : prevCanvas || currentCanvas;
            ctx.drawImage(src, 0, s * sliceH, w, sliceH, jitter, s * sliceH, w, sliceH);
          }
          ctx.globalAlpha = Math.sin(t * Math.PI) * 0.16;
          ctx.fillStyle = t < 0.5 ? '#06B6D4' : '#EC4899';
          ctx.fillRect(0, 0, w, h);
        } else if (tr === 'rgb-split') {
          const shift = Math.sin(t * Math.PI) * w * 0.035;
          ctx.globalAlpha = eased;
          ctx.drawImage(currentCanvas, 0, 0, w, h);
          ctx.globalCompositeOperation = 'screen';
          ctx.globalAlpha = Math.sin(t * Math.PI) * 0.55;
          ctx.drawImage(currentCanvas, shift, 0, w, h);
          ctx.fillStyle = 'rgba(239,68,68,0.22)';
          ctx.fillRect(shift, 0, w, h);
          ctx.fillStyle = 'rgba(6,182,212,0.22)';
          ctx.fillRect(-shift, 0, w, h);
        } else if (tr === 'split-h') {
          ctx.drawImage(currentCanvas, 0, 0, w, h);
          if (prevCanvas) {
            const half = h / 2;
            const off = eased * half;
            ctx.drawImage(prevCanvas, 0, 0, w, half, 0, -off, w, half);
            ctx.drawImage(prevCanvas, 0, half, w, half, 0, half + off, w, half);
          }
        } else if (tr === 'split-v') {
          ctx.drawImage(currentCanvas, 0, 0, w, h);
          if (prevCanvas) {
            const half = w / 2;
            const off = eased * half;
            ctx.drawImage(prevCanvas, 0, 0, half, h, -off, 0, half, h);
            ctx.drawImage(prevCanvas, half, 0, half, h, half + off, 0, half, h);
          }
        } else if (tr === 'ripple') {
          const bands = 14;
          const bH = h / bands;
          const amp = Math.sin(t * Math.PI) * w * 0.045;
          ctx.globalAlpha = eased;
          for (let b = 0; b < bands; b++) {
            const off = Math.sin(b * 0.8 + t * 14) * amp;
            ctx.drawImage(currentCanvas, 0, b * bH, w, bH, off, b * bH, w, bH);
          }
        } else if (tr === 'pixelate') {
          const block = Math.max(1, Math.round(Math.sin(t * Math.PI) * 28));
          const pCanvas = t < 0.5 && prevCanvas ? prevCanvas : currentCanvas;
          if (block > 1) {
            const sw = Math.max(8, Math.round(w / block));
            const sh = Math.max(8, Math.round(h / block));
            const tiny = getOffscreen(6, sw, sh);
            const tCtx = tiny.getContext('2d');
            if (tCtx) {
              tCtx.imageSmoothingEnabled = true;
              tCtx.drawImage(pCanvas, 0, 0, sw, sh);
              ctx.imageSmoothingEnabled = false;
              ctx.drawImage(tiny, 0, 0, sw, sh, 0, 0, w, h);
              ctx.imageSmoothingEnabled = true;
            }
          } else {
            ctx.drawImage(pCanvas, 0, 0, w, h);
          }
        } else if (tr === 'light-leak') {
          ctx.globalAlpha = eased;
          ctx.drawImage(currentCanvas, 0, 0, w, h);
          const leak = Math.sin(t * Math.PI);
          const g = ctx.createRadialGradient(w * (0.2 + 0.6 * t), h * 0.45, 0, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
          g.addColorStop(0, `rgba(255, 224, 150, ${(leak * 0.85).toFixed(3)})`);
          g.addColorStop(0.45, `rgba(249, 115, 22, ${(leak * 0.55).toFixed(3)})`);
          g.addColorStop(1, 'rgba(239, 68, 68, 0)');
          ctx.globalCompositeOperation = 'screen';
          ctx.globalAlpha = 1;
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, w, h);
        } else if (tr === 'motion-blur') {
          const b = Math.sin(t * Math.PI) * (fastPlayback ? 7 : 18);
          if (b > 0.5 && typeof ctx.filter === 'string') {
            ctx.filter = `blur(${b.toFixed(1)}px)`;
          }
          ctx.globalAlpha = eased;
          const sc = 1.08 - 0.08 * eased;
          ctx.translate(w / 2, h / 2);
          ctx.scale(sc, sc);
          ctx.drawImage(currentCanvas, -w / 2, -h / 2, w, h);
        } else if (tr === 'cinema-bars') {
          ctx.drawImage(t < 0.5 && prevCanvas ? prevCanvas : currentCanvas, 0, 0, w, h);
          const close = Math.sin(t * Math.PI);
          const barH = (h / 2) * close * 1.04;
          ctx.fillStyle = '#050608';
          ctx.fillRect(0, 0, w, barH);
          ctx.fillRect(0, h - barH, w, barH);
        } else if (tr === 'golden-fade') {
          ctx.globalAlpha = eased;
          ctx.drawImage(currentCanvas, 0, 0, w, h);
          const glow = Math.sin(t * Math.PI);
          ctx.fillStyle = `rgba(226, 194, 117, ${(glow * 0.65).toFixed(3)})`;
          ctx.globalAlpha = 1;
          ctx.fillRect(0, 0, w, h);
        } else if (tr === 'flash-burst') {
          const z = 1.25 - 0.25 * eased;
          ctx.translate(w / 2, h / 2);
          ctx.scale(z, z);
          ctx.drawImage(t < 0.45 && prevCanvas ? prevCanvas : currentCanvas, -w / 2, -h / 2, w, h);
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          const f = Math.pow(Math.sin(t * Math.PI), 1.6);
          ctx.fillStyle = `rgba(255, 255, 255, ${(f * 0.92).toFixed(3)})`;
          ctx.fillRect(0, 0, w, h);
        } else if (tr === 'film-burn') {
          ctx.drawImage(t < 0.5 && prevCanvas ? prevCanvas : currentCanvas, 0, 0, w, h);
          const burn = Math.sin(t * Math.PI);
          ctx.globalCompositeOperation = 'screen';
          const gx = ctx.createRadialGradient(w * (0.15 + t * 0.7), h * 0.35, 0, w * 0.5, h * 0.5, Math.max(w, h) * 0.85);
          gx.addColorStop(0, `rgba(255, 240, 180, ${(burn * 0.95).toFixed(3)})`);
          gx.addColorStop(0.32, `rgba(251, 146, 60, ${(burn * 0.82).toFixed(3)})`);
          gx.addColorStop(0.65, `rgba(220, 38, 38, ${(burn * 0.58).toFixed(3)})`);
          gx.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = gx;
          ctx.fillRect(0, 0, w, h);
        } else if (tr === 'cinema-bars-v') {
          ctx.drawImage(t < 0.5 && prevCanvas ? prevCanvas : currentCanvas, 0, 0, w, h);
          const close = Math.sin(t * Math.PI);
          const barW = (w / 2) * close * 1.04;
          ctx.fillStyle = '#050608';
          ctx.fillRect(0, 0, barW, h);
          ctx.fillRect(w - barW, 0, barW, h);
        } else if (tr === 'lens-blur') {
          const b = Math.sin(t * Math.PI) * (fastPlayback ? 8 : 26);
          if (b > 0.4 && typeof ctx.filter === 'string') {
            ctx.filter = `blur(${b.toFixed(1)}px)`;
          }
          if (prevCanvas) {
            ctx.globalAlpha = 1 - eased;
            ctx.drawImage(prevCanvas, 0, 0, w, h);
          }
          ctx.globalAlpha = eased;
          ctx.drawImage(currentCanvas, 0, 0, w, h);
        } else if (tr === 'camera-flash') {
          ctx.drawImage(t < 0.35 && prevCanvas ? prevCanvas : currentCanvas, 0, 0, w, h);
          const f = t < 0.25 ? t / 0.25 : Math.max(0, 1 - (t - 0.25) / 0.75);
          ctx.fillStyle = `rgba(255, 252, 240, ${(Math.pow(f, 0.85) * 0.96).toFixed(3)})`;
          ctx.fillRect(0, 0, w, h);
        } else if (tr === 'whip-zoom-in') {
          const blurAmt = Math.sin(t * Math.PI) * (fastPlayback ? 7 : 18);
          if (blurAmt > 0.5 && typeof ctx.filter === 'string') {
            ctx.filter = `blur(${blurAmt.toFixed(1)}px)`;
          }
          if (prevCanvas && t < 0.55) {
            const outZ = 1 + t * 1.85;
            ctx.save();
            ctx.globalAlpha = 1 - eased;
            ctx.translate(w / 2, h / 2);
            ctx.scale(outZ, outZ);
            ctx.drawImage(prevCanvas, -w / 2, -h / 2, w, h);
            ctx.restore();
          }
          const inZ = 0.55 + 0.45 * eased;
          ctx.save();
          ctx.globalAlpha = eased;
          ctx.translate(w / 2, h / 2);
          ctx.scale(inZ, inZ);
          ctx.drawImage(currentCanvas, -w / 2, -h / 2, w, h);
          ctx.restore();
        } else if (tr === 'whip-zoom-out') {
          const blurAmt = Math.sin(t * Math.PI) * (fastPlayback ? 7 : 18);
          if (blurAmt > 0.5 && typeof ctx.filter === 'string') {
            ctx.filter = `blur(${blurAmt.toFixed(1)}px)`;
          }
          if (prevCanvas && t < 0.55) {
            const outZ = Math.max(0.35, 1 - t * 0.9);
            ctx.save();
            ctx.globalAlpha = 1 - eased;
            ctx.translate(w / 2, h / 2);
            ctx.scale(outZ, outZ);
            ctx.drawImage(prevCanvas, -w / 2, -h / 2, w, h);
            ctx.restore();
          }
          const inZ = 1.9 - 0.9 * eased;
          ctx.save();
          ctx.globalAlpha = eased;
          ctx.translate(w / 2, h / 2);
          ctx.scale(inZ, inZ);
          ctx.drawImage(currentCanvas, -w / 2, -h / 2, w, h);
          ctx.restore();
        } else if (tr === 'spin-3d') {
          const angle = (1 - eased) * Math.PI * 1.35;
          const squeeze = Math.max(0.18, Math.abs(Math.cos((1 - eased) * Math.PI * 0.5)));
          const sc = 0.6 + 0.4 * eased;
          ctx.globalAlpha = Math.min(1, t * 1.45);
          ctx.translate(w / 2, h / 2);
          ctx.rotate(angle);
          ctx.scale(sc * squeeze, sc);
          ctx.drawImage(currentCanvas, -w / 2, -h / 2, w, h);
        } else if (tr === 'impact-shake') {
          const env = Math.pow(1 - t, 1.8);
          const sx = Math.sin(t * 58) * w * 0.045 * env;
          const sy = Math.cos(t * 47) * h * 0.035 * env;
          const z = 1.09 + env * 0.14;
          ctx.translate(w / 2 + sx, h / 2 + sy);
          ctx.scale(z, z);
          ctx.drawImage(t < 0.2 && prevCanvas ? prevCanvas : currentCanvas, -w / 2, -h / 2, w, h);
        } else if (tr === 'cyber-slice') {
          ctx.drawImage(prevCanvas || currentCanvas, 0, 0, w, h);
          const slices = 12;
          const sH = h / slices;
          for (let i = 0; i < slices; i++) {
            const delay = (i % 3) * 0.12 + (i / slices) * 0.22;
            const localT = Math.max(0, Math.min(1, (t - delay) / 0.58));
            const slide = (i % 2 === 0 ? -1 : 1) * (1 - localT) * w;
            ctx.drawImage(currentCanvas, 0, i * sH, w, sH, slide, i * sH, w, sH);
          }
          ctx.globalAlpha = Math.sin(t * Math.PI) * 0.22;
          ctx.fillStyle = '#22D3EE';
          ctx.fillRect(0, 0, w, 3);
        } else if (tr === 'vhs-scanline') {
          const base = t < 0.5 && prevCanvas ? prevCanvas : currentCanvas;
          const jitterX = Math.sin(t * 80) * w * 0.015 * Math.sin(t * Math.PI);
          ctx.drawImage(base, jitterX, 0, w, h);
          // Moving horizontal VHS noise band
          const bandY = (t * h * 1.25) % h;
          ctx.fillStyle = `rgba(255,255,255,${(Math.sin(t * Math.PI) * 0.25).toFixed(3)})`;
          ctx.fillRect(0, bandY, w, Math.max(6, h * 0.035));
          // Subtle horizontal scanlines
          ctx.fillStyle = `rgba(0,0,0,${(Math.sin(t * Math.PI) * 0.28).toFixed(3)})`;
          for (let y = 0; y < h; y += 6) {
            ctx.fillRect(0, y, w, 2);
          }
        } else if (tr === 'mirror-kaleido') {
          const p = Math.sin(t * Math.PI);
          const src = t < 0.5 && prevCanvas ? prevCanvas : currentCanvas;
          const halfW = w / 2;
          const halfH = h / 2;
          if (p > 0.15) {
            ctx.save();
            // 4 mirrored quadrants meeting smoothly at center
            ctx.drawImage(src, 0, 0, halfW, halfH, 0, 0, halfW, halfH);
            ctx.save();
            ctx.translate(w, 0);
            ctx.scale(-1, 1);
            ctx.drawImage(src, 0, 0, halfW, halfH, 0, 0, halfW, halfH);
            ctx.restore();
            ctx.save();
            ctx.translate(0, h);
            ctx.scale(1, -1);
            ctx.drawImage(src, 0, 0, halfW, halfH, 0, 0, halfW, halfH);
            ctx.restore();
            ctx.save();
            ctx.translate(w, h);
            ctx.scale(-1, -1);
            ctx.drawImage(src, 0, 0, halfW, halfH, 0, 0, halfW, halfH);
            ctx.restore();
            ctx.globalAlpha = 1 - p;
            ctx.drawImage(src, 0, 0, w, h);
            ctx.restore();
          } else {
            ctx.drawImage(src, 0, 0, w, h);
          }
        } else if (tr === 'diamond-wipe') {
          const rx = w * 0.78 * eased;
          const ry = h * 0.78 * eased;
          ctx.beginPath();
          ctx.moveTo(w / 2, h / 2 - ry);
          ctx.lineTo(w / 2 + rx, h / 2);
          ctx.lineTo(w / 2, h / 2 + ry);
          ctx.lineTo(w / 2 - rx, h / 2);
          ctx.closePath();
          ctx.clip();
          ctx.drawImage(currentCanvas, 0, 0, w, h);
        } else if (tr === 'venetian-blinds') {
          const slats = 8;
          const sH = h / slats;
          ctx.beginPath();
          for (let i = 0; i < slats; i++) {
            const revealH = sH * Math.min(1, eased * 1.15);
            ctx.rect(0, i * sH, w, revealH);
          }
          ctx.clip();
          ctx.drawImage(currentCanvas, 0, 0, w, h);
        } else if (tr === 'page-flip-3d') {
          ctx.drawImage(currentCanvas, 0, 0, w, h);
          if (prevCanvas && t < 0.99) {
            const flipScaleX = Math.max(0.02, 1 - eased);
            ctx.save();
            ctx.translate(0, 0);
            ctx.scale(flipScaleX, 1);
            ctx.drawImage(prevCanvas, 0, 0, w, h);
            // Realistic fold shadow gradient along right turning edge
            const sh = ctx.createLinearGradient(w * 0.7, 0, w, 0);
            sh.addColorStop(0, 'rgba(0,0,0,0)');
            sh.addColorStop(1, `rgba(0,0,0,${(eased * 0.65).toFixed(3)})`);
            ctx.fillStyle = sh;
            ctx.fillRect(0, 0, w, h);
            ctx.restore();
          }
        } else if (tr === 'fisheye-warp') {
          const bulge = Math.sin(t * Math.PI);
          const sc = 1 + bulge * 0.34;
          const src = t < 0.5 && prevCanvas ? prevCanvas : currentCanvas;
          const slices = 16;
          const sH = h / slices;
          for (let i = 0; i < slices; i++) {
            const normY = (i / (slices - 1)) * 2 - 1;
            const curve = 1 + (1 - normY * normY) * bulge * 0.28;
            const drawW = w * curve;
            const dx = (w - drawW) / 2;
            ctx.drawImage(src, 0, i * sH, w, sH, dx, i * sH - (sc - 1) * h * 0.08, drawW, sH * (1 + bulge * 0.04));
          }
        } else if (tr === 'swirl-vortex') {
          const p = Math.sin(t * Math.PI);
          const src = t < 0.5 && prevCanvas ? prevCanvas : currentCanvas;
          const rings = 6;
          const maxR = Math.hypot(w, h) * 0.58;
          for (let r = rings; r >= 1; r--) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(w / 2, h / 2, (r / rings) * maxR, 0, Math.PI * 2);
            ctx.clip();
            ctx.translate(w / 2, h / 2);
            ctx.rotate(((rings - r + 1) / rings) * p * 1.15);
            const z = 1 + p * 0.12;
            ctx.scale(z, z);
            ctx.drawImage(src, -w / 2, -h / 2, w, h);
            ctx.restore();
          }
        } else if (tr === 'elastic-stretch') {
          const bounce = Math.sin(t * Math.PI);
          const stretchX = 1 + bounce * 0.65;
          const squashY = Math.max(0.55, 1 - bounce * 0.28);
          const offsetX = (1 - eased) * w * 0.32;
          ctx.translate(w / 2 + offsetX, h / 2);
          ctx.scale(stretchX, squashY);
          ctx.globalAlpha = Math.min(1, eased * 1.25);
          ctx.drawImage(currentCanvas, -w / 2, -h / 2, w, h);
        } else {
          ctx.globalAlpha = eased * activeClip.opacity;
          ctx.drawImage(currentCanvas, 0, 0, w, h);
        }
        ctx.restore();
      } else {
        ctx.save();
        ctx.globalAlpha = activeClip.opacity;
        ctx.globalCompositeOperation = applyGrade ? activeClip.blendMode : 'source-over';
        ctx.drawImage(currentCanvas, 0, 0, w, h);
        ctx.restore();
      }
    }
  }

  // Secondary Overlay / B-Roll Video & Image Track (Track 2)
  if (project.secondaryVideoEnabled !== false && project.secondaryVideoVisible !== false) {
    const overlayClips = project.clips
      .filter((c) => c.track === 2 && time >= c.start && time < c.start + c.duration)
      .sort((a, b) => a.start - b.start);

    for (let idx = 0; idx < overlayClips.length; idx++) {
      const overlay = overlayClips[idx];
      const oMedia =
        mediaMap.get(overlay.id) ||
        mediaMap.get(overlay.src) ||
        (overlay.sourceUrl ? mediaMap.get(overlay.sourceUrl) : undefined) ||
        (overlay.mediaId ? mediaMap.get(overlay.mediaId) : undefined);
      if (!oMedia) continue;
      const oCanvas = renderClipToOffscreen(overlay, oMedia, w, h, time, applyGrade, 2 + (idx % 2), fastPlayback);
      ctx.save();
      ctx.globalAlpha = overlay.opacity;
      ctx.globalCompositeOperation = applyGrade ? overlay.blendMode : 'source-over';
      ctx.drawImage(oCanvas, 0, 0, w, h);
      ctx.restore();
    }
  }
}

export function renderProjectFrame(
  ctx: CanvasRenderingContext2D,
  project: ProjectState,
  time: number,
  options: RenderOptions
) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;

  // Clean empty project state
  if (project.clips.length === 0) {
    ctx.save();
    ctx.fillStyle = '#14171D';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(180, 194, 214, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.strokeRect(20, 20, w - 40, h - 40);
    ctx.setLineDash([]);
    if (options.emptyStateText) {
      ctx.fillStyle = '#98A3B3';
      ctx.font = '600 18px "IBM Plex Sans Arabic", "Manrope", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.direction = /[\u0600-\u06FF]/.test(options.emptyStateText) ? 'rtl' : 'ltr';
      ctx.fillText(options.emptyStateText, w / 2, h / 2 - 22);
    }
    ctx.restore();
    drawCaptions(ctx, project.captions, time, w, h);
    return;
  }

  // Main graded pass
  const fastPlayback = Boolean(options.isPlaying && !options.forceFullQuality);
  drawFramePass(ctx, project, time, w, h, options.mediaMap, true, fastPlayback);

  // Interactive Before/After split-wipe comparison curtain
  if (typeof options.compareSplit === 'number') {
    const splitX = Math.max(0, Math.min(w, options.compareSplit * w));
    const origCanvas = getOffscreen(4, w, h);
    const oCtx = origCanvas.getContext('2d');
    if (oCtx) {
      drawFramePass(oCtx, project, time, w, h, options.mediaMap, false, fastPlayback);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, splitX, h);
      ctx.clip();
      ctx.drawImage(origCanvas, 0, 0, w, h);
      ctx.restore();
    }

    // Crisp vertical divider
    ctx.save();
    ctx.strokeStyle = '#E59838';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(splitX, 0);
    ctx.lineTo(splitX, h);
    ctx.stroke();

    // Small center drag knob
    ctx.fillStyle = '#0D1117';
    ctx.strokeStyle = '#E59838';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(splitX, h / 2, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E6EDF3';
    ctx.font = '600 11px "IBM Plex Sans Arabic", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⇄', splitX, h / 2 + 0.5);

    if (options.compareLabels) {
      ctx.font = '600 12px "IBM Plex Sans Arabic", sans-serif';
      ctx.fillStyle = 'rgba(13, 17, 23, 0.78)';
      ctx.fillRect(Math.max(8, splitX - 88), 14, 78, 24);
      ctx.fillRect(Math.min(w - 94, splitX + 10), 14, 84, 24);
      ctx.fillStyle = '#E6EDF3';
      ctx.fillText(options.compareLabels.original, Math.max(47, splitX - 49), 26);
      ctx.fillStyle = '#E59838';
      ctx.fillText(options.compareLabels.graded, Math.min(w - 52, splitX + 52), 26);
    }
    ctx.restore();
  }

  // Floating PiP Image Cards (center square rounded-2xl frame with thin white border & pop animation)
  drawFloatingPipCards(ctx, project, time, w, h, options.mediaMap);

  // Speaker Lower Third Badge (sleek semi-transparent glass bar on right side with mic icon)
  drawSpeakerLowerThird(ctx, project, time, w, h);

  // Captions layer
  drawCaptions(ctx, project.captions, time, w, h);

  // Ready-made Motion Graphics overlays layer
  drawMotionGraphics(ctx, project.motionGraphics, time, w, h);

  // Platform Safe Zones overlay
  if (options.showSafeZone && project.safeZone !== 'none') {
    drawSafeZoneOverlay(ctx, w, h, project.safeZone, options.safeZoneLabel);
  }
}

function drawFloatingPipCards(
  ctx: CanvasRenderingContext2D,
  project: ProjectState,
  time: number,
  w: number,
  h: number,
  mediaMap: Map<string, HTMLImageElement | HTMLVideoElement>
) {
  const cards = project.floatingCards;
  if (!cards || cards.length === 0) return;

  const active = cards
    .filter((c) => time >= c.start && time < c.end)
    .sort((a, b) => b.start - a.start)[0];
  if (!active) return;

  const media =
    mediaMap.get(active.id) ||
    mediaMap.get(active.imageUrl) ||
    (active.mediaId ? mediaMap.get(active.mediaId) : undefined);
  if (!media) return;

  const elapsed = Math.max(0, time - active.start);
  const remaining = Math.max(0, active.end - time);
  const inDur = 0.34;
  const outDur = 0.25;
  const tIn = Math.min(1, elapsed / inDur);
  const tOut = Math.min(1, remaining / outDur);

  // Smooth Scale & Fade Pop easing
  const easeOutBack = 1 + 2.1 * Math.pow(tIn - 1, 3) + 1.1 * Math.pow(tIn - 1, 2);
  const enterScale = tIn < 1 ? 0.72 + 0.28 * easeOutBack : 1.0;
  const exitScale = tOut < 1 ? 0.86 + 0.14 * tOut : 1.0;
  const scale = enterScale * exitScale;
  const alpha = Math.max(0, Math.min(Math.min(1, tIn * 2.2), tOut));
  if (alpha <= 0.01) return;

  const refMin = Math.min(w, h);
  const cardSize = Math.round(refMin * (h > w ? 0.54 : 0.46)); // crisp square focal frame
  const radius = Math.round((active.borderRadius ?? 22) * (refMin / 720));
  const cx = w / 2;
  const cy = h > w ? h * 0.46 : h * 0.45;
  const half = cardSize / 2;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Soft elevation shadow behind the rounded card
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.58)';
  ctx.shadowBlur = Math.round(refMin * 0.055);
  ctx.shadowOffsetY = Math.round(refMin * 0.018);
  ctx.fillStyle = '#090A0F';
  roundRect(ctx, -half, -half, cardSize, cardSize, radius);
  ctx.fill();
  ctx.restore();

  // Clipped cover-cropped image inside rounded-2xl square frame
  ctx.save();
  roundRect(ctx, -half, -half, cardSize, cardSize, radius);
  ctx.clip();
  const mw = media instanceof HTMLVideoElement ? media.videoWidth || cardSize : media.naturalWidth || cardSize;
  const mh = media instanceof HTMLVideoElement ? media.videoHeight || cardSize : media.naturalHeight || cardSize;
  const cover = Math.max(cardSize / Math.max(1, mw), cardSize / Math.max(1, mh));
  const dw = mw * cover;
  const dh = mh * cover;
  ctx.drawImage(media, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();

  // Thin crisp white border frame
  roundRect(ctx, -half, -half, cardSize, cardSize, radius);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = Math.max(2, Math.round(refMin * 0.004));
  ctx.stroke();

  ctx.restore();
}

function drawSpeakerLowerThird(
  ctx: CanvasRenderingContext2D,
  project: ProjectState,
  time: number,
  w: number,
  h: number
) {
  const badge = project.speakerBadge;
  if (!badge || !badge.enabled || !badge.name.trim()) return;
  if (time < badge.start || time >= badge.end) return;

  const elapsed = Math.max(0, time - badge.start);
  const remaining = Math.max(0, badge.end - time);
  const tIn = Math.min(1, elapsed / 0.35);
  const tOut = Math.min(1, remaining / 0.28);
  const easeOut = 1 - Math.pow(1 - tIn, 3);
  const alpha = Math.max(0, Math.min(easeOut, tOut));
  if (alpha <= 0.01) return;

  const refEdge = Math.min(w, h);
  const nameSize = Math.round(refEdge * 0.032);
  const roleSize = Math.round(refEdge * 0.021);
  const hasRole = Boolean(badge.role && badge.role.trim());
  const isRtl = /[\u0600-\u06FF]/.test(badge.name);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `800 ${nameSize}px "Cairo", "IBM Plex Sans Arabic", sans-serif`;
  const nameW = ctx.measureText(badge.name.trim()).width;
  let roleW = 0;
  if (hasRole && badge.role) {
    ctx.font = `600 ${roleSize}px "Cairo", "IBM Plex Sans Arabic", sans-serif`;
    roleW = ctx.measureText(badge.role.trim()).width;
  }

  const iconBox = Math.round(nameSize * 1.45);
  const padX = Math.round(refEdge * 0.026);
  const padY = Math.round(refEdge * 0.016);
  const gap = Math.round(refEdge * 0.018);
  const textW = Math.min(w * 0.56, Math.max(nameW, roleW));
  const boxW = Math.round(padX * 2 + iconBox + gap + textW + 6);
  const boxH = Math.round(padY * 2 + nameSize + (hasRole ? roleSize + 5 : 4));
  const radius = Math.round(refEdge * 0.018);

  const marginX = Math.round(w * 0.045);
  const slideOffset = (1 - easeOut) * (w * 0.06);
  // Anchored cleanly on the RIGHT side of the screen (RTL editorial convention)
  const bx = w - marginX - boxW + slideOffset;
  const by = Math.round(h > w ? h * 0.61 : h * 0.64);

  // Semi-transparent obsidian glass pill
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.48)';
  ctx.shadowBlur = Math.round(refEdge * 0.03);
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = 'rgba(9, 10, 15, 0.76)';
  roundRect(ctx, bx, by, boxW, boxH, radius);
  ctx.fill();
  ctx.restore();

  roundRect(ctx, bx, by, boxW, boxH, radius);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Thin glowing red editorial accent bar on right edge
  ctx.fillStyle = '#EF4444';
  roundRect(ctx, bx + boxW - 5, by + 6, 4.5, boxH - 12, 3);
  ctx.fill();

  // Small microphone badge icon on the right side inside card
  const iconCx = bx + boxW - padX - iconBox / 2 - 4;
  const iconCy = by + boxH / 2;
  ctx.fillStyle = 'rgba(239, 68, 68, 0.18)';
  ctx.beginPath();
  ctx.arc(iconCx, iconCy, iconBox * 0.48, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Crisp vector microphone icon
  const mr = iconBox * 0.12;
  ctx.strokeStyle = '#FFFFFF';
  ctx.fillStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(1.4, refEdge * 0.0024);
  roundRect(ctx, iconCx - mr, iconCy - mr * 1.9, mr * 2, mr * 2.5, mr);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(iconCx, iconCy - mr * 0.25, mr * 1.75, Math.PI * 0.12, Math.PI * 0.88);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(iconCx, iconCy + mr * 1.5);
  ctx.lineTo(iconCx, iconCy + mr * 2.35);
  ctx.stroke();

  // Speaker Name & Role text
  const textX = bx + boxW - padX - iconBox - gap - 4;
  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';

  ctx.font = `800 ${nameSize}px "Cairo", "IBM Plex Sans Arabic", sans-serif`;
  ctx.fillStyle = '#FFFFFF';
  const nameY = hasRole ? by + padY + nameSize * 0.52 : by + boxH / 2 + 1;
  ctx.fillText(badge.name.trim(), textX, nameY, textW);

  if (hasRole && badge.role) {
    ctx.font = `600 ${roleSize}px "Cairo", "IBM Plex Sans Arabic", sans-serif`;
    ctx.fillStyle = 'rgba(226, 232, 240, 0.82)';
    ctx.fillText(badge.role.trim(), textX, by + padY + nameSize + 5 + roleSize * 0.45, textW);
  }

  ctx.restore();
}

export function getProjectDuration(project: ProjectState): number {
  const maxClip = project.clips.reduce((m, c) => Math.max(m, c.start + c.duration), 0);
  const maxCap = project.captions.reduce((m, c) => Math.max(m, c.end), 0);
  const maxMotion = (project.motionGraphics || []).reduce(
    (m, g) => Math.max(m, g.start + g.duration),
    0
  );
  const maxCard = (project.floatingCards || []).reduce((m, c) => Math.max(m, c.end), 0);
  const maxBadge = project.speakerBadge?.enabled ? project.speakerBadge.end : 0;
  return Math.max(1, Number(Math.max(maxClip, maxCap, maxMotion, maxCard, maxBadge).toFixed(2)));
}

export function getMediaNaturalSize(
  project: ProjectState,
  mediaMap: Map<string, HTMLImageElement | HTMLVideoElement>,
  time?: number
): { width: number; height: number } | null {
  const track1 = project.clips
    .filter((c) => (c.track ?? 1) === 1)
    .sort((a, b) => a.start - b.start);
  if (track1.length === 0) return null;

  const active =
    typeof time === 'number'
      ? track1.find((c) => time >= c.start && time < c.start + c.duration) || track1[0]
      : track1.find((c) => c.kind === 'video') || track1[0];

  const el =
    mediaMap.get(active.id) ||
    mediaMap.get(active.src) ||
    (active.sourceUrl ? mediaMap.get(active.sourceUrl) : undefined) ||
    (active.mediaId ? mediaMap.get(active.mediaId) : undefined);
  if (el instanceof HTMLVideoElement && el.videoWidth > 0 && el.videoHeight > 0) {
    return { width: el.videoWidth, height: el.videoHeight };
  }
  if (el instanceof HTMLImageElement && el.naturalWidth > 0 && el.naturalHeight > 0) {
    return { width: el.naturalWidth, height: el.naturalHeight };
  }
  return null;
}

function toEven(n: number): number {
  return Math.max(2, Math.round(n / 2) * 2);
}

/**
 * Computes crisp, even-pixel canvas dimensions honoring the user's selected project aspectRatio
 * (fallbackSize, e.g. 16:9 YouTube, 9:16 Reels, 1:1 Square, 4:5 Feed) so switching ratios
 * instantly reshapes the canvas without reloading media.
 */
export function computeCanvasDimensions(
  _project: ProjectState,
  _mediaMap: Map<string, HTMLImageElement | HTMLVideoElement>,
  fallbackSize: { width: number; height: number },
  maxEdge = 1280,
  _time?: number
): { width: number; height: number } {
  const srcW = fallbackSize.width || 1080;
  const srcH = fallbackSize.height || 1920;
  const longest = Math.max(srcW, srcH);
  const scale = longest > maxEdge ? maxEdge / longest : 1;
  return {
    width: toEven(srcW * scale),
    height: toEven(srcH * scale),
  };
}

/**
 * Caps live editor preview dimensions strictly to 720p (1280x720 for 16:9, 720x1280 for 9:16,
 * 720x720 for 1:1, 576x720 for 4:5) while strictly honoring the selected project aspectRatio.
 */
export function computePreviewCanvasDimensions(
  _project: ProjectState,
  _mediaMap: Map<string, HTMLImageElement | HTMLVideoElement>,
  fallbackSize: { width: number; height: number },
  _time?: number
): { width: number; height: number } {
  const srcW = fallbackSize.width || 1080;
  const srcH = fallbackSize.height || 1920;
  const longEdge = Math.max(srcW, srcH);
  const shortEdge = Math.min(srcW, srcH);
  const scaleLong = longEdge > 1280 ? 1280 / longEdge : 1;
  const scaleShort = shortEdge > 720 ? 720 / shortEdge : 1;
  const scale = Math.min(1, scaleLong, scaleShort);
  return {
    width: toEven(srcW * scale),
    height: toEven(srcH * scale),
  };
}


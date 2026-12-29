import { CaptionItem, ProjectState, SafeZoneMode, SpeedRampId, VideoClip } from '../types/editor';
import { drawMotionGraphics } from './motionGraphicsRenderer';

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

function buildFastCssFilter(clip: VideoClip): string {
  const g = clip.grade;
  const parts: string[] = [];
  if (g.exposure !== 0) {
    parts.push(`brightness(${Math.max(0.15, Math.pow(2, g.exposure / 75)).toFixed(3)})`);
  }
  if (g.contrast !== 0) {
    parts.push(`contrast(${Math.max(0.2, (g.contrast + 100) / 100).toFixed(3)})`);
  }
  if (g.saturation !== 0) {
    parts.push(`saturate(${Math.max(0, (g.saturation + 100) / 100).toFixed(3)})`);
  }
  if (g.temperature > 0) {
    parts.push(`sepia(${Math.min(0.65, g.temperature / 140).toFixed(3)})`);
  } else if (g.temperature < 0) {
    parts.push(`hue-rotate(${Math.max(-25, g.temperature * 0.22).toFixed(1)}deg)`);
  }
  if (g.tint !== 0) {
    parts.push(`hue-rotate(${(g.tint * 0.25).toFixed(1)}deg)`);
  }
  return parts.length > 0 ? parts.join(' ') : 'none';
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

function hasPixelGrade(clip: VideoClip): boolean {
  const g = clip.grade;
  return (
    g.exposure !== 0 ||
    g.contrast !== 0 ||
    g.highlights !== 0 ||
    g.shadows !== 0 ||
    g.saturation !== 0 ||
    g.temperature !== 0 ||
    g.tint !== 0 ||
    g.fade !== 0 ||
    g.grain !== 0 ||
    clip.chromaKey.enabled
  );
}

function drawTransformedMedia(
  ctx: CanvasRenderingContext2D,
  media: HTMLImageElement | HTMLVideoElement,
  clip: VideoClip,
  w: number,
  h: number,
  localProgress: number
) {
  const mw = media instanceof HTMLVideoElement ? media.videoWidth || w : media.naturalWidth || w;
  const mh = media instanceof HTMLVideoElement ? media.videoHeight || h : media.naturalHeight || h;
  if (mw <= 0 || mh <= 0) return;

  const eased = applySpeedRamp(localProgress, clip.motion.speedRamp);
  const scale = clip.motion.scaleStart + (clip.motion.scaleEnd - clip.motion.scaleStart) * eased;
  const panX = (clip.motion.panXStart + (clip.motion.panXEnd - clip.motion.panXStart) * eased) * 0.01 * w;
  const panY = (clip.motion.panYStart + (clip.motion.panYEnd - clip.motion.panYStart) * eased) * 0.01 * h;

  const ratio =
    clip.motion.fitMode === 'cover' ? Math.max(w / mw, h / mh) : Math.min(w / mw, h / mh);
  const drawW = mw * ratio;
  const drawH = mh * ratio;

  ctx.save();
  ctx.translate(w / 2 + panX, h / 2 + panY);
  if (clip.motion.rotation !== 0) {
    ctx.rotate((clip.motion.rotation * Math.PI) / 180);
  }
  ctx.scale(scale, scale);
  ctx.drawImage(media, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();
}

function applyPixelGradeAndChroma(
  ctx: CanvasRenderingContext2D,
  clip: VideoClip,
  w: number,
  h: number,
  seed: number
) {
  if (!hasPixelGrade(clip)) return;
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const g = clip.grade;

  const expFactor = Math.pow(2, g.exposure / 60);
  const contrastFactor = Math.pow((g.contrast + 100) / 100, 1.35);
  const satFactor = (g.saturation + 100) / 100;
  const tempShift = g.temperature * 0.72;
  const tintShift = g.tint * 0.55;
  const fadeFloor = g.fade * 0.55;
  const shadowLift = g.shadows * 0.42;
  const highlightLift = g.highlights * 0.42;
  const grainAmp = g.grain * 0.36;

  const chromaEnabled = clip.chromaKey.enabled;
  const [kr, kg, kb] = hexToRgb(clip.chromaKey.color);
  const tolDist = (clip.chromaKey.tolerance / 100) * 210 + 18;
  const softDist = (clip.chromaKey.softness / 100) * 90 + 4;
  const spillAmount = clip.chromaKey.spill / 100;
  const [br, bg, bb] = hexToRgb(clip.chromaKey.backdropColor);

  // Fast pseudo-random LCG for subtle deterministic film grain
  let rng = (Math.floor(seed * 997) ^ 0x5f3759df) >>> 0;

  for (let i = 0; i < d.length; i += 4) {
    let r = d[i];
    let gr = d[i + 1];
    let b = d[i + 2];

    let alphaFactor = 1;
    if (chromaEnabled) {
      const dr = r - kr;
      const dg = gr - kg;
      const db = b - kb;
      const dist = Math.sqrt(dr * dr + dg * dg + db * db);
      if (dist <= tolDist) {
        alphaFactor = 0;
      } else if (dist < tolDist + softDist) {
        alphaFactor = (dist - tolDist) / softDist;
      }
      if (spillAmount > 0 && alphaFactor > 0) {
        // Reduce green/blue spill near keyed edges
        const avgRB = (r + b) * 0.5;
        if (kg >= kr && kg >= kb && gr > avgRB) {
          gr = gr - (gr - avgRB) * spillAmount * (1 - alphaFactor * 0.45);
        }
      }
    }

    // Exposure & Temperature/Tint
    r = r * expFactor + tempShift + tintShift * 0.25;
    gr = gr * expFactor - tintShift * 0.55;
    b = b * expFactor - tempShift + tintShift * 0.25;

    // Shadows & Highlights recovery
    const lum = (0.2126 * r + 0.7152 * gr + 0.0722 * b) / 255;
    const shadowWeight = Math.max(0, 1 - lum * 2);
    const highWeight = Math.max(0, lum * 2 - 1);
    const toneShift = shadowLift * shadowWeight + highlightLift * highWeight;
    r += toneShift;
    gr += toneShift;
    b += toneShift;

    // Contrast around midpoint
    r = (r - 128) * contrastFactor + 128;
    gr = (gr - 128) * contrastFactor + 128;
    b = (b - 128) * contrastFactor + 128;

    // Saturation
    const newLum = 0.2126 * r + 0.7152 * gr + 0.0722 * b;
    r = newLum + (r - newLum) * satFactor;
    gr = newLum + (gr - newLum) * satFactor;
    b = newLum + (b - newLum) * satFactor;

    // Matte Fade (lifted blacks)
    if (fadeFloor > 0) {
      r = fadeFloor + r * (1 - fadeFloor / 255);
      gr = fadeFloor + gr * (1 - fadeFloor / 255);
      b = fadeFloor + b * (1 - fadeFloor / 255);
    }

    // Film Grain
    if (grainAmp > 0) {
      rng = (rng * 1664525 + 1013904223) >>> 0;
      const noise = ((rng & 0xff) / 255 - 0.5) * grainAmp;
      r += noise;
      gr += noise;
      b += noise;
    }

    // Clamp & composite chroma backdrop
    r = r < 0 ? 0 : r > 255 ? 255 : r;
    gr = gr < 0 ? 0 : gr > 255 ? 255 : gr;
    b = b < 0 ? 0 : b > 255 ? 255 : b;

    if (chromaEnabled && alphaFactor < 1) {
      d[i] = Math.round(br * (1 - alphaFactor) + r * alphaFactor);
      d[i + 1] = Math.round(bg * (1 - alphaFactor) + gr * alphaFactor);
      d[i + 2] = Math.round(bb * (1 - alphaFactor) + b * alphaFactor);
    } else {
      d[i] = r;
      d[i + 1] = gr;
      d[i + 2] = b;
    }
  }

  ctx.putImageData(imgData, 0, 0);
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
  fastPlayback = false
): HTMLCanvasElement {
  const off = getOffscreen(slot, w, h);
  const oCtx = off.getContext('2d', { willReadFrequently: applyGrade && !fastPlayback });
  if (!oCtx) return off;

  oCtx.save();
  oCtx.filter = 'none';
  oCtx.fillStyle = '#090A0F';
  oCtx.fillRect(0, 0, w, h);

  const progress = getClipProgress(clip, timelineTime);
  const useGpuFilter = applyGrade && fastPlayback && !clip.chromaKey.enabled;
  if (useGpuFilter) {
    oCtx.filter = buildFastCssFilter(clip);
    drawTransformedMedia(oCtx, media, clip, w, h, progress);
    oCtx.filter = 'none';
    if (clip.grade.fade > 0) {
      oCtx.fillStyle = `rgba(28, 32, 39, ${(clip.grade.fade / 100) * 0.45})`;
      oCtx.fillRect(0, 0, w, h);
    }
    drawVignette(oCtx, w, h, clip.grade.vignette);
  } else {
    drawTransformedMedia(oCtx, media, clip, w, h, progress);
    if (applyGrade && hasPixelGrade(clip)) {
      applyPixelGradeAndChroma(oCtx, clip, w, h, timelineTime);
    }
    if (applyGrade) {
      drawVignette(oCtx, w, h, clip.grade.vignette);
    }
  }
  oCtx.restore();
  return off;
}

function drawCaptions(
  ctx: CanvasRenderingContext2D,
  captions: CaptionItem[],
  timelineTime: number,
  w: number,
  h: number
) {
  const active = captions.filter((c) => timelineTime >= c.start && timelineTime <= c.end);
  if (!active.length) return;

  for (const cap of active) {
    const elapsed = Math.max(0, timelineTime - cap.start);
    const enterT = Math.min(1, elapsed / 0.24);
    const easedEnter = 1 - Math.pow(1 - enterT, 3);
    const exitT = Math.min(1, (cap.end - timelineTime) / 0.18);
    const alpha = Math.max(0, Math.min(easedEnter, exitT));
    const slideOffset = (1 - easedEnter) * 20;

    const baseFontSize = Math.round(Math.min(w, h) * 0.058 * cap.fontScale);
    const isRtl = /[\u0600-\u06FF]/.test(cap.text);
    const highlight = cap.highlightColor;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = isRtl ? 'rtl' : 'ltr';

    const effectiveStyle = cap.templateId || cap.style;
    const y = (cap.positionY / 100) * h + (effectiveStyle === 'cinema' ? slideOffset : (1 - easedEnter) * 10);
    const x = w / 2;

    if (effectiveStyle === 'bold-pop' || effectiveStyle === 'neon-green') {
      // Word-by-word bouncing highlight pill (Yellow Reels #FACC15 or Neon Green #22C55E)
      const isGreen = effectiveStyle === 'neon-green';
      const pillColor = highlight || (isGreen ? '#22C55E' : '#FACC15');
      const fontSize = Math.round(baseFontSize * 1.18);
      ctx.font = `900 ${fontSize}px "Cairo", "IBM Plex Sans Arabic", sans-serif`;
      const words = cap.text.trim().split(/\s+/).filter(Boolean);
      const totalDur = Math.max(0.2, cap.end - cap.start);
      const progress = Math.max(0, Math.min(0.999, elapsed / totalDur));
      const wordSlot = progress * Math.max(1, words.length);
      const activeIdx = Math.floor(wordSlot);
      const wordLocalT = wordSlot - activeIdx;
      const bounce =
        wordLocalT < 0.22
          ? 1 + (wordLocalT / 0.22) * 0.22
          : Math.max(1.06, 1.22 - ((wordLocalT - 0.22) / 0.45) * 0.16);

      const spaceW = ctx.measureText(' ').width * 1.38;
      const widths = words.map((word) => ctx.measureText(word).width);
      const totalTextW = widths.reduce((sum, mw) => sum + mw, 0) + spaceW * Math.max(0, words.length - 1);
      const scaleX = totalTextW > w * 0.86 ? (w * 0.86) / totalTextW : 1;

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scaleX, scaleX);
      ctx.direction = isRtl ? 'rtl' : 'ltr';
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;

      let cursor = isRtl ? totalTextW / 2 : -totalTextW / 2;
      for (let i = 0; i < words.length; i++) {
        const mw = widths[i];
        const wordCenter = isRtl ? cursor - mw / 2 : cursor + mw / 2;
        if (i === activeIdx) {
          ctx.save();
          ctx.translate(wordCenter, 0);
          ctx.scale(bounce, bounce);
          ctx.shadowColor = pillColor;
          ctx.shadowBlur = Math.round(fontSize * 0.55);
          ctx.fillStyle = pillColor;
          roundRect(ctx, -mw / 2 - 12, -fontSize * 0.72, mw + 24, fontSize * 1.44, 11);
          ctx.fill();
          ctx.shadowBlur = 0;
          if (isGreen) {
            ctx.strokeStyle = '#090A0F';
            ctx.lineWidth = Math.max(3, Math.round(fontSize * 0.12));
            ctx.strokeText(words[i], 0, 1);
            ctx.fillStyle = '#FFFFFF';
          } else {
            ctx.fillStyle = '#090A0F';
          }
          ctx.fillText(words[i], 0, 1);
          ctx.restore();
        } else {
          ctx.save();
          ctx.shadowColor = 'rgba(0,0,0,0.88)';
          ctx.shadowBlur = 10;
          ctx.shadowOffsetY = 3;
          ctx.strokeStyle = 'rgba(9, 10, 15, 0.94)';
          ctx.lineWidth = Math.max(4, Math.round(fontSize * 0.16));
          ctx.strokeText(words[i], wordCenter, 1);
          ctx.fillStyle = i < activeIdx ? '#FFFFFF' : 'rgba(241, 245, 249, 0.85)';
          ctx.fillText(words[i], wordCenter, 1);
          ctx.restore();
        }
        cursor = isRtl ? cursor - mw - spaceW : cursor + mw + spaceW;
      }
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
        ctx.globalAlpha = alpha * 0.3;
        roundRect(ctx, -boxW / 2, -boxH / 2, boxW, boxH, 14);
        ctx.fill();
        ctx.globalAlpha = alpha;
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
      ctx.fillStyle = '#FFFFFF';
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
      ctx.fillStyle = '#FFFFFF';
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
      ctx.fillStyle = '#090A0F';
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

      ctx.strokeStyle = 'rgba(0, 0, 0, 0.72)';
      ctx.lineWidth = Math.max(3, Math.round(fontSize * 0.08));
      ctx.lineJoin = 'round';
      ctx.strokeText(cap.text, 0, 0, w * 0.9);
      ctx.fillStyle = grad;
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
      ctx.fillStyle = '#FFFFFF';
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
      ctx.fillStyle = '#FFFFFF';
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
      ctx.fillStyle = '#FFFFFF';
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
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(cap.text, 0, 1, w * 0.82);
      ctx.restore();
    } else if (effectiveStyle === 'lower-third') {
      ctx.font = `700 ${Math.round(baseFontSize * 0.95)}px "Cairo", "IBM Plex Sans Arabic", sans-serif`;
      const metrics = ctx.measureText(cap.text);
      const padX = baseFontSize * 0.75;
      const boxW = Math.min(w * 0.88, metrics.width + padX * 2);
      const boxH = baseFontSize * 1.58;
      ctx.fillStyle = 'rgba(13, 15, 22, 0.86)';
      ctx.fillRect(x - boxW / 2, y - boxH / 2, boxW, boxH);
      ctx.fillStyle = highlight || '#E2C275';
      ctx.fillRect(x + boxW / 2 - 5, y - boxH / 2, 5, boxH);
      ctx.fillStyle = cap.color || '#FFFFFF';
      ctx.fillText(cap.text, x - 4, y + 1, w * 0.84);
    } else if (effectiveStyle === 'minimal') {
      ctx.font = `600 ${Math.round(baseFontSize * 0.92)}px "Cairo", "IBM Plex Sans Arabic", sans-serif`;
      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 2;
      ctx.fillStyle = cap.color || '#F1F5F9';
      ctx.fillText(cap.text, x, y, w * 0.88);
    } else {
      // Classic Cinema (clean white text, ultra-soft shadow, calm smooth Fade & Slide Up)
      const fontSize = Math.round(baseFontSize * 1.04);
      ctx.font = `800 ${fontSize}px "Cairo", "IBM Plex Sans Arabic", sans-serif`;
      ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = cap.color || '#FFFFFF';
      ctx.fillText(cap.text, x, y, w * 0.9);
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
    const media = mediaMap.get(activeClip.id) || mediaMap.get(activeClip.src);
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
      const trDur = Math.max(0.15, Math.min(activeClip.transitionDuration, activeClip.duration * 0.45));
      const inTransition =
        activeClip.transitionIn !== 'none' && elapsedInClip < trDur && elapsedInClip >= 0;

      const currentCanvas = renderClipToOffscreen(activeClip, media, w, h, time, applyGrade, 0, fastPlayback);

      if (inTransition && prevClip) {
        const t = Math.max(0, Math.min(1, elapsedInClip / trDur));
        const prevMedia = mediaMap.get(prevClip.id) || mediaMap.get(prevClip.src);
        const prevCanvas = prevMedia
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
        if (activeClip.transitionIn === 'crossfade') {
          ctx.globalAlpha = eased * activeClip.opacity;
          ctx.globalCompositeOperation = applyGrade ? activeClip.blendMode : 'source-over';
          ctx.drawImage(currentCanvas, 0, 0, w, h);
        } else if (activeClip.transitionIn === 'dip-black') {
          ctx.fillStyle = '#000000';
          if (t < 0.5) {
            ctx.globalAlpha = t * 2;
            ctx.fillRect(0, 0, w, h);
          } else {
            ctx.drawImage(currentCanvas, 0, 0, w, h);
            ctx.globalAlpha = (1 - t) * 2;
            ctx.fillRect(0, 0, w, h);
          }
        } else if (activeClip.transitionIn === 'dip-white') {
          ctx.fillStyle = '#FFFFFF';
          if (t < 0.5) {
            ctx.globalAlpha = Math.min(0.92, t * 2.1);
            ctx.fillRect(0, 0, w, h);
          } else {
            ctx.drawImage(currentCanvas, 0, 0, w, h);
            ctx.globalAlpha = Math.min(0.92, (1 - t) * 2.1);
            ctx.fillRect(0, 0, w, h);
          }
        } else if (activeClip.transitionIn === 'wipe-right') {
          ctx.beginPath();
          ctx.rect(0, 0, w * eased, h);
          ctx.clip();
          ctx.drawImage(currentCanvas, 0, 0, w, h);
        } else if (activeClip.transitionIn === 'wipe-up') {
          ctx.beginPath();
          ctx.rect(0, h * (1 - eased), w, h * eased);
          ctx.clip();
          ctx.drawImage(currentCanvas, 0, 0, w, h);
        } else if (activeClip.transitionIn === 'zoom-in') {
          const z = 1.38 - 0.38 * eased;
          ctx.globalAlpha = Math.min(1, t * 1.4);
          ctx.translate(w / 2, h / 2);
          ctx.scale(z, z);
          ctx.drawImage(currentCanvas, -w / 2, -h / 2, w, h);
        } else if (activeClip.transitionIn === 'slide-left') {
          ctx.drawImage(currentCanvas, (1 - eased) * w, 0, w, h);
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
      const oMedia = mediaMap.get(overlay.id) || mediaMap.get(overlay.src);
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

  // Captions layer
  drawCaptions(ctx, project.captions, time, w, h);

  // Ready-made Motion Graphics overlays layer
  drawMotionGraphics(ctx, project.motionGraphics, time, w, h);

  // Platform Safe Zones overlay
  if (options.showSafeZone && project.safeZone !== 'none') {
    drawSafeZoneOverlay(ctx, w, h, project.safeZone, options.safeZoneLabel);
  }
}

export function getProjectDuration(project: ProjectState): number {
  const maxClip = project.clips.reduce((m, c) => Math.max(m, c.start + c.duration), 0);
  const maxCap = project.captions.reduce((m, c) => Math.max(m, c.end), 0);
  const maxMotion = (project.motionGraphics || []).reduce(
    (m, g) => Math.max(m, g.start + g.duration),
    0
  );
  return Math.max(1, Number(Math.max(maxClip, maxCap, maxMotion).toFixed(2)));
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

  const el = mediaMap.get(active.id) || mediaMap.get(active.src);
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
 * Computes crisp, even-pixel canvas dimensions that preserve the exact true aspect ratio
 * of the primary video clip when loaded, or fall back to the selected project aspectRatio.
 */
export function computeCanvasDimensions(
  project: ProjectState,
  mediaMap: Map<string, HTMLImageElement | HTMLVideoElement>,
  fallbackSize: { width: number; height: number },
  maxEdge = 1280,
  time?: number
): { width: number; height: number } {
  const natural = getMediaNaturalSize(project, mediaMap, time);
  const srcW = natural?.width || fallbackSize.width;
  const srcH = natural?.height || fallbackSize.height;
  if (srcW <= 0 || srcH <= 0) {
    return { width: fallbackSize.width, height: fallbackSize.height };
  }
  const longest = Math.max(srcW, srcH);
  const scale = longest > maxEdge ? maxEdge / longest : 1;
  return {
    width: toEven(srcW * scale),
    height: toEven(srcH * scale),
  };
}


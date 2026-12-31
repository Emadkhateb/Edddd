import { ColorGrade, ScopeMode, ScopeStats } from '../types/editor';

export function computeScopeStats(imageData: ImageData): ScopeStats {
  const { data } = imageData;
  const totalPixels = Math.max(1, data.length / 4);
  let sum = 0;
  let min = 255;
  let max = 0;
  let clippedShadows = 0;
  let clippedHighlights = 0;
  let counted = 0;

  // Stride sampling for fast 60fps-safe scope calculation
  const stride = Math.max(1, Math.floor(totalPixels / 18000));
  for (let i = 0; i < data.length; i += stride * 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    sum += luma;
    if (luma < min) min = luma;
    if (luma > max) max = luma;
    if (luma <= 8) clippedShadows++;
    if (luma >= 247) clippedHighlights++;
    counted++;
  }

  return {
    avgLuma: Math.round((sum / Math.max(1, counted) / 255) * 100),
    minLuma: Math.round((min / 255) * 100),
    maxLuma: Math.round((max / 255) * 100),
    clippedShadowsPct: Number(((clippedShadows / Math.max(1, counted)) * 100).toFixed(1)),
    clippedHighlightsPct: Number(((clippedHighlights / Math.max(1, counted)) * 100).toFixed(1)),
  };
}

export function renderScopeCanvas(
  scopeCanvas: HTMLCanvasElement,
  sourceCanvas: HTMLCanvasElement,
  mode: ScopeMode
): ScopeStats {
  const sCtx = sourceCanvas.getContext('2d', { willReadFrequently: true });
  const ctx = scopeCanvas.getContext('2d');
  const emptyStats: ScopeStats = {
    avgLuma: 0,
    minLuma: 0,
    maxLuma: 0,
    clippedShadowsPct: 0,
    clippedHighlightsPct: 0,
  };
  if (!sCtx || !ctx) return emptyStats;

  // Downsample source canvas for real-time post-grade scope analysis
  const sampleW = 160;
  const sampleH = 90;
  const tmp = document.createElement('canvas');
  tmp.width = sampleW;
  tmp.height = sampleH;
  const tCtx = tmp.getContext('2d', { willReadFrequently: true });
  if (!tCtx) return emptyStats;
  let imgData: ImageData;
  try {
    tCtx.drawImage(sourceCanvas, 0, 0, sampleW, sampleH);
    imgData = tCtx.getImageData(0, 0, sampleW, sampleH);
  } catch {
    return emptyStats;
  }
  const { data } = imgData;

  const w = scopeCanvas.width;
  const h = scopeCanvas.height;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#0A0E13';
  ctx.fillRect(0, 0, w, h);

  // Subtle graticule grid lines (IRE 25/50/75)
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1;
  for (let i = 1; i <= 3; i++) {
    const y = Math.round((h * i) / 4) + 0.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  if (mode === 'histogram') {
    const rBins = new Uint32Array(256);
    const gBins = new Uint32Array(256);
    const bBins = new Uint32Array(256);
    const lBins = new Uint32Array(256);

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const l = Math.min(255, Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b));
      rBins[r]++;
      gBins[g]++;
      bBins[b]++;
      lBins[l]++;
    }

    let maxBin = 1;
    for (let i = 2; i < 254; i++) {
      if (rBins[i] > maxBin) maxBin = rBins[i];
      if (gBins[i] > maxBin) maxBin = gBins[i];
      if (bBins[i] > maxBin) maxBin = bBins[i];
    }
    maxBin *= 1.05;

    const drawChannel = (bins: Uint32Array, fill: string, stroke: string) => {
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let i = 0; i < 256; i++) {
        const x = (i / 255) * w;
        const barH = Math.min(h - 4, (bins[i] / maxBin) * (h - 6));
        ctx.lineTo(x, h - barH);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    };

    ctx.globalCompositeOperation = 'screen';
    drawChannel(rBins, 'rgba(239, 68, 68, 0.28)', 'rgba(248, 113, 113, 0.85)');
    drawChannel(gBins, 'rgba(52, 211, 153, 0.26)', 'rgba(52, 211, 153, 0.85)');
    drawChannel(bBins, 'rgba(96, 165, 250, 0.28)', 'rgba(96, 165, 250, 0.85)');
    ctx.globalCompositeOperation = 'source-over';
    drawChannel(lBins, 'rgba(230, 237, 243, 0.08)', 'rgba(229, 152, 56, 0.65)');
  } else if (mode === 'waveform') {
    ctx.fillStyle = 'rgba(229, 152, 56, 0.34)';
    for (let x = 0; x < sampleW; x++) {
      const targetX = (x / sampleW) * w;
      for (let y = 0; y < sampleH; y += 2) {
        const idx = (y * sampleW + x) * 4;
        const luma = 0.2126 * data[idx] + 0.7152 * data[idx + 1] + 0.0722 * data[idx + 2];
        const py = h - (luma / 255) * (h - 6) - 3;
        ctx.fillRect(targetX, py, Math.max(1.5, w / sampleW), 1.6);
      }
    }
  } else {
    // RGB Parade split into 3 vertical columns
    const thirdW = w / 3;
    const drawParadeChannel = (offset: number, channelIdx: number, color: string) => {
      ctx.fillStyle = color;
      for (let x = 0; x < sampleW; x += 2) {
        const px = offset + (x / sampleW) * thirdW;
        for (let y = 0; y < sampleH; y += 2) {
          const val = data[(y * sampleW + x) * 4 + channelIdx];
          const py = h - (val / 255) * (h - 6) - 3;
          ctx.fillRect(px, py, 1.8, 1.5);
        }
      }
    };

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.beginPath();
    ctx.moveTo(thirdW, 0);
    ctx.lineTo(thirdW, h);
    ctx.moveTo(thirdW * 2, 0);
    ctx.lineTo(thirdW * 2, h);
    ctx.stroke();

    drawParadeChannel(0, 0, 'rgba(248, 113, 113, 0.38)');
    drawParadeChannel(thirdW, 1, 'rgba(52, 211, 153, 0.38)');
    drawParadeChannel(thirdW * 2, 2, 'rgba(96, 165, 250, 0.42)');
  }

  // Labels
  ctx.fillStyle = 'rgba(139, 148, 158, 0.8)';
  ctx.font = '10px "JetBrains Mono", monospace';
  ctx.fillText('100', 6, 12);
  ctx.fillText('50', 6, h / 2 - 4);
  ctx.fillText('0', 6, h - 5);

  return computeScopeStats(imgData);
}

/**
 * Histogram-based Auto Color solver computed from actual frame pixels.
 */
export function computeAutoColorBalance(sourceCanvas: HTMLCanvasElement): Partial<ColorGrade> {
  const sampleW = 128;
  const sampleH = 72;
  const tmp = document.createElement('canvas');
  tmp.width = sampleW;
  tmp.height = sampleH;
  const ctx = tmp.getContext('2d', { willReadFrequently: true });
  if (!ctx) return {};

  let data: Uint8ClampedArray;
  try {
    ctx.drawImage(sourceCanvas, 0, 0, sampleW, sampleH);
    data = ctx.getImageData(0, 0, sampleW, sampleH).data;
  } catch {
    return {};
  }
  const lumas: number[] = [];
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let satSum = 0;
  const count = sampleW * sampleH;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    lumas.push(0.2126 * r + 0.7152 * g + 0.0722 * b);
    sumR += r;
    sumG += g;
    sumB += b;
    satSum += max === 0 ? 0 : (max - min) / max;
  }

  lumas.sort((a, b) => a - b);
  const lowP = lumas[Math.floor(count * 0.05)];
  const midP = lumas[Math.floor(count * 0.5)];
  const highP = lumas[Math.floor(count * 0.95)];

  const avgR = sumR / count;
  const avgG = sumG / count;
  const avgB = sumB / count;
  const avgSat = satSum / count;

  const targetMid = 126;
  const exposure = clamp(Math.round(((targetMid - midP) / 255) * 90), -28, 28);
  const dynamicRange = Math.max(40, highP - lowP);
  const contrast = clamp(Math.round(((205 - dynamicRange) / 205) * 45), -15, 32);
  const temperature = clamp(Math.round(((avgB - avgR) / 255) * 75), -25, 25);
  const tint = clamp(Math.round(((avgG - (avgR + avgB) / 2) / 255) * 60), -18, 18);
  const saturation = clamp(Math.round((0.36 - avgSat) * 80), -15, 26);

  return {
    exposure,
    contrast,
    highlights: highP > 228 ? -16 : 0,
    shadows: lowP < 24 ? 14 : 0,
    temperature,
    tint,
    saturation,
  };
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

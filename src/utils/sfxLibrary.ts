import { SfxCategoryId, TimelineSfxEvent, VideoClip } from '../types/editor';

export interface SfxLibraryItem {
  id: string;
  category: Exclude<SfxCategoryId, 'all'>;
  nameAr: string;
  duration: number; // seconds
}

export interface SfxCategoryMeta {
  id: SfxCategoryId;
  labelAr: string;
}

export const SFX_CATEGORIES: SfxCategoryMeta[] = [
  { id: 'all', labelAr: 'الكل' },
  { id: 'whoosh', labelAr: 'ووش وانتقالات' },
  { id: 'riser', labelAr: 'رايزر وتشويق' },
  { id: 'hit', labelAr: 'ضربات وبوم' },
  { id: 'pop', labelAr: 'بوب وفقاعات' },
  { id: 'click', labelAr: 'نقرات وكتابة' },
  { id: 'alert', labelAr: 'تنبيهات وأجراس' },
  { id: 'camera', labelAr: 'كاميرا وفلاش' },
  { id: 'comedy', labelAr: 'كوميديا وتفاعل' },
];

export const SFX_LIBRARY: SfxLibraryItem[] = [
  // ووش وانتقالات (Whoosh & Transitions)
  { id: 'whoosh-fast', category: 'whoosh', nameAr: 'ووش سريع', duration: 0.3 },
  { id: 'air-soft', category: 'whoosh', nameAr: 'سحب هواء ناعم', duration: 0.5 },
  { id: 'page-flip', category: 'whoosh', nameAr: 'قلب صفحة', duration: 0.4 },
  { id: 'slide-smooth', category: 'whoosh', nameAr: 'انزلاق', duration: 0.4 },
  { id: 'cine-transition', category: 'whoosh', nameAr: 'انتقال سينمائي', duration: 0.8 },

  // رايزر وتشويق (Risers)
  { id: 'riser-tension', category: 'riser', nameAr: 'تصاعد تشويق', duration: 1.5 },
  { id: 'crystal-shimmer', category: 'riser', nameAr: 'لمعة كريستال', duration: 1.2 },
  { id: 'magic-glow', category: 'riser', nameAr: 'سحر متوهج', duration: 0.9 },
  { id: 'pulse-rise', category: 'riser', nameAr: 'نبضة صاعدة', duration: 1.0 },

  // ضربات وبوم (Hits & Booms)
  { id: 'hit-deep', category: 'hit', nameAr: 'ضربة عميقة', duration: 0.6 },
  { id: 'boom-cinema', category: 'hit', nameAr: 'انفجار سينمائي', duration: 1.2 },
  { id: 'sonar-hit', category: 'hit', nameAr: 'ضربة سونار', duration: 1.4 },
  { id: 'punch-strong', category: 'hit', nameAr: 'لكمة قوية', duration: 0.3 },
  { id: 'heartbeat', category: 'hit', nameAr: 'نبضة قلب', duration: 0.8 },

  // بوب وفقاعات (Pops & Bubbles)
  { id: 'pop-tch', category: 'pop', nameAr: 'صوت "تش" حاد', duration: 0.2 },
  { id: 'bubble-soft', category: 'pop', nameAr: 'فقاعة ناعمة', duration: 0.2 },
  { id: 'balloon-pop', category: 'pop', nameAr: 'بالون', duration: 0.3 },
  { id: 'double-pop', category: 'pop', nameAr: 'بوب مزدوج', duration: 0.3 },
  { id: 'water-drop', category: 'pop', nameAr: 'نقطة ماء', duration: 0.1 },

  // نقرات وكتابة (Clicks & Typing)
  { id: 'mouse-click', category: 'click', nameAr: 'نقرة ماوس', duration: 0.1 },
  { id: 'typewriter-clack', category: 'click', nameAr: 'آلة كاتبة', duration: 0.4 },
  { id: 'keyboard-key', category: 'click', nameAr: 'زر كيبورد', duration: 0.2 },
  { id: 'ui-select', category: 'click', nameAr: 'اختيار', duration: 0.2 },
  { id: 'digital-click', category: 'click', nameAr: 'كليك رقمي', duration: 0.1 },

  // تنبيهات وأجراس (Alerts & Bells)
  { id: 'success-bell', category: 'alert', nameAr: 'جرس نجاح', duration: 0.8 },
  { id: 'confirm-chime', category: 'alert', nameAr: 'تأكيد', duration: 0.4 },
  { id: 'soft-alert', category: 'alert', nameAr: 'تنبيه لطيف', duration: 0.5 },
  { id: 'cash-register', category: 'alert', nameAr: 'كاشير عملات', duration: 0.7 },
  { id: 'error-buzz', category: 'alert', nameAr: 'خطأ', duration: 0.4 },

  // كاميرا وفلاش (Camera & Glitch)
  { id: 'dslr-shutter', category: 'camera', nameAr: 'غالق كاميرا DSLR', duration: 0.2 },
  { id: 'camera-flash', category: 'camera', nameAr: 'وميض فلاش', duration: 0.6 },
  { id: 'glitch-static', category: 'camera', nameAr: 'تشويش جليتش', duration: 0.5 },
  { id: 'tape-rewind', category: 'camera', nameAr: 'تراجع شريط', duration: 0.6 },

  // كوميديا وتفاعل (Comedy & Reactions)
  { id: 'comedy-horn', category: 'comedy', nameAr: 'زمور مضحك', duration: 0.5 },
  { id: 'cartoon-fall', category: 'comedy', nameAr: 'سقوط كرتوني', duration: 0.6 },
  { id: 'bouncy-boing', category: 'comedy', nameAr: 'قفزة نطاطة', duration: 0.3 },
  { id: 'quick-clap', category: 'comedy', nameAr: 'تصفيق سريع', duration: 1.0 },
  { id: 'light-surprise', category: 'comedy', nameAr: 'دهشة خفيفة', duration: 0.4 },
];

let sharedSfxCtx: AudioContext | null = null;
let activePreviewGain: GainNode | null = null;
const noiseCache: WeakMap<BaseAudioContext, AudioBuffer> = new WeakMap();

function getPreviewCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedSfxCtx || sharedSfxCtx.state === 'closed') {
    sharedSfxCtx = new Ctor();
  }
  if (sharedSfxCtx.state === 'suspended') {
    sharedSfxCtx.resume().catch(() => undefined);
  }
  return sharedSfxCtx;
}

/**
 * Suspends the shared preview AudioContext WITHOUT closing it (used on pause or text selection).
 */
export function suspendSfxPreviewCtx(): void {
  if (!sharedSfxCtx) return;
  try {
    if (sharedSfxCtx.state === 'running') {
      sharedSfxCtx.suspend().catch(() => undefined);
    }
  } catch {
    // ignore suspend errors
  }
}

/**
 * Closes the shared preview AudioContext strictly when leaving the editor or resetting a project.
 */
export function closeSfxPreviewCtx(): void {
  if (!sharedSfxCtx) return;
  try {
    if (activePreviewGain) {
      activePreviewGain.disconnect();
      activePreviewGain = null;
    }
    if (sharedSfxCtx.state === 'running') {
      sharedSfxCtx.suspend().catch(() => undefined);
    }
    if (sharedSfxCtx.state !== 'closed') {
      sharedSfxCtx.close().catch(() => undefined);
    }
  } catch {
    // ignore close errors
  } finally {
    sharedSfxCtx = null;
  }
}

export async function resumeSfxPreviewCtx(): Promise<void> {
  const ctx = getPreviewCtx();
  if (ctx && ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      // ignore resume errors
    }
  }
}

function getLongNoiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  const cached = noiseCache.get(ctx);
  if (cached) return cached;
  const len = Math.max(1, Math.floor(ctx.sampleRate * 2.0));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    b0 = 0.96 * b0 + w * 0.08;
    b1 = 0.85 * b1 + w * 0.16;
    d[i] = Math.max(-1, Math.min(1, b0 + b1 + w * 0.48));
  }
  noiseCache.set(ctx, buf);
  return buf;
}

function playNoiseSweep(
  ctx: BaseAudioContext,
  dest: AudioNode,
  t: number,
  dur: number,
  fStart: number,
  fPeak: number,
  fEnd: number,
  q: number,
  peakGain: number,
  type: BiquadFilterType = 'bandpass'
) {
  const src = ctx.createBufferSource();
  src.buffer = getLongNoiseBuffer(ctx);
  const flt = ctx.createBiquadFilter();
  flt.type = type;
  flt.Q.setValueAtTime(q, t);
  flt.frequency.setValueAtTime(Math.max(40, fStart), t);
  flt.frequency.exponentialRampToValueAtTime(Math.max(40, fPeak), t + dur * 0.42);
  flt.frequency.exponentialRampToValueAtTime(Math.max(40, fEnd), t + dur);

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.001, t);
  g.gain.linearRampToValueAtTime(peakGain, t + dur * 0.35);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);

  src.connect(flt);
  flt.connect(g);
  g.connect(dest);
  src.start(t);
  src.stop(t + dur + 0.04);
}

function playTone(
  ctx: BaseAudioContext,
  dest: AudioNode,
  t: number,
  dur: number,
  fStart: number,
  fEnd: number,
  oscType: OscillatorType,
  peakGain: number,
  attack = 0.005
) {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = oscType;
  osc.frequency.setValueAtTime(Math.max(20, fStart), t);
  if (fEnd !== fStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), t + dur);
  }
  g.gain.setValueAtTime(0.001, t);
  g.gain.linearRampToValueAtTime(peakGain, t + Math.min(attack, dur * 0.4));
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g);
  g.connect(dest);
  osc.start(t);
  osc.stop(t + dur + 0.03);
}

/**
 * Generates any of the 38 studio SFX directly through Web Audio API.
 * Safe for both live preview AudioContext and MediaStream export AudioContext.
 */
export function triggerLibrarySfx(
  ctx: BaseAudioContext,
  destination: AudioNode,
  sfxId: string,
  volume = 1.0,
  when?: number
): void {
  if (volume <= 0.005) return;
  const t = Math.max(ctx.currentTime, when ?? ctx.currentTime);
  const master = ctx.createGain();
  master.gain.setValueAtTime(Math.min(1.25, Math.max(0, volume)), t);
  master.connect(destination);

  try {
    switch (sfxId) {
      // --- WHOOSH & TRANSITIONS (distinct, unmistakable signatures) ---
      case 'whoosh-fast':
        // Fast high-velocity whip-swoosh with crisp transient punch
        playNoiseSweep(ctx, master, t, 0.28, 360, 5200, 480, 1.9, 1.0, 'bandpass');
        playTone(ctx, master, t, 0.14, 300, 68, 'triangle', 0.52, 0.004);
        playNoiseSweep(ctx, master, t + 0.05, 0.16, 1800, 6200, 1400, 2.5, 0.45, 'highpass');
        break;
      case 'air-soft':
        // Gentle, slow, breathy wind wash (low-mid, warm, zero punch)
        playNoiseSweep(ctx, master, t, 0.58, 220, 980, 180, 0.55, 0.65, 'lowpass');
        playNoiseSweep(ctx, master, t + 0.04, 0.5, 480, 1280, 320, 0.7, 0.4, 'bandpass');
        break;
      case 'page-flip':
        // Realistic crisp paper snap + double fold rustle
        playNoiseSweep(ctx, master, t, 0.075, 2900, 6400, 2200, 3.2, 0.92, 'highpass');
        playTone(ctx, master, t + 0.015, 0.04, 1400, 620, 'triangle', 0.32, 0.002);
        playNoiseSweep(ctx, master, t + 0.11, 0.22, 1100, 3600, 880, 1.8, 0.85, 'bandpass');
        playNoiseSweep(ctx, master, t + 0.26, 0.09, 2400, 4800, 1600, 2.4, 0.45, 'highpass');
        break;
      case 'slide-smooth':
        // Silky metallic upward harmonic glide (distinct tonal pitch rise)
        playTone(ctx, master, t, 0.38, 240, 1380, 'sine', 0.42, 0.02);
        playTone(ctx, master, t, 0.36, 480, 2120, 'triangle', 0.22, 0.025);
        playNoiseSweep(ctx, master, t, 0.38, 1200, 5400, 2800, 2.6, 0.55, 'bandpass');
        break;
      case 'cine-transition':
        // Massive Hollywood reverse-suck swell + deep sub-bass drop boom
        playNoiseSweep(ctx, master, t, 0.36, 120, 1800, 3400, 1.3, 0.85, 'bandpass');
        playTone(ctx, master, t, 0.34, 70, 240, 'sawtooth', 0.18, 0.28);
        playTone(ctx, master, t + 0.3, 0.58, 165, 30, 'sine', 1.0, 0.008);
        playTone(ctx, master, t + 0.3, 0.26, 260, 54, 'triangle', 0.52, 0.006);
        playNoiseSweep(ctx, master, t + 0.3, 0.5, 1600, 340, 90, 0.8, 0.72, 'lowpass');
        break;

      // --- RISERS ---
      case 'riser-tension':
        playNoiseSweep(ctx, master, t, 1.5, 180, 4200, 5200, 1.4, 0.85);
        playTone(ctx, master, t, 1.48, 85, 640, 'sawtooth', 0.16, 1.1);
        playTone(ctx, master, t, 1.48, 127, 960, 'triangle', 0.22, 1.1);
        break;
      case 'crystal-shimmer':
        [1046, 1318, 1568, 2093, 2637].forEach((freq, i) => {
          playTone(ctx, master, t + i * 0.09, 0.75, freq, freq * 1.03, 'sine', 0.28, 0.02);
        });
        playNoiseSweep(ctx, master, t, 1.0, 3500, 7500, 4000, 3.0, 0.25, 'highpass');
        break;
      case 'magic-glow':
        [523, 659, 784, 1046, 1318].forEach((freq, i) => {
          playTone(ctx, master, t + i * 0.075, 0.55, freq * 0.95, freq * 1.15, 'triangle', 0.28, 0.03);
        });
        break;
      case 'pulse-rise':
        for (let i = 0; i < 6; i++) {
          const dt = i * 0.14;
          playTone(ctx, master, t + dt, 0.14, 180 + i * 95, 220 + i * 110, 'triangle', 0.25 + i * 0.09, 0.015);
        }
        playNoiseSweep(ctx, master, t, 0.95, 300, 2600, 3600, 1.5, 0.55);
        break;

      // --- HITS & BOOMS ---
      case 'hit-deep':
        playTone(ctx, master, t, 0.55, 165, 34, 'sine', 1.0, 0.005);
        playTone(ctx, master, t, 0.18, 320, 62, 'triangle', 0.55, 0.004);
        playNoiseSweep(ctx, master, t, 0.16, 1400, 450, 140, 0.8, 0.45, 'lowpass');
        break;
      case 'boom-cinema':
        playTone(ctx, master, t, 1.15, 140, 28, 'sine', 1.0, 0.008);
        playNoiseSweep(ctx, master, t, 1.1, 2200, 480, 90, 0.7, 0.95, 'lowpass');
        playTone(ctx, master, t, 0.4, 210, 45, 'sawtooth', 0.35, 0.005);
        break;
      case 'sonar-hit':
        playTone(ctx, master, t, 1.35, 1180, 1165, 'sine', 0.75, 0.005);
        playTone(ctx, master, t, 0.9, 2360, 2330, 'sine', 0.22, 0.006);
        playTone(ctx, master, t, 0.45, 110, 52, 'sine', 0.45, 0.01);
        break;
      case 'punch-strong':
        playTone(ctx, master, t, 0.22, 240, 48, 'triangle', 1.0, 0.003);
        playNoiseSweep(ctx, master, t, 0.14, 1800, 700, 220, 1.1, 0.9, 'bandpass');
        break;
      case 'heartbeat':
        playTone(ctx, master, t, 0.22, 95, 42, 'sine', 0.95, 0.01);
        playTone(ctx, master, t + 0.02, 0.14, 140, 55, 'triangle', 0.35, 0.005);
        playTone(ctx, master, t + 0.28, 0.28, 86, 36, 'sine', 0.85, 0.01);
        break;

      // --- POPS & BUBBLES ---
      case 'pop-tch':
        playTone(ctx, master, t, 0.09, 980, 165, 'triangle', 0.9, 0.003);
        playNoiseSweep(ctx, master, t, 0.055, 2900, 5000, 2400, 1.4, 0.85, 'highpass');
        break;
      case 'bubble-soft':
        playTone(ctx, master, t, 0.14, 260, 1180, 'sine', 0.95, 0.008);
        playTone(ctx, master, t + 0.02, 0.1, 520, 1950, 'sine', 0.3, 0.005);
        break;
      case 'balloon-pop':
        playNoiseSweep(ctx, master, t, 0.1, 2400, 800, 260, 0.9, 1.0, 'bandpass');
        playTone(ctx, master, t, 0.18, 420, 68, 'sine', 0.9, 0.002);
        break;
      case 'double-pop':
        playTone(ctx, master, t, 0.09, 320, 1080, 'sine', 0.85, 0.004);
        playTone(ctx, master, t + 0.11, 0.11, 440, 1420, 'sine', 0.9, 0.004);
        break;
      case 'water-drop':
        playTone(ctx, master, t, 0.11, 580, 1650, 'sine', 0.85, 0.003);
        break;

      // --- CLICKS & TYPING ---
      case 'mouse-click':
        playNoiseSweep(ctx, master, t, 0.03, 3600, 4800, 2200, 2.5, 0.95, 'bandpass');
        playTone(ctx, master, t, 0.028, 1600, 240, 'square', 0.38, 0.001);
        break;
      case 'typewriter-clack':
        [0, 0.1, 0.21, 0.3].forEach((offset, i) => {
          playNoiseSweep(ctx, master, t + offset, 0.038, 2200 + i * 160, 3200, 1600, 1.8, 0.85);
          playTone(ctx, master, t + offset, 0.035, 420 + i * 35, 115, 'triangle', 0.55, 0.002);
        });
        break;
      case 'keyboard-key':
        playNoiseSweep(ctx, master, t, 0.045, 2400, 3600, 1500, 2.2, 0.78);
        playTone(ctx, master, t + 0.002, 0.05, 520, 150, 'triangle', 0.5, 0.002);
        break;
      case 'ui-select':
        playTone(ctx, master, t, 0.09, 740, 1120, 'sine', 0.65, 0.004);
        playTone(ctx, master, t + 0.045, 0.08, 1120, 1480, 'sine', 0.45, 0.004);
        break;
      case 'digital-click':
        playTone(ctx, master, t, 0.045, 2100, 880, 'square', 0.42, 0.001);
        playNoiseSweep(ctx, master, t, 0.025, 4200, 5600, 3200, 3.0, 0.65, 'highpass');
        break;

      // --- ALERTS & BELLS ---
      case 'success-bell':
        playTone(ctx, master, t, 0.75, 1046.5, 1046.5, 'sine', 0.58, 0.005); // C6
        playTone(ctx, master, t + 0.09, 0.7, 1318.5, 1318.5, 'sine', 0.52, 0.005); // E6
        playTone(ctx, master, t + 0.18, 0.62, 1568, 1568, 'sine', 0.48, 0.005); // G6
        break;
      case 'confirm-chime':
        playTone(ctx, master, t, 0.2, 880, 880, 'sine', 0.6, 0.005);
        playTone(ctx, master, t + 0.09, 0.3, 1318.5, 1318.5, 'sine', 0.65, 0.005);
        break;
      case 'soft-alert':
        playTone(ctx, master, t, 0.48, 698.5, 698.5, 'triangle', 0.45, 0.015);
        playTone(ctx, master, t + 0.12, 0.36, 1046.5, 1046.5, 'sine', 0.38, 0.015);
        break;
      case 'cash-register':
        playNoiseSweep(ctx, master, t, 0.08, 3200, 5200, 2400, 2.0, 0.65);
        playTone(ctx, master, t + 0.06, 0.58, 2093, 2093, 'sine', 0.58, 0.004);
        playTone(ctx, master, t + 0.12, 0.52, 2637, 2637, 'sine', 0.48, 0.004);
        playTone(ctx, master, t + 0.18, 0.48, 3136, 3136, 'sine', 0.35, 0.004);
        break;
      case 'error-buzz':
        playTone(ctx, master, t, 0.18, 260, 230, 'sawtooth', 0.45, 0.005);
        playTone(ctx, master, t + 0.16, 0.22, 195, 165, 'sawtooth', 0.48, 0.005);
        break;

      // --- CAMERA & GLITCH ---
      case 'dslr-shutter':
        playNoiseSweep(ctx, master, t, 0.045, 2800, 4800, 1200, 1.5, 0.95);
        playTone(ctx, master, t, 0.035, 620, 120, 'triangle', 0.6, 0.001);
        playNoiseSweep(ctx, master, t + 0.065, 0.04, 2200, 3800, 950, 1.8, 0.78);
        break;
      case 'camera-flash':
        playNoiseSweep(ctx, master, t, 0.07, 4000, 7200, 1800, 1.2, 0.85, 'highpass');
        playTone(ctx, master, t + 0.03, 0.54, 1850, 4400, 'sine', 0.24, 0.08);
        break;
      case 'glitch-static':
        for (let i = 0; i < 6; i++) {
          const dt = i * 0.075;
          playNoiseSweep(ctx, master, t + dt, 0.055, 800 + i * 700, 4500, 1100, 3.0, 0.72);
          playTone(ctx, master, t + dt, 0.05, 180 + (i % 3) * 440, 110 + i * 260, 'square', 0.35, 0.001);
        }
        break;
      case 'tape-rewind':
        playNoiseSweep(ctx, master, t, 0.56, 300, 3600, 6200, 1.6, 0.68);
        playTone(ctx, master, t, 0.56, 180, 1480, 'sawtooth', 0.28, 0.04);
        break;

      // --- COMEDY & REACTIONS ---
      case 'comedy-horn':
        playTone(ctx, master, t, 0.2, 392, 415, 'sawtooth', 0.48, 0.01);
        playTone(ctx, master, t, 0.2, 523, 554, 'square', 0.22, 0.01);
        playTone(ctx, master, t + 0.22, 0.26, 392, 380, 'sawtooth', 0.48, 0.01);
        break;
      case 'cartoon-fall':
        playTone(ctx, master, t, 0.55, 1380, 195, 'sine', 0.68, 0.01);
        playTone(ctx, master, t + 0.52, 0.1, 140, 48, 'triangle', 0.65, 0.004);
        break;
      case 'bouncy-boing': {
        const osc = ctx.createOscillator();
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(210, t);
        osc.frequency.exponentialRampToValueAtTime(520, t + 0.28);
        lfo.frequency.setValueAtTime(26, t);
        lfoGain.gain.setValueAtTime(95, t);
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.85, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
        osc.connect(g);
        g.connect(master);
        osc.start(t);
        lfo.start(t);
        osc.stop(t + 0.32);
        lfo.stop(t + 0.32);
        break;
      }
      case 'quick-clap':
        [0, 0.16, 0.32, 0.48, 0.64, 0.8].forEach((offset, i) => {
          playNoiseSweep(
            ctx,
            master,
            t + offset,
            0.09,
            1100 + (i % 2) * 350,
            2400,
            900,
            1.1,
            0.72 - i * 0.05
          );
        });
        break;
      case 'light-surprise':
        playTone(ctx, master, t, 0.18, 440, 880, 'triangle', 0.55, 0.008);
        playTone(ctx, master, t + 0.14, 0.22, 880, 1175, 'sine', 0.58, 0.008);
        break;

      default:
        playTone(ctx, master, t, 0.15, 680, 220, 'triangle', 0.75, 0.004);
    }
  } catch {
    // ignore Web Audio scheduling errors
  }
}

export function previewLibrarySfx(sfxId: string, volume = 1.0): void {
  const ctx = getPreviewCtx();
  if (!ctx) return;
  // Fade out previous preview node so rapid taps clearly play ONLY the newly selected SFX
  if (activePreviewGain) {
    try {
      const now = ctx.currentTime;
      activePreviewGain.gain.cancelScheduledValues(now);
      activePreviewGain.gain.setValueAtTime(Math.max(0.001, activePreviewGain.gain.value), now);
      activePreviewGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
    } catch {
      // ignore if already disconnected
    }
  }
  const bus = ctx.createGain();
  bus.gain.setValueAtTime(1.0, ctx.currentTime);
  bus.connect(ctx.destination);
  activePreviewGain = bus;
  triggerLibrarySfx(ctx, bus, sfxId, volume);
}

/**
 * Finds all cut/transition boundary timestamps between consecutive clips on primary Track 1.
 */
export function getTimelineCutPoints(clips: VideoClip[]): number[] {
  const track1 = clips
    .filter((c) => (c.track ?? 1) === 1)
    .sort((a, b) => a.start - b.start);
  if (track1.length < 2) return [];

  const cuts: number[] = [];
  for (let i = 1; i < track1.length; i++) {
    const prev = track1[i - 1];
    const curr = track1[i];
    const prevEnd = prev.start + prev.duration;
    // Midpoint handles contiguous cuts (prevEnd === curr.start), tiny gaps, or overlaps cleanly
    const boundary = Number(((prevEnd + curr.start) / 2).toFixed(2));
    if (boundary <= 0.05) continue;
    if (cuts.length === 0 || Math.abs(boundary - cuts[cuts.length - 1]) > 0.12) {
      cuts.push(boundary);
    }
  }
  return cuts;
}

const WHOOSH_IDS = new Set(
  SFX_LIBRARY.filter((item) => item.category === 'whoosh').map((item) => item.id)
);

/**
 * Returns true if an existing TimelineSfxEvent is a transition SFX positioned at one of the cut points.
 */
export function isSfxAtCutPoint(ev: TimelineSfxEvent, cutPoints: number[]): boolean {
  if (ev.kind === 'transition') return true;
  if (cutPoints.length === 0) return false;
  const center = ev.start + Math.max(0.05, ev.duration) / 2;
  const nearCut = cutPoints.some(
    (cut) =>
      Math.abs(center - cut) <= Math.max(0.55, ev.duration * 0.85) ||
      Math.abs(ev.start - cut) <= 0.45
  );
  return nearCut;
}

import { CaptionItem, CaptionSfxType } from '../types/editor';

let sharedPreviewCtx: AudioContext | null = null;
const noiseBufferCache: WeakMap<BaseAudioContext, AudioBuffer> = new WeakMap();

function getPreviewAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedPreviewCtx || sharedPreviewCtx.state === 'closed') {
    sharedPreviewCtx = new Ctor();
  }
  if (sharedPreviewCtx.state === 'suspended') {
    sharedPreviewCtx.resume().catch(() => undefined);
  }
  return sharedPreviewCtx;
}

/**
 * Suspends the shared caption SFX AudioContext WITHOUT destroying it (used when pausing or editing captions).
 */
export function suspendCaptionSfxCtx(): void {
  if (!sharedPreviewCtx) return;
  try {
    if (sharedPreviewCtx.state === 'running') {
      sharedPreviewCtx.suspend().catch(() => undefined);
    }
  } catch {
    // ignore suspend errors
  }
}

/**
 * Closes the shared caption SFX AudioContext strictly when leaving the editor or resetting a project.
 */
export function closeCaptionSfxCtx(): void {
  if (!sharedPreviewCtx) return;
  try {
    if (sharedPreviewCtx.state === 'running') {
      sharedPreviewCtx.suspend().catch(() => undefined);
    }
    if (sharedPreviewCtx.state !== 'closed') {
      sharedPreviewCtx.close().catch(() => undefined);
    }
  } catch {
    // ignore close errors
  } finally {
    sharedPreviewCtx = null;
  }
}

export async function resumeCaptionSfxCtx(): Promise<void> {
  const ctx = getPreviewAudioContext();
  if (ctx && ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      // ignore resume errors
    }
  }
}

function getNoiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  const existing = noiseBufferCache.get(ctx);
  if (existing) return existing;
  const length = Math.max(1, Math.floor(ctx.sampleRate * 0.4));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  // Crisp broadband + warm pink mix for energetic whoosh/click/typewriter textures
  let b0 = 0;
  let b1 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.94 * b0 + white * 0.1;
    b1 = 0.8 * b1 + white * 0.2;
    data[i] = Math.max(-1, Math.min(1, b0 + b1 + white * 0.45));
  }
  noiseBufferCache.set(ctx, buffer);
  return buffer;
}

/**
 * Plays 1 of 8 loud, crisp synthesized motion SFX directly into any AudioContext destination.
 * Base Gain = 1.0 (0%..150% user slider maps cleanly with zero clipping).
 */
export function triggerCaptionSfx(
  ctx: BaseAudioContext,
  destination: AudioNode,
  type: CaptionSfxType,
  volume = 1.0,
  when?: number
): void {
  if (type === 'none' || volume <= 0.005) return;
  const startAt = Math.max(ctx.currentTime, when ?? ctx.currentTime);
  const vol = Math.max(0, Math.min(1.5, volume));

  // Route through a fast master gain (with mild soft ceiling at high slider settings)
  const master = ctx.createGain();
  master.gain.setValueAtTime(Math.min(1.35, vol), startAt);
  master.connect(destination);

  try {
    if (type === 'soft-pop') {
      // Loud & crisp "Tch / Pop"
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(920, startAt);
      osc.frequency.exponentialRampToValueAtTime(165, startAt + 0.075);
      gain.gain.setValueAtTime(0.001, startAt);
      gain.gain.linearRampToValueAtTime(0.85, startAt + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.085);
      osc.connect(gain);
      gain.connect(master);
      osc.start(startAt);
      osc.stop(startAt + 0.095);

      const nSrc = ctx.createBufferSource();
      nSrc.buffer = getNoiseBuffer(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(2800, startAt);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.001, startAt);
      nGain.gain.linearRampToValueAtTime(0.75, startAt + 0.002);
      nGain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.04);
      nSrc.connect(hp);
      hp.connect(nGain);
      nGain.connect(master);
      nSrc.start(startAt);
      nSrc.stop(startAt + 0.048);
    } else if (type === 'bubble-pop') {
      // Bouncy hollow upward pitch bubble pop
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(230, startAt);
      osc.frequency.exponentialRampToValueAtTime(1080, startAt + 0.085);
      gain.gain.setValueAtTime(0.001, startAt);
      gain.gain.linearRampToValueAtTime(0.95, startAt + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.11);
      osc.connect(gain);
      gain.connect(master);
      osc.start(startAt);
      osc.stop(startAt + 0.12);

      // Little harmonic overtone sparkle
      const over = ctx.createOscillator();
      const oGain = ctx.createGain();
      over.type = 'sine';
      over.frequency.setValueAtTime(460, startAt);
      over.frequency.exponentialRampToValueAtTime(1850, startAt + 0.07);
      oGain.gain.setValueAtTime(0.001, startAt);
      oGain.gain.linearRampToValueAtTime(0.38, startAt + 0.006);
      oGain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.075);
      over.connect(oGain);
      oGain.connect(master);
      over.start(startAt);
      over.stop(startAt + 0.085);
    } else if (type === 'whoosh') {
      // Strong fast air whoosh sweep
      const nSrc = ctx.createBufferSource();
      nSrc.buffer = getNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.setValueAtTime(1.15, startAt);
      bp.frequency.setValueAtTime(260, startAt);
      bp.frequency.exponentialRampToValueAtTime(3200, startAt + 0.085);
      bp.frequency.exponentialRampToValueAtTime(480, startAt + 0.22);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, startAt);
      gain.gain.linearRampToValueAtTime(1.0, startAt + 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.24);

      nSrc.connect(bp);
      bp.connect(gain);
      gain.connect(master);
      nSrc.start(startAt);
      nSrc.stop(startAt + 0.26);
    } else if (type === 'click') {
      // Sharp crisp digital UI click
      const nSrc = ctx.createBufferSource();
      nSrc.buffer = getNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.setValueAtTime(2.6, startAt);
      bp.frequency.setValueAtTime(3400, startAt);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.001, startAt);
      nGain.gain.linearRampToValueAtTime(1.0, startAt + 0.0015);
      nGain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.028);
      nSrc.connect(bp);
      bp.connect(nGain);
      nGain.connect(master);
      nSrc.start(startAt);
      nSrc.stop(startAt + 0.036);

      const body = ctx.createOscillator();
      const bGain = ctx.createGain();
      body.type = 'square';
      body.frequency.setValueAtTime(1450, startAt);
      body.frequency.exponentialRampToValueAtTime(210, startAt + 0.022);
      bGain.gain.setValueAtTime(0.001, startAt);
      bGain.gain.linearRampToValueAtTime(0.45, startAt + 0.0015);
      bGain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.026);
      body.connect(bGain);
      bGain.connect(master);
      body.start(startAt);
      body.stop(startAt + 0.034);
    } else if (type === 'swoosh') {
      // Silky high-speed slide swoosh
      const nSrc = ctx.createBufferSource();
      nSrc.buffer = getNoiseBuffer(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.Q.setValueAtTime(1.6, startAt);
      hp.frequency.setValueAtTime(850, startAt);
      hp.frequency.exponentialRampToValueAtTime(4600, startAt + 0.14);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, startAt);
      gain.gain.linearRampToValueAtTime(0.92, startAt + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.165);
      nSrc.connect(hp);
      hp.connect(gain);
      gain.connect(master);
      nSrc.start(startAt);
      nSrc.stop(startAt + 0.19);
    } else if (type === 'ding') {
      // Clean bright confirmation chime
      const f1 = ctx.createOscillator();
      const g1 = ctx.createGain();
      f1.type = 'sine';
      f1.frequency.setValueAtTime(1318.5, startAt); // E6
      g1.gain.setValueAtTime(0.001, startAt);
      g1.gain.linearRampToValueAtTime(0.68, startAt + 0.005);
      g1.gain.exponentialRampToValueAtTime(0.001, startAt + 0.34);
      f1.connect(g1);
      g1.connect(master);
      f1.start(startAt);
      f1.stop(startAt + 0.36);

      const f2 = ctx.createOscillator();
      const g2 = ctx.createGain();
      f2.type = 'sine';
      f2.frequency.setValueAtTime(2637, startAt); // E7
      g2.gain.setValueAtTime(0.001, startAt);
      g2.gain.linearRampToValueAtTime(0.32, startAt + 0.004);
      g2.gain.exponentialRampToValueAtTime(0.001, startAt + 0.2);
      f2.connect(g2);
      g2.connect(master);
      f2.start(startAt);
      f2.stop(startAt + 0.22);
    } else if (type === 'typewriter') {
      // Mechanical typewriter clack + metallic snap
      const nSrc = ctx.createBufferSource();
      nSrc.buffer = getNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.setValueAtTime(1.8, startAt);
      bp.frequency.setValueAtTime(1950, startAt);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.001, startAt);
      nGain.gain.linearRampToValueAtTime(0.95, startAt + 0.002);
      nGain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.036);
      nSrc.connect(bp);
      bp.connect(nGain);
      nGain.connect(master);
      nSrc.start(startAt);
      nSrc.stop(startAt + 0.045);

      const clack = ctx.createOscillator();
      const cGain = ctx.createGain();
      clack.type = 'triangle';
      clack.frequency.setValueAtTime(420, startAt + 0.003);
      clack.frequency.exponentialRampToValueAtTime(115, startAt + 0.038);
      cGain.gain.setValueAtTime(0.001, startAt + 0.003);
      cGain.gain.linearRampToValueAtTime(0.7, startAt + 0.006);
      cGain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.042);
      clack.connect(cGain);
      cGain.connect(master);
      clack.start(startAt + 0.003);
      clack.stop(startAt + 0.048);
    } else if (type === 'sub-thump') {
      // Punchy deep bass thump
      const sub = ctx.createOscillator();
      const sGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(155, startAt);
      sub.frequency.exponentialRampToValueAtTime(42, startAt + 0.16);
      sGain.gain.setValueAtTime(0.001, startAt);
      sGain.gain.linearRampToValueAtTime(1.0, startAt + 0.006);
      sGain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.22);
      sub.connect(sGain);
      sGain.connect(master);
      sub.start(startAt);
      sub.stop(startAt + 0.24);

      // Tiny punch transient on top
      const kick = ctx.createOscillator();
      const kGain = ctx.createGain();
      kick.type = 'triangle';
      kick.frequency.setValueAtTime(280, startAt);
      kick.frequency.exponentialRampToValueAtTime(70, startAt + 0.035);
      kGain.gain.setValueAtTime(0.001, startAt);
      kGain.gain.linearRampToValueAtTime(0.55, startAt + 0.003);
      kGain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.04);
      kick.connect(kGain);
      kGain.connect(master);
      kick.start(startAt);
      kick.stop(startAt + 0.048);
    }
  } catch {
    // ignore Web Audio scheduling errors
  }
}

export function previewCaptionSfx(type: CaptionSfxType, volume = 1.0): void {
  if (type === 'none') return;
  const ctx = getPreviewAudioContext();
  if (!ctx) return;
  triggerCaptionSfx(ctx, ctx.destination, type, volume);
}

/**
 * Returns the unique cue identifier currently active for a caption/word so playback
 * and export fire the SFX exactly once per line or per spoken word.
 */
export function getActiveCaptionSfxCueKey(
  captions: CaptionItem[],
  timelineTime: number,
  trigger: 'line' | 'word'
): string | null {
  const active = captions.find((c) => timelineTime >= c.start && timelineTime <= c.end);
  if (!active) return null;
  if (trigger === 'line') {
    return `line:${active.id}`;
  }
  const words = active.text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 1) return `word:${active.id}:0`;
  const dur = Math.max(0.2, active.end - active.start);
  const progress = Math.max(0, Math.min(0.999, (timelineTime - active.start) / dur));
  const idx = Math.floor(progress * words.length);
  return `word:${active.id}:${idx}`;
}

/**
 * Resolves the active cue key, SFX sound type, and volume for the current timeline time.
 * Per-caption `sfxId` takes full precedence over the global setting:
 * - `sfxId: 'none'` explicitly mutes this specific sentence.
 * - `sfxId: <type>` plays that sentence's chosen sound even if global SFX is disabled.
 * - `sfxId: undefined` inherits the global `captionSfx` configuration.
 */
export function resolveCaptionSfxCue(
  captions: CaptionItem[],
  timelineTime: number,
  globalSfx?: { enabled: boolean; type: CaptionSfxType; volume: number; trigger: 'line' | 'word' }
): { cueKey: string | null; sfxType: CaptionSfxType; volume: number } {
  const trigger = globalSfx?.trigger || 'line';
  const active = captions.find((c) => timelineTime >= c.start && timelineTime <= c.end);
  if (!active) {
    return { cueKey: null, sfxType: 'none', volume: 0 };
  }

  let cueKey = `line:${active.id}`;
  if (trigger === 'word') {
    const words = active.text.trim().split(/\s+/).filter(Boolean);
    if (words.length <= 1) {
      cueKey = `word:${active.id}:0`;
    } else {
      const dur = Math.max(0.2, active.end - active.start);
      const progress = Math.max(0, Math.min(0.999, (timelineTime - active.start) / dur));
      cueKey = `word:${active.id}:${Math.floor(progress * words.length)}`;
    }
  }

  const baseVolume = globalSfx?.volume ?? 1.0;

  if (active.sfxId !== undefined) {
    if (active.sfxId === 'none' || baseVolume <= 0.005) {
      return { cueKey, sfxType: 'none', volume: 0 };
    }
    return { cueKey, sfxType: active.sfxId, volume: baseVolume };
  }

  if (globalSfx?.enabled && globalSfx.type !== 'none' && baseVolume > 0.005) {
    return { cueKey, sfxType: globalSfx.type, volume: baseVolume };
  }

  return { cueKey, sfxType: 'none', volume: 0 };
}

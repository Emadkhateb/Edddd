import { CaptionItem, CaptionSfxType } from '../types/editor';

let sharedPreviewCtx: AudioContext | null = null;
let noiseBufferCache: WeakMap<BaseAudioContext, AudioBuffer> = new WeakMap();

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

function getNoiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  const existing = noiseBufferCache.get(ctx);
  if (existing) return existing;
  const length = Math.max(1, Math.floor(ctx.sampleRate * 0.25));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  // Subtle pink-ish noise for smoother whoosh/tick textures
  let b0 = 0;
  let b1 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.96 * b0 + white * 0.08;
    b1 = 0.85 * b1 + white * 0.16;
    data[i] = Math.max(-1, Math.min(1, b0 + b1 + white * 0.28));
  }
  noiseBufferCache.set(ctx, buffer);
  return buffer;
}

/**
 * Plays a crisp, synthesized EditFast-style caption motion sound directly into any AudioContext destination.
 * Works identically during live Preview and inside MediaRecorder Export AudioContext!
 */
export function triggerCaptionSfx(
  ctx: BaseAudioContext,
  destination: AudioNode,
  type: CaptionSfxType,
  volume = 0.45,
  when?: number
): void {
  if (type === 'none' || volume <= 0.005) return;
  const startAt = Math.max(ctx.currentTime, when ?? ctx.currentTime);
  const vol = Math.max(0, Math.min(1.5, volume));

  try {
    if (type === 'soft-pop') {
      // Soft EditFast "tch / pop" bubble sound
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(590, startAt);
      osc.frequency.exponentialRampToValueAtTime(165, startAt + 0.055);
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.linearRampToValueAtTime(0.32 * vol, startAt + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.068);
      osc.connect(gain);
      gain.connect(destination);
      osc.start(startAt);
      osc.stop(startAt + 0.075);

      // Tiny airy "tch" transient on top
      const nSrc = ctx.createBufferSource();
      nSrc.buffer = getNoiseBuffer(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(3400, startAt);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.0001, startAt);
      nGain.gain.linearRampToValueAtTime(0.14 * vol, startAt + 0.003);
      nGain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.022);
      nSrc.connect(hp);
      hp.connect(nGain);
      nGain.connect(destination);
      nSrc.start(startAt);
      nSrc.stop(startAt + 0.03);
    } else if (type === 'whoosh') {
      // Quick airy whoosh sweep for sentence transitions
      const nSrc = ctx.createBufferSource();
      nSrc.buffer = getNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.setValueAtTime(1.4, startAt);
      bp.frequency.setValueAtTime(360, startAt);
      bp.frequency.exponentialRampToValueAtTime(2500, startAt + 0.065);
      bp.frequency.exponentialRampToValueAtTime(720, startAt + 0.16);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.linearRampToValueAtTime(0.36 * vol, startAt + 0.055);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.17);

      nSrc.connect(bp);
      bp.connect(gain);
      gain.connect(destination);
      nSrc.start(startAt);
      nSrc.stop(startAt + 0.185);
    } else if (type === 'click') {
      // Crisp digital typewriter tick
      const nSrc = ctx.createBufferSource();
      nSrc.buffer = getNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.setValueAtTime(3.2, startAt);
      bp.frequency.setValueAtTime(2400, startAt);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.0001, startAt);
      nGain.gain.linearRampToValueAtTime(0.42 * vol, startAt + 0.002);
      nGain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.022);
      nSrc.connect(bp);
      bp.connect(nGain);
      nGain.connect(destination);
      nSrc.start(startAt);
      nSrc.stop(startAt + 0.028);

      const body = ctx.createOscillator();
      const bGain = ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(220, startAt);
      body.frequency.exponentialRampToValueAtTime(95, startAt + 0.018);
      bGain.gain.setValueAtTime(0.0001, startAt);
      bGain.gain.linearRampToValueAtTime(0.18 * vol, startAt + 0.002);
      bGain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.024);
      body.connect(bGain);
      bGain.connect(destination);
      body.start(startAt);
      body.stop(startAt + 0.028);
    }
  } catch {
    // ignore Web Audio scheduling errors
  }
}

export function previewCaptionSfx(type: CaptionSfxType, volume = 0.45): void {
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

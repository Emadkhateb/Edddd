import { SilenceRegion, TimelineMarker } from '../types/editor';

export async function analyzeAudioBuffer(url: string, barCount = 108): Promise<{
  duration: number;
  peaks: number[];
  beatTimes: number[];
  silences: SilenceRegion[];
}> {
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const resp = await fetch(url);
    const arrayBuf = await resp.arrayBuffer();
    const audioBuf = await ctx.decodeAudioData(arrayBuf);
    const channel = audioBuf.getChannelData(0);
    const duration = audioBuf.duration;

    // 1. Waveform peak extraction
    const blockSize = Math.max(1, Math.floor(channel.length / barCount));
    const peaks: number[] = [];
    for (let i = 0; i < barCount; i++) {
      let max = 0;
      const start = i * blockSize;
      const end = Math.min(channel.length, start + blockSize);
      for (let j = start; j < end; j += 4) {
        const v = Math.abs(channel[j]);
        if (v > max) max = v;
      }
      peaks.push(Math.max(0.05, Math.min(1, max)));
    }

    // 2. Energy-onset beat detection in 100ms windows
    const windowSize = Math.floor(audioBuf.sampleRate * 0.1);
    const energies: number[] = [];
    for (let i = 0; i < channel.length; i += windowSize) {
      let sum = 0;
      const end = Math.min(channel.length, i + windowSize);
      for (let j = i; j < end; j += 4) {
        sum += channel[j] * channel[j];
      }
      energies.push(Math.sqrt(sum / Math.max(1, (end - i) / 4)));
    }

    const avgEnergy = energies.reduce((a, b) => a + b, 0) / Math.max(1, energies.length);
    const beatTimes: number[] = [];
    let lastBeat = -1;
    for (let i = 1; i < energies.length - 1; i++) {
      const localAvg =
        energies
          .slice(Math.max(0, i - 6), Math.min(energies.length, i + 6))
          .reduce((a, b) => a + b, 0) / 12;
      const time = i * 0.1;
      if (
        energies[i] > Math.max(avgEnergy * 1.15, localAvg * 1.32) &&
        energies[i] >= energies[i - 1] &&
        energies[i] >= energies[i + 1] &&
        time - lastBeat >= 0.45
      ) {
        beatTimes.push(Number(time.toFixed(2)));
        lastBeat = time;
      }
    }

    // 3. RMS Silence detection (< 12% of average RMS for >= 0.5s)
    const silenceThreshold = Math.max(0.012, avgEnergy * 0.22);
    const silences: SilenceRegion[] = [];
    let silenceStart: number | null = null;
    for (let i = 0; i < energies.length; i++) {
      const t = i * 0.1;
      if (energies[i] < silenceThreshold) {
        if (silenceStart === null) silenceStart = t;
      } else if (silenceStart !== null) {
        if (t - silenceStart >= 0.5) {
          silences.push({ start: Number(silenceStart.toFixed(2)), end: Number(t.toFixed(2)) });
        }
        silenceStart = null;
      }
    }
    if (silenceStart !== null && duration - silenceStart >= 0.5) {
      silences.push({ start: Number(silenceStart.toFixed(2)), end: Number(duration.toFixed(2)) });
    }

    return { duration, peaks, beatTimes, silences };
  } finally {
    await ctx.close().catch(() => undefined);
  }
}

/**
 * Generates beat markers from existing waveform peaks when no uploaded audio file is present.
 */
export function detectBeatMarkersFromPeaks(
  peaks: number[],
  totalDuration: number,
  labelPrefix = 'إيقاع'
): TimelineMarker[] {
  if (!peaks.length || totalDuration <= 0) return [];
  const avg = peaks.reduce((a, b) => a + b, 0) / peaks.length;
  const markers: TimelineMarker[] = [];
  let lastTime = -1;
  for (let i = 1; i < peaks.length - 1; i++) {
    const t = (i / peaks.length) * totalDuration;
    if (
      peaks[i] > avg * 1.18 &&
      peaks[i] >= peaks[i - 1] &&
      peaks[i] >= peaks[i + 1] &&
      t - lastTime >= 0.9
    ) {
      markers.push({
        id: `beat-${i}-${Math.round(t * 100)}`,
        time: Number(t.toFixed(2)),
        label: `${labelPrefix} ${markers.length + 1}`,
        kind: 'beat',
      });
      lastTime = t;
    }
  }
  return markers.slice(0, 24);
}

/**
 * Soft ambient chord pulse synthesizer for the built-in sample timeline soundtrack.
 */
export class AmbientSynthEngine {
  private ctx: AudioContext | null = null;
  private gain: GainNode | null = null;
  private oscillators: OscillatorNode[] = [];
  private active = false;

  start(volume: number) {
    if (this.active) {
      this.setVolume(volume);
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    try {
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.value = Math.max(0, Math.min(0.18, volume * 0.14));

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 520;
      master.connect(filter);
      filter.connect(ctx.destination);

      // Warm cinema A-minor add9 pad
      const freqs = [110, 164.81, 220, 246.94];
      const oscs = freqs.map((f, idx) => {
        const osc = ctx.createOscillator();
        osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.value = f;
        osc.detune.value = (idx - 1.5) * 4;
        const g = ctx.createGain();
        g.gain.value = idx === 0 ? 0.45 : 0.2;
        osc.connect(g);
        g.connect(master);
        osc.start();
        return osc;
      });

      this.ctx = ctx;
      this.gain = master;
      this.oscillators = oscs;
      this.active = true;
    } catch {
      this.active = false;
    }
  }

  setVolume(volume: number) {
    if (this.gain && this.ctx) {
      this.gain.gain.setTargetAtTime(Math.max(0, Math.min(0.18, volume * 0.14)), this.ctx.currentTime, 0.08);
    }
  }

  stop() {
    if (!this.active) return;
    this.oscillators.forEach((o) => {
      try {
        o.stop();
        o.disconnect();
      } catch {
        // ignore stopped oscillators
      }
    });
    this.oscillators = [];
    this.gain = null;
    if (this.ctx) {
      this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
    this.active = false;
  }
}

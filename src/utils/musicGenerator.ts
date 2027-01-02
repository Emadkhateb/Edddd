/**
 * Generates a warm, clean, royalty-free stereo WAV music bed entirely client-side
 * (no external URLs or failing fetches) tailored to the selected montage pacing.
 */
export function generateBackgroundMusicWav(
  durationSec: number,
  pacing: 'fast' | 'medium' | 'cinematic' | 'documentary'
): { url: string; duration: number; peaks: number[] } {
  const sampleRate = 22050;
  const dur = Math.max(4, Math.min(90, Math.round(durationSec * 10) / 10));
  const numSamples = Math.floor(dur * sampleRate);
  const channels = 1;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) {
      view.setUint8(offset + i, s.charCodeAt(i));
    }
  };

  // Standard 16-bit PCM WAV header
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channels * 2, true);
  view.setUint16(32, channels * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  // Musical chords: warm minor atmospheric progression for documentary, Am9->Fmaj7->Cmaj9->G6 otherwise
  const isDoc = pacing === 'documentary';
  const chords: number[][] = isDoc
    ? [
        [110.0, 130.81, 164.81, 246.94], // Am(add9)
        [87.31, 130.81, 174.61, 220.0],  // Fmaj7
        [98.0, 123.47, 146.83, 220.0],   // G6
        [110.0, 130.81, 164.81, 196.0],  // Am7
      ]
    : [
        [110.0, 164.81, 196.0, 246.94],
        [87.31, 130.81, 164.81, 220.0],
        [130.81, 196.0, 246.94, 293.66],
        [98.0, 146.83, 196.0, 246.94],
      ];

  const bpm = pacing === 'fast' ? 118 : isDoc ? 62 : pacing === 'cinematic' ? 76 : 96;
  const beatDur = 60 / bpm;
  const barDur = beatDur * 4;
  const barCount = 108;
  const peakBins = new Float32Array(barCount);
  const peakCounts = new Uint32Array(barCount);

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const barIdx = Math.floor(t / barDur) % chords.length;
    const chord = chords[barIdx];
    const barPos = t % barDur;
    const beatPos = t % beatDur;

    // Warm smooth pad layer
    let pad = 0;
    for (let c = 0; c < chord.length; c++) {
      const f = chord[c];
      const wave = isDoc
        ? Math.sin(2 * Math.PI * f * t) * 0.72 +
          Math.sin(2 * Math.PI * (f * 1.003) * t) * 0.16 +
          Math.sin(2 * Math.PI * (f * 0.5) * t) * 0.18
        : Math.sin(2 * Math.PI * f * t) * 0.68 +
          Math.sin(2 * Math.PI * f * 2 * t) * 0.14;
      pad += wave * (c === 0 ? 0.34 : 0.19);
    }
    const padEnv = isDoc
      ? Math.min(1, barPos / 0.8) * Math.min(1, (barDur - barPos) / 0.7 + 0.78)
      : Math.min(1, barPos / 0.28) * Math.min(1, (barDur - barPos) / 0.22 + 0.72);
    pad *= padEnv * (isDoc ? 0.36 : pacing === 'cinematic' ? 0.38 : 0.26);

    // Subtle soft kick/pulse for fast & medium pacing; pure calm pulse for documentary
    let rhythm = 0;
    if (isDoc) {
      // Very gentle low felt-piano pulse every 2 beats for subtle documentary momentum
      const notePos = t % (beatDur * 2);
      const pulseFreq = chord[(Math.floor(t / (beatDur * 2)) % 3) + 1] * 2;
      const pulseEnv = Math.exp(-notePos * 1.8) * Math.min(1, notePos / 0.03);
      rhythm += Math.sin(2 * Math.PI * pulseFreq * notePos) * pulseEnv * 0.085;
    } else if (pacing !== 'cinematic') {
      const kickEnv = Math.exp(-beatPos * (pacing === 'fast' ? 12 : 9));
      const kickFreq = 52 + 88 * Math.exp(-beatPos * 28);
      rhythm += Math.sin(2 * Math.PI * kickFreq * beatPos) * kickEnv * (pacing === 'fast' ? 0.28 : 0.18);

      // Gentle off-beat pluck/arp
      const stepDur = beatDur / 2;
      const stepIdx = Math.floor(t / stepDur) % chord.length;
      const stepPos = t % stepDur;
      const pluckFreq = chord[stepIdx] * 2;
      const pluckEnv = Math.exp(-stepPos * 9.5);
      rhythm +=
        Math.sin(2 * Math.PI * pluckFreq * stepPos) *
        pluckEnv *
        (pacing === 'fast' ? 0.11 : 0.08);
    } else {
      // Gentle slow bell shimmer for cinematic mood
      const notePos = t % (beatDur * 2);
      const shimmerFreq = chord[barIdx % chord.length] * 4;
      const shimmerEnv = Math.exp(-notePos * 2.2);
      rhythm += Math.sin(2 * Math.PI * shimmerFreq * notePos) * shimmerEnv * 0.06;
    }

    // Smooth global fade-in & fade-out
    const fadeIn = Math.min(1, t / 0.35);
    const fadeOut = Math.min(1, (dur - t) / 0.65);
    const raw = (pad + rhythm) * fadeIn * fadeOut;
    const sample = Math.max(-0.92, Math.min(0.92, raw));
    view.setInt16(44 + i * 2, Math.round(sample * 32767), true);

    const bin = Math.min(barCount - 1, Math.floor((i / numSamples) * barCount));
    const abs = Math.abs(sample);
    if (abs > peakBins[bin]) peakBins[bin] = abs;
    peakCounts[bin]++;
  }

  const maxPeak = Math.max(0.15, ...Array.from(peakBins));
  const peaks = Array.from(peakBins, (v) =>
    Math.max(0.1, Math.min(0.96, Number((v / maxPeak).toFixed(2))))
  );

  const blob = new Blob([buffer], { type: 'audio/wav' });
  const url = URL.createObjectURL(blob);
  return { url, duration: dur, peaks };
}

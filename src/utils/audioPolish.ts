import type { AudioBedId, AudioPolishSettings } from '../types/studio';
import { buildPcmWavWithSilences, parsePcmWav } from './wavSplice';

export interface AudioBedOption {
  id: AudioBedId;
  label: string;
  description: string;
}

export const AUDIO_BED_OPTIONS: AudioBedOption[] = [
  { id: 'none', label: 'None', description: 'Clean voice only' },
  { id: 'warm-pad', label: 'Warm Pad', description: 'Warm chord bed' },
  { id: 'soft-pulse', label: 'Soft Pulse', description: 'Soft rhythmic pulse' },
  { id: 'quiet-drone', label: 'Quiet Drone', description: 'Subtle studio drone' },
];

export const DEFAULT_POLISH_SETTINGS: AudioPolishSettings = {
  bedId: 'none',
  bedVolume: 0.12,
  autoDuck: true,
  fadeInSec: 0,
  fadeOutSec: 0,
  normalizeLoudness: false,
};

export function isPolishActive(settings: AudioPolishSettings): boolean {
  return (
    settings.bedId !== 'none' ||
    settings.fadeInSec > 0 ||
    settings.fadeOutSec > 0 ||
    settings.normalizeLoudness
  );
}

/**
 * Generates a gentle, click-free procedural ambient music sample (-1..1)
 * for the requested bed style at time `t` seconds.
 */
function sampleAmbientBed(bedId: AudioBedId, t: number): number {
  if (bedId === 'none') return 0;

  if (bedId === 'warm-pad') {
    // Slow breathing Cmaj9 / Am9 progression cycling every 16 seconds
    const cycle = Math.floor(t / 8) % 2;
    const f1 = cycle === 0 ? 130.81 : 110.0; // C3 / A2
    const f2 = cycle === 0 ? 164.81 : 130.81; // E3 / C3
    const f3 = cycle === 0 ? 196.0 : 164.81; // G3 / E3
    const f4 = cycle === 0 ? 246.94 : 196.0; // B3 / G3
    const lfo = 0.72 + 0.28 * Math.sin(2 * Math.PI * 0.12 * t);
    // Smooth crossfade near 8-second chord change
    const chordPhase = t % 8;
    const chordEnv =
      chordPhase < 0.8
        ? Math.sin((chordPhase / 0.8) * (Math.PI / 2))
        : chordPhase > 7.2
        ? Math.sin(((8 - chordPhase) / 0.8) * (Math.PI / 2))
        : 1;
    const mix =
      0.34 * Math.sin(2 * Math.PI * f1 * t) +
      0.26 * Math.sin(2 * Math.PI * f2 * t) +
      0.22 * Math.sin(2 * Math.PI * f3 * t) +
      0.18 * Math.sin(2 * Math.PI * f4 * t);
    return mix * lfo * (0.45 + 0.55 * chordEnv);
  }

  if (bedId === 'soft-pulse') {
    // Subtle plucked fifth pulse at 72 BPM (0.833s per beat)
    const beatDur = 60 / 72;
    const beatIdx = Math.floor(t / beatDur);
    const localT = t - beatIdx * beatDur;
    const noteFreqs = [196.0, 246.94, 293.66, 246.94]; // G3, B3, D4, B3
    const freq = noteFreqs[beatIdx % noteFreqs.length];
    const pluckEnv = Math.exp(-localT * 4.5) * Math.min(1, localT / 0.015);
    const pad =
      0.28 * Math.sin(2 * Math.PI * 98.0 * t) +
      0.18 * Math.sin(2 * Math.PI * 146.83 * t);
    const pluck = 0.42 * pluckEnv * Math.sin(2 * Math.PI * freq * t);
    return (pad + pluck) * 0.85;
  }

  // quiet-drone: mellow harmonic fifth with ultra-slow modulation
  const swell = 0.68 + 0.32 * Math.sin(2 * Math.PI * 0.07 * t);
  return (
    (0.45 * Math.sin(2 * Math.PI * 110.0 * t) +
      0.32 * Math.sin(2 * Math.PI * 164.81 * t) +
      0.15 * Math.sin(2 * Math.PI * 220.0 * t)) *
    swell
  );
}

function softLimit(sample: number): number {
  const abs = Math.abs(sample);
  if (abs <= 0.88) return sample;
  const excess = (abs - 0.88) / 0.12;
  return Math.sign(sample) * (0.88 + 0.115 * Math.tanh(excess));
}

/**
 * Applies optional ambient music bed (with RMS auto-ducking), loudness
 * normalization, and smooth cosine fade-in/fade-out directly on 16-bit PCM WAV bytes.
 * Returns original bytes untouched if format is not 16-bit PCM or polish is inactive.
 */
export function applyAudioPolishToWavBytes(
  wavBytes: Uint8Array,
  settings: AudioPolishSettings
): Uint8Array {
  if (!isPolishActive(settings)) return wavBytes;
  const parsed = parsePcmWav(wavBytes);
  if (!parsed || parsed.bitsPerSample !== 16) return wavBytes;

  const { numChannels, sampleRate, blockAlign, byteRate, pcmData } = parsed;
  const totalFrames = Math.floor(pcmData.byteLength / blockAlign);
  if (totalFrames <= 0) return wavBytes;

  const srcView = new DataView(pcmData.buffer, pcmData.byteOffset, pcmData.byteLength);
  const monoSpeech = new Float32Array(totalFrames);

  // 1. Decode mono speech envelope for RMS & normalization
  let sumSquares = 0;
  for (let i = 0; i < totalFrames; i += 1) {
    let mono = 0;
    for (let ch = 0; ch < numChannels; ch += 1) {
      mono += srcView.getInt16(i * blockAlign + ch * 2, true) / 32768;
    }
    mono /= numChannels;
    monoSpeech[i] = mono;
    sumSquares += mono * mono;
  }

  // 2. Compute loudness normalization gain (~ -16 LUFS equivalent RMS = 0.158)
  const rms = Math.sqrt(sumSquares / totalFrames);
  let speechGain = 1;
  if (settings.normalizeLoudness && rms > 0.005) {
    speechGain = Math.max(0.5, Math.min(3.0, 0.158 / rms));
  }

  // 3. Smooth RMS ducking envelope when background bed is enabled
  const bedVol = Math.max(0, Math.min(0.35, settings.bedVolume));
  const useBed = settings.bedId !== 'none' && bedVol > 0;
  const attackCoef = Math.exp(-1 / (0.04 * sampleRate)); // 40ms duck down
  const releaseCoef = Math.exp(-1 / (0.35 * sampleRate)); // 350ms swell back
  let envLevel = 0;

  const fadeInFrames = Math.min(
    Math.floor(totalFrames / 2),
    Math.max(0, Math.round(settings.fadeInSec * sampleRate))
  );
  const fadeOutFrames = Math.min(
    Math.floor(totalFrames / 2),
    Math.max(0, Math.round(settings.fadeOutSec * sampleRate))
  );

  const outPcm = new Uint8Array(totalFrames * blockAlign);
  const outView = new DataView(outPcm.buffer);

  for (let i = 0; i < totalFrames; i += 1) {
    const t = i / sampleRate;
    const absVoice = Math.abs(monoSpeech[i] * speechGain);
    if (absVoice > envLevel) {
      envLevel = attackCoef * envLevel + (1 - attackCoef) * absVoice;
    } else {
      envLevel = releaseCoef * envLevel + (1 - releaseCoef) * absVoice;
    }

    let bedSample = 0;
    if (useBed) {
      // Smooth duck factor: 1.0 in pauses, drops down to ~0.30 under active voice
      const duckFactor = settings.autoDuck
        ? 1 - 0.7 * Math.min(1, envLevel / 0.08)
        : 1;
      bedSample = sampleAmbientBed(settings.bedId, t) * bedVol * duckFactor;
    }

    // Cosine fade-in / fade-out envelope applied to the final master mix
    let masterEnv = 1;
    if (fadeInFrames > 0 && i < fadeInFrames) {
      masterEnv *= 0.5 - 0.5 * Math.cos((Math.PI * i) / fadeInFrames);
    }
    if (fadeOutFrames > 0 && i >= totalFrames - fadeOutFrames) {
      const remaining = totalFrames - 1 - i;
      masterEnv *= 0.5 - 0.5 * Math.cos((Math.PI * remaining) / fadeOutFrames);
    }

    for (let ch = 0; ch < numChannels; ch += 1) {
      const rawVoice = srcView.getInt16(i * blockAlign + ch * 2, true) / 32768;
      const mixed = softLimit((rawVoice * speechGain + bedSample) * masterEnv);
      const int16 = Math.max(-32768, Math.min(32767, Math.round(mixed * 32767)));
      outView.setInt16(i * blockAlign + ch * 2, int16, true);
    }
  }

  return buildPcmWavWithSilences(
    { numChannels, sampleRate, bitsPerSample: 16, blockAlign, byteRate },
    [{ type: 'pcm', data: outPcm }]
  );
}

export async function applyAudioPolishToWavBlob(
  blob: Blob,
  settings: AudioPolishSettings
): Promise<Blob> {
  if (!isPolishActive(settings)) return blob;
  const buffer = await blob.arrayBuffer();
  const polished = applyAudioPolishToWavBytes(new Uint8Array(buffer), settings);
  if (polished.byteLength === 0) return blob;
  return new Blob([polished.slice().buffer as ArrayBuffer], { type: 'audio/wav' });
}

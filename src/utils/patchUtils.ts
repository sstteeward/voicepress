import { buildPcmWavWithSilences, parsePcmWav } from './wavSplice';
import { countWords } from './scriptUtils';
import { sumPauseSeconds } from './pronunciationUtils';

export interface SectionTiming {
  index: number;
  text: string;
  startSec: number;
  endSec: number;
}

export function splitNarrationParagraphs(text: string): string[] {
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
}

/**
 * Estimates monotonic start/end timestamps for each narration paragraph
 * proportionally to its spoken word count plus any custom [pause Xs] durations.
 */
export function computeNarrationSectionTimings(
  paragraphs: string[],
  totalDurationSec: number
): SectionTiming[] {
  if (paragraphs.length === 0) return [];
  const safeTotal = Math.max(0.1, totalDurationSec);

  const weights = paragraphs.map((p) => {
    const words = Math.max(1, countWords(p));
    const pauseWeight = sumPauseSeconds(p) * 2.5;
    return words + pauseWeight;
  });
  const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;

  let cursor = 0;
  return paragraphs.map((text, index) => {
    const span = (weights[index] / totalWeight) * safeTotal;
    const startSec = cursor;
    const endSec = index === paragraphs.length - 1 ? safeTotal : cursor + span;
    cursor = endSec;
    return { index, text, startSec, endSec };
  });
}

/**
 * Replaces the [startSec, endSec] time span in a 16-bit PCM WAV buffer with a
 * newly synthesized replacement WAV buffer using short cosine crossfades to
 * prevent clicks or pops at splice boundaries.
 */
export function spliceSegmentIntoWav(
  originalWavBytes: Uint8Array,
  replacementWavBytes: Uint8Array,
  startSec: number,
  endSec: number,
  crossfadeMs = 10
): Uint8Array | null {
  const orig = parsePcmWav(originalWavBytes);
  const repl = parsePcmWav(replacementWavBytes);
  if (!orig || !repl) return null;
  if (
    orig.sampleRate !== repl.sampleRate ||
    orig.numChannels !== repl.numChannels ||
    orig.bitsPerSample !== repl.bitsPerSample
  ) {
    return null;
  }

  const { sampleRate, numChannels, bitsPerSample, blockAlign, byteRate } = orig;
  const origFrames = Math.floor(orig.pcmData.byteLength / blockAlign);
  const replFrames = Math.floor(repl.pcmData.byteLength / blockAlign);

  const startFrame = Math.max(0, Math.min(origFrames, Math.round(startSec * sampleRate)));
  const endFrame = Math.max(startFrame, Math.min(origFrames, Math.round(endSec * sampleRate)));

  const beforeBytes = orig.pcmData.subarray(0, startFrame * blockAlign);
  const afterBytes = orig.pcmData.subarray(endFrame * blockAlign);
  const middleBytes = repl.pcmData.subarray(0, replFrames * blockAlign);

  const totalPcm = new Uint8Array(
    beforeBytes.byteLength + middleBytes.byteLength + afterBytes.byteLength
  );
  totalPcm.set(beforeBytes, 0);
  totalPcm.set(middleBytes, beforeBytes.byteLength);
  totalPcm.set(afterBytes, beforeBytes.byteLength + middleBytes.byteLength);

  // Smooth tiny fade envelope around both splice seams for click-free transitions
  if (bitsPerSample === 16) {
    const view = new DataView(totalPcm.buffer);
    const fadeFrames = Math.max(4, Math.round((crossfadeMs / 1000) * sampleRate));
    const applyBoundaryDip = (boundaryFrame: number) => {
      const totalOutFrames = Math.floor(totalPcm.byteLength / blockAlign);
      // Fade out right before boundary
      for (let i = 0; i < fadeFrames; i += 1) {
        const idx = boundaryFrame - 1 - i;
        if (idx < 0 || idx >= totalOutFrames) break;
        const gain = i / fadeFrames;
        for (let ch = 0; ch < numChannels; ch += 1) {
          const byteOffset = idx * blockAlign + ch * 2;
          const v = view.getInt16(byteOffset, true);
          view.setInt16(byteOffset, Math.round(v * gain), true);
        }
      }
      // Fade in right after boundary
      for (let i = 0; i < fadeFrames; i += 1) {
        const idx = boundaryFrame + i;
        if (idx < 0 || idx >= totalOutFrames) break;
        const gain = i / fadeFrames;
        for (let ch = 0; ch < numChannels; ch += 1) {
          const byteOffset = idx * blockAlign + ch * 2;
          const v = view.getInt16(byteOffset, true);
          view.setInt16(byteOffset, Math.round(v * gain), true);
        }
      }
    };

    if (startFrame > 0) applyBoundaryDip(startFrame);
    if (endFrame < origFrames) applyBoundaryDip(startFrame + replFrames);
  }

  return buildPcmWavWithSilences(
    { numChannels, sampleRate, bitsPerSample, blockAlign, byteRate },
    [{ type: 'pcm', data: totalPcm }]
  );
}

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_POLISH_SETTINGS,
  applyAudioPolishToWavBytes,
  isPolishActive,
} from './audioPolish';
import { buildPcmWavWithSilences, parsePcmWav } from './wavSplice';

function makeTestWav(amplitude: number, durationSec: number, sampleRate = 24000): Uint8Array {
  const frames = Math.floor(sampleRate * durationSec);
  const pcm = new Uint8Array(frames * 2);
  const view = new DataView(pcm.buffer);
  for (let i = 0; i < frames; i += 1) {
    const val = Math.sin((2 * Math.PI * 440 * i) / sampleRate) * amplitude;
    view.setInt16(i * 2, Math.round(val * 32767), true);
  }
  return buildPcmWavWithSilences(
    {
      numChannels: 1,
      sampleRate,
      bitsPerSample: 16,
      blockAlign: 2,
      byteRate: sampleRate * 2,
    },
    [{ type: 'pcm', data: pcm }]
  );
}

test('audio polish mixes ambient bed, fades edges to zero, and keeps exact duration', () => {
  const raw = makeTestWav(0.05, 1.0);
  assert.equal(isPolishActive(DEFAULT_POLISH_SETTINGS), false);

  const polished = applyAudioPolishToWavBytes(raw, {
    bedId: 'warm-pad',
    bedVolume: 0.14,
    autoDuck: true,
    fadeInSec: 0.15,
    fadeOutSec: 0.2,
    normalizeLoudness: true,
  });

  const parsedOrig = parsePcmWav(raw)!;
  const parsedOut = parsePcmWav(polished)!;
  assert.equal(parsedOut.pcmData.byteLength, parsedOrig.pcmData.byteLength);

  const view = new DataView(
    parsedOut.pcmData.buffer,
    parsedOut.pcmData.byteOffset,
    parsedOut.pcmData.byteLength
  );
  // First and last sample must be silenced by cosine fade
  assert.equal(view.getInt16(0, true), 0);
  assert.equal(view.getInt16(parsedOut.pcmData.byteLength - 2, true), 0);

  // Mid-track RMS should be louder than original quiet 0.05 signal
  let sumSq = 0;
  const start = 12000;
  const count = 2000;
  for (let i = start; i < start + count; i += 1) {
    const s = view.getInt16(i * 2, true) / 32768;
    sumSq += s * s;
  }
  const rms = Math.sqrt(sumSq / count);
  assert.ok(rms > 0.1, `Expected normalized RMS > 0.1, got ${rms}`);
});

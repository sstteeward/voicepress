import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeNarrationSectionTimings,
  spliceSegmentIntoWav,
  splitNarrationParagraphs,
} from './patchUtils';
import { buildPcmWavWithSilences, parsePcmWav } from './wavSplice';

function makeToneWav(durationSec: number, sampleRate = 24000): Uint8Array {
  const frames = Math.floor(sampleRate * durationSec);
  const pcm = new Uint8Array(frames * 2);
  const view = new DataView(pcm.buffer);
  for (let i = 0; i < frames; i += 1) {
    view.setInt16(i * 2, Math.round(Math.sin(i * 0.1) * 12000), true);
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

test('computeNarrationSectionTimings stays monotonic and spans total duration', () => {
  const paras = splitNarrationParagraphs('First short line.\n\nSecond paragraph has several more spoken words [pause 1.0s] right here.');
  assert.equal(paras.length, 2);
  const timings = computeNarrationSectionTimings(paras, 10.0);
  assert.equal(timings.length, 2);
  assert.equal(timings[0].startSec, 0);
  assert.equal(timings[0].endSec, timings[1].startSec);
  assert.equal(timings[1].endSec, 10.0);
  assert.ok(timings[1].endSec - timings[1].startSec > timings[0].endSec - timings[0].startSec);
});

test('spliceSegmentIntoWav replaces middle segment with exact frame math and valid WAV', () => {
  const original = makeToneWav(2.0); // 2.0s
  const replacement = makeToneWav(1.5); // replacing 0.5s with 1.5s => total 3.0s
  const out = spliceSegmentIntoWav(original, replacement, 0.5, 1.0, 10);
  assert.ok(out);
  const parsed = parsePcmWav(out)!;
  const dur = parsed.pcmData.byteLength / parsed.byteRate;
  assert.ok(Math.abs(dur - 3.0) < 0.005, `Expected ~3.0s duration, got ${dur}`);
});

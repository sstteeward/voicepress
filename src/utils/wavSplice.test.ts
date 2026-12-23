import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPcmWavWithSilences, parsePcmWav, spliceWavTimeline } from './wavSplice';

test('parsePcmWav and buildPcmWavWithSilences round-trip PCM WAV and insert exact silence', () => {
  const format = {
    numChannels: 1,
    sampleRate: 24000,
    bitsPerSample: 16,
    blockAlign: 2,
    byteRate: 48000,
  };
  const segA = new Uint8Array([1, 0, 2, 0, 3, 0, 4, 0]); // 4 frames
  const segB = new Uint8Array([5, 0, 6, 0]); // 2 frames

  const wavA = buildPcmWavWithSilences(format, [{ type: 'pcm', data: segA }]);
  const wavB = buildPcmWavWithSilences(format, [{ type: 'pcm', data: segB }]);

  const spliced = spliceWavTimeline([
    { type: 'wav', bytes: wavA },
    { type: 'silence', seconds: 0.5 }, // 12,000 frames = 24,000 bytes
    { type: 'wav', bytes: wavB },
  ]);

  assert.ok(spliced);
  const parsed = parsePcmWav(spliced);
  assert.ok(parsed);
  assert.equal(parsed.sampleRate, 24000);
  assert.equal(parsed.numChannels, 1);
  assert.equal(parsed.bitsPerSample, 16);
  assert.equal(parsed.pcmData.byteLength, 8 + 24000 + 4);
  assert.deepEqual(Array.from(parsed.pcmData.subarray(0, 8)), Array.from(segA));
  assert.deepEqual(Array.from(parsed.pcmData.subarray(8, 12)), [0, 0, 0, 0]);
  assert.deepEqual(
    Array.from(parsed.pcmData.subarray(8 + 24000)),
    Array.from(segB)
  );
});

test('spliceWavTimeline returns null on malformed WAV or mismatched sample rates', () => {
  assert.equal(spliceWavTimeline([{ type: 'wav', bytes: new Uint8Array(10) }]), null);

  const wav24k = buildPcmWavWithSilences(
    { numChannels: 1, sampleRate: 24000, bitsPerSample: 16, blockAlign: 2, byteRate: 48000 },
    [{ type: 'pcm', data: new Uint8Array(4) }]
  );
  const wav16k = buildPcmWavWithSilences(
    { numChannels: 1, sampleRate: 16000, bitsPerSample: 16, blockAlign: 2, byteRate: 32000 },
    [{ type: 'pcm', data: new Uint8Array(4) }]
  );
  assert.equal(
    spliceWavTimeline([
      { type: 'wav', bytes: wav24k },
      { type: 'wav', bytes: wav16k },
    ]),
    null
  );
});

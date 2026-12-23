import test from 'node:test';
import assert from 'node:assert/strict';
import { encodePcmToMp3Bytes } from './mp3Encoder';

test('encodePcmToMp3Bytes encodes 24kHz mono PCM sine wave into valid smaller MP3', () => {
  const sampleRate = 24000;
  const durationSec = 1;
  const samples = new Int16Array(sampleRate * durationSec);
  for (let i = 0; i < samples.length; i += 1) {
    samples[i] = Math.round(Math.sin((2 * Math.PI * 440 * i) / sampleRate) * 16000);
  }

  const mp3 = encodePcmToMp3Bytes([samples], sampleRate, 128);
  assert.ok(mp3.byteLength > 1000, `MP3 output unexpectedly small: ${mp3.byteLength}`);
  // Valid MPEG audio frame sync starts with 0xFF and top 3 bits of byte 1 set (0xE0)
  assert.equal(mp3[0], 0xff);
  assert.equal(mp3[1] & 0xe0, 0xe0);
  // 1s of 16-bit mono 24kHz PCM is 48,000 bytes; 128kbps MP3 should be well under half
  assert.ok(mp3.byteLength < samples.byteLength * 2 * 0.5);
});

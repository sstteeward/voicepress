import { test } from 'node:test';
import assert from 'node:assert/strict';
import { direction, needsClips, stretch, wav } from './delivery';
import { parsePcmWav } from './wavSplice';
import { createCastProfile } from './presetUtils';
import { parseRawScript } from './scriptUtils';
const hosts = ['A', 'B', 'C'].map((role) => ({
  role,
  name: 'Reader ' + role,
  voice: 'Kore' as const,
  stylePresetId: 'custom',
  stylePrompt: '',
  avatarUrl: '',
}));
test('legacy pairs retain native generation and additional speakers survive presets', () => {
  assert.equal(needsClips(hosts.slice(0, 2)), false);
  assert.equal(needsClips(hosts), true);
  assert.deepEqual(createCastProfile('Three', hosts, 'debate', 'short', false).hosts, hosts);
  assert.equal(parseRawScript('Reader C: Kumusta', hosts)[0].speaker, 'C');
});
test('Taglish and emotion are delivery instructions', () => {
  assert.match(
    direction({ language: 'taglish', emotion: 'Sad', stylePrompt: 'Quiet' }),
    /Filipino-English.*Sad.*Quiet/,
  );
});
test('tempo and pitch preserve requested frame count', () => {
  const samples = Float32Array.from({ length: 24000 }, (_, i) =>
    Math.sin((2 * Math.PI * 220 * i) / 24000),
  );
  const processed = stretch(samples, 24000, 2, 6);
  assert.equal(parsePcmWav(wav(processed, 24000))?.pcmData.length, 24000);
  const crossings = processed.filter((x, i) => x > 0 && processed[i - 1] <= 0).length;
  assert.ok(Math.abs(crossings - 156) < 5);
});
import { defaults, split, mixAudio, keepSpeech } from './production';
test('split, reorder, transition and silence detection', () => {
  const clips = split({ key: 'x', text: 'One two', start: 0, end: 2, gain: 1 }, 1).reverse();
  assert.equal(clips[0].text, 'two');
  assert.equal(
    mixAudio({ ...defaults, clips, cross: 0.2 }, [new Float32Array(10), new Float32Array(10)], 10)
      .length,
    18,
  );
  assert.equal(keepSpeech(Float32Array.of(1, 1, 0, 0, 0, 0, 0, 1, 1), 10, 0.01, 0.4).length, 2);
});
import { price } from './usage';
import { validate } from './archive';
test('rate changes and incomplete backups', () => {
  const entry = {
    at: 0,
    path: 'tts',
    model: 'gemini-3.8-flash-lite-tts',
    input: 0,
    output: 1500,
    status: 200,
    attempts: 1,
    measured: true,
  };
  assert.equal(price(entry), 0.009);
  assert.equal(price({ ...entry, at: Date.UTC(2027, 0, 1) }), 0.018);
  assert.throws(() => validate({ version: 1, projects: [], assets: ['unknown'], takes: [], prefs: {} }));
});

import { mixCuts } from './production';
import { clipCaptions } from './captionUtils';
test('mix captions preserve gaps and account for transitions', () => {
  const clip = { key: '', start: 0, end: 2, gain: 1, text: 'Kumusta', role: 'C' };
  const cuts = mixCuts([clip, { ...clip, gap: true, text: '' }, clip], 0.2);
  const captions = clipCaptions(cuts, hosts);
  assert.equal(captions.length, 2);
  assert.ok(Math.abs(captions[1].endSec - 5.6) < 0.001);
  assert.match(captions[1].text, /Reader C/);
});

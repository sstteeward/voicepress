import test from 'node:test';
import assert from 'node:assert/strict';
import {
  autoSplitIntoChapters,
  buildChapterMarkers,
  concatChapterWavs,
  formatChapterMarkersTxt,
  formatChapterMarkersVtt,
} from './chapterUtils';
import { buildPcmWavWithSilences, parsePcmWav } from './wavSplice';

test('autoSplitIntoChapters detects markdown headings and formats TXT/VTT markers', () => {
  const script = '# Opening\nWelcome to the briefing.\n\n## Urban Rail\nTrains are running faster this season.\n\n---\nFinal notes for listeners.';
  const chapters = autoSplitIntoChapters(script);
  assert.equal(chapters.length, 3);
  assert.equal(chapters[0].title, 'Opening');
  assert.equal(chapters[1].title, 'Urban Rail');

  chapters[0].durationSeconds = 10;
  chapters[1].durationSeconds = 20;
  chapters[2].durationSeconds = 15;

  const markers = buildChapterMarkers(chapters, 1.0);
  assert.equal(markers[0].startSec, 0);
  assert.equal(markers[1].startSec, 11);
  assert.equal(markers[2].startSec, 32);

  const txt = formatChapterMarkersTxt(markers);
  assert.ok(txt.includes('00:00 Opening'));
  assert.ok(txt.includes('00:11 Urban Rail'));

  const vtt = formatChapterMarkersVtt(markers);
  assert.ok(vtt.startsWith('WEBVTT'));
  assert.ok(vtt.includes('00:00:11.000 --> 00:00:31.000'));
});

test('concatChapterWavs merges PCM WAV files with exact inter-chapter gap', () => {
  const makeWav = (sec: number) => {
    const sr = 24000;
    const pcm = new Uint8Array(Math.floor(sr * sec) * 2);
    return buildPcmWavWithSilences(
      { numChannels: 1, sampleRate: sr, bitsPerSample: 16, blockAlign: 2, byteRate: sr * 2 },
      [{ type: 'pcm', data: pcm }]
    );
  };
  const out = concatChapterWavs([makeWav(1.0), makeWav(2.0)], 0.5);
  assert.ok(out);
  const parsed = parsePcmWav(out)!;
  const dur = parsed.pcmData.byteLength / parsed.byteRate;
  assert.ok(Math.abs(dur - 3.5) < 0.005, `Expected ~3.5s duration, got ${dur}`);
});

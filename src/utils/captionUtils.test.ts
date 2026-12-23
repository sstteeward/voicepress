import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDialogueCaptions,
  buildNarrationCaptions,
  chunkTextForSubtitles,
  cleanTextForCaptions,
  formatCaptionsAsSrt,
  formatCaptionsAsVtt,
  formatFileSize,
  formatSrtTimestamp,
  formatVttTimestamp,
  wrapSubtitleLines,
} from './captionUtils';
import type { HostConfig } from '../types/studio';

const hosts: [HostConfig, HostConfig] = [
  {
    role: 'A',
    name: 'Maya',
    voice: 'Kore',
    stylePresetId: 'warm-host',
    stylePrompt: 'Warm',
    avatarUrl: '',
  },
  {
    role: 'B',
    name: 'Devon',
    voice: 'Puck',
    stylePresetId: 'curious-cohost',
    stylePrompt: 'Curious',
    avatarUrl: '',
  },
];

test('cleanTextForCaptions removes synthesis tags and pause markers cleanly', () => {
  assert.equal(
    cleanTextForCaptions('Hello <breath> |yeah| world [pause 1.5s] , friend!'),
    'Hello yeah world, friend!'
  );
});

test('wrapSubtitleLines balances lines and avoids single-word orphan line', () => {
  const lines = wrapSubtitleLines('Cities are quietly redesigning streets for people', 42);
  assert.equal(lines.length, 2);
  assert.ok(lines.every((l) => l.length <= 42));
  assert.ok(lines[1].split(' ').length >= 2);
});

test('chunkTextForSubtitles splits long text along sentence boundaries', () => {
  const longText =
    'First sentence gives context for readers. Second sentence adds a clear concrete example. Third sentence wraps up the main takeaway neatly.';
  const chunks = chunkTextForSubtitles(longText, 84);
  assert.ok(chunks.length >= 2);
  assert.ok(chunks.every((c) => c.length <= 84));
});

test('buildNarrationCaptions reserves exact silence duration for [pause Xs] tokens', () => {
  const cues = buildNarrationCaptions('Intro line [pause 2s] Second line', 10);
  assert.equal(cues.length, 2);
  assert.equal(cues[0].index, 1);
  assert.equal(cues[1].index, 2);
  const gap = cues[1].startSec - cues[0].endSec;
  assert.ok(Math.abs(gap - 2) < 0.01, `expected ~2s gap, got ${gap}`);
  assert.ok(Math.abs(cues[1].endSec - 10) < 0.01);
});

test('buildDialogueCaptions includes host speaker labels and stays monotonic', () => {
  const cues = buildDialogueCaptions(
    [
      { id: '1', speaker: 'A', text: 'Welcome back <breath> everyone.' },
      { id: '2', speaker: 'B', text: 'Great to be here |yeah| today.' },
    ],
    hosts,
    8
  );
  assert.equal(cues.length, 2);
  assert.ok(cues[0].text.startsWith('Maya: '));
  assert.ok(cues[1].text.startsWith('Devon: '));
  assert.ok(cues[0].endSec <= cues[1].startSec + 0.001);
  assert.ok(!cues[0].text.includes('<breath>'));
  assert.ok(!cues[1].text.includes('|'));
});

test('formatSrtTimestamp, formatVttTimestamp, SRT, VTT, and file size formatting', () => {
  assert.equal(formatSrtTimestamp(65.432), '00:01:05,432');
  assert.equal(formatVttTimestamp(65.432), '00:01:05.432');
  assert.equal(formatSrtTimestamp(3661.5), '01:01:01,500');

  const cues = buildNarrationCaptions('Hello world.', 2.5);
  const srt = formatCaptionsAsSrt(cues);
  const vtt = formatCaptionsAsVtt(cues);

  assert.equal(srt, '1\n00:00:00,000 --> 00:00:02,500\nHello world.\n');
  assert.equal(vtt, 'WEBVTT\n\n00:00:00.000 --> 00:00:02.500\nHello world.\n');

  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(2048), '2 KB');
  assert.equal(formatFileSize(2.4 * 1024 * 1024), '2.4 MB');
});

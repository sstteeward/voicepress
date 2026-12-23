import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanArticleText,
  computeTurnTimings,
  countWords,
  createDraftSnapshot,
  estimateDurationSeconds,
  findActiveTurnId,
  formatTimecode,
  formatTurnsToRawScript,
  getDialogueWordCount,
  insertCueIntoText,
  parseRawScript,
  sanitizeFilename,
  splitArticleIntoParagraphs,
} from './scriptUtils';
import type { HostConfig } from '../types/studio';

const hosts: [HostConfig, HostConfig] = [
  {
    role: 'A',
    name: 'Maya',
    voice: 'Kore',
    stylePresetId: 'warm-host',
    stylePrompt: 'Warm host',
    avatarUrl: '',
  },
  {
    role: 'B',
    name: 'Devon',
    voice: 'Puck',
    stylePresetId: 'curious-cohost',
    stylePrompt: 'Curious co-host',
    avatarUrl: '',
  },
];

test('countWords ignores vocal tags and keeps backchannel words', () => {
  assert.equal(countWords('Welcome <breath> back |yeah| friends!'), 4);
  assert.equal(countWords('   '), 0);
});

test('estimateDurationSeconds and formatTimecode compute readable durations', () => {
  assert.equal(estimateDurationSeconds(0), 0);
  assert.equal(estimateDurationSeconds(152), 60);
  assert.equal(formatTimecode(0), '00:00');
  assert.equal(formatTimecode(75.9), '01:15');
  assert.equal(formatTimecode(605), '10:05');
});

test('cleanArticleText and splitArticleIntoParagraphs normalize spacing', () => {
  const dirty = '  First   line\nwith   break.\r\n\r\n\r\nSecond   paragraph.  \n';
  assert.equal(cleanArticleText(dirty), 'First line\nwith break.\n\nSecond paragraph.');
  assert.deepEqual(splitArticleIntoParagraphs(dirty), [
    'First line with break.',
    'Second paragraph.',
  ]);
});

test('raw script formatting and parsing round-trip custom host names', () => {
  const original = [
    { id: '1', speaker: 'A' as const, text: 'Hello everyone <breath> welcome in.' },
    { id: '2', speaker: 'B' as const, text: 'Glad to be here |yeah| today.' },
  ];
  const raw = formatTurnsToRawScript(original, hosts);
  assert.equal(
    raw,
    'Maya: Hello everyone <breath> welcome in.\n\nDevon: Glad to be here |yeah| today.'
  );
  const parsed = parseRawScript(raw, hosts);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].speaker, 'A');
  assert.equal(parsed[0].text, original[0].text);
  assert.equal(parsed[1].speaker, 'B');
  assert.equal(parsed[1].text, original[1].text);
});

test('parseRawScript merges continuation lines and alternates unknown names', () => {
  const parsed = parseRawScript(
    'Claire: Opening line.\nStill Claire speaking.\nSam: Counterpoint line.',
    hosts
  );
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].speaker, 'B');
  assert.equal(parsed[0].text, 'Opening line. Still Claire speaking.');
  assert.equal(parsed[1].speaker, 'A');
  assert.equal(parsed[1].text, 'Counterpoint line.');
});

test('insertCueIntoText spaces cues cleanly at cursor and end', () => {
  const endInsert = insertCueIntoText('Great point', '<laugh>');
  assert.equal(endInsert.nextText, 'Great point <laugh>');

  const midInsert = insertCueIntoText('Hello world', '<breath>', 5);
  assert.equal(midInsert.nextText, 'Hello <breath> world');
  assert.equal(midInsert.nextCursor, 'Hello <breath>'.length);
});

test('computeTurnTimings partitions total duration and finds active turn', () => {
  const turns = [
    { id: 'a', speaker: 'A' as const, text: 'A'.repeat(20) },
    { id: 'b', speaker: 'B' as const, text: 'B'.repeat(60) },
  ];
  const timings = computeTurnTimings(turns, 40);
  assert.equal(timings.length, 2);
  assert.equal(timings[0].startSec, 0);
  assert.equal(timings[0].endSec, 10);
  assert.equal(timings[1].startSec, 10);
  assert.equal(timings[1].endSec, 40);

  assert.equal(findActiveTurnId(timings, 3), 'a');
  assert.equal(findActiveTurnId(timings, 12), 'b');
  assert.equal(findActiveTurnId(timings, 99), 'b');
});

test('sanitizeFilename produces safe .wav filenames and word count sums turns', () => {
  assert.equal(
    sanitizeFilename('Why Quiet Streets: Move More People!'),
    'why-quiet-streets-move-more-people.wav'
  );
  assert.equal(sanitizeFilename('!!!'), 'voicepress-episode.wav');
  assert.equal(
    getDialogueWordCount([
      { id: '1', speaker: 'A', text: 'One two three' },
      { id: '2', speaker: 'B', text: '<laugh> four five' },
    ]),
    5
  );
});

test('createDraftSnapshot ignores turn IDs and detects content or host edits', () => {
  const baseNarrator = {
    voice: 'Charon',
    language: 'en-US',
    engine: 'lite',
    stylePresetId: 'documentary',
    stylePrompt: 'Calm editorial tone',
  };
  const snapA = createDraftSnapshot({
    title: 'Pilot',
    sourceText: 'Source text',
    turns: [{ id: 'turn-1', speaker: 'A', text: 'Hello' }],
    hosts,
    narrator: baseNarrator,
  });
  const snapSame = createDraftSnapshot({
    title: 'Pilot',
    sourceText: 'Source text',
    turns: [{ id: 'turn-999', speaker: 'A', text: 'Hello' }],
    hosts,
    narrator: baseNarrator,
  });
  const snapEdited = createDraftSnapshot({
    title: 'Pilot',
    sourceText: 'Source text',
    turns: [{ id: 'turn-1', speaker: 'A', text: 'Hello there' }],
    hosts,
    narrator: baseNarrator,
  });
  assert.equal(snapA, snapSame);
  assert.notEqual(snapA, snapEdited);
});

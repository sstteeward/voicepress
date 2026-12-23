import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPronunciationRules,
  clampPauseSeconds,
  convertPausesForDialogue,
  countPauseTokens,
  countRuleMatches,
  formatPauseSeconds,
  formatPauseToken,
  parsePauseToken,
  splitTextByPauses,
  sumPauseSeconds,
  tokenizeForReadingProof,
} from './pronunciationUtils';
import type { PronunciationRule } from '../types/studio';

const baseRules: PronunciationRule[] = [
  {
    id: 'r-api',
    term: 'API',
    pronunciation: 'A P I',
    matchCase: true,
    wholeWord: true,
    enabled: true,
  },
  {
    id: 'r-sql',
    term: 'SQL',
    pronunciation: 'sequel',
    matchCase: false,
    wholeWord: true,
    enabled: true,
  },
  {
    id: 'r-openai',
    term: 'Open API',
    pronunciation: 'Open A P I',
    matchCase: false,
    wholeWord: true,
    enabled: true,
  },
  {
    id: 'r-disabled',
    term: 'GIF',
    pronunciation: 'jif',
    matchCase: false,
    wholeWord: true,
    enabled: false,
  },
];

test('pause parsing, clamping, formatting, and summing work reliably', () => {
  assert.equal(clampPauseSeconds(0.01), 0.1);
  assert.equal(clampPauseSeconds(25), 10);
  assert.equal(clampPauseSeconds(1.24), 1.2);
  assert.equal(formatPauseSeconds(1), '1.0s');
  assert.equal(formatPauseSeconds(1.5), '1.5s');
  assert.equal(formatPauseToken(1.5), '[pause 1.5s]');
  assert.equal(parsePauseToken('[pause 0.8s]'), 0.8);
  assert.equal(parsePauseToken('[pause 2]'), 2);
  assert.equal(parsePauseToken('not a pause'), null);

  const sample = 'Hello [pause 0.5s] world [pause 1.2s]! [pause 1s]';
  assert.equal(countPauseTokens(sample), 3);
  assert.equal(sumPauseSeconds(sample), 2.7);
});

test('splitTextByPauses merges adjacent pauses and preserves edges', () => {
  const segs = splitTextByPauses('[pause 0.5s] Hello [pause 1s] [pause 0.5s] world [pause 2s]');
  assert.deepEqual(segs, [
    { type: 'pause', seconds: 0.5 },
    { type: 'text', text: 'Hello' },
    { type: 'pause', seconds: 1.5 },
    { type: 'text', text: 'world' },
    { type: 'pause', seconds: 2 },
  ]);
});

test('splitTextByPauses caps total pause silence at 30 seconds', () => {
  const segs = splitTextByPauses('Start [pause 10s] [pause 10s] [pause 10s] [pause 10s] End');
  const total = segs
    .filter((s) => s.type === 'pause')
    .reduce((acc, s) => acc + s.seconds, 0);
  assert.equal(total, 30);
});

test('convertPausesForDialogue turns pause markers into natural rhythm cues', () => {
  const res = convertPausesForDialogue('Wait [pause 0.5s] really? [pause 2s] Okay.');
  assert.equal(res.pauseCount, 2);
  assert.equal(res.totalPauseSeconds, 2.5);
  assert.equal(res.text, 'Wait ... really? ... <breath> ... Okay.');
});

test('applyPronunciationRules handles longest match, case, wholeWord, and protects tags', () => {
  const input = 'The Open API and API talk to sql. Rapidly skip api and GIF. <breath> [pause 1s]';
  const result = applyPronunciationRules(input, baseRules);
  assert.equal(
    result.output,
    'The Open A P I and A P I talk to sequel. Rapidly skip api and GIF. <breath> [pause 1s]'
  );
  assert.equal(result.appliedCount, 3);
  assert.deepEqual(result.matchedRuleIds.sort(), ['r-api', 'r-openai', 'r-sql']);
});

test('countRuleMatches and applyPronunciationRules avoid cascading replacements', () => {
  const chain: PronunciationRule[] = [
    {
      id: 'a',
      term: 'foo',
      pronunciation: 'bar',
      matchCase: false,
      wholeWord: true,
      enabled: true,
    },
    {
      id: 'b',
      term: 'bar',
      pronunciation: 'baz',
      matchCase: false,
      wholeWord: true,
      enabled: true,
    },
  ];
  const applied = applyPronunciationRules('foo and bar', chain);
  assert.equal(applied.output, 'bar and baz');
  const counts = countRuleMatches('foo foo bar [pause 1s] <breath>', chain);
  assert.equal(counts.a, 2);
  assert.equal(counts.b, 1);
});

test('tokenizeForReadingProof produces text, pause, cue, and pronunciation tokens', () => {
  const tokens = tokenizeForReadingProof('Use SQL <breath> now [pause 1.5s]!', baseRules);
  assert.deepEqual(tokens, [
    { type: 'text', value: 'Use ' },
    { type: 'pronunciation', original: 'SQL', spokenAs: 'sequel', ruleId: 'r-sql' },
    { type: 'text', value: ' ' },
    { type: 'cue', value: '<breath>' },
    { type: 'text', value: ' now ' },
    { type: 'pause', raw: '[pause 1.5s]', seconds: 1.5 },
    { type: 'text', value: '!' },
  ]);
});

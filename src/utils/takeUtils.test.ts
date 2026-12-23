import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addTakeAndPrune,
  createAudioTakeRecord,
  getEpisodeTakes,
  promoteTakeAsMaster,
  removeTake,
  removeTakesForEpisode,
  resolveComparePair,
} from './takeUtils';
import type { AudioTakeRecord } from '../types/studio';

function makeTake(
  episodeId: string,
  voiceSummary: string,
  existing: AudioTakeRecord[],
  isMaster = true
): AudioTakeRecord {
  return createAudioTakeRecord({
    episodeId,
    existingTakes: existing,
    mode: 'narrator',
    voiceSummary,
    styleSummary: 'Warm',
    language: 'en-US',
    engineUsed: 'gemini-3.8-flash-lite-tts',
    durationSeconds: 12,
    isMaster,
  });
}

test('createAudioTakeRecord increments takeNumber per episode independently', () => {
  const t1 = makeTake('ep-1', 'Charon · Standard Fast', []);
  const t2 = makeTake('ep-1', 'Kore · Expressive', [t1]);
  const other = makeTake('ep-2', 'Puck · Standard Fast', [t1, t2]);
  assert.equal(t1.takeNumber, 1);
  assert.equal(t2.takeNumber, 2);
  assert.equal(other.takeNumber, 1);
});

test('addTakeAndPrune keeps newest master and prunes oldest non-master past limit', () => {
  let all: AudioTakeRecord[] = [];
  for (let i = 0; i < 4; i += 1) {
    const next = makeTake('ep-1', `Voice ${i + 1}`, all, true);
    const res = addTakeAndPrune(all, next, 3);
    all = res.nextTakes;
    if (i === 3) {
      assert.equal(res.prunedIds.length, 1);
      assert.equal(getEpisodeTakes(all, 'ep-1').length, 3);
      assert.deepEqual(
        getEpisodeTakes(all, 'ep-1').map((t) => t.takeNumber),
        [4, 3, 2]
      );
      assert.equal(getEpisodeTakes(all, 'ep-1')[0].isMaster, true);
      assert.equal(getEpisodeTakes(all, 'ep-1')[1].isMaster, false);
    }
  }
});

test('promoteTakeAsMaster and removeTake maintain a single master', () => {
  const t1 = makeTake('ep-1', 'Charon', []);
  const { nextTakes: withT2 } = addTakeAndPrune(
    [t1],
    makeTake('ep-1', 'Kore', [t1], true)
  );
  const t2 = getEpisodeTakes(withT2, 'ep-1')[0];

  const promoted = promoteTakeAsMaster(withT2, 'ep-1', t1.id);
  assert.equal(promoted.find((t) => t.id === t1.id)?.isMaster, true);
  assert.equal(promoted.find((t) => t.id === t2.id)?.isMaster, false);

  const removed = removeTake(promoted, t1.id);
  assert.equal(removed.promotedMaster?.id, t2.id);
  assert.equal(removed.nextTakes.find((t) => t.id === t2.id)?.isMaster, true);
});

test('removeTakesForEpisode clears only the target episode takes', () => {
  const t1 = makeTake('ep-1', 'Charon', []);
  const t2 = makeTake('ep-2', 'Kore', [t1]);
  const res = removeTakesForEpisode([t1, t2], 'ep-1');
  assert.deepEqual(res.removedIds, [t1.id]);
  assert.equal(res.nextTakes.length, 1);
  assert.equal(res.nextTakes[0].episodeId, 'ep-2');
});

test('resolveComparePair picks distinct previous and newest takes cleanly', () => {
  const t1 = makeTake('ep-1', 'Charon', []);
  const { nextTakes } = addTakeAndPrune(
    [t1],
    makeTake('ep-1', 'Kore', [t1], true)
  );
  const epTakes = getEpisodeTakes(nextTakes, 'ep-1');
  const [a, b] = resolveComparePair(epTakes);
  assert.ok(a && b);
  assert.notEqual(a.id, b.id);
  assert.equal(b.takeNumber, 2);
  assert.equal(a.takeNumber, 1);
});

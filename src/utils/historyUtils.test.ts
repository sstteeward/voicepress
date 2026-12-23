import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canRedo,
  canUndo,
  createHistoryState,
  isDraftContentNonEmpty,
  pushHistory,
  redoHistory,
  undoHistory,
} from './historyUtils';

test('undo/redo history navigates forward, backward, and branches cleanly', () => {
  let h = createHistoryState('a');
  assert.equal(canUndo(h), false);
  assert.equal(canRedo(h), false);

  h = pushHistory(h, 'a'); // no-op equal push
  assert.equal(h.past.length, 0);

  h = pushHistory(h, 'b');
  h = pushHistory(h, 'c');
  assert.equal(h.present, 'c');
  assert.equal(canUndo(h), true);

  h = undoHistory(h);
  assert.equal(h.present, 'b');
  assert.equal(canRedo(h), true);

  h = undoHistory(h);
  assert.equal(h.present, 'a');
  assert.equal(canUndo(h), false);

  h = redoHistory(h);
  assert.equal(h.present, 'b');

  // New push discards redo branch
  h = pushHistory(h, 'd');
  assert.equal(h.present, 'd');
  assert.equal(canRedo(h), false);
  assert.deepEqual(h.past, ['a', 'b']);
});

test('pushHistory caps stack length and isDraftContentNonEmpty checks fields', () => {
  let h = createHistoryState(0);
  for (let i = 1; i <= 10; i += 1) {
    h = pushHistory(h, i, (a, b) => a === b, 3);
  }
  assert.equal(h.present, 10);
  assert.deepEqual(h.past, [7, 8, 9]);

  assert.equal(isDraftContentNonEmpty({ title: ' ', sourceText: '', turns: [{ text: '  ' }] }), false);
  assert.equal(isDraftContentNonEmpty({ title: 'Hi', sourceText: '', turns: [] }), true);
  assert.equal(isDraftContentNonEmpty({ title: '', sourceText: '', turns: [{ text: 'Hey' }] }), true);
});

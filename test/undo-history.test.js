// The undo history, through its pure interface: Scenarios before each edit
// (past) and after each undo (future).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canRedo, canUndo, dropLast, emptyHistory, record, redo, undo, HISTORY_LIMIT } from '../app/undo-history.js';

const v = (n) => ({ version: n });

test('an empty history has nothing to undo or redo', () => {
  const history = emptyHistory();
  assert.equal(canUndo(history), false);
  assert.equal(canRedo(history), false);
  assert.equal(undo(history, v(0)), null);
  assert.equal(redo(history, v(0)), null);
});

test('undo returns the Scenario before the last edit, redo the one after it', () => {
  let history = record(record(emptyHistory(), v(0)), v(1)); // edits 0→1, 1→2
  const back = undo(history, v(2));
  assert.deepEqual(back.scenario, v(1));
  assert.equal(canRedo(back.history), true);
  const again = undo(back.history, back.scenario);
  assert.deepEqual(again.scenario, v(0));
  assert.equal(canUndo(again.history), false);
  const forward = redo(again.history, again.scenario);
  assert.deepEqual(forward.scenario, v(1));
  assert.deepEqual(redo(forward.history, forward.scenario).scenario, v(2));
});

test('a new edit after an undo clears what could be redone', () => {
  const { history } = undo(record(emptyHistory(), v(0)), v(1));
  const edited = record(history, v(0));
  assert.equal(canRedo(edited), false);
  assert.equal(canUndo(edited), true);
});

test('dropLast forgets the last edit, e.g. one the server refused', () => {
  const history = dropLast(record(record(emptyHistory(), v(0)), v(1)));
  assert.deepEqual(undo(history, v(1)).scenario, v(0));
  assert.deepEqual(dropLast(emptyHistory()), emptyHistory());
});

test('the history keeps at most HISTORY_LIMIT edits, forgetting the oldest', () => {
  let history = emptyHistory();
  for (let i = 0; i < HISTORY_LIMIT + 5; i++) history = record(history, v(i));
  let current = v(HISTORY_LIMIT + 5);
  let steps = 0;
  for (let step = undo(history, current); step; step = undo(step.history, step.scenario)) {
    steps++;
    current = step.scenario;
  }
  assert.equal(steps, HISTORY_LIMIT);
  assert.deepEqual(current, v(5));
});

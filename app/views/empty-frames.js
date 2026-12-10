// Commit an edit, pinning any Programme group it empties where its frame was
// drawn (#26), so the empty frame stays put instead of reappearing far off.
import { pinEmptiedGroups } from '../model/index.js';
import { layoutScenario } from '../render/layout.js';

/** `session.commit(next)`, with each Programme group `next` leaves without Programmes pinned at its frame's centre. */
export function commitKeepingFrames(session, next, options) {
  return session.commit(pinEmptiedGroups(session.scenario, next, layoutScenario(session.scenario).positions), options);
}

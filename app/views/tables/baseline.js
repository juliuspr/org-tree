// The baseline Scenario of the Δ overlay: read-only, never saved, kept fresh
// by reloading it when the server reports a change to it. A baseline that
// cannot be read (deleted, or a file on disk unusable) is reported as such and
// shows no Δ; it is tried again on the next change.
import { readScenario } from '../../api.js';
import { checkScenarioFiles } from '../../model/index.js';

/**
 * @param {{ onChange: () => void, read?: (id) => Promise<object> }} handlers
 * `onChange` is called whenever `state` changes. Returns { setId(id | null),
 * diskChanged(change), reload(), state }, where `state` is
 *   { id: null }                                   no baseline
 *   { id, status: 'loading' }                      being read
 *   { id, status: 'ready', name, scenario }        the baseline Scenario
 *   { id, status: 'unreadable', name?, message }          it could not be read
 * A reload keeps the Scenario shown until the new one has been read.
 */
export function createBaseline({ onChange, read = readScenario }) {
  let state = { id: null };
  let ticket = 0; // a read that was overtaken by a later one is dropped

  async function load(id) {
    const mine = ++ticket;
    try {
      const loaded = await read(id);
      const { scenario, fileProblems } = checkScenarioFiles(loaded.files);
      if (mine !== ticket) return;
      if (fileProblems) throw new Error('a file of the Scenario could not be used');
      state = { id, status: 'ready', name: loaded.name, scenario };
    } catch (error) {
      if (mine !== ticket) return;
      state = { id, status: 'unreadable', name: state.id === id ? state.name : undefined, message: error.message }; // the last known name stays
    }
    onChange();
  }

  return {
    get state() {
      return state;
    },
    /** Compare with Scenario `id` (null: with none); resolves once read. The same id again does nothing. */
    setId(id) {
      id ||= null;
      if (id === (state.id ?? null)) return Promise.resolve();
      ticket++;
      state = id ? { id, status: 'loading' } : { id: null };
      onChange();
      return id ? load(id) : Promise.resolve();
    },
    /** A change event from the server: reload when it concerns the baseline. */
    diskChanged(change) {
      if (state.id && (change.index || change.scenario === state.id)) return load(state.id);
      return Promise.resolve();
    },
    /** Reload, e.g. after missing events while disconnected. */
    reload() {
      return state.id ? load(state.id) : Promise.resolve();
    },
  };
}

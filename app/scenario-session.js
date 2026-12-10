// The page's copy of one Scenario and the only way the page saves it.
//
// Editing code changes the Scenario with the model's pure functions and hands
// the result to `commit`. The session shows it at once, then writes each file
// whose content changed, with the version token it was based on:
//
//   - saved      the file's new version is kept for the next write
//   - conflict   the file changed on disk (e.g. Claude edited it): the session
//                reloads the Scenario and reports `conflict`
//   - invalid    the server refused the data: the session goes back to the
//                last saved Scenario and reports the readable errors
//
// Writes run one at a time; edits made during a write are coalesced into the
// next one. No Save button anywhere.
import { readScenario, writeScenarioFile } from './api.js';
import { SCENARIO_FILES, filesFromScenario, scenarioFromFiles } from './model/index.js';

/**
 * @param {string} id  the Scenario id
 * @param {{
 *   onChange: (scenario) => void,             the Scenario to show changed
 *   onError: (problem) => void,               { kind: 'conflict'|'invalid'|'failed', message, errors? }
 * }} handlers
 */
export function createScenarioSession(id, { onChange, onError }) {
  let saved = null; // { [file]: { version, content } } as last confirmed by the server
  let current = null; // the Scenario as shown
  let details = null; // { id, name, description }
  let writing = null; // the running flush, if any
  let pending = false; // another flush is needed after the running one

  /** Read the Scenario from the server, replacing any local state. */
  async function load() {
    const loaded = await readScenario(id);
    details = { id: loaded.id, name: loaded.name, description: loaded.description };
    saved = loaded.files;
    current = scenarioFromFiles(contentsOf(saved));
    return current;
  }

  /** Show `next` at once and save the files that differ from what is saved. */
  function commit(next) {
    current = next;
    onChange(current);
    pending = true;
    writing ??= flush().finally(() => {
      writing = null;
    });
    return writing;
  }

  async function flush() {
    while (pending) {
      pending = false;
      const wanted = filesFromScenario(current);
      for (const file of writeOrder(contentsOf(saved), wanted)) {
        if (sameJson(saved[file]?.content ?? null, wanted[file])) continue;
        try {
          const { version } = await writeScenarioFile(id, file, wanted[file], saved[file]?.version ?? null);
          saved = { ...saved, [file]: { version, content: wanted[file] } };
        } catch (error) {
          pending = false;
          await recover(error);
          return;
        }
      }
    }
  }

  async function recover(error) {
    if (error.status === 409) {
      onError({ kind: 'conflict', message: error.message });
      try {
        await load();
      } catch (loadError) {
        onError({ kind: 'failed', message: loadError.message });
      }
    } else {
      onError({
        kind: error.status === 422 ? 'invalid' : 'failed',
        message: error.message,
        errors: error.body?.errors ?? [],
      });
      current = scenarioFromFiles(contentsOf(saved));
    }
    onChange(current);
  }

  return {
    load,
    commit,
    /** The Scenario as shown. */
    get scenario() {
      return current;
    },
    /** { id, name, description } from the Scenario index. */
    get details() {
      return details;
    },
    /** Resolves once every committed change has been written (or refused). */
    settled: () => writing ?? Promise.resolve(),
  };
}

function contentsOf(files) {
  return Object.fromEntries(SCENARIO_FILES.map((file) => [file, files?.[file]?.content ?? null]));
}

/**
 * The order to write files in so the Scenario on disk stays valid after each
 * write: when Nodes are removed, drop the references to them (Relationships,
 * Signals) first; otherwise add Nodes first so new references find them.
 */
function writeOrder(before, after) {
  const ids = (files) => new Set((files.nodes?.nodes ?? []).map((n) => n.id));
  const kept = ids(after);
  const removesNodes = [...ids(before)].some((id) => !kept.has(id));
  return removesNodes
    ? [...SCENARIO_FILES.filter((f) => f !== 'nodes'), 'nodes']
    : ['nodes', ...SCENARIO_FILES.filter((f) => f !== 'nodes')];
}

function sameJson(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

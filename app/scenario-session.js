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
//
// Live updates (#3): `diskChanged` takes the server's change events. Once
// the session's own writes have settled, it reloads the Scenario if the
// file's version differs from the one it holds (so its own saves are
// ignored) and reports the fresh Scenario through `onChange`.
//
// Undo and redo (see undo-history.js) cover the edits committed in this
// page: `undo` and `redo` commit an earlier Scenario again, so they save like
// any edit. A refused edit is dropped from the history. A reload from disk
// (a live update or a conflict) clears it, since undoing could then overwrite
// someone else's edit; if there was anything to undo or redo, that is
// reported with the reload (`historyCleared`).
//
// Data broken on disk (e.g. by a hand edit) is shown as far as possible,
// with readable `problems`. If a whole file could not be used, edits are not
// saved, since saving would replace that file.
import { readScenario, writeScenarioFile } from './api.js';
import { SCENARIO_FILES, checkScenarioFiles, filesFromScenario, scenarioFromFiles } from './model/index.js';
import { t } from './strings.js';
import { canRedo, canUndo, dropLast, emptyHistory, record, redo, undo } from './undo-history.js';

/**
 * @param {string} id  the Scenario id
 * @param {{
 *   onChange: (scenario) => void,             the Scenario to show changed
 *   onError: (problem) => void,               { kind: 'conflict'|'invalid'|'failed'(a save)|'loadFailed'(a read)|'reloaded', message?, errors?, historyCleared? }
 * }} handlers
 */
export function createScenarioSession(id, { onChange, onError }) {
  let saved = null; // { [file]: { version, content } } as last confirmed by the server
  let current = null; // the Scenario as shown
  let details = null; // { id, name, description }
  let writing = null; // the running flush, if any
  let pending = false; // another flush is needed after the running one
  let fileProblems = false; // a file on disk could not be used: don't save
  let problems = []; // readable problems with the data as last read
  let reloads = Promise.resolve(); // live reloads, one at a time
  let history = emptyHistory(); // edits committed in this page, for undo and redo

  /** Read the Scenario from the server, replacing any local state. */
  async function load() {
    apply(await readScenario(id));
    return current;
  }

  function apply(loaded) {
    details = { id: loaded.id, name: loaded.name, description: loaded.description };
    saved = loaded.files;
    ({ scenario: current, problems, fileProblems } = checkScenarioFiles(saved));
  }

  /**
   * A change event from the server: { scenario, file, version } or
   * { index: true }. Reloads if the data on disk is not what the session
   * holds. Resolves once handled.
   */
  function diskChanged(change) {
    if (!change.index && change.scenario !== id) return reloads;
    reloads = reloads.then(() => reloadIfChanged(change)).catch(reportLoadFailure);
    return reloads;
  }

  /** Reload everything, e.g. after missing events while disconnected. */
  function reload() {
    reloads = reloads.then(() => reloadIfChanged(null)).catch(reportLoadFailure);
    return reloads;
  }

  /**
   * A read failed: report it as `loadFailed` (not `failed`, which is a failed
   * save), then the Scenario as held, for views that wait for it. A view that
   * throws must not leave `reloads` rejected, or live updates would stop.
   */
  function reportLoadFailure(error) {
    try {
      onError({ kind: 'loadFailed', message: t('scenario.loadFailed', error) });
      onChange(current);
    } catch (viewError) {
      console.error(viewError);
    }
  }

  async function reloadIfChanged(change) {
    for (;;) {
      await settled();
      if (change?.file && (saved?.[change.file]?.version ?? null) === change.version) return;
      const loaded = await readScenario(id);
      // An edit started while reading: let it save (or conflict) first.
      if (writing) continue;
      apply(loaded);
      const historyCleared = clearHistory();
      try {
        onChange(current);
      } catch (viewError) {
        console.error(viewError); // the view's failure is not a failed load
      }
      if (historyCleared) onError({ kind: 'reloaded', historyCleared });
      return;
    }
  }

  const settled = () => writing ?? Promise.resolve();

  /**
   * Show `next` at once and save the files that differ from what is saved.
   * Each commit is one undo step; with `merge`, it joins the previous step
   * (e.g. adding a Node and then pinning it).
   */
  function commit(next, { merge = false } = {}) {
    return show(next, merge ? history : record(history, current));
  }

  /** Step back to the Scenario before the last edit, if any. */
  function undoEdit() {
    const step = undo(history, current);
    return step ? show(step.scenario, step.history) : Promise.resolve();
  }

  /** Step forward again to the Scenario undone last, if any. */
  function redoEdit() {
    const step = redo(history, current);
    return step ? show(step.scenario, step.history) : Promise.resolve();
  }

  /** Forget the history; true if there was anything to undo or redo. */
  function clearHistory() {
    const had = canUndo(history) || canRedo(history);
    history = emptyHistory();
    return had;
  }

  function show(next, nextHistory) {
    if (fileProblems) {
      onError({ kind: 'invalid', message: t('live.saveBlocked') });
      onChange(current);
      return Promise.resolve();
    }
    history = nextHistory;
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
      onError({ kind: 'conflict', message: error.message, historyCleared: clearHistory() });
      try {
        await load();
      } catch (loadError) {
        onError({ kind: 'loadFailed', message: loadError.message });
      }
    } else {
      onError({
        kind: error.status === 422 ? 'invalid' : 'failed',
        message: error.message,
        errors: error.body?.errors ?? [],
      });
      current = scenarioFromFiles(contentsOf(saved));
      history = dropLast(history);
    }
    onChange(current);
  }

  return {
    load,
    commit,
    undo: undoEdit,
    redo: redoEdit,
    /** True when there is an edit to undo. */
    get canUndo() {
      return canUndo(history);
    },
    /** True when there is an undone edit to redo. */
    get canRedo() {
      return canRedo(history);
    },
    diskChanged,
    reload,
    /** Readable problems with the data as last read from disk. */
    get problems() {
      return problems;
    },
    /** True when a file on disk could not be used, so edits are not saved. */
    get fileProblems() {
      return fileProblems;
    },
    /** The Scenario as shown. */
    get scenario() {
      return current;
    },
    /** { id, name, description } from the Scenario index. */
    get details() {
      return details;
    },
    /** Resolves once every committed change has been written (or refused). */
    settled,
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

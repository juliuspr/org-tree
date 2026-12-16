// The Tables view of a Scenario: tabs, the gaps note and the chosen table,
// drawn from the shared session's Scenario. An edit in a table is committed
// to the session like a canvas edit, so it saves at once and undo and redo
// cover it. Without a server (read-only mode) the cells are plain text.
//
// The tables are redrawn whenever the session reports a change (an edit, a
// reload from disk, an undo). The redraw waits for the browser to finish the
// event that caused it, so a Tab from one field to the next lands in the
// next field of the redrawn table (see keep-focus.js).
import { h } from '../../dom.js';
import { addProgramme, deleteProgramme, removalEffects, setResponsible, studieledere, updateNode, validateScenario } from '../../model/index.js';
import { listScenarios } from '../../api.js';
import { isReadOnly } from '../../read-only.js';
import { t } from '../../strings.js';
import { showNotice, showProblems } from '../messages.js';
import { enableUndo } from '../undo-controls.js';
import { createBaseline } from './baseline.js';
import { compareBar } from './compare-bar.js';
import { gapsNote } from './gaps-note.js';
import { captureFocus } from './keep-focus.js';
import { askNewProgramme, confirmDeleteProgramme } from './programme-dialogs.js';
import { tableFor } from './registry.js';
import { tabBar } from './tab-bar.js';

// The kinds of problem (see scenario-session.js) that mean an edit was not saved.
const SAVE_REFUSED = new Set(['conflict', 'invalid', 'failed']);

/**
 * Show the Tables view in `container`, with its undo buttons in `toolbar`.
 * `params` are the address parameters (`view`: the table to show;
 * `baseline`: the Scenario to compare with); `drawnAt(scenario)`, if given, is the
 * canvas layout's Map of centres, so a Programme group emptied by a delete is pinned where it
 * was drawn (the layout needs the browser's import map, so the page passes it in). Returns { onChange(scenario),
 * onError(problem), setParams(params), destroy() }: see scenario-page.js.
 *
 * Each table is drawn from a `ctx` { scenario, scenarioId, editable, params,
 * commit(scenario), update(id, changes), edit(change),
 * setResponsible(targetId, kind, nodeId | null, key), addProgramme(studielederId),
 * deleteProgramme(id) (each asks in a dialog first, and does nothing if cancelled), redraw(), refresh(key) }:
 * `commit` saves any new Scenario through the session, `update` changes fields
 * of one Node, `edit(change)` saves `change(the session's current Scenario)`,
 * `redraw()` draws the tables again (keeping the focused cell and what was
 * typed in it), `refresh(key)` redraws
 * with the saved value in the cell `key` (its `data-cell`), or in every cell
 * without a key, to put back a value that was refused.
 */
export function showTables({ session, container, toolbar, params, drawnAt, compare = {} }) {
  const editable = !isReadOnly();
  const problems = h('div', {}); // errors in the data itself
  const notices = h('div', {}); // the outcome of the last save, if it failed
  const messages = h('div', { class: 'messages messages-inline', 'aria-live': 'polite' }, problems, notices);
  const compareHost = h('div', {}); // "Compare with" and the note naming the baseline
  const body = h('div', { class: 'tables-body' });
  const page = h('section', { class: 'tables' }, messages, compareHost, body);
  container.append(page);

  const undoControls = editable ? enableUndo({ session, toolbarHost: toolbar, active: () => true }) : null;
  const commit = (scenario) => session.commit(scenario);
  const ctx = {
    scenarioId: session.details.id,
    editable,
    scenario: session.scenario,
    params,
    commit,
    update: (id, changes) => commit(updateNode(session.scenario, id, changes)),
    setResponsible(targetId, kind, nodeId, key = `${targetId}:${kind}`) {
      const next = setResponsible(session.scenario, targetId, kind, nodeId);
      if (next === session.scenario) ctx.refresh(key); // refused or unchanged: show what is saved
      else commit(next);
    },
    async addProgramme(studieleder) {
      const answer = await askNewProgramme(session.scenario, { studieleder });
      if (!answer) return;
      const current = session.scenario; // the Scenario may have changed under the open dialog (live reload)
      const next = addProgramme(current, answer);
      if (next !== current) commit(next);
    },
    async deleteProgramme(id) {
      const programme = session.scenario.nodes.find((n) => n.id === id);
      if (!programme) return;
      const effects = removalEffects(session.scenario, id);
      const used = effects.pathways.map(({ signal, pathway }) => `${signal.name}: ${pathway.name}`);
      if (!(await confirmDeleteProgramme(programme, effects.relationships.length, used, effects.variants.map((v) => v.name), effects.areas.map((a) => a.label)))) return;
      const current = session.scenario;
      const next = deleteProgramme(current, id, { drawnAt: drawnAt?.(current) });
      if (next !== current) commit(next);
    },
    edit(change) {
      const next = change(session.scenario);
      if (next !== session.scenario) commit(next); // an edit that changes nothing saves nothing
    },
    redraw: scheduleDraw,
    refresh(key) {
      if (key) revertKeys.add(key);
      else revertAll = true;
      scheduleDraw();
    },
  };

  let table = tableFor(params.view);
  let timer = null;
  let gone = false; // destroyed: a late answer draws nothing

  // The baseline of the Δ overlay (read-only, kept fresh on live updates) and the Scenarios to pick it from.
  let scenarios = [];
  const baseline = createBaseline({
    read: compare.read,
    onChange() {
      if (gone) return;
      drawCompare();
      scheduleDraw();
    },
  });
  const baselineOf = (given) => (given.baseline && given.baseline !== ctx.scenarioId ? given.baseline : null);
  function drawCompare() {
    // The select is built again; keep the keyboard focus on it (stepping with the arrow keys changes it again and again).
    const hadFocus = document.activeElement?.dataset?.compare !== undefined;
    const bar = compareBar(ctx.scenarioId, scenarios, baseline.state, ctx.params);
    compareHost.replaceChildren(bar);
    if (hadFocus) bar.select.focus();
  }
  async function loadScenarioList() {
    try {
      const list = await (compare.list ?? listScenarios)();
      if (gone) return;
      scenarios = list;
      drawCompare();
    } catch {
      // Without a list the select offers no Scenario; the rest of the view is unaffected.
    }
  }
  // What a redraw puts back instead of keeping the text typed in it: the cells named in
  // `revertKeys` (a value this view refused), or every cell (`revertAll`, after a failed save).
  const revertKeys = new Set();
  let revertAll = false;
  let revertNext = false; // a save failed: the next change from the session puts everything back

  function draw() {
    timer = null;
    const scenario = session.scenario;
    const restoreFocus = captureFocus(page, { keepText: (key) => !revertAll && !revertKeys.has(key) });
    revertKeys.clear();
    revertAll = false;
    undoControls?.refresh();
    if (session.fileProblems) showProblems(problems, session.problems, t('live.fileProblems'), t('live.fileProblemsHint'));
    else showProblems(problems, validateScenario(scenario), t('scenario.invalid'), editable ? t('live.invalidHint') : null);
    ctx.scenario = scenario;
    ctx.baseline = baseline.state.status === 'ready' ? baseline.state.scenario : null;
    const { view: _view, ...others } = ctx.params; // the address parameters the tabs keep
    body.replaceChildren(
      ...(studieledere(scenario).length === 0
        ? [h('p', { class: 'tables-empty' }, t('tables.noStudieleder'))]
        : [tabBar(session.details.id, table.id, others), gapsNote(scenario), table.render(ctx)].filter(Boolean)),
    );
    restoreFocus();
  }

  function scheduleDraw() {
    timer ??= setTimeout(draw, 0);
  }

  drawCompare();
  loadScenarioList();
  baseline.setId(baselineOf(params));
  draw();
  return {
    onChange() {
      revertAll ||= revertNext;
      revertNext = false;
      scheduleDraw();
    },
    onError(problem) {
      showNotice(notices, problem);
      // A refused or conflicting edit is put back: do not keep what was typed beside the error.
      // The session reports the Scenario it goes back to (after reloading, on a conflict) with
      // the next change, so wait for that one: a redraw now would still show the refused edit.
      // A failed read (`loadFailed`) or a reload from disk refused nothing the user typed.
      if (SAVE_REFUSED.has(problem.kind)) revertNext = true;
    },
    setParams(next) {
      table = tableFor(next.view);
      ctx.params = next;
      drawCompare();
      baseline.setId(baselineOf(next));
      scheduleDraw();
    },
    /** A change event from the server about any Scenario (see live-updates.js): refreshes the baseline and the list. */
    diskChanged(change) {
      if (change.index) loadScenarioList();
      return baseline.diskChanged(change);
    },
    /** The event stream is back after a drop: changes may have been missed. */
    reconnected() {
      loadScenarioList();
      return baseline.reload();
    },
    destroy() {
      gone = true;
      clearTimeout(timer);
      undoControls?.destroy();
      page.remove();
    },
  };
}

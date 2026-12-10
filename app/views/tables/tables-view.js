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
import { studieledere, updateNode, validateScenario } from '../../model/index.js';
import { isReadOnly } from '../../read-only.js';
import { t } from '../../strings.js';
import { showNotice, showProblems } from '../messages.js';
import { enableUndo } from '../undo-controls.js';
import { gapsNote } from './gaps-note.js';
import { captureFocus } from './keep-focus.js';
import { tableFor } from './registry.js';
import { tabBar } from './tab-bar.js';

/**
 * Show the Tables view in `container`, with its undo buttons in `topbar`.
 * `params` are the address parameters (`view`: the table to show). Returns
 * { onChange(scenario), onError(problem), setParams(params), destroy() }:
 * see scenario-page.js.
 */
export function showTables({ session, container, topbar, params }) {
  const editable = !isReadOnly();
  const problems = h('div', {}); // errors in the data itself
  const notices = h('div', {}); // the outcome of the last save, if it failed
  const messages = h('div', { class: 'messages messages-inline', 'aria-live': 'polite' }, problems, notices);
  const body = h('div', { class: 'tables-body' });
  const page = h('section', { class: 'tables' }, messages, body);
  container.append(page);

  const undoControls = editable ? enableUndo({ session, toolbarHost: topbar, active: () => true }) : null;
  const ctx = {
    editable,
    scenario: session.scenario,
    update: (id, changes) => session.commit(updateNode(session.scenario, id, changes)),
    refresh: () => scheduleDraw(),
  };

  let table = tableFor(params.view);
  let timer = null;
  let { view: _view, ...others } = params; // the address parameters the tabs keep

  function draw() {
    timer = null;
    const scenario = session.scenario;
    const restoreFocus = captureFocus(page);
    undoControls?.refresh();
    if (session.fileProblems) showProblems(problems, session.problems, t('live.fileProblems'), t('live.fileProblemsHint'));
    else showProblems(problems, validateScenario(scenario), t('scenario.invalid'), editable ? t('live.invalidHint') : null);
    ctx.scenario = scenario;
    body.replaceChildren(
      ...(studieledere(scenario).length === 0
        ? [h('p', { class: 'tables-empty' }, t('tables.noStudieleder'))]
        : [tabBar(session.details.id, table.id, others), gapsNote(scenario), table.render(ctx)]),
    );
    restoreFocus();
  }

  function scheduleDraw() {
    timer ??= setTimeout(draw, 0);
  }

  draw();
  return {
    onChange: scheduleDraw,
    onError(problem) {
      showNotice(notices, problem);
    },
    setParams(next) {
      table = tableFor(next.view);
      ({ view: _view, ...others } = next);
      scheduleDraw();
    },
    destroy() {
      clearTimeout(timer);
      undoControls?.destroy();
      page.remove();
    },
  };
}

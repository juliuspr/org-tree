// The messages of a Scenario page, shared by the canvas and the Tables view:
// errors in the data itself, and why a save failed.
import { h } from '../dom.js';
import { t } from '../strings.js';

/** List the data's errors under `heading`, or nothing if there are none. */
export function showProblems(container, errors, heading, hint) {
  container.replaceChildren(
    ...(errors.length === 0
      ? []
      : [
          h(
            'div',
            { class: 'error', role: 'alert' },
            h('p', {}, heading),
            h('ul', {}, ...errors.map((e) => h('li', {}, e.message))),
            hint && h('p', { class: 'hint' }, hint),
          ),
        ]),
  );
}

/**
 * Show why a save failed, and/or that the undo history was cleared by a
 * reload from disk, with a button to dismiss it.
 */
export function showNotice(container, { kind, message, errors = [], historyCleared = false }) {
  const dismiss = h('button', { type: 'button', class: 'dismiss', 'aria-label': t('edit.dismiss'), title: t('edit.dismiss') }, '×');
  const notice = h(
    'div',
    { class: 'error', role: 'alert' },
    dismiss,
    kind !== 'reloaded' && h('p', {}, kind === 'conflict' ? t('edit.conflict') : message),
    errors.length > 0 && h('ul', {}, ...errors.map((e) => h('li', {}, e.message))),
    historyCleared && h('p', {}, t('edit.historyCleared')),
  );
  dismiss.addEventListener('click', () => notice.remove());
  container.replaceChildren(notice);
}

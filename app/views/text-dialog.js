// Asking for one line of text in a modal dialog, the page's stand-in for
// window.prompt, which Electron-based browsers (Orca's among them) don't
// support. Built like the Scenario dialogs (see scenario-dialogs.js).
import { h } from '../dom.js';
import { t } from '../strings.js';
import { open } from './scenario-dialogs.js';

let nextId = 0;

/** Ask `question`, offering `value`. Resolves to the answer, trimmed, or null if cancelled or left blank. */
export async function askText(question, value = '') {
  const n = ++nextId;
  const input = h('input', { id: `text-dialog-${n}`, name: 'text', autocomplete: 'off', value, autofocus: true });
  const dialog = h(
    'dialog',
    { class: 'scenario-dialog' },
    h(
      'form',
      { method: 'dialog' },
      h('label', { for: input.id }, question),
      input,
      h(
        'div',
        { class: 'dialog-actions' },
        h('button', { type: 'button', onclick: () => dialog.close('') }, t('picker.cancel')),
        h('button', { value: 'ok', class: 'primary' }, t('dialog.ok')),
      ),
    ),
  );
  if ((await open(dialog)) !== 'ok') return null;
  return input.value.trim() || null;
}

// The editable cells of the tables. Each saves when its value is committed
// (Enter or leaving the field), through `ctx.update(id, changes)`; a value the
// model refuses to read is put back by `ctx.refresh()`. Without a server
// (`ctx.editable` false) a cell is plain text.
//
// Every input carries `data-cell="<node id>:<field>"`, which is how the
// view finds it again after a redraw (see keep-focus.js).
import { h } from '../../dom.js';
import { countFromText, fteFromPercentText, percentFromFte } from '../../model/index.js';
import { t } from '../../strings.js';

// `ctx` is { editable, update(id, changes), refresh() }, given by the view.
const keyOf = (node, field) => `${node.id}:${field}`;

/** The name of `node`: a text input. A blank name is not saved. */
export function nameCell(ctx, node) {
  if (!ctx.editable) return node.name;
  return h('input', {
    type: 'text',
    value: node.name,
    'data-cell': keyOf(node, 'name'),
    'aria-label': t('tables.nameOf', { name: node.name }),
    onchange: (event) => {
      const name = event.target.value.trim();
      if (name === '' || name === node.name) ctx.refresh();
      else ctx.update(node.id, { name });
    },
  });
}

/** A whole-number field of `node` (students, Undervisere) with a `label` for assistive technology. */
export function countCell(ctx, node, field, label) {
  if (!ctx.editable) return node[field] ?? '';
  return numberInput(ctx, node, field, label, {
    value: node[field] ?? '',
    step: 1,
    read: countFromText,
  });
}

/** The FTE share of the Role `node`, shown and typed as a percentage. */
export function fteCell(ctx, node) {
  const label = t('tables.fteOf', { name: node.name });
  if (!ctx.editable) return node.fte == null ? '' : `${percentFromFte(node.fte)} %`;
  return [
    numberInput(ctx, node, 'fte', label, { value: percentFromFte(node.fte), step: 0.5, read: fteFromPercentText }),
    ' %',
  ];
}

function numberInput(ctx, node, field, label, { value, step, read }) {
  return h('input', {
    type: 'number',
    min: 0,
    step,
    value,
    'data-cell': keyOf(node, field),
    'aria-label': label,
    onchange: (event) => {
      const reading = read(event.target.value);
      if (reading === null || reading.value === node[field]) ctx.refresh();
      else ctx.update(node.id, { [field]: reading.value });
    },
  });
}

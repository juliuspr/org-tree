// How the tables show numbers.
import { percentFromFte } from '../../model/index.js';
import { t } from '../../strings.js';

const number = () => new Intl.NumberFormat(t('locale'), { maximumFractionDigits: 2 });

/** An FTE share (a fraction) as "62.5 %". */
export function percent(fte) {
  return `${number().format(percentFromFte(fte))} %`;
}

/** A figure with at most two decimals, or an en dash when there is none (null). */
export function figure(value) {
  return value == null ? t('tables.noFigure') : number().format(value);
}

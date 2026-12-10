// The outer shape of each Scenario file (docs/data-format.md): checked before
// the file's content is assembled into a Scenario and validated.
import { t } from '../strings.js';
import { TYPE_LIST_FIELDS } from './type-lists.js';

// For each file, its list fields. A missing list reads as empty.
const LISTS = {
  nodes: { ...Object.fromEntries(TYPE_LIST_FIELDS.map((field) => [field, 'string'])), nodes: 'object' },
  relationships: { relationships: 'object' },
  signals: { signals: 'object' },
};

/**
 * Check that `content` has the shape of the Scenario file `file`: an object
 * whose list fields are lists of the right things. Returns a list of errors
 * like validateScenario's; empty means the shape is right.
 */
export function validateFileContent(file, content) {
  const lists = LISTS[file];
  const ok =
    lists &&
    isObject(content) &&
    Object.entries(lists).every(
      ([field, type]) =>
        content[field] === undefined ||
        (Array.isArray(content[field]) &&
          content[field].every((item) => (type === 'object' ? isObject(item) : typeof item === type))),
    );
  if (ok) return [];
  const params = { file };
  return [{ code: 'invalid-file', params, message: t('error.invalidFile', params) }];
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

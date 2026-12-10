// All user-facing strings. English only for now; a Norwegian dictionary can
// be added later with the same keys. Node names and Body type values are
// user data and never live here.
//
// Values are plain strings or functions taking a params object.

const en = {
  appTitle: 'Org Tree',
  locale: 'en-GB',

  // Scenario picker
  'picker.title': 'Scenarios',
  'picker.empty': 'No Scenarios yet.',
  'picker.lastChanged': ({ date }) => `Last changed ${date}`,
  'picker.loadFailed': ({ message }) => `Could not load Scenarios: ${message}`,

  // Scenario view
  'scenario.back': '← All Scenarios',
  'scenario.loadFailed': ({ message }) => `Could not load Scenario: ${message}`,
  'scenario.invalid': 'This Scenario has errors:',
  'canvas.fit': 'Fit to screen',
  'canvas.zoomIn': 'Zoom in',
  'canvas.zoomOut': 'Zoom out',

  // Node kinds
  'kind.role': 'Role',
  'kind.unit': 'Unit',
  'kind.body': 'Body',
  'kind.stakeholder': 'Stakeholder',

  // Validation errors
  'error.duplicateId': ({ id }) => `The id "${id}" is used more than once.`,
  'error.unknownKind': ({ id, kind }) => `Node "${id}" has an unknown kind "${kind}".`,
  'error.unknownRelationshipType': ({ id, type }) =>
    `Relationship "${id}" has an unknown type "${type}".`,
  'error.missingNode': ({ id, ref }) => `"${id}" points at a Node "${ref}" that does not exist.`,
  'error.multipleLines': ({ node }) => `Node "${node}" has more than one Line.`,
  'error.lineCycle': ({ nodes }) => `Lines form a cycle: ${nodes.join(' → ')}.`,
  'error.stakeholderLine': ({ node }) => `Stakeholder "${node}" cannot have a Line.`,

  // Read-only mode (no server)
  'readOnly.notice': 'Read-only',
  'readOnly.explain': 'No save server is running, so this page can only show the data.',
  'readOnly.refused': 'This page is read-only: there is no save server.',

  // Pinned positions
  'error.invalidPosition': ({ id }) =>
    `Node "${id}" has an invalid position: it must be { "x": number, "y": number }.`,
  'pin.marker': 'Pinned position. Click this marker to unpin and return to the automatic layout.',
  'pin.saveFailed': ({ message }) => `Could not save the position: ${message}`,
  'pin.conflict': 'The Nodes file changed on disk since it was loaded. Reloaded the latest data; please try again.',
};

const dictionaries = { en };
let current = en;

/** Choose the dictionary for all later `t` calls. */
export function setLanguage(lang) {
  current = dictionaries[lang] ?? en;
}

/** Look up a user-facing string by key, formatting it with params. */
export function t(key, params = {}) {
  const value = current[key] ?? en[key];
  if (value === undefined) return key;
  return typeof value === 'function' ? value(params) : value;
}

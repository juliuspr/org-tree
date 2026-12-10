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
  'error.unknownBodyType': ({ id, bodyType }) =>
    bodyType === undefined || bodyType === ''
      ? `Body "${id}" has no Body type.`
      : `Body "${id}" has a Body type "${bodyType}" that is not in this Scenario's list.`,
  'error.invalidFile': ({ file }) =>
    `The ${file} file does not have the expected shape (see docs/data-format.md).`,
  'error.unreadableFile': ({ file }) => `The ${file} file is not valid JSON.`,
  'error.missingName': ({ id }) => `Node "${id}" needs a name.`,
  'error.invalidNumber': ({ id, field, value }) =>
    `Role "${id}" has ${t(`field.${field}`)} ${JSON.stringify(value)}; it must be ${
      field === 'headcount' ? 'a whole number' : 'a number'
    } of 0 or more.`,
  'error.invalidDocument': ({ id, field }) =>
    `Node "${id}" has a ${t(`field.${field}`)} that is not text and/or a link.`,

  // Node fields
  'field.name': 'Name',
  'field.description': 'Description',
  'field.fte': 'FTE share',
  'field.headcount': 'Headcount',
  'field.jobDescription': 'Job description',
  'field.mandate': 'Mandate',
  'field.bodyType': 'Body type',
  'field.text': 'Text',
  'field.url': 'Link',

  // Read-only mode (no server)
  'readOnly.notice': 'Read-only',
  'readOnly.explain': 'No save server is running, so this page can only show the data.',
  'readOnly.refused': 'This page is read-only: there is no save server.',

  // Managing Scenarios (picker actions and their API errors)
  'api.invalidJson': 'The request body is not valid JSON.',
  'api.bodyTooLarge': 'The request body is too large.',
  'api.scenarioNotFound': ({ id }) => `No Scenario with id "${id}".`,
  'api.scenarioNameRequired': 'A Scenario needs a name.',
  'api.scenarioDescriptionInvalid': 'A Scenario description must be text.',
  'scenario.copyName': ({ name }) => `${name} (copy)`,
  'picker.new': 'New Scenario',
  'picker.newTitle': 'New Scenario',
  'picker.create': 'Create',
  'picker.edit': 'Rename',
  'picker.editTitle': ({ name }) => `Rename “${name}”`,
  'picker.save': 'Save',
  'picker.duplicate': 'Duplicate',
  'picker.duplicateTitle': ({ name }) => `Duplicate “${name}”`,
  'picker.delete': 'Delete',
  'picker.deleteTitle': ({ name }) => `Delete “${name}”?`,
  'picker.deleteExplain':
    'Its Nodes, Relationships and Signals are deleted too. This cannot be undone in the app.',
  'picker.cancel': 'Cancel',
  'picker.fieldName': 'Name',
  'picker.fieldDescription': 'Description',
  'picker.actionsFor': ({ name }) => `Actions for ${name}`,
  'picker.actionFailed': ({ message }) => `That did not work: ${message}`,

  // Writing a Scenario file (server responses)
  'write.notFound': ({ id, file }) => `No Scenario file "${file}" in Scenario "${id}".`,
  'write.conflict': ({ file }) =>
    `The ${file} file changed since it was read. Reload to get the latest data.`,
  'write.invalid': 'The change was not saved because it would make the Scenario invalid:',

  // Editing Nodes (toolbar and side panel)
  'edit.toolbar': 'Add a Node',
  'edit.add': ({ kind }) => `+ ${kind}`,
  'edit.newName': ({ kind }) => `New ${kind}`,
  'edit.firstBodyType': 'This Scenario has no Body types yet. Name the first one (e.g. Komité):',
  'edit.panel': 'Node details',
  'edit.close': 'Close',
  'edit.delete': 'Delete Node',
  'edit.confirmDelete': ({ name, count }) =>
    count === 0
      ? `Delete "${name}"?`
      : `Delete "${name}" and its ${count} Relationship${count === 1 ? '' : 's'}?`,
  'edit.newBodyType': 'New Body type',
  'edit.addBodyType': 'Add',
  'edit.openLink': 'Open link',
  'edit.dismiss': 'Dismiss',
  'edit.conflict':
    'The data changed on disk since this page read it, so your last change was not saved. The latest data is now shown.',

  // Live updates and data broken on disk
  'live.invalidHint': 'Changes are only saved once the Scenario has no errors. Fix them here or in the data files.',
  'live.fileProblems': 'This Scenario’s data files cannot be read:',
  'live.fileProblemsHint':
    'Fix the files on disk (see docs/data-format.md); this page updates as soon as they are fixed. Until then nothing can be saved here.',
  'live.saveBlocked': 'Not saved: this Scenario’s data files must be fixed first.',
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

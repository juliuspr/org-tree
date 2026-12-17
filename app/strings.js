// All user-facing strings. English only for now; a Norwegian dictionary can
// be added later with the same keys. Node names and Body, Role and
// Programme type values are user data and never live here.
//
// Values are plain strings or functions taking a params object.

const en = {
  appTitle: 'Org Tree',
  locale: 'en-GB',

  // Scenario picker
  'picker.title': 'Scenarios',
  'picker.empty': 'No Scenarios yet.',
  'picker.tables': 'Tables',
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
  'kind.programme': 'Programme',
  'kind.programme_group': 'Programme group',
  'kind.variant': 'Variant',
  'kind.course': 'Course',
  'kind.course_part': 'Course part',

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
  'error.unknownRoleType': ({ id, roleType }) =>
    `Role "${id}" has a Role type ${JSON.stringify(roleType)} that is not in this Scenario's list.`,
  'error.unknownUnitType': ({ id, unitType }) =>
    `Unit "${id}" has a Unit type ${JSON.stringify(unitType)} that is not in this Scenario's list.`,
  'error.unknownProgrammeType': ({ id, programmeType }) =>
    `Programme "${id}" has a Programme type ${JSON.stringify(programmeType)} that is not in this Scenario's list.`,
  'error.programmeLine': ({ id }) =>
    `Line "${id}" starts or ends at a Programme: Programmes are outside the tree and have no Line.`,
  'error.programmeGroupLine': ({ id }) =>
    `Line "${id}" starts or ends at a Programme group: Programme groups are outside the tree and have no Line.`,
  'error.variantLine': ({ id }) =>
    `Line "${id}" starts or ends at a Variant: Variants are outside the tree and have no Line.`,
  'error.missingVariantProgramme': ({ id }) => `Variant "${id}" needs a Programme: a Variant belongs to exactly one Programme.`,
  'error.unknownVariantProgramme': ({ id, programme }) =>
    `Variant "${id}" names ${JSON.stringify(programme)} as its Programme, but that is not a Programme of this Scenario.`,
  'error.programmeNotVariant': ({ id }) => `Node "${id}" names a Programme, but only a Variant belongs to a Programme.`,
  'error.courseLine': ({ id }) =>
    `Line "${id}" starts or ends at a Course: Courses are outside the tree and have no Line.`,
  'error.coursePartLine': ({ id }) =>
    `Line "${id}" starts or ends at a Course part: Course parts are outside the tree and have no Line.`,
  'error.invalidCode': ({ id }) => `Node "${id}" has a code: only a Course has one, and it is text.`,
  'error.invalidInitials': ({ id }) => `Node "${id}" has initials: only a Variant has them, and they are one or two characters.`,
  'error.invalid.placed_in': ({ id }) => `Placed in "${id}" must go from a Course to a Variant or a Programme.`,
  'error.duplicate.placed_in': ({ id, from, to }) =>
    `Placed in "${id}" repeats a Placed in from "${from}" to "${to}": a Course is Placed in each Variant or Programme once.`,
  'error.invalid.part_of': ({ id }) => `Part of "${id}" must go from a Course part to a Course.`,
  'error.duplicate.part_of': ({ id, from, to }) =>
    `Part of "${id}" repeats a Part of from "${from}" to "${to}": a Course part is Part of each Course once.`,
  'error.unknownProgrammeGroup': ({ id, group }) =>
    `Programme "${id}" names ${JSON.stringify(group)} as its Programme group, but that is not a Programme group of this Scenario.`,
  'error.groupNotProgramme': ({ id }) => `Node "${id}" names a Programme group, but only a Programme can be in a Programme group.`,
  'error.invalidResponsibility': ({ id }) =>
    `Responsible for "${id}" must go from a Role or a Body to a Programme, a Programme group, a Variant, a Course or a Course part.`,
  'error.invalidFile': ({ file }) =>
    `The ${file} file does not have the expected shape (see docs/data-format.md).`,
  'error.unreadableFile': ({ file }) => `The ${file} file is not valid JSON.`,
  'error.missingName': ({ id }) => `Node "${id}" needs a name.`,
  'error.invalidNumber': ({ id, field, value }) =>
    `Node "${id}": ${t(`field.${field}`)} is ${JSON.stringify(value)}; it must be ${
      field === 'fte' ? 'a number' : 'a whole number'
    } of 0 or more.`,
  'error.invalidDocument': ({ field, type }) =>
    type === undefined
      ? `The ${t(`field.${field}`)} list is not an object from type to document.`
      : `The ${t(`field.${field}`)} of "${type}" is not text and/or a link.`,
  'error.unknownDocumentType': ({ field, type }) =>
    `The ${t(`field.${field}`)} is for "${type}", which is not in this Scenario's type list.`,
  'error.documentOnNode': ({ id, field }) =>
    `Node "${id}" has its own ${t(`field.${field}`)}; it belongs to the ${field === 'jobDescription' ? 'Role' : 'Body'} type, not to a single Node.`,
  'error.invalidMembership': ({ id }) =>
    `Membership "${id}" must go from a Role to a Body or a Unit.`,
  'error.invalidFunction': ({ id, function: fn }) =>
    `Relationship "${id}" has a function "${fn}"; only a Membership has one, and it must be leader, secretary, observer or member.`,
  'error.invalidNote': ({ id }) => `Relationship "${id}" has a note that is not text.`,
  'error.unknownAreaMember': ({ id, member }) => `Area "${id}" lists "${member}" as a member, but there is no Node with that id.`,
  'error.variantAreaMember': ({ id, member }) => `Area "${id}" lists the Variant "${member}" as a member; a Variant can't be in an Area.`,
  'error.duplicateAreaMember': ({ id, member }) => `Area "${id}" lists "${member}" as a member more than once.`,
  'error.emptyArea': ({ id }) => `Area "${id}" has no members; list the ids of its Nodes in "members".`,
  'error.missingAreaLabel': ({ id }) => `Area "${id}" needs a label.`,
  'error.invalidAreaDescription': ({ id }) => `Area "${id}" has a description that is not text.`,
  'error.unknownAreaColour': ({ id, colour, colours }) =>
    `Area "${id}" has the colour "${colour}"; it must be one of ${colours.join(', ')}.`,

  // Node fields
  'field.name': 'Name',
  'field.description': 'Description',
  'field.fte': 'Position share (FTE)',
  'field.fte.hint': 'Full-time equivalent in per cent of one full-time position, summed over all holders (e.g. 50 or 200).',
  'field.headcount': 'Number of people',
  'field.headcount.hint': 'How many people hold this Role.',
  'field.students': 'Students',
  'field.students.hint': 'How many students the Programme has.',
  'field.teachers': 'Undervisere',
  'field.teachers.hint': 'How many Undervisere this Role covers.',
  'field.jobDescription': 'Job description',
  'field.mandate': 'Mandate',
  'field.roleTypeJobDescriptions': 'Job description',
  'field.bodyTypeMandates': 'Mandate',
  'field.bodyType': 'Body type',
  'field.roleType': 'Role type',
  'field.programmeType': 'Programme type',
  'field.unitType': 'Unit type',
  'field.code': 'Code',
  'field.code.hint': 'The Course code in the catalogue, e.g. UTHO11. Shown on the Node.',
  'field.initials': 'Initials',
  'field.initials.hint': "Two letters on the Variant's circle in its Programme, e.g. SL. Empty: the first two letters of its name.",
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
  'dialog.ok': 'OK',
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
  'edit.addMenu': '+ Add ▾',
  'edit.addGroup.organisation': 'Organisation',
  'edit.addGroup.programmes': 'Programmes',
  'edit.addGroup.courses': 'Courses',
  'edit.newName': ({ kind }) => `New ${kind}`,
  'edit.firstType.body': 'This Scenario has no Body types yet. Name the first one (e.g. Komité):',
  'edit.firstType.programme': 'This Scenario has no Programme types yet. Name the first one (e.g. BA):',
  'edit.panel': 'Node details',
  'edit.close': 'Close',
  'edit.delete': 'Delete Node',
  'edit.confirmDelete': ({ name, count }) =>
    count === 0
      ? `Delete "${name}"?`
      : `Delete "${name}" and its ${count} Relationship${count === 1 ? '' : 's'}?`,
  'edit.newType.body': 'New Body type',
  'edit.newType.role': 'New Role type',
  'edit.newType.programme': 'New Programme type',
  'edit.newType.unit': 'New Unit type',
  'edit.addType': 'Add',
  'edit.showNewType': '+ New',
  'edit.cancel': 'Cancel',
  'edit.noType': '(none)',
  'edit.openLink': 'Open link',
  'document.needsType.role': 'Choose a Role type to write its Job description: it is shared by every Role of the type.',
  'document.needsType.body': 'Choose a Body type to write its Mandate: it is shared by every Body of the type.',
  'document.shared.role': ({ count, type }) => `Shared by ${count} ${count === 1 ? 'Role' : 'Roles'} of the type ${type}.`,
  'document.shared.body': ({ count, type }) => `Shared by ${count} ${count === 1 ? 'Body' : 'Bodies'} of the type ${type}.`,
  'document.read.role': 'Read Job description',
  'document.read.body': 'Read Mandate',
  'document.appliesTo.role': ({ count }) => `Applies to ${count} ${count === 1 ? 'Role' : 'Roles'}`,
  'document.appliesTo.body': ({ count }) => `Applies to ${count} ${count === 1 ? 'Body' : 'Bodies'}`,
  'document.open': 'Open document',
  'document.close': 'Close',
  'edit.addField': ({ field }) => `+ ${field}`,
  'edit.dismiss': 'Dismiss',
  'edit.selectedCount': ({ count }) => `${count} selected`,
  'edit.arrange.top': 'Align top',
  'edit.arrange.left': 'Align left',
  'edit.arrange.spaceX': 'Space evenly across',
  'edit.arrange.spaceY': 'Space evenly down',
  'edit.history': 'Undo and redo',
  'edit.undo': 'Undo (⌘Z)',
  'edit.redo': 'Redo (⇧⌘Z)',
  'edit.historyCleared': 'Undo history cleared: the Scenario was changed outside this page.',
  'edit.conflict':
    'The data changed on disk since this page read it, so your last change was not saved. The latest data is now shown.',

  // Relationships (#4): types, canvas overlays and the side panel
  'relationship.line': 'Line',
  'relationship.membership': 'Membership',
  'relationship.appoints': 'Appoints',
  'relationship.advises': 'Advises',
  'relationship.stakeholder_of': 'Stakeholder of',
  'relationship.responsible_for': 'Responsible for',
  'relationship.part_of': 'Part of',
  'relationship.placed_in': 'Placed in',
  'function.leader': 'leader',
  'function.secretary': 'secretary',
  'function.observer': 'observer',
  'function.member': 'member',
  'canvas.stakeholders': 'Stakeholders',
  'canvas.programmes': 'Programmes',
  'canvas.rows.course': 'Courses',
  'canvas.rows.course_part': 'Course parts',
  'canvas.relationshipTypes': 'Relationships shown',
  'canvas.relationshipTypesCount': ({ shown, total }) => `Relationships shown (${shown} of ${total})`,
  'canvas.showAll': 'Show all',
  'canvas.showNone': 'Show none',
  'canvas.areas': 'Areas',
  'rel.heading': 'Relationships',
  'rel.lineTo': ({ name }) => `Under ${name}`,
  'rel.noLine': 'No Line: shown as a separate root.',
  'rel.noLine.stakeholder': 'Stakeholders are outside the tree and have no Line.',
  'rel.noLine.programme': 'Programmes are outside the tree and have no Line.',
  'rel.noLine.programme_group': 'Programme groups are outside the tree and have no Line.',
  'rel.noLine.variant': 'Variants are outside the tree and have no Line.',
  'rel.noLine.course': 'Courses are outside the tree and have no Line.',
  'rel.noLine.course_part': 'Course parts are outside the tree and have no Line.',
  'rel.setLine': 'Set Line…',
  'rel.changeLine': 'Change Line…',
  'rel.changeLineShort': 'Change…',
  'rel.removeLine': 'Remove Line',
  'rel.none': 'No other Relationships.',
  'rel.out.line': ({ name }) => `Under ${name}`,
  'rel.in.line': ({ name }) => `Above ${name}`,
  'rel.out.membership': ({ name }) => `Member of ${name}`,
  'rel.in.membership': ({ name }) => `Has member ${name}`,
  'rel.out.appoints': ({ name }) => `Appoints ${name}`,
  'rel.in.appoints': ({ name }) => `Appointed by ${name}`,
  'rel.out.advises': ({ name }) => `Advises ${name}`,
  'rel.in.advises': ({ name }) => `Advised by ${name}`,
  'rel.out.stakeholder_of': ({ name }) => `Stakeholder of ${name}`,
  'rel.in.stakeholder_of': ({ name }) => `Has Stakeholder ${name}`,
  'rel.out.responsible_for': ({ name }) => `Responsible for ${name}`,
  'rel.in.responsible_for': ({ name }) => `${name} is Responsible for it`,
  'rel.out.part_of': ({ name }) => `Part of ${name}`,
  'rel.in.part_of': ({ name }) => `Has Course part ${name}`,
  'rel.out.placed_in': ({ name }) => `Placed in ${name}`,
  'rel.in.placed_in': ({ name }) => `Has Course ${name}`,
  'rel.add': 'Add a Relationship',
  'rel.addType': 'Type',
  'rel.pick': 'Pick on canvas…',
  'rel.option.membership': 'Member of… (a Body or Unit)',
  'rel.option.membership.reverse': 'Add member… (a Role)',
  'rel.option.appoints': 'Appoints…',
  'rel.option.advises': 'Advises…',
  'rel.option.stakeholder_of': 'Stakeholder of…',
  'rel.option.stakeholder_of.reverse': 'Add Stakeholder…',
  'rel.option.responsible_for': 'Responsible for… (a Programme, Variant, Course or Course part)',
  'rel.option.responsible_for.reverse': 'Add who is Responsible… (a Role or Body)',
  'rel.option.part_of': 'Part of… (a Course)',
  'rel.option.part_of.reverse': 'Add Course part…',
  'rel.option.placed_in': 'Placed in… (a Variant or Programme)',
  'rel.option.placed_in.reverse': 'Add Course…',
  'rel.function': 'Function',
  'rel.noFunction': '(none)',
  'rel.note': 'Note',
  'rel.remove': 'Remove Relationship',
  'rel.pickLine': ({ name }) => `Click the Node that ${name} is under.`,
  'rel.pickTarget': ({ name, type }) => `Click the Node for “${type}” from ${name}.`,
  'rel.pickSource': ({ name, type }) => `Click the Node for “${type}” to ${name}.`,
  'rel.refused.line-cycle': ({ name, target }) =>
    `${name} cannot be put under ${target}: ${target} is already below ${name}, so the Lines would form a cycle.`,
  'rel.refused.stakeholder-line': ({ name }) =>
    `${name} is a Stakeholder: Stakeholders are outside the tree and cannot have a Line.`,
  'rel.refused.invalid-membership': () => 'A Membership goes from a Role to a Body or a Unit.',
  'rel.refused.programme-line': ({ target }) =>
    `${target} is a Programme: Programmes are outside the tree, so nothing can be put under one.`,
  'rel.refused.programme-group-line': ({ target }) =>
    `${target} is a Programme group: Programme groups are outside the tree, so nothing can be put under one.`,
  'rel.refused.variant-line': ({ target }) =>
    `${target} is a Variant: Variants are outside the tree, so nothing can be put under one.`,
  'rel.refused.course-line': ({ target }) =>
    `${target} is a Course: Courses are outside the tree, so nothing can be put under one.`,
  'rel.refused.course-part-line': ({ target }) =>
    `${target} is a Course part: Course parts are outside the tree, so nothing can be put under one.`,
  'rel.refused.invalid-part-of': () => 'Part of goes from a Course part to a Course.',
  'rel.refused.duplicate-part-of': () => 'That Part of is already there: a Course part is Part of each Course once.',
  'rel.refused.invalid-placed-in': () => 'Placed in goes from a Course to a Variant or a Programme.',
  'rel.refused.duplicate-placed-in': () => 'That Placed in is already there: a Course is Placed in each Variant or Programme once.',
  'rel.refused.invalid-responsibility': () =>
    'Responsible for goes from a Role or a Body to a Programme, a Programme group, a Variant, a Course or a Course part.',
  'pick.cancel': 'Cancel',
  'pick.done': 'Done',

  // Live updates and data broken on disk
  'live.invalidHint': 'Changes are only saved once the Scenario has no errors. Fix them here or in the data files.',
  'live.fileProblems': 'This Scenario’s data files cannot be read:',
  'live.fileProblemsHint':
    'Fix the files on disk (see docs/data-format.md); this page updates as soon as they are fixed. Until then nothing can be saved here.',
  'live.saveBlocked': 'Not saved: this Scenario’s data files must be fixed first.',

  // Signals and Pathways (#10): validation
  'error.invalidSignal': ({ id }) =>
    `Signal "${id}" is not well formed: description and frequency must be text, pathways a list, and each Pathway's hops a list.`,
  'error.missingSignalName': ({ id }) => `"${id}" needs a name.`,
  'error.invalidOutcome': ({ id, outcome }) =>
    `Pathway "${id}" has an outcome ${JSON.stringify(outcome)}; it must be decided, archived, lost or unknown.`,
  'error.invalidHop': ({ id, hop }) =>
    `Hop ${hop} of Pathway "${id}" needs a channel as text, and its note (if any) must be text.`,
  'error.disconnectedHops': ({ id, hop }) =>
    `Hop ${hop} of Pathway "${id}" starts somewhere else than where Hop ${hop - 1} ended.`,

  // Signals and Pathways (#10): canvas and side panel
  'outcome.decided': 'decided',
  'outcome.archived': 'archived',
  'outcome.lost': 'lost',
  'outcome.unknown': 'unknown',
  'pathway.hop': ({ n }) => `Hop ${n}`,
  'pathway.entry': 'Entry point',
  'pathway.end': 'End point',
  'pathway.noChannel': 'channel not set',
  'pathway.offStructure': 'Off-structure',
  'pathway.offStructureExplain': 'No Relationship connects these two Nodes: the information bypasses the structure.',
  'signals.button': 'Signals',
  'signals.panel': 'Signals and Pathways',
  'signals.heading': 'Signals',
  'signals.signal': 'Signal',
  'signals.none': 'No Signals yet.',
  'signals.add': '+ Signal',
  'signals.newName': 'New Signal',
  'signals.frequency': 'Frequency',
  'signals.frequencyHint': 'Free text, e.g. “~200/year”.',
  'signals.delete': 'Delete Signal',
  'signals.confirmDelete': ({ name, count }) =>
    count === 0 ? `Delete the Signal "${name}"?` : `Delete the Signal "${name}" and its ${count} Pathway${count === 1 ? '' : 's'}?`,
  'pathways.heading': 'Pathways',
  'pathways.none': 'No Pathways yet.',
  'pathways.add': '+ Pathway',
  'pathways.firstName': 'as it is',
  'pathways.newName': 'as intended',
  'pathways.outcome': 'Outcome',
  'pathways.record': 'Record Pathway',
  'pathways.stopRecording': 'Stop recording',
  'pathways.recordHint': 'Click Nodes on the canvas in order; each click adds a Hop.',
  'pathways.recordFirst': 'Click the Node where the Signal enters (the Entry point).',
  'pathways.recordNext': ({ name }) => `Click the Node the Signal goes to from ${name}.`,
  'pathways.noHops': 'No Hops yet: press “Record Pathway” and click Nodes in order.',
  'pathways.channel': 'Channel',
  'pathways.note': 'Note',
  'pathways.hopUp': 'Move Hop up (visit its Node earlier)',
  'pathways.hopDown': 'Move Hop down (visit its Node later)',
  'pathways.hopRemove': 'Remove Hop',
  'pathways.delete': 'Delete Pathway',
  'pathways.confirmDelete': ({ name }) => `Delete the Pathway "${name}"?`,
  'edit.deleteEmptiesAreas': ({ name, areas }) =>
    areas.length === 1
      ? `${name} is the only member of the Area "${areas[0]}", so the Area is deleted too.`
      : `${name} is the only member of the Areas ${areas.map((a) => `"${a}"`).join(', ')}, so they are deleted too.`,
  'edit.deleteUsedByPathways': ({ name, pathways }) =>
    `${name} is used by ${pathways.length === 1 ? 'a Pathway' : `${pathways.length} Pathways`} (${pathways.join('; ')}). It will be taken out of ${pathways.length === 1 ? 'it' : 'them'}: the Hops before and after it are joined.`,

  // Leadership groups (#8)
  'group.summary': ({ count, leaders }) =>
    `Leadership group: ${count} ${count === 1 ? 'member' : 'members'}` +
    (leaders.length > 0 ? `, led by ${leaders.join(', ')}` : ', no leader'),
  'group.leaderOf': ({ name }) => `Leader of ${name}`,
  'group.memberOf': ({ name }) => `Member of ${name}`,

  // Programme groups (#23)
  'programmeGroup.create': 'Group Programmes',
  'programmeGroup.namePrompt': 'Name the Programme group (e.g. Kirkemusikk):',
  'programmeGroup.programmes': 'Programmes',
  'programmeGroup.noProgrammes': 'No Programmes in this Programme group.',
  'programmeGroup.addProgramme': 'Add Programme…',
  'programmeGroup.pickProgramme': ({ name }) => `Click a Programme to add to ${name}.`,
  'programmeGroup.in': ({ name }) => `In ${name}`,
  'programmeGroup.none': 'Not in a Programme group.',
  'programmeGroup.remove': 'Remove from Programme group',
  'programmeGroup.delete.title': ({ name }) => `Delete the Programme group "${name}"?`,
  'programmeGroup.delete.programmes': ({ count }) =>
    count === 0 ? 'The Programme group has no Programmes.' : `Its ${count === 1 ? 'Programme is' : `${count} Programmes are`} taken out of the Programme group and stay where they are on the canvas.`,
  'programmeGroup.delete.relationships': ({ count }) => `These ${count === 1 ? 'Relationship' : `${count} Relationships`} will be deleted:`,
  'programmeGroup.delete.relationship': ({ from, type, to }) => `${from}: ${type} ${to}`,
  'programmeGroup.delete.copy': 'Copy each Responsible for to the Programme group onto every Programme in it (skipping any a Programme already has)',
  'programmeGroup.delete.confirm': 'Delete Programme group',
  'programmeGroup.inChargeThrough': ({ name, group }) => `${name} is Responsible for it, through the Programme group ${group}`,

  // Making and editing Areas (#59)
  'area.make': 'Make Area',
  'area.labelPrompt': 'Label the Area (e.g. Fagkontakter):',
  'area.title': 'Area',
  'area.panel': 'Area details',
  'area.label': 'Label',
  'area.description': 'Description',
  'area.colour': 'Colour',
  'area.colour.blue': 'Blue',
  'area.colour.green': 'Green',
  'area.colour.amber': 'Amber',
  'area.colour.rose': 'Rose',
  'area.colour.violet': 'Violet',
  'area.colour.teal': 'Teal',
  'area.members': 'Members',
  'area.removeMember': ({ name }) => `Remove ${name} from the Area`,
  'area.addMember': 'Add Node…',
  'area.pickMember': ({ label }) => `Click a Node to add to the Area ${label}.`,
  'area.delete': 'Delete Area',
  'area.areas': 'Areas',
  'area.none': 'In no Area.',
  'area.open': ({ label }) => `Open the Area ${label}`,

  // Variants (#43)
  'variant.programme': 'Programme',
  'variant.programme.hint': 'The Programme this Variant belongs to.',
  'variant.add.title': 'New Variant',
  'variant.add.explain': 'A Variant belongs to one Programme. Choose it:',
  'variant.add.confirm': 'Add Variant',
  'variant.add.noProgrammes': 'Add a Programme first: a Variant belongs to one Programme.',
  'variant.variants': 'Variants',
  'variant.none': 'No Variants.',
  'variant.deleteWithProgramme': ({ name, variants }) =>
    `Its ${variants.length === 1 ? 'Variant' : `${variants.length} Variants`} (${variants.join(', ')}) ${variants.length === 1 ? 'is' : 'are'} deleted with ${name}, with every Relationship from or to ${variants.length === 1 ? 'it' : 'them'}.`,

  // Presentation mode (#5)
  'present.button': 'Present',
  'present.stop': 'Stop presenting',
  'present.panel': 'Signals to present',
  'present.compare': 'Compare',
  'present.compareHint': 'Show this Pathway beside the one shown, to compare them',
  'present.uncompare': 'Hide',
  'present.uncompareHint': 'Stop showing this Pathway',
  'present.player': 'Play the Pathway',
  'present.play': 'Play',
  'present.replay': 'Play again from the start',
  'present.pause': 'Pause',
  'present.restart': 'Back to the start',
  'present.back': 'Previous Hop (←)',
  'present.forward': 'Next Hop (→)',
  'present.step': ({ step, total }) => `Hop ${step} of ${total}`,
  'present.entersAt': ({ name }) => `Enters at ${name}`,
  'present.endsAt': ({ name }) => `Ends at ${name}:`,
  'present.card': 'Node details',
  'present.members': 'Members',
  'present.responsibleFor': 'Responsible for',
  'present.inChargeOf': 'Who is Responsible',
  'present.partOf.out': 'Part of',
  'present.partOf.in': 'Course parts',
  'present.placedIn.out': 'Placed in',
  'present.placedIn.in': 'Courses',
  'present.throughGroup': ({ name, group }) => `${name}, through the Programme group ${group}`,
  'present.noHops': 'This Pathway has no Hops yet.',

  // Pinned positions
  'error.invalidPosition': ({ id }) =>
    `Node "${id}" has an invalid position: it must be { "x": number, "y": number }.`,
  'pin.marker': 'Pinned position. Click this marker to unpin and return to the automatic layout.',

  // Tables view (#30)
  'scenario.views': 'View of the Scenario',
  'scenario.canvas': 'Canvas',
  'scenario.tables': 'Tables',
  'tables.views': 'Table',
  'tables.view.ledger': 'Programme ledger',
  'tables.noStudieleder': 'This Scenario has no Studieleder Roles, so there are no tables to show. Give a Role the Role type Studieleder to see them.',
  'tables.nameOf': ({ name }) => `Name of ${name}`,
  'tables.studentsOf': ({ name }) => `Students in ${name}`,
  'tables.fteOf': ({ name }) => `FTE share of ${name} in per cent`,
  'tables.responsibleOf.studieleder': ({ name }) => `Move ${name} to Studieleder`,
  'tables.responsibleOf.programutvalg': ({ name }) => `Move ${name} to Programutvalg`,
  'tables.compare.label': 'Compare with',
  'tables.compare.none': 'No comparison',
  'tables.compare.note': ({ name }) => `Δ compares with "${name}" by Node id; "new" means the Node is not there. Δ is read-only.`,
  'tables.compare.loading': ({ name }) => `Reading "${name}" to compare with.`,
  'tables.compare.unreadable': ({ name, message }) => `Cannot compare with "${name}": it could not be read (${message}). No Δ is shown.`,
  'tables.delta.new': 'new',
  'tables.delta.newTitle': 'Not in the baseline Scenario',
  'tables.delta.was': ({ value }) => `Baseline: ${value}`,
  'tables.none': '—',
  'tables.noFigure': '–',
  'tables.percentSign': '%',
  'tables.via': ({ name }) => `via ${name}`,
  'tables.gaps.title': 'Gaps in the data',
  'tables.gaps.none': 'No gaps: every Programme has students and a Studieleder, every Studieleder, Fagkontakt and Programkontakt has an FTE share, and no Fagkontakt is Responsible for anything.',
  'tables.gaps.noStudents': ({ count, total }) => `${count} of ${total} Programmes have no students`,
  'tables.gaps.noFte': ({ count }) => `${count} Studieleder, Fagkontakt or Programkontakt ${count === 1 ? 'Role has' : 'Roles have'} no FTE share`,
  'tables.gaps.noStudieleder': ({ count, total }) => `${count} of ${total} Programmes have no Studieleder`,
  'tables.gaps.fagkontaktResponsible': ({ count }) =>
    `${count} ${count === 1 ? 'Fagkontakt is Responsible for something: it should Advise its Studieledere instead' : 'Fagkontakter are Responsible for something: they should Advise their Studieledere instead'}`,
  'tables.view.load': 'Studieleder load',
  'tables.view.roles': 'Sheets',
  'tables.undervisereOf': ({ name }) => `Undervisere of ${name}`,
  'tables.load.title': 'Studieleder load: one row per Studieleder',
  'tables.load.note': 'The counts are calculated: the distinct Nodes connected to the Studieleder or to its Programmes (also through their Programme groups), in either direction, by category. Comm. overhead is those Nodes, plus the Undervisere when the Studieleder deals with no Fagkontakt. Studieplaner counts the Variants of each Programme, or 1 for a Programme without any. Click a column heading to sort; the shading is relative to the largest value in the column. Edits are saved as you make them.',
  'tables.load.studieleder': 'Studieleder',
  'tables.load.programmes': 'Programmes',
  'tables.load.students': 'Students',
  'tables.load.fte': 'FTE share',
  'tables.load.perStudent': '% per student',
  'tables.load.studieplaner': 'Studieplaner',
  'tables.load.teachers': 'Undervisere',
  'tables.load.perTeacher': '% per Underviser',
  'tables.load.overhead': 'Comm. overhead',
  'tables.load.perOverhead': '% per unit of overhead',
  'tables.load.sortBy': ({ column }) => `Sort by ${column}`,
  'tables.load.programmeStudents': ({ count }) => `${count} students`,
  'tables.roles.title': 'Sheets: pick a Role or Body, see everything it carries',
  'tables.roles.note': 'Left: every Studieleder, Fagkontakt and Programkontakt Role with its FTE share, then every Body with its number of members, by type. Right: one Role\'s or Body\'s figures, its Programmes, and everyone it deals with, grouped by category; the i beside a name says how it connects. Edits are saved as you make them.',
  'tables.roles.none': 'This Scenario has no Studieleder, Fagkontakt or Programkontakt Roles.',
  'tables.roles.list': 'Sheets',
  'tables.roles.listHeading': ({ type, fte }) => `${type} · ${fte}`,
  'tables.sheets.bodyListHeading': ({ type, count }) => `${type} · ${count}`,
  'tables.roles.students': 'students',
  'tables.roles.studentsTitle': 'The students of every Programme this Role is Responsible for (for a Fagkontakt: of the Studieledere it Advises), each Programme once, added up. Change them per Programme in the table below.',
  'tables.roles.fte': 'FTE share',
  'tables.roles.perStudent': '% per student',
  'tables.roles.teachers': 'Undervisere',
  'tables.roles.perTeacher': '% per Underviser',
  'tables.roles.overhead': 'comm. overhead',
  'tables.roles.overheadTitle': 'The Nodes this Role deals with, plus its Undervisere. A Studieleder that deals with a Fagkontakt leaves its Undervisere out: the Fagkontakt deals with them.',
  'tables.roles.studieplaner': 'Studieplaner',
  'tables.roles.studieplanerTitle': 'The Variants of each Programme this Studieleder is Responsible for, or 1 for a Programme without any',
  'tables.roles.perOverhead': '% per unit of overhead',
  'tables.roles.programme': 'Programme',
  'tables.roles.programmeStudents': 'Students',
  'tables.roles.contacts': 'Other contacts',
  'tables.roles.noProgrammes': 'Not Responsible for any Programmes.',
  'tables.roles.noStudieledere': 'Advises no Studieleder, so serves no Programmes.',
  'tables.roles.servedThrough': ({ name }) => `Through ${name}, whom it Advises`,
  'tables.roles.remove': 'remove',
  'tables.roles.removeLabel': ({ role, name }) => `Remove ${role} as Responsible for ${name}`,
  'tables.roles.dealsWith': 'Deals with',
  'tables.roles.noCounterparts': 'Deals with no one else.',
  'tables.roles.goTo': ({ name }) => `Open the sheet of ${name}`,
  'tables.sheets.members': 'members',
  'tables.sheets.memberCount': ({ count }) => `${count} ${count === 1 ? 'member' : 'members'}`,
  'tables.sheets.membersHeading': 'Members',
  'tables.sheets.noMembers': 'No members.',
  'tables.sheets.bodyStudentsTitle': 'The students of every Programme this Body is Responsible for, added up, each counted once. Change them per Programme in the table below.',
  'tables.ledger.title': 'Programme ledger, grouped by Studieleder',
  'tables.ledger.note': 'One row per Programme. A Studieleder\'s FTE share and its Fagkontakter are merged across its Programmes. A Fagkontakt is shared: it is listed under each Studieleder it Advises, and its FTE share is not added to any section; the totals count it once, apart from the Studieledere. Programkontakter are listed per Programme. Choose a Studieleder or Programutvalg in a row to move that Programme; a Programme in a Programme group follows its group, which is moved on its own row. Edits are saved as you make them.',
  'tables.ledger.programme': 'Programme',
  'tables.ledger.students': 'Students',
  'tables.ledger.studentsSum': 'Σ students',
  'tables.ledger.studieleder': 'Studieleder',
  'tables.ledger.roleTag': 'Role',
  'tables.ledger.fte': 'FTE share',
  'tables.ledger.fagkontakter': 'Fagkontakter, shared: listed, not summed',
  'tables.ledger.contacts': 'Programkontakt',
  'tables.ledger.perStudent': 'Studieleder % per student',
  'tables.ledger.moveStudieleder': '→ Studieleder',
  'tables.ledger.programutvalg': '→ Programutvalg',
  'tables.ledger.sums': 'Total',
  'tables.ledger.noStudieleder': '(no Studieleder)',
  'tables.ledger.noProgrammes': 'No Programmes',
  'tables.programme.add': '+ Programme',
  'tables.programme.addTo': ({ name }) => `Add a Programme under ${name}`,
  'tables.programme.new.title': 'New Programme',
  'tables.programme.new.name': 'Name',
  'tables.programme.new.type': 'Programme type',
  'tables.programme.new.students': 'Students',
  'tables.programme.new.studieleder': 'Studieleder',
  'tables.programme.new.programutvalg': 'Programutvalg',
  'tables.programme.new.group': 'Programme group',
  'tables.programme.new.groupHint': `In a Programme group the Programme follows the Programme group's Studieleder and Programutvalg.`,
  'tables.programme.new.submit': 'Add Programme',
  'tables.programme.delete': 'Delete',
  'tables.programme.deleteOf': ({ name }) => `Delete the Programme ${name}`,
  'tables.programme.delete.title': ({ name }) => `Delete the Programme "${name}"?`,
  'tables.programme.delete.explain': ({ count }) =>
    `The Programme and its ${count} ${count === 1 ? 'Relationship' : 'Relationships'} are removed. You can undo this.`,
  'tables.programme.delete.confirm': 'Delete Programme',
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

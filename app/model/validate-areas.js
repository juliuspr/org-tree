// Validation rules about Areas (appended to the rule list in validate.js).
// Each rule is (scenario, report) => void. Area ids share the Scenario's id
// space, so a duplicate one is reported by uniqueIds in validate.js.
import { AREA_COLOURS } from './constants.js';
import { listOf } from './validate-signals.js';

/** Each member is a Node of the Scenario other than a Variant, and is listed once. */
function areaMembers({ nodes, areas }, report) {
  const kinds = new Map(nodes.map((n) => [n.id, n.kind]));
  for (const { id, members } of areas) {
    const seen = new Set();
    for (const member of listOf(members)) {
      if (!kinds.has(member)) report('unknown-area-member', 'error.unknownAreaMember', { id, member });
      else if (kinds.get(member) === 'variant') report('variant-area-member', 'error.variantAreaMember', { id, member });
      if (seen.has(member)) report('duplicate-area-member', 'error.duplicateAreaMember', { id, member });
      seen.add(member);
    }
  }
}

/** An Area has at least one member. */
function areasNotEmpty({ areas }, report) {
  for (const { id, members } of areas) {
    if (listOf(members).length === 0) report('empty-area', 'error.emptyArea', { id });
  }
}

/** An Area has a label that is not blank, and its description, if any, is text. */
function areaTexts({ areas }, report) {
  for (const { id, label, description } of areas) {
    if (typeof label !== 'string' || label.trim() === '') report('missing-area-label', 'error.missingAreaLabel', { id });
    if (description !== undefined && typeof description !== 'string') report('invalid-area-description', 'error.invalidAreaDescription', { id });
  }
}

/** An Area's colour, if any, is one of the palette's names. */
function areaColours({ areas }, report) {
  for (const { id, colour } of areas) {
    if (colour !== undefined && !AREA_COLOURS.includes(colour)) report('unknown-area-colour', 'error.unknownAreaColour', { id, colour, colours: AREA_COLOURS });
  }
}

export const AREA_RULES = [areaMembers, areasNotEmpty, areaTexts, areaColours];

// How a Node's type tag is coloured, on the canvas and in the tables (see `.type-tone` in styles.css): a type
// from the Scenario's list turns its kind's hue by its place in the list, the
// list's types spread evenly round the colour wheel, and takes a shade in turn
// of three, so that neighbouring types differ in lightness too.
import { typeIndexOf, typeListOf } from '../model/index.js';

/** { hue, shade } for `node`'s type tag (hue in degrees, shade -1, 0 or 1), or null for one that keeps its kind's colour. */
export function typeTone(scenario, node) {
  const index = typeIndexOf(scenario, node);
  if (index === null) return null;
  return { hue: (index * 360) / typeListOf(scenario, node.kind).length, shade: [0, -1, 1][index % 3] };
}

/** The `class` and `style` of a type tag of `node` with class `className`: a listed type adds `type-tone` and its hue and shade. */
export function typeTagAttrs(scenario, node, className) {
  const tone = typeTone(scenario, node);
  return tone
    ? { class: `${className} type-tone`, style: `--type-hue: ${tone.hue}; --type-shade: ${tone.shade}` }
    : { class: className };
}

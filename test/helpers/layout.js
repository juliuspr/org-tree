// Loads app/render/layout.js under Node: its bare import of d3-hierarchy
// (resolved by the page's import map) is sent to the stand-in next to this file.
import { registerHooks } from 'node:module';

const standIn = new URL('./d3-hierarchy.js', import.meta.url).href;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'd3-hierarchy') return { url: standIn, shortCircuit: true };
    return nextResolve(specifier, context);
  },
});

export const { boxSize, GAP_X, layoutScenario, pinPoint } = await import('../../app/render/layout.js');

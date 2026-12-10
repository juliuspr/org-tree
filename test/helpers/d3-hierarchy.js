// A stand-in for d3-hierarchy, which the page loads from a CDN (see the
// import map in app/index.html) and Node cannot. It covers only what
// app/render/layout.js calls, and places a tree simply: leaves side by side,
// each parent centred over its children. Tests that use it check where Nodes
// sit relative to the tree, not d3's exact spacing.

export function hierarchy(data, children) {
  const wrap = (datum, parent, depth) => {
    const node = { data: datum, parent, depth, x: 0, y: 0 };
    const kids = children(datum) ?? [];
    node.children = kids.length > 0 ? kids.map((kid) => wrap(kid, node, depth + 1)) : undefined;
    node.descendants = () => [node, ...(node.children ?? []).flatMap((kid) => kid.descendants())];
    return node;
  };
  return wrap(data, null, 0);
}

export function tree() {
  let size = [1, 1];
  const layout = (root) => {
    let next = 0;
    const place = (node) => {
      node.y = node.depth * size[1];
      if (!node.children) node.x = next++ * size[0];
      else {
        node.children.forEach(place);
        node.x = (node.children[0].x + node.children.at(-1).x) / 2;
      }
    };
    place(root);
    return root;
  };
  layout.nodeSize = (value) => ((size = value), layout);
  layout.separation = () => layout;
  return layout;
}

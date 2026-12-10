// A very small stand-in for the browser's DOM, enough to build views with
// app/dom.js and look at what they made. It follows the real DOM where it
// matters for bugs: `append` and `replaceChildren` take nodes and strings,
// and anything else (an array, null) becomes text, as in a browser.
//
//   const dom = installFakeDom();   // sets globalThis.document, addEventListener, ...
//   ...build a view...
//   dom.find(root, (el) => el.tag === 'tr')
//   dom.textOf(root)
//   dom.restore();
//
// Only what the tests need: attributes, children, listeners, `data-*`
// (as `dataset`), `contains`, `querySelectorAll('[data-cell]')`, `focus`.

class Text {
  constructor(text) {
    this.text = text;
  }
}

export class El {
  constructor(tag, doc) {
    this.tag = tag;
    this.doc = doc;
    this.attrs = {};
    this.children = [];
    this.listeners = {};
    this.dataset = {};
    this.parent = null;
  }

  setAttribute(name, value) {
    this.attrs[name] = value;
    if (name.startsWith('data-')) this.dataset[name.slice(5)] = value;
    if (name === 'value') this.value = value;
  }

  addEventListener(type, listener) {
    this.listeners[type] = listener;
  }

  append(...items) {
    for (const item of items) {
      const child = item instanceof El ? item : new Text(String(item));
      if (child instanceof El) child.remove();
      if (child instanceof El) {
        child.parent = this;
        child.attach();
      }
      this.children.push(child);
    }
  }

  replaceChildren(...items) {
    for (const child of this.children) if (child instanceof El) child.detach();
    this.children = [];
    this.append(...items);
  }

  remove() {
    if (!this.parent) return;
    this.parent.children = this.parent.children.filter((child) => child !== this);
    this.detach();
  }

  /** Mark this element and everything under it as removed from the page (see `isConnected`). */
  detach() {
    this.parent = null;
    this.removed = true;
    for (const child of this.children) if (child instanceof El) child.detach();
  }

  /** Undo `detach` for this element and everything under it (it was added to a parent again). */
  attach() {
    this.removed = false;
    for (const child of this.children) if (child instanceof El) child.attach();
  }

  /** False once the element, or an ancestor, was removed from its parent. (Elements never added anywhere count as connected.) */
  get isConnected() {
    return !this.removed;
  }

  contains(other) {
    for (let el = other; el; el = el.parent) if (el === this) return true;
    return false;
  }

  querySelectorAll(selector) {
    if (selector !== '[data-cell]') throw new Error(`fake DOM: unsupported selector ${selector}`);
    const found = [];
    const walk = (el) => {
      for (const child of el.children) {
        if (!(child instanceof El)) continue;
        if (child.dataset.cell !== undefined) found.push(child);
        walk(child);
      }
    };
    walk(this);
    return found;
  }

  focus() {
    this.doc.activeElement = this;
  }

  /** Leave the field: its `blur` listener runs. (A browser would also fire `change` itself if the value differs from when the field was focused; tests dispatch that by hand.) */
  blur() {
    if (this.doc.activeElement === this) this.doc.activeElement = null;
    this.listeners.blur?.({ target: this, type: 'blur' });
  }

  dispatchEvent(event) {
    this.listeners[event.type]?.({ target: this, type: event.type });
  }
}

export function installFakeDom() {
  const saved = {};
  const names = ['document', 'addEventListener', 'removeEventListener'];
  for (const name of names) saved[name] = globalThis[name];
  const doc = {
    activeElement: null,
    documentElement: { classList: { toggle() {} } },
    createElement: (tag) => new El(tag, doc),
    createElementNS: (_ns, tag) => new El(tag, doc),
    querySelector: () => null,
  };
  globalThis.document = doc;
  globalThis.addEventListener = () => {};
  globalThis.removeEventListener = () => {};
  return {
    document: doc,
    restore() {
      for (const name of names) {
        if (saved[name] === undefined) delete globalThis[name];
        else globalThis[name] = saved[name];
      }
    },
    /** Every element under `root` (including it) for which `test` is true. */
    find(root, test) {
      const found = [];
      const walk = (el) => {
        if (test(el)) found.push(el);
        for (const child of el.children) if (child instanceof El) walk(child);
      };
      walk(root);
      return found;
    },
    /** The text under `root`, as one string. */
    textOf(root) {
      const parts = [];
      const walk = (el) => {
        for (const child of el.children) {
          if (child instanceof Text) parts.push(child.text);
          else walk(child);
        }
      };
      walk(root);
      return parts.join(' ');
    },
  };
}

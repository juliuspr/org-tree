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
// Only what the tests need: attributes (`getAttribute`), children, listeners, `data-*`
// (as `dataset`), `hidden` and `classList` (reflecting their attributes), `textContent`, `contains`,
// `querySelectorAll` and `querySelector` (simple selectors such as 'input, textarea',
// '.node[data-id="n-1"]' or '[data-members~="n-1"]'), `before`, `after`, `parentElement`,
// `focus`, `select`, `dispatchEvent`, a <dialog>'s `showModal` and `close`, and `document.body`.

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
    if (name === 'value' || name === 'id') this[name] = value;
  }

  getAttribute(name) {
    return name in this.attrs ? String(this.attrs[name]) : null;
  }

  /** Reflects the `hidden` attribute, as in a browser. */
  get hidden() {
    return 'hidden' in this.attrs;
  }

  set hidden(value) {
    if (value) this.attrs.hidden = '';
    else delete this.attrs.hidden;
  }

  /** Reads and writes the `class` attribute, as in a browser. */
  get classList() {
    const names = () => new Set((this.attrs.class ?? '').split(' ').filter(Boolean));
    const write = (set) => (this.attrs.class = [...set].join(' '));
    return {
      contains: (name) => names().has(name),
      add: (...more) => write(new Set([...names(), ...more])),
      remove: (...less) => write(new Set([...names()].filter((n) => !less.includes(n)))),
      toggle: (name, on = !names().has(name)) => {
        const set = names();
        if (on) set.add(name);
        else set.delete(name);
        write(set);
        return on;
      },
    };
  }

  /** Setting it replaces the children with that text, as in a browser. */
  get textContent() {
    const parts = [];
    for (const child of this.children) parts.push(child instanceof Text ? child.text : child.textContent);
    return parts.join('');
  }

  set textContent(value) {
    this.replaceChildren(...(value === '' ? [] : [value]));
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
    const parts = selector.split(',').map(simpleSelector);
    if (parts.includes(null)) throw new Error(`fake DOM: unsupported selector ${selector}`);
    const matches = (el) => parts.some((part) => part(el));
    const found = [];
    const walk = (el) => {
      for (const child of el.children) {
        if (!(child instanceof El)) continue;
        if (matches(child)) found.push(child);
        walk(child);
      }
    };
    walk(this);
    return found;
  }

  querySelector(selector) {
    return this.querySelectorAll(selector)[0] ?? null;
  }

  get parentElement() {
    return this.parent;
  }

  /** Put `items` just before this element in its parent. */
  before(...items) {
    this.insertAround(0, items);
  }

  /** Put `items` just after this element in its parent. */
  after(...items) {
    this.insertAround(1, items);
  }

  insertAround(offset, items) {
    const parent = this.parent;
    for (const item of items) item.remove();
    const index = parent.children.indexOf(this) + offset;
    const rest = parent.children.splice(index);
    parent.append(...items);
    parent.children.push(...rest);
  }

  focus() {
    this.doc.activeElement = this;
  }

  /** Select a text field's text: nothing to show here. */
  select() {}

  /** Leave the field: its `blur` listener runs. (A browser would also fire `change` itself if the value differs from when the field was focused; tests dispatch that by hand.) */
  blur() {
    if (this.doc.activeElement === this) this.doc.activeElement = null;
    this.listeners.blur?.({ target: this, type: 'blur' });
  }

  /**
   * Run this element's listener for `event.type` with the event's other fields
   * (e.g. `key`). Returns false if the listener called `preventDefault`, as in a browser.
   */
  /** A <dialog>'s showModal and close: close sets returnValue and runs the 'close' listener. */
  showModal() {
    this.open = true;
  }

  close(value = '') {
    this.open = false;
    this.returnValue = value;
    this.dispatchEvent({ type: 'close' });
  }

  dispatchEvent(event) {
    let prevented = false;
    this.listeners[event.type]?.({
      ...event,
      target: this,
      preventDefault: () => {
        prevented = true;
      },
      stopPropagation: () => {},
    });
    return !prevented;
  }
}

/**
 * A test for one simple selector: a tag, classes and attributes, in that
 * order (`g`, `.node.selected`, `.node[data-id="n-1"]`, `[data-members~="n-1"]`,
 * `[data-cell]`). Null for anything else (descendants, pseudo-classes).
 */
function simpleSelector(text) {
  const match = /^([a-z]+)?((?:\.[\w-]+)*)((?:\[[\w-]+(?:~?="[^"]*")?\])*)$/.exec(text.trim());
  if (!match || match[0] === '') return null;
  const [, tag, classText, attrText] = match;
  const classes = classText.split('.').filter(Boolean);
  const attrs = [...attrText.matchAll(/\[([\w-]+)(?:(~?)="([^"]*)")?\]/g)].map(([, name, word, value]) => ({ name, word, value }));
  return (el) =>
    (!tag || el.tag === tag) &&
    classes.every((name) => el.classList.contains(name)) &&
    attrs.every(({ name, word, value }) => {
      if (!(name in el.attrs)) return false;
      if (value === undefined) return true;
      const actual = String(el.attrs[name]);
      return word ? actual.split(/\s+/).includes(value) : actual === value;
    });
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
  doc.body = new El('body', doc);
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

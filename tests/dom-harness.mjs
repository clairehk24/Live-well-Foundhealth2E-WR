// Small non-browser DOM harness. This exercises shipped handlers, not layout,
// native event defaults, media decoding or a browser accessibility tree.
const decode = value => value.replace(/&(amp|lt|gt|quot|#39);/g, (_, key) => ({amp:'&',lt:'<',gt:'>',quot:'"','#39':"'"}[key]));
export class Element {
  constructor(tag, document, attributes = {}) {
    this.tagName = tag; this.document = document; this.attributes = attributes;
    this.children = []; this.dataset = {}; this.listeners = {}; this.value = attributes.value || '';
    this.checked = false; this.disabled = 'disabled' in attributes; this.hidden = 'hidden' in attributes;
    for (const [key, value] of Object.entries(attributes)) {
      if (key.startsWith('data-')) this.dataset[key.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = value;
    }
    this.classList = {
      contains: value => (this.attributes.class || '').split(/\s+/).includes(value),
      add: value => this.classList.toggle(value, true), remove: value => this.classList.toggle(value, false),
      toggle: (value, enabled) => {
        const values = new Set((this.attributes.class || '').split(/\s+/).filter(Boolean));
        if (enabled) values.add(value); else values.delete(value);
        this.attributes.class = [...values].join(' ');
      }
    };
  }
  set className(value) { this.attributes.class = value; }
  get textContent() { return this.children.map(child => typeof child === 'string' ? child : child.textContent).join(''); }
  set textContent(value) { this.children = [String(value)]; }
  set innerHTML(value) { this.children = []; parse(value, this, this.document); }
  appendChild(child) { child.parentElement = this; this.children.push(child); return child; }
  setAttribute(key, value) { this.attributes[key] = String(value); }
  getAttribute(key) { return this.attributes[key] ?? null; }
  addEventListener(type, handler) { (this.listeners[type] ||= []).push(handler); }
  dispatch(type, options = {}) {
    const event = {target:this, key:'', shiftKey:false, defaultPrevented:false, preventDefault(){this.defaultPrevented=true;}, ...options};
    for (const handler of this.listeners[type] || []) handler(event);
    return event;
  }
  focus() { this.document.activeElement = this; }
  closest(selector) { return matches(this, selector) ? this : this.parentElement?.closest(selector); }
  querySelectorAll(selector) {
    const results = [];
    const visit = node => { for (const child of node.children) if (typeof child !== 'string') {
      if (matches(child, selector)) results.push(child);
      visit(child);
    }};
    visit(this); return results;
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
}
function matches(node, selector) {
  if (selector.includes(':not(:disabled)') && node.disabled) return false;
  selector = selector.replace(':not(:disabled)', '');
  if (selector.includes(':checked') && !node.checked) return false;
  selector = selector.replace(':checked', '');
  for (const [,name,value] of selector.matchAll(/\[([^=\]]+)(?:="([^"]*)")?\]/g)) {
    if (!(name in node.attributes) || (value !== undefined && node.attributes[name] !== value)) return false;
  }
  selector = selector.replace(/\[[^\]]+\]/g, '');
  for (const [, name] of selector.matchAll(/\.([\w-]+)/g)) if (!node.classList.contains(name)) return false;
  const tag = selector.match(/^[a-z][\w-]*/i)?.[0];
  return !tag || tag === node.tagName;
}
function parse(html, parent, document) {
  const stack = [parent];
  for (const [token] of html.matchAll(/<[^>]*>|[^<]+/g)) {
    if (/^<!/.test(token)) continue;
    if (/^<\//.test(token)) { stack.pop(); continue; }
    if (token.startsWith('<')) {
      const tag = token.match(/^<([\w-]+)/)?.[1];
      if (!tag) continue;
      const attributes = {};
      for (const [, key, value] of token.slice(tag.length + 1, -1).matchAll(/([\w-]+)(?:="([^"]*)")?/g)) attributes[key] = decode(value || '');
      const element = new Element(tag, document, attributes);
      stack[stack.length-1].appendChild(element);
      if (!['input','meta','link','br','hr','img','source'].includes(tag) && !token.endsWith('/>')) stack.push(element);
    } else stack[stack.length-1].children.push(decode(token));
  }
}
export function createDocument(html) {
  const document = new Element('document', null);
  document.document = document;
  document.createElement = tag => new Element(tag, document);
  parse(html, document, document);
  document.body = document.querySelector('body');
  document.documentElement = document.querySelector('html');
  document.activeElement = document.body;
  return document;
}

// A small stand-in for the DOM: just what src/a11y.ts uses. Selectors are tag, classes and [attr] / [attr="v"],
// comma-separated, with no combinators (a11y.ts keeps to those).

const parseCompound = (sel) => {
  const m = sel.trim().match(/^([a-z][a-z0-9-]*)?((?:\.[\w-]+)*)((?:\[[\w-]+(?:="[^"]*")?\])*)$/i)
  if (!m) throw new Error(`fake-dom: unsupported selector "${sel}"`)
  const classes = m[2] ? m[2].slice(1).split(".") : []
  const attrs = [...m[3].matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)].map(([, name, value]) => ({ name, value }))
  return { tag: m[1]?.toLowerCase(), classes, attrs }
}

class FakeEvent {
  constructor(type, init = {}) {
    this.type = type
    this.detail = init.detail
    this.defaultPrevented = false
    this.target = null
    this.currentTarget = null
  }
  preventDefault() {
    this.defaultPrevented = true
  }
}

class FakeNode {
  constructor(doc) {
    this.ownerDocument = doc
    this.parentNode = null
    this.childNodes = []
    this.listeners = new Map()
  }
  get firstChild() {
    return this.childNodes[0] ?? null
  }
  get children() {
    return this.childNodes.filter((n) => n instanceof FakeElement)
  }
  get firstElementChild() {
    return this.children[0] ?? null
  }
  get childElementCount() {
    return this.children.length
  }
  appendChild(node) {
    return this.insertBefore(node, null)
  }
  insertBefore(node, ref) {
    node.parentNode?.removeChild(node)
    const at = ref ? this.childNodes.indexOf(ref) : this.childNodes.length
    if (at < 0) throw new Error("fake-dom: insertBefore reference is not a child")
    this.childNodes.splice(at, 0, node)
    node.parentNode = this
    return node
  }
  removeChild(node) {
    const at = this.childNodes.indexOf(node)
    if (at < 0) throw new Error("fake-dom: not a child")
    this.childNodes.splice(at, 1)
    node.parentNode = null
    return node
  }
  remove() {
    this.parentNode?.removeChild(this)
  }
  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, [])
    this.listeners.get(type).push(fn)
  }
  /** Runs the listeners here, then on each ancestor (bubbling). */
  dispatchEvent(ev) {
    ev.target = this
    for (let n = this; n; n = n.parentNode) {
      ev.currentTarget = n
      for (const fn of n.listeners.get(ev.type) ?? []) fn(ev)
    }
    return !ev.defaultPrevented
  }
  *descendants() {
    for (const c of this.children) {
      yield c
      yield* c.descendants()
    }
  }
  querySelectorAll(sel) {
    return [...this.descendants()].filter((el) => el.matches(sel))
  }
  querySelector(sel) {
    return this.querySelectorAll(sel)[0] ?? null
  }
}

export class FakeElement extends FakeNode {
  constructor(doc, tag) {
    super(doc)
    this.localName = tag.toLowerCase()
    this.tagName = tag.toUpperCase()
    this.attributes = new Map()
    this.text = ""
    this.focusCalls = []
    this.scrollCalls = []
  }
  getAttribute(name) {
    return this.attributes.has(name) ? this.attributes.get(name) : null
  }
  setAttribute(name, value) {
    this.attributes.set(name, String(value))
  }
  removeAttribute(name) {
    this.attributes.delete(name)
  }
  hasAttribute(name) {
    return this.attributes.has(name)
  }
  get id() {
    return this.getAttribute("id") ?? ""
  }
  get textContent() {
    return this.text + this.children.map((c) => c.textContent).join("")
  }
  set textContent(v) {
    this.text = String(v)
    this.childNodes = []
  }
  matches(sel) {
    return sel.split(",").some((part) => {
      const { tag, classes, attrs } = parseCompound(part)
      if (tag && tag !== this.localName) return false
      const own = (this.getAttribute("class") ?? "").split(/\s+/)
      if (!classes.every((c) => own.includes(c))) return false
      return attrs.every(({ name, value }) =>
        value === undefined ? this.hasAttribute(name) : this.getAttribute(name) === value,
      )
    })
  }
  focus(opts) {
    this.focusCalls.push(opts)
    this.ownerDocument.activeElement = this
  }
  scrollIntoView(opts) {
    this.scrollCalls.push(opts)
  }
  click() {
    const ev = new FakeEvent("click")
    this.dispatchEvent(ev)
    return ev
  }
}

export class FakeDocument extends FakeNode {
  constructor() {
    super(null)
    this.ownerDocument = null
    this.documentElement = new FakeElement(this, "html")
    this.head = new FakeElement(this, "head")
    this.body = new FakeElement(this, "body")
    this.documentElement.appendChild(this.head)
    this.documentElement.appendChild(this.body)
    this.childNodes = [this.documentElement]
    this.documentElement.parentNode = this
    this.activeElement = this.body
  }
  createElement(tag) {
    return new FakeElement(this, tag)
  }
  getElementById(id) {
    return this.querySelectorAll("*").find((el) => el.getAttribute("id") === id) ?? null
  }
  querySelectorAll(sel) {
    if (sel === "*") return [this.documentElement, ...this.documentElement.descendants()]
    return [this.documentElement, ...this.documentElement.descendants()].filter((el) => el.matches(sel))
  }
}

export const event = (type, init) => new FakeEvent(type, init)

/** Builds elements from a tiny description: [tag, {attrs}, ...children]. */
export const h = (doc, [tag, attrs = {}, ...kids]) => {
  const el = doc.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v)
  for (const k of kids) el.appendChild(h(doc, k))
  return el
}

/**
 * A page shaped like Quartz 5's default frame on wiki.garmeley.com (only the parts a11y.ts touches): the drawer with
 * the toolbar and the explorer, the article in <main>, and the rail. `rail: false` leaves the rail empty, as on folder
 * and tag pages.
 */
export const quartzPage = ({ rail = true } = {}) => {
  const doc = new FakeDocument()
  const root = h(doc, [
    "div",
    { id: "quartz-root", class: "page" },
    [
      "div",
      { id: "quartz-body" },
      [
        "aside",
        { class: "left sidebar" },
        ["h2", { class: "page-title" }, ["a", { href: ".." }]],
        [
          "div",
          { class: "flex-component" },
          ["div", {}, ["div", { class: "search" }, ["button", { class: "search-button", "aria-label": "Search" }]]],
          ["div", {}, ["button", { class: "darkmode", "aria-label": "Dark mode" }]],
          ["div", {}, ["div", { class: "wiki-theme" }, ["button", { class: "wiki-theme-swatch", title: "Colour theme" }]]],
          ["div", {}, ["button", { class: "readermode", "aria-label": "Reader mode" }]],
        ],
        [
          "div",
          { class: "explorer" },
          ["button", { type: "button", class: "explorer-toggle mobile-explorer", "aria-label": "Explorer" }],
          ["div", { class: "explorer-content", role: "group" }],
        ],
      ],
      [
        "main",
        { class: "center" },
        ["div", { class: "page-header" }, ["nav", { class: "breadcrumb-container", "aria-label": "breadcrumbs" }]],
        ["article", { class: "popover-hint" }],
      ],
      rail
        ? ["aside", { class: "right sidebar" }, ["div", { class: "graph" }, ["button", { class: "global-graph-icon", "aria-label": "Global Graph" }]]]
        : ["aside", { class: "right sidebar" }],
    ],
  ])
  doc.body.appendChild(root)
  return doc
}

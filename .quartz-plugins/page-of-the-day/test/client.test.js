// node --test test/   (from .quartz-plugins/page-of-the-day)
// The browser script against a small stand-in for the DOM: just what showPageOfTheDay uses.
import { test, beforeEach } from "node:test"
import assert from "node:assert/strict"
import { afterDOMLoaded, inlineScript, showPageOfTheDay } from "../dist/client.js"

class El {
  constructor(tag, attrs = {}) {
    this.tag = tag
    this.attrs = { ...attrs }
    this.dataset = {}
    this.children = []
    this.textContent = ""
    this.className = attrs.class ?? ""
  }
  matches(sel) {
    return sel === this.tag
  }
  querySelector(sel) {
    return this.children.find((c) => c.matches(sel)) ?? null
  }
  append(child) {
    this.children.push(child)
  }
  setAttribute(name, value) {
    this.attrs[name] = String(value)
  }
}

let data
let slots
beforeEach(() => {
  data = null
  slots = []
  globalThis.document = {
    getElementById: (id) => (id === "page-of-the-day-data" ? data : null),
    querySelectorAll: (sel) => (sel === ".page-of-the-day" ? slots : []),
    createElement: (tag) => new El(tag),
  }
})

const schedule = {
  start: "2026-12-09",
  pages: [
    ["./a/alpha", "a/alpha", "Alpha"],
    ["./b/beta", "b/beta", "Beta"],
  ],
  picks: [0, 1, 0],
}
const withData = (s = schedule) => {
  data = new El("div")
  data.dataset.schedule = typeof s === "string" ? s : JSON.stringify(s)
}
const paragraph = () => {
  const p = new El("p", { class: "page-of-the-day" })
  const a = new El("a", { href: "./cosmology/history-of-astronomy" })
  a.dataset.slug = "cosmology/history-of-astronomy"
  a.textContent = "The History of Astronomy"
  p.append(a)
  slots.push(p)
  return a
}

// `new Date(y, m, d, ...)` is a local time, so these hold in every time zone.
test("puts the reader's local day's page into the link", () => {
  withData()
  const a = paragraph()
  showPageOfTheDay(new Date(2026, 11, 10, 0, 5)) // second day of the schedule, just after midnight
  assert.equal(a.attrs.href, "./b/beta")
  assert.equal(a.dataset.slug, "b/beta")
  assert.equal(a.textContent, "Beta")
  showPageOfTheDay(new Date(2026, 11, 10, 23, 55)) // still the same day, just before midnight
  assert.equal(a.textContent, "Beta")
  showPageOfTheDay(new Date(2026, 11, 11, 0, 0))
  assert.equal(a.textContent, "Alpha")
  showPageOfTheDay(new Date(2026, 11, 9, 12, 0))
  assert.equal(a.textContent, "Alpha")
})

test("works on a link marked directly, and on more than one place", () => {
  withData()
  const p = paragraph()
  const direct = new El("a", { class: "page-of-the-day" })
  slots.push(direct)
  showPageOfTheDay(new Date(2026, 11, 10, 12))
  assert.equal(p.textContent, "Beta")
  assert.equal(direct.textContent, "Beta")
  assert.equal(direct.attrs.href, "./b/beta")
})

test("adds a link when the marked element has none", () => {
  withData()
  const span = new El("span", { class: "page-of-the-day" })
  slots.push(span)
  showPageOfTheDay(new Date(2026, 11, 10, 12))
  assert.equal(span.children.length, 1)
  assert.equal(span.children[0].tag, "a")
  assert.equal(span.children[0].className, "internal alias")
  assert.equal(span.children[0].textContent, "Beta")
})

test("leaves the note's own link outside the schedule, with bad data or with no data", () => {
  const untouched = (now) => {
    const a = paragraph()
    showPageOfTheDay(now)
    assert.equal(a.textContent, "The History of Astronomy")
    assert.equal(a.attrs.href, "./cosmology/history-of-astronomy")
  }
  untouched(new Date(2026, 11, 10)) // no data element (any other page)
  withData()
  untouched(new Date(2026, 11, 8)) // before the start
  untouched(new Date(2026, 11, 12)) // after the last day
  withData("{not json")
  untouched(new Date(2026, 11, 10))
  withData({ start: "2026-12-09", pages: [], picks: [] })
  untouched(new Date(2026, 11, 10))
})

test("the shipped scripts run on their own", () => {
  withData()
  const a = paragraph()
  // The inline script uses the real clock: give it a schedule that covers today.
  const now = new Date()
  const start = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() - 1)).toISOString().slice(0, 10)
  withData({ ...schedule, start })
  new Function(inlineScript)()
  assert.equal(a.textContent, "Beta")

  // afterDOMLoaded listens for Quartz's nav (and render) events.
  const listeners = {}
  document.addEventListener = (type, fn) => (listeners[type] = fn)
  new Function(afterDOMLoaded)()
  assert.deepEqual(Object.keys(listeners).sort(), ["nav", "render"])
  a.textContent = "reset"
  listeners.nav({ detail: { url: "/" } })
  assert.equal(a.textContent, "Beta")
})

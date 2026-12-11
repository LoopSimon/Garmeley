// node --test test/   (from .quartz-plugins/page-of-the-day)
// The browser script against a small stand-in for the DOM: just what showPageOfTheDay uses.
import { test, beforeEach } from "node:test"
import assert from "node:assert/strict"
import { afterDOMLoaded, inlineScript, showPageOfTheDay } from "../dist/client.js"

class El {
  constructor(cls) {
    this.cls = cls
    this.attrs = {}
    this.dataset = {}
    this.textContent = ""
    this.children = []
  }
  querySelector(sel) {
    return this.children.find((c) => "." + c.cls === sel) ?? null
  }
  setAttribute(name, value) {
    this.attrs[name] = String(value)
  }
}

// The card as the component renders it, showing the build's pick.
const card = (schedule, root = "..") => {
  const box = new El("page-of-the-day")
  box.dataset.root = root
  if (schedule !== undefined) box.dataset.schedule = typeof schedule === "string" ? schedule : JSON.stringify(schedule)
  const link = new El("page-of-the-day-title")
  link.attrs.href = `${root}/built/pick`
  link.dataset.slug = "built/pick"
  link.textContent = "Built pick"
  const section = new El("page-of-the-day-section")
  section.textContent = "Built"
  const description = new El("page-of-the-day-description")
  description.textContent = "The page picked on the day of the build."
  box.children.push(link, section, description)
  return { box, link, section, description }
}

let box
let fetched
let jsonResponse
beforeEach(() => {
  box = null
  fetched = []
  jsonResponse = null
  globalThis.document = { querySelector: (sel) => (sel === ".page-of-the-day" ? box : null) }
  globalThis.window = globalThis
  delete globalThis.pageOfTheDayFull
  globalThis.fetch = async (url) => {
    fetched.push(url)
    if (jsonResponse === "fail") throw new Error("offline")
    return { ok: jsonResponse !== null, json: async () => jsonResponse }
  }
})

const near = {
  start: "2026-12-09",
  pages: [
    ["a/alpha", "Alpha", "Bestiary", "Alpha is a creature."],
    ["b/beta", "Beta", "", ""],
  ],
  picks: [0, 1, 0, 1],
}
const full = {
  start: "2026-12-09",
  pages: [["z/zeta", "Zeta", "Religions", "Zeta is a faith."]],
  picks: Array(120).fill(0),
}

// `new Date(y, m, d, ...)` is a local time, so these hold in every time zone.
test("fills the card with the reader's local day's page", () => {
  const c = card(near)
  box = c.box
  showPageOfTheDay(new Date(2026, 11, 9, 0, 5)) // first day, just after midnight
  assert.equal(c.link.attrs.href, "../a/alpha")
  assert.equal(c.link.dataset.slug, "a/alpha")
  assert.equal(c.link.textContent, "Alpha")
  assert.equal(c.section.textContent, "Bestiary")
  assert.equal(c.description.textContent, "Alpha is a creature.")
  showPageOfTheDay(new Date(2026, 11, 10, 23, 55)) // second day, just before midnight
  assert.equal(c.link.textContent, "Beta")
  assert.equal(c.section.textContent, "") // empty: hidden by the CSS
  assert.equal(c.description.textContent, "")
  showPageOfTheDay(new Date(2026, 11, 11, 0, 0))
  assert.equal(c.link.textContent, "Alpha")
  assert.deepEqual(fetched, [], "no fetch while the card's own picks cover today")
})

test("links from the page's own folder", () => {
  const c = card(near, ".")
  box = c.box
  showPageOfTheDay(new Date(2026, 11, 9, 12))
  assert.equal(c.link.attrs.href, "./a/alpha")
})

test("past the card's own picks, uses static/page-of-the-day.json, fetched once", async () => {
  const c = card(near, "../..")
  box = c.box
  jsonResponse = full
  await showPageOfTheDay(new Date(2026, 11, 20, 12))
  assert.equal(c.link.textContent, "Zeta")
  assert.equal(c.link.attrs.href, "../../z/zeta")
  assert.equal(c.section.textContent, "Religions")
  await showPageOfTheDay(new Date(2026, 11, 21, 12))
  assert.deepEqual(fetched, ["../../static/page-of-the-day.json"])
})

test("keeps the build's pick when nothing covers today", async () => {
  const untouched = (c) => {
    assert.equal(c.link.textContent, "Built pick")
    assert.equal(c.link.attrs.href, "../built/pick")
    assert.equal(c.section.textContent, "Built")
  }
  let c = card(near)
  box = c.box
  jsonResponse = full
  await showPageOfTheDay(new Date(2027, 6, 1)) // beyond the json too
  untouched(c)

  delete globalThis.pageOfTheDayFull
  c = card(near)
  box = c.box
  jsonResponse = null // 404
  await showPageOfTheDay(new Date(2027, 0, 1))
  untouched(c)

  delete globalThis.pageOfTheDayFull
  c = card("{not json")
  box = c.box
  jsonResponse = "fail" // offline
  await showPageOfTheDay(new Date(2026, 11, 10))
  untouched(c)

  delete globalThis.pageOfTheDayFull
  c = card(undefined)
  box = c.box
  jsonResponse = { start: "2026-12-09", pages: [], picks: [] }
  await showPageOfTheDay(new Date(2026, 11, 10))
  untouched(c)
})

test("does nothing on a page without the card", () => {
  box = null
  assert.equal(showPageOfTheDay(new Date(2026, 11, 10)), undefined)
  assert.deepEqual(fetched, [])
})

test("the shipped scripts run on their own", () => {
  // The inline script uses the real clock: give the card picks that cover today.
  const now = new Date()
  const start = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() - 1)).toISOString().slice(0, 10)
  const c = card({ ...near, start })
  box = c.box
  new Function(inlineScript)()
  assert.equal(c.link.textContent, "Beta")

  // afterDOMLoaded listens for Quartz's nav (and render) events.
  const listeners = {}
  document.addEventListener = (type, fn) => (listeners[type] = fn)
  new Function(afterDOMLoaded)()
  assert.deepEqual(Object.keys(listeners).sort(), ["nav", "render"])
  c.link.textContent = "reset"
  listeners.nav({ detail: { url: "/" } })
  assert.equal(c.link.textContent, "Beta")
})

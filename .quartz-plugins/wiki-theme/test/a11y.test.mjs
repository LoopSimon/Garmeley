// node --test test/   (from .quartz-plugins/wiki-theme; Node 22.18+ or 23.6+ loads the .ts source directly)
// Skip to content, the landmarks and the pressed toggles (src/a11y.ts) against a stand-in for Quartz's page.
import { test } from "node:test"
import assert from "node:assert/strict"
import { LABELS, MAIN_ID, SKIP_LINK_ID, applyA11y, installA11y } from "../src/a11y.ts"
import { event, quartzPage } from "./fake-dom.mjs"

/** The first element a Tab from the top of the page reaches: links with an href and buttons, in document order. */
const firstTabStop = (doc) =>
  doc.querySelectorAll("a, button").find((el) => el.localName === "button" || el.hasAttribute("href")) ?? null

/** What Quartz's SPA router does on a page change: "prenav", morph <body> (here: a fresh page), "nav". */
const spaNavigate = (doc) => {
  doc.dispatchEvent(event("prenav"))
  // micromorph patches <body> position by position; anything left in it that the new page lacks is dropped.
  const next = quartzPage()
  const [root] = next.body.children
  assert.equal(doc.body.childElementCount, 1, "only Quartz's own root may be in <body> when the router morphs it")
  doc.body.childNodes[0].remove()
  doc.body.appendChild(root)
  root.ownerDocument = doc
  for (const el of root.descendants()) el.ownerDocument = doc
  doc.dispatchEvent(event("nav"))
}

test("Skip to content is the first Tab stop and targets a focusable main", () => {
  const doc = quartzPage()
  installA11y(doc)
  doc.dispatchEvent(event("nav")) // Quartz fires it on the first load too
  const link = doc.body.firstChild
  assert.equal(link.getAttribute("id"), SKIP_LINK_ID)
  assert.equal(link.textContent, LABELS.skip)
  assert.equal(firstTabStop(doc), link)
  const main = doc.querySelector("main")
  assert.equal(main.getAttribute("id"), MAIN_ID)
  assert.equal(link.getAttribute("href"), `#${MAIN_ID}`)
  assert.equal(main.getAttribute("tabindex"), "-1", "focusable by script, not a Tab stop")
  assert.ok(link.hasAttribute("data-router-ignore"), "Quartz's router would scroll without moving the focus")
})

test("following Skip to content moves the focus to main", () => {
  const doc = quartzPage()
  applyA11y(doc)
  const ev = doc.getElementById(SKIP_LINK_ID).click()
  const main = doc.querySelector("main")
  assert.ok(ev.defaultPrevented, "no #fragment history entry")
  assert.equal(doc.activeElement, main)
  assert.equal(main.scrollCalls.length, 1)
})

test("an existing id on main is kept and used", () => {
  const doc = quartzPage()
  doc.querySelector("main").setAttribute("id", "content")
  applyA11y(doc)
  assert.equal(doc.getElementById(SKIP_LINK_ID).getAttribute("href"), "#content")
  doc.getElementById(SKIP_LINK_ID).click()
  assert.equal(doc.activeElement, doc.querySelector("main"))
})

test("the link is taken out before the router morphs <body> and put back after, once", () => {
  const doc = quartzPage()
  installA11y(doc)
  doc.dispatchEvent(event("nav"))
  spaNavigate(doc)
  spaNavigate(doc)
  assert.equal(doc.querySelectorAll(`a[id="${SKIP_LINK_ID}"]`).length, 1)
  assert.equal(firstTabStop(doc).getAttribute("id"), SKIP_LINK_ID)
  assert.equal(doc.querySelector("main").getAttribute("tabindex"), "-1")
})

test("landmarks are named: the drawer, the explorer, the breadcrumbs and the rail", () => {
  const doc = quartzPage()
  applyA11y(doc)
  assert.equal(doc.querySelector("aside.left").getAttribute("aria-label"), LABELS.left)
  assert.equal(doc.querySelector("aside.right").getAttribute("aria-label"), LABELS.right)
  const explorer = doc.querySelector("div.explorer")
  assert.equal(explorer.getAttribute("role"), "navigation")
  assert.equal(explorer.getAttribute("aria-label"), LABELS.explorer)
  assert.equal(doc.querySelector("nav.breadcrumb-container").getAttribute("aria-label"), LABELS.breadcrumbs)
  assert.equal(doc.querySelectorAll("main").length, 1)
  assert.equal(doc.querySelector("main").getAttribute("aria-label"), LABELS.main)
})

test("an empty rail (folder and tag pages) is not a landmark", () => {
  const doc = quartzPage({ rail: false })
  applyA11y(doc)
  const rail = doc.querySelector("aside.right")
  assert.equal(rail.getAttribute("role"), "none")
  assert.equal(rail.getAttribute("aria-label"), null)
})

test("Reader mode's aria-pressed follows the page: first load, every toggle, every page change", () => {
  const doc = quartzPage()
  installA11y(doc)
  const pressed = () => doc.querySelector("button.readermode").getAttribute("aria-pressed")
  const toggle = (mode) => {
    // Quartz's reader-mode script: set the attribute, then announce it.
    doc.documentElement.setAttribute("reader-mode", mode)
    doc.dispatchEvent(event("readermodechange", { detail: { mode } }))
  }

  doc.documentElement.setAttribute("reader-mode", "off")
  doc.dispatchEvent(event("nav"))
  assert.equal(pressed(), "false", "initial load")

  toggle("on")
  assert.equal(pressed(), "true")
  spaNavigate(doc) // the new page's button comes without aria-pressed; reader mode stays on
  assert.equal(pressed(), "true", "after SPA navigation")
  toggle("off")
  assert.equal(pressed(), "false")
})

test("sun/moon is pressed while the dark theme shows", () => {
  const doc = quartzPage()
  installA11y(doc)
  doc.documentElement.setAttribute("saved-theme", "light")
  doc.dispatchEvent(event("nav"))
  const pressed = () => doc.querySelector("button.darkmode").getAttribute("aria-pressed")
  assert.equal(pressed(), "false")
  doc.documentElement.setAttribute("saved-theme", "dark")
  doc.dispatchEvent(event("themechange", { detail: { theme: "dark" } }))
  assert.equal(pressed(), "true")
})

test("icon buttons get their label as a title; an existing title is kept", () => {
  const doc = quartzPage()
  applyA11y(doc)
  for (const sel of ["button.darkmode", "button.readermode", "button.mobile-explorer", "button.global-graph-icon"]) {
    const b = doc.querySelector(sel)
    assert.equal(b.getAttribute("title"), b.getAttribute("aria-label"), sel)
  }
  assert.equal(doc.querySelector("button.wiki-theme-swatch").getAttribute("title"), "Colour theme")
})

test("applying twice changes nothing", () => {
  const doc = quartzPage()
  applyA11y(doc)
  const before = doc.body.childElementCount
  applyA11y(doc)
  assert.equal(doc.body.childElementCount, before)
  assert.equal(doc.body.firstChild.getAttribute("id"), SKIP_LINK_ID)
})

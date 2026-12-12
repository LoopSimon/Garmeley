// node --test test/   (from .quartz-plugins/wiki-theme)
// Find on this page's keys (src/find-keys.ts): the browser's own find must stay reachable.
import { test } from "node:test"
import assert from "node:assert/strict"
import { findKeyAction } from "../src/find-keys.ts"

const key = (k, mods = {}) => ({ key: k, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...mods })
const ctrlF = key("f", { ctrlKey: true })
const cmdF = key("f", { metaKey: true })

test("Ctrl+F and Cmd+F open Find when it is closed, wherever the focus is", () => {
  assert.equal(findKeyAction(ctrlF, false, false), "open")
  assert.equal(findKeyAction(cmdF, false, false), "open")
  assert.equal(findKeyAction(key("F", { ctrlKey: true }), false, false), "open", "Caps Lock")
})

test("with Find open, Ctrl+F goes back to its field from elsewhere on the page", () => {
  assert.equal(findKeyAction(ctrlF, true, false), "focus")
  assert.equal(findKeyAction(cmdF, true, false), "focus")
})

test("pressed again in Find's field, Ctrl+F / Cmd+F is left to the browser's own find", () => {
  assert.equal(findKeyAction(ctrlF, true, true), "native")
  assert.equal(findKeyAction(cmdF, true, true), "native")
})

test("from a closed bar, the browser's own find is two presses away", () => {
  let open = false
  let inField = false
  const presses = []
  for (let i = 0; i < 3; i++) {
    const a = findKeyAction(ctrlF, open, inField)
    presses.push(a)
    if (a === "native") break
    open = true // openFind() shows the bar and focuses its field
    inField = true
  }
  assert.deepEqual(presses, ["open", "native"])
})

test("F3 and Ctrl+G / Cmd+G step, Shift for back, and open Find when closed", () => {
  assert.equal(findKeyAction(key("F3"), false, false), "open")
  assert.equal(findKeyAction(key("F3"), true, false), "next")
  assert.equal(findKeyAction(key("F3", { shiftKey: true }), true, true), "previous")
  assert.equal(findKeyAction(key("g", { ctrlKey: true }), true, true), "next")
  assert.equal(findKeyAction(key("G", { metaKey: true, shiftKey: true }), true, false), "previous")
})

test("keys Find doesn't own are left alone", () => {
  assert.equal(findKeyAction(key("f"), true, true), null, "typing f")
  assert.equal(findKeyAction(key("f", { ctrlKey: true, shiftKey: true }), false, false), null, "Ctrl+Shift+F")
  assert.equal(findKeyAction(key("f", { ctrlKey: true, altKey: true }), false, false), null, "Alt held")
  assert.equal(findKeyAction(key("k", { ctrlKey: true }), false, false), null, "Ctrl+K is Search's")
  assert.equal(findKeyAction(key("g"), true, true), null, "typing g")
})

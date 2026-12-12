import { strict as assert } from "node:assert"
import { readFileSync } from "node:fs"
import { test } from "node:test"

const read = (path) => readFileSync(new URL("../../../" + path, import.meta.url), "utf8").replaceAll("\r\n", "\n")

// Only the custom blocks are shared. The theme before them belongs to Minimal.
function blocks(path) {
  const css = read(path)
  const start = css.indexOf("0. LAYOUT TOKENS")
  assert.notEqual(start, -1, path)
  return css.slice(start)
}

test("the desktop and Publish styles include the same wiki layout blocks", () => {
  const desktop = blocks(".obsidian/snippets/grid.css")
  assert.equal(desktop, blocks("publish.css"))
  const wiki = read("quartz/styles/custom.scss")
  for (const name of ["grid-2x2", "grid-2x4", "dual-column-grid", "wiki-infobox", "timeline-list", "battle-grid"]) {
    assert.ok(desktop.includes("." + name), "Desktop and Publish need ." + name)
    assert.ok(wiki.includes("." + name), "Quartz needs ." + name)
  }
})

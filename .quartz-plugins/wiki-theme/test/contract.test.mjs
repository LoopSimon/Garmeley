// node --test test/   (from .quartz-plugins/wiki-theme)
// What the rest of the repository relies on: dist/ built from the current src/, the styles that go with a11y.ts, and
// the embed message contract named correctly. The checks on files outside this plugin skip when it is used elsewhere.
import { test } from "node:test"
import assert from "node:assert/strict"
import { existsSync, readFileSync, readdirSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const plugin = join(dirname(fileURLToPath(import.meta.url)), "..")
const repo = join(plugin, "..", "..")
const read = (p) => readFileSync(p, "utf8")
const scss = join(repo, "quartz", "styles", "custom.scss")
const guide = join(repo, ".docs", "design-guide.md")

test("dist/ was built from the current src/ (run `node build.mjs`)", () => {
  const dist = read(join(plugin, "dist", "components", "index.js"))
  assert.ok(dist.includes("wiki-skip-link"), "a11y.ts is missing from the bundled client script")
  assert.ok(dist.includes("readermodechange"), "Reader mode's pressed state is missing from the bundled client script")
  assert.ok(dist.includes("browser's own find"), "the Find field's title is missing from the component")
})

test("the embed message contract is the editor's docs/wiki-theme.md, not the old obsidian-theme.md", () => {
  for (const f of readdirSync(join(plugin, "src"))) {
    assert.ok(!read(join(plugin, "src", f)).includes("obsidian-theme.md"), `src/${f}`)
  }
  assert.match(read(join(plugin, "src", "client.ts")), /docs\/wiki-theme\.md/)
})

test("the design guide names the current contract and the paired core guide", { skip: !existsSync(guide) }, () => {
  const text = read(guide)
  assert.ok(!text.includes("obsidian-theme.md"))
  assert.match(text, /docs\/wiki-theme\.md/)
  assert.match(text, /world-globe-embed\/blob\/main\/docs\/design-core\.md/)
})

test("custom.scss styles what a11y.ts adds", { skip: !existsSync(scss) }, () => {
  const text = read(scss)
  assert.match(text, /\.wiki-skip-link\s*\{/, "Skip to content is styled (off screen until focused)")
  assert.match(text, /button\.readermode\[aria-pressed="true"\]/, "Reader mode's pressed look follows aria-pressed")
  assert.match(text, /content:\s*"✓"/, "and shows a tick, not colour alone")
  assert.match(text, /:root\[reader-mode="on"\] \.sidebar:focus-within/, "a focused control in reader mode shows")
})

test("toolbar buttons have a 44 px hit area on touch", { skip: !existsSync(scss) }, () => {
  const text = read(scss)
  const coarse = [...text.matchAll(/@media \(pointer: coarse\) \{([\s\S]*?)\n\}/g)].map((m) => m[1]).join("\n")
  for (const sel of ["button.darkmode", "button.readermode", ".search > .search-button", "button.mobile-explorer"]) {
    assert.ok(coarse.includes(sel), `${sel} in a (pointer: coarse) block`)
  }
  assert.match(coarse, /44px/)
  const css = read(join(plugin, "src", "style.css"))
  assert.match(css, /@media \(pointer: coarse\)[\s\S]*\.wiki-theme-swatch[\s\S]*44px/, "the colour theme swatch")
})

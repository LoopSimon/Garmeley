// Builds dist/ from src/: the two browser scripts are bundled (esbuild) into strings on the component, the way
// Quartz's own components carry theirs. Run with `node build.mjs` from a folder where esbuild resolves, then
// `node --test test/` (the tests check that dist/ was built from the current src/ too).
import { build } from "esbuild"
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const here = dirname(fileURLToPath(import.meta.url))
const bundle = async (entry) =>
  (
    await build({
      entryPoints: [join(here, "src", entry)],
      bundle: true,
      minify: true,
      format: "iife",
      target: "es2020",
      write: false,
    })
  ).outputFiles[0].text

const prescript = await bundle("prescript.ts")
const client = await bundle("client.ts")
const css = readFileSync(join(here, "src", "style.css"), "utf8")

const component = `// Built by build.mjs from src/. Don't edit: change src/ and build again.
import { jsx } from "preact/jsx-runtime"

// A 24 px stroke icon, drawn like Quartz's own search icon.
const icon = (...d) =>
  jsx("svg", {
    viewBox: "0 0 24 24",
    width: 20,
    height: 20,
    fill: "none",
    stroke: "currentColor",
    "stroke-width": 2,
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "aria-hidden": "true",
    focusable: "false",
    children: d.map((p) => jsx("path", { d: p })),
  })
const iconButton = (cls, label, paths) =>
  jsx("button", { type: "button", class: "wiki-find-btn " + cls, "aria-label": label, title: label, children: icon(...paths) })

// Find on this page: the button (phones only; Ctrl+F everywhere) and the floating bar it opens.
const findParts = [
  jsx("button", {
    type: "button",
    class: "wiki-find-toggle",
    "aria-label": "Find on this page",
    title: "Find on this page (Ctrl+F)",
    "aria-controls": "wiki-find",
    "aria-expanded": "false",
    children: icon("M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z", "M14 3v6h6", "M11 11a3 3 0 1 0 0 6 3 3 0 0 0 0-6z", "m13.2 16.2 2.3 2.3"),
  }),
  jsx("div", {
    id: "wiki-find",
    class: "wiki-find",
    role: "search",
    "aria-label": "Find on this page",
    popover: "manual",
    children: [
      jsx("span", { class: "wiki-find-lead", children: icon("M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z", "m20 20-3.5-3.5") }),
      jsx("input", {
        type: "search",
        class: "wiki-find-input",
        placeholder: "Find on this page",
        "aria-label": "Find on this page",
        // Also its accessible description: how to reach the browser's own find (src/find-keys.ts).
        title: "Press Ctrl+F (⌘F) again for your browser's own find",
        autocomplete: "off",
        autocapitalize: "off",
        spellcheck: false,
        enterkeyhint: "search",
      }),
      jsx("span", { class: "wiki-find-count", role: "status", "aria-live": "polite" }),
      iconButton("wiki-find-step wiki-find-prev", "Previous match", ["m6 15 6-6 6 6"]),
      iconButton("wiki-find-step wiki-find-next", "Next match", ["m6 9 6 6 6-6"]),
      iconButton("wiki-find-close", "Close", ["M18 6 6 18", "M6 6l12 12"]),
    ],
  }),
]

const WikiTheme = ({ displayClass }) =>
  jsx("div", {
    class: ["wiki-theme", displayClass].filter(Boolean).join(" "),
    children: [
      ...findParts,
      jsx("button", {
        type: "button",
        class: "wiki-theme-swatch",
        "aria-label": "Colour theme",
        title: "Colour theme",
        "aria-haspopup": "menu",
        "aria-expanded": "false",
        "aria-controls": "wiki-theme-menu",
        children: jsx("span", { class: "dot", "aria-hidden": "true" }),
      }),
      jsx("div", {
        id: "wiki-theme-menu",
        class: "wiki-theme-menu",
        role: "menu",
        "aria-label": "Colour theme",
        popover: "auto",
      }),
    ],
  })

WikiTheme.beforeDOMLoaded = ${JSON.stringify(prescript)}
WikiTheme.afterDOMLoaded = ${JSON.stringify(client)}
WikiTheme.css = ${JSON.stringify(css)}

const WikiTheme_default = () => WikiTheme
export { WikiTheme_default as WikiTheme }
`

mkdirSync(join(here, "dist", "components"), { recursive: true })
writeFileSync(join(here, "dist", "components", "index.js"), component)
writeFileSync(
  join(here, "dist", "index.js"),
  `// Built by build.mjs. The plugin is its one component.\nexport { WikiTheme } from "./components/index.js"\n`,
)
console.log(`dist written: prescript ${prescript.length} B, client ${client.length} B, css ${css.length} B`)

// Page of the day. A note marks where it goes with the class `page-of-the-day`, on a link or on
// the element around it, and writes a link as usual (Obsidian, and readers without JavaScript,
// see that one):
//
//   <p class="page-of-the-day">Page of the day: <a href="History of Astronomy" class="internal-link">The History of Astronomy</a></p>
//
// On such a page this component writes the picks for the next `days` days into a hidden element,
// and a script puts today's page into the link (title, href and data-slug, so link previews and
// SPA navigation follow it). On every other page it renders nothing.
//
// Plain JavaScript (Quartz links preact into local plugins), so Quartz can load it without
// building it.

import { jsx, Fragment } from "preact/jsx-runtime"
import { defaults, eligiblePages, schedule, dateKey, addDays, resolveRelative } from "../pick.js"
import { inlineScript, afterDOMLoaded } from "../client.js"

const MARKER = "page-of-the-day"

function hasMarker(node) {
  if (!node || typeof node !== "object") return false
  if (node.type === "element") {
    const cls = node.properties?.className
    const list = Array.isArray(cls) ? cls : typeof cls === "string" ? cls.split(/\s+/) : []
    if (list.includes(MARKER)) return true
  }
  return Array.isArray(node.children) && node.children.some(hasMarker)
}

const PageOfTheDay = (userOpts) => {
  const opts = { ...defaults, ...userOpts }
  // The eligible pages, worked out once per build (allFiles is the same array for every page).
  const pagesFor = new WeakMap()

  const Component = ({ fileData, allFiles, tree }) => {
    if (!hasMarker(tree) || !Array.isArray(allFiles)) return null
    let pages = pagesFor.get(allFiles)
    if (!pages) {
      pages = eligiblePages(allFiles, opts)
      pagesFor.set(allFiles, pages)
      console.log(`Page of the day: ${pages.length} of ${allFiles.length} pages can be picked`)
    }
    // From yesterday (UTC): a reader west of UTC can still be on the day before.
    const start = addDays(dateKey(new Date()), -1)
    const picks = schedule(pages, start, opts.days, (slug) => resolveRelative(fileData.slug, slug))
    return jsx(Fragment, {
      children: [
        jsx("div", { id: "page-of-the-day-data", hidden: true, "data-schedule": JSON.stringify(picks) }),
        jsx("script", { dangerouslySetInnerHTML: { __html: inlineScript } }),
      ],
    })
  }
  Component.displayName = "PageOfTheDay"
  Component.afterDOMLoaded = afterDOMLoaded
  return Component
}

export { PageOfTheDay }

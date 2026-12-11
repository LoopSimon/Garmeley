// Page of the day: a card in the right rail (under Graph view, above Backlinks) with a different
// page every day: its title (a link, with a link preview), its section and its first sentences.
//
// The card is built with the page picked for the day of the build, so it is never empty and
// works without JavaScript. It also carries the picks for the days just before and after (a few
// hundred bytes); a script inside it puts the reader's own day's page in before the first paint,
// and again after every SPA navigation (see ../client.js).
//
// Plain JavaScript (Quartz links preact into local plugins), so Quartz can load it without
// building it.

import { jsx } from "preact/jsx-runtime"
import { defaults, eligiblePages, pinnedPages, schedule, dateKey, addDays, pathToRoot } from "../pick.js"
import { inlineScript, afterDOMLoaded } from "../client.js"

// The picks every page carries: from yesterday to the day after tomorrow (UTC), which covers
// every time zone on the day of the build and the day after.
const NEAR_DAYS = 4

const PageOfTheDay = (userOpts) => {
  const opts = { ...defaults, ...userOpts }
  // Worked out once per build (allFiles is the same array for every page).
  const nearFor = new WeakMap()

  const Component = ({ fileData, allFiles, displayClass }) => {
    if (!Array.isArray(allFiles)) return null
    let near = nearFor.get(allFiles)
    if (!near) {
      const pages = eligiblePages(allFiles, opts)
      near = schedule(pages, addDays(dateKey(new Date()), -1), NEAR_DAYS, pinnedPages(allFiles).byDate)
      nearFor.set(allFiles, near)
    }
    // The day of the build (UTC) is the second day of `near`.
    const page = near.pages[near.picks[1]]
    if (!page) return null
    const [slug, title, section, description] = page
    const root = pathToRoot(fileData.slug ?? "")
    return jsx("div", {
      class: ["page-of-the-day", displayClass].filter(Boolean).join(" "),
      "data-root": root,
      "data-schedule": JSON.stringify(near),
      children: [
        jsx("h3", { children: "Page of the day" }),
        jsx("a", {
          class: "page-of-the-day-title internal",
          href: `${root}/${slug}`,
          "data-slug": slug,
          children: title,
        }),
        jsx("p", { class: "page-of-the-day-section", children: section }),
        jsx("p", { class: "page-of-the-day-description", children: description }),
        jsx("script", { dangerouslySetInnerHTML: { __html: inlineScript } }),
      ],
    })
  }
  Component.displayName = "PageOfTheDay"
  Component.afterDOMLoaded = afterDOMLoaded
  return Component
}

export { PageOfTheDay }

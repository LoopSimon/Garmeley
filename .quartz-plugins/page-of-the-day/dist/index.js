// Page of the day. Three parts:
// - as a transformer (this module's default export, html stage), it stores each page's first
//   paragraph of prose as `pageOfTheDayExcerpt`, the text the card shows under the title;
// - as an emitter (the same export), it writes static/page-of-the-day.json, the picks for the next
//   `days` days, which the card falls back on when the site hasn't been built for a while;
// - the component (./components/index.js) is the card in the right rail.
// All get the same options (minWords, exclude, days) from the plugin's entry in the config, and
// all follow the pages pinned to dates with the property `featured-on` (see ./pick.js).

import { mkdir, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import {
  defaults,
  eligiblePages,
  excerptFromTree,
  pickFor,
  pinnedPages,
  schedule,
  dateKey,
  addDays,
} from "./pick.js"

export const OUTPUT = "static/page-of-the-day.json"

export default function PageOfTheDayPlugin(userOpts) {
  const opts = { ...defaults, ...userOpts }
  return {
    name: "PageOfTheDay",
    htmlPlugins() {
      return [
        () => (tree, file) => {
          file.data.pageOfTheDayExcerpt = excerptFromTree(tree)
        },
      ]
    },
    async emit(ctx, content) {
      const files = content.map(([, file]) => file.data)
      const pages = eligiblePages(files, opts)
      const pinned = pinnedPages(files)
      const start = addDays(dateKey(new Date()), -1)
      const picks = schedule(pages, start, opts.days, pinned.byDate)
      const out = join(ctx.argv.output, OUTPUT)
      await mkdir(dirname(out), { recursive: true })
      await writeFile(out, JSON.stringify(picks))
      console.log(`Page of the day: ${pages.length} of ${content.length} pages can be picked`)
      // Pins from today (UTC, less a day for readers west of it) on, for the build log.
      const upcoming = [...pinned.byDate.keys()].filter((d) => d >= start).sort()
      for (const d of upcoming) console.log(`Page of the day: ${d} is pinned to ${pickFor(d, pages, pinned.byDate).title}`)
      for (const problem of pinned.problems) console.warn(`Page of the day: ${problem}`)
      return [out]
    },
  }
}

export { PageOfTheDay } from "./components/index.js"

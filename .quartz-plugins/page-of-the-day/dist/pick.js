// Which pages can be the page of the day, and which one each day gets. Runs at build time (Node).
//
// Each day's page is the eligible page with the highest score for that date, where the score is a
// hash of the date and the page's slug ("rendezvous hashing"). Every reader gets the same page on
// the same date, and the choice stays put when the wiki changes: a new page takes over a day only
// if it scores highest on it, and removing a page only moves the days it had. So a deploy in the
// middle of the day (the vault backs up every few minutes) almost never changes today's page.
// Pages can come back: with ~820 eligible pages, about 1 day in 28 shows a page that was also
// shown in the month before.
//
// A page can also be pinned to dates with the property `featured-on` (a date, or a list of them):
// on those dates it is the page of the day, whatever the hashes say.
//
// Plain JavaScript without dependencies, so Quartz can load it without building it.

import { createHash } from "node:crypto"

export const defaults = {
  // Pages with fewer words than this (infobox included) are stubs and are left out.
  minWords: 200,
  // Paths in the vault, as Obsidian shows them, that are never picked: a file ("Changelog.md") or
  // a folder and everything in it ("Statblocks for Pathfinder/"). Not case-sensitive.
  exclude: [],
  // How many days of picks, from the day before the build, go into static/page-of-the-day.json.
  // After that the box keeps the page picked for the day of the build, until the next build.
  days: 120,
}

// The frontmatter key a page can set to opt out (false) or in, whatever its length (true).
export const FRONTMATTER_KEY = "page-of-the-day"
// The frontmatter key that pins a page to dates: "2026-12-12", or a list of such dates.
export const PIN_KEY = "featured-on"

const WORD = /[\p{L}\p{N}]+/gu

export function countWords(text) {
  if (typeof text !== "string") return 0
  return text.match(WORD)?.length ?? 0
}

function normalizePath(p) {
  return String(p).replaceAll("\\", "/").replace(/^\.?\//, "").toLowerCase()
}

export function isExcluded(relativePath, exclude) {
  if (!relativePath || !Array.isArray(exclude)) return false
  const path = normalizePath(relativePath)
  return exclude.some((entry) => {
    const e = normalizePath(entry)
    if (e === "") return false
    return e.endsWith("/") ? path.startsWith(e) : path === e
  })
}

// Why a page can't be the page of the day, or null if it can. `file` is Quartz's page data
// (`allFiles` entries): slug, relativePath, frontmatter, text, unlisted, encrypted.
export function ineligibleReason(file, opts = defaults) {
  const { minWords = defaults.minWords, exclude = defaults.exclude } = opts
  const slug = file?.slug
  if (typeof slug !== "string" || slug === "") return "no slug"
  // Only notes: not folder pages, tag pages, canvases, bases or the 404.
  if (typeof file.relativePath !== "string" || !file.relativePath.toLowerCase().endsWith(".md"))
    return "not a note"
  if (slug === "index" || slug.endsWith("/index")) return "folder or home page"
  if (slug === "404" || slug.startsWith("tags/")) return "not a note"
  const fm = file.frontmatter ?? {}
  // A protected page has no text to show, and readers without the password can't open it.
  if (file.encrypted === true || fm.password !== undefined) return "protected"
  if (file.unlisted === true || fm.unlisted === true) return "unlisted"
  if (fm[FRONTMATTER_KEY] === false) return "opted out"
  if (isExcluded(file.relativePath, exclude)) return "excluded"
  if (fm[FRONTMATTER_KEY] === true) return null
  if (countWords(file.text) < minWords) return "too short"
  return null
}

// Why a page can't be pinned with `featured-on`, or null if it can. A pin is a deliberate choice,
// so it overrides the word count, the exclude list and `page-of-the-day: false`; but the page
// must still be a note readers can open.
export function unpinnableReason(file) {
  const slug = file?.slug
  if (typeof slug !== "string" || slug === "") return "no slug"
  if (typeof file.relativePath !== "string" || !file.relativePath.toLowerCase().endsWith(".md"))
    return "not a note"
  if (slug === "index" || slug.endsWith("/index")) return "folder or home page"
  const fm = file.frontmatter ?? {}
  if (file.encrypted === true || fm.password !== undefined) return "protected"
  if (file.unlisted === true || fm.unlisted === true) return "unlisted"
  return null
}

// The dates in a `featured-on` value, as "YYYY-MM-DD", and the values that aren't dates. Takes
// a date ("2026-12-12", or a date and time, which counts as its date), a list of them, or a Date.
export function parsePinDates(value) {
  const dates = []
  const invalid = []
  const list = value === undefined || value === null || value === "" ? [] : Array.isArray(value) ? value : [value]
  for (const v of list) {
    let key
    if (v instanceof Date && !Number.isNaN(v.getTime())) key = dateKey(v)
    else if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}(?:$|[T ])/.test(v.trim())) key = v.trim().slice(0, 10)
    // 2026-02-30 is not a date: it must survive a round trip.
    if (key && !Number.isNaN(Date.parse(key + "T00:00:00Z")) && addDays(key, 0) === key) {
      if (!dates.includes(key)) dates.push(key)
    } else if (v !== null && v !== "") invalid.push(String(v))
  }
  return { dates, invalid }
}

// The pinned pages by date (Map "YYYY-MM-DD" -> pages), and what was wrong with any pins, for the
// build log: values that aren't dates, pins on pages readers can't open, and dates with more than
// one page (the page with the highest score wins, as on any other day).
export function pinnedPages(allFiles) {
  const byDate = new Map()
  const problems = []
  const seen = new Set()
  for (const file of allFiles ?? []) {
    const value = file?.frontmatter?.[PIN_KEY]
    if (value === undefined || value === null || seen.has(file.slug)) continue
    seen.add(file.slug)
    const where = file.relativePath ?? file.slug
    const { dates, invalid } = parsePinDates(value)
    for (const v of invalid) problems.push(`${where}: ${PIN_KEY} "${v}" is not a date (use YYYY-MM-DD)`)
    if (dates.length === 0) continue
    const reason = unpinnableReason(file)
    if (reason) {
      problems.push(`${where}: ${PIN_KEY} ignored, the page is ${reason}`)
      continue
    }
    const page = { slug: file.slug, title: pageTitle(file), section: pageSection(file), description: pageDescription(file) }
    for (const d of dates) {
      if (!byDate.has(d)) byDate.set(d, [])
      byDate.get(d).push(page)
    }
  }
  for (const [d, pages] of byDate) {
    pages.sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0))
    if (pages.length > 1)
      problems.push(`${d}: ${pages.length} pages are pinned (${pages.map((p) => p.title).join(", ")}); ${pickFor(d, pages).title} wins`)
  }
  return { byDate, problems }
}

export function pageTitle(file) {
  const t = file.frontmatter?.title
  if (typeof t === "string" && t.trim() !== "") return t.trim()
  const last = file.slug.split("/").pop()
  return last.replaceAll("-", " ")
}

// The top folder the page is in ("Nation Entries"), or "" for a page at the top.
export function pageSection(file) {
  const parts = String(file.relativePath ?? "").replaceAll("\\", "/").split("/")
  return parts.length > 1 ? parts[0] : ""
}

// Where a page's prose starts is not in an infobox, a card grid's dated list, a table, a battle
// box or a hidden block (the wikilinks ignore-html-links copies out of %% comments).
const SKIP_CLASSES = ["wiki-infobox", "timeline-list", "battle-grid"]
const SKIP_TAGS = new Set(["table", "figure", "blockquote", "nav", "aside", "script", "style", "h1", "h2", "h3", "h4", "h5", "h6"])
// A paragraph shorter than this is a caption or a label ("The Rasi of Vihr and Wermia").
const MIN_EXCERPT_WORDS = 12

function classesOf(node) {
  const cls = node.properties?.className
  return Array.isArray(cls) ? cls : typeof cls === "string" ? cls.split(/\s+/) : []
}

function textOf(node) {
  if (node.type === "text") return node.value
  if (node.type === "element" && node.tagName === "br") return " "
  return Array.isArray(node.children) ? node.children.map(textOf).join("") : ""
}

// The page's first paragraph of prose, as plain text, from its HTML tree (hast), or "".
export function excerptFromTree(tree) {
  let found = ""
  const walk = (node) => {
    if (found || !node || typeof node !== "object") return
    if (node.type === "element") {
      const props = node.properties ?? {}
      if (SKIP_TAGS.has(node.tagName) || props.hidden || props.dataCommentLinks !== undefined) return
      if (classesOf(node).some((c) => SKIP_CLASSES.includes(c))) return
      if (node.tagName === "p") {
        const text = textOf(node).replace(/\s+/g, " ").trim()
        if (countWords(text) >= MIN_EXCERPT_WORDS) found = text
        return
      }
    }
    if (Array.isArray(node.children)) node.children.forEach(walk)
  }
  walk(tree)
  return found
}

// The text under the page's title in the card: the frontmatter's description if it has one, else
// its first paragraph of prose (set by the transformer as `pageOfTheDayExcerpt`), cut to about
// `max` characters at a word. Quartz's own description isn't used: on a page with an infobox it
// starts with the infobox's rows.
export function pageDescription(file, max = 220) {
  const fm = file.frontmatter?.description
  const raw = typeof fm === "string" && fm.trim() !== "" ? fm : file.pageOfTheDayExcerpt
  const text = (typeof raw === "string" ? raw : "").replace(/\s+/g, " ").trim()
  if (text.length <= max) return text
  const cut = text.slice(0, max)
  const space = cut.lastIndexOf(" ")
  return cut.slice(0, space > max * 0.6 ? space : max).replace(/[\s,;:.]+$/, "") + "…"
}

// The pages that can be picked, sorted by slug (so the result doesn't depend on file order).
export function eligiblePages(allFiles, opts = defaults) {
  const seen = new Set()
  const pages = []
  for (const file of allFiles ?? []) {
    if (ineligibleReason(file, opts) !== null || seen.has(file.slug)) continue
    seen.add(file.slug)
    pages.push({
      slug: file.slug,
      title: pageTitle(file),
      section: pageSection(file),
      description: pageDescription(file),
    })
  }
  return pages.sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0))
}

// "YYYY-MM-DD" for the calendar date of `date` in UTC.
export function dateKey(date) {
  return date.toISOString().slice(0, 10)
}

export function addDays(key, n) {
  const d = new Date(key + "T00:00:00Z")
  d.setUTCDate(d.getUTCDate() + n)
  return dateKey(d)
}

export function score(key, slug) {
  return createHash("sha256").update(`page-of-the-day\n${key}\n${slug}`).digest("hex")
}

// The page of the day for the date `key` ("YYYY-MM-DD"), or undefined if there are no pages: a
// page pinned to that date if there is one (`pinned`, from pinnedPages), else the best scoring.
export function pickFor(key, pages, pinned) {
  const candidates = pinned?.get(key)
  if (candidates?.length) pages = candidates
  let best
  let bestScore = ""
  for (const page of pages) {
    const s = score(key, page.slug)
    if (s > bestScore) {
      best = page
      bestScore = s
    }
  }
  return best
}

// The picks for `days` days from `start` ("YYYY-MM-DD"): the pages picked at least once, as
// [slug, title, section, description], and for each day the index of its page in that list
// (null on a day without one, which only happens when no page can be picked at all).
export function schedule(pages, start, days, pinned) {
  const used = []
  const index = new Map()
  const picks = []
  if (pages.length === 0 && !pinned?.size) return { start, pages: used, picks }
  for (let i = 0; i < days; i++) {
    const page = pickFor(addDays(start, i), pages, pinned)
    if (!page) {
      picks.push(null)
      continue
    }
    if (!index.has(page.slug)) {
      index.set(page.slug, used.length)
      used.push([page.slug, page.title, page.section ?? "", page.description ?? ""])
    }
    picks.push(index.get(page.slug))
  }
  return { start, pages: used, picks }
}

// Quartz's pathToRoot (@quartz-community/utils): the relative path from page `slug` to the site's
// root, "." for a page at the top and "../.." two folders down.
export function pathToRoot(slug) {
  const up = String(slug)
    .split("/")
    .filter((x) => x !== "")
    .slice(0, -1)
    .map(() => "..")
    .join("/")
  return up || "."
}

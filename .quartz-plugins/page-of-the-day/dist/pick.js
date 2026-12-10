// Which pages can be the page of the day, and which one each day gets. Runs at build time (Node).
//
// Each day's page is the eligible page with the highest score for that date, where the score is a
// hash of the date and the page's slug ("rendezvous hashing"). Every reader gets the same page on
// the same date, and the choice stays put when the wiki changes: a new page takes over a day only
// if it scores highest on it, and removing a page only moves the days it had. So a deploy in the
// middle of the day (the vault backs up every few minutes) almost never changes today's page.
// Pages can come back: with ~650 eligible pages, about 1 day in 20 shows a page that was also
// shown in the month before.
//
// Plain JavaScript without dependencies, so Quartz can load it without building it.

import { createHash } from "node:crypto"

export const defaults = {
  // Pages with fewer words than this (infobox included) are stubs and are left out.
  minWords: 200,
  // Paths in the vault, as Obsidian shows them, that are never picked: a file ("Changelog.md") or
  // a folder and everything in it ("Statblocks for Pathfinder/"). Not case-sensitive.
  exclude: [],
  // How many days, from the day before the build, the page carries a pick for. After that the
  // link written in the note shows, until the next build.
  days: 120,
}

// The frontmatter key a page can set to opt out (false) or in, whatever its length (true).
export const FRONTMATTER_KEY = "page-of-the-day"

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

export function pageTitle(file) {
  const t = file.frontmatter?.title
  if (typeof t === "string" && t.trim() !== "") return t.trim()
  const last = file.slug.split("/").pop()
  return last.replaceAll("-", " ")
}

// The pages that can be picked, sorted by slug (so the result doesn't depend on file order).
export function eligiblePages(allFiles, opts = defaults) {
  const seen = new Set()
  const pages = []
  for (const file of allFiles ?? []) {
    if (ineligibleReason(file, opts) !== null || seen.has(file.slug)) continue
    seen.add(file.slug)
    pages.push({ slug: file.slug, title: pageTitle(file) })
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

// The page of the day for the date `key` ("YYYY-MM-DD"), or undefined if there are no pages.
export function pickFor(key, pages) {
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

// The picks for `days` days from `start` ("YYYY-MM-DD"): the pages picked at least once, and for
// each day the index of its page in that list. `href(slug)` makes the link for a page.
export function schedule(pages, start, days, href = (slug) => slug) {
  const used = []
  const index = new Map()
  const picks = []
  if (pages.length === 0) return { start, pages: used, picks }
  for (let i = 0; i < days; i++) {
    const page = pickFor(addDays(start, i), pages)
    if (!index.has(page.slug)) {
      index.set(page.slug, used.length)
      used.push([href(page.slug), page.slug, page.title])
    }
    picks.push(index.get(page.slug))
  }
  return { start, pages: used, picks }
}

// Quartz's resolveRelative (@quartz-community/utils) for a note's slug: the link from page
// `current` to note `target`, e.g. "./cosmology/history-of-astronomy" from the home page.
export function resolveRelative(current, target) {
  const up = current
    .split("/")
    .filter((x) => x !== "")
    .slice(0, -1)
    .map(() => "..")
    .join("/")
  return `${up || "."}/${target.replace(/^\/+/, "")}`
}

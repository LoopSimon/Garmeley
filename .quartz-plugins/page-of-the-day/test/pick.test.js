// node --test test/   (from .quartz-plugins/page-of-the-day)
import { test } from "node:test"
import assert from "node:assert/strict"
import {
  addDays,
  countWords,
  dateKey,
  eligiblePages,
  ineligibleReason,
  isExcluded,
  pickFor,
  resolveRelative,
  schedule,
} from "../dist/pick.js"

const words = (n) => Array.from({ length: n }, (_, i) => `word${i}`).join(" ")
const note = (slug, extra = {}) => ({
  slug,
  relativePath: slug + ".md",
  frontmatter: { title: slug.split("/").pop() },
  text: words(300),
  ...extra,
})
const opts = { minWords: 200, exclude: ["Changelog.md", "Statblocks for Pathfinder/"] }

test("countWords counts letters and numbers in any script", () => {
  assert.equal(countWords("Ardol III, called the Ogre Hammer, died in 378PA."), 9)
  assert.equal(countWords("Ruginë Cường Đức Lý — Jinùk"), 5)
  assert.equal(countWords(""), 0)
  assert.equal(countWords(undefined), 0)
})

test("isExcluded matches files exactly and folders by prefix, ignoring case", () => {
  assert.equal(isExcluded("Changelog.md", opts.exclude), true)
  assert.equal(isExcluded("changelog.md", opts.exclude), true)
  assert.equal(isExcluded("Old Changelog.md", opts.exclude), false)
  assert.equal(isExcluded("Statblocks for Pathfinder/Bihra Rules.md", opts.exclude), true)
  assert.equal(isExcluded("Statblocks for Pathfinder\\Bihra Rules.md", opts.exclude), true)
  assert.equal(isExcluded("Statblocks for Pathfinder Extra/Bihra.md", opts.exclude), false)
  assert.equal(isExcluded("Bestiary/Ogre.md", opts.exclude), false)
  assert.equal(isExcluded("Bestiary/Ogre.md", undefined), false)
})

test("ineligibleReason keeps out what shouldn't be featured", () => {
  assert.equal(ineligibleReason(note("bestiary/ogre"), opts), null)
  assert.equal(ineligibleReason(note("index"), opts), "folder or home page")
  assert.equal(ineligibleReason(note("bestiary/index"), opts), "folder or home page")
  assert.equal(ineligibleReason({ ...note("bestiary"), relativePath: undefined }, opts), "not a note")
  assert.equal(ineligibleReason({ ...note("map"), relativePath: "map.canvas" }, opts), "not a note")
  assert.equal(ineligibleReason(note("tags/ogre"), opts), "not a note")
  assert.equal(ineligibleReason(note("secret", { encrypted: true, text: "" }), opts), "protected")
  assert.equal(ineligibleReason(note("secret", { frontmatter: { password: "x" } }), opts), "protected")
  assert.equal(ineligibleReason(note("hidden", { unlisted: true }), opts), "unlisted")
  assert.equal(ineligibleReason(note("welcome", { frontmatter: { unlisted: true } }), opts), "unlisted")
  assert.equal(ineligibleReason(note("changelog", { relativePath: "Changelog.md" }), opts), "excluded")
  assert.equal(ineligibleReason(note("stub", { text: words(199) }), opts), "too short")
  assert.equal(ineligibleReason(note("long", { text: words(200) }), opts), null)
  assert.equal(ineligibleReason(undefined, opts), "no slug")
})

test("the page-of-the-day property opts a page out, or in whatever its length", () => {
  assert.equal(ineligibleReason(note("a", { frontmatter: { "page-of-the-day": false } }), opts), "opted out")
  const shortIn = note("b", { text: words(20), frontmatter: { "page-of-the-day": true } })
  assert.equal(ineligibleReason(shortIn, opts), null)
  // Opting in doesn't override protection, unlisting or the exclude list.
  assert.equal(ineligibleReason({ ...shortIn, unlisted: true }, opts), "unlisted")
  assert.equal(ineligibleReason({ ...shortIn, relativePath: "Changelog.md" }, opts), "excluded")
})

test("eligiblePages is sorted, deduplicated and titled", () => {
  const pages = eligiblePages(
    [note("z/zeta"), note("a/alpha"), note("a/alpha"), note("stub", { text: "x" }), { ...note("m/no-title"), frontmatter: {} }],
    opts,
  )
  assert.deepEqual(pages, [
    { slug: "a/alpha", title: "alpha" },
    { slug: "m/no-title", title: "no title" },
    { slug: "z/zeta", title: "zeta" },
  ])
  assert.deepEqual(eligiblePages(undefined, opts), [])
})

test("dateKey and addDays work on UTC calendar dates, across months and leap days", () => {
  assert.equal(dateKey(new Date("2026-12-10T23:30:00Z")), "2026-12-10")
  assert.equal(addDays("2026-12-31", 1), "2027-01-01")
  assert.equal(addDays("2028-02-28", 1), "2028-02-29")
  assert.equal(addDays("2026-03-01", -1), "2026-02-28")
})

const pool = Array.from({ length: 500 }, (_, i) => ({ slug: `page-${String(i).padStart(3, "0")}`, title: `Page ${i}` }))

test("pickFor is deterministic and doesn't depend on the order of the pages", () => {
  const a = pickFor("2026-12-11", pool)
  assert.deepEqual(pickFor("2026-12-11", [...pool].reverse()), a)
  assert.equal(pickFor("2026-12-11", []), undefined)
})

test("picks change from day to day and spread over the pages", () => {
  const days = 365
  const picked = Array.from({ length: days }, (_, i) => pickFor(addDays("2027-01-01", i), pool).slug)
  const distinct = new Set(picked).size
  // Drawing 365 times from 500 pages at random gives ~260 distinct pages; far fewer means a bias.
  assert.ok(distinct > 220, `only ${distinct} distinct pages in a year`)
  const sameAsYesterday = picked.filter((s, i) => i > 0 && s === picked[i - 1]).length
  assert.ok(sameAsYesterday <= 3, `${sameAsYesterday} days repeat the day before`)
})

test("adding or removing other pages doesn't move the other days' picks", () => {
  const days = Array.from({ length: 200 }, (_, i) => addDays("2027-01-01", i))
  const before = days.map((d) => pickFor(d, pool).slug)

  // A new page takes over only the days it wins.
  const added = [...pool, { slug: "zz-new-page", title: "New" }]
  const afterAdd = days.map((d) => pickFor(d, added).slug)
  days.forEach((_, i) => {
    if (afterAdd[i] !== before[i]) assert.equal(afterAdd[i], "zz-new-page")
  })

  // Removing a page only moves the days it had.
  const removed = before[0]
  const afterRemove = days.map((d) => pickFor(d, pool.filter((p) => p.slug !== removed)).slug)
  days.forEach((_, i) => {
    if (before[i] !== removed) assert.equal(afterRemove[i], before[i])
  })
})

test("schedule lists each picked page once with its link, and an index per day", () => {
  const s = schedule(pool, "2026-12-09", 30, (slug) => `./${slug}`)
  assert.equal(s.start, "2026-12-09")
  assert.equal(s.picks.length, 30)
  assert.equal(new Set(s.pages.map((p) => p[1])).size, s.pages.length)
  s.picks.forEach((idx, i) => {
    const expected = pickFor(addDays("2026-12-09", i), pool)
    assert.deepEqual(s.pages[idx], [`./${expected.slug}`, expected.slug, expected.title])
  })
  assert.deepEqual(schedule([], "2026-12-09", 30), { start: "2026-12-09", pages: [], picks: [] })
})

test("resolveRelative matches Quartz's links", () => {
  assert.equal(resolveRelative("index", "cosmology/history-of-astronomy"), "./cosmology/history-of-astronomy")
  assert.equal(resolveRelative("bestiary/ogre", "cosmology/globus"), "../cosmology/globus")
  assert.equal(resolveRelative("a/b/c", "changelog"), "../../changelog")
})

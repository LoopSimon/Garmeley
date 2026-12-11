// node --test test/   (from .quartz-plugins/page-of-the-day)
import { test } from "node:test"
import assert from "node:assert/strict"
import {
  addDays,
  countWords,
  dateKey,
  excerptFromTree,
  eligiblePages,
  ineligibleReason,
  isExcluded,
  pageDescription,
  pageSection,
  parsePinDates,
  pathToRoot,
  pickFor,
  pinnedPages,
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
  assert.deepEqual(
    pages.map((p) => [p.slug, p.title]),
    [
      ["a/alpha", "alpha"],
      ["m/no-title", "no title"],
      ["z/zeta", "zeta"],
    ],
  )
  assert.equal(pages[0].section, "a")
  assert.deepEqual(eligiblePages(undefined, opts), [])
})

test("pageSection is the top folder", () => {
  assert.equal(pageSection({ relativePath: "Nation Entries/Historical Realms/Nirydia/Levelix.md" }), "Nation Entries")
  assert.equal(pageSection({ relativePath: "Bestiary\\Ogre.md" }), "Bestiary")
  assert.equal(pageSection({ relativePath: "Changelog.md" }), "")
  assert.equal(pageSection({}), "")
})

test("excerptFromTree finds the first paragraph of prose", () => {
  const el = (tagName, properties, ...children) => ({ type: "element", tagName, properties, children })
  const t = (value) => ({ type: "text", value })
  const prose = "Ardol III, called the Ogre Hammer, was King of Gisvale from 345PA until his death in 378PA."
  const tree = {
    type: "root",
    children: [
      el("div", { dataCommentLinks: "", hidden: true }, el("p", {}, t("Gisvale Gismar Rulers of the Meadi Medlan Lesmere Ogre Urland Kortopi Ironbelly Overclan Warrior Kings"))),
      el(
        "div",
        { className: ["wiki-infobox"] },
        el("p", {}, t("Epithet Ogre Hammer Occupation King of Gisvale Predecessor Ardol II Successor Gisling II Culture Gismer")),
      ),
      el("h2", {}, t("A heading with plenty of words in it, more than twelve of them for sure, really")),
      el("p", {}, t("The Rasi of Vihr and Wermia")),
      el("p", {}, t("Ardol III, called the "), el("a", { href: "x" }, t("Ogre")), t(" Hammer, was King of"), el("br", {}), t("Gisvale from 345PA until his death in   378PA.")),
      el("p", {}, t("A later paragraph that is also long enough to count as prose, but comes second.")),
    ],
  }
  assert.equal(excerptFromTree(tree), prose)
  assert.equal(excerptFromTree({ type: "root", children: [] }), "")
  assert.equal(excerptFromTree(undefined), "")
})

test("pageDescription prefers the frontmatter's, else the excerpt, cut at a word", () => {
  assert.equal(pageDescription({ frontmatter: { description: " Written  by hand. " }, pageOfTheDayExcerpt: "x" }), "Written by hand.")
  assert.equal(pageDescription({ frontmatter: {}, pageOfTheDayExcerpt: "From the page." }), "From the page.")
  // Quartz's own description (infobox rows first) is never used.
  assert.equal(pageDescription({ description: "Government Feudal Kingdom Head of State N/A" }), "")
  const long = "The Kingdom of Rean held control over the lands surrounding the Stormy Sea, notably with the exception of the Gladewoods."
  const cut = pageDescription({ pageOfTheDayExcerpt: long }, 60)
  assert.ok(cut.length <= 61, cut)
  assert.ok(cut.endsWith("…"), cut)
  assert.ok(long.startsWith(cut.slice(0, -1)), cut)
  assert.ok(!/[\s,]…$/.test(cut), cut)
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

test("schedule lists each picked page once, and an index per day", () => {
  const s = schedule(pool, "2026-12-09", 30)
  assert.equal(s.start, "2026-12-09")
  assert.equal(s.picks.length, 30)
  assert.equal(new Set(s.pages.map((p) => p[0])).size, s.pages.length)
  s.picks.forEach((idx, i) => {
    const expected = pickFor(addDays("2026-12-09", i), pool)
    assert.deepEqual(s.pages[idx], [expected.slug, expected.title, "", ""])
  })
  assert.deepEqual(schedule([], "2026-12-09", 30), { start: "2026-12-09", pages: [], picks: [] })
})

test("pathToRoot matches Quartz's", () => {
  assert.equal(pathToRoot("index"), ".")
  assert.equal(pathToRoot("changelog"), ".")
  assert.equal(pathToRoot("bestiary/ogre"), "..")
  assert.equal(pathToRoot("a/b/c"), "../..")
})

test("parsePinDates takes a date, a date and time, a list or a Date, and reports the rest", () => {
  assert.deepEqual(parsePinDates("2026-12-12"), { dates: ["2026-12-12"], invalid: [] })
  assert.deepEqual(parsePinDates("2026-12-12T09:30"), { dates: ["2026-12-12"], invalid: [] })
  assert.deepEqual(parsePinDates(["2026-12-12", "2026-12-13", "2026-12-12"]), { dates: ["2026-12-12", "2026-12-13"], invalid: [] })
  assert.deepEqual(parsePinDates(new Date("2026-12-12T00:00:00Z")), { dates: ["2026-12-12"], invalid: [] })
  assert.deepEqual(parsePinDates(["2026-02-30", "tomorrow", 20261212]), { dates: [], invalid: ["2026-02-30", "tomorrow", "20261212"] })
  assert.deepEqual(parsePinDates(null), { dates: [], invalid: [] })
  assert.deepEqual(parsePinDates(""), { dates: [], invalid: [] })
})

test("a page pinned with featured-on is the page of the day on its dates only", () => {
  const files = [note("a/stub", { text: "short", frontmatter: { title: "Stub", "featured-on": ["2026-12-12", "2026-12-14"] } })]
  const { byDate, problems } = pinnedPages(files)
  assert.deepEqual(problems, [])
  // A pin overrides the word count (and the exclude list and page-of-the-day: false).
  assert.equal(pickFor("2026-12-12", pool, byDate).slug, "a/stub")
  assert.equal(pickFor("2026-12-14", pool, byDate).slug, "a/stub")
  assert.equal(pickFor("2026-12-13", pool, byDate).slug, pickFor("2026-12-13", pool).slug)
  const s = schedule(pool, "2026-12-11", 5, byDate)
  const titles = s.picks.map((i) => s.pages[i][1])
  assert.equal(titles[1], "Stub")
  assert.equal(titles[3], "Stub")
  assert.notEqual(titles[2], "Stub")
  const opted = pinnedPages([note("b/out", { frontmatter: { "page-of-the-day": false, "featured-on": "2026-12-12" } })])
  assert.equal(pickFor("2026-12-12", pool, opted.byDate).slug, "b/out")
})

test("pins on pages readers can't open, bad dates and clashes are reported", () => {
  const { byDate, problems } = pinnedPages([
    note("secret", { frontmatter: { password: "x", "featured-on": "2026-12-12" } }),
    note("hidden", { unlisted: true, frontmatter: { "featured-on": "2026-12-12" } }),
    note("typo", { frontmatter: { "featured-on": "12/12/2026" } }),
    note("x/one", { frontmatter: { title: "One", "featured-on": "2026-12-20" } }),
    note("x/two", { frontmatter: { title: "Two", "featured-on": "2026-12-20" } }),
  ])
  assert.equal(byDate.has("2026-12-12"), false)
  assert.equal(byDate.get("2026-12-20").length, 2)
  const winner = pickFor("2026-12-20", pool, byDate).title
  assert.ok(["One", "Two"].includes(winner))
  assert.deepEqual(problems, [
    "secret.md: featured-on ignored, the page is protected",
    "hidden.md: featured-on ignored, the page is unlisted",
    'typo.md: featured-on "12/12/2026" is not a date (use YYYY-MM-DD)',
    `2026-12-20: 2 pages are pinned (One, Two); ${winner} wins`,
  ])
})

test("schedule with pins but no other pages leaves the other days empty", () => {
  const { byDate } = pinnedPages([note("a/only", { frontmatter: { "featured-on": "2026-12-12" } })])
  const s = schedule([], "2026-12-11", 3, byDate)
  assert.deepEqual(s.picks, [null, 0, null])
  assert.equal(s.pages[0][0], "a/only")
})

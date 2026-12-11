// The browser side. The box (.page-of-the-day, in the right rail) is built with the page picked for
// the day of the build, and carries the picks for the days around it (data-schedule). This puts
// the reader's own day's page into it: from those picks when they cover today, which is almost
// always, else from static/page-of-the-day.json (the next `days` days), fetched once per visit.
// "Today" is the reader's calendar date, so the page changes at their midnight.
//
// The function is sent to the browser as its source text (Function.prototype.toString), so it must
// not use anything from outside its body.

export function showPageOfTheDay(now = new Date()) {
  const box = document.querySelector(".page-of-the-day")
  if (!box) return
  const root = box.dataset.root || "."
  const pick = (schedule) => {
    if (!schedule || typeof schedule.start !== "string") return undefined
    const [y, m, d] = schedule.start.split("-").map(Number)
    const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
    const day = Math.round((today - Date.UTC(y, m - 1, d)) / 86400000)
    return schedule.pages?.[schedule.picks?.[day]]
  }
  const show = (page) => {
    // Out of range (a build more than `days` old, or a clock that is wrong): the build's pick stays.
    if (!Array.isArray(page)) return
    const [slug, title, section, description] = page
    const link = box.querySelector(".page-of-the-day-title")
    if (link) {
      link.setAttribute("href", `${root}/${slug}`)
      link.dataset.slug = slug
      link.textContent = title
    }
    const sectionEl = box.querySelector(".page-of-the-day-section")
    if (sectionEl) sectionEl.textContent = section || ""
    const descriptionEl = box.querySelector(".page-of-the-day-description")
    if (descriptionEl) descriptionEl.textContent = description || ""
  }
  let near
  try {
    near = JSON.parse(box.dataset.schedule)
  } catch {}
  const page = pick(near)
  if (page) return show(page)
  window.pageOfTheDayFull ??= fetch(`${root}/static/page-of-the-day.json`)
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null)
  return window.pageOfTheDayFull.then((full) => show(pick(full)))
}

// Runs inside the box as the page loads: before the first paint, so the build's pick never
// flashes up first.
export const inlineScript = `(${showPageOfTheDay})()`

// Runs once per page load: again after every SPA navigation, which swaps the page without
// running inline scripts.
export const afterDOMLoaded = `const showPageOfTheDay = ${showPageOfTheDay}
document.addEventListener("nav", () => showPageOfTheDay())
document.addEventListener("render", () => showPageOfTheDay())`

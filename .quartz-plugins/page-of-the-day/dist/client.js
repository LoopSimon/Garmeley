// The browser side. The component writes the picks into the page (#page-of-the-day-data) and
// this puts today's page into every .page-of-the-day on it. "Today" is the reader's own calendar
// date, so the page changes at their midnight.
//
// The function is sent to the browser as its source text (Function.prototype.toString), so it must
// not use anything from outside its body.

export function showPageOfTheDay(now = new Date()) {
  const data = document.getElementById("page-of-the-day-data")
  if (!data) return
  let schedule
  try {
    schedule = JSON.parse(data.dataset.schedule)
  } catch {
    return
  }
  const [y, m, d] = String(schedule.start).split("-").map(Number)
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  const day = Math.round((today - Date.UTC(y, m - 1, d)) / 86400000)
  const page = schedule.pages?.[schedule.picks?.[day]]
  // Out of range (a build more than `days` old, or a clock that is wrong): the note's own link stays.
  if (!page) return
  const [href, slug, title] = page
  for (const el of document.querySelectorAll(".page-of-the-day")) {
    let link = el.matches("a") ? el : el.querySelector("a")
    if (!link) {
      link = document.createElement("a")
      link.className = "internal alias"
      el.append(link)
    }
    link.setAttribute("href", href)
    link.dataset.slug = slug
    link.textContent = title
  }
}

// Runs where the component is in the page, as the page loads: before the first paint, so the
// note's own link never flashes up first.
export const inlineScript = `(${showPageOfTheDay})()`

// Runs once per page load: again after every SPA navigation, which swaps the page without
// running inline scripts.
export const afterDOMLoaded = `const showPageOfTheDay = ${showPageOfTheDay}
document.addEventListener("nav", () => showPageOfTheDay())
document.addEventListener("render", () => showPageOfTheDay())`

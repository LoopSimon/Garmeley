// Find on this page: the wiki's own Ctrl+F, in place of the browser's. A bar with a text field, "3 of 12", previous,
// next and close: over the top bar on a phone, floating at the top right on a computer. Matches are painted with the CSS Custom Highlight API, so the page's own markup is never touched; where
// that API is missing, the current match is selected instead.
//
// Matching ignores case and accents ("rose" finds "Rosé") and treats any run of spaces or line breaks as one space.
// Only text that is showing is searched (not a closed callout or fold).
import { findKeyAction } from "./find-keys";

const MAX_HITS = 1000;
const supportsHighlights = typeof CSS !== "undefined" && "highlights" in CSS;

let hits: Range[] = [];
let at = -1;
let capped = false;
let timer = 0;

const q = <T extends Element>(sel: string): T | null => document.querySelector<T>(sel);

// One UTF-16 unit in, one out, so an offset in the folded text is the same offset in the page's text.
const foldChar = (ch: string): string => {
  if (/\s/.test(ch)) return " ";
  const f = ch.normalize("NFD").charAt(0).toLowerCase();
  return f.length === 1 ? f : ch;
};
const fold = (s: string): string => {
  let out = "";
  for (let i = 0; i < s.length; i++) out += foldChar(s[i]);
  return out;
};

const SKIP = "script, style, noscript, template, svg, .wiki-find, .katex-mathml";

/** The page's text nodes that are showing, with where each starts in the joined, folded text. */
const collect = (root: Element) => {
  const seen = new Map<Element, boolean>();
  const showing = (el: Element): boolean => {
    let v = seen.get(el);
    if (v === undefined) {
      v = !el.closest(SKIP) && (typeof el.checkVisibility !== "function" || el.checkVisibility());
      seen.set(el, v);
    }
    return v;
  };
  const nodes: Text[] = [];
  const starts: number[] = [];
  let hay = "";
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) =>
      n.parentElement && n.nodeValue && showing(n.parentElement) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT,
  });
  for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
    nodes.push(n);
    starts.push(hay.length);
    hay += fold(n.nodeValue!);
  }
  return { nodes, starts, hay };
};

/** The text node and offset for a position in the joined text (the last node starting at or before it). */
const locate = (nodes: Text[], starts: number[], pos: number, end: boolean): [Text, number] => {
  let lo = 0;
  let hi = starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    // An end position on a node boundary belongs to the node before it.
    if (end ? starts[mid] < pos : starts[mid] <= pos) lo = mid;
    else hi = mid - 1;
  }
  return [nodes[lo], pos - starts[lo]];
};

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const search = (query: string): Range[] => {
  const root = q(".center");
  const needle = fold(query).trim();
  capped = false;
  if (!root || !needle) return [];
  const { nodes, starts, hay } = collect(root);
  if (!nodes.length) return [];
  const re = new RegExp(escape(needle).replace(/ +/g, " +"), "g");
  const out: Range[] = [];
  for (let m = re.exec(hay); m; m = re.exec(hay)) {
    if (out.length === MAX_HITS) {
      capped = true;
      break;
    }
    const r = document.createRange();
    const [sn, so] = locate(nodes, starts, m.index, false);
    const [en, eo] = locate(nodes, starts, m.index + m[0].length, true);
    r.setStart(sn, so);
    r.setEnd(en, eo);
    out.push(r);
  }
  return out;
};

const paintHits = (): void => {
  if (supportsHighlights) {
    CSS.highlights.delete("wiki-find");
    CSS.highlights.delete("wiki-find-current");
    if (hits.length) CSS.highlights.set("wiki-find", new Highlight(...hits));
    if (at >= 0) {
      const cur = new Highlight(hits[at]);
      cur.priority = 1;
      CSS.highlights.set("wiki-find-current", cur);
    }
  } else if (at >= 0) {
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(hits[at]);
  }
};

const clearHits = (): void => {
  hits = [];
  at = -1;
  if (supportsHighlights) {
    CSS.highlights.delete("wiki-find");
    CSS.highlights.delete("wiki-find-current");
  }
};

/** How far down the screen the find bar covers (a 56 px top bar on phones, a floating bar on a computer). */
const barBottom = (): number => Math.max(56, q(".wiki-find")?.getBoundingClientRect().bottom ?? 0);

/** Bring the current match into view when it is off screen: about a third of the way down, below the bars. */
const reveal = (): void => {
  const r = hits[at];
  if (!r) return;
  // First any box it scrolls sideways inside (a wide table), then the page. The page target is absolute, so stepping
  // quickly while Quartz's smooth scroll is still moving lands in the right place.
  for (let el = r.startContainer.parentElement; el && !el.matches(".center"); el = el.parentElement) {
    if (el.scrollWidth <= el.clientWidth || !/auto|scroll/.test(getComputedStyle(el).overflowX)) continue;
    const b = r.getBoundingClientRect();
    const c = el.getBoundingClientRect();
    if (b.left < c.left || b.right > c.right) el.scrollLeft += b.left - c.left - c.width / 3;
  }
  const box = r.getBoundingClientRect();
  const covered = barBottom();
  const top = Math.max(covered + 16, window.innerHeight * 0.33);
  // Only when it is hidden: under the find bar (and the phone's top bar), or below the screen.
  if (box.top < covered + 8 || box.bottom > window.innerHeight - 24) {
    window.scrollTo({ top: Math.max(0, window.scrollY + box.top - top) });
  }
};

/** Restart a one-shot CSS animation class on an element. */
const replay = (el: Element, cls: string): void => {
  el.classList.remove(cls);
  void (el as HTMLElement).offsetWidth; // so removing and adding again in one frame still restarts it
  el.classList.add(cls);
};

const status = (): void => {
  const count = q<HTMLElement>(".wiki-find-count");
  const input = q<HTMLInputElement>(".wiki-find-input");
  if (!count || !input) return;
  const empty = !fold(input.value).trim();
  const text = empty ? "" : hits.length ? `${at + 1} of ${hits.length}${capped ? "+" : ""}` : "No matches";
  const wasMiss = count.classList.contains("none");
  const miss = !empty && !hits.length;
  if (text && text !== count.textContent) replay(count, "bump");
  // Shake only on the change from matching to not, not on every key typed after that.
  if (miss && !wasMiss) replay(bar()!, "miss");
  count.textContent = text;
  count.classList.toggle("none", miss);
  for (const b of document.querySelectorAll<HTMLButtonElement>(".wiki-find-step")) b.disabled = hits.length < 2;
};

/** Run the query: the current match is the first one at or below the top of the screen. */
const run = (): void => {
  clearTimeout(timer);
  const input = q<HTMLInputElement>(".wiki-find-input");
  hits = search(input?.value ?? "");
  at = -1;
  if (hits.length) {
    const below = barBottom();
    at = hits.findIndex((r) => r.getBoundingClientRect().top >= below);
    if (at < 0) at = 0;
  }
  paintHits();
  reveal();
  status();
};

const step = (by: 1 | -1): void => {
  if (timer) run();
  if (!hits.length) return;
  at = (at + by + hits.length) % hits.length;
  paintHits();
  reveal();
  status();
};

const bar = () => q<HTMLElement>(".wiki-find");
const isOpen = () => !!bar()?.matches(":popover-open");

export const openFind = (): void => {
  const b = bar();
  const input = q<HTMLInputElement>(".wiki-find-input");
  if (!b || !input) return;
  if (!isOpen()) b.showPopover();
  input.focus();
  input.select();
  if (input.value) run();
};

export const closeFind = (refocus = true): void => {
  clearTimeout(timer);
  timer = 0;
  clearHits();
  status();
  if (isOpen()) bar()!.hidePopover();
  if (refocus) q<HTMLElement>(".wiki-find-toggle")?.focus();
};

/** Wire the toggle and the bar (idempotent: Quartz keeps the nodes across page changes). */
export const buildFind = (): void => {
  const b = bar();
  const toggle = q<HTMLButtonElement>(".wiki-find-toggle");
  if (!b || !toggle || b.dataset.ready) return;
  b.dataset.ready = "1";
  const input = b.querySelector<HTMLInputElement>(".wiki-find-input")!;
  toggle.addEventListener("click", () => (isOpen() ? closeFind() : openFind()));
  b.addEventListener("toggle", (ev) => toggle.setAttribute("aria-expanded", String((ev as ToggleEvent).newState === "open")));
  input.addEventListener("input", () => {
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      timer = 0;
      run();
    }, 150);
  });
  input.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") {
      ev.preventDefault();
      step(ev.shiftKey ? -1 : 1);
    }
  });
  b.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") {
      ev.preventDefault();
      closeFind();
    }
  });
  // One-shot animations: drop the class when done, or reopening the bar (display none → flex) would replay them.
  b.addEventListener("animationend", (ev) => (ev.target as Element).classList.remove("bump", "miss"));
  b.querySelector(".wiki-find-prev")!.addEventListener("click", () => step(-1));
  b.querySelector(".wiki-find-next")!.addEventListener("click", () => step(1));
  b.querySelector(".wiki-find-close")!.addEventListener("click", () => closeFind());
  status();
};

// Ctrl+F (Cmd+F) opens this bar in place of the browser's own find, on every screen size; with the bar open it goes
// back to the field, and pressed again in the field it is left to the browser (its own find stays two presses away).
// F3 / Ctrl+G (Shift for back) step through the matches, opening the bar if it is closed. See find-keys.ts.
document.addEventListener("keydown", (ev) => {
  const action = findKeyAction(ev, isOpen(), document.activeElement === q(".wiki-find-input"));
  if (!action || action === "native") return;
  ev.preventDefault();
  if (action === "open" || action === "focus") openFind();
  else step(action === "next" ? 1 : -1);
});

// A new page: close the bar (its matches belonged to the old one).
document.addEventListener("nav", () => {
  buildFind();
  if (isOpen()) closeFind(false);
});
// Quartz fires "prenav" before swapping the page in; drop ranges that point into the old one.
document.addEventListener("prenav", () => clearHits());

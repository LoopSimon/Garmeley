// Keyboard and screen reader fixes for Quartz's own markup, which the wiki can't change when it builds: the Skip to
// content link, named landmarks, the pressed state of Reader mode and sun/moon, and a title on each icon button.
// Quartz's SPA router morphs <body> into the next page and drops whatever was added here, so it is all set again
// after every "nav" (the first page load included) and "render" (an unlocked protected page).
//
// No imports and no top-level DOM access, so the tests can load this file in Node with a small stand-in document.

export const SKIP_LINK_ID = "wiki-skip-link";
export const MAIN_ID = "wiki-main";

/** The landmark names (.docs/design-guide.md, Accessibility). */
export const LABELS = {
  skip: "Skip to content",
  main: "Page content",
  left: "Site",
  right: "About this page",
  explorer: "Explorer",
  breadcrumbs: "Breadcrumbs",
} as const;

/** Icon-only buttons that Quartz gives an aria-label but no title (so no tooltip over the whole button). */
const ICON_BUTTONS = "button.darkmode, button.readermode, button.mobile-explorer, button.global-graph-icon";

// The link is made once and kept across pages: "prenav" takes it out before the router morphs <body> (an extra first
// child would make the morph replace the whole page instead of patching it) and "nav" puts it back.
let skipLink: HTMLAnchorElement | null = null;

const onSkip = (ev: Event): void => {
  const doc = (ev.currentTarget as Element).ownerDocument;
  const main = doc.querySelector<HTMLElement>("main");
  if (!main) return; // the plain #fragment link still works
  ev.preventDefault();
  main.focus({ preventScroll: true });
  main.scrollIntoView({ block: "start" });
};

/** Makes the article's <main> a focus target and puts Skip to content first in <body>, the first Tab stop. */
export const addSkipLink = (doc: Document): HTMLAnchorElement | null => {
  const main = doc.querySelector<HTMLElement>("main");
  if (!main || !doc.body) return null;
  if (!main.getAttribute("id")) main.setAttribute("id", MAIN_ID);
  if (!main.hasAttribute("aria-label") && !main.hasAttribute("aria-labelledby")) main.setAttribute("aria-label", LABELS.main);
  // Focusable from the link only, not a Tab stop of its own.
  main.setAttribute("tabindex", "-1");
  if (!skipLink || skipLink.ownerDocument !== doc) {
    skipLink = doc.createElement("a");
    skipLink.setAttribute("id", SKIP_LINK_ID);
    skipLink.setAttribute("class", "wiki-skip-link");
    // Quartz's router would take the click as a same-page jump and move the scroll but not the focus.
    skipLink.setAttribute("data-router-ignore", "");
    skipLink.textContent = LABELS.skip;
    skipLink.addEventListener("click", onSkip);
  }
  skipLink.setAttribute("href", `#${main.getAttribute("id")}`);
  if (doc.body.firstChild !== skipLink) doc.body.insertBefore(skipLink, doc.body.firstChild);
  return skipLink;
};

export const removeSkipLink = (doc: Document): void => {
  doc.getElementById(SKIP_LINK_ID)?.remove();
};

/** Names the landmarks: the drawer and the rail (asides), the explorer and the breadcrumbs (navigation). */
export const nameLandmarks = (doc: Document): void => {
  const aside = (sel: string, label: string) => {
    for (const el of doc.querySelectorAll<HTMLElement>(sel)) {
      // An empty rail (folder, tag and 404 pages) is not announced as a landmark.
      if (el.childElementCount === 0) {
        el.setAttribute("role", "none");
        el.removeAttribute("aria-label");
      } else {
        el.removeAttribute("role");
        el.setAttribute("aria-label", label);
      }
    }
  };
  aside("aside.left", LABELS.left);
  aside("aside.right", LABELS.right);
  for (const el of doc.querySelectorAll<HTMLElement>("div.explorer")) {
    el.setAttribute("role", "navigation");
    el.setAttribute("aria-label", LABELS.explorer);
  }
  for (const el of doc.querySelectorAll<HTMLElement>("nav.breadcrumb-container")) {
    el.setAttribute("aria-label", LABELS.breadcrumbs);
  }
};

/** Reader mode is a toggle: aria-pressed follows Quartz's reader-mode="on" on <html>. */
export const syncReaderMode = (doc: Document): void => {
  const on = doc.documentElement.getAttribute("reader-mode") === "on";
  for (const b of doc.querySelectorAll<HTMLElement>("button.readermode")) b.setAttribute("aria-pressed", String(on));
};

/** Sun/moon ("Dark mode") is a toggle too: pressed while the dark theme is showing. */
export const syncDarkMode = (doc: Document): void => {
  const dark = doc.documentElement.getAttribute("saved-theme") === "dark";
  for (const b of doc.querySelectorAll<HTMLElement>("button.darkmode")) b.setAttribute("aria-pressed", String(dark));
};

/** Each icon button gets its aria-label as a title too (.docs/design-guide.md, Buttons). */
export const titleIconButtons = (doc: Document): void => {
  for (const b of doc.querySelectorAll<HTMLElement>(ICON_BUTTONS)) {
    const label = b.getAttribute("aria-label");
    if (label && !b.getAttribute("title")) b.setAttribute("title", label);
  }
};

export const applyA11y = (doc: Document): void => {
  addSkipLink(doc);
  nameLandmarks(doc);
  syncReaderMode(doc);
  syncDarkMode(doc);
  titleIconButtons(doc);
};

/** Wire it up (once per full page load, from client.ts). */
export const installA11y = (doc: Document): void => {
  doc.addEventListener("prenav", () => removeSkipLink(doc));
  doc.addEventListener("nav", () => applyA11y(doc));
  doc.addEventListener("render", () => applyA11y(doc));
  // Quartz's reader-mode script sets the attribute, then fires this.
  doc.addEventListener("readermodechange", () => syncReaderMode(doc));
  // Quartz's sun/moon and the colour theme menu's Mode both fire this after setting saved-theme.
  doc.addEventListener("themechange", () => syncDarkMode(doc));
};

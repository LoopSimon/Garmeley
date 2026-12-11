// Click an image in an article to see it enlarged, as on Obsidian Publish: it opens over the page, as large as the
// window allows (never past its own size). A click on the picture zooms in on that spot, and drag pans; another
// click zooms back out. A click on the scrim around it, Esc or the close button puts it away.
// A modal <dialog> gives the top layer, the scrim (::backdrop), Esc and focus handling for free.

let dialog: HTMLDialogElement | null = null;
let big: HTMLImageElement | null = null;

/** How far a click zooms in: to the picture's own size (an SVG's is its full drawing), at least 2× and at most 8×. */
const MIN_ZOOM = 2;
const MAX_ZOOM = 8;
/** A press that moves further than this is a drag (pans), not a click (zooms). */
const DRAG_SLOP = 5;

let drag: { x: number; y: number; left: number; top: number; moved: boolean } | null = null;
let swallowClick = false;

const zoomOut = () => {
  if (!dialog || !big) return;
  dialog.classList.remove("is-zoomed");
  big.style.width = "";
  big.style.height = "";
  dialog.scrollTo(0, 0);
};

/** Zoom in on the point under (x, y), keeping it under the pointer. */
const zoomIn = (x: number, y: number) => {
  if (!dialog || !big) return;
  const fit = big.getBoundingClientRect();
  const fx = (x - fit.left) / fit.width;
  const fy = (y - fit.top) / fit.height;
  const factor = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, big.naturalWidth / fit.width));
  const w = fit.width * factor;
  const h = fit.height * factor;
  dialog.classList.add("is-zoomed");
  big.style.width = `${w}px`;
  big.style.height = `${h}px`;
  // offsetLeft/Top include the centring margin when the zoomed picture is still narrower than the window.
  dialog.scrollLeft = big.offsetLeft + fx * w - x;
  dialog.scrollTop = big.offsetTop + fy * h - y;
};

const build = (): HTMLDialogElement => {
  // Quartz morphs <body> on each page change, which can take the dialog out: put it back.
  if (dialog) {
    if (!dialog.isConnected) document.body.append(dialog);
    return dialog;
  }
  dialog = document.createElement("dialog");
  dialog.className = "wiki-lightbox";
  dialog.setAttribute("aria-label", "Enlarged image");
  dialog.innerHTML =
    '<button type="button" class="wiki-lightbox-close" aria-label="Close" title="Close (Esc)">' +
    '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
    '<path d="M18 6 6 18"/><path d="M6 6l12 12"/></svg></button><img class="wiki-lightbox-img" alt="" draggable="false">';
  big = dialog.querySelector("img");

  // A click on the picture zooms in or out; anywhere else (the scrim, the close button) puts it away.
  dialog.addEventListener("click", (ev) => {
    if (swallowClick) {
      swallowClick = false;
      return;
    }
    if (ev.target === big) {
      if (dialog!.classList.contains("is-zoomed")) zoomOut();
      else zoomIn(ev.clientX, ev.clientY);
      return;
    }
    dialog?.close();
  });

  // Drag to pan the zoomed picture with a mouse or pen; touch scrolls the dialog natively.
  dialog.addEventListener("pointerdown", (ev) => {
    if (ev.pointerType === "touch" || ev.button !== 0 || !dialog!.classList.contains("is-zoomed")) return;
    if (ev.target !== big) return;
    drag = { x: ev.clientX, y: ev.clientY, left: dialog!.scrollLeft, top: dialog!.scrollTop, moved: false };
  });
  dialog.addEventListener("pointermove", (ev) => {
    if (!drag) return;
    const dx = ev.clientX - drag.x;
    const dy = ev.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < DRAG_SLOP) return;
    if (!drag.moved) {
      drag.moved = true;
      dialog!.classList.add("is-dragging");
      try {
        dialog!.setPointerCapture(ev.pointerId);
      } catch {
        // Capture only keeps the drag going past the window's edge; panning works without it.
      }
    }
    dialog!.scrollLeft = drag.left - dx;
    dialog!.scrollTop = drag.top - dy;
  });
  const endDrag = () => {
    if (drag?.moved) {
      // The click that follows a drag must not zoom out or close.
      swallowClick = true;
      setTimeout(() => (swallowClick = false), 0);
    }
    drag = null;
    dialog?.classList.remove("is-dragging");
  };
  dialog.addEventListener("pointerup", endDrag);
  dialog.addEventListener("pointercancel", endDrag);

  // Give the page back its scrollbar and the picture its fitted size once it has gone.
  dialog.addEventListener("close", () => {
    document.documentElement.classList.remove("wiki-lightbox-open");
    zoomOut();
  });
  document.body.append(dialog);
  return dialog;
};

/** Images that enlarge: in an article, not a link or button (those go somewhere), not in a link preview. */
const enlargeable = (el: EventTarget | null): HTMLImageElement | null => {
  if (!(el instanceof HTMLImageElement)) return null;
  if (!el.closest("article") || el.closest("a, button, .popover, .wiki-lightbox")) return null;
  if (!el.complete || el.naturalWidth === 0) return null;
  return el;
};

document.addEventListener("click", (ev) => {
  if (ev.defaultPrevented || ev.button !== 0 || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey) return;
  const img = enlargeable(ev.target);
  if (!img) return;
  ev.preventDefault();
  const d = build();
  zoomOut();
  big!.src = img.currentSrc || img.src;
  big!.alt = img.alt;
  big!.width = img.naturalWidth;
  big!.height = img.naturalHeight;
  document.documentElement.classList.add("wiki-lightbox-open");
  d.showModal();
});

// A new page: put away a picture from the old one (Quartz's back/forward keeps the dialog in <body>).
document.addEventListener("prenav", () => dialog?.close());

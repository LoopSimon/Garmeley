// Click an image in an article to see it enlarged, as on Obsidian Publish: it opens over the page, as large as the
// window allows (never past its own size), and a click anywhere, Esc or the close button puts it away.
// A modal <dialog> gives the top layer, the scrim (::backdrop), Esc and focus handling for free.

let dialog: HTMLDialogElement | null = null;
let big: HTMLImageElement | null = null;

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
    '<path d="M18 6 6 18"/><path d="M6 6l12 12"/></svg></button><img class="wiki-lightbox-img" alt="">';
  big = dialog.querySelector("img");
  // Any click closes it, on the image, the button or the scrim around it.
  dialog.addEventListener("click", () => dialog?.close());
  // Give the page back its scrollbar and drop the picture once it has gone.
  dialog.addEventListener("close", () => {
    document.documentElement.classList.remove("wiki-lightbox-open");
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
  big!.src = img.currentSrc || img.src;
  big!.alt = img.alt;
  big!.width = img.naturalWidth;
  big!.height = img.naturalHeight;
  document.documentElement.classList.add("wiki-lightbox-open");
  d.showModal();
});

// A new page: put away a picture from the old one (Quartz's back/forward keeps the dialog in <body>).
document.addEventListener("prenav", () => dialog?.close());

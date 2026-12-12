// The colour theme menu (accent colour, Light / Dark / System) and the theme the wiki sends to globe and timeline
// embeds. Runs once per full page load; Quartz's "nav" event fires after every page change, the first one included.
import { DEFAULT_SEED, ROLES, schemeFromSeed } from "./hct";
import { CACHE_KEY, MODE_KEY, applyVars, modeShowing, readCache, type Cache, type Vars } from "./shared";
import { installA11y } from "./a11y";
import "./find";
import "./lightbox";

// Skip to content, named landmarks, Reader mode's and sun/moon's pressed state (a11y.ts).
installA11y(document);

/** The globe editor's presets (src/shared/theme-prefs.ts), in its order. */
const PRESETS: { name: string; seed: string }[] = [
  { name: "Rosé Pine", seed: DEFAULT_SEED },
  { name: "Gold", seed: "#8a6a1f" },
  { name: "Sea", seed: "#036879" },
  { name: "Moss", seed: "#3f692b" },
  { name: "Ember", seed: "#a3534b" },
  { name: "Rose", seed: "#a8386b" },
  { name: "Violet", seed: "#6750a4" },
  { name: "Slate", seed: "#3c6da2" },
  { name: "Sand", seed: "#9a5c1e" },
];

type Mode = "light" | "dark" | "system";

// ── Storage (it can throw in a private window or with site data off: then nothing is kept) ──
const get = (k: string): string | null => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const set = (k: string, v: string | null): void => {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {
    /* not kept */
  }
};

const roleProperty = (r: string): string => `--${r.startsWith("app-") ? r : `md-sys-color-${r}`}`;
const varsFor = (seed: string, dark: boolean): Vars => {
  const scheme = schemeFromSeed(seed, dark);
  return Object.fromEntries(ROLES.map((r) => [roleProperty(r), scheme[r]]));
};

const currentSeed = (): string => readCache(get(CACHE_KEY))?.seed ?? DEFAULT_SEED;
const currentMode = (): Mode => {
  const m = get(MODE_KEY);
  return m === "light" || m === "dark" ? m : "system";
};

/** Paints the saved accent for the mode on screen (nothing saved: the stylesheet's Rosé Pine). */
const paint = (): void => {
  const cache = readCache(get(CACHE_KEY));
  applyVars(cache ? cache[modeShowing()] : null);
};

const chooseSeed = (seed: string): void => {
  if (seed === currentSeed()) return;
  if (seed === DEFAULT_SEED) set(CACHE_KEY, null);
  else set(CACHE_KEY, JSON.stringify({ seed, light: varsFor(seed, false), dark: varsFor(seed, true) } satisfies Cache));
  paint();
  syncMenus();
  sendToEmbeds();
};

/** Same steps as Quartz's sun/moon button, so the graph and everything else listening hear it. */
const chooseMode = (mode: Mode): void => {
  set(MODE_KEY, mode === "system" ? null : mode);
  const theme =
    mode === "system" ? (window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : mode;
  document.documentElement.setAttribute("saved-theme", theme);
  document.body.classList.remove("theme-dark", "theme-light");
  document.body.classList.add(`theme-${theme}`);
  document.dispatchEvent(new CustomEvent("themechange", { detail: { theme } }));
};

// ── The menu ──
const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  ...kids: (Node | string)[]
): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  e.append(...kids);
  return e;
};

const nameOf = (seed: string): string => PRESETS.find((p) => p.seed === seed)?.name ?? "Custom";

/** Checked items, the swatch's name and each preset's dot (that preset's primary in the mode on screen). */
const syncMenus = (): void => {
  const seed = currentSeed();
  const mode = currentMode();
  const dark = modeShowing() === "dark";
  for (const root of document.querySelectorAll<HTMLElement>(".wiki-theme")) {
    const swatch = root.querySelector<HTMLButtonElement>(".wiki-theme-swatch");
    if (swatch) {
      swatch.setAttribute("aria-label", `Colour theme: ${nameOf(seed)}`);
      swatch.title = `Colour theme (${nameOf(seed)})`;
    }
    for (const item of root.querySelectorAll<HTMLElement>("[data-seed]")) {
      item.setAttribute("aria-checked", String(item.dataset.seed === seed));
      const dot = item.querySelector<HTMLElement>(".dot");
      if (dot) dot.style.background = schemeFromSeed(item.dataset.seed!, dark).primary;
    }
    const custom = root.querySelector<HTMLElement>(".wiki-theme-custom");
    custom?.setAttribute("aria-checked", String(!PRESETS.some((p) => p.seed === seed)));
    const well = root.querySelector<HTMLInputElement>(".wiki-theme-custom input");
    if (well) well.value = seed;
    for (const b of root.querySelectorAll<HTMLElement>("[data-mode]")) {
      b.setAttribute("aria-checked", String(b.dataset.mode === mode));
    }
  }
};

const buildMenu = (root: HTMLElement): void => {
  if (root.dataset.ready) return;
  root.dataset.ready = "1";
  const swatch = root.querySelector<HTMLButtonElement>(".wiki-theme-swatch")!;
  const menu = root.querySelector<HTMLElement>(".wiki-theme-menu")!;

  const head = (text: string) => el("div", { class: "wiki-theme-head", role: "presentation" }, text);
  const presets = PRESETS.map((p) => {
    const b = el(
      "button",
      { type: "button", role: "menuitemradio", class: "wiki-theme-item", "data-seed": p.seed },
      el("span", { class: "dot", "aria-hidden": "true" }),
      p.name,
    );
    b.addEventListener("click", () => chooseSeed(p.seed));
    return b;
  });

  // As on the editor: the row is the menu item and shows the colour well (the current accent) on its right. Clicking
  // the row or the well opens the system colour picker, Enter or Space on the row does too, and the theme follows
  // the picker live while it is dragged (once a frame).
  const well = el("input", { type: "color", tabindex: "-1", "aria-hidden": "true", value: currentSeed() });
  let frame = 0;
  well.addEventListener("input", () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => chooseSeed(well.value.toLowerCase()));
  });
  const custom = el(
    "label",
    { class: "wiki-theme-item wiki-theme-custom", role: "menuitemradio", tabindex: "0" },
    "Custom…",
    well,
  );
  custom.addEventListener("keydown", (ev) => {
    if (ev.key !== "Enter" && ev.key !== " ") return;
    ev.preventDefault();
    well.click();
  });

  const modeBtn = (mode: Mode, text: string) => {
    const b = el("button", { type: "button", role: "menuitemradio", class: "wiki-theme-mode", "data-mode": mode }, text);
    b.addEventListener("click", () => chooseMode(mode));
    return b;
  };
  const seg = el(
    "div",
    { class: "wiki-theme-seg", role: "group", "aria-label": "Mode" },
    modeBtn("light", "Light"),
    modeBtn("dark", "Dark"),
    modeBtn("system", "System"),
  );

  menu.append(head("Accent colour"), ...presets, custom, head("Mode"), seg);

  const focusable = () => [...menu.querySelectorAll<HTMLElement>('[role="menuitemradio"]')];
  const close = () => {
    if (menu.matches(":popover-open")) menu.hidePopover();
  };
  menu.addEventListener("beforetoggle", (ev) => {
    if ((ev as ToggleEvent).newState !== "open") return;
    const r = swatch.getBoundingClientRect();
    const w = Math.min(248, window.innerWidth - 16);
    menu.style.width = `${w}px`;
    menu.style.top = `${Math.round(r.bottom + 4)}px`;
    // Under the swatch, kept on screen (on a phone it sits in the top bar's right corner).
    menu.style.left = `${Math.max(8, Math.round(Math.min(r.left, window.innerWidth - w - 8)))}px`;
  });
  menu.addEventListener("toggle", (ev) => {
    const open = (ev as ToggleEvent).newState === "open";
    swatch.setAttribute("aria-expanded", String(open));
    if (open) {
      syncMenus();
      (menu.querySelector<HTMLElement>('[aria-checked="true"]') ?? focusable()[0])?.focus();
      window.addEventListener("resize", close);
    } else {
      window.removeEventListener("resize", close);
      if (menu.contains(document.activeElement) || document.activeElement === document.body) swatch.focus();
    }
  });
  menu.addEventListener("keydown", (ev) => {
    const live = focusable();
    const at = live.indexOf(document.activeElement as HTMLElement);
    const go = (n: number) => {
      ev.preventDefault();
      live[(n + live.length) % live.length]?.focus();
    };
    if (ev.key === "ArrowDown" || ev.key === "ArrowRight") go(at + 1);
    else if (ev.key === "ArrowUp" || ev.key === "ArrowLeft") go(at < 0 ? -1 : at - 1);
    else if (ev.key === "Home") go(0);
    else if (ev.key === "End") go(live.length - 1);
    else if (ev.key === "Tab") menu.hidePopover();
  });
  swatch.addEventListener("click", () => menu.togglePopover());
};

// ── Embeds: send the wiki's theme to globe and timeline embeds (message format: the editor's
//    docs/wiki-theme.md, Flanz1/world-globe-embed). Only colours are sent; each embed checks them and keeps what its
//    URL pins. ──
const themeMessage = () => {
  const cs = getComputedStyle(document.documentElement);
  const role = (name: string) => cs.getPropertyValue(`--md-sys-color-${name}`).trim();
  return {
    type: "wge-theme",
    theme: modeShowing(),
    panel: role("surface-container-low"),
    text: role("on-surface"),
    accent: role("primary"),
  };
};

// The embeds that have asked for the theme, with their origin. Changes go only to these: a lazy embed that hasn't
// loaded yet is still about:blank, and posting to it addressed to the embed's host only logs a warning. Every embed
// asks as it loads, so none is missed.
const asked = new WeakMap<Window, string>();

const sendToEmbeds = (): void => {
  const msg = themeMessage();
  for (const f of document.querySelectorAll("iframe")) {
    const w = f.contentWindow;
    const origin = w && asked.get(w);
    if (origin) w.postMessage(msg, origin);
  }
};

// An embed asks when it loads (embeds load lazily, and pages change without a full load). The editor's hosts and any
// other frame on this page may ask, so a timeline hosted elsewhere gets the theme too.
window.addEventListener("message", (e) => {
  if (e.data?.type !== "wge-theme-request" || !e.source) return;
  const ours = [...document.querySelectorAll("iframe")].some((f) => f.contentWindow === e.source);
  if (!ours || !e.origin || e.origin === "null") return;
  asked.set(e.source as Window, e.origin);
  (e.source as Window).postMessage(themeMessage(), e.origin);
});

document.addEventListener("themechange", () => {
  paint();
  syncMenus();
  sendToEmbeds();
});

document.addEventListener("nav", () => {
  for (const root of document.querySelectorAll<HTMLElement>(".wiki-theme")) buildMenu(root);
  paint();
  syncMenus();
  sendToEmbeds();
});

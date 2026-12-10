// What both scripts need: where the choice is kept and how it is painted. No colour maths here, so the script in
// <head> stays small.

/** localStorage key: { seed, light: {property: colour}, dark: {…} }, or nothing for the default (Rosé Pine). */
export const CACHE_KEY = "wiki-accent";
/** Quartz's own key for the mode: "light" or "dark", nothing to follow the system. */
export const MODE_KEY = "theme";

export type Vars = Record<string, string>;
export interface Cache {
  seed: string;
  light: Vars;
  dark: Vars;
}

const PROP = /^--(md-sys-color|app)-[a-z-]+$/;
const HEX = /^#[0-9a-f]{6}$/;

const cleanVars = (v: unknown): Vars | null => {
  if (!v || typeof v !== "object") return null;
  const out: Vars = {};
  for (const [k, c] of Object.entries(v as Record<string, unknown>)) {
    if (PROP.test(k) && typeof c === "string" && HEX.test(c)) out[k] = c;
  }
  return Object.keys(out).length ? out : null;
};

/** The saved choice, checked: anything odd in storage counts as no choice. */
export const readCache = (raw: string | null): Cache | null => {
  try {
    const c = JSON.parse(raw ?? "null") as Partial<Cache> | null;
    if (!c || typeof c.seed !== "string" || !HEX.test(c.seed)) return null;
    const light = cleanVars(c.light);
    const dark = cleanVars(c.dark);
    return light && dark ? { seed: c.seed, light, dark } : null;
  } catch {
    return null;
  }
};

/** The mode on screen: Quartz's saved-theme once set, else what Quartz's own script would pick. */
export const modeShowing = (): "light" | "dark" => {
  const attr = document.documentElement.getAttribute("saved-theme");
  if (attr === "light" || attr === "dark") return attr;
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(MODE_KEY);
  } catch {
    /* storage blocked */
  }
  if (saved === "light" || saved === "dark") return saved;
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
};

/** Sets the roles on <html> (inline, so they win over custom.scss); with nothing, removes every override. */
export const applyVars = (vars: Vars | null): void => {
  const s = document.documentElement.style;
  for (let i = s.length - 1; i >= 0; i--) {
    const name = s[i];
    if (PROP.test(name)) s.removeProperty(name);
  }
  if (vars) for (const [k, v] of Object.entries(vars)) s.setProperty(k, v);
};

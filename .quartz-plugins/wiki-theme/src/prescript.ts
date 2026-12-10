// Runs in <head> before the page is drawn: paints the reader's saved accent colour, so the page never flashes
// Rosé Pine first. The scheme was worked out when it was picked (client.ts), so no colour maths runs here.
import { CACHE_KEY, applyVars, modeShowing, readCache } from "./shared";

try {
  const cache = readCache(localStorage.getItem(CACHE_KEY));
  if (cache) applyVars(cache[modeShowing()]);
} catch {
  // Storage blocked (private window, site data off): the default colours stay.
}

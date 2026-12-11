// Which key does what for Find on this page (find.ts). Kept apart, with no imports, so the tests can load it in Node.
//
// Ctrl+F (Cmd+F) opens the wiki's Find, from anywhere, a text field included. With Find open it goes back to Find's
// field; pressed again while that field has the focus it is left to the browser, so its own find (whole page, find
// in frames) is always two presses away. F3 and Ctrl+G (Cmd+G), with Shift for back, step through the matches and
// open Find if it is closed. Nothing here fires with Alt held.

export type FindKeyAction = "open" | "focus" | "native" | "next" | "previous" | null;

export interface FindKey {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

/**
 * @param open whether the Find bar is showing
 * @param inField whether the focus is in the Find bar's own field
 * @returns what to do; "native" and null mean leave the key alone (no preventDefault)
 */
export const findKeyAction = (ev: FindKey, open: boolean, inField: boolean): FindKeyAction => {
  if (ev.altKey) return null;
  const mod = ev.ctrlKey || ev.metaKey;
  const key = ev.key.toLowerCase();
  if (mod && !ev.shiftKey && key === "f") {
    if (!open) return "open";
    return inField ? "native" : "focus";
  }
  if (ev.key === "F3" || (mod && key === "g")) {
    if (!open) return "open";
    return ev.shiftKey ? "previous" : "next";
  }
  return null;
};

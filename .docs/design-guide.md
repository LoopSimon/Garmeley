# Design guide

How wiki.garmeley.com (Quartz, built from this vault) should look and behave. The rules the three sites share
(editor.garmeley.com, the timeline and this wiki) are in the paired core guide,
[design-core.md](https://github.com/Flanz1/world-globe-embed/blob/main/docs/design-core.md) in
`Flanz1/world-globe-embed`; the editor's and the timeline's own `docs/design-guide.md` apply it to them, as this file
applies it to the wiki, so the three sites read as one. This file keeps what is particular to the wiki (reading
sizes, the notes' layout blocks, the explorer, Find on this page, embeds in pages) and the shared values it builds
on. When a shared rule changes, change it in the core guide and here in the same round. New styles follow these
rules; the design review checks plans and PRs against them.

The site on GitHub Pages is styled by Quartz: `quartz/styles/custom.scss` and the `wiki-theme` plugin are the
source of truth for what readers see. The Obsidian snippet and `publish.css` are copies for writing and for Obsidian
Publish, kept in step separately (*Layout blocks* below).

This file lives in `.docs/`, so Obsidian and Quartz never show it (`ignorePatterns` in `quartz.config.yaml`).

## Principles
- **Calm and familiar.** The same feature has the same name, control and place everywhere, and the same as on the
  globe editor and the timeline where they have it (the sun/moon button, the focus ring, menus, dialogs).
- **Reading first.** The wiki is for reading. The page around an article stays quiet: no colour, motion or chrome that
  competes with the text, the infobox or the maps.
- **The notes don't change.** Almost every page (about 900) has a `wiki-infobox`, and some use the card grid or the
  dated list, all as raw HTML. Those class names are an interface: the redesign restyles them and never asks for a
  note to be rewritten. A new layout block gets a new class, documented in [grid-css.md](grid-css.md).
- **Always live.** Maps and timelines are embedded, never pasted in as screenshots: an embed must keep following the
  data.
- **Works at 375 px.** Nothing scrolls sideways at phone width; a wide table or button row scrolls inside itself.

## Colours and type
- Material You (M3) colour roles, built in our own CSS (never @material/web or a Quartz theme package's colours). Every
  UI colour uses a role token from the top of `quartz/styles/custom.scss`: `--md-sys-color-primary`, `on-primary`,
  `primary-container`, `on-primary-container`, `secondary(-container)`, `on-secondary(-container)`, `surface`,
  `surface-container-lowest|low|(none)|high|highest`, `on-surface`, `on-surface-variant`, `outline`, `outline-variant`,
  `inverse-surface`, `inverse-on-surface`, `error(-container)`, `on-error(-container)`, plus project roles
  `--app-warn(-container)`, `--app-on-warn(-container)`, `--app-ok`. Never hard-code a UI colour or add a `var()`
  fallback.
- The values are the globe editor's `DEFAULT_SCHEME` (`src/shared/hct.ts`, seed #d06c67): the Rosé Pine palette
  mapped onto the roles, light = Dawn, dark = main. That is the scheme every reader sees until they pick another accent
  (*Colour theme* below). When the editor's default changes, copy its values here.
- **Colour theme**: each reader can pick an accent, as on the editor. The wiki has no accounts, so the choice is kept in
  this browser only (localStorage `wiki-accent`: `{ seed, light, dark }`, the role values for both modes, made once
  with `schemeFromSeed()` from the editor's `hct.ts`, copied unchanged into the plugin). The default accent stores
  nothing. A script in `<head>` sets the stored roles inline on `<html>` before the page paints, so there is no flash
  of the default colours. Anything stored that isn't a role name and a `#rrggbb` value is ignored.
- One block in `custom.scss` maps every other colour name onto the roles, and nothing else may set them. It is set on
  `html:root`, `html:root[saved-theme]` and `body`, so it wins over Quartz's own `:root` block and over the Obsidian
  theme that the quartz-themes plugin puts on `body`:
  - Quartz's own (`--light` → `surface`, `--lightgray` → `outline-variant`, `--gray` → `on-surface-variant`,
    `--darkgray` and `--dark` → `on-surface`, `--secondary` → `primary`, `--tertiary` → `secondary`,
    `--highlight` → `secondary-container`, `--textHighlight` → `app-warn-container`);
  - Obsidian's (`--background-primary`, `--text-normal`, `--interactive-accent`, …), read by the quartz-themes plugin
    and by embeds;
  - the old Rosé Pine names (`--bg1 --bg2 --bg3 --ui1..3 --tx1..3 --ax1..3 --hl1 --color-*`) are aliases for one
    release only, so the layout classes keep working while they move over: don't use them in new rules.
- `quartz.config.yaml` `theme.colors` carries the same values under Quartz's nine names (they paint before the CSS
  loads and colour the OG images).
- Where things sit: page `surface`; the explorer drawer `surface-container-low` (no border); cards (the infobox, a
  `grid-item`, the graph, table of contents and backlinks boxes) `surface-container-low` with an `outline-variant`
  hairline; boxes inside cards (battle box headers, code blocks in a card) `surface-container-high`; floating things
  (link previews, the search dialog, the full graph) `surface-container-high`; menus `surface-container`.
  Selected/current = `secondary-container` + bold, never colour alone.
- Links are `primary` (the old `--ax1` failed AA on the light page). Underlined on hover and focus; inside prose
  always underlined at 1 px, `text-underline-offset: 0.2em`. A link to a page that doesn't exist is
  `on-surface-variant` with a dotted underline. Visited links look the same.
- `==Highlights==` and search matches are `app-warn-container` with `app-on-warn-container` text.
- Themes: light/dark follow the system; Quartz's `[saved-theme=light|dark]` on `<html>` overrides it (the sun/moon
  button, or *Mode* in the colour theme menu, kept in this browser as localStorage `theme`; *System* removes it and
  goes back to following the system).
- **Content colours are data** and are never themed: images, maps, the colours inside embeds, a colour an author wrote
  in a note's own `style`, and syntax highlighting (github-light / github-dark). Map and globe frames use `--app-map-bg`
  (#14120f) behind the embed in both themes.
- Native controls follow the accent (`accent-color: var(--md-sys-color-primary)`).
- Type: the system UI font, as on the editor and the timeline (`fontOrigin: local`, no Google Fonts); code in
  `ui-monospace`. Article text 17 px, line height 1.6, at most 72 characters a line. UI (explorer, buttons, labels,
  breadcrumbs, meta) 13–14 px weight 500; tiny hints 12 px. Page title 32 px; `h2` 24 px; `h3` 20 px; `h4` 17 px; all
  weight 600 and `on-surface`; `h5`/`h6` 14 px small caps `on-surface-variant`. Headings have no underline. Card titles
  (infobox header, a `grid-item`'s first `h3`) 16 px weight 600; dialog titles 20 px.
- Contrast WCAG AA for every on-colour pair (the editor's `tests/theme.test.ts` checks the scheme; a value changed only
  here is checked the same way before merge). Never show state by colour alone.

## Spacing and shape
- Gaps: 4 px inside a control group, 6–8 px between buttons, 10–12 px between rows, 16 px between cards. In an article:
  1 em between paragraphs, 2 em above an `h2`, 1.5 em above an `h3`.
- Gutters: 16 px at 375 px, 24 px from 600 px, 32 px from 1200 px.
- Radius: 16 px cards and link previews, 12 px nested boxes (images, embeds, code blocks, callouts, tables, the battle
  box), 8 px text fields, chips, thumbnails and menus, 28 px dialogs, buttons and the search bar are pills.
- Flat by default: cards have a hairline, not a shadow. Only floating things (link previews, menus, dialogs, the mobile
  drawer) have the M3 level-2 shadow.
- Motion is small and quick, M3 easing: things arriving decelerate (`--ease-enter`, 240 ms), things leaving accelerate
  and are quicker (`--ease-exit`, 140 ms). The search dialog's scrim fades and the dialog drops 12 px into place
  while growing from 97%; its results and preview fade in when they first appear, not on every key. Find on this page
  drops 16 px and fades in; its count settles in when it changes, and the bar gives one small shake when the text
  stops matching anything. Both are seen on the way out too. With `prefers-reduced-motion` nothing moves.

## Buttons
The wiki has few buttons: they follow the editor's rules.
- **Icon buttons** (sun/moon, reader mode, the explorer and graph buttons, copy code): 40 px (44 px on touch),
  `on-surface-variant`, with `aria-label` and `title`. State layers: hover 8%, focus and pressed 10% of the content
  colour, plus the 2 px focus ring. Quartz's own icon buttons come with an `aria-label` only; the `wiki-theme` plugin
  copies it into `title` after every page load.
- **Pressed toggles** (Reader mode) use `aria-pressed`, `secondary-container` and a tick or filled icon, never the
  primary fill. Reader mode shows a ✓ badge on its button while on. Quartz's buttons don't carry the state, so the
  `wiki-theme` plugin sets `aria-pressed` on Reader mode (from `reader-mode="on"` on `<html>`) and on sun/moon
  (pressed while dark shows) on the first load, on every toggle and after every page change.
- **Filled** (primary): one per view, only where there is an action (*Unlock* on a protected page).
- **Text**: low emphasis (*Show all*, *Collapse all* in the explorer).
- Labels: verb first, sentence case. A trailing `…` opens a dialog or menu.

## Names (use exactly these)
Wiki, page, folder, tag, infobox, *Search*, *Explorer*, *Table of contents*, *Backlinks*, *Graph view*, *Reader mode*,
*Collapse all* / *Expand all*.
- A reader sees **page**, never *note* (an Obsidian word) or *article*. A **folder** is a section of the wiki (Nation
  Entries, Bestiary); its page lists what is in it.
- Layout blocks, as authors know them: **card grid** (`grid-2x2`), **card** (`grid-item`, `grid-item-uncentered`),
  **two columns** (`dual-column-grid`), **infobox** (`wiki-infobox`), **dated list** (`timeline-list`), **battle box**
  (`battle-grid`). The class names don't change; only these words do, in [grid-css.md](grid-css.md).
- Quartz's own labels are set to these words through the locale (`locale: en-US` strings), not by hiding them in CSS.

## Touch
On `(pointer: coarse)` every control has a 44 px hit area (icon buttons, explorer rows, chips, the table of contents).
In the toolbar that is the search bar, sun/moon, Reader mode and the menu button (`custom.scss`, section 4) and the
colour theme swatch and Find buttons (the plugin's `style.css`). Link previews never open on touch.

## The page
- **Shell at 1200 px and up**: the explorer drawer on the left (280 px), the article in the middle (at most 72
  characters plus its infobox), a 300 px right rail with Graph view, Table of contents, Page of the day and Backlinks
  as cards, in that order. The drawer and rail scroll on their own and stay put.
- **800–1199 px**: no right rail; Table of contents moves to a fold under the page title (*On this page*, closed), and
  Graph view, Page of the day and Backlinks come after the article, side by side. Under 800 px each takes its own row.
- **Under 800 px**: a 56 px top bar (`surface-container`): menu button (opens the explorer as a modal drawer, Esc and
  a tap outside close it, focus is kept inside), the search bar across the spare room, *Find on this page*, sun/moon,
  the colour theme swatch. No wiki name (*Home* is the first breadcrumb) and no Reader mode. The article is full width.
- **Toolbar** (top of the drawer, under the wiki's name): the search bar, then sun/moon, the colour theme swatch and
  Reader mode. On phones it becomes the top bar above.
- **Find on this page** stands in for the browser's own find: Ctrl+F (Cmd+F) opens it on every screen size, and on
  phones an icon button in the top bar does too. The browser's find stays reachable: Ctrl+F (Cmd+F) pressed again
  while Find's field has the focus is left to the browser (the field's `title` says so).
  It is a floating search bar centred at the top of the window, as
  in Obsidian: a 56 px pill (`surface-container-high`, level-2 shadow, 560 px at most; on phones 4 px from each edge,
  over the top bar) holding a search icon, the field (*Find on this page*, 16 px so iOS doesn't zoom), the count
  (*3 of 12*, *No matches* in `error`; a status region), *Previous match*, *Next match* (disabled under two matches)
  and *Close*. The pill shows the 2 px `primary` focus ring while the field has focus. It searches the page column only, ignoring case and accents ("rugine" finds "Ruginë"), with any
  run of spaces or line breaks as one space, and skips text that isn't showing (a closed callout). Matches are
  `app-warn-container`, the current one `primary` / `on-primary` (CSS Custom Highlight API, so the page's markup is
  never changed; without it the current match is selected). The current match is scrolled to only when it is off
  screen. Keys: Enter next, Shift+Enter previous, Esc closes and returns focus; Ctrl+F (Cmd+F) opens it or goes back
  to its field, and in its field opens the browser's own find; F3 / Ctrl+G (Cmd+G) step, Shift for back (and open it
  if closed). These work from a text field too (*Keys* below). Going to another page closes it.
- **Colour theme menu**: the swatch is a 40 px round icon button showing the current `primary` as a 20 px dot
  (`aria-haspopup="menu"`, `aria-expanded`, label *Colour theme: <name>*). It opens a menu under it
  (`surface-container`, 8 px radius, level-2 shadow, a popover so Esc and a click outside close it): *Accent colour*
  with the editor's nine presets (Rosé Pine, Gold, Sea, Moss, Ember, Rose, Violet, Slate, Sand), each a
  `menuitemradio` with a dot in that preset's `primary` for the mode on screen, then *Custom…*, which works as on the
  editor: the row shows a colour well (36 × 28 px, the current accent) on its right; clicking the row or the well, or
  Enter / Space on the row, opens the system colour picker, the theme follows it live while it is dragged, and the
  menu stays open; then *Mode* as a three-part segmented control (*Light*, *Dark*, *System*). The checked item is
  `secondary-container` with a ✓. Arrows, Home and End move; focus goes to the checked item on open and back to the
  swatch on close. The wiki's name
  stays on one line and ends in "…" when there is no room.
- **Above the title**, in this order: breadcrumbs (13 px `on-surface-variant` links, `›` between, the current page
  plain text with `aria-current="page"`; one line that scrolls sideways inside itself), the page title, one meta line
  (dates and reading time, 13 px `on-surface-variant`), then the properties: `description` as a lead paragraph
  (19 px `on-surface-variant`), `aliases` as one line (*Also called* …), `tags` as chips (8 px radius,
  `outline-variant` hairline, `#` dropped). No properties table.
- **The home page** (`index.md`) has no breadcrumbs or meta line.

### In the article
- **Tables**: `outline-variant` hairlines between rows only, header row `surface-container` weight 600, numbers right
  aligned with tabular figures. Wider than the column, the table scrolls sideways in its own 12 px box.
- **Images**: 12 px radius, never tinted or shadowed. A caption is 13 px `on-surface-variant`. Every image has alt text.
- **Blockquotes**: a 3 px `outline-variant` bar on the left, text `on-surface-variant`, no box.
- **Callouts**: a 12 px box with the type's icon and title (never colour alone): note, info, abstract, quote on
  `surface-container`; tip, success, example on `secondary-container`; warning, question on `app-warn-container`;
  danger, failure, bug on `error-container`; each with its on-colour text. Foldable callouts use a chevron button with
  `aria-expanded`.
- **Folding headings and lists**: the chevron sits in the margin left of the heading, shown on hover and focus and
  always on touch; it is a button with `aria-expanded`.
- **Code**: `surface-container` block, 12 px radius, 14 px, a copy button (icon, *Copy*) at its top right.
- **Footnotes**: 13 px, after a `outline-variant` rule; the back arrows are links.

### Embeds
- Globe embeds (`editor.garmeley.com/v/<slot>/`) and timelines are iframes the full width of the article, 12 px
  radius, `--app-map-bg` behind them until they load, 480 px tall (60vh at most on phones), `loading="lazy"`,
  `allow="fullscreen"` and a `title`. An author's inline `style` on the iframe is left alone.
- Their colours follow the wiki: the page posts `{ type: "wge-theme", theme, panel, text, accent }` (`panel` =
  `surface-container-low`, `text` = `on-surface`, `accent` = `primary`) to every embed from those hosts when an embed
  asks (`wge-theme-request`), on Quartz's `themechange` event, when the reader picks an accent, and after every SPA
  navigation (`nav`). A message goes only to an embed on this page that has asked, addressed to the origin it asked
  from (every embed asks as it loads; one still loading is left alone). Message format: the editor's
  [`docs/wiki-theme.md`](https://github.com/Flanz1/world-globe-embed/blob/main/docs/wiki-theme.md).
  Order of precedence in an embed: colours pinned in its own URL win, then the live values in this message, then the
  embed's bundled palette, which is all a host that sends nothing gets.

### Around the article
- **Explorer**: folders first, then pages, sorted by name. Rows 36 px (44 on touch), a chevron and a folder icon on
  folders, indent 12 px a level with an `outline-variant` guide line. The current page is a `secondary-container`
  pill and bold, with `aria-current="page"`, and its folders open when the page loads. *Collapse all* sits at the top.
- **Search**: a pill search bar (`surface-container-high`, magnifier icon, *Search the wiki*). Ctrl+K (Cmd+K) opens
  and closes it from anywhere, a text field included; Ctrl+Shift+K (Cmd+Shift+K) opens it on tags, with `#` typed.
  Quartz's search has no `/` shortcut. Results open in a dialog (`surface-container-high`, 28 px radius, 1100 px at most
  and kept 16 px off the window's edges, full screen on phones). In the dialog the field and its results are one 12 px
  box: the field fills its top with the same corners (all four while there are no results, the top two and a
  hairline under it once results show), never a pill inside a rounded box. Each result: the title, its folder path, a two-line excerpt with the match highlighted; arrows move, Enter opens, Esc
  closes and returns focus. Tags are searched with `#`.
- **Link previews**: a card (`surface-container-high`, 16 px radius, at most 480 × 360 px) after 300 ms hover on an
  internal link, gone 150 ms after the pointer leaves both. Keyboard focus doesn't open them; touch never does.
- **Enlarged images**: click an image in an article (not one that is a link) to see it over a black 80% scrim, as large
  as the window allows 16 px off its edges but never past its own size, 12 px radius. A click on the picture zooms in
  on that spot (to its own size, 2× to 8×; drag or scroll to pan) and another click zooms back out. A click on the
  scrim, Esc or the close button (top right) puts it away. It fades and grows from 97% like the search dialog.
- **Graph view**: a card in the rail, local graph only. Nodes `outline`, the current page `primary`, visited pages
  `secondary`, links `outline-variant` at 35%, labels `on-surface-variant` 12 px. The expand button opens the global
  graph as a full-screen dialog (Esc closes). With `prefers-reduced-motion`, the layout settles without animating.
- **Table of contents**: `h2` and `h3` only, 14 px; the section in view is bold with a 2 px `primary` bar on its left.
- **Page of the day**: a card in the rail on every page that has one, with a different page every day, the same for
  every reader on the same date, changing at the reader's midnight. The page's title as a link (16 px weight 600
  `primary`, a link preview on hover), its section (the top folder) in 12 px `on-surface-variant`, then its first
  paragraph of prose (or its `description` property) in 14 px `on-surface-variant`, at most four lines. Picked from
  pages of at least 200 words (infobox included); never the home page, folder pages, protected or unlisted pages, or
  the paths in the deploy's `exclude` list (Changelog, Glossary, the ruler lists, the Pathfinder statblocks, the two
  pages marked outdated). A page
  opts out with the property `page-of-the-day: false`, or in, whatever its length, with `page-of-the-day: true`.
  To choose the page for a date, give that page the property `featured-on` with the date (`2026-12-12`, Obsidian's
  Date type) or a list of dates: on those dates it is the page of the day, whatever its length, the exclude list or
  `page-of-the-day: false` say; never on an unlisted or protected page. It shows once the vault backup has pushed and
  the site has rebuilt (a few minutes). Two pages on one date: one of them wins, and the build log says so, with any
  value that isn't a date.
- **Backlinks**: a plain list of page titles with their folder in 12 px `on-surface-variant`; empty, it says *No other
  page links here.*
- **Reader mode** fades out the drawer and the rail and keeps the article where it was on the page. They show again
  under the pointer, and while the keyboard focus is in them, so a focused control is never invisible. It is a pressed
  toggle (*Buttons*).

### Other pages
- **Folder pages**: the folder's own text first, then its sub-folders (folder icon) and its pages, one row each: title,
  the page's description on one line in `on-surface-variant`, the date on the right. No right rail.
- **Tag pages**: the same list, under the tag as a chip. No right rail.
- **Protected pages** (`password` in the properties): one centred card, 440 px at most: what it is, the password field,
  *Unlock* (filled); a wrong password says so under the field.
- **404**: *No page here* with the search bar and a link to the home page, in the `.empty` box.

## Layout blocks (the classes in the notes)
Restyled with the roles; class names, nesting and behaviour stay. Their CSS lives in `custom.scss`, which is what the
Pages site uses and the source for the table below. `.obsidian/snippets/grid.css` (so notes look right while writing)
and `publish.css` (Obsidian Publish) carry copies of these rules. Matching them is tracked separately, in
[grid-css.md](grid-css.md): a change here is done when the Pages site follows this table, and a copy that has not
caught up yet is noted there, not assumed to match.

No live page uses the battle box, so [Battlebox-example.md](Battlebox-example.md) is its test fixture: an infobox
holding a `battle-grid` with headers and both sides. `.docs/` is never built, so to check it on Quartz copy it to a
scratch page at the top of the vault for a local build and delete the copy before committing; in Obsidian, open it
with the snippet on.
| Class | Looks like |
|---|---|
| `grid-2x2`, `grid-2x4` | Two columns, 16 px gap; one column under 900 px. `grid-2x4` (only the home page uses it) is the same grid; it was never defined before, so its cards had no gaps. |
| `grid-item`, `grid-item-uncentered`, `span-*` | A card: `surface-container-low`, `outline-variant` hairline, 16 px radius, 16 px padding (12 px on phones). Images inside: full width, 12 px radius. |
| `dual-column-grid` | Two columns with a 1 px `outline-variant` rule between; stacked under 900 px with the rule between them. |
| `wiki-infobox` | A card floated right, 300 px, 16 px left margin; full width and not floated under 900 px. `wiki-header` 16 px weight 600 centred on a hairline; `wiki-row` label 13 px `on-surface-variant` left, value `on-surface` right; `wiki-hr` an `outline-variant` hairline. No shadow. |
| `timeline-list`, `timeline-item` | The date (`data-date`) in `primary`, weight 600, tabular figures, right aligned in an 80 px column. |
| `battle-grid` (no page uses it yet; fixture: [Battlebox-example.md](Battlebox-example.md)) | A 12 px box with an `outline-variant` hairline; `battle-header` rows `surface-container-high`, weight 600, centred; the two sides split by a hairline. |
- Every border in a block is `outline-variant`, never a text colour (they used `--tx3`).
- No new `!important`, except to beat a Quartz selector, with a comment saying which.

## Keys
| Key | Does |
|---|---|
| `Tab` (first on a page) | *Skip to content*: moves the focus to the article |
| Ctrl+K (Cmd+K) | Open or close *Search* |
| Ctrl+Shift+K (Cmd+Shift+K) | Open *Search* on tags (`#` typed) |
| Ctrl+F (Cmd+F) | Open *Find on this page*, or go back to its field; in its field, the browser's own find |
| `Enter`, `Shift+Enter` (in Find's field) | Next / previous match |
| F3, Ctrl+G (Cmd+G), with Shift for back | Next / previous match; open *Find on this page* if it is closed |
| `Esc` | Close the search dialog, Find on this page, the graph, the drawer or a preview |
| `↑` `↓` `Enter` | Move through and open search results |

No letter or other typing key is a shortcut on its own, so typing in a field is never taken over; the arrows, Enter
and Esc do something of the wiki's own only inside the search dialog, Find, the colour theme menu, the graph, the
drawer or a preview. The Ctrl shortcuts in this table
(Cmd on a Mac) and F3 work with the focus anywhere, a text field included: in the search field Ctrl+F opens Find on
this page, and in Find's own field it gives way to the browser's find. Nothing fires with Alt held. A new shortcut
takes a key the browser doesn't need, or leaves the browser's own action one press away, as Find does.

## States
Search has an empty state (*Search the wiki by title, text or #tag*), a loading state and a no-results state (*Nothing
matches "…"*). A broken image shows its alt text in a 12 px `surface-container` box. An embed that can't load is the
embed's own job; the wiki adds nothing around it.

## Accessibility
- One `h1` (the page title). Landmarks: navigation for the explorer (*Explorer*) and the breadcrumbs (*Breadcrumbs*),
  `main` for the article (*Page content*), and the two asides: the drawer (*Site*) and the rail (*About this
  page*; an empty rail, on folder and tag pages, is not a landmark).
- A *Skip to content* link is the first Tab stop on every page: first in `<body>`, off screen until it has the focus,
  then a pill at the top left (`surface-container-highest`, level-2 shadow, over the phone's top bar). It moves the
  focus to `main` (`tabindex="-1"`, not a Tab stop itself, no ring as it isn't a control) and scrolls the article to
  the top, below the top bar on phones.
- Quartz's markup has none of this and the wiki can't change it at build time, so the `wiki-theme` plugin
  (`src/a11y.ts`) adds the link, the landmark names and the pressed states with its script, after the first load and
  after every page change (Quartz's router patches `<body>` to the next page's markup, which drops them). It takes the
  link out before each page change, as an extra first child would make the router rebuild the whole page. With
  JavaScript off there is no skip link (nor an explorer, which Quartz also builds in the browser).
- Everything reachable by keyboard with a visible focus ring (`:focus-visible`, 2 px `primary` outline, 2 px offset),
  including the explorer, chevrons, the graph and embeds.
- Icon-only buttons have `aria-label` and `title`. `prefers-reduced-motion` turns off transitions and graph motion.

## Where the code lives
- `quartz/styles/custom.scss`: first the roles for light (`:root`, `[saved-theme=light]`) and dark
  (`[saved-theme=dark]`, and `prefers-color-scheme: dark` when nothing is saved); then Quartz's, Obsidian's and the
  old names mapped onto them; then the page components and the layout blocks. One file, because the deploy action
  copies only `custom.scss` into its Quartz checkout.
- `quartz.config.yaml`: `theme.colors` and `typography` match the roles; locale strings carry the names above.
- `.github/workflows/deploy.yml`: adds the `wiki-theme` plugin to the left toolbar (priority 32, after sun/moon,
  before Reader mode) and pins it by absolute path, as for `ignore-html-links`.
- Images: a note names the file only, `<img src="Chimera.jpg" style="…">` or `![[Chimera.jpg]]`, which both Obsidian
  and Quartz find anywhere in the vault; never a raw.githubusercontent.com link, which skips the compression. Before
  building, the deploy runs `.github/scripts/compress-images.mjs`: JPEG and WebP at quality 80, PNG to an optimised
  palette, same names and pixel sizes, in the runner's copy only (the repository keeps the originals), cached by
  each original's hash. Bump `SETTINGS` in the script to recompress everything.
- `.quartz-plugins/wiki-theme/`: the colour theme swatch and menu, the `<head>` script, the embed messages, Find
  on this page and its keys, and Skip to content, the landmark names and the pressed toggles (`src/client.ts`,
  `src/find.ts`, `src/find-keys.ts`, `src/a11y.ts`, `src/prescript.ts`, `src/shared.ts`, `src/hct.ts`,
  `src/style.css`; `node build.mjs` writes `dist/`, which is committed; tests with `node --test test/`, which also
  fail when `dist/` wasn't rebuilt). Its styles that override Quartz's (Skip to content, Reader mode's ✓, the
  toolbar's touch sizes) are in `custom.scss`, because the plugin's CSS sits in Quartz's base layer and loses to it.
- `.quartz-plugins/page-of-the-day/`: Page of the day, plain JavaScript with no build step (`dist/pick.js` which
  pages qualify, which one each date gets and the excerpt; `dist/index.js` the transformer that stores each page's
  excerpt and the emitter that writes `static/page-of-the-day.json`, the next 120 days' picks; `dist/client.js` the
  browser side; `dist/components/index.js` the card; tests with `node --test test/`). Each page carries the picks for
  the days around its build, so the card is right before the first paint; the JSON is only fetched when the site
  hasn't been built for days. The deploy adds it to the right rail (priority 40, after Table of contents, before
  Backlinks) with its `minWords` and `exclude` options, and pins it as for `ignore-html-links`. The card's styles are
  in `custom.scss`, with the rail's other cards.
- `.obsidian/snippets/grid.css` and `publish.css`: copies of the layout blocks from `custom.scss`, for Obsidian and
  Obsidian Publish; how closely they match is tracked in [grid-css.md](grid-css.md).

## Checking a UI change
Build locally (`npx quartz build --serve`) and take screenshots at 375, 768, 1024 and 1440 px in light and dark
(1024 is the 800–1199 px layout, which the other three miss), before and after, in the PR, of: the home page, a nation
entry with an infobox and card grid, the battle box fixture ([Battlebox-example.md](Battlebox-example.md), copied to
a scratch page as in *Layout blocks*), a page with a globe embed, a folder page, a tag page, a protected page and
the 404. No element wider than the screen at 375 px; touch targets 44 px on a touch screen; anything that scrolls
sideways does so inside its own box; nothing moves with reduced motion.

Walk it by keyboard as well: the first Tab shows *Skip to content* and Enter moves the focus to the article; open and
close Search (Ctrl+K) and Find (Ctrl+F, then Ctrl+F again in its field for the browser's find); toggle Reader mode and
check that its button reads as pressed (✓ and `aria-pressed`) and that a focused control in the drawer shows; follow
a link to another page without a full reload and check all of that again.

# grid.css documentation

Reference for the layout blocks (card grids, columns, infoboxes, dated lists, battle boxes) used in the Garmeley vault, and for the three stylesheets that style them. The rules and colours follow [design-guide.md](design-guide.md), section *Layout blocks*.

This file lives in `.docs/` on purpose. Obsidian ignores folders that start with a dot, so these notes never appear in the vault and cannot be selected in Obsidian Publish.

## 1. File overview

The same blocks are styled in three places. Each surface reads one file:

| Surface | File | Notes |
| --- | --- | --- |
| **Wiki on GitHub Pages** (wiki.garmeley.com, built by Quartz) | `quartz/styles/custom.scss`, section 12 "Layout blocks" | **The source of truth.** `grid.css` and `publish.css` never load here. Colours come from the `--md-sys-color-*` roles. |
| **Obsidian desktop** (while writing) | `.obsidian/snippets/grid.css` | Only if the snippet is enabled in Settings, Appearance, CSS snippets. Uses the Minimal Rosé Pine variables. |
| **Obsidian Publish** | `publish.css` (vault root) | Publish never reads `.obsidian/snippets/`. Same layout rules as `grid.css`. |

`grid.css` and `publish.css` are identical from the comment `0. LAYOUT TOKENS` onward, and the vendored Minimal block before it is the same in both. Change one, change the other. They are meant to match `custom.scss` in layout, sizes and role mapping, so compare them with the Pages rules after each edit (see section 11).

Each of `grid.css` and `publish.css` has two parts:

1. **Lines 1 to about 200: the base theme.** This is "Minimal Publish" by Steph Ango (MIT) with Rosé Pine colours, followed by a minified block of Minimal's helper classes. It is third-party code. Avoid editing it. It styles headings, tables, cards, image grids and colours for Obsidian and Publish.
2. **From the comment `0. LAYOUT TOKENS` onward: Garmeley's own layout classes.** Plain, hand-written CSS, documented below.

All the custom classes are used by writing raw HTML inside a note, for example `<div class="grid-2x2">...</div>`. The notes are the same on every surface; only the stylesheet differs.

### Where the CSS is actually loaded from, and what differs

- **Quartz** maps legacy Minimal names onto its roles. The desktop and Publish styles use local tokens (section 2) to support environments where Quartz roles are absent.
- **Obsidian and Publish** use the fallbacks, which are picked to match the roles in the default Rosé Pine palette, so cards, lines and headers look the same in light and dark. They do not follow a reader's custom accent: the wiki's accent switcher only exists in Quartz.
- `.grid-2x4` is the home page's grid; it is styled together with `.grid-2x2`.
- Layout-block styling is **not yet verified in Obsidian or Publish** after the move to roles. Treat a visible difference between surfaces as a parity bug to report, not an intended change. Use [Battlebox-example.md](Battlebox-example.md) as the local test note, since no live page uses a battle box.

## 2. Colour tokens used

The custom block does not use Minimal's `--tx3` any more. That variable is a text colour, and the design guide says every border in a block is a hairline, never a text colour. Instead, section `0. LAYOUT TOKENS` declares these on `body`, so they follow light and dark mode automatically:

| Token | Quartz role (wins when present) | Obsidian / Publish fallback | Used for |
| --- | --- | --- | --- |
| `--gl-card-bg` | `surface-container-low` | `--bg1` | Card and infobox background |
| `--gl-box-bg` | `surface-container-high` | `--ui1` | Battle box header rows |
| `--gl-line` | `outline-variant` | `--ui3` | Every border, divider and rule |
| `--gl-marker` | `outline` | `--tx3` | Bullets in cards |
| `--gl-text` | `on-surface` | `--text-normal` | Body text in blocks |
| `--gl-text-muted` | `on-surface-variant` | `--tx1` | Infobox labels |
| `--gl-accent` | `primary` | `--tx1` | Timeline dates |
| `--gl-r-card` | `--r-card` (16px) | 16px | Card and infobox corners |
| `--gl-r-box` | `--r-box` (12px) | 12px | Images, battle box |

On the wiki, dates use `primary`. Without Quartz roles, labels and dates use Minimal’s full text colour to preserve contrast. Size and weight distinguish them from body text. The `--gl-*` names are only for these two files; `custom.scss` uses `role()` directly.

## 3. Section 1: Main grid system

A two column card grid. Put `grid-item` blocks inside a `grid-2x2` (or `grid-2x4`) block.

| Class | What it does |
| --- | --- |
| `.grid-2x2`, `.grid-2x4` | The container. Two equal columns (`1fr 1fr`), 16px gap, rows at least `100px` high, `1.5em` margin above and below. Keeps `!important` on `display`, columns, gap and rows so it wins over Obsidian's own display rules. |
| `.grid-item` | A card: `--gl-card-bg` background, 1px `--gl-line` border, 16px corners, 16px padding, full height of its row. Content is **vertically centred**. |
| `.grid-item-uncentered` | Same card, but content starts at the **top**. Use it for long text next to a short card. |
| `.span-col-2` | Makes an item span both columns. Content is centred. |
| `.span-col-2-single-block` | Spans both columns, content starts at the top and stretches, 20px 24px padding, height follows the content. For one big text block. |
| `.span-row-2` | Makes an item span two rows (tall card next to two short ones). |

Example:

```html
<div class="grid-2x2">
  <div class="grid-item">
    <h3>Climate</h3>
    <p>Cold winters, short summers.</p>
  </div>
  <div class="grid-item-uncentered span-row-2">
    <h3>History</h3>
    <p>Long text here...</p>
  </div>
  <div class="grid-item">
    <h3>Capital</h3>
    <p>Aerthos</p>
  </div>
  <div class="grid-item span-col-2">
    <p>A full width card across both columns.</p>
  </div>
</div>
```

Notes:

- Images in a card are full width with 12px corners and a 12px gap below. The first `h2`, `h3` or `h4` in a card loses its top margin; `h3` is 16px.
- Combine `grid-item` (or `grid-item-uncentered`) with a span class on the same element, as in the example.
- Markdown inside HTML blocks only renders if there is a blank line after the opening tag. If bold or links show up as raw text, add blank lines around the content.

## 4. Section 2: Dual column layout (inner content)

Two columns of text inside a card with a vertical divider between them.

| Class | What it does |
| --- | --- |
| `.dual-column-grid` | Container with two equal columns (`minmax(0, 1fr)` so long words cannot stretch a column), 16px gap, full width. |
| `.dual-column-grid::after` | Draws the divider: a 1px `--gl-line` line positioned at 50% width, top to bottom. Hidden at 900px and below. |
| `.dual-column-grid > div:first-child` | Left column, gets 16px right padding and margin. |
| `.dual-column-grid > div:last-child` | Right column, gets 16px left padding. |
| `.v-center` | Helper: a full-height flex column with centred content. Put it on a column div to centre that column vertically. |

Also in this section:

- The first `h3` or `h4` inside a `.dual-column-grid` has its top margin and padding removed, so headings line up with the top of the card (cards do the same, section 3).
- `p`, `h2` and `h3` inside the dual columns have `break-inside: avoid` so printing or PDF export does not split them across pages.

Example:

```html
<div class="grid-item">
  <div class="dual-column-grid">
    <div>

### Allies
Text for the left side.

    </div>
    <div class="v-center">

### Enemies
Text for the right side.

    </div>
  </div>
</div>
```

Notes:

- The column rules target **direct child `div`s**, so each column must be a `div` that is a direct child of `.dual-column-grid`. Exactly two columns are expected.
- On narrow screens the columns stack, the vertical divider is hidden and a horizontal line is drawn under the first column (see Responsive).

## 5. Section 3: Wiki infobox and images

A Wikipedia style box that floats to the right of the page text.

| Class | What it does |
| --- | --- |
| `.wiki-infobox` | The box. Floats right, 300px wide, `--gl-card-bg` background, 1px `--gl-line` border, 16px corners, 16px padding, 14px text, **no shadow**. Sits to the right of the following text with a 24px left margin and 16px below. |
| `.wiki-infobox h4` | Centred 16px title inside the box, no top margin. |
| `.wiki-header` | Alternative title (any element): centred, 16px, weight 600, with a `--gl-line` hairline underneath. |
| `.wiki-row` | One label and value row. Flex layout: label on the left, value on the right, 16px gap, 6px between rows. |
| `.wiki-row strong` | The label: 13px, weight 500, `--gl-text-muted`. Never wraps and never shrinks. |
| `.wiki-row span`, `.wiki-row a` | The value. Takes the remaining space, right aligned, long words wrap. |
| `.wiki-hr` | A thin `--gl-line` divider inside the box (use on an `<hr class="wiki-hr">`). Fully opaque. |
| `.wiki-image` | An image that fills the width of its container, 12px corners, 12px gap below. |
| `.grid-item img`, `.grid-item-uncentered img` | Any image inside a grid card gets the same treatment as `.wiki-image`. |

Example:

```html
<div class="wiki-infobox">
  <h4>Kingdom of Aerthos</h4>
  <img class="wiki-image" src="Aerthos flag.png">
  <hr class="wiki-hr">
  <div class="wiki-row"><strong>Capital</strong><span>Aerthos</span></div>
  <div class="wiki-row"><strong>Ruler</strong><a href="#">King Aldric</a></div>
</div>

The article text starts here and wraps around the box.
```

Notes:

- Place the infobox **before** the paragraph it should sit next to. A float only affects content that comes after it.
- Values must be a `span` or an `a` that is a direct child of `.wiki-row`. Plain text without a tag is not right aligned.
- `clear: right` means two infoboxes stack vertically rather than sitting side by side.
- The box width is a fixed 300px. On screens at 900px and below it becomes full width and stops floating. Images directly in the box are capped at its width.

## 6. Section 4: General content and lists

The list rules only apply inside `.grid-item`; `.grid-item-uncentered` gets the paragraph rule but not the list rules.

| Rule | What it does |
| --- | --- |
| `.grid-item p`, `.grid-item-uncentered p` | 4px vertical margin. |
| `.grid-item ul:not(.timeline-list)` | Bullet lists get `1.2em` left padding and an 8px top margin (no negative margin). |
| `.grid-item li` | 4px space between items, `--gl-text`. |
| `.grid-item li::marker` | Bullets in `--gl-marker`. |

## 7. Section 5: Timeline

A date and event list built from `div`s instead of `ul`/`li`, because Obsidian rewrites real lists unpredictably.

| Class | What it does |
| --- | --- |
| `.timeline-list` | The container. A vertical flex column, 8px between rows, 16px margin above. |
| `.timeline-item` | One row. A two column grid: 80px for the date, the rest for the text, 16px gap, aligned on the text baseline. |
| `.timeline-item::before` | Draws the date from the row's `data-date` attribute: right aligned, weight 600, tabular figures, `--gl-accent`, never wrapping. |

Example:

```html
<div class="timeline-list">
  <div class="timeline-item" data-date="1021">The founding of Aerthos.</div>
  <div class="timeline-item" data-date="1088">The first great war begins.</div>
</div>
```

Notes:

- The date comes from `data-date`, so it is **not** selectable text and is not searchable on the published site.
- Dates wider than about 80px (for example "1021 AE" in semi-bold) overflow into the gap. If you need longer dates, raise the `80px` in `.timeline-item`.
- Do not use `<ul class="timeline-list">`. The class is excluded from the list rule in section 4 so it could in theory work, but the layout was designed for `div`s.

## 8. Section 6: Remove header underlines

Obsidian and Minimal draw a line under `h1` and `h2`. These rules remove it everywhere (`border-bottom: none !important` on `h1`, `h2` and their `.markdown-rendered` and `.markdown-preview-view` variants).

Gotcha: this rule used to be missing its closing `}` in `grid.css`, which swallowed the Battlebox and mobile rules. If that section ever stops working, check that every rule is closed.

## 9. Section 7: Battlebox

A Wikipedia style "infobox" for battles, with a header row and two sides. Present in `custom.scss`, `grid.css` and `publish.css`. No live page uses it yet.

| Class | What it does |
| --- | --- |
| `.battle-grid` | Container. Two equal columns, full width, 1px `--gl-line` border, 12px corners, clips its children to them. |
| `.battle-header` | A full width header row (`grid-column: 1 / -1`), `--gl-box-bg` background, weight 600, 13px, centred, a `--gl-line` rule below. Use for "Belligerents", "Commanders", "Strength" and so on. |
| `.battle-col-left` | Left cell: right `--gl-line` border as the divider, 8px 10px padding, 13px text. |
| `.battle-col-right` | Right cell: 8px 10px padding, 13px text. |
| `.battle-col-left ul`, `.battle-col-right ul` | Lists inside the cells lose their bullets, margin and padding. |

Example:

```html
<div class="battle-grid">
  <div class="battle-header">Belligerents</div>
  <div class="battle-col-left">Kingdom of Aerthos</div>
  <div class="battle-col-right">Jeturlund Clans</div>
  <div class="battle-header">Commanders</div>
  <div class="battle-col-left">King Aldric</div>
  <div class="battle-col-right">Jarl Sigurd</div>
</div>
```

Each header row is followed by pairs of left and right cells. Cells fill the grid left to right, so always add them in pairs.

## 10. Responsive rules (at 900px and below)

Section 8 in `grid.css` and `publish.css`; the last block of section 12 in `custom.scss`. One `@media (max-width: 900px)` block at the end of the file:

- `.grid-2x2` and `.grid-2x4` become a single column with a 12px gap.
- `.grid-item` and `.grid-item-uncentered` lose their fixed height and get 12px padding.
- `.dual-column-grid` becomes one column, the vertical divider is hidden, and the first column gets a bottom hairline instead.
- `.span-col-2`, `.span-col-2-single-block` and `.span-row-2` stop spanning (`auto`), so they take one cell.
- `.wiki-infobox` stops floating and takes the full width, with a 16px margin above and below.

The wiki shell has its own layout steps at 800 and 1200px (design-guide.md, *The page*). Layout blocks deliberately keep the single 900px switch, so between 800 and 899px the page already has no right rail while blocks are still stacked.

Not covered: `.battle-grid` stays two columns on mobile, which is normally fine for short cells; check long names at 375px.

## 11. Known problems and gotchas

1. **Unclosed rules break everything after them.** A missing `}` makes browsers with CSS nesting treat all later rules as nested inside it (this happened in section 6 and is fixed). Check with a CSS validator after editing.
2. **Keep `grid.css`, `publish.css` and `custom.scss` in sync.** Obsidian Publish only reads `publish.css`, and the Pages wiki only reads `custom.scss`. After an edit, diff the three: values in `custom.scss` are the reference, and only the colour tokens (section 2) and the `!important` flags legitimately differ.
3. **Wide `!important` use.** `.grid-2x2`, `.grid-2x4`, `.dual-column-grid` and `.span-col-2*` set `display` with `!important` (kept for Obsidian's own rules; `custom.scss` does not need it). Do not add more. A later rule cannot override them without `!important` too.
4. **Markdown in HTML.** Obsidian only renders Markdown inside an HTML block when blank lines surround it. Raw HTML works without blank lines but then lists and bold are shown literally.
5. **Fixed values.** Infobox width (300px), timeline date column (80px) and the breakpoint (900px) are hard-coded. Change them in one place each.
6. **The base theme block is a copy.** It is a vendored copy of Minimal Publish. It also contains a mismatch inherited from upstream: `--img-grid-fit` is defined but the rules read `--image-grid-fit`. Image grid variables therefore do nothing. This does not affect the custom layout classes.

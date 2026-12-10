// Makes Quartz's graph (and backlinks) count links the way Obsidian's graph does:
//
// - links written as raw HTML (<a href="…">) don't count;
// - wikilinks inside %% comments do count, although the comments stay hidden.
//
// Quartz's built-in link processing (order 60) records every <a> on a page in
// `file.data.links`, which the graph and backlinks read. This plugin works in three steps:
//
// 1. Text stage (before parsing): wikilinks inside %% comments are copied into a hidden
//    <div data-comment-links> at the end of the note, where Quartz turns them into ordinary
//    links. (Quartz drops comments while parsing, so they can't be read later.)
// 2. Markdown stage: raw HTML is still text in `html` nodes, so every opening <a> tag in it
//    gets a `data-html-link` marker. Wikilinks and Markdown links are not `html` nodes.
// 3. HTML stage, after link processing (order > 60): a page linked to only through marked
//    anchors is removed from `file.data.links`. The marker and the hidden div are then removed
//    from the page.
//
// Plain JavaScript without dependencies, so Quartz can load it without building it.

const HTML_LINK_MARKER = "data-html-link"
const COMMENT_LINKS_MARKER = "data-comment-links"
// `<a` followed by whitespace, `>` or `/` (not <abbr>, <area>, …)
const OPENING_A = /<a(?=[\s/>])/gi
// fenced code blocks, where %% is not a comment
const CODE_FENCE = /^(```|~~~)[\s\S]*?^\1/gm
const COMMENT = /%%([\s\S]*?)%%/g
// [[target]], [[target|alias]], [[target#heading]], ![[embed]] (linked, not embedded)
const WIKILINK = /!?\[\[([^\]\n]+)\]\]/g

function walk(node, visit) {
  visit(node)
  if (Array.isArray(node.children)) {
    for (const child of node.children) walk(child, visit)
  }
}

// Quartz's simplifySlug (@quartz-community/utils): `folder/index` → `folder`, `index` → `/`
function simplifySlug(slug) {
  let s = slug
  if (s === "index" || s.endsWith("/index")) s = s.slice(0, -"index".length)
  if (s.startsWith("/")) s = s.slice(1)
  return s.length === 0 ? "/" : s
}

function commentWikilinks(src) {
  const text = src.replace(CODE_FENCE, "")
  const links = []
  for (const [, body] of text.matchAll(COMMENT)) {
    for (const [, target] of body.matchAll(WIKILINK)) links.push(`[[${target}]]`)
  }
  return links
}

export default function IgnoreHtmlLinks() {
  return {
    name: "IgnoreHtmlLinks",
    textTransform(_ctx, src) {
      const links = commentWikilinks(src)
      if (links.length === 0) return src
      return `${src}\n\n<div ${COMMENT_LINKS_MARKER} hidden>\n\n${links.join(" ")}\n\n</div>\n`
    },
    markdownPlugins() {
      return [
        () => (tree) => {
          walk(tree, (node) => {
            if (node.type === "html" && typeof node.value === "string") {
              node.value = node.value.replace(OPENING_A, `<a ${HTML_LINK_MARKER}`)
            }
          })
        },
      ]
    },
    htmlPlugins() {
      return [
        () => (tree, file) => {
          const fromHtml = new Set()
          const fromMarkdown = new Set()
          walk(tree, (node) => {
            if (node.type !== "element" || node.tagName !== "a" || !node.properties) return
            const props = node.properties
            const isHtml = props.dataHtmlLink !== undefined
            delete props.dataHtmlLink
            const slug = props["data-slug"]
            if (typeof slug !== "string") return
            ;(isHtml ? fromHtml : fromMarkdown).add(simplifySlug(slug))
          })
          const links = file.data.links
          if (Array.isArray(links) && fromHtml.size > 0) {
            file.data.links = links.filter((s) => fromMarkdown.has(s) || !fromHtml.has(s))
          }
          // the comment links were only needed for file.data.links: take them off the page
          walk(tree, (node) => {
            if (!Array.isArray(node.children)) return
            node.children = node.children.filter(
              (child) =>
                !(child.type === "element" && child.properties?.dataCommentLinks !== undefined),
            )
          })
        },
      ]
    },
  }
}

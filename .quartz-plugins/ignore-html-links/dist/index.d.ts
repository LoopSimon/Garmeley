declare const IgnoreHtmlLinks: () => {
  name: string
  textTransform(ctx: unknown, src: string): string
  markdownPlugins(): unknown[]
  htmlPlugins(): unknown[]
}
export default IgnoreHtmlLinks

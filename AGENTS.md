# Agent instructions for the Garmeley wiki

This vault is published with Quartz (see `quartz.config.yaml`, `.github/workflows/` and `.docs/design-guide.md`). This file is not published (it is in `ignorePatterns`).

## Git and pull requests

- **No AI attribution, ever:** never add Claude, Anthropic or any other AI as author, co-author or contributor. No `Co-Authored-By:` trailers for an AI, no "Generated with …" lines, no AI bylines in commits, PR titles or bodies, comments or release notes. Commits are authored by the repo owner only. Delegated agents must be told this in their brief, and before any push run `git log --format=%B <base>..HEAD | grep -iE "claude|anthropic|co-authored"` and strip anything it finds.

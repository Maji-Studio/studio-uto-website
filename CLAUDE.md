## CMS content

For CMS edits, see [Editing content over MCP](README.md#editing-content-over-mcp). For live access, use the current contributor’s own credentials. Check `MCP.local.md` if present for their local setup.

## Agent skills

### Issue tracker

Issues and PRDs live as local markdown files under `.scratch/<feature>/` in this repo (no remote configured). See `docs/agents/issue-tracker.md`.

### Triage labels

Five canonical triage roles, each using its default string (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context — one `CONTEXT.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Design system

`docs/design-system.md` is the running reference for the Studio Uto design system. It covers the Figma Slides library, tokens, templates and brand rules. Read it before any Figma or styling work. Update it, including its changelog, in the same session whenever you change the Figma library or the website tokens it mirrors.

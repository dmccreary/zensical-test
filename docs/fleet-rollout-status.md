# Fleet Rollout Status

[Conversion Plan](conversion-plan.md) is the 10-repo pilot that validated
the migration process and discovered every bug class. This page tracks
the wider rollout to the remaining fleet — 130 of the 151 surveyed repos
(10 are owned by other GitHub users, not `dmccreary`, and are excluded
from autonomous migration; `zensical-test` itself and the 10 pilot repos
are already done).

Each repo is migrated by a subagent following the pilot's runbook
(`conversion-plan.md` Part B/C), working directly on the repo's own
default branch, no worktrees, no PRs. Status is tracked here in compact
form — see each row's notes for anything that deviated from the standard
checklist. A repo with no notable findings just confirms clean; one
isn't needed for every box on the checklist to be restated per repo.

## New findings during fleet rollout (not seen in the original 10-repo pilot)

- **A second `hooks:` pattern that can't run under Zensical at all:**
  not every hook is social-preview related. `ai-for-ee-research` had a
  `plugins/copy_slide_sources.py` hook that copies raw markdown slide
  source into the build for a client-side slide viewer to fetch — this
  has no Zensical equivalent (hooks are ignored wholesale) and the
  migration subagent confirmed it's a **live regression**: the two slide
  decks' raw-markdown fetch now 404s in production. Left broken per the
  author's explicit choice (not fixed, not reverted) — needs a hook-free
  reimplementation before this repo's Zensical cutover is actually safe.
  **Check for any other hook that does something other than rewriting
  social-preview tags before assuming a straight port is safe.**
- **`mkdocs-material` 9.5.43's `social` plugin has no per-page
  `social.cards` frontmatter check — only a global boolean.** Confirmed
  independently on 2 repos (`3d-printing-course`, `agents-course`): local
  `mkdocs build`/`serve` still double-emits `og:image`/`twitter:image`
  tags on image-bearing pages even with `social: {cards: false}` set.
  Does **not** affect the live site (production always builds via
  `zensical build --clean` in CI, which correctly honors the per-page
  override — confirmed empirically, single clean tag pair). A
  local-preview-only cosmetic quirk, not a blocker; don't spend time
  "fixing" it per repo.
- **Non-ASCII characters in markdown headings can break anchor-link
  slugs differently than expected.** `3d-printing-course` had two anchor
  links using an en-dash/em-dash character that doesn't survive
  python-markdown's slugify the way the dash in the link assumed — fixed
  by checking the actual generated heading `id` in the built HTML
  empirically rather than guessing at the right slug.
- The already-documented "environment protection rules" / "Found 0
  artifact(s)" deploy race (see `conversion-plan.md`) is recurring
  reliably — expect it on most repos' first post-switch deploy, same
  fix (wait, `gh run rerun`).

## Batch 1 (5 repos) — 2026-12-01

| Repo | Status | Blockers | Notes |
|---|---|---|---|
| `3d-printing-course` | ✅ Done, live | Full set (hooks, social, watch-bug, exclude_docs) | Fixed invalid YAML (unquoted colon), 2 bad anchor links (unicode dash), 4 leading-`/` paths. Surfaced the `social.cards` local-only quirk above. |
| `adding-voice-to-your-textbook` | ✅ Done, live | None (simplest repo so far) | Flagged, not fixed: no cover image exists anywhere in the repo. |
| `agents-course` | ✅ Done, live | Social plugin active, no hooks | Wired an existing-but-unwired `img/cover.png` into frontmatter (flagged as a judgment call). Surfaced the `social.cards` local-only quirk above. |
| `ai-for-ee-research` | ⚠️ Done, **live regression left open** | Full set + a second hook (slide-source copier) | **Slide decks broken in production** — see findings above. Author chose to leave as-is for now. Otherwise 261/261 parity, 53 image-path fixes, zero fabrication. |
| `ai-native-schools` | ✅ Done, live | Full set (elaborate hooks, watch-bug, exclude_docs) | Fixed another instance of the `character-sheet.md` dead-link pattern. 255/255 parity, zero other gaps. |

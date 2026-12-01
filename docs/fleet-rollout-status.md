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
- **A custom MkDocs *plugin* (installed via `setup.py` entry_points,
  registered under `plugins:` — not a `hooks:` entry at all) is another
  common way repos implemented the same social-preview override.**
  Confirmed in `algebra-1`, `bioinformatics`, `automating-instructional-design`.
  Same fix as a hooks-based override: port the logic to
  `overrides/main.html`, then delete the plugin's `.py`, its `setup.py`,
  and its `*.egg-info/` directory once verified.
- **GitHub Pages requires a paid plan for private repos.** 6 of the 130
  remaining repos are private (`bethel-ai-adoption-strategy`,
  `edu-influence-graph`, `house-maintence`, `marketing-promotion-agents`,
  `personal-financial-plan`, `pkg`). The author chose to skip all 6
  entirely for this round rather than migrate code with no way to
  deploy it. **Check repo visibility before starting a migration** —
  `gh repo view <owner>/<repo> --json visibility`.
- **A repo's `docs/` tree can be sitting on disk, fully built-looking,
  but never actually `git add`ed.** `antigravity-skills` had this —
  the real site content only existed in the working tree; a fresh CI
  checkout would have built an empty/broken site regardless of which
  tool built it. Not a Zensical bug, but worth a `git status`/`git
  ls-files` sanity check before trusting that "the repo has content" at
  all.
- **A real, unrelated git divergence can block the final push** — not
  just the already-documented "another commit landed while I worked"
  case that cleanly rebases. `atam` had actual conflicting content edits
  (the same MicroSim's metadata changed differently, locally and
  upstream) that a subagent correctly refused to force through or
  guess at. **This needs the repo owner's own content decision, not an
  agent's** — the migration work sits ready, locally committed, on top
  of it.
- **`zensical build -s` (strict) not passing clean can be a legitimate,
  acceptable outcome**, not just a regression to chase down — when the
  warnings are genuine pre-existing content gaps (a quiz question
  testing a topic the chapter never actually covers; a diagram-table
  anchor link to a heading that was never added) rather than anything
  introduced by the migration. Now confirmed 3 times (`moving-rainbow`
  in the pilot, `algebra-1`, `ai-strategy-for-education`) — document the
  gap, don't fabricate content to silence the checker.
- **A `docs/sims/` subdirectory can be a git submodule**, pointing at a
  separate repo (`ai-strategy-for-education` → `dmccreary/shared-microsims`).
  Two consequences: (1) `actions/checkout` needs `submodules: true` or
  the submodule's content is empty in CI (verified this would have
  404'd a real chunk of the site); (2) any bugs *inside* the submodule's
  own content are out of scope — fix them in that submodule's own repo,
  not from the parent.

## Batch 1 (5 repos) — 2026-12-01

| Repo | Status | Blockers | Notes |
|---|---|---|---|
| `3d-printing-course` | ✅ Done, live | Full set (hooks, social, watch-bug, exclude_docs) | Fixed invalid YAML (unquoted colon), 2 bad anchor links (unicode dash), 4 leading-`/` paths. Surfaced the `social.cards` local-only quirk above. |
| `adding-voice-to-your-textbook` | ✅ Done, live | None (simplest repo so far) | Flagged, not fixed: no cover image exists anywhere in the repo. |
| `agents-course` | ✅ Done, live | Social plugin active, no hooks | Wired an existing-but-unwired `img/cover.png` into frontmatter (flagged as a judgment call). Surfaced the `social.cards` local-only quirk above. |
| `ai-for-ee-research` | ⚠️ Done, **live regression left open** | Full set + a second hook (slide-source copier) | **Slide decks broken in production** — see findings above. Author chose to leave as-is for now. Otherwise 261/261 parity, 53 image-path fixes, zero fabrication. |
| `ai-native-schools` | ✅ Done, live | Full set (elaborate hooks, watch-bug, exclude_docs) | Fixed another instance of the `character-sheet.md` dead-link pattern. 255/255 parity, zero other gaps. |

## Batch 2 (10 repos) — 2026-12-01

| Repo | Status | Blockers | Notes |
|---|---|---|---|
| `ai-persona-testing` | ✅ Done, live | Full set (hooks, social, watch-bug, exclude_docs) | 250/250 parity, zero gaps — cleanest full-blocker repo so far. |
| `ai-racing-league` | ✅ Done, live | None (no hooks/social/sims at all) | Flagged, not fixed: no cover image anywhere. Fixed 4 dead nav targets, 5 bad anchors, 1 under-`../`'d image path, a missing trailing `/` on `site_url`. |
| `ai-strategy-for-education` | ✅ Done, live (with documented gaps) | Full set + a **git submodule** (`docs/sims/shared`) | Added `submodules: true` to checkout (verified necessary). Submodule's own bugs (image paths, missing `social: {cards: false}`) left untouched — out of scope, different repo. `zensical build -s` doesn't pass clean: 13 genuine missing-anchor content gaps, not fabricated. |
| `algebra-1` | ✅ Done, live (with documented gaps) | Custom `setup.py`-registered plugin (not `hooks:`), social, no custom_dir | 172/172 parity. Fixed 20 dead anchor links (heading text had changed); 2 of 23 anchors are genuine content gaps (quiz tests topics the chapter doesn't cover) — flagged, not fabricated, so `zensical build -s` doesn't pass clean. jpg→png cover rename for `bk-check-social-cover`. |
| `ancient-history` | ✅ Done, live | None active (a `hooks:` entry pointed at a file that never existed — previews were already broken) | Fully clean, zero gaps. Fixed 1 invalid-YAML title (unquoted colon). First working social-preview implementation this repo ever had. |
| `antigravity-skills` | ✅ Done, live | None of the usual ones, but **`docs/` had never been committed at all** | Committed the real pre-existing site content first. Replaced an old `mkdocs gh-deploy`-based `publish.yml` workflow with the standard one. Flagged, not fixed: no cover image exists. |
| `atam` | ⚠️ **Blocked — needs your decision** | Full set, all fixed and locally committed | Push rejected: a real content conflict between your unpushed local commit and an upstream commit, both editing the same MicroSim's metadata differently. Migration commit (`82515f2`) is ready on top once you resolve it yourself and push — not something an agent should guess at. |
| `automating-instructional-design` | ✅ Done, live (with 1 documented gap) | Custom `setup.py`-registered plugin, social, exclude_docs | 251/251 parity. Fixed 39 leading-`/` paths, 3 missing `social: {cards: false}`, dead chapter cross-refs, a stale nav path. Flagged, not fixed: one MicroSim has no lesson page (`docs/TODO.md` added). |
| `bethel-ai-adoption-strategy` | ⏸️ Skipped (private repo) | — | GitHub Pages needs a paid plan for private repos. Code migration was completed and pushed before this was discovered; deploy steps never run. Author chose to skip entirely for this round, along with the other 5 private repos. |
| `bioinformatics` | ✅ Done, live | Custom `setup.py`-registered plugin, exclude_docs | 190/190 parity, zero gaps. Fixed 28 dead chapter links in `faq.md` (stale working-title slugs). |

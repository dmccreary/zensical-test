# Zensical Conversion Plan: 10-Book Pilot

[Migration Steps](migration-steps.md) documents the "how" of converting a
single MkDocs site to Zensical — this page is the "which, in what order,
and how we'll know it worked" for rolling that process out across the
author's wider fleet of intelligent textbooks ("ibooks"), starting with a
10-repo pilot batch before considering a fleet-wide rollout.

A survey of every sibling repo under the author's workspace found 151
candidate ibook repositories. None of them use Zensical yet. The blockers
`migration-steps.md` calls out are already widespread across that fleet,
pre-migration:

| Blocker | Repos affected (of 151) |
|---|---|
| `hooks:` (almost always a `social_override.py`-style script) | 83 |
| `exclude_docs:` | 76 |
| Custom `plugins/`/`hooks/` directory | ~83 |
| Self-referencing `watch:` entry (the old `zensical/zensical#934` bug) | 71 |
| `pymdown-extensions` version pin | 2 |
| `navigation.tabs` active | 1 |

## Part A — Which 10, and why

Picked to deliberately exercise every migration gotcha at once, not just
the easy cases, while keeping blast radius controlled for a first batch.
All ten are owned by the author directly (nine other repos in the survey
belong to collaborators/students and are out of scope for this pilot), all
were active within the last ~100 days, and the two most extreme outliers
in the fleet (774 pages / 553 iframes) were deliberately left out of round
one.

| # | Repo | Pages/iframes | Hits | Why it's in this batch |
|---|---|---|---|---|
| 1 | `intelligent-book-template` | 29/1 | none | Zero blockers — control case. High leverage: every *new* book is cloned from this one, so fixing it fixes the default for everything created after. |
| 2 | `digital-electronics` | 86/25 | none | Second clean-path confirmation at a bit more scale, before anything with real blockers. |
| 3 | `circuit-simulator` | 23/5 | hooks, exclude_docs, custom plugins, **watch-bug** | Smallest repo carrying the self-referencing `watch:` bug — cheapest place to confirm the fix generalizes. |
| 4 | `information-systems` | 145/50 | exclude_docs, **overrides/** | Only repo in the shortlist with a custom theme override but *no* hooks/social — isolates whether `overrides/` alone migrates cleanly. |
| 5 | `beginning-electronics` | 201/115 | hooks, social, exclude_docs, overrides/, custom plugins | Full blocker set at once — the real "replace `hooks:` with an override" test. |
| 6 | `cybersecurity` | 115/92 | same full set as #5 | Independent second case of the same blockers, different content/nav shape. |
| 7 | `robot-faces` | 243/67 | hooks, social, exclude_docs, custom plugins | Full-blocker, mid-size, different domain (robotics vs. electronics) to catch anything content-shape-specific. |
| 8 | `moving-rainbow` | 324/75 | hooks, social, custom plugins | Very recently active — good currency check that nothing's drifted since `migration-steps.md` was written. |
| 9 | `learning-micropython` | 409/102 | hooks, social, exclude_docs, custom plugins | Scale + iframe-volume test without the watch bug complicating it. |
| 10 | `coding-club` | 423/164 | hooks, social, exclude_docs, custom plugins, **watch-bug** | Largest in this batch, heaviest iframe count, and the watch bug at scale (vs. `circuit-simulator`'s small case). |

This spread exercises: clean baseline (×2), the watch-bug fix at both small
and large scale, `overrides/`-only, and the full hooks+social+exclude_docs
combo (×5, varied size and domain).

## Part B — Per-repo runbook

The same Zensical conda environment is used for all 10 repos — it's a
Python env, not repo-specific, so no per-repo environment setup is needed.
For each repo, in order:

1. **Install/confirm Zensical** in the shared `zensical` env — `zensical
   build` to confirm the config at least parses.
2. **Treat an empty `site/` as a failure**, not success — always check
   `find site -name '*.html' | wc -l`, never trust exit code 0 alone.
3. **Scan `mkdocs.yml`** against the *current* gap list: unsupported
   settings are now just `remote_branch`, `remote_name`, `draft_docs`,
   `not_in_nav`, `hooks`. `exclude_docs` is no longer on that list — it
   works as of Zensical 0.1.4. Add `theme.variant: classic` if missing.
4. **Drop any `watch:` block that's just `docs` and/or `mkdocs.yml`** —
   both builders watch those natively; the block does nothing useful
   either way. Delete it rather than "fixing" it — this matters most for
   repos #3 and #10, the ones that actually hit the old bug.
5. **Diff templated output** — grep `og:`/`twitter:` meta tags out of both
   builds' `index.html`, diff them. This is the real check for every repo
   using the hooks-driven social-preview pattern.
6. **Add (or replace `hooks:` with) an `overrides/main.html`** theme
   override (copy the pattern this repo uses) in *every* repo, not just
   the ones with existing `hooks:` — books 1 and 2 had no hooks at all and
   still had zero working `og:image`/`twitter:image` tags, so "no hooks"
   does not mean "social previews already work." Delete any old
   `hooks/`-based script only after the diff in step 5 comes back clean.
   Confirm the resulting absolute image URL is clean: `site_url` already
   includes the repo name (don't repeat it in `image:`) *and* already ends
   in `/` (don't start `image:` with a leading `/`, or you get a double
   slash). Both bugs were found live in this repo's own sim pages and in
   `digital-electronics` while building this step out — "copy the
   pattern" isn't enough; also audit every existing `image:` entry in the
   repo being migrated, not just the ones added for this migration.
   **If the `social` plugin is active** (uncommented in `plugins:`, as in
   `beginning-electronics`, the first repo in the pilot where it was),
   Zensical auto-generates its own `/assets/images/social/<page>.png`
   card via post-processing that runs *after* template rendering — it
   doesn't check page-level `image:` frontmatter, so it collides with
   `overrides/main.html`'s tag on every page, producing two `og:image`
   tags with no defined winner. Fix: every page with `image:` frontmatter
   also needs `social: {cards: false}` frontmatter to suppress Zensical's
   auto-card. Check this on *every* page with `image:`, not just the
   cover — in `beginning-electronics`, 72 of 73 already had it (the
   author had already solved this), only the cover page was missing it.
7. **Replace `mkdocs gh-deploy` with GitHub Actions** — copy this repo's
   `.github/workflows/docs.yml`, enable Pages-from-Actions
   (`gh api -X POST repos/OWNER/REPO/pages -f build_type=workflow`) before
   the first push, and watch for the first-push race condition where Pages
   isn't finished enabling yet.
8. **Cut over**, but keep `mkdocs build --strict` as the permanent
   safety net — it still catches nav/link breaks Zensical doesn't flag.
9. **Add the sanctioned `hooks/mkdocs_serve_warning.py`** guard (copied
   verbatim) for the transition period, removed once MkDocs is retired.
10. **Check for invalid YAML frontmatter** — `grep -rn '^title:.*: '
    docs/` (and the same for `description:`) for an unquoted colon inside
    a scalar value. MkDocs' lenient line-based meta parser tolerates it;
    Zensical's strict YAML parser doesn't, and the failure cascades into
    "page does not exist" errors on every page linking to the one that
    failed to parse. Quote the value, don't touch anything else.
11. **Untrack any `.DS_Store` committed by mistake** — `git ls-files |
    grep -i '\.DS_Store$'`; these are almost always already in
    `.gitignore`, just never removed from the index after the fact.

**Recommended sequencing:** 1 → 2 (prove the clean path) → 3 (prove the
watch-bug fix on the small repo) → 10 (prove it at scale) → 4 (prove
`overrides/`-only) → 5, 6, 7, 8, 9 (the repeated full-blocker case, smallest
to largest).

Each of these 10 touches the deploy workflow. For this pilot the author
chose direct commits to `main` for every repo (no branches, no PRs) to
keep the process simple, adding the GitHub Actions deploy workflow
unconditionally rather than asking per repo. The one step still confirmed
per repo rather than assumed: switching that repo's GitHub Pages source
to "GitHub Actions," since it's a one-time repository-settings change
(`gh api -X PUT repos/OWNER/REPO/pages -f build_type=workflow`) rather
than a file in the diff.

## Part C — How to test each repo after migrating

1. **Build parity (automated, per repo):** `mkdocs build --strict` must
   exit clean (the authoritative check — catches nav/link breaks Zensical
   still misses) *and* `zensical build -s` must produce the same page
   count. A failure on either blocks cutover.
2. **Templated-output diff:** grep and diff `og:image`/`twitter:image`
   tags between both builds' `index.html` (and one chapter page) — catches
   hooks-to-override regressions.
3. **iframe spot-check:** for a sample MicroSim page in each repo, confirm
   the rewritten `<iframe src>` path resolves under `zensical serve`
   rather than 404ing.
4. **`exclude_docs` check** (repos #3–10): confirm the excluded scratch
   files (the `TODO.md`/`image-prompt*.md` pattern) are absent from the
   built `site/`. Also check the `exclude_docs:` block's own patterns are
   **globs (`**/TODO.md`), not a literal per-file list** —
   `beginning-electronics` listed 10 exact `image-prompt.md` paths and
   `labs/TODO.md` only, so 6 of 7 actual `TODO.md` files and
   `cover-image-prompt.md` were silently never excluded at all (the list
   just hadn't been updated as new scratch files were added). Converting
   to globs exposed a dead link in `img/mascot/character-sheet.md` that
   had been masked until then — same bug, same boilerplate text, as the
   one already fixed in `zensical-test` and `intelligent-book-template`;
   check that file specifically in every remaining repo.
5. **Social preview images (critical — test per content type, not just
   per repo):** maintaining correct `og:image`/`twitter:image` tags for
   the **cover page, MicroSims, stories, and posters** is a critical
   feature on its own, not a side effect of the hooks→override migration.
   For each content type present in the repo:
   - The page's `image:` frontmatter resolves to a URL that is not doubled
     (`https://dmccreary.github.io/<repo>/<repo>/...` is the bug — found
     and fixed in book 1's own `sims/template/` scaffold frontmatter) *and*
     has no double slash (`.../<repo>//sims/...` — caused by `image:`
     frontmatter starting with a leading `/`, since `site_url` already ends
     in one; found in this repo's own `sims/index.md` and two other sim
     pages, and in `digital-electronics`, which is why Part B now says
     `image:` must be `docs/`-relative with no leading `/`). GitHub Pages
     happens to tolerate the double slash (resolves `200` anyway), but the
     override's own `~` concatenation doesn't normalize it, so don't rely
     on that — fix the frontmatter, not the template.
   - The referenced image file actually exists in the built `site/`
     *and* returns `200` once deployed — a frontmatter path pointing at a
     real file is not the same as the image being live.
   - Cover: `docs/index.md`'s `image:` frontmatter, tested on every repo
     with `bk-check-social-cover <repo-name>` (a pre-existing house script,
     not written for this pilot) — it enforces a rule this plan didn't
     know about until book 3: **the cover page's `og:image` basename must
     be exactly `cover.png`**, not `cover.jpg` or anything else. Caught
     `intelligent-book-template` using `cover.jpg`; fixed by switching to
     an already-prepared `cover.png` in that repo's working tree.
   - MicroSims: at least one real (non-stub) sim page's `image:`
     frontmatter, tested on every repo that has one.
   - Stories / Posters: only `robot-faces`, `moving-rainbow`, and
     `learning-micropython` have real `docs/stories/`/`docs/posters/`
     content among these 10 — test those three for real, and treat the
     scaffold `stories/template/`, `posters/template/` pages added to
     `intelligent-book-template` (book 1) as the documented convention
     every other repo should follow, not a live-tested instance (same
     status as `sims/template/` already was).
6. **CI check:** after pushing, the Pages-from-Actions workflow run must
   go green, then the deployed Pages preview URL must return `200`.
7. **One real visual pass per repo:** homepage, one chapter with
   MicroSims, and (if present) a story/poster/glossary/FAQ — not just HTTP
   status checks.

Steps 1–5 are candidates for one reusable `scripts/check-zensical-parity.sh`
script that any repo being migrated — in this pilot or a later, wider
rollout — can run as an objective pass/fail gate before flipping its CI
workflow over to `zensical build`.

## Status

Each repo is migrated with a direct commit to `main` (no branches, no
PRs — these are personal repos, not team codebases needing PR review).

- ✅ **Done — `intelligent-book-template`** (2026-12-01): nav fixed (two
  stale "GenAI Prompts" entries pointed at prompt files that were never
  created, pre-existing and unrelated to Zensical), `theme.variant:
  classic` added, `hooks/mkdocs_serve_warning.py` added,
  `.github/workflows/docs.yml` added, GitHub Pages source switched to
  "GitHub Actions," deploy verified green and live site spot-checked.
  Social preview images (a critical feature on their own — see Part C
  item 5) did not work at all before this migration: no `overrides/`,
  the `social` plugin commented out, zero `og:image`/`twitter:image` tags
  anywhere. Built `overrides/main.html` (ported from this repo), wired
  `theme.custom_dir: overrides`, gave the cover page (`docs/index.md`)
  real `image:` frontmatter pointing at the existing `img/cover.jpg`
  (verified live, `200`), and added `docs/stories/template/` and
  `docs/posters/template/` scaffold pages — mirroring the existing
  `docs/sims/template/` pattern — so the template now documents the
  correct `image:` convention for all four content types (cover,
  MicroSim, story, poster) for every future book cloned from it.
  **Follow-up:** `cover.jpg` was later switched to `cover.png` once book 3
  surfaced the `bk-check-social-cover` basename rule (see below). Also
  caught and fixed a real bug while wiring this up: the `sims/template/`
  scaffold's placeholder `image:` path doubled the repo name
  (`intelligent-book-template/sims/...` on top of `site_url` already
  containing it), which would have produced a broken image URL in any
  book that copied the placeholder literally.
- ✅ **Done — `digital-electronics`** (2026-12-01): zero-blocker case
  confirmed clean at 96 pages (vs. 27 for the template). Same `variant:
  classic` / hook / Actions-workflow / Pages-switch treatment. Also fixed
  one pre-existing (non-Zensical) broken link: the `sims/template/`
  scaffold page referenced a placeholder `./image.png` that was never
  added; removed the dead reference rather than fabricate an asset.
  **Follow-up pass completed:** added `overrides/main.html`, and fixed a
  leading-`/` bug in 5 sim pages' `image:` frontmatter that produced
  double-slash URLs. Cover and 2 of 5 sims (the ones with real image
  files) verified live with correct tags and `200` images. 3 of 5 sims
  have correct `image:` frontmatter pointing at files that don't exist
  yet (`binary-place-value`, `decimal-to-binary-stepper`,
  `single-logic-gate`) — a real, pre-existing content gap, not fabricated
  or fixed, flagged for the author to add real screenshots.
- ✅ **Done — `circuit-simulator`** (2026-12-01): first repo in the pilot
  that actually had the self-referencing `watch:` bug (removed the whole
  `watch:` block, not just the bad entry) *and* a real pre-existing
  `hooks:`-based social preview script (`plugins/social_override.py`).
  Ported it faithfully to `overrides/main.html` (its own docstring said
  "no site-wide default" despite a stale `mkdocs.yml` comment claiming
  one — verified against the actual code, not the comment), deleted the
  old hook, confirmed with `bk-check-social-cover circuit-simulator` that
  it passes clean. Fixed one leading-`/` `image:` entry
  (`sims/simulator-architecture/`). 26/26 page parity, `exclude_docs`
  confirmed still working.
- ✅ **Done — `information-systems`** (2026-12-01): first repo already
  using `theme.custom_dir: overrides` (for a custom `404.html`) but no
  social-preview mechanism — confirmed adding `overrides/main.html`
  alongside an existing override file works fine. **Found the worst
  image-frontmatter gap in the pilot so far:** of 44 `image:` entries, 42
  had a leading `/` (including the cover page, which *also* doubled the
  repo name — both bugs stacked on one line), one was missing its
  `sims/<id>/` path prefix entirely, and **39 of 44 point at PNG files
  that don't exist at all** — only the cover, one mascot-test page, and 3
  sims have real images. Fixed every path bug; left the 39 missing files
  as a flagged, un-fabricated content gap. Also fixed 3 pre-existing
  (non-Zensical) dead links: a stale top-level "References" nav entry
  with no file (removed), and two cross-references pointing at renamed
  chapter/sim directories. 188/188 page parity; `bk-check-social-cover`
  passes.
- ✅ **Done — `beginning-electronics`** (2026-12-01): full blocker set at
  real scale (268 pages) — first repo with the `social` plugin actually
  active, which **discovered the duplicate-`og:image`-tag bug** (Part B
  item 6) and confirmed the fix (`social: {cards: false}` frontmatter,
  already present on 72 of 73 pages, added to the 1 missing one). Also
  **discovered the `exclude_docs`-uses-literal-paths-not-globs bug** (Part
  C item 4), converting to globs exposed the same `character-sheet.md`
  dead link already fixed in books 1-and-this-repo's-predecessor. Fixed
  72 leading-`/` `image:` entries; left 1 missing image file flagged.
  268/268 page parity; `bk-check-social-cover` passes; single, correct
  `og:image`/`twitter:image` pair confirmed live on cover and a real sim.
- ⬜ Not started: `cybersecurity`, `robot-faces`, `moving-rainbow`,
  `learning-micropython`, `coding-club`. Each of these now gets the
  `overrides/main.html` social-preview step, the `social: {cards: false}`
  check if the `social` plugin is active, the `exclude_docs` glob check,
  and a full `image:` frontmatter path/existence sweep, audited against
  `bk-check-social-cover`, as standard parts of the runbook (Part B item
  6), not follow-ups.
- ✅ **Done — `cybersecurity`** (2026-12-01): second repo with an active
  `social` plugin, confirming book 5's fix generalizes — this repo's old
  hook used a *different* technique (regex-replacing the plugin's
  auto-generated tag in post-processing) that a Jinja override can't
  replicate, so the port is `social: {cards: false}` frontmatter either
  way. 74 of 76 pages already had it; same 2 pages missed as in book 5
  (cover, `sims/index.md`) — a recurring pattern worth expecting in the
  remaining repos too. `exclude_docs` already used globs here, no fix
  needed. Fixed 74 leading-`/` entries; 1 missing image file flagged.
  Also fixed one unrelated pre-existing dead nav entry (stale
  "References," same pattern as book 4). 188/188 parity;
  `bk-check-social-cover` passes.
- ✅ **Done — `robot-faces`** (2026-12-01): first repo with real
  `docs/stories/` content to test for real. `exclude_docs` converted to
  globs (no gap existed yet, but future-proofed anyway). `social:
  {cards: false}` missing from the same "cover + one other special page"
  pattern as books 5-6 (here: `learning-graph/mascot-test.md`). Fixed 56
  leading-`/` `image:` entries; all referenced files exist (no gap this
  time). **Found a new, significant bug class: invalid YAML
  frontmatter.** 5 pages had an unquoted `title:` containing a colon
  (e.g. `title: MicroPython Fundamentals II: Functions & the FrameBuf
  Module`) — valid under MkDocs' lenient line-based meta parser, a hard
  parse error under Zensical's strict YAML parser. The failure cascades:
  every page that fails to parse also fails to register, so every other
  page linking to it reports "page does not exist" — 95 reported issues
  traced back to just 5 root causes. **Add this to the per-repo audit:
  grep for `^(title|description):.*: ` (colon-space inside an unquoted
  scalar) and quote any match.** Also created a genuinely missing
  `kits/index.md` landing page (mechanically assembled from 3 real
  sub-pages already in nav — not fabricated), and untracked a `.DS_Store`
  that had been accidentally committed despite being gitignored.
  291/291 parity; `bk-check-social-cover` passes; a real story page
  confirmed correct.
- ✅ **Done — `moving-rainbow`** (2026-12-01): default branch is
  `master`, not `main` — Actions workflow trigger adjusted accordingly.
  First repo where `custom_dir` was already named something other than
  `overrides` (`theme`) — added `main.html` into the existing directory
  rather than introduce a second, conflicting one. First repo with a
  `watch:` block genuinely worth keeping (watches `src/kits/*` source
  directories outside `docs/`, not just `docs`/`mkdocs.yml`). Real
  `docs/stories/` content confirmed working; `docs/posters/` turned out
  to be only an empty listing page, no individual posters yet — Part A's
  survey was premature on this one point.
  **`exclude_docs:` didn't exist at all** (a new gap variant, not stale
  paths — just entirely absent) despite real scratch files on disk; added
  it. Broadened the glob to `**/*image-prompt*.md` (substring, not
  prefix-only) after finding `mascot-image-prompts.md`, which the
  prefix-only glob missed — **update the standard glob list
  fleet-wide to `**/*image-prompt*.md` / `**/*cover-prompt*.md`
  (substring match) from here on**, not the prefix-anchored version used
  in books 1-7. Excluded one stale, unlinked auto-generated report
  (`chapter-metrics.md`, cross-referencing a chapter structure that no
  longer exists) rather than hand-patch 4 dead cross-references in it.
  5 pages (not the usual 2) were missing `social: {cards: false}`; one
  had `image:` pointing at a `.html` file instead of a real image —
  removed that broken frontmatter entirely rather than invent an asset.
  **New finding: `mkdocs build --strict` has false positives** on
  markdown images using `pymdownx.attr_list` syntax one level into a
  `use_directory_urls`-expanded path — verified empirically (actual
  rendered path resolves, target file exists) on 8 warnings across 2
  pages; Zensical's own build has no such bug. Left as documented, not
  "fixed." Also 4 genuine pre-existing content gaps (1 missing image, 3
  missing `.py` source files) left flagged, not fabricated. Created 2
  missing nav targets mechanically (a "List of Sign Kits" listing and an
  honest one-line placeholder for a completely empty kit directory).
  364/364 `zensical`/non-strict-`mkdocs` parity; `mkdocs build --strict`
  does **not** pass clean here, for the documented pre-existing reasons
  above — the first repo in the pilot where that's true.
- ✅ **Done — `learning-micropython`** (2026-12-01): has both real
  `docs/stories/` and `docs/posters/` content. `custom_dir` was
  commented out (inactive) — enabled fresh as `overrides/`, the standard
  name, rather than reviving `theme` (book 8's name). `exclude_docs`
  converted to the substring-match globs from book 8's lesson, catching 3
  nested `TODO.md` files and an `infographic-image-prompts.md` variant a
  literal list had missed.
  **Caught and corrected a bug in my own audit process**: the grep
  command used since book 7 to check for invalid YAML frontmatter
  (`grep -rln PATTERN docs/ | grep -v '"'`) is broken — piping `grep -l`
  filenames through `grep -v '"'` checks the *filename* for a quote
  character, never the matched line's content, so it never actually
  filtered anything. It happened not to matter for book 7 (all 5 real
  matches were genuinely unquoted), but retroactively re-checked books
  1-8 with real YAML parsing (`python3 -c "import yaml; ..."`) to be
  sure — confirmed 0 missed issues. **Use the Python/yaml check, not
  grep, for this going forward.**
  Found and fixed 10 pre-existing (non-Zensical) broken links, most
  traced to one earlier content move (`docs/prompts/` →
  `docs/teachers-guide/prompts/`, with 4 site-wide references and 2 of
  the moved page's own outbound links never updated), plus 2 other
  under-`../`'d links, 2 stale nav entries (one a literal space inside a
  filename), and one dead anchor re-pointed at a real cross-reference.
  Found but did not fabricate: a story with full prose and 13 written
  image *prompts* but zero of the actual images ever generated — the
  most-written, least-illustrated story in the pilot.
  **Mid-migration, a push was rejected** — new commits had landed on
  `origin/main` (real content: new I2C MicroSims) while working locally.
  Checked for file-level overlap before doing anything (only `mkdocs.yml`
  overlapped, in an unrelated nav section), then `git rebase origin/main`
  cleanly, re-verified both builds, and pushed — never force-pushed, no
  work lost on either side. 469/469 `zensical`/non-strict-`mkdocs`
  parity after the rebase; `mkdocs build --strict` has the one documented
  pre-existing gap (the unillustrated story) and nothing else.
- ✅ **Done — `coding-club`** (2026-12-01): the last repo, and the
  largest (627 pages). Second real self-referencing `watch:` bug case
  (removed the whole block, as always). `social: {cards: false}` was
  missing from essentially the entire book (189 of 211 `image:`-bearing
  pages) — fixed with a small Python script rather than by hand, then
  re-verified with real YAML parsing (not the book-7 grep). That bulk
  edit surfaced 2 pre-existing, unrelated invalid-YAML files:
  `title: "1.2" Smartwatch Kit"` — an unescaped literal `"` (inch mark)
  inside a double-quoted string, terminating it early. **A third
  invalid-frontmatter pattern for the checklist**: switch to single
  quotes rather than escaping, when a title/description itself contains
  a double quote. Fixed 24 leading-`/` entries, one stacked with the
  doubled-repo-name bug on the same line. 1 real missing image file
  (the same `sims/index-screen-image.png` pattern seen in 3 other
  repos). **The only repo in the pilot besides the template to pass
  626/626 on both `zensical build -s` and `mkdocs build --strict` with
  zero caveats.**

### Pilot complete: 10/10 repos migrated, verified live, and documented.

All ten repos listed in Part A are done. Every bug class found along the
way is now folded into the Part B/C checklists above for use on the
wider 151-repo fleet, not just this batch:
- Doubled-repo-name and leading-`/` bugs in `image:` frontmatter
  (sometimes combined on one line).
- `exclude_docs:` written as a literal per-file list (or missing
  entirely) instead of globs — and the glob itself needs to be
  substring-match (`**/*image-prompt*.md`), not prefix-anchored.
- The `social` plugin, when active, needs `social: {cards: false}`
  frontmatter on every page with `image:`, or it silently double-emits
  `og:image` tags.
- Invalid YAML frontmatter: an unquoted colon, or an unescaped literal
  `"` inside a double-quoted string — both tolerated by MkDocs' lenient
  parser, both hard failures under Zensical's strict one, and both
  cascade into unrelated "page does not exist" errors on every page that
  links to the one that failed to parse. Verify with real YAML parsing
  (`python3 -c "import yaml; ..."`), not grep.
- `mkdocs build --strict` itself has a false-positive class (attr_list
  images one level into a `use_directory_urls` path) — verify
  empirically (does the rendered path resolve? does the target file
  exist?) before trusting either builder's checker as gospel.
- Tracked `.DS_Store` files, usually already gitignored but never
  removed from the index.
- Always `git stash push -u` before touching a repo with pre-existing
  uncommitted work, and check for a mid-session upstream push
  (`git fetch` + file-overlap check) before the final `git push` —
  never force-push.

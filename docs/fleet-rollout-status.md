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

<iframe src="sims/zensical-migration-status-chart/main.html" height="304px" width="100%" scrolling="no"></iframe>

[View the chart fullscreen](sims/zensical-migration-status-chart/index.md)

**"Open Issues" vs. "Conversion Failed"**: every repo in both bars migrated
and deployed successfully — the distinction is what kind of thing got
flagged. "Open Issues" (42 repos) is a genuine pre-existing content gap
(missing image, broken cross-reference, dropped third-party plugin) that
was never fabricated to "fix" — nothing that used to work stopped working.
"Conversion Failed" is the narrower, more serious case: a previously-
working feature actually broken in production because it depended on a
`hooks:` entry Zensical doesn't run, with no equivalent — confirmed live,
not just theoretical. **All 3 repos that were ever in this bucket have
since been fixed (2026-12-02), so it now reads zero:**

| Repo | What broke | Fix |
|---|---|---|
| `ai-for-ee-research` | MicroSims deck's slide viewer — `plugins/copy_slide_sources.py` copied slide source into the build; Zensical doesn't run `hooks:`. Confirmed 404 live. (Its Static Overview deck's matching 404 was real but harmless — nothing live ever requested that URL, since that deck embeds an already-static `slides.html` instead.) | Renamed the deck's source `slides.md` → `slides.txt`. Both builders copy any non-`.md` file under `docs/` verbatim, since only `.md` gets rendered into pages — no hook needed. `docs/TODO.md` removed (its one tracked item was the whole file). |
| `intelligent-textbooks` | Same slide-viewer pattern, across all 5 of its decks. Confirmed 404 live. | Each deck's `index.md` doubles as both its rendered page and the viewer's fetch target (unlike `ai-for-ee-research`'s dedicated `slides.md`), so a plain rename wasn't an option. Committed a `slides.txt` mirror of each deck's `index.md` instead, and pointed all 5 `?input=` links at the mirror. One real tradeoff: the mirror isn't auto-synced — editing a deck's content means re-copying `index.md` over its `slides.txt` before publishing. |
| `microsims` | 232 legacy `/sims/<name>/` redirect pages (`plugins/legacy_sims_redirects.py`, an `on_post_build` hook) no longer generated — old bookmarks/iframe embeds 404'd. | Ran the hook one last time under `mkdocs build` to generate its 232 pages as ground truth, then froze that exact output as 232 committed static files under `docs/sims/<name>/...` instead of generating them at build time. Verified byte-for-byte identical to a fresh no-hook build under both builders, and live in a real browser (both redirect variants, with query-string/`#fragment` preservation). Same tradeoff as above: a future MicroSim move to `microsims-old/` needs the hook's logic (restorable from git history) re-run once more. |

All three were verified end-to-end before being marked fixed: locally
with both builders, and live in production with a real browser pass (not
just an HTTP status check). `intelligent-textbooks` and `microsims` each
still have *other*, unrelated pre-existing content gaps documented in
their own `docs/TODO.md` (missing images, orphaned pages, pre-existing
`--strict` warnings), which is why they moved to "Open Issues" rather
than "No Errors" once their actual regression was fixed — only
`ai-for-ee-research` had nothing else left to track, so its `docs/TODO.md`
was removed entirely.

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
- **Two source files can resolve to the same output path under
  `use_directory_urls`, and the two builders disagree on what to do about
  it.** `circuits` had both `docs/faq.md` and `docs/faq/index.md`
  building to `faq/index.html`. MkDocs silently let one clobber the
  other with **no warning at all** (even under `--strict`); Zensical
  raises a hard `RuntimeError: ... has multiple owners` and refuses to
  build. Fix: rename one file to a distinct slug (keep the nav label if
  the rename is cosmetic) and re-point any incoming links. Worth an
  explicit check (`find docs -name index.md` vs. sibling `same-name.md`
  files) on any repo that fails `zensical build` with this error.
- **A `hooks:` entry can regenerate a file a live page depends on, not
  just social-preview tags** — a second instance of the pattern first
  seen in `ai-for-ee-research`. `book-dashboard`'s
  `sync_books_manifest.py` hook rebuilds `docs/book-data/books.json` (fed
  live to the dashboard's book-selector) from per-book status files on
  every `mkdocs build`; Zensical runs no `hooks:` at all. Not yet a live
  regression (the committed JSON was already in sync at migration time),
  but it will silently go stale the next time a book-data file changes
  without someone also running `mkdocs build` first. Same treatment as
  the slide-copier case: document in `docs/TODO.md`, leave the decision
  to the author rather than guessing at a hook-free reimplementation.
- **A real MicroSim page can exist on disk, fully built, and simply never
  have been added to `nav:`** — not just a stray prompt/scratch file.
  `chemistry` had 6 such pages (one fully built with a real screenshot).
  Unlike a scratch file, this is reachable, working content a reader
  would want — added all 6 to `nav:` in alphabetical position rather than
  just flagging it, since doing so is a safe, mechanical nav fix (not new
  content authoring).
- **A repo can be stuck mid an unresolved `git merge` before a migration
  subagent even starts** — a step further than the already-documented
  "real git divergence blocks the push" case (`atam`). `computer-science`
  had live `<<<<<<<` conflict markers in 5 files and a dangling
  `.git/MERGE_HEAD` from months earlier. The subagent correctly treated
  this as the existing stop condition applied preemptively: it did not
  `git stash` (unsafe on a conflicted merge), did not `git merge --abort`
  (would discard already-staged new content), and touched nothing at all
  — not even the mkdocs.yml inventory step. **Check `git status --short -b`
  for `UU`/`AA` conflict markers, not just ahead/behind counts, before
  assuming a repo is in a stash-and-proceed state.**
- **A missing `sims/<id>/` path prefix is a distinct `image:` frontmatter
  bug from the already-documented leading-`/` and doubled-repo-name
  cases** — `conversational-ai` had 45 pages where `image:` was a bare
  filename (`rag-microsim.png`) with no path at all, resolving to a
  nonexistent site-root URL under both the old plugin and the new
  override. Same audit step, one more pattern to check for.
- **The `faq.md`/`faq/index.md`-style output-path collision (see above)
  has a second valid fix**: rename one file (`circuits`), *or* exclude
  one of the two from the site build via `exclude_docs` while keeping it
  in the repo, when the colliding file is real non-site content someone
  still wants (`clocks-and-watches` had a kit's GitHub-browsing
  `README.md` collide with its real `index.md` page — excluded the
  README from the build rather than deleting or renaming it).
- **Don't broaden `exclude_docs` globs blindly** — `digital-citizenship`
  has a genuine, nav-linked page at `docs/prompts/cover-prompt.md` (the
  AI image prompt for the cover, shown to readers) that would have been
  silently deleted from the build by the fleet-standard
  `**/*cover-prompt*.md` glob used in every other repo. The subagent
  caught this before applying it and left that one pattern out for this
  repo only. **Check what a broadened glob would actually match before
  applying it everywhere, even when the pattern worked cleanly on 20+
  other repos.**
- **Pre-existing mid-merge repos are not rare**: 3 more surfaced in
  batches 4-5 alone (`computer-science`, `ethics-course`,
  `economics-course`), all with the same signature — a dangling
  `.git/MERGE_HEAD` dated around early October, live `<<<<<<<` markers
  in 1-5 files, tens of commits diverged each way. Given how many showed
  up in quick succession, this may be the aftermath of one earlier bulk
  operation across several repos rather than unrelated incidents — worth
  the author checking whether these share a common cause. Every one was
  correctly left untouched per the existing stop condition.
- **A third-party plugin beyond the social-preview case can be silently
  dropped by Zensical, with a real (not cosmetic) feature loss.**
  `fft-benchmarking` had `plugins: - graph`
  (`mkdocs-network-graph-plugin`, a real header-button whole-site
  network-graph viewer) — Zensical ignores all third-party plugins
  silently: clean build, no error, but no graph button/assets either.
  Dan's call: **this class of regression is not a blocker** — flag it in
  `docs/TODO.md` as usual, don't chase a fix, don't hold up a batch over
  it (the graph feature isn't critical to a site's core functionality).
- **A third-party `exclude` plugin (glob-based scratch-file hiding, not
  native `exclude_docs:`) also works correctly under Zensical 0.1.4** —
  confirmed via an A/B page-count test on `ecology` (269 with it active
  vs. 276 without, all 7 scratch files correctly absent either way). Left
  as-is; no conversion to native `exclude_docs:` needed.
- **A new iframe-rewrite gotcha variant**: the already-documented
  "MkDocs doesn't rewrite relative `<iframe src>` paths, Zensical does"
  bug isn't limited to true top-level pages. `english-language-arts` had
  a flat (non-`index.md`) file nested below the docs root with one
  redundant `../` baked into its iframe path — MkDocs' lack of rewriting
  happened to render it correctly anyway (masking the bug), but
  Zensical's rewrite would have added yet another level on top,
  producing a broken URL in production. Confirmed via side-by-side
  rebuilds plus RFC 3986 URL-resolution math before fixing — the fix also
  happened to be exactly what `mkdocs build --strict`'s own "did you
  mean" suggestion already pointed at.
- **A more severe git blocker than a normal diverged push or mid-merge:
  completely disjoint histories.** `genai-arch-patterns`'s local `main`
  and `origin/main` share **no common ancestor at all** (different
  "Initial commit" hashes, 75 vs. 72 unrelated commits each), even
  though the actual file trees are nearly identical. `git rebase` isn't
  a meaningful operation with no merge-base — the subagent correctly
  left the migration committed locally and did not force-push or guess.
  **This needs the author's own decision** (which history is canonical;
  likely a deliberate force-push or an `--allow-unrelated-histories`
  merge) before it can reach GitHub — now 4 repos parked on real git
  problems of one kind or another (`atam`, `computer-science`,
  `economics-course`, `genai-arch-patterns`).
- **A fourth social-override delivery mechanism**: an *editable pip
  install* whose package pointed at a **different repo's** plugin file
  on disk (`geometry-course`'s `social_override` package resolved to
  `economics-course`'s `plugins/social_override.py`) — a leftover from
  local dev setup, not `hooks:`, not a `setup.py` entry_point registered
  in the same repo. Same fix: port the logic (read the referenced file,
  wherever it actually lives) to `overrides/main.html`.
- **A `.cache/` directory (the `social` plugin's own build cache) can
  get accidentally committed** — seen in `graph-data-modeling-course`
  (143 files, 35MB, a full font set) and `genai-arch-patterns` (166
  files). Untrack it and add `.cache` to `.gitignore`; check for this
  alongside the existing `.DS_Store` check.
- **A merge can look fully resolved (clean `git status`, no
  `MERGE_HEAD`) while still having literal `<<<<<<<` conflict markers
  committed inside a file** — a human resolution mistake baked into a
  successful commit, not a live git state. `ethics-course` had this in
  `docs/sims/ai-fairness-tradeoffs/metadata.json` after Dan resolved its
  earlier mid-merge blocker himself. Caught because the invalid JSON
  broke parsing; fixed by tracing `git log` on that file to find what
  the real intended resolution already was in a later commit, not by
  guessing. **Worth a `git log --all -p <file>` sanity check on any
  repo that was just manually unblocked from a merge conflict.**
- **Popping a stash can itself produce a real merge conflict**, when the
  author's own uncommitted WIP touches the same file the migration
  edited. `glo-coding-club`'s stashed WIP had independently changed
  `mkdocs.yml` (theme logo, a new nav section) while the migration
  added `theme.variant`/`custom_dir`. Resolved by keeping both sides;
  left the merged result uncommitted in the working tree exactly as WIP
  should be — never commit someone else's in-progress work as part of
  the migration commit.
- **A local commit can mistakenly carry an unrelated repo's edit into
  this repo's `mkdocs.yml`.** `how-to-gas-up-the-snowblower` had 2 local
  commits that had applied a different repo's `claude-skills`→
  `ibook-skills` rename onto this repo, overwriting its real
  `site_name`/`site_url`/`repo_url`. Confirmed as an error (not a
  legitimate edit) by checking the common ancestor and comparing against
  origin's own independent fix, then fixed via rebase rather than
  guessing which value was "right" from inspection alone.
- **The silently-dropped-third-party-plugin pattern isn't limited to the
  network-graph case** — `hydroponics` had the same thing happen to
  `glightbox` (image lightbox): the `<a class="glightbox">` markup still
  renders under Zensical, but the JS/CSS bundle is missing, so clicking
  an image opens the raw file instead of an overlay. Same standing
  call: not a blocker, flag in `docs/TODO.md`, don't chase a fix.
- **A new `exclude_docs` variant**: a scratch file can be `TODO.txt`,
  not just `TODO.md` (`intro-to-physics-course`) — check for both
  extensions.
- **The iframe-rewrite gotcha has a mirror-image failure mode.** Every
  prior instance was "author didn't compensate for Zensical's rewrite
  and it broke." `it-management-graph` and `learning-graphs` both had
  the opposite: the author had *already* hand-adjusted a flat page's
  relative iframe path to compensate for MkDocs' lack of rewriting —
  correct under MkDocs, but Zensical's own rewrite then double-adjusts
  it into a broken URL. Fix is the same shape (correct the path), but
  check both directions, not just "missing adjustment." Verify with
  real URL resolution (`urllib.parse.urljoin` against the live site
  prefix) rather than trusting a local file-existence check, which can
  give a false pass.
- **A repo can commit its own `site/` build output directly to `main`**
  instead of deploying from a separate `gh-pages` branch
  (`lambda-graph-visualization`) — explains otherwise-mysterious
  permanent uncommitted diffs on every `git status`. Pre-existing, out
  of migration scope, left alone.
- **The local checkout can be on a feature branch, not the repo's HEAD
  branch, with real unmerged work ahead of it.** `ir-textbook`'s
  checkout was on `add-feature-checklist` (7 commits ahead of `main`).
  The subagent correctly did the migration on `main` only (per the hard
  constraint to always target the HEAD branch), leaving the feature
  branch untouched — **that branch still needs the author to merge or
  rebase it separately**; it does not include the migration yet.
- **An output-path collision (the `faq.md`/`index.md` class) can already
  be silently broken under plain MkDocs, not just newly hard-erroring
  under Zensical.** `ir-textbook`'s `docs/glossary-app.md` had been
  silently clobbering the site's own real interactive-glossary Vue app
  this whole time — verified empirically pre-migration. Worth checking
  whether a "new" Zensical collision error is actually exposing an
  existing, already-broken feature.
- **A page can be simultaneously nav-linked and excluded via
  `exclude_docs`** — a real, pre-existing self-contradiction even under
  plain MkDocs (`infographics`'s `sims/template/index.md`). Caught by
  strict-mode; resolved by removing the stale nav entry, not the
  exclude.
- **`zensical build` can hard-crash outright (not just warn)** on
  malformed-but-MkDocs-tolerated markdown. `intelligent-textbooks` hit a
  `TypeError` deep in Zensical's glightbox/toc postprocessor chain on
  every build. Root cause: a heading + `<div class="upper-alpha"
  markdown>` block with 2 stray leading spaces (pasted from an agent
  transcript). Found via a standalone repro script and bisection across
  all 196 `.md` files, not guessing — fixed by de-indenting to match the
  same construct's correct form used elsewhere in the same repo. If
  `zensical build` crashes rather than just warning, suspect malformed
  markdown syntax before suspecting Zensical itself.
- **`git add` can silently fail to stage files even when `git status`
  looks clean afterward**, if one pathspec in a multi-path `git add`
  call is bad. `intro-to-graph`'s first migration commit was missing 13
  files (including `mkdocs.yml` itself) this way — only caught because
  the live site's social tags looked wrong post-deploy. **Verify a
  commit's actual contents (`git show --stat`) after staging with
  multiple paths, don't just trust a clean `git status`.**
- **A fourth-social-override-mechanism editable pip install pointing at
  `economics-course`'s plugin file (first seen in `geometry-course`) is
  not a one-off — it's a shared dev-environment install across at least
  3 more repos** (`learning-linux`, `linear-algebra`, and others likely
  to surface). Each was migrated the same way regardless (port the
  actually-running logic to `overrides/main.html`), so `economics-course`
  being blocked doesn't block these — but once it's unblocked, check
  whether its own `plugins/social_override.py` needs anything, since
  other repos' now-defunct editable installs still point at it.
- **A repo's own GitHub Actions workflow can be targeting an abandoned
  branch.** `learning-python` had a stale `.github/workflows/main.yml`
  still triggering on `master`, which was 97 commits behind `main` and
  effectively dead — replaced with the standard `main`-triggered
  workflow rather than leaving two side by side.
- **A second `hooks:` entry can regenerate legacy-URL redirect pages,
  not just a dependent data file** — a further variant of the
  "non-social hook" pattern. `microsims`'s `legacy_sims_redirects.py`
  wrote 232 redirect pages (old `/sims/<name>/` bookmarks/iframes) as a
  post-build step; Zensical runs no hooks at all, so this is a confirmed
  live regression on cutover (232 old URLs now 404). Flagged in
  `docs/TODO.md`, not reimplemented — same "flag, don't guess" rule as
  the slide-copier and book-data-manifest hook cases.
- **Unused, inert `og:image:`/`twitter:image:` frontmatter keys can be
  baked into a shared content-generation skill's own template**, not
  just a one-off editorial leftover. `mediterranean-travels` has them on
  every story page (with the same leading-slash bug as the real
  `image:` key), inherited from the `book-media-generator` skill's story
  template — nothing in any repo's migration ever reads those keys, so
  they're harmless, but a skill-template fix would clean this up across
  every repo that uses that generator, not just this one.
- **The `economics-course`-pointing cross-repo editable-pip-install
  cluster is now confirmed in a 4th repo** (`organizational-analytics`,
  after `geometry-course`, `learning-linux`, `linear-algebra`) — clearly
  a shared local dev-environment install, not coincidence.
- **A stray `<br/>` tag can get injected mid-URL inside an `<iframe
  src>` or its "Run Fullscreen" link**, breaking the embed under both
  builders equally — a genuine pre-existing content bug unrelated to
  Zensical, found via the iframe spot-check rather than any build
  warning (`moss`, 28 occurrences across 14 MicroSims).
- **A git conflict can involve many MicroSim directories at once, not
  just one file.** `personal-finance` had 43 add/add conflicts across
  21 sim directories plus `learning-graph/book-metrics.json` — patch-id
  comparison showed two independent generator runs had picked the same
  sim slugs with different generated content. Confirmed via `git
  merge-tree --write-tree` rather than guessed at from the diff stat;
  correctly left every conflicting file untouched and the migration
  committed locally, not pushed. **Needs the author's own decision on
  which version of each of the 21 sims to keep.**
- **A dangling, long-stale `.git/rebase-merge` directory can block a
  repo even without live `UU`/`AA` markers.** `public-health` had a
  month-old never-finished rebase (orphaned autostash included), plus
  uncommitted work that appears to duplicate content already pushed
  upstream. The subagent's stash attempt surfaced git's own "there is
  already a rebase-merge directory" error — it immediately popped the
  stash back to the exact starting state and stopped, touching nothing.
  **Needs the author's own untangling** — check what the orphaned
  autostash holds before `git rebase --abort`, and whether the
  uncommitted work is redundant or a real unmerged edit.
- **A new image-rewrite bug class, distinct from the iframe-rewrite
  gotcha**: Zensical adds an extra `../` specifically for images nested
  inside admonition blocks (e.g. `!!! mascot-neutral`) on a flat source
  page, doubling up with the author's own path and escaping the repo
  prefix entirely. Found via a minimal repro isolating admonition-nested
  images from plain body images (`raspberry-pi-stem`, 14 occurrences);
  confirmed broken via real `urljoin` resolution, not just a visual
  guess.
- **`page.is_homepage` is not reliable across both builders for
  homepage-vs-other `og:type` logic.** `robot-arm`'s original hook used
  it to distinguish `website` from `article`; under Zensical it silently
  mistagged the homepage. `page.canonical_url == config.site_url` worked
  correctly on both. Worth using this comparison instead in any override
  that needs to detect the homepage specifically.
- **Divergent commit graphs can still have byte-identical file trees**
  (from an earlier, unrelated history rewrite) — `git diff --stat`
  between the two tips showed empty despite "ahead 83, behind 78".
  `prompt-class` resolved this with a real 3-way `git merge` rather than
  `rebase` (which kept hitting an ancient dead tail), after confirming
  file-by-file that every point of divergence was provably identical
  content — ends in a normal commit on `main`, no force-push, no history
  rewrite. Don't assume a large ahead/behind count means a real conflict
  without checking the actual diff first.
- **Some hook-based social-preview logic reads real image pixel
  dimensions into `og:image:width`/`height`** — `prompt-class`'s old
  hook did this; a static Jinja override can't replicate it. Flagged as
  a minor, cosmetic-only drop (OG consumers don't require these fields)
  rather than chased.
- **A large "referenced-but-never-built" MicroSim gap can be as big as
  36 of 40** (`psychology`) — same class as `control-systems`'s 86-of-90
  gap, now confirmed twice at this scale. Worth treating as a recurring,
  not isolated, content-pipeline issue across the fleet.
- **A duplicate `theme.features:` key in `mkdocs.yml` can silently
  discard most of a book's intended feature list** — YAML's last-key-wins
  rule kept only the second (smaller) list active on both builders the
  whole time (`spectrum-analyzer`). Worth a quick duplicate-key scan on
  any repo's `mkdocs.yml`, not just a frontmatter concern.
- **An iframe/image can already be broken under plain MkDocs and get
  fixed for free by Zensical's own rewrite** — the reverse direction of
  the usual gotcha, now confirmed twice (`spectrum-analyzer`,
  `search-microsims`). Verify with real URL resolution before "fixing"
  a path that looks wrong; it may already be correct for the builder
  that matters.
- **The admonition-image double-`../` bug (first found in
  `raspberry-pi-stem`) isn't always a real break** — on
  `science-of-the-built-environment` the extra path segment was just a
  harmless `.` that still resolved to the identical URL. Confirm with
  `urllib.parse.urljoin` before treating every instance as broken.
- **The pre-`navigation.tabs` MkDocs-material setting is
  `theme.feature.tabs: true`, not just the key the house rule already
  bans** — found and removed per the standing rule in a book's `mkdocs.yml`
  (`scratch`). Check for this older spelling too, not just
  `navigation.tabs`.
- **MkDocs only rewrites relative paths in markdown-syntax images; Zensical
  rewrites both markdown images and raw `<img>` tags** — a mechanism
  difference that matters when fixing admonition-nested images
  (`scratch`): prioritize correctness for Zensical, since it's the actual
  deploy builder, even if the fix makes the MkDocs-served preview look
  one level off.
- **The `glightbox` plugin's drop-in compatibility layer can also inject
  an extra `../` on flat-page images**, a narrower variant of the
  admonition-image bug tied specifically to glightbox's own markup
  rather than the admonition block itself (`scratch-textbook`).
- **A misplaced top-level `analytics:` key (should be nested under
  `extra:`) can silently kill Google Analytics tracking** on both
  builders — unrelated to Zensical, but surfaced during a migration audit
  (`signal-processing`). Worth a quick structural check of `mkdocs.yml`
  alongside the usual frontmatter/image audits.
- **`theme.custom_dir` can already be set to a name other than
  `overrides`** (`systems-thinking` used `theme`) — add the social-preview
  override into whatever directory is already configured, don't assume
  the name or introduce a second override directory.
- **An `exclude_docs` glob can be wrong-prefixed (e.g. starting with
  `docs/`) and silently never match anything**, even though it looks like
  it's doing its job — `systems-thinking`'s pre-existing entry for
  `mascot-test.md` had been a no-op the whole time, publishing a page the
  author believed was excluded. Verify a glob actually excludes something
  (check the built `site/` output) rather than trusting it from the config
  alone.
- **Content, including iframe URLs, can be copy-pasted wholesale from a
  different, unrelated repo** — confirmed twice: `systems-thinking`'s
  `sims/leverage-iceberg/index.md` was copied from `ethics-course`
  (wrong chapter reference, iframe pointing at
  `dmccreary.github.io/ethics-course/...`), and
  `u-of-mn-senior-projects`' `glossary.md` contains digital-electronics
  terms (Adder, ALU, D Flip-Flop) mismatched to an "intelligent textbook"
  glossary. Fix/flag as a real pre-existing content bug, never fabricate
  a correction.
- **A directory can be literally named with a trailing `.md`** (e.g.
  `er-overuse.md/`) — don't "fix" a nav path that looks like a doubled
  extension without first checking whether the directory name itself
  contains `.md`; one Batch 12 agent reverted its own incorrect first fix
  after catching this (`systems-thinking`).
- **A large content section can be an unadapted copy from a different
  repo, complete with dead cross-references to that other repo's own
  content** — `thinking-spot-demos`' 46-page `docs/kits/sw-gc9b72/` kit
  (131 dead links to `../../oled/`, `../../smartwatch/`, missing shared
  mascot images) looks copied unadapted from `dmccreary/robot-faces`.
  Flag with options for the author (finish adapting / exclude / leave),
  don't mechanically add it to nav like a normal orphaned page.
- **An API key can be committed in plaintext to a public repo's own
  scratch/TODO file** — found via normal file reading during a
  `theory-of-knowledge` migration (a `GEMINI_API_KEY` in
  `docs/stories/TODO.md`), not a dedicated secret scan. Flag
  immediately for the author to check; never touch, redact, or scrub
  history yourself without being asked. (Confirmed non-issue here —
  Dan had already rotated this specific key six months before it was
  found, so it was dead by the time this migration ran. The flag-and-
  ask response was still the right call: there was no way to know that
  without asking him.)
- **Further confirmation (3rd+ instance) that Zensical 0.1.4's `social`
  plugin can correctly honor per-page `social: {cards: false}` and
  generate Cairo auto-card images** (`tour-maps`, after `robot-day` and
  `token-efficiency`) — the "doesn't honor per-page cards:false" /
  "Cairo generation not implemented" notes in this project's own
  `AGENTS.md` increasingly look outdated for current Zensical versions,
  though still not broadly confirmed enough to rewrite that doc.
- **An entire set of stories can be missing their illustration assets
  entirely** — `token-efficiency` had 13 of 14 stories referencing
  `cover.png`/`panel-*.png` files that were never generated (the lone
  exception, `red-panda-chatbot`, was fully illustrated) — a real,
  pre-existing content-pipeline gap, flagged in `docs/TODO.md`, not
  fabricated.
- **Invalid YAML frontmatter (e.g. an unquoted colon in `title:`/
  `description:`) can silently hide a page's real frontmatter from
  every audit, not just fail a build.** MkDocs tolerates it; Zensical
  hard-rejects it. `us-history` had 3 pages (including 2 MicroSims)
  whose `image:`/`social:` frontmatter was invisible to a naive scan
  until the YAML itself was fixed — re-validate with real
  `yaml.safe_load` parsing, never grep, and re-run the `image:`/
  `social:cards` audit *after* fixing any invalid-YAML pages, not
  before.
- **The Zensical `../`-over-compensation bug extends beyond
  admonition-nested images to plain raw `<img>` tags on any flat
  page** — `us-government` had two flat pages with raw `<img>` tags
  outside any admonition block hitting the same over-compensation.
  Don't scope the fix search to admonitions only; check every raw
  `<img>` tag on every non-`index.md` page.
- Further confirmation that `glightbox` can work natively under
  Zensical 0.1.4 rather than being silently dropped (`us-government`)
  — alongside the `social` plugin findings above, several "third-party
  plugin silently dropped" worries from earlier in the rollout may be
  version-specific and worth re-checking rather than assumed.

## Batch 1 (5 repos) — 2026-12-01

| Repo | Status | Blockers | Notes |
|---|---|---|---|
| `3d-printing-course` | ✅ Done, live | Full set (hooks, social, watch-bug, exclude_docs) | Fixed invalid YAML (unquoted colon), 2 bad anchor links (unicode dash), 4 leading-`/` paths. Surfaced the `social.cards` local-only quirk above. |
| `adding-voice-to-your-textbook` | ✅ Done, live | None (simplest repo so far) | Flagged, not fixed: no cover image exists anywhere in the repo. |
| `agents-course` | ✅ Done, live | Social plugin active, no hooks | Wired an existing-but-unwired `img/cover.png` into frontmatter (flagged as a judgment call). Surfaced the `social.cards` local-only quirk above. |
| `ai-for-ee-research` | ✅ Done, live, **regression fixed 2026-12-02** | Full set + a second hook (slide-source copier) | Slide viewer's raw-markdown fetch was broken in production (see findings above) — fixed by switching the deck's source to a non-`.md` extension, no hook needed. See the dedicated writeup near the top of this page. Otherwise 261/261 parity, 53 image-path fixes, zero fabrication. |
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

## Batch 3 (10 repos) — 2026-12-01

| Repo | Status | Blockers | Notes |
|---|---|---|---|
| `biology` | ✅ Done, live | Full set (hooks, social, watch-bug, exclude_docs) | 298/298 parity, zero gaps — one of the cleanest full-blocker repos so far. Fixed 74 leading-`/` paths + 1 doubled repo-name. Flagged, not fixed: one sim's screenshot was never generated. |
| `blockchain` | ✅ Done, live | None pre-existing (social previews never worked here) | 111/111 parity. Flagged, not fixed: no cover image anywhere; all 33 MicroSim screenshot images are missing on disk. |
| `book-dashboard` | ✅ Done, live | Non-textbook React dashboard SPA; a non-social data-generation hook | 6/6 parity. Surfaced the `sync_books_manifest.py` finding above. Fixed 3 dead relative links pointing outside `docs_dir`. |
| `book-mascots` | ✅ Done, live | None pre-existing (clean baseline, no hooks/plugin before) | 93/93 parity. Updated a stale `mkdocs gh-deploy` README section that would have misled a future reader. |
| `business` | ✅ Done, live | Dead `hooks:` entry (already a no-op), watch-bug | 33/33 parity. Flagged, not fixed: no cover image anywhere. |
| `calculus` | ✅ Done, live | Full set (hooks, social, watch-bug, exclude_docs) | 364/364 parity. Fixed 110 leading-`/` paths + 3 genuinely broken image paths (real files, wrong names referenced). |
| `challenger-selling` | ✅ Done, live | Full set, pre-existing `custom_dir` (merged, not overwritten) | 178/178 parity. Fixed 52 leading-`/` paths + 1 dead link; broadened `exclude_docs` caught a previously-unexcluded scratch file. |
| `chemistry` | ✅ Done, live | Full set (hooks, social, watch-bug, no exclude_docs) | 210/210 parity. Fixed 28 leading-`/` + 1 doubled repo-name, added 5 missing `social: {cards: false}`. Surfaced the orphaned-nav-pages finding above (6 pages added to nav). |
| `circuits` | ✅ Done, live | Full set except hooks/plugin (social previews never worked) | 336/336 parity. Fixed 25 leading-`/` + 1 doubled repo-name + 1 invalid YAML. Surfaced the `faq.md`/`faq/index.md` path-collision finding above. |
| `clan-macquarrie` | ✅ Done, live | None pre-existing (cleanest case — no hooks/plugin/watch, social already inactive) | 54/54 parity (55→54 after `exclude_docs`). Flagged, not fixed: no cover image; 3 pre-existing OCR'd chapter pages reference images that were never extracted. |

## Batch 4 (10 repos) — 2026-12-01

| Repo | Status | Blockers | Notes |
|---|---|---|---|
| `clocks-and-watches` | ✅ Done, live | Full set, pre-existing `custom_dir` (named `custom-theme`, merged) | 467/467 parity. Fixed 74 leading-`/` + 11 invalid-YAML files. Hit the output-path-collision class (README vs. index.md) — resolved by excluding the README from the build. |
| `computer-science` | ⚠️ **Blocked — needs your decision** | Pre-existing, unrelated unresolved `git merge` (5 files with live conflict markers, 63 commits diverged) | Nothing touched — the subagent correctly stopped before the migration inventory step even began. See new finding above. Needs you to finish that merge yourself first. |
| `context-graph` | ✅ Done, live (with documented gap) | Full set (hooks, social, watch-bug, exclude_docs) | 209/209 parity. `zensical build -s` fails only on 20 genuine pre-existing anchor-id gaps (non-blocking under `--strict`). Updated a stale README deploy section. |
| `control-systems` | ✅ Done, live (with documented gap) | None pre-existing (social plugin already inactive) | 78/78 parity. Largest content gap in the fleet so far: 86 of 90 iframe-embedded MicroSims referenced in chapters were never built — pre-existing, out of scope, flagged in `docs/TODO.md`. |
| `conversational-ai` | ✅ Done, live | Custom `setup.py`-registered plugin, social | 175/175 parity. New path-bug variant: 45 images missing their `sims/<id>/` prefix entirely. Added 3 built-but-unwired sims to nav. |
| `data-science-course` | ✅ Done, live | Custom `setup.py`-registered plugin, social, exclude_docs | 244/244 parity. Extensive pre-existing link-rot cleanup (renamed/renumbered chapters, typo'd filenames); 9 orphaned pages added to nav. |
| `deep-learning-course` | ✅ Done, live | Social plugin active; social previews never worked here | 75/75 parity. Wired 3 unused on-disk images into frontmatter for the first time; 3 orphaned pages added to nav. |
| `dgx-eval` | ✅ Done, live | Full set (hooks, watch-bug, exclude_docs) | 284/284 parity. Deploy race persisted across repeated reruns on one run; fixed by triggering a fresh run via an empty commit. |
| `digital-citizenship` | ✅ Done, live | Full set, pre-existing `custom_dir` (merged) | 122/122 parity, zero gaps — cleanest full-blocker repo this batch. Deliberately skipped one fleet-standard `exclude_docs` glob that would have deleted real content; created a nav-referenced page that never existed on disk. |
| `dmccreary` | ✅ Done, live | None pre-existing (no hooks/plugin/social) | 22/22 parity. Fixed a case-sensitivity bug (`stem.md`/`STEM.md`) that macOS hid but Linux CI would have exposed. Flagged, not fixed: no cover image anywhere. |

## Batch 5 (10 repos) — 2026-12-01

| Repo | Status | Blockers | Notes |
|---|---|---|---|
| `ecology` | ✅ Done, live | Full set (hooks, social, exclude_docs) | 269/269 parity, zero pre-existing bugs found — cleanest repo in the fleet so far. Third-party `exclude` plugin confirmed working correctly under Zensical (A/B tested). |
| `economics-course` | ⚠️ **Blocked — needs your decision** | Pre-existing, unrelated unresolved `git merge` | Nothing touched. Same dangling-October-merge signature as `computer-science`/`ethics-course`. |
| `eight-hour-entrepreneur` | ✅ Done, live | Full set (hooks, watch-bug, exclude_docs) | 115/115 parity, zero missing images — one of the cleanest full-blocker repos in the fleet. |
| `english-language-arts` | ✅ Done, live | Social plugin active; social previews never worked here | 123/123 parity. New iframe-rewrite gotcha variant found and fixed (see findings above). |
| `ethics-course` | ⚠️ **Blocked — needs your decision** | Pre-existing, unrelated unresolved `git merge` | Nothing touched. Same dangling-October-merge signature as `computer-science`/`economics-course`. |
| `fft-benchmarking` | ✅ Done, live (with documented gaps) | Full set, third-party `graph` plugin | 304/304 parity. Surfaced the silently-dropped-third-party-plugin finding above (not a blocker per Dan). Neither builder passes strict mode clean (genuine pre-existing out-of-docs-dir links). |
| `fluid-power-systems` | ✅ Done, live | Full set (hooks, social, exclude_docs) | 42/42 parity. Converted cover from `.jpg` to `.png` for the basename check; fixed a dead nav entry. |
| `food-science` | ✅ Done, live (with documented gap) | Full set (hooks, exclude_docs) | 144/144 parity. Single-rooted content gap: 12 story pages reference cover/panel images never generated, flagged in `docs/TODO.md`. |
| `forensic-science` | ✅ Done, live | Full set (hooks, exclude_docs) | 225/225 parity. Several pre-existing dead-link fixes; zero missing images. |
| `functions` | ✅ Done, live (with documented gap) | Full set (hooks, exclude_docs) | 122/122 parity. Added an orphaned reference page to nav; one genuine pre-existing anchor gap left documented. |

## Batch 6 (10 repos) — 2026-12-01

| Repo | Status | Blockers | Notes |
|---|---|---|---|
| `game-of-thrones-tg` | ✅ Done, live | None (clean-baseline, non-textbook demo site) | 13/13 parity. Fixed a wrong `site_url`/`repo_url` domain and a stale `master`-branch `edit_uri`. |
| `genai-arch-patterns` | ⚠️ **Blocked — needs your decision** | Disjoint git histories with `origin/main` (no common ancestor) | Migration done, committed locally (`7853599`), not pushed. See new finding above. |
| `genetics` | ✅ Done, live | Custom `setup.py`-registered plugin, social | 153/153 parity, clean full-blocker case. 2 orphaned pages added to nav. |
| `geometry-course` | ✅ Done, live (with documented gaps) | Social override via a **cross-repo editable pip install** (new variant, see above) | 447/447 parity. Fixed 82 broken `../` links in one file — the single largest link-rot fix in the fleet so far. Created a missing `cover.png`. |
| `glo-coding-club` | ✅ Done, live (with documented gaps) | Hooks-based social override | 10/10 parity. Stash-pop produced a real merge conflict with the author's own WIP — resolved keeping both sides, left WIP uncommitted (see new finding above). |
| `graph-algorithms` | ✅ Done, live | None pre-existing (no social-preview mechanism existed) | 146/146 parity. Converted cover `.webp`→`.png`, wired fresh frontmatter. |
| `graph-data-modeling-course` | ✅ Done, live | None pre-existing (clean baseline) | 96/96 parity. Found and untracked an accidentally-committed `.cache/` dir (see new finding above); 4 orphaned pages added to nav. |
| `graph-lms` | ✅ Done, live (with documented gaps) | None pre-existing (clean baseline) | 52/52 parity. Fixed a case-sensitivity filename bug and 6 broken glossary anchors; flagged some orphaned pages with apparent cross-project content contamination. |
| `health-education` | ✅ Done, live | Hooks-based social override, social, pre-existing `custom_dir` | 1154/1154 parity — largest repo in the fleet so far. Deliberately skipped one `exclude_docs` glob that would have deleted real content; 21 orphaned pages (19 sims + 2 others) added to nav. |
| `how-to-gas-up-the-snowblower` | ✅ Done, live | None (tiny single-page how-to guide) | 4/4 parity. Fixed a git-history mistake where 2 local commits had carried an unrelated repo's rename into this repo's `mkdocs.yml` (see new finding above); deleted a stale junk HTML build artifact. |
| `ethics-course` (re-run) | ✅ Done, live | Full set + a badly-resolved prior merge (see new finding above) | 90/90 parity. Unblocked after Dan resolved the original mid-merge conflict himself; the subagent found and properly fixed literal conflict markers left committed in one file. |

## Batch 7 (10 repos) — 2026-12-01

**10/10 live, zero blockers — the cleanest batch yet.**

| Repo | Status | Blockers | Notes |
|---|---|---|---|
| `hydroponics` | ✅ Done, live | Hooks-based social override | 144/144 parity. Surfaced the `glightbox` silently-dropped-plugin finding above. |
| `infographics` | ✅ Done, live (with documented gaps) | Custom `setup.py`-registered plugin | 239/239 parity. The old literal `exclude_docs` list had let 59 dev-only `TODO.md` files build as live orphan pages — fully caught by the glob broadening. Found a page simultaneously nav-linked and excluded (see above). |
| `intelligent-book-advisory-board` | ✅ Done, live (with documented gap) | Hooks-based social override | 9/9 parity, cleanest repo in the fleet so far. Another stash-pop merge conflict, resolved keeping both sides. |
| `intelligent-textbooks` | ✅ Done, live (with documented gaps) | Hooks-based social override, a 3rd `copy_slide_sources.py`-style hook | 221/221 parity. **Found and fixed a genuine Zensical build crash** (see above) via repro-script bisection. |
| `intro-to-graph` | ✅ Done, live (with documented gaps) | Hooks-based social override | 81/81 parity. Caught and fixed its own incomplete first commit (see the `git add` finding above) before reporting done. |
| `intro-to-physics-course` | ✅ Done, live (with documented gap) | Hooks-based social override | 287/287 parity. Surfaced the `TODO.txt` `exclude_docs` variant above. |
| `ir-textbook` | ✅ Done, live (with documented gaps) | Hooks-based social override; checkout was on a feature branch, not `main` | 55/55 parity. See both findings above — the feature branch needs merging separately, and the real already-broken output-path collision is now fixed. |
| `it-management-graph` | ✅ Done, live | Hooks-based social override | 199/199 parity, zero gaps. Surfaced the mirror-case iframe-rewrite finding above. |
| `lambda-graph-visualization` | ✅ Done, live (with documented gaps) | None pre-existing (social previews never worked here) | 22/22 parity. Untracked a 77-file `.cache/` dir; surfaced the "`site/` committed to `main`" finding above. |
| `learning-graphs` | ✅ Done, live | Hooks-based social override | 412/412 parity, zero gaps. Confirmed the mirror-case iframe-rewrite bug a second time, verified via real URL resolution. |

## Batch 8 (10 repos) — 2026-12-01

**10/10 live, zero blockers — second clean batch in a row.**

| Repo | Status | Blockers | Notes |
|---|---|---|---|
| `learning-linux` | ✅ Done, live | Cross-repo editable pip install pointing at `economics-course` | 118/118 parity. Second confirmed instance of that mechanism — part of a real cluster, not a one-off. |
| `learning-python` | ✅ Done, live | Hooks-based social override | 369/369 parity. Found and replaced a stale GitHub Actions workflow still triggering on an abandoned `master` branch. Cleaned up a committed Jupyter checkpoint cache. |
| `learning-record-store` | ✅ Done, live (with documented gaps) | Hooks-based social override | 369/369 parity. Fixed 3 invalid-YAML titles that were cascading into ~60 false "page does not exist" warnings. |
| `learning-sciences` | ✅ Done, live (with documented gaps) | Hooks-based social override | 199/199 parity. Removed a stale, dead duplicate `site_url` line pointing at a wrong org/repo (masked by YAML last-key-wins). Another `glightbox` instance, flagged not fixed. |
| `linear-algebra` | ✅ Done, live | Cross-repo editable pip install pointing at `economics-course` | 309/309 parity. Third confirmed instance of that cluster. |
| `macos-screen-grab` | ✅ Done, live | Hooks-based social override | 139/139 parity, clean full-blocker case despite the misleading repo name (actually a full 15-chapter textbook). |
| `marketing` | ✅ Done, live | None (early-stage scaffold, no content yet) | 11/11 parity. First-ever Pages setup for this repo (created fresh via `gh api POST`, not a legacy→workflow switch). |
| `mccreary-heritage` | ✅ Done, live (with documented gaps) | Custom `setup.py`-registered plugin | 79/79 parity. Converted cover `.jpg`→`.png`. Noted but out of scope: 27 pre-existing `site/` build-output files committed despite being gitignored. |
| `mediterranean-travels` | ✅ Done, live (with documented gaps) | Hooks-based social override | 295/295 parity. Confirmed the mirror-case iframe-rewrite bug again; surfaced the inert-skill-template-frontmatter-keys finding above. |
| `microsims` | ✅ Done, live (with documented gaps) | Hooks-based social override + a second, non-social `hooks:` entry | 534/534 real content pages match. Surfaced the 232-redirect-page regression finding above — the largest confirmed live regression in the fleet so far by page count. |

## Batch 9 (10 repos) — 2026-12-01

**8 live, 1 blocked, 1 skipped per Dan's explicit request.** `mkdocs-template` and `native-american-crime-novels` were skipped before dispatch, also per Dan's request.

| Repo | Status | Blockers | Notes |
|---|---|---|---|
| `mini-mba-for-startups` | ✅ Done, live | None pre-existing (social-preview hook was already inert in production — `social` plugin was commented out) | 33/33 parity. First-ever GitHub Actions Pages setup for this repo. |
| `modeling-healthcare-data` | ✅ Done, live (with documented gaps) | None pre-existing (social previews never worked here) | 427/427 parity. Fixed 120 leading-`/` image paths, 9 dead links from a chapter renumbering (12→29 chapters). |
| `moss` | ✅ Done, live (with documented gaps) | None pre-existing (social previews never worked here) | 132/132 parity. Found and fixed a genuine content bug unrelated to Zensical (see the stray `<br/>` finding above). |
| `networking` | ✅ Done, live | None pre-existing (clean baseline) | 120/120 parity. Added 5 fully-written chapter quiz pages never linked from anywhere; excluded a leaking `TODO/` directory of screenshot-capture JSON files. |
| `oer-evaluator` | ✅ Done, live | Hooks-based social override | 210/210 parity, clean case — already had a partial `overrides/main.html` (comments footer) from a prior setup, just missing the social-preview block. |
| `open-study-buddy` | ✅ Done, live | Hooks-based social override | 164/164 parity, zero diff between builders. Broadened `exclude_docs` caught a real unlinked scratch file the old prefix-anchored pattern had missed. |
| `organizational-analytics` | ✅ Done, live (with documented gap) | Cross-repo editable pip install pointing at `economics-course` | 237/237 parity. Fourth confirmed instance of that cluster (see finding above). Correctly avoided the standard `exclude_docs` broadening since this repo genuinely nav-links scratch-named real content (the `digital-citizenship` gotcha, confirmed again). |
| `p5-textbook` | ✅ Done, live (with documented gaps) | Hooks-based social override | 256/256 parity. Fixed a missing-path-prefix image bug; another `glightbox` instance flagged. |
| `personal-finance` | ⚠️ **Blocked — needs your decision** | 43 add/add conflicts across 21 MicroSim directories (two generator runs, same slugs) | Migration done, committed locally (`2ef4443`), not pushed. See the multi-directory-conflict finding above. |

## Batch 10 (10 repos) — 2026-12-02

**9 live, 1 blocked.** Mid-batch, 9 of 10 agents hit a session usage-limit rate-limit and were resumed via SendMessage once it reset — all finished cleanly from where they stopped, no lost work.

| Repo | Status | Blockers | Notes |
|---|---|---|---|
| `pre-calc` | ✅ Done, live | Cross-repo editable pip install pointing at `economics-course` | 150/150 parity, zero gaps otherwise. 5th confirmed instance of that cluster. |
| `prompt-class` | ✅ Done, live (with documented gap) | Hooks-based social override | 99/99 parity. Resolved a divergent-but-identical git history via real merge (see finding above); fixed a real production-breaking iframe double-compensation bug. |
| `prostate-research-analysis` | ✅ Done, live | None pre-existing (no frontmatter anywhere before this) | 40/40 parity. First cover image this repo ever had; 5 orphaned pages added to nav. |
| `psychology` | ✅ Done, live (with documented gap) | Hooks-based social override | 47/47 parity. Surfaced the 36-of-40-missing-MicroSims finding above — same scale as `control-systems`. |
| `public-health` | ⚠️ **Blocked — needs your decision** | Dangling month-old `.git/rebase-merge`, orphaned autostash, possibly-duplicate uncommitted work | Nothing touched — the subagent's stash attempt surfaced the dangling rebase, popped back to the exact starting state, and stopped. See finding above. |
| `quantum-computing` | ✅ Done, live | Hooks-based social override | 208/208 parity. Caught and correctly left in 3 poster-verification pages that looked scratch-named but are genuine nav-linked content (the `digital-citizenship` gotcha, confirmed again). |
| `raspberry-pi-stem` | ✅ Done, live | Hooks-based social override | 353/353 parity. Surfaced the new admonition-image double-`../` bug class above. |
| `reading-for-kindergarten` | ✅ Done, live | Custom `setup.py`-registered plugin | 89/89 parity. Cover `.jpg`→`.png`, untracked an accidentally-committed `.cache/` dir. |
| `right-database` | ✅ Done, live | Hooks-based social override | 83/83 parity. Added 5 fully-built MicroSim pages to nav; untracked a 15MB accidentally-committed `.cache/` dir. |
| `robot-arm` | ✅ Done, live | Hooks-based social override | 234/234 parity, unusually clean (zero missing images across all content types). Surfaced the `page.is_homepage` finding above. |

## Batch 11 (10 repos) — 2026-12-02

**9 live, 1 blocked.**

| Repo | Status | Blockers | Notes |
|---|---|---|---|
| `robot-day` | ✅ Done, live | None pre-existing (social previews never worked here) | 61/61 parity. Found the `social` plugin's Cairo card auto-generation may now work under Zensical 0.1.4, contradicting `AGENTS.md`'s "not implemented" note — worth a closer look, may be config-specific. |
| `science-of-the-built-environment` | ✅ Done, live (with documented gap) | Hooks-based social override | 362/362 parity, zero missing images. Confirmed the admonition-image bug can be a harmless no-op, not always a real break. Another `glightbox` instance. |
| `scratch` | ✅ Done, live (with documented gap) | None pre-existing (pre-existing `theme.custom_dir`, merged) | 56/56 parity. Found and removed `theme.feature.tabs: true` per the house navigation-tabs rule. Fixed a propagated directory-rename affecting 10 links. |
| `scratch-textbook` | ✅ Done, live (with documented gaps) | Hooks-based social override | 65/65 parity. Moved a misplaced generator-log page leaking a local file path into built HTML. Caught the git-add silent-staging bug itself before committing. |
| `search-microsims` | ✅ Done, live | None pre-existing (social plugin was inactive) | 201/201 parity, zero warnings. Confirmed the reverse iframe-fixed-for-free pattern a second time. |
| `semiconductor-physics-course` | ✅ Done, live | None pre-existing (social plugin inactive) | 111/111 parity. Wired 13 MicroSims that had real screenshots but zero `image:` frontmatter at all. |
| `signal-processing` | ✅ Done, live (with documented gaps) | Hooks-based social override | 285/285 parity. Found the misplaced `analytics:` key finding above. Exhaustively audited all 671 relative iframe/img paths in the built site, found and fixed 16 double-compensation occurrences across 3 pages. |
| `spectrum-analyzer` | ✅ Done, live (with documented gap) | None pre-existing (social previews never worked here) | 47/47 parity. Surfaced the duplicate-`theme.features` finding above and the reverse iframe-fixed-for-free pattern (first instance). |
| `statistics-course` | ✅ Done, live (with documented gap) | Cross-repo editable pip install pointing at `economics-course` | 325/325 parity. 6th confirmed instance of that cluster. Caught a real live regression via post-deploy spot-check (iframe + 7 admonition images double-compensated) and shipped a second fix commit. |
| `stem-classroom-admin` | ⚠️ **Blocked — needs your decision** | Dangling two-month-old `MERGE_HEAD`, live AA conflict in `book-metrics.json` | Nothing touched — same signature as `atam`/`computer-science`/`ethics-course`/`economics-course`. |
| `power-generation-and-distribution` | ⏸️ Skipped (Dan's explicit request, mid-dispatch) | — | Agent was stopped before making any changes — confirmed clean working tree, no stash, no unpushed commits. |

## Batch 12 (10 repos) — 2026-12-01

**9 live, 1 newly blocked.**

| Repo | Status | Blockers | Notes |
|---|---|---|---|
| `stem-robots` | ✅ Done, live | None pre-existing (social plugin inactive, no working cover ever) | 330/330 parity. First-ever cover image created; fixed 85 leading-slash `image:` bugs and 2 wrong filenames; did a real visual browser pass of the live site. |
| `stone-arch-collective` | ✅ Done, live | Hooks-based social override | 4/4 parity. Fixed a cover-image basename bug; untracked accidentally-committed `.pyc` bytecode. |
| `superfences` | ✅ Done, live | None pre-existing (clean-baseline reference site, no social previews ever) | 7/7 parity. Removed a dead, never-existed image reference in `license.md`. |
| `systems-thinking` | ✅ Done, live (with documented gaps) | Hooks-based social override (`custom_dir` already named `theme`) | 358/358 parity. Surfaced 4 new finding classes above (custom_dir naming, dead exclude_docs glob, cross-repo content copy-paste, `.md`-named directory). |
| `theory-of-knowledge` | ✅ Done, live (with documented gaps) | None pre-existing (social previews never worked here) | 199/199 parity. Fixed a real admonition-image escape-the-prefix bug; added 4 orphaned pages to nav. Found an API key committed in plaintext in `docs/stories/TODO.md`, flagged for Dan — confirmed a non-issue, already rotated 6 months prior. |
| `thinking-spot-demos` | ✅ Done, live (with documented gap) | Hooks-based social override (og:image/twitter:image only) | 54/54 parity. Enriched a thin override to the full og:/twitter: tag set. Flagged a 46-page orphaned kit section apparently copied unadapted from another repo. |
| `token-efficiency` | ⚠️ **Blocked — needs your decision** | 30 real add/add + content conflicts across README, glossary, book-metrics.json, and 24 sim metadata.json files | Migration work done and committed locally (`cba549b`), not pushed. Also surfaced 13-of-14 stories missing all illustration assets. |
| `tour-maps` | ✅ Done, live (with documented gap) | None pre-existing (social plugin active but never wired to a real override) | 18/18 parity. 3rd confirmed instance of Zensical's `social` plugin correctly honoring per-page `cards:false` and Cairo auto-card generation. |
| `tracking-ai-course` | ✅ Done, live (with documented gap) | Hooks-based social override, git submodule (`docs/sims/shared`) | 160/160 parity. Fixed stale nav paths, a typo'd anchor, and a real double-compensated iframe path; submodule-owned pages flagged out of scope. |
| `u-of-mn-senior-projects` | ✅ Done, live (with documented gap) | None pre-existing (clean-baseline case) | 11/11 parity. Fixed a doubled-slash README link. Flagged a glossary whose content is mismatched to a different book entirely. |

## Batch 13 (7 repos) — 2026-12-02 — **final batch**

**5 live, 2 newly blocked. This completes the non-parked portion of the 130-repo fleet rollout.**

| Repo | Status | Blockers | Notes |
|---|---|---|---|
| `unicorns` | ✅ Done, live (with documented gap) | Same-repo `setup.py` plugin whose editable install actually resolved to `economics-course`'s copy | 175/175 parity. Fixed a real admonition-image escape-the-prefix bug (7 images) and 51 leading-slash `image:` bugs; added 3 orphaned pages + a missing nav index page. |
| `us-geography` | ⚠️ **Blocked — needs your decision** | Live, unresolved merge conflict (dangling 2-month-old `MERGE_HEAD`), 7 files with real `<<<<<<<` markers | Nothing touched — same signature as `atam`/`computer-science`/`ethics-course`/`economics-course`/`stem-classroom-admin`/`public-health`. |
| `us-government` | ✅ Done, live (with documented gaps) | Regex-post-processing hook variant of the social override | 108/108 parity. Extended the `../`-over-compensation finding to plain raw `<img>` tags outside admonitions; fixed 11 stale cross-reference links from an unpropagated sim rename; confirmed `glightbox` works natively here. |
| `us-history` | ✅ Done, live (with documented gap) | Hooks-based social override | 163/163 parity. Fixed 3 invalid-YAML-frontmatter pages that were hiding their own `image:`/`social:` keys from every audit; fixed a real admonition-image escape bug; excluded a leaking `sims/TODO/` directory. |
| `wake-word-detection` | ✅ Done, live | Hooks-based social override | 22/22 parity. Added 2 orphaned metrics pages to nav; zero pre-existing bugs otherwise. |
| `world-history` | ✅ Done, live | None pre-existing (clean-baseline, very early-stage book) | 8/8 parity. No cover image ever existed — flagged, not fabricated. |
| `xapi-course` | ⚠️ **Blocked — needs your decision** | Live, unresolved merge conflict (dangling 2-month-old `MERGE_HEAD`), conflicts in `README.md` and `book-metrics.json` | Nothing touched — same recurring signature, 2nd instance this batch. |

**Fleet rollout status after Batch 13**: 122 repos done and live (1 pilot `zensical-test` + 10-repo pilot + 111 from batches 1-13), 10 repos parked on real git problems needing Dan's own resolution (`atam`, `computer-science`, `economics-course`, `genai-arch-patterns`, `personal-finance`, `public-health`, `stem-classroom-admin`, `token-efficiency`, `us-geography`, `xapi-course`), 1 skipped (`power-generation-and-distribution`, Dan's explicit request), 2 skipped entirely per Dan's instruction (`mkdocs-template`, `native-american-crime-novels`), 10 excluded as collaborator-owned repos, 6 excluded as private, and `ibook-skills` still pending its own special-cased handling (auto-commit marker file, not a generic subagent). **Every repo that could be migrated autonomously has now been migrated.** The 10 parked repos each need Dan to resolve a real git conflict himself before a re-dispatched agent can finish their migration.

## `ibook-skills` — 2026-12-02

**Done, live.** Migrated directly in the main session (not a subagent), using the repo's own auto-commit-marker contract (`.claude-pending-commit.txt` + `.claude-pending-files.txt`) instead of committing/pushing directly, per the global CLAUDE.md. 388/388 page parity between `mkdocs build --strict` and `zensical build --clean`.

Found and fixed a genuine **Zensical-internal crash**: `zensical build` hard-failed with `RuntimeError: TypeError: expected string or bytes-like object, got 'xml.etree.ElementTree.Element'`, inside Zensical's own bundled `glightbox` reimplementation's interaction with the `toc` extension's raw-HTML stash. Bisected via directory/file removal in a scratch copy of the repo — confirmed combinatorial (depends on several `docs/prompts/` agent-session-transcript pages together, not any single bad file), not content-fixable. Fix: removed `glightbox` from `plugins:` entirely (both builders), consistent with this project's standing policy that a dropped third-party plugin under Zensical is an accepted, non-blocking loss — documented with full root-cause detail in the repo's own `docs/TODO.md`.

Also fixed: 104 leading-slash `image:`/`og:image:`/`twitter:image:` frontmatter bugs, `social: {cards: false}` added to 30 pages missing it, 2 invalid-YAML-frontmatter pages (unquoted colon in `title:`) that were hiding their own `image:`/`social:` keys from every audit, a real double-compensated iframe path, 7 mascot images on a flat page escaping the site prefix under Zensical's raw-`<img>`-rewrite, a duplicate nav entry, and a terminal-wrapped broken HTML tag in a prompt transcript. Flagged, not fixed: a large pre-existing stale-chapter-numbering link mismatch (202-207 warnings across `faq.md`/`diagram-table.md`/`diagram-details.md`/2 sim pages) and a missing MicroSim index screenshot — both genuine content gaps predating this migration.

**New operational finding**: the auto-commit Stop hook's companion PostToolUse tracker only records files edited via the Edit/Write/MultiEdit tools, not Bash. The first commit here captured only 10 of 116 changed files for exactly this reason. Fixed by writing `.claude-pending-files.txt` directly (absolute paths) for the remaining Bash-made edits — worth remembering for any future `ibook-skills` session.

**This completes every repo in the 130-repo fleet that could be migrated autonomously.** Only the 10 parked git-conflict repos remain, each needing Dan's own resolution before re-dispatch.

## All 10 parked repos resolved and migrated — 2026-12-02

**Dan asked us to attempt resolving the 10 parked git conflicts.** One careful agent per repo, instructed to preserve real content from both sides rather than picking one blindly, never force-push, and stop (not guess) on anything genuinely contradictory. **All 10 resolved successfully — none needed to stop.**

| Repo | Conflict type | Resolution |
|---|---|---|
| `atam` | Real content divergence (same MicroSim's metadata edited differently) | Every conflict was unfinished-scaffold-text vs. already-finished content, not a true contradiction — took the finished side throughout. Prior local Zensical-migration commit preserved intact. Left one quarantined stash of now-superseded duplicate work for Dan to review. |
| `computer-science` | Dangling 2-month `MERGE_HEAD`, 5 files | **Already resolved by Dan himself** before the agent ran — only verification was needed. |
| `economics-course` | Literal conflict markers already committed into history (not live) | 3 files, all purely additive (a repo-rename URL update, an additive metadata field, additive spell-check dictionary entries) — no contradictions. |
| `genai-arch-patterns` | Disjoint histories (no common ancestor) — the riskiest case | Proved both histories were the same book via a byte-identical-content check at a shared commit before merging with `--allow-unrelated-histories`. Not a guess. |
| `personal-finance` | 43 add/add conflicts across 21 MicroSim directories | Re-diagnosis found none were genuinely different sims colliding on a slug — all were duplicate scaffold-vs-cleaned content. Also restored several real files origin's side would have silently deleted while `mkdocs.yml` still linked to them. |
| `public-health` | Month-old stale `.git/rebase-merge` + orphaned autostash | Safely aborted the stale rebase, then split the recovered WIP: real independent content committed, a superseded draft of 6 MicroSims quarantined in a stash (not discarded) for Dan to review. |
| `stem-classroom-admin` | Dangling 2-month `MERGE_HEAD`, `book-metrics.json` | A trivial stale schema-URL mismatch from the `claude-skills`→`ibook-skills` rename — no real contradiction. |
| `token-efficiency` | 30 add/add + content conflicts across README/glossary/book-metrics.json/24 sim metadata.json files | Resolved and merged; prior local Zensical-migration commit preserved. |
| `us-geography` | Dangling 2-month `MERGE_HEAD`, 7 files | Every hunk decided by checking which side's referenced content actually existed/worked on disk — not a guess. 4 new MicroSims confirmed nav-reachable. |
| `xapi-course` | Dangling 2-month `MERGE_HEAD`, README.md + book-metrics.json | Same `claude-skills`→`ibook-skills` rename mismatch as `stem-classroom-admin` — no real contradiction. |

**Then Dan asked for the Zensical migration on every repo that didn't already have it** (the 6 that weren't carrying a pre-existing local migration commit from before the conflict): `computer-science`, `economics-course`, `public-health`, `stem-classroom-admin`, `us-geography`, `xapi-course` — all migrated, built, deployed, and verified live using the standard fleet runbook, no new blockers. The other 4 (`atam`, `genai-arch-patterns`, `personal-finance`, `token-efficiency`) already carried their migration commit from before the conflict — those just needed the GitHub Pages `build_type` switch (legacy → workflow) and a deploy, which we did directly. **All 10 are now confirmed live on Zensical** (`generator: zensical-0.1.4` verified on every one).

**The 130-repo fleet rollout is now 100% complete** for every repo that is `dmccreary`-owned and public. What remains excluded by deliberate, standing decisions, not technical blockers: 10 collaborator-owned repos, 6 private repos (no Pages without a paid plan), and 3 repos Dan asked to skip entirely (`mkdocs-template`, `native-american-crime-novels`, `power-generation-and-distribution`).

**Loose ends — all closed out (2026-12-02)**: the leftover stashes in `atam` and `public-health` have been reviewed and dropped, both confirmed superseded duplicate/draft work, nothing lost. The Gemini API key found in `theory-of-knowledge`'s `docs/stories/TODO.md` (Batch 12) was a non-issue — Dan had already rotated it six months before this migration ran.

**New status gap surfaced by this completion**: [readme-zensical-update-status.md](readme-zensical-update-status.md)'s README pass ran *before* the 10 parked repos were resolved and migrated, so those 10 READMEs are now stale (still describing MkDocs-only) even though the repos themselves build with Zensical — see that file for detail.

## Build error cleanup, pass 1 — 2026-12-04

Ran `mkdocs build --strict` on 40 repos whose `docs/TODO.md` mentions
Zensical. 23 failed. This pass fixed only broken links with an unambiguous
correct target. **The changes are in each repo's working tree, not yet
committed, pushed, or deployed.**

| Repo | Strict warnings before → after | What was fixed |
|---|---|---|
| `automating-instructional-design` | 2 → 0 | Wrote the missing `spec-clarity-analyzer` lesson page; removed its `docs/TODO.md` |
| `ethics-course` | 1 → 0 | Fenced a prompt template that was rendering as a broken image |
| `tracking-ai-course` | 10 → 0 | Causal loop diagram links (broken on the live site) |
| `us-geography` | 1 → 0 | Pointed at the animation tester published by `reading-for-kindergarten` |
| `fft-benchmarking` | 21 → 0 (`mkdocs` env) | Links leaving `docs/` now go to GitHub |
| `systems-thinking` | 21 → 13 | Images and pages that existed at a different path |
| `geometry-course` | 7 → 3 | FAQ links to a sim that never existed |
| `intelligent-textbooks` | 11 → 7 | Copied 3 slide images from `tracking-ai-course`; fixed the graph viewer link |
| `computer-science` | 15 → 14 | Added the license badge |
| `intro-to-physics-course` | 9 → 8 | Wrong image extension |
| `microsims` | 127 → 125 | Two filename typos |

**18 repos still fail:**

- **Images that were never generated** are most of what is left, mainly story
  art in `food-science`, `token-efficiency`, `learning-sciences`,
  `theory-of-knowledge`, `computer-science`, `statistics-course`, and
  `infographics`.
- **`ibook-skills` (202 warnings):** the FAQ and diagram reports still link to
  the old 13-chapter layout. Old and new chapters do not map one-to-one, so
  regenerating those pages is safer than rewriting the links.
- **`thinking-spot-demos` (140):** the copied `kits/sw-gc9b72/` section needs
  the author's decision (finish adapting, exclude, or leave).
- **`signal-processing`:** the `zensical` env lacks the `exclude` plugin.
  Under the `mkdocs` env it still reports missing images.
- **Also still open:** `control-systems`, `geometry-course`, `graph-lms`,
  `intelligent-textbooks`, `intro-to-physics-course`, `microsims` (mostly
  legacy `*-old/` folders), and `systems-thinking`.

**Correction to an earlier finding:** the `tracking-ai-course` migration note
called its `mkdocs build --strict` warnings false positives. They were real:
on a non-`index.md` page, Zensical rewrote `../../sims/...` links (with a
query string) to `../../../sims/...`, which 404s on the live site. A scan of
the local repos for the same pattern found no other cases.

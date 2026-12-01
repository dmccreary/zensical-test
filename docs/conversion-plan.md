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
6. **Replace `hooks:` with an `overrides/main.html`** theme override
   (copy the pattern this repo uses) for every repo in the "hooks" column
   above — delete the old `hooks/`-based script only after the diff in
   step 5 comes back clean.
7. **Replace `mkdocs gh-deploy` with GitHub Actions** — copy this repo's
   `.github/workflows/docs.yml`, enable Pages-from-Actions
   (`gh api -X POST repos/OWNER/REPO/pages -f build_type=workflow`) before
   the first push, and watch for the first-push race condition where Pages
   isn't finished enabling yet.
8. **Cut over**, but keep `mkdocs build --strict` as the permanent
   safety net — it still catches nav/link breaks Zensical doesn't flag.
9. **Add the sanctioned `hooks/mkdocs_serve_warning.py`** guard (copied
   verbatim) for the transition period, removed once MkDocs is retired.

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
   built `site/`.
5. **CI check:** after pushing, the Pages-from-Actions workflow run must
   go green, then the deployed Pages preview URL must return `200`.
6. **One real visual pass per repo:** homepage, one chapter with
   MicroSims, and (if present) glossary/FAQ — not just HTTP status checks.

Steps 1–4 are candidates for one reusable `scripts/check-zensical-parity.sh`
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
- ✅ **Done — `digital-electronics`** (2026-12-01): zero-blocker case
  confirmed clean at 96 pages (vs. 27 for the template). Same `variant:
  classic` / hook / Actions-workflow / Pages-switch treatment. Also fixed
  one pre-existing (non-Zensical) broken link: the `sims/template/`
  scaffold page referenced a placeholder `./image.png` that was never
  added; removed the dead reference rather than fabricate an asset.
- ⬜ Not started: `circuit-simulator`, `information-systems`,
  `beginning-electronics`, `cybersecurity`, `robot-faces`,
  `moving-rainbow`, `learning-micropython`, `coding-club`.

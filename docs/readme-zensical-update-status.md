# README Zensical-Documentation Update

[Fleet Rollout Status](fleet-rollout-status.md) migrated 120 repos (10 pilot +
110 fleet) to also build with Zensical, but that migration only touched
`mkdocs.yml`, `docs/`, hooks/overrides, and the GitHub Actions deploy
workflow — it never touched each repo's own `README.md`. As a result, every
one of those READMEs still described MkDocs only, and several still told
readers to run `mkdocs gh-deploy`, which no longer matches how the site
actually deploys (GitHub Actions → GitHub Pages).

This pass scanned every `README.md` under `~/Documents/ws/*/README.md` (147
sibling repos), narrowed to the 118 that (a) were confirmed already migrated
(`zensical` present in `.github/workflows/docs.yml`) and (b) actually have a
`README.md` on disk, and updated each one to:

- Add a Zensical badge next to the existing MkDocs badge (both tools are
  genuinely supported — nothing MkDocs-related was removed).
- Add a short "also builds with Zensical" clause to overview prose that said
  "built with MkDocs Material".
- Add `pip install zensical` alongside `pip install mkdocs mkdocs-material`.
- Add `zensical build -s` / `zensical serve` alongside the `mkdocs`
  equivalents.
- **Correct** any stale `mkdocs gh-deploy` deployment instructions — a real
  factual fix, not just an addition — to describe the actual GitHub Actions →
  GitHub Pages flow on push to the repo's default branch.
- Add a Zensical line to the Acknowledgements/Credits list.

The 10 repos still parked on pre-existing git problems (`atam`,
`computer-science`, `economics-course`, `genai-arch-patterns`,
`personal-finance`, `public-health`, `stem-classroom-admin`,
`token-efficiency`, `us-geography`, `xapi-course`), the ones excluded as
collaborator-owned or private, the ones Dan chose to skip entirely, and
`ibook-skills` (pending its own special-cased handling) were left alone —
their READMEs are currently accurate for their actual (unmigrated) state.
`zensical-test`'s own README already documented both builders correctly and
needed no change. `ai-native-schools` and `book-dashboard` have no
`README.md` at all.

## Result

Done via 12 parallel subagents (~10 repos each), each verifying migration
status before editing, stashing/restoring any unrelated pre-existing WIP, and
committing + pushing `README.md` only, directly to the repo's own default
branch (no branches, no PRs — same standing convention as the migration
itself). **107 updated, 11 skipped, 0 blocked** — every one of the 118
target repos accounted for.

Repos skipped (all correctly — nothing to anchor the edit patterns to, or
already correct):

| Repo | Why skipped |
|---|---|
| `adding-voice-to-your-textbook` | Uncommitted WIP rewrite in progress on README.md itself; last-committed version has no applicable patterns — left untouched rather than risk stepping on Dan's draft. |
| `ai-racing-league` | README has no MkDocs/build-tool content at all (old CoderDojo-style project page). |
| `antigravity-skills` | Already correctly documents Zensical as primary, MkDocs as fallback, and the real GitHub Actions deploy — nothing stale to fix. |
| `challenger-selling` | Committed README.md is a one-line title stub; a fuller uncommitted draft exists in the working tree (left as-is, including its own not-yet-committed stale `gh-deploy` line). |
| `clocks-and-watches` | Zero MkDocs mentions anywhere in the README. |
| `dmccreary` | One-line link to another page; nothing to anchor edits to. |
| `game-of-thrones-tg` | Bare README (title + live-site link only). |
| `how-to-gas-up-the-snowblower` | Describes a committed static build with a plain `http.server` preview; no MkDocs install/build/serve/deploy content. |
| `intelligent-book-advisory-board` | Two-line stub README. |
| `superfences` | Bare README (title + live-site link only). |
| `u-of-mn-senior-projects` | Bare README (title + live-site link only). |

No repo hit a push conflict or needed anything beyond a clean rebase check;
nothing was force-pushed.

## Now-stale: the 10 repos parked at the time of this pass

This pass explicitly left alone the 10 repos then parked on real git
conflicts (`atam`, `computer-science`, `economics-course`,
`genai-arch-patterns`, `personal-finance`, `public-health`,
`stem-classroom-admin`, `token-efficiency`, `us-geography`,
`xapi-course`) because their README content was "accurate for their
actual (unmigrated) state" at the time. **All 10 have since been
resolved and migrated to Zensical** (2026-12-02, see
[fleet-rollout-status.md](fleet-rollout-status.md)) — their READMEs
now describe MkDocs only, which no longer matches reality, the same
gap this pass fixed for the other 118 repos. Not yet done; needs a
follow-up pass applying the same edit patterns to these 10.

`ibook-skills` is a separate case: its own migration did touch
`README.md` (replacing the stale `mkdocs gh-deploy` deploy section),
but was not re-checked against the full set of patterns this pass
applied (badge, "also builds with Zensical" prose, `pip install
zensical`, acknowledgements line) — worth a quick comparison before
assuming it's fully consistent with the other 118+10.

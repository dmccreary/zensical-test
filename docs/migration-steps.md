# Migration Steps: MkDocs to Zensical

[Why Zensical?](why-zensical.md) makes the case for switching. This page is
the "how" that page doesn't cover: the concrete, ordered steps this project
followed to migrate its own `mkdocs.yml`-driven site, including the gotchas
that cost real debugging time. Every command and config snippet below was
run against this repository; the version numbers and gap list are current
as of **Zensical 0.0.61** — re-check them against your own installed
version, since Zensical is still under active development.

## Prerequisites

- An existing site that builds with `mkdocs build` today, using MkDocs +
  Material for MkDocs, driven by a single `mkdocs.yml`.
- Python 3.x and a way to install packages (`pip`, or `uv` — see the
  tooling note in Step 1).
- Comfort reading a build's console output closely. Most Zensical gaps in
  this migration showed up as **silence** — an empty `site/` directory with
  no error and exit code 0 — rather than a message telling you something
  was wrong.

!!! note "This is not a rewrite"
    Zensical reads the same `mkdocs.yml` every MkDocs project already has.
    Nothing here requires touching your Markdown content, and most of it
    doesn't even require changing your config — you are adding a second
    builder to test *against* your existing one, not replacing it yet.

## Step 1 — Install Zensical alongside MkDocs

Install it into the same environment you already use for
`mkdocs`/`mkdocs-material` — there is no need for a separate one:

```bash
pip install zensical
# or, preferring the faster Rust-based installer:
uv pip install zensical
```

Confirm it installed and can at least parse your existing config:

```bash
zensical build
```

## Step 2 — Treat a silent, empty `site/` as a failure, not a pass

Zensical's build behavior is stricter to read than MkDocs' in one specific
way: unsupported config keys are silently ignored rather than rejected, and
at least one known bug (Step 4 below) produces a **clean exit with zero
output files and no warning at all**. Never trust "the command didn't
error" — always check that `site/` actually contains the pages you expect:

```bash
zensical build -s          # -s / --strict: still won't catch everything
find site -name '*.html' | wc -l
```

Compare that count against a known-good `mkdocs build --strict` run of the
same project before doing anything else.

## Step 3 — Check your `mkdocs.yml` against the known compatibility gaps

Before relying on a Zensical build, scan your config for settings and CLI
flags Zensical doesn't support yet:

**Unsupported `mkdocs.yml` settings** (as of 0.1.4): `remote_branch`,
`remote_name`, `draft_docs`, `not_in_nav`, `hooks`. (`exclude_docs` used to
be on this list too — it was silently ignored as of 0.0.61 — but is
**supported as of 0.1.4**, confirmed working in this repo: excluded files no
longer appear in `site/`, and Zensical now even flags a link into an
excluded file as broken.)

**Unsupported CLI flags**: `--theme`, `--use-directory-urls`, `--site-dir`,
`gh-deploy`, `get-deps`.

**Plugins natively supported**: `search`, `glightbox`, `minify`, `tags`,
`redirects`, `mkdocstrings`, `markdown-exec`, `meta`, `autorefs`,
`awesome-nav`, `literate-nav`, `section-index`, `table-reader`.

**Lightbox (`glightbox`) needs no config change, but it isn't identical.**
Zensical reads your existing `plugins:` entry and maps it to its own
built-in extension. Keep these differences in mind:

- **Settings that work:** `enabled`, `auto`, `manual`, `auto_themed`,
  `auto_caption`, `caption_position`, `skip_classes`, `width`, and `height`.

- **Settings silently ignored:** `touchNavigation`, `loop`, `effect`,
  `slide_effect`, `zoomable`, `draggable`, `background`, and `shadow`. Keep
  them while you still build with MkDocs.

- **Per-image control:** add `{ .off-glb }` after an image to keep it out of
  the lightbox. With `manual: true`, only images marked `{ .on-glb }` open
  in it.

- **No offline use:** Zensical's script loads the GLightbox JavaScript and
  CSS from `unpkg.com`, so the lightbox won't work offline or on a network
  that blocks that CDN.

See the
[Zensical plugin compatibility page](https://zensical.org/docs/compatibility/mkdocs/plugins/)
for the current list.

**Plugins still "in progress"** (no equivalent yet): `social` (the
Cairo-based auto-generated social-card *images* — Step 6 covers the
per-page `og:image`/`twitter:image` *tags*, which is a separate,
already-solvable problem) and `blog`.

One config addition is worth making regardless of which builder you use
day to day:

```yaml
theme:
  name: material
  variant: classic   # tells Zensical to render the Material-for-MkDocs look
```

`mkdocs-material` itself ignores the unknown `variant` key, so it's safe to
add to a config both builders read.

Keys Zensical doesn't support (`hooks:`, etc.) can usually stay in the file
rather than being deleted — Zensical ignores what it doesn't recognize
instead of erroring, which keeps the config dual-compatible. Just know
exactly what silently stops working on the Zensical side (see Step 6 for
the `hooks:` case specifically), and say so out loud rather than assuming
nothing changed.

## Step 4 — Consider dropping the `watch:` block entirely

Some sites carry a `watch:` block like this, on the assumption that
`mkdocs serve` needs it to pick up changes to `docs/` and to the config
file itself:

```yaml
watch:
  - docs
  - mkdocs.yml   # <-- unnecessary on both builders
```

That assumption is wrong on both tools — `docs_dir` and the config file are
already watched unconditionally, with no `watch:` entry required for
either:

- **mkdocs**: `commands/serve.py` calls `server.watch(config.docs_dir)` and
  `server.watch(config.config_file_path)` directly, before the user's
  `watch:` list is even applied.
- **Zensical**: `config.py` filters the config file out of
  `watched_files` with the comment "Rust already watches the theme
  directories and the config file" (and watches `docs_dir` as a matter of
  course, same as mkdocs).

This repo's own `mkdocs.yml` carries no `watch:` block at all as of this
writing — confirmed with both `zensical build -s` (page count unchanged,
25/25) and `mkdocs build --strict` (still clean) after removing it. If your
site's `watch:` list is *just* `docs` (or just the config file), you can
likely delete the whole block; keep it only if you're watching something
genuinely extra, like a shared partials directory outside `docs/`.

**There used to also be a real Zensical bug here, now fixed:** a `watch:`
entry matching the config's own filename made `zensical build` exit 0,
print no warning, and write zero files to `site/`
([zensical/zensical#934](https://github.com/zensical/zensical/issues/934)),
fixed upstream in **Zensical v0.0.62**
([commit 5c0bd36](https://github.com/zensical/zensical/commit/5c0bd36e85ab5738c9664053db4acf2bdbca83fe)).
Confirmed on 0.1.4 in this repo: adding `mkdocs.yml` back to `watch:` no
longer breaks the build (page count unchanged). Still worth checking your
installed version before assuming it's fixed if you're migrating a repo on
an older Zensical — but either way, the right move is to leave the entry
out, since it was never doing anything.

## Step 5 — Verify output matches, don't just eyeball it

Once both builders produce a non-empty `site/`, confirm they agree on the
things that actually matter to readers, not just page counts. For anything
templated (meta tags, generated navigation, anything driven by a plugin or
hook), grep the same selector out of both builds and diff them:

```bash
mkdocs build --strict && grep -iE '<meta (property|name)="(og|twitter)' site/index.html > /tmp/mkdocs-tags.txt
zensical build -s      && grep -iE '<meta (property|name)="(og|twitter)' site/index.html > /tmp/zensical-tags.txt
diff /tmp/mkdocs-tags.txt /tmp/zensical-tags.txt
```

Do this for at least one page that exercises whatever templating your site
relies on, and one plain page that doesn't — a divergence that only shows
up on one of the two tells you exactly which feature needs Step 6's
treatment.

## Step 6 — Replace `hooks:` with a theme override

`hooks:` (MkDocs' Python post-build-processing mechanism) has no Zensical
equivalent and isn't on its roadmap the way plugins are — Zensical is
moving toward a Rust "module system" instead. If your `hooks:` file injects
markup (the common case: per-page social preview meta tags driven by an
`image:` frontmatter field), you likely don't need to wait for Zensical to
support it. Check whether your theme's `base.html` exposes an
`{% block extrahead %}{% endblock %}` — both `mkdocs-material` and
Zensical's `classic` variant do — and move the logic there instead:

```yaml
theme:
  name: material
  custom_dir: overrides   # holds main.html, extending base.html
```

```html
<!-- overrides/main.html -->
{% extends "base.html" %}
{% block extrahead %}
  {{ super() }}
  {% if page and page.meta and page.meta.image %}
    <meta property="og:image" content="{{ page.meta.image }}">
    <meta name="twitter:image" content="{{ page.meta.image }}">
  {% endif %}
{% endblock %}
```

Template overrides are plain Jinja under MkDocs and MiniJinja under
Zensical — no Python involved — so this is one file that works identically
on both builders, instead of a Python `hooks:` file that only ever worked
on one. Delete the old `hooks:`-based file once the override is verified
(Step 5's diff technique) to match its output exactly; keeping both active
would double-emit the same tags under MkDocs.

(There is one legitimate use for a `hooks:` file in a repo that still builds
with both tools: a MkDocs-only guard that warns people who run `mkdocs
serve` by mistake. It changes no output and Zensical never loads it — see
Step 9.)

## Step 7 — Update your deployment: `gh-deploy` has no equivalent

`zensical gh-deploy` doesn't exist as a command. The documented replacement
is a GitHub Actions workflow that builds with Zensical and deploys through
GitHub's native "Pages from Actions" mechanism — which also means you never
get a `gh-pages` branch, sidestepping the classic "gh-pages became my
default branch" footgun that comes with `mkdocs gh-deploy`.

```yaml
# .github/workflows/docs.yml
name: Documentation
on:
  push:
    branches:
      - main
permissions:
  contents: read
  pages: write
  id-token: write
jobs:
  deploy:
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    runs-on: ubuntu-latest
    steps:
      - uses: actions/configure-pages@v6
      - uses: actions/checkout@v7
      - uses: actions/setup-python@v6
        with:
          python-version: 3.x
      - run: pip install zensical
      - run: zensical build --clean
      - uses: actions/upload-pages-artifact@v5
        with:
          path: site
      - uses: actions/deploy-pages@v5
        id: deployment
```

Before your first push, enable the "GitHub Actions" Pages source — either
in the repo's Settings → Pages UI, or via the API:

```bash
gh api -X POST repos/OWNER/REPO/pages -f build_type=workflow
```

**Race-condition gotcha:** if you push to `main` before that Pages source
finishes enabling, the triggered run can fail with "Get Pages site failed.
Please verify that the repository has Pages enabled..." even though your
build itself was fine. Just rerun it once Pages is confirmed enabled:

```bash
gh run rerun <run-id> --repo OWNER/REPO
gh run watch <run-id> --repo OWNER/REPO --exit-status
```

## Step 8 — Cut over, but keep `mkdocs build --strict` as your safety net

Once Steps 3-7 are done and Step 5's diffs come back clean, you can make
`zensical build`/`zensical serve` your day-to-day commands — they're
faster. But don't retire `mkdocs build --strict` yet: it still catches
things Zensical doesn't flag today, like nav omissions and broken internal
links. Run it as the authoritative correctness check before calling any
change verified, even on a project whose everyday builds already use
Zensical. This project's own [AGENTS.md](https://github.com/dmccreary/zensical-test/blob/main/AGENTS.md)
encodes exactly this rule for coding agents working in this repo.

## Step 9 — During the transition, warn anyone who still runs `mkdocs serve`

**Recommended for every site designed for Zensical — new or migrated — for as
long as MkDocs is still installed alongside it.** Nothing stops someone from
typing `mkdocs serve` out of habit (it can even be installed in the same
conda environment as Zensical), and it starts without complaint while
rendering the book differently. The most visible difference: MkDocs does not
rewrite relative `<iframe src>` paths, so a MicroSim embedded as
`sims/<id>/main.html` from a page at the docs root shows as a broken frame,
whereas both `zensical build` and `zensical serve` rewrite it to
`../sims/<id>/main.html`. Nothing tells the reader they are looking at the
wrong renderer. A bug report blaming `zensical serve` for exactly this
symptom ([zensical/zensical#943](https://github.com/zensical/zensical/issues/943))
was closed as not reproducible: the behavior it described is what `mkdocs
serve` does, not what `zensical serve` does.

A small MkDocs-only hook turns that silent confusion into a clear warning.
Save it as `hooks/mkdocs_serve_warning.py`:

```python
"""MkDocs-only hook: warn when this site is previewed with `mkdocs serve`."""

import logging
import sys

log = logging.getLogger("mkdocs.hooks.serve-warning")

# One logical line per sentence group, no manual padding: in a terminal
# MkDocs' log formatter wraps each line to the window width and indents
# continuation lines itself, so hand-aligned text ends up double-indented.
MESSAGE = (
    "You are running `mkdocs serve`, but this site is built and deployed "
    "with Zensical.\n"
    "MkDocs renders it differently: it does not rewrite relative <iframe src> "
    "paths, so MicroSims embedded from top-level pages appear as broken "
    "frames in this preview.\n"
    "Use `zensical serve` instead (see AGENTS.md)."
)


def _subcommand():
    """The mkdocs subcommand actually typed: the first non-option argument."""
    return next((arg for arg in sys.argv[1:] if not arg.startswith("-")), None)


def on_startup(command, dirty):
    # `mkdocs serve --clean` reports command == "build", so also check argv.
    if command == "serve" or _subcommand() == "serve":
        log.warning(MESSAGE)
```

and register it in `mkdocs.yml`:

```yaml
hooks:
  - hooks/mkdocs_serve_warning.py
```

Four things make this safe and useful:

- **Zensical never loads it.** `hooks:` entries are ignored by Zensical (an
  import probe confirmed this on 0.0.62 and 0.0.63), so the file only ever
  runs under MkDocs and the same `mkdocs.yml` stays valid for both builders.
- **It warns on `serve` only, never on `build`.** A warning during `mkdocs
  build` would make `mkdocs build --strict` — your authoritative check from
  Step 8 — fail.
- **It checks `sys.argv` as well as `command`.** MkDocs reports `mkdocs serve
  --clean` as `command == "build"`, which would otherwise slip through.
- **Don't hand-indent the message.** In a real terminal MkDocs wraps each
  line and indents continuation lines by 11 columns on its own.

Customize the message with a page from your own site that is actually
affected. When the transition ends and MkDocs is no longer installed, delete
`hooks/` and the `hooks:` entry.

## Quick-reference: known gaps as of Zensical 0.1.4

| Gap | Symptom | Workaround |
|---|---|---|
| `social` plugin (auto-generated card *images*) not implemented | No Cairo-composited social card for pages without their own `image:` | Give every page its own `image:` frontmatter (Step 6 covers the resulting meta tags) |
| `hooks:` unsupported | Any Python post-build logic silently never runs | Move markup-injecting logic to a `theme.custom_dir` template override (Step 6) |
| `gh-deploy` has no equivalent | `Error: No such command 'gh-deploy'` | GitHub Actions + Pages-from-Actions workflow (Step 7) |
| Lightbox loads from `unpkg.com` | Image lightbox doesn't work offline or where the CDN is blocked | None tested in this repo (Step 3) |

**Fixed, no longer gaps:** `exclude_docs:` was silently ignored as of 0.0.61
— fixed as of 0.1.4 (confirmed in this repo). Self-referencing `watch:`
entries used to exit 0 with an empty `site/`
([#934](https://github.com/zensical/zensical/issues/934)) — fixed as of
v0.0.62 (confirmed in this repo on 0.1.4). Still worth re-checking both
against the exact version you install for a new migration, since this table
reflects what's been verified in *this* repo, not a guarantee for every
version in between.

## Verification checklist

- `zensical build -s` produces the same page count as `mkdocs build
  --strict`.

- `mkdocs.yml` has been checked against the unsupported-settings and
  unsupported-flag lists in Step 3.

- Templated output (meta tags, or anything else a `hooks:` file used to
  produce) has been diffed between both builders, not just visually
  skimmed.

- Deployment no longer depends on `mkdocs gh-deploy`.

- `mkdocs build --strict` still runs as the authoritative check, even after
  `zensical build` becomes the everyday command.

- While MkDocs is still installed, the `mkdocs serve` warning hook from
  Step 9 is in place, and `mkdocs build --strict` still exits clean with it.

## Further reading

- [Why Zensical?](why-zensical.md) — the architectural case for making this
  switch at all.
- [Background on Web Publishing Tools](background-on-web-publishing-tools.md) —
  where MkDocs and Zensical sit in six decades of publishing-tool history,
  plus an interactive look at sequential versus parallel build scheduling.
- [References](references.md) — links to the Zensical docs, GitHub
  organization, and issue tracker.

---
title: Zensical Fleet Migration Status
description: Horizontal bar chart showing the final status of the 130-repo Zensical migration -- repos converted with no errors, repos with open issues, and repos where the conversion left a real feature broken.
image: sims/zensical-migration-status-chart/zensical-migration-status-chart.png
og:image: sims/zensical-migration-status-chart/zensical-migration-status-chart.png
twitter:image: sims/zensical-migration-status-chart/zensical-migration-status-chart.png
social:
   cards: false
quality_score: 0
---

# Zensical Fleet Migration Status

<iframe src="main.html" height="304px" width="100%" scrolling="no"></iframe>

[Run the Zensical Fleet Migration Status MicroSim Fullscreen](./main.html){ .md-button .md-button--primary }

## About This MicroSim

This chart summarizes the outcome of converting the 132 `dmccreary`-owned
textbook repositories to also build with [Zensical](https://zensical.org/),
tracked in [Fleet Rollout Status](../../fleet-rollout-status.md):

- **No Errors** — migrated with nothing worth flagging.
- **Open Issues** — migrated successfully, but surfaced a genuine
  pre-existing content gap (a missing image, a broken cross-reference, a
  dropped third-party plugin, etc.) documented in the repo's own
  `docs/TODO.md` rather than fabricated.
- **Conversion Failed** — migrated and deployed, but the switch to
  Zensical left a real, previously-working feature broken in production
  (not just a missing asset), typically because it depended on a
  `hooks:` entry that Zensical doesn't run. Currently **zero** repos are
  in this bucket: all 3 that ever were (`ai-for-ee-research` and
  `intelligent-textbooks`'s slide viewers, and `microsims`'s 232 legacy
  MicroSim redirect URLs) have since been fixed with a hook-free,
  committed-static-file replacement — see
  [Fleet Rollout Status](../../fleet-rollout-status.md) for each
  writeup. The two that also had other, unrelated pre-existing content
  gaps moved to "Open Issues" rather than "No Errors" once their actual
  regression was fixed.

## How to Use

Hover over either bar to see the exact repository count in a tooltip. The
count is also printed at the end of each bar.

## Iframe Embed Code

You can add this MicroSim to any web page by adding this to your HTML:

```html
<iframe src="https://dmccreary.github.io/zensical-test/sims/zensical-migration-status-chart/main.html"
        height="304px"
        width="100%"
        scrolling="no"></iframe>
```

## Notes

This is a project-status visualization rather than classroom content, so
it doesn't carry a grade level, duration, or assessment criteria the way
a teaching MicroSim would. Anyone reviewing the rollout can read it in a
few seconds: hover a bar for the exact count, or read the printed label.

## References

1. [Fleet Rollout Status](../../fleet-rollout-status.md) — the full
   per-repo breakdown these two counts summarize.
2. [Chart.js Documentation](https://www.chartjs.org/docs/latest/)

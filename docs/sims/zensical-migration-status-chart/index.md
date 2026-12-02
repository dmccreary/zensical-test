---
title: Zensical Fleet Migration Status
description: Horizontal bar chart showing the final status of the 130-repo Zensical migration -- repos converted with no errors vs. repos with open issues.
image: sims/zensical-migration-status-chart/zensical-migration-status-chart.png
og:image: sims/zensical-migration-status-chart/zensical-migration-status-chart.png
twitter:image: sims/zensical-migration-status-chart/zensical-migration-status-chart.png
social:
   cards: false
quality_score: 0
---

# Zensical Fleet Migration Status

<iframe src="main.html" height="244px" width="100%" scrolling="no"></iframe>

[Run the Zensical Fleet Migration Status MicroSim Fullscreen](./main.html){ .md-button .md-button--primary }

## About This MicroSim

This chart summarizes the outcome of converting the 132 `dmccreary`-owned
textbook repositories to also build with [Zensical](https://zensical.org/),
tracked in [Fleet Rollout Status](../../fleet-rollout-status.md). Every
repository was converted successfully; the two bars split that result by
whether the migration surfaced any genuine pre-existing content gap
(missing images, broken cross-references, dropped third-party plugins,
etc.) worth flagging in the repo's own `docs/TODO.md`.

## How to Use

Hover over either bar to see the exact repository count in a tooltip. The
count is also printed at the end of each bar.

## Iframe Embed Code

You can add this MicroSim to any web page by adding this to your HTML:

```html
<iframe src="https://dmccreary.github.io/zensical-test/sims/zensical-migration-status-chart/main.html"
        height="244px"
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

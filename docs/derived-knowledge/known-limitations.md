---
knowledge_kind: derived
managed_by: sync-chart-knowledge
source_paths:
  - AGENTS.md
  - package.json
  - knowledge-sources.yml
  - src/charts/charts.ts
  - src/enums/index.ts
  - src/types/chart.types.ts
  - src/components/chart/chart.ts
  - website/docs/tutorials/charts/gauge.mdx
---

# Known Limitations and Decision Boundaries

This page gathers limitations that affect retrieval answers across several API and tutorial pages. It distinguishes
confirmed runtime boundaries from unresolved repository contradictions.

## Runtime boundaries

### Word cloud is not registered

`ChartType.WordCloud` and `ChartEventType.WordClick` exist, but `SUPPORTED_CHARTS` does not register a word-cloud
implementation. Do not claim that `<md-chart type="wordCloud">` is supported.

### Gauge is experimental

Gauge is registered in `SUPPORTED_CHARTS`, but its tutorial marks it as not ready. Describe it as available for
evaluation rather than generally production-ready until the tutorial status changes.

### Streaming-only push

`ChartComponent.pushData()` appends data only when `type` is `streaming`. Calls for other chart types are ignored and
logged through the project debug logger.

### Callbacks cannot be represented in JSON

Function-valued options such as `onReady`, `onRender`, `onSegmentClick`, and formatters must be assigned through a
JavaScript property. JSON attributes can represent data but cannot preserve executable callbacks.

## Repository contradictions

### Lit major version needs an owner decision

`AGENTS.md` describes the project as Lit 2, while `package.json` declares Lit 3.3.2. Do not silently select one
description when producing compatibility guidance.

### Generic `ChartData` retains technical debt

The generic `ChartData` alias contains `any`, while contribution rules forbid new `any` usage. Chart-specific data
types remain the authority for accepted inputs; the broad alias must not be interpreted as universal shape support.

## Generated delivery boundary

`generated-corpus/` is not maintained knowledge. It is ignored PageIndex output produced from `website/docs/`,
`docs/`, `docs/derived-knowledge/`, and repository-root `README.md`, `DEBUG.md`, and `CHANGELOG.md`. Update the
owning source and regenerate the delivery rather than editing or committing it.

The machine-readable status of unresolved items remains in `known_conflicts` within `knowledge-sources.yml`.

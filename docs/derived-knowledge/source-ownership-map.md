---
knowledge_kind: derived
managed_by: sync-chart-knowledge
source_paths:
  - src/index.ts
  - src/charts/charts.ts
  - src/charts/.internal
  - src/charts/.plugins
  - src/components
  - src/core
  - src/helpers
  - src/types
  - src/enums
---

# Source Ownership Map

Use this map to find the strongest repository evidence for a question. Derived knowledge summarizes relationships but
never overrides the owning source.

| Question                                      | Primary authority                         | Supporting evidence                                     |
| --------------------------------------------- | ----------------------------------------- | ------------------------------------------------------- |
| Which chart type can be instantiated?         | `src/charts/charts.ts`                    | `src/enums/index.ts` defines names but not registration |
| What exact API name or accepted type is used? | `src/types/`, chart `*.types.ts`, exports | Generated TypeDoc under `website/docs/api/`             |
| What is the default value?                    | `getDefaultOptions()` and class defaults  | Base defaults in `src/charts/.internal/chart.ts`        |
| How is input data transformed?                | Concrete chart and family implementation  | Data helpers and chart-specific types                   |
| Which event is emitted and with what payload? | Event types plus dispatch implementation  | `ChartEventType`, plugins, legend, tooltip, component   |
| Which plugins are active?                     | `Chart.render()` and `setupPlugins()`     | `PluginId` and individual plugin implementations        |
| How does `<md-chart>` react to properties?    | `src/components/chart/chart.ts`           | Lit converters and component tests                      |
| How are themes and global settings resolved?  | `src/core/`                               | Chart wrapper option and theme resolution               |
| What is verified at an edge case?             | `test/**/*.spec.ts`                       | Implementation explains behavior not covered by tests   |
| What should an application do?                | `website/docs/tutorials/` and examples    | API pages provide exact symbol details                  |
| What changed historically?                    | `CHANGELOG.md`                            | Version-qualified migration or release documentation    |

## Module responsibilities

- `src/charts/.internal/`: shared wrapper lifecycle, defaults, rendering, event queue, and Chart.js ownership.
- `src/charts/.plugins/`: accessibility, bootstrap, performance, selection, and focused feature plugins.
- `src/charts/<type>/`: chart-specific configuration, data normalization, options, and specialized plugins.
- `src/components/`: Lit integration, global configuration elements, and browser lifecycle handling.
- `src/core/`: themes, colors, settings, HTTP, debugging, and Chart.js conversion.
- `src/helpers/`: reusable data, formatting, color, DOM, and object utilities.
- `src/types/` and `src/enums/`: shared public contracts and identifiers.

## Documentation ownership

- TypeDoc owns symbol-level API reference.
- Tutorials and examples own recommended application usage.
- `docs/` owns contributor architecture and maintenance guidance.
- `docs/derived-knowledge/` owns cross-cutting indexes and synthesis that does not fit one existing page.
- `generated-corpus/` owns nothing; it is an ignored PageIndex delivery root generated from maintained sources.

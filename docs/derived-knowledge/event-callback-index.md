---
knowledge_kind: derived
managed_by: sync-chart-knowledge
source_paths:
  - src/enums/index.ts
  - src/types/chart.event.types.ts
  - src/types/chart.types.ts
  - src/types/chart.legend.types.ts
  - src/charts/.internal/chart.ts
  - src/charts/legend/legend.ts
  - src/charts/tooltip/tooltip.helper.ts
  - src/charts/xy/xy.ts
  - src/charts/xy/category-segment-selectable.plugin.ts
  - src/charts/map/map.ts
  - src/charts/progress/segment-clickable.plugin.ts
  - src/components/chart/chart.ts
---

# Event and Callback Routing Index

This index explains how event mechanisms connect across the component, chart wrapper, and options. It intentionally
does not duplicate every callback signature from TypeDoc.

## Delivery mechanisms

| Mechanism            | Registration surface                          | Delivery behavior                                                             |
| -------------------- | --------------------------------------------- | ----------------------------------------------------------------------------- |
| Option callback      | JavaScript object assigned to chart options   | Called directly by the feature that owns the option                           |
| DOM-compatible event | `addEventListener()` on `<md-chart>`          | Dispatched from the chart root and bubbles according to `ChartEvent` defaults |
| Queued chart event   | `chartElement.onEvent()` or `Chart.onEvent()` | A matching lifecycle event is queued until a handler is registered            |

`ChartEvent<TData>` extends `Event`. Its optional `context` contains normalized `data`, the chart wrapper, and the
original DOM or Chart.js event when available. `getData()` returns only the normalized payload.

## User-facing routes

| Event or callback                        | Primary owner                               | Routing note                                                                    |
| ---------------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------- |
| `onReady` / `ready`                      | Bootstrap lifecycle and base `ChartOptions` | Callback belongs in options; queued event can be consumed through `onEvent()`   |
| `onRender` / `render`                    | Bootstrap lifecycle and `RenderEvent`       | Render payload contains a render count                                          |
| `performanceTrack`                       | `PerformancePlugin`                         | Available only when `enablePerformance` is enabled                              |
| `legend.onItemClick` / `legendItemClick` | `Legend` and `LegendOptions`                | The legend callback and DOM event use a normalized `LegendItem` context         |
| `tooltipClick`                           | Tooltip helper                              | Dispatched from the tooltip element                                             |
| `onCategoryActive` / `pointsActive`      | `XYChart`                                   | Callback receives active category elements; a DOM event is also dispatched      |
| `onSegmentClick` / `segmentItemClick`    | XY selection and progress selection plugins | Callback receives chart-specific selection data; DOM event reports selection    |
| `categoryLabelClick`                     | XY category selection plugin                | Dispatched when selectable category labels change                               |
| `onPointClick` / `mapPointClick`         | `MapChart`                                  | Map calls `onPointClick` when supplied; otherwise it dispatches `mapPointClick` |

## Enum values that are not standalone feature events

`ChartEventType` also contains native input names such as `wheel`, `mousedown`, `mousemove`, `mouseup`, `mouseleave`,
and `dblclick`. These are used internally for interaction wiring and should not be documented as custom chart output.

`themeChange`, `legendItemSelect`, and `legendItemUnselect` coordinate component or chart state internally.
`wordClick` exists in the enum, but no word-cloud implementation is registered at runtime.

## Integration constraints

- Assign callbacks through JavaScript properties. JSON attributes cannot preserve functions.
- Register DOM listeners once and remove them during host cleanup.
- Wait for the component to create its chart before calling `onEvent()`.
- Use the exact case-sensitive string from `ChartEventType`.
- Consult generated TypeDoc for the precise payload type before persisting or forwarding event data.

See `website/docs/tutorials/advanced/events-and-states.mdx` for application examples.

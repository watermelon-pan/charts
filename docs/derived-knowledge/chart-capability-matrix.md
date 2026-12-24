---
knowledge_kind: derived
managed_by: sync-chart-knowledge
source_paths:
  - src/charts/charts.ts
  - src/enums/index.ts
  - src/charts/*/*.ts
  - src/charts/*/*.types.ts
  - src/charts/gauge/gauge.type.ts
  - src/charts/donut/types.ts
---

# Chart Capability Matrix

This matrix connects runtime registration, wrapper inheritance, data ownership, and distinctive behavior. It is a
cross-chart index rather than an API reference. Follow the linked chart tutorial and generated TypeDoc for complete
options.

## Runtime chart families

| Runtime type | Wrapper inheritance                | Data family         | Distinctive behavior                                                        |
| ------------ | ---------------------------------- | ------------------- | --------------------------------------------------------------------------- |
| `area`       | `AreaChart → LineChart → XYChart`  | XY                  | Line behavior with filled datasets                                          |
| `bar`        | `BarChart → XYChart`               | XY                  | Horizontal category/value orientation and optional segment selection        |
| `column`     | `ColumnChart → BarChart → XYChart` | XY                  | Vertical bar rendering through the bar family                               |
| `donut`      | `DonutChart → PieChart → Chart`    | Pie/donut           | Pie behavior with a cutout and center-label plugin                          |
| `gauge`      | `GaugeChart → Chart`               | Gauge-specific      | One value rendered against named scales; currently documented as unfinished |
| `line`       | `LineChart → XYChart`              | XY                  | Ordered series, line styles, thresholds, and category activation            |
| `map`        | `MapChart → Chart`                 | Map-specific        | Geographic features, points, point shapes, routes, zoom, and pan            |
| `pie`        | `PieChart → Chart`                 | Pie                 | Part-to-whole segments, legend selection, and segment interaction           |
| `progress`   | `ProgressChart → Chart`            | Progress-specific   | Linear bar or radial ring strategy                                          |
| `range`      | `RangeChart → LineChart → XYChart` | XY                  | Filled range derived from line-family datasets                              |
| `sparkline`  | `SparklineChart → LineChart`       | XY                  | Compact line presentation with reduced interaction options                  |
| `streaming`  | `StreamingChart → XYChart`         | XY with incremental | Interval callback or external `pushData()` updates                          |

The authoritative runtime list is `SUPPORTED_CHARTS` in `src/charts/charts.ts`. `ChartType.WordCloud` exists in the
enum but has no registry entry, so it is not instantiable through `createChart()` or `<md-chart>`.

## Shared capability groups

### XY family

Area, bar, column, line, range, sparkline, and streaming normalize XY data and share category/value axes, datasets,
legend and tooltip behavior, thresholds, and common accessibility infrastructure through `XYChart`.

Capabilities can still be narrowed by a subtype. For example, `SparklineChartOptions` omits `scrollDirection`,
`onSegmentClick`, and `onCategoryActive`. Do not infer that every `XYChart` option is public on every subtype.

### Composition family

Pie and donut share pie data normalization and segment behavior. Donut adds cutout/center presentation on top of pie;
it does not introduce a separate generic data model.

### Specialized families

Map, gauge, and progress own specialized data contracts. Progress delegates rendering to linear and radial strategies.
Map requires geographic features through options in addition to point/route data. Gauge is registered but remains
marked as work in progress by its tutorial.

## Related source documents

- `website/docs/tutorials/chart-selection.mdx` explains when to choose each chart.
- `website/docs/tutorials/data-formats.mdx` provides supported input shapes.
- `website/docs/api/` contains generated symbol-level API reference.

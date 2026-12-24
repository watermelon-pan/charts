# Charts Architecture

## Overview

Charts is a web-component charting library built around a public `<md-chart>` integration layer, chart wrapper
classes, Chart.js, and focused plugins. The library uses light DOM for its Lit component and renders Chart.js into a
canvas owned by that component.

The main layers are:

```text
Application or framework
        |
        v
<md-chart> / ChartComponent
        |
        v
createChart() and SUPPORTED_CHARTS
        |
        v
Chart base class
        |
        +--> XYChart --> line, area, range, bar, column, sparkline, streaming
        |
        +--> pie --> donut
        |
        +--> map, gauge, progress
        |
        v
Chart.js configuration and plugins
```

## Public entry points

`src/index.ts` exports charts, components, core settings, enums, helpers, and public types.

Applications normally use one of two integration paths:

1. `<md-chart>` for declarative framework integration;
2. `createChart()` for imperative canvas-based integration.

`newChart()` creates a raw Chart.js instance and bypasses library wrappers, themes, accessibility behavior, legend,
tooltip, and lifecycle integration. It should only be used when direct Chart.js behavior is specifically required.

## Runtime chart registry

`src/charts/charts.ts` owns `SUPPORTED_CHARTS`, the runtime mapping from `ChartType` to chart implementation classes.
`createChart()` resolves the requested type through this map, creates the wrapper, calls `render()`, and returns the
live chart instance.

The registry is the authority for runtime support. A value present only in `ChartType` is not sufficient to make it
instantiable.

## Component layer

`ChartComponent` owns:

- reactive `type`, `data`, `dataUrl`, `options`, and `states` properties;
- JSON-to-object conversion for attribute and framework compatibility;
- the canvas element and its accessibility attributes;
- chart creation and destruction;
- resize observation;
- theme change forwarding;
- controlled selection state;
- public `updateProperty()`, `onEvent()`, `pushData()`, and `forceUpdate()` methods.

The component disables Shadow DOM and returns itself from `createRenderRoot()`. Component styles must therefore be
scoped with the project helpers.

When `type`, `data`, or `options` changes, the component recreates the chart wrapper through `initChart()`. When
`states` changes, it updates the supported selection controllers instead of creating a new chart.

## Chart wrapper layer

`Chart<TData, TOptions>` owns shared chart behavior:

- option merging;
- theme and color resolution;
- render, update, resize, and destroy lifecycle;
- plugin registration;
- Chart.js API creation;
- legend integration;
- custom event dispatch and queued lifecycle events;
- shared value and tooltip formatting.

Concrete chart classes implement:

- `getType()`;
- `getTableData()`;
- `getConfiguration()`;
- `getDefaultOptions()`;
- `setupPlugins()`;
- `getTooltipItems()`.

`XYChart` adds common category/value axes, data normalization, datasets, thresholds, scrolling, hover behavior,
segment selection, and category activation. Line- and bar-family charts inherit most of their behavior from it.

## Data flow

The declarative data path is:

```text
attribute or property
  -> Lit converter / willUpdate()
  -> ChartComponent.initChart()
  -> createChart()
  -> chart-specific data normalization
  -> Chart.js labels and datasets
  -> render and accessibility output
```

Generic XY charts accept table or row-oriented JSON data. Pie and donut additionally accept simple records. Map,
gauge, and progress own specialized data types.

Chart-specific types are the authority for accepted data. The generic `ChartData` type is intentionally broad and
should not be used to infer that every shape works for every chart.

## Option resolution

The base constructor merges options in this order:

```text
Chart defaults
  <- chart-specific defaults
  <- caller options
```

Documentation must verify default values against this merged behavior. A value shown in a chart-specific defaults
object can still inherit or override a base default.

## Plugin system

Library plugins extend `Plugin<TChart>`, return a stable ID, and expose a Chart.js plugin without owning a stale chart
reference. The base `Chart.render()` currently registers bootstrap and accessibility-core plugins, and conditionally
registers performance tracking. `setupPlugins()` contributes chart-specific accessibility and feature plugins.

Plugin IDs should come from `PluginId`. Plugins that allocate listeners, DOM, timers, tooltips, or cached objects must
release them during chart destruction.

The bootstrap plugin emits queued `render` and `ready` events and invokes `onRender` and `onReady`. The performance
plugin emits timing events only when `enablePerformance` is enabled.

## Event paths

The library has three event paths:

1. option callbacks for configuration-owned behavior;
2. DOM-compatible `ChartEvent` objects for user interactions;
3. queued events consumed through `onEvent()` for render, ready, and performance timing.

Every `ChartEvent<TData>` may contain normalized data, the originating chart wrapper, and the original browser or
Chart.js event.

## Lifecycle and cleanup

The component lifecycle and chart lifecycle are related but distinct:

```text
connectedCallback()
  -> Lit update
  -> ChartComponent.updated()
  -> chart creation and render

disconnectedCallback()
  -> component listener cleanup
  -> resize-observer cleanup
  -> chart.destroy()
  -> Chart.js and plugin cleanup
```

Every event listener, observer, timer, tooltip, and Chart.js instance must have a matching cleanup path. See
`docs/LIT_LIFECYCLE.md` for the detailed Lit update order.

## Knowledge ownership

Documentation ownership follows `knowledge-sources.yml`:

- public types and JSDoc own API facts;
- implementations own defaults and runtime behavior;
- TypeDoc exposes generated API reference;
- tutorials and examples own recommended usage;
- this directory owns contributor architecture;
- `CHANGELOG.md` owns version history.

When architecture changes, update this document and the affected mappings in the same pull request.

# Development Guidelines

This is a **Lit 2 + Chart.js 4** web components charting library written in **TypeScript 5**. All code contributions — whether new features, bug fixes, or refactoring — must follow the standards below. These guidelines also serve as the basis for code review.

## 1. Lit Web Component Patterns

- Components must use `@safeCustomElement(tag)` decorator (not `@customElement`)
- This project uses **light DOM** (`static disableShadowRoot = true`) — never introduce Shadow DOM
- Use `wrapSelector()` helper for styles to replace `:host` with the tag name in light DOM
- Reactive properties must use `@property()` with proper converters; use `objectConverter` for complex objects
- Lifecycle order must be respected: `constructor` → `connectedCallback` → `willUpdate` → `render` → `updated` → `disconnectedCallback`
- Event listeners registered in `connectedCallback()` must be removed in `disconnectedCallback()`
- Use `willUpdate()` for converting JSON strings to objects (framework compatibility)
- Avoid direct DOM manipulation — prefer Lit's declarative template syntax

```typescript
// BAD: Shadow DOM
@customElement('my-chart')
class MyChart extends LitElement { ... }

// GOOD: Light DOM with safe registration
@safeCustomElement(tag)
export class MyChart extends LitElement {
  static tag = tag;
  static disableShadowRoot = true;

  disconnectedCallback() {
    super.disconnectedCallback();
    this.chart?.destroy();  // Always clean up chart instance
  }
}
```

## 2. Chart Architecture

- New chart types must extend the base `Chart` class from `src/charts/.internal/chart.ts`
- XY-based charts (bar, line, area, column) must extend `XYChart`
- **Chart data types must follow `<Type>ChartData` naming**: e.g., `MapChartData`, `PieChartData`, `GaugeChartData`. The class declaration should read `class MapChart extends Chart<MapChartData, MapChartOptions>`
- Subclasses must implement all abstract methods: `getType()`, `getTableData()`, `getConfiguration()`, `getDefaultOptions()`, `setupPlugins()`, `getTooltipItems()`
- Core plugins (`BootstrapPlugin`, `A11yCorePlugin`, `A11yChartPlugin`, `PerformancePlugin`) must always be registered in `setupPlugins()`
- Chart.js configuration should be built in `getConfiguration()`, not scattered across methods
- Always call `super` in lifecycle hooks: `afterDatasetCreated()`, `afterRender()`, `onThemeChanging()`

## 3. Plugin System

- Plugins must extend `Plugin<TChart>` from `src/charts/.plugins/plugin.ts`
- Each plugin must implement `id()` and `getCJPlugin()`
- **ALL plugin IDs must be registered in the `PluginId` enum** and returned via `PluginId.xxx` — never hardcode string IDs
- Plugins must clean up resources (event listeners, cached objects, DOM elements) in a `cleanup()` or `destroy()` method
- Plugins access the chart via `this.chart` — never store stale references
- Keep plugins focused on a single concern (e.g., accessibility, scrollbar, labels)

## 4. TypeScript Conventions

- **Strict mode is enabled** — no implicit `any`, `null`, or `undefined`
- **`any` is strictly forbidden** — use `unknown`, generics, or proper interfaces instead. If a type is truly dynamic, use `unknown` and narrow with type guards
- **All function parameters must have explicit type annotations** — no untyped parameters
- **Functions with no return value must explicitly declare `void`** — never omit the return type
- Use `interface` for object shapes, `type` for unions/intersections
- No `I` prefix on interfaces (use `ChartOptions`, not `IChartOptions`)
- Use generics for chart classes: `Chart<TData extends ChartData, TOptions extends ChartOptions>`
- Use path aliases: `~types`, `~types/*`, `~enums` — never use deep relative imports for types/enums
- **Imports from `core/` and `helpers/` must use relative paths consistently** — never use `src/core` or `src/helpers` as absolute-looking paths; use `../../core` or `../../helpers` from chart files
- Chart-specific types go in the chart's own folder (e.g., `line.types.ts`), shared types go in `src/types/`
- Avoid type assertions (`as`) unless justified with a comment
- Exported functions and public methods should have explicit return types

```typescript
// BAD
import { ChartType } from '../../../enums';
const opts: any = {};
function process(data) { ... }
function reset() { ... }

// GOOD
import { ChartType } from '~enums';
const opts: ChartOptions = {};
function process(data: ChartData): void { ... }
function reset(): void { ... }
```

## 5. Naming Conventions

Review all names (variables, functions, parameters, types, files) for clarity and precision. Names must be self-explanatory and unambiguous.

### General Rules

- **Names must accurately describe what they represent** — if a reviewer has to read the implementation to understand the name, it needs to be renamed
- **Avoid vague or generic names**: `data`, `info`, `item`, `value`, `result`, `temp`, `obj`, `val`, `flag` are forbidden as standalone names. Always add a qualifier: `chartData`, `tooltipItem`, `scaleValue`
- **Boolean names must read as yes/no questions**: use `is`, `has`, `should`, `can`, `enable` prefixes (e.g., `isVisible`, `hasRoutes`, `shouldAnimate`, `enableScale`)
- **Avoid negated booleans**: use `isEnabled` instead of `isNotDisabled`, `isVisible` instead of `isNotHidden`
- **Avoid abbreviations** unless universally understood: `config` (ok), `opts` (ok), `cfg` (bad), `ctx` (ok in Canvas 2D context), `cb` (bad — use `callback` or a descriptive name)

### Function & Method Naming

- **Use verb + noun pattern** for actions: `createTooltip()`, `updateScale()`, `destroyChart()`, `parseDataPoints()`
- **Event handlers must use `on` prefix**: `onClick`, `onMouseMove`, `onThemeChange`
- **Transformation functions use `to` or `transform` prefix**: `toDataView()`, `transformByCategory()`
- **Avoid redundant context in method names**: inside `class Tooltip`, use `show()` not `showTooltip()`

### Variable & Parameter Naming

- **Avoid single-letter names** except `i`, `j`, `k` for loop counters and `x`, `y` for coordinates
- **No underscore-prefixed local variables** (`_data`, `_colors`) — rename to something meaningful instead
- **Collection names must be plural**: `features` not `featureList`, `routes` not `routeArray`
- **Use consistent naming pairs**: `from/to`, `start/end`, `min/max`, `source/target`, `show/hide`, `create/destroy`

### Type & Interface Naming

- **PascalCase** for all types and interfaces: `PointStyle` not `pointStyle`
- **Enum values must be PascalCase**: `MapStyle.Choropleth` not `MapStyle.CHOROPLETH`
- **Generic type parameters**: single uppercase letter with optional descriptor (`T`, `TData`, `TOptions`)
- **Event-related types** should end with `Event` or `EventContext`: `ChartClickEvent`, `TooltipEventContext`

### Naming Consistency Across API

- **Option names must be consistent** between TypeScript types and documentation — if the type says `routeOption`, documentation must also say `routeOption`, not `routeOptions`
- **Renamed APIs must be updated everywhere** (types, implementation, docs, examples) in the same PR
- **Callback props use `on` prefix**: `onClick`, `onHover`, `onLabelFilter` — not `handleClick` or `clickCallback`

```typescript
// BAD: vague, ambiguous, inconsistent
let data: any;
let flag = true;
const _items = list.filter(d => d.value > 0);
function process(d, n) { ... }
interface pointStyle { ... }

// GOOD: clear, precise, unambiguous
let chartDataPoints: ChartDataPoint[];
let isFilterEnabled = true;
const activeItems = list.filter(item => item.value > 0);
function filterActivePoints(points: Point[], threshold: number): Point[] { ... }
interface PointStyle { ... }
```

## 6. Security

- No hardcoded secrets, API keys, tokens, or passwords in source code
- Avoid `innerHTML` or `unsafeHTML` — use Lit's template syntax for safe rendering
- Sanitize any user-provided data before rendering (chart labels, tooltips, etc.)
- Check for XSS vectors in tooltip content and custom label renderers

## 7. Performance & Memory

- Always destroy Chart.js instances in `disconnectedCallback()` to prevent memory leaks
- Remove all event listeners when component disconnects — **every `addEventListener` must have a corresponding `removeEventListener`**, including in plugins
- Avoid re-creating chart instances on every property change — use `chart.update()` when possible
- Watch for expensive operations in `updated()` — it fires on every reactive property change
- Do not perform heavy computation in `render()` — move it to `willUpdate()` or cache results
- Be careful with `chartjs-plugin-zoom` and `chartjs-plugin-annotation` — they can cause perf issues with large datasets
- **Avoid `JSON.parse(JSON.stringify())` for deep cloning** — use the project's `deepClone()` utility from `src/helpers/utils.ts`, or targeted shallow copies when full depth is unnecessary
- **No magic numbers** — extract hardcoded numeric values into named constants (pixel offsets, multipliers, thresholds, ranges, etc.)
- **Max function nesting depth is 3 levels** — if a function has deeper nesting (if/for/while inside each other), refactor by extracting inner logic into separate helper functions
- **Max file length is 400 lines** — if a file exceeds this, split into smaller focused modules. Large files like `xy.ts` should be broken into concerns (axis config, event handling, plugin assembly, etc.)

## 8. Accessibility (A11y)

- Every chart must register `A11yCorePlugin` and `A11yChartPlugin`
- Provide meaningful `aria-label` attributes on chart containers
- Ensure keyboard navigation works for interactive chart elements
- Screen reader support must be maintained for data tables (`getTableData()`)

## 9. Testing

- Tests are **encouraged but not required** — missing tests should not block a PR
- Tests go in `test/` directory, mirroring the `src/` structure
- Test files must be named `*.spec.ts`
- Use `describe` blocks for grouping, `test.each` for parameterized tests
- Mock `window.matchMedia` when testing responsive behavior (already in `jest.setup.ts`)
- Test edge cases: empty data, null values, theme switching, color set changes
- Pure utility functions (in `helpers/`, `core/`, chart `util.ts` files) are the easiest to test — consider adding tests when time permits

## 10. Style & Formatting

This project enforces the following via Prettier and ESLint:

- **Single quotes**, **semicolons**, **trailing commas** (`all`)
- **Tab width**: 2 spaces
- **Print width**: 120 characters
- **Unused variables**: Error (`@typescript-eslint/no-unused-vars`), prefix with `_` to ignore
- SCSS styles in `src/styles/`, component-specific styles via `static get styles()`
- Run `lint:fix` before committing — `lint-staged` auto-runs `organize-imports-cli` + `prettier`

## 11. Commit & PR Conventions

- Commit messages follow **Angular conventional format**: `<type>(<scope>): <subject>`
- Max header length: **72 characters**
- Allowed types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`, `wip`, `breaking`
- PR descriptions must explain the **"why"**, not just the "what"
- Breaking changes must be explicitly documented in the commit body

```
feat(line): add dashed line style support
fix(tooltip): prevent XSS in custom label renderer
refactor(xy): extract axis configuration into helper
```

## 12. File Organization

- Each chart type has its own folder under `src/charts/` with: `<type>.ts`, `<type>.types.ts`, `index.ts`
- **Type file naming must be consistent**: always use `<type>.types.ts` (e.g., `gauge.types.ts`, `donut.types.ts`) — never `types.ts` or `<type>.type.ts` (singular)
- Shared plugins go in `src/charts/.plugins/`
- Internal/base classes go in `src/charts/.internal/`
- Helpers in `src/helpers/`, core utilities in `src/core/`
- Every module folder must have an `index.ts` barrel export
- **Utility functions shared by a single chart** should go in a `<type>.utils.ts` file within the chart folder; cross-chart utilities go in `src/helpers/`

## 13. Error Handling & Logging

- **No empty catch blocks** — every `catch` must log, re-throw, or handle the error explicitly
- **Unimplemented abstract methods must throw consistent error messages**: use `throw new Error('Method not implemented.')` — keep the message identical across all charts
- **Do not use `console.log` / `console.warn` / `console.error` directly** — use the project's `debug` module (`src/core/debug.ts`) for all runtime logging, so logging can be toggled via `localStorage`
- **Abstract method signatures in subclasses must match the base class** — parameter names, types, and return types must be identical

## 14. Known Technical Debt

The following issues exist in the codebase. When working on related files, **progressively fix these issues** as part of your changes. New code must NOT introduce these patterns.

### `any` Type Elimination (30+ instances)

Existing `any` usages that must be replaced when touching these files:

- `tooltip/tooltip.ts` & `tooltip/tooltip.helper.ts` — multiple `chart: any`, `context: any` params → replace with `CJ` or proper Chart.js types
- `.plugins/a11y-core.ts` — `(this.chart.api?.legend as any)?.legendHitBoxes` → create proper type or use declaration merging
- `.plugins/a11y-chart.ts` — `onKeyDown(event: any, cj: any)` → use `KeyboardEvent` and `CJ`
- `.plugins/segment-clickable.ts` — `dataset: any` → use `CJDataset`
- `gauge/gauge.ts` — `(chart: any, args: any)` in plugin hooks → use Chart.js plugin types
- `map/map.ts` — `(elements[0].element as any).$context.raw` → use proper Chart.js element types
- `helpers/utils.ts` — `mergeObjects(...objs: any[]): any` → use generic types
- `core/http.ts` — multiple `any` casts → define proper HTTP response types

### Large Files to Split

- **`xy/xy.ts` (1,274 lines)** — split into: axis configuration, event handling, plugin assembly, scrollbar logic, data transformation
- **`map/map.ts` (754 lines)** — split into: configuration, zoom/pan handling, event handling, data transformation
- **`components/chart/chart.ts` (558 lines)** — extract property conversion logic
- **`legend/legend.ts` (486 lines)** — extract legend item rendering and event handling

### Inconsistent File Naming (fix when touching these files)

- `gauge/gauge.type.ts` → rename to `gauge/gauge.types.ts`
- `donut/types.ts` → rename to `donut/donut.types.ts`

### Missing Test Coverage

Most chart types have **zero unit tests**. When time permits, consider adding:

- Test for `getType()` return value
- Test for `getDefaultOptions()` structure
- Test for data transformation logic
- Test for edge cases (empty data, null values)

### Duplicate Code to Extract

- `transformGenericData()` / `genericToDataView()` — duplicated across `PieChart`, `ProgressChart`, `XYChart`, `GaugeChart` → extract to base class or shared helper
- Event listener setup/teardown — repeated patterns in XY charts and Map → extract into a mixin or base method
- Tooltip creation — similar patterns across chart types → consolidate

## 15. Knowledge Base Maintenance

This repository uses its existing Markdown, MDX, generated TypeDoc pages, and release documentation as a single
document knowledge base. Do not create a duplicate `knowledge/` content tree.

`docs/derived-knowledge/` contains reviewed, Git-tracked synthesis maintained by `$sync-chart-knowledge`. Derived
documents must fill a cross-cutting gap, declare their source paths, and link to API/tutorial content instead of
copying it.

`generated-corpus/` is an ignored, generated, read-only plain-Markdown delivery for PageIndex. Never edit or commit
it; update the owning source documents under `website/docs/`, `docs/`, or the repository root and run
`npm run knowledge:prepare`.

When a change affects public API or behavior:

1. Read `knowledge-sources.yml`, `knowledge-sync-state.yml`, and `docs/KNOWLEDGE_MAINTENANCE.md`.
2. Validate the shared checkpoint and inspect committed changes after it plus relevant working-tree changes.
3. Resolve the affected documents from the source-to-document mappings.
4. Verify API names and accepted types against TypeScript, defaults against implementations, and edge behavior
   against tests.
5. Review mapped derived knowledge and create new derived documents only for confirmed cross-cutting gaps.
6. Update only the smallest affected document set.
7. Regenerate TypeDoc when exported declarations or JSDoc change.
8. After source documents are current, run `npm run knowledge:prepare` and `npm run knowledge:check`.
9. Advance the shared checkpoint only after required validation passes and only according to its tracking-branch
   rules.
10. Record unresolved contradictions in `known_conflicts` instead of guessing.

AI-assisted documentation updates require human review. Full knowledge-base regeneration is forbidden unless the user
explicitly requests a full audit or regeneration. New knowledge constraints should be added to the `constraints`
section of `knowledge-sources.yml`.

## Review Output Format

When providing review feedback, use the following structure. Each issue must reference the violated guideline section and include the specific file and line number.

### Structure

**📋 Summary** — One paragraph: what the PR does, overall assessment, and whether it is ready to merge.

**🔴 Critical Issues** — Must fix before merge. Always provide a concrete code diff:

🔴 [Rule X] **title**
📄 File: `path:line`
❌ Problem: what is wrong
✅ Fix:

```diff
- old code
+ new code
```

**🟡 Suggestions** — Should fix, but not blocking. Group by theme (type safety, performance, naming, etc.):

🟡 [Rule X] **title**
📄 File: `path:line`
❌ Problem: what is wrong
✅ Fix:

```diff
- old code
+ new code
```

**🔵 Nitpicks** — Optional improvements. Keep brief, one line each:

🔵 Nit: description — `file:line`

**🟢 Positive Feedback** — Highlight 2-3 things done well. Be specific (cite code, not just "good job").

```
🟢 <what was done well> — <file>:<line>
```

### Severity Guide

| Icon | Severity   | When to use                                              | Examples                                             |
| ---- | ---------- | -------------------------------------------------------- | ---------------------------------------------------- |
| 🔴   | Critical   | Blocks merge — code will break, security risk, data loss | Build errors, `any` in new code, XSS, memory leaks   |
| 🟡   | Suggestion | Improves quality — should be addressed                   | Naming issues, magic numbers, file too large         |
| 🔵   | Nitpick    | Nice to have — optional                                  | Comment wording, formatting preference, minor style  |
| 🟢   | Positive   | Done well — acknowledge good work                        | Clean abstractions, good test coverage, clear naming |

### Score Summary

At the end of the review, provide a statistics table and a final verdict:

| 🔴 Critical | 🟡 Suggestion | 🔵 Nitpick | 🟢 Positive |
| ----------- | ------------- | ---------- | ----------- |
| <count>     | <count>       | <count>    | <count>     |

**Verdict**: One of the following:

- ✅ **Approve** — No critical issues, suggestions are minor
- ⚠️ **Request Changes** — Has critical issues that must be fixed before merge
- 🔄 **Needs Discussion** — Architectural or design concerns that need team alignment

# Charts

A pure library based on web components and Chart.js for building interactive dashboards that can be used in any front-end framework.

## 🌟 Features

- 📊 **Multiple Chart Types**: Line, Bar, Column, Area, Pie, Donut, Gauge, Sparkline, Range, and Mixed charts
- 🧩 **Framework Agnostic**: Works with React, Vue, Angular, Vanilla JS, and any other framework
- 🎨 **Highly Customizable**: Extensive styling and configuration options
- 📱 **Responsive**: Automatically adapts to different screen sizes
- 🔧 **TypeScript Support**: Full TypeScript definitions included
- ⚡ **Performance Optimized**: Built on Chart.js with efficient rendering
- 🎯 **Accessibility**: WCAG compliant with keyboard navigation support

## 📚 Documentation

- [📖 API Documentation](./src)
- [🎓 Tutorials & Examples](./website/docs/tutorials)
- [🐛 Debug Guide](./DEBUG.md) - Production troubleshooting and debugging

All examples on our website use JSX and an online code editor to render charts in real time.

## 📦 Installation

### NPM

NPM is the recommended installation method for single-page applications (SPAs). It pairs well with module bundlers like Webpack, Vite, or Rollup.

```bash
# Install the latest stable version
npm install @wap/charts

# Or using yarn
yarn add @wap/charts

# Or using pnpm
pnpm add @wap/charts
```

## 🔧 Framework Integration

### Angular

Create a standalone component with web component support:

```typescript
import { Component, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import '@wap/charts';

@Component({
  selector: 'my-component',
  standalone: true,
  imports: [],
  schemas: [CUSTOM_ELEMENTS_SCHEMA], // Enable web components
  template: `
    <md-chart
      type="pie"
      data='{
        "Alabama": 13,
        "Colorado": 17,
        "Arizona": 8,
        "Vermont": 10,
        "South Carolina": 40
      }'
    ></md-chart>
  `,
})
export class MyComponent {}
```

### React

```jsx
import '@wap/charts';

function App() {
  const data = {
    Alabama: 13,
    Colorado: 17,
    Arizona: 8,
    Vermont: 10,
    'South Carolina': 40,
  };

  return <md-chart type="pie" data={JSON.stringify(data)} />;
}
```

### Vue 3

```vue
<template>
  <md-chart type="pie" :data="JSON.stringify(data)" />
</template>

<script setup>
import '@wap/charts';

const data = {
  Alabama: 13,
  Colorado: 17,
  Arizona: 8,
  Vermont: 10,
  'South Carolina': 40,
};
</script>
```

### JavaScript

```javascript
import '@wap/charts';

// Create chart programmatically
const chart = document.createElement('md-chart');
chart.type = 'pie';
chart.data = JSON.stringify({
  Alabama: 13,
  Colorado: 17,
  Arizona: 8,
  Vermont: 10,
  'South Carolina': 40,
});

document.body.appendChild(chart);
```

## 📊 Supported Chart Types

| Chart Type    | Description                     | Example Use Cases                   |
| ------------- | ------------------------------- | ----------------------------------- |
| **Bar**       | Horizontal bars for comparisons | Survey results, performance metrics |
| **Column**    | Vertical bars for comparisons   | Sales data, revenue by quarter      |
| **Line**      | Shows trends over time          | Stock prices, temperature changes   |
| **Area**      | Filled line charts              | Website traffic, cumulative data    |
| **Pie**       | Shows parts of a whole          | Market share, budget allocation     |
| **Donut**     | Pie chart with center hole      | Similar to pie, with central label  |
| **Gauge**     | Semicircular progress indicator | KPIs, performance dashboards        |
| **Sparkline** | Minimal inline charts           | Table cells, compact displays       |
| **Range**     | Shows data ranges/bands         | Temperature ranges, error margins   |
| **Mixed**     | Combines multiple chart types   | Complex dashboards                  |

### 📖 More Information

For detailed theming options and interactive examples, see our [Settings Documentation](./website/docs/tutorials/global-settings.mdx).

## 🤝 Contributing

We welcome contributions! Please read our contributing guidelines before submitting pull requests.

### 📋 Prerequisites

- [Node.js](https://nodejs.org/) version 20 or higher
- [npm](https://docs.npmjs.com/getting-started) (comes with Node.js)

### 🛠️ Development Setup

1. **Clone the repository**

   ```bash
   git clone https://github.com/watermelon-pan/charts.git
   cd charts
   ```

2. **Install dependencies**

   ```bash
   npm run init
   ```

3. **Start development server**
   ```bash
   npm start
   ```
   This will start the development server with hot reloading.

### 📁 Project Structure

```
src/
├── components/           # Chart components
│   ├── chart/           # Main chart component
│   ├── colorsets/       # Color scheme definitions
│   └── themes/          # Theme configurations
├── charts/              # Individual chart types
│   ├── bar/            # Bar chart implementation
│   ├── line/           # Line chart implementation
│   ├── pie/            # Pie chart implementation
│   └── ...             # Other chart types
├── core/               # Core utilities and helpers
├── helpers/            # Utility functions
├── types/              # TypeScript type definitions
├── styles/             # SCSS styles
└── enums/              # Enum definitions
```

### 🆕 Adding a New Component

When creating a new component, follow this structure:

```
new-component/
├── index.ts                 # Export all public members
├── new-component.ts         # Component implementation
├── new-component.spec.ts    # Unit tests
├── new-component.types.ts   # Type definitions
└── new-component.plugin.ts  # Chart.js plugins (if needed)
```

**Important**: Follow the dependency hierarchy:

```
components ──→ core ──→ types
```

- Components can import from core and types
- Core can import from types
- Types should not import from other folders

### 📝 Code Style Guidelines

We follow [TypeScript Style Guide](https://google.github.io/styleguide/tsguide.html):

- **Types**: Use `PascalCase` for type names
- **Interfaces**: No `I` prefix (use `UserOptions` not `IUserOptions`)
- **Enums**: Use `PascalCase` for enum values
- **Functions**: Use `camelCase` for function names
- **Variables**: Use `camelCase` for properties and local variables
- **Constants**: Use `CONSTANT_CASE` for immutable constants
- **Private members**: No `_` prefix

### 💬 Commit Message Guidelines

All commit messages **MUST** follow the [Angular Commit Message Format](https://github.com/angular/angular/blob/master/CONTRIBUTING.md#commit):

```
<type>(<scope>): <short summary>
  │       │             │
  │       │             └─⫸ Summary in present tense. Not capitalized. No period at the end.
  │       │
  │       └─⫸ Commit Scope: component-name
  │
  └─⫸ Commit Type: build|ci|docs|feat|fix|perf|refactor|test
```

**Examples:**

- `feat(line-chart): add support for dashed lines`
- `fix(tooltip): resolve positioning issue on mobile`
- `docs(readme): update installation instructions`
- `refactor(core): improve data processing performance`

The `<type>` and `<summary>` fields are mandatory, the `(<scope>)` field is optional.

### 🚀 Release Guidelines

Releases are driven by `tools/release.js`. **Publish, git commit, and git push run only in CI**; when run locally they are skipped (safety measure).

#### Release flow (steps)

| Step | Description |
|------|-------------|
| 1 | Pre-release checks: `npm run lint` + `npm run test:prod` |
| 2 | Update version in `package.json` and `package-lock.json` (patch/minor/major/next) |
| 3 | Generate changelog: `npm run changelog` |
| 4 | Build: `npm run build` |
| 5 | Publish to npm (only in CI, or when not skipped by flags) |
| 6 | Git commit and tag (only in CI, or when not skipped) |
| 7 | Git push current branch and tag (only in CI, or when not skipped) |
| 8 | Write `.release-version` for CI consumption |

#### npm scripts

```bash
# Production releases (version bump + full flow in CI)
npm run release:patch   # 1.1.1 → 1.1.2
npm run release:minor   # 1.1.1 → 1.2.0
npm run release:major  # 1.1.1 → 2.0.0

# Pre-release (publish under tag "next")
npm run release:next   # 1.1.1 → 1.1.1-next.0 → 1.1.1-next.1 …

# Local test: run flow but skip publish, commit, and push
npm run release:dry-run
```

#### Options (when calling the script directly)

```bash
node tools/release.js <patch|minor|major|next> [options]
```

| Option | Description |
|--------|-------------|
| `--no-push` | Skip git push (commit and tag only) |
| `--no-publish` | Skip npm publish |
| `--dry-run` | Skip publish, commit, and push (local test) |
| `--branch NAME` | Push target branch; if omitted, use current branch (required in detached HEAD) |

**Environment**

- `RELEASE_DRY_RUN=1` — Same as `--dry-run` (e.g. for local testing).
- **CI detection** — When `CI`, `GITHUB_ACTIONS`, `GITLAB_CI`, `JENKINS_HOME`, or `BUILDKITE` is set, the script treats the run as CI and allows publish, commit, and push; otherwise they are disabled.

**Examples**

```bash
# Full release in CI (default)
npm run release:patch

# Local dry run
npm run release:dry-run
# or
RELEASE_DRY_RUN=1 node tools/release.js patch

# Detached HEAD (e.g. CI checkout by commit): must pass --branch
node tools/release.js patch --branch main
```

#### Install pre-release (next)

```bash
npm install @wap/charts@next
```

---

**Test Data Generation Examples:**

```bash
# Generate pie chart data with 5 items
npm run data -- --pie --default --5

# Generate 10 random numbers
npm run data -- --number --10

# Generate line chart data
npm run data -- --line --default --10
```

## 🐛 Debugging & Support

- 🔍 **Debug in Production:** See [DEBUG.md](./DEBUG.md) for troubleshooting guide
  - Quick enable: `localStorage.setItem('DEBUG_charts', 'true'); location.reload();`
  - Identify performance issues with built-in timing
  - Remote debugging for customer support
- 🐞 [Report bugs](https://github.com/watermelon-pan/charts/issues)

## 🙏 Acknowledgments

- Built on top of [Chart.js](https://www.chartjs.org/)
- Inspired by modern web component standards

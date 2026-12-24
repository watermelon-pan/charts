# Debug Guide 🐛

A comprehensive guide for debugging and troubleshooting the Charts library in production environments.

---

## Table of Contents

- [Quick Start](#quick-start)
- [Configuration](#configuration)
- [Usage in Code](#usage-in-code)
- [Production Scenarios](#production-scenarios)
- [Troubleshooting](#troubleshooting)
- [API Reference](#api-reference)

---

## Quick Start

### ⚡ Enable Debug (30 seconds)

**Method 1: Browser Console** (Recommended)

```javascript
// Copy and paste into browser console
// Default log level is DEBUG — shows all logs for troubleshooting
localStorage.setItem('DEBUG_charts', 'true');
location.reload();

// To reduce noise, set a higher level (e.g. info)
localStorage.setItem('DEBUG_charts', 'true');
localStorage.setItem('DEBUG_charts_level', 'info');
location.reload();
```

**Method 2: URL Parameters**

```
https://your-app.com/?debug=true&debug_level=debug&debug_modules=chart-component
```

**Method 3: Programmatic**

```typescript
import { settings, LogLevel } from '@wap/charts';

settings.configureDebug({
  enabled: true,
  logLevel: LogLevel.DEBUG
});
```

### 🛑 Disable Debug

```javascript
localStorage.removeItem('DEBUG_charts');
location.reload();
```

---

## Configuration

### 📊 Log Levels

| Level | When to Use | Command |
|-------|-------------|---------|
| `error` | Production issues - critical errors only | `localStorage.setItem('DEBUG_charts_level', 'error')` |
| `warn` | Production monitoring - warnings + errors | `localStorage.setItem('DEBUG_charts_level', 'warn')` |
| `info` | Production debugging - general information | `localStorage.setItem('DEBUG_charts_level', 'info')` |
| `debug` | Development / troubleshooting - verbose logging | ⭐ **Default when debug is enabled** |

> **Note:** When `DEBUG_charts` is set to `'true'` without specifying a level, the log level defaults to `debug` so you can see all logs immediately. If the console is too noisy, reduce the level: `localStorage.setItem('DEBUG_charts_level', 'info')`.

### 🎯 Available Modules

Filter logs by specific modules to reduce noise:

```javascript
// Enable only specific modules
localStorage.setItem('DEBUG_charts_modules', 'chart-component,legend');
```

**Current Modules:**
- `chart-component` - Web component lifecycle and updates
- `chart` - Core chart functionality  
- `legend` - Legend interactions
- `tooltip` - Tooltip behavior

> **Tip:** Leave empty to see logs from all modules

### ⚙️ Full Configuration Options

```typescript
interface DebugOptions {
  enabled: boolean;           // Enable/disable debug globally
  logLevel: LogLevel;         // Minimum log level (ERROR, WARN, INFO, DEBUG)
  modules: string[];          // Specific modules to debug (empty = all)
  timestamp: boolean;         // Include timestamps in logs
  prefix: string;             // Custom prefix for log messages
}
```

### 🔧 Programmatic Configuration

**Environment-based Setup**

```typescript
import { settings, LogLevel } from '@wap/charts';

// Development
if (process.env.NODE_ENV === 'development') {
  settings.configureDebug({
    enabled: true,
    logLevel: LogLevel.DEBUG,
  });
}

// Production with conditional debugging
if (featureFlags.enableDebug) {
  settings.configureDebug({
    enabled: true,
    logLevel: LogLevel.INFO,
    modules: ['chart-component'],
  });
}
```

**Custom Configuration**

```typescript
settings.configureDebug({
  enabled: true,
  logLevel: LogLevel.DEBUG,
  modules: ['chart-component', 'legend'],
  timestamp: true,
  prefix: '[MyApp-Charts]'
});
```

---

## Usage in Code

### 🏗️ Create a Module Logger

```typescript
import { debug } from '@wap/charts';

// Create a scoped logger for your module
const logger = debug.createLogger('my-feature');

// Basic logging — follow the convention: '<methodName> - <description>'
logger.error('process - critical error occurred', error);
logger.warn('validate - potential issue detected', warning);
logger.info('init - operation completed', { status: 'success' });
logger.debug('transform - detailed debug info', data);
```

### ⏱️ Measure Performance

Automatically measure and log execution time:

```typescript
// Synchronous operations
const result = await logger.measure('processData - data processing', () => {
  // Your code here
  return processData(input);
});
// Output: [Charts] [my-feature] ⏱️ Finished: processData - data processing (45.23ms)

// Async operations
const data = await logger.measure('fetchData - API call', async () => {
  const response = await fetch('/api/data');
  return response.json();
});
// Output: [Charts] [my-feature] ⏱️ Finished: fetchData - API call (234.56ms)

// Handles errors
try {
  await logger.measure('transform - risky operation', async () => {
    throw new Error('Failed');
  });
} catch (error) {
  // Output: [Charts] [my-feature] ❌ Failed: transform - risky operation (12.34ms) Error: Failed
}
```

### 📂 Group Related Logs

```typescript
logger.group('processOrder - processing order #12345');
logger.debug('processOrder - validating payment');
logger.debug('processOrder - updating inventory');
logger.debug('processOrder - sending confirmation');
logger.groupEnd();
```

### 📊 Display Data Tables

```typescript
const items = [
  { id: 1, name: 'Item A', price: 100, stock: 45 },
  { id: 2, name: 'Item B', price: 200, stock: 23 },
];

logger.table(items);
// Displays a formatted table in console
```

### 💡 Advanced Patterns

**Conditional Logging**

```typescript
// Only log in specific conditions
if (logger.isEnabled()) {
  const expensiveData = computeExpensiveDebugInfo();
  logger.debug('Debug info', expensiveData);
}
```

**Multiple Loggers**

```typescript
// Create separate loggers for different concerns
const dataLogger = debug.createLogger('data-processing');
const uiLogger = debug.createLogger('ui-rendering');

dataLogger.info('Data loaded');
uiLogger.info('UI updated');
```

---

## Production Scenarios

### 🎧 Customer Support Workflow

**When a customer reports an issue:**

1. **Enable Debug**
   ```javascript
   // DEBUG level is the default — shows all logs for troubleshooting
   localStorage.setItem('DEBUG_charts', 'true');
   location.reload();
   ```

2. **Reproduce Issue**  
   Have the customer perform the action that causes the problem

3. **Collect Logs**  
   Right-click in console → "Save as..." → Send to support

4. **Analyze Logs**  
   Look for:
   - `[ERROR]` - Critical errors (priority fix)
   - `initChart - cannot initialize` - Chart init failure
   - `hasData: false` - Missing data
   - `hasType: false` - Missing chart type
   - `⏱️` - Performance metrics

**Common Issues & Solutions:**

```javascript
// Chart not displaying?
localStorage.setItem('DEBUG_charts_modules', 'chart-component');
// Look for: "initChart - cannot initialize, missing data or type"

// Performance issues?
localStorage.setItem('DEBUG_charts_level', 'debug');
// Look for: ⏱️ timing logs to identify bottlenecks

// Legend/interaction not working?
localStorage.setItem('DEBUG_charts_modules', 'legend,chart-component');
// Look for: "onLegendItemSelect - event received" / "changeLegends - ..."
```

### 📡 Remote Debugging

For customers who can't share logs directly:

```typescript
import { debug, LogLevel } from '@wap/charts';

// Intercept console and send to your logging service
const originalConsole = { ...console };

if (remoteLoggingEnabled) {
  ['log', 'info', 'warn', 'error'].forEach(level => {
    console[level] = (...args) => {
      originalConsole[level](...args);
      
      // Send to your logging service
      sendToLoggingService({
        level,
        timestamp: new Date().toISOString(),
        args: JSON.stringify(args),
        userAgent: navigator.userAgent,
        url: window.location.href
      });
    };
  });

  settings.configureDebug({
    enabled: true,
    logLevel: LogLevel.INFO,
  });
}
```

### 🚩 Feature Flags Integration

```typescript
// Enable debug for specific users or environments
if (featureFlags.enableDebug || user.role === 'beta-tester') {
  settings.configureDebug({
    enabled: true,
    logLevel: LogLevel.DEBUG,
    modules: ['chart-component'],
  });
}

// Gradual rollout (10% of users)
if (Math.random() < 0.1) {
  settings.configureDebug({
    enabled: true,
    logLevel: LogLevel.INFO,
  });
}
```

### ⚡ Performance Considerations

| Scenario | Performance Impact | Recommendation |
|----------|-------------------|----------------|
| Debug disabled | < 1% overhead | ✅ Safe for all users |
| `ERROR` level | ~1-2% overhead | ✅ Safe for production |
| `INFO` level | ~2-5% overhead | ⚠️ Use selectively |
| `DEBUG` level | ~5-15% overhead | ❌ Dev/support only |

**Optimization Tips:**
- Use module filtering to reduce log volume
- Avoid logging in tight loops
- Check `isEnabled()` before expensive debug operations
- Use `measure()` to identify actual bottlenecks

### 🔒 Security Best Practices

**DO:**
- ✅ Only log non-sensitive data
- ✅ Keep debug logs in browser console
- ✅ Use feature flags to control debug access
- ✅ Review debug logs before releasing features

**DON'T:**
- ❌ Log passwords, tokens, API keys
- ❌ Log personally identifiable information (PII)
- ❌ Log full request/response bodies with sensitive data
- ❌ Enable debug for all production users by default

**Example: Safe Logging**

```typescript
// ❌ Bad - logging sensitive data
logger.debug('User login', { 
  username, 
  password,  // ❌ Never log passwords
  token      // ❌ Never log tokens
});

// ✅ Good - safe logging
logger.debug('User login', { 
  username, 
  timestamp: Date.now(),
  successful: true
});
```

---

## Troubleshooting

### 🚫 Debug Not Working

**Issue:** No logs appearing in console

**Solutions:**

1. **Verify debug is enabled**
   ```javascript
   console.log(localStorage.getItem('DEBUG_charts'));
   // Should output: "true"
   ```

2. **Check log level**
   ```javascript
   console.log(localStorage.getItem('DEBUG_charts_level'));
   // Should be: "error", "warn", "info", or "debug"
   ```

3. **Verify page reload**
   - Changes only apply after page refresh
   - Hard refresh: `Ctrl+Shift+R` (Windows) or `Cmd+Shift+R` (Mac)

4. **Check console filters**
   - Ensure "All levels" is selected in browser console
   - Check if "Hide network" or other filters are blocking logs

5. **Check module filtering**
   ```javascript
   // Remove module filter to see all logs
   localStorage.removeItem('DEBUG_charts_modules');
   location.reload();
   ```

### 📊 Too Many Logs

**Issue:** Console flooded with debug messages

**Solutions:**

1. **Reduce log level**
   ```javascript
   localStorage.setItem('DEBUG_charts_level', 'warn');  // or 'info'
   location.reload();
   ```

2. **Enable specific modules only**
   ```javascript
   localStorage.setItem('DEBUG_charts_modules', 'chart-component');
   location.reload();
   ```

3. **Clear console periodically**
   - Press `Ctrl+L` (Windows) or `Cmd+K` (Mac)
   - Or right-click → "Clear console"

### 🐌 Performance Issues

**Issue:** App running slowly with debug enabled

**Diagnosis:**

1. **Check current log level**
   ```javascript
   // DEBUG level is most verbose
   localStorage.getItem('DEBUG_charts_level');
   ```

2. **Identify bottlenecks**
   - Look for `⏱️` timing logs
   - Operations > 100ms may need optimization

**Solutions:**

1. **Reduce verbosity**
   ```javascript
   localStorage.setItem('DEBUG_charts_level', 'info');
   ```

2. **Limit module scope**
   ```javascript
   localStorage.setItem('DEBUG_charts_modules', 'chart-component');
   ```

3. **Use Chrome DevTools Performance tab**
   - Record performance profile
   - Identify actual bottlenecks
   - Optimize based on data

### 🔄 Changes Not Applying

**Issue:** Debug configuration not taking effect

**Checklist:**

- [ ] Saved changes to localStorage
- [ ] Reloaded the page (`F5` or `Cmd+R`)
- [ ] Cleared browser cache if needed
- [ ] Checked for JavaScript errors in console
- [ ] Verified correct syntax in localStorage values

**Reset to defaults:**
```javascript
// Nuclear option - clear everything
localStorage.clear();
location.reload();

// Then re-enable with fresh config
localStorage.setItem('DEBUG_charts', 'true');
localStorage.setItem('DEBUG_charts_level', 'debug');
location.reload();
```

### 📋 Real-World Examples

**Example 1: Chart Not Rendering**

```javascript
// Step 1: Enable debug (defaults to DEBUG level)
localStorage.setItem('DEBUG_charts', 'true');
localStorage.setItem('DEBUG_charts_modules', 'chart-component');
location.reload();

// Step 2: Look for these patterns
// ✅ Success:
//   [Charts] [chart-component] connectedCallback - connected {id: "myChart", type: "pie"}
//   [Charts] [chart-component] updated - initializing chart {type: "pie", hasData: true, hasOptions: true}
//   [Charts] [chart-component] initChart - chart created successfully
//   [Charts] [chart-component] ⏱️ Finished: initChart - initialize pie chart (45.23ms)

// ❌ Problem:
//   [Charts] [chart-component] initChart - cannot initialize, missing data or type {hasData: false, hasType: false}
//   → Check if data prop is set: hasData: false
//   → Check if type prop is set: hasType: false
```

**Example 2: Slow Performance**

```javascript
// Step 1: Enable with verbose logging
localStorage.setItem('DEBUG_charts', 'true');
localStorage.setItem('DEBUG_charts_level', 'debug');
location.reload();

// Step 2: Look for ⏱️ timing logs
// Normal: ⏱️ Finished: initChart - initialize pie chart (45.23ms)
// Slow:   ⏱️ Finished: initChart - initialize pie chart (2,345.67ms) ⚠️
//         → Investigate data size, complexity, or browser performance

// Step 3: Use measure in your code
const logger = debug.createLogger('my-feature');
await logger.measure('loadData - fetching large dataset', async () => {
  return await fetchLargeDataset();
});
```

**Example 3: Legend Not Responding**

```javascript
// Focus on interaction modules
localStorage.setItem('DEBUG_charts', 'true');
localStorage.setItem('DEBUG_charts_level', 'debug');
localStorage.setItem('DEBUG_charts_modules', 'legend,chart-component');
location.reload();

// Click legend items and watch for:
// [Charts] [chart-component] onLegendItemSelect - event received {data: {label: "Series 1"}}
// [Charts] [chart-component] onLegendItemSelect - item selected {item: {label: "Series 1"}}
// [Charts] [chart-component] updated - states changed {selectedLegends: ["Series 1"]}
// [Charts] [chart-component] changeLegends - selected items updated {selectedLegends: ["Series 1"]}
```

**Example 4: Production Support Workflow**

```
Customer: "The chart disappeared after clicking the legend!"

Support Agent:
├─ Step 1: Enable debug (defaults to DEBUG level)
│  └─ "Please press F12, go to Console, and paste this:"
│     localStorage.setItem('DEBUG_charts', 'true');
│     location.reload();
│
├─ Step 2: Reproduce issue
│  └─ "Please click the legend item again"
│
├─ Step 3: Collect logs
│  └─ "Right-click in console, select 'Save as...'"
│
└─ Step 4: Analyze
   ├─ Found: [ERROR] Cannot read property 'legend' of undefined
   └─ Root cause: Chart destroyed before legend interaction completed
```

---

## API Reference

### Global Debug Instance

```typescript
import { debug, LogLevel } from '@wap/charts';
```

#### `debug.configure(options: DebugOptions): void`

Configure global debug settings.

```typescript
debug.configure({
  enabled: true,
  logLevel: LogLevel.DEBUG,
  modules: ['chart'],
  timestamp: true,
  prefix: '[MyApp]'
});
```

#### `debug.createLogger(module: string): Logger`

Create a module-scoped logger.

```typescript
const logger = debug.createLogger('my-module');
```

#### `debug.getConfig(): DebugOptions`

Get current debug configuration.

```typescript
const config = debug.getConfig();
console.log(config.enabled, config.logLevel);
```

### Logger Methods

| Method | Description | Example |
|--------|-------------|---------|
| `error(...args)` | Log error message | `logger.error('Failed', error)` |
| `warn(...args)` | Log warning message | `logger.warn('Deprecated API')` |
| `info(...args)` | Log info message | `logger.info('Operation complete')` |
| `debug(...args)` | Log debug message | `logger.debug('Debug data', obj)` |
| `group(label)` | Start log group | `logger.group('Processing')` |
| `groupEnd()` | End log group | `logger.groupEnd()` |
| `table(data)` | Display data table | `logger.table(items)` |
| `measure(label, fn)` | Measure execution time | `await logger.measure('Task', fn)` |

### Settings Integration

```typescript
import { settings, LogLevel } from '@wap/charts';

// Configure via settings
settings.configureDebug({
  enabled: true,
  logLevel: LogLevel.INFO
});
```

### TypeScript Types

```typescript
enum LogLevel {
  ERROR = 0,
  WARN = 1,
  INFO = 2,
  DEBUG = 3
}

interface DebugOptions {
  enabled?: boolean;
  logLevel?: LogLevel;
  modules?: string[];
  timestamp?: boolean;
  prefix?: string;
}

interface Logger {
  error(...args: unknown[]): void;
  warn(...args: unknown[]): void;
  info(...args: unknown[]): void;
  debug(...args: unknown[]): void;
  group(label: string): void;
  groupEnd(): void;
  table(data: unknown): void;
  measure<T>(label: string, fn: () => T | Promise<T>): Promise<T>;
}
```

---

## Contributing

### Adding Debug to Your Code

When implementing new features:

**1. Create a Module Logger**

```typescript
import { debug } from '@wap/charts';

const logger = debug.createLogger('your-module-name');
```

**2. Add Strategic Logging**

```typescript
class YourFeature {
  constructor() {
    logger.info('constructor - initialized', { config: this.config });
  }

  async process() {
    logger.debug('process - starting', { input: this.input });
    
    await logger.measure('process - data processing', async () => {
      // Your logic here
    });
    
    logger.info('process - completed', { output: this.output });
  }

  handleError(error: Error) {
    logger.error('handleError - processing failed', error);
  }
}
```

**3. Follow Best Practices**

- ✅ Use `info` for important operations
- ✅ Use `debug` for detailed diagnostics
- ✅ Use `warn` for deprecated/risky operations
- ✅ Use `error` for failures
- ✅ Use `measure` for performance-critical code
- ❌ Don't log sensitive data
- ❌ Don't log in tight loops (check `isEnabled()` first)

**4. Document Your Module**

Add your module to the "Available Modules" section above.

---

## Additional Resources

- **Source Code:** [`src/core/debug.ts`](./src/core/debug.ts)
- **Tests:** [`test/core/debug.spec.ts`](./test/core/debug.spec.ts)
- **Live Example:** See `chart-component` implementation in [`src/components/chart/chart.ts`](./src/components/chart/chart.ts)

---

**Need Help?** Open an issue on GitHub or check existing debug logs for hints!


/**
 * Debug module for production troubleshooting.
 * Enables conditional logging that can be activated via localStorage or URL parameters.
 */

export enum LogLevel {
  ERROR = 0,
  WARN = 1,
  INFO = 2,
  DEBUG = 3,
}

export interface DebugOptions {
  /** Enable/disable debug mode globally */
  enabled?: boolean;
  /** Minimum log level to display */
  logLevel?: LogLevel;
  /** Specific modules to debug (e.g., ['chart', 'legend', 'tooltip']) */
  modules?: string[];
  /** Whether to include timestamps in logs */
  timestamp?: boolean;
  /** Custom prefix for all log messages */
  prefix?: string;
}

class DebugManager {
  private options: Required<DebugOptions> = {
    enabled: false,
    logLevel: LogLevel.WARN,
    modules: [],
    timestamp: true,
    prefix: '[Charts]',
  };

  constructor() {
    this.initFromEnvironment();
  }

  /**
   * Initialize debug settings from localStorage and URL parameters.
   * Supports:
   * - localStorage: DEBUG_charts='true'
   * - localStorage: DEBUG_charts_level='debug'
   * - localStorage: DEBUG_charts_modules='chart,legend'
   * - URL: ?debug=true&debug_level=info
   */
  private initFromEnvironment(): void {
    // Check localStorage
    if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
      const debugEnabled = localStorage.getItem('DEBUG_charts');
      if (debugEnabled === 'true') {
        this.options.enabled = true;
        this.options.logLevel = LogLevel.DEBUG;
      }

      const debugLevel = localStorage.getItem('DEBUG_charts_level');
      if (debugLevel) {
        this.options.logLevel = this.parseLogLevel(debugLevel);
      }

      const debugModules = localStorage.getItem('DEBUG_charts_modules');
      if (debugModules) {
        this.options.modules = debugModules.split(',').map((m) => m.trim());
      }
    }

    // Check URL parameters (override localStorage)
    if (typeof window !== 'undefined' && window.location) {
      const urlParams = new URLSearchParams(window.location.search);
      const debugParam = urlParams.get('debug');
      if (debugParam === 'true' || debugParam === '1') {
        this.options.enabled = true;
      }

      const levelParam = urlParams.get('debug_level');
      if (levelParam) {
        this.options.logLevel = this.parseLogLevel(levelParam);
      }

      const modulesParam = urlParams.get('debug_modules');
      if (modulesParam) {
        this.options.modules = modulesParam.split(',').map((m) => m.trim());
      }
    }
  }

  private parseLogLevel(level: string): LogLevel {
    const levelMap: Record<string, LogLevel> = {
      error: LogLevel.ERROR,
      warn: LogLevel.WARN,
      info: LogLevel.INFO,
      debug: LogLevel.DEBUG,
    };
    return levelMap[level.toLowerCase()] ?? LogLevel.WARN;
  }

  /**
   * Configure debug options programmatically.
   */
  configure(options: DebugOptions): void {
    this.options = { ...this.options, ...options };
  }

  /**
   * Get current debug configuration.
   */
  getConfig(): Required<DebugOptions> {
    return { ...this.options };
  }

  /**
   * Check if debugging is enabled for a specific module.
   */
  isEnabled(module?: string): boolean {
    if (!this.options.enabled) return false;
    if (!module) return true;
    if (this.options.modules.length === 0) return true;
    return this.options.modules.includes(module);
  }

  /**
   * Format log message with timestamp and module info.
   */
  private formatMessage(module: string | undefined, ...args: unknown[]): unknown[] {
    const parts: string[] = [this.options.prefix];

    if (this.options.timestamp) {
      const now = new Date();
      parts.push(`[${now.toISOString()}]`);
    }

    if (module) {
      parts.push(`[${module}]`);
    }

    return [parts.join(' '), ...args];
  }

  /**
   * Log error message.
   */
  error(module: string | undefined, ...args: unknown[]): void {
    if (this.isEnabled(module) && this.options.logLevel >= LogLevel.ERROR) {
      console.error(...this.formatMessage(module, ...args));
    }
  }

  /**
   * Log warning message.
   */
  warn(module: string | undefined, ...args: unknown[]): void {
    if (this.isEnabled(module) && this.options.logLevel >= LogLevel.WARN) {
      console.warn(...this.formatMessage(module, ...args));
    }
  }

  /**
   * Log info message.
   */
  info(module: string | undefined, ...args: unknown[]): void {
    if (this.isEnabled(module) && this.options.logLevel >= LogLevel.INFO) {
      console.info(...this.formatMessage(module, ...args));
    }
  }

  /**
   * Log debug message.
   */
  debug(module: string | undefined, ...args: unknown[]): void {
    if (this.isEnabled(module) && this.options.logLevel >= LogLevel.DEBUG) {
      console.log(...this.formatMessage(module, ...args));
    }
  }

  /**
   * Group related log messages.
   */
  group(module: string | undefined, label: string): void {
    if (this.isEnabled(module)) {
      console.group(...this.formatMessage(module, label));
    }
  }

  /**
   * End a log group.
   */
  groupEnd(): void {
    if (this.options.enabled) {
      console.groupEnd();
    }
  }

  /**
   * Log object/data in a formatted table.
   */
  table(module: string | undefined, data: unknown): void {
    if (this.isEnabled(module) && this.options.logLevel >= LogLevel.DEBUG) {
      console.log(...this.formatMessage(module, 'Data:'));
      console.table(data);
    }
  }

  /**
   * Measure execution time of a function.
   */
  async measure<T>(module: string | undefined, label: string, fn: () => T | Promise<T>): Promise<T> {
    if (!this.isEnabled(module)) {
      return fn();
    }

    const start = performance.now();
    this.debug(module, `⏱️ Starting: ${label}`);

    try {
      const result = await fn();
      const duration = performance.now() - start;
      this.debug(module, `⏱️ Finished: ${label} (${duration.toFixed(2)}ms)`);
      return result;
    } catch (error) {
      const duration = performance.now() - start;
      this.error(module, `❌ Failed: ${label} (${duration.toFixed(2)}ms)`, error);
      throw error;
    }
  }

  /**
   * Create a scoped logger for a specific module.
   */
  createLogger(module: string) {
    return {
      error: (...args: unknown[]) => this.error(module, ...args),
      warn: (...args: unknown[]) => this.warn(module, ...args),
      info: (...args: unknown[]) => this.info(module, ...args),
      debug: (...args: unknown[]) => this.debug(module, ...args),
      group: (label: string) => this.group(module, label),
      groupEnd: () => this.groupEnd(),
      table: (data: unknown) => this.table(module, data),
      measure: <T>(label: string, fn: () => T | Promise<T>) => this.measure(module, label, fn),
    };
  }
}

/**
 * Global debug instance.
 *
 * @example
 * Enable in browser console:
 * ```js
 * localStorage.setItem('DEBUG_charts', 'true');
 * localStorage.setItem('DEBUG_charts_level', 'debug');
 * localStorage.setItem('DEBUG_charts_modules', 'chart,legend');
 * // Then reload the page
 * ```
 *
 * @example
 * Enable via URL:
 * ```
 * https://example.com?debug=true&debug_level=debug&debug_modules=chart,legend
 * ```
 *
 * @example
 * Use in code:
 * ```ts
 * import { debug } from './core/debug';
 *
 * const logger = debug.createLogger('chart');
 * logger.info('Chart initialized', chartConfig);
 * logger.debug('Drawing chart', data);
 *
 * await logger.measure('Render chart', async () => {
 *   await renderChart();
 * });
 * ```
 */
export const debug = new DebugManager();

/**
 * Type for module-specific logger.
 */
export type Logger = ReturnType<typeof debug.createLogger>;

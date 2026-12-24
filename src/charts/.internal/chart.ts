import { AnimationType, ChartEventType, ChartType, ColorMode } from '~enums';
import {
  ChartConfiguration,
  ChartContainer,
  ChartData,
  ChartEvent,
  ChartOptions,
  CJUnknownChartType,
  Font,
  Padding,
  TableData,
} from '~types';
import { CJ, CJColor, CJFontSpec, CJTooltipModel } from '~types/cj.types';
import { debug, formatBigNumber as fbn, getThemeByName, settings, Theme, ThemeName, themes } from '../../core';
import { darkenColor, fillPadding, formatNumber, getRandomColor, lightenColor, mergeObjects } from '../../helpers';
import type { IPlugin } from '../.plugins';
import { A11yCorePlugin, BootstrapPlugin, PerformancePlugin, PluginId } from '../.plugins';
import { Legend } from '../legend';
import { TooltipContext, TooltipItem } from '../tooltip';
import type { IChart } from './types';

/**
 * Base wrapper for every chart implementation in this library.
 *
 * The base class owns the common lifecycle around Chart.js: resolving the
 * canvas, merging defaults, registering core plugins, applying theme and font
 * options, dispatching library events, and cleaning up the Chart.js instance.
 * Concrete chart classes provide the chart-specific data transformation,
 * configuration, tooltip items, table data, and plugins through the abstract
 * methods near the end of this class.
 *
 * Use this type when documenting or extending a chart class. Use
 * `createChart()` or `<md-chart>` when rendering charts in applications.
 *
 * @typeParam TData - Data shape accepted by the concrete chart.
 * @typeParam TOptions - Option shape accepted by the concrete chart.
 */
export abstract class Chart<TData extends ChartData, TOptions extends ChartOptions> implements IChart {
  /**
   * Shared defaults applied before chart-specific defaults and caller options.
   *
   * Merge order is `Chart.defaults`, `ConcreteChart.defaults`, then the
   * options passed to the constructor. Later values override earlier values.
   */
  static defaults: ChartOptions = {
    font: {
      size: 13,
      style: 'normal',
      weight: undefined,
      lineHeight: 1.2,
    },
    valuePrecision: 2,
  };

  /**
   * Live Chart.js API instance created during `render()`.
   *
   * This is useful for low-level inspection or plugin integration. Application
   * code should prefer wrapper methods such as `resize()`, `update()`, and
   * `destroy()` where possible.
   */
  api?: CJ;
  /**
   * Canvas element used by Chart.js for drawing the chart.
   */
  canvasElement?: HTMLCanvasElement;
  /**
   * Root element that receives custom chart events.
   *
   * For `<md-chart>`, this is the component element. For imperative charts,
   * this may be the canvas or its parent depending on the container.
   */
  rootElement?: HTMLElement;
  /**
   * Legend controller created when the chart enables the built-in legend.
   */
  legend?: Legend<typeof this>;
  /**
   * Plugin instances registered for this chart wrapper.
   *
   * Core plugins are added by `render()`. Subclasses return only chart-specific
   * plugins from `setupPlugins()`.
   */
  plugins?: Map<PluginId | string, IPlugin> = new Map();
  /**
   * Name of the current theme applied to the chart.
   */
  currentTheme?: string;

  /**
   * Color palette used for series or categories in the chart.
   */
  private colors?: string[];
  /**
   * Last color assigned to a series or category.
   */
  private lastColor?: string;
  /**
   * Counter for how many colors have been assigned.
   */
  private countColored = 0;
  /**
   * Queue of chart events waiting to be handled.
   */
  private eventQueue: ChartEvent<unknown>[] = [];
  /**
   * Registered event handlers for custom chart events.
   */
  private eventHandlers: Map<string | ChartEventType, (event: ChartEvent<unknown>) => void> = new Map();

  private _options: TOptions;
  private _theme?: Theme;

  /**
   * Logger instance for debugging chart operations.
   */
  private logger = debug.createLogger('chart');

  /**
   * Resolved chart options after base defaults, chart defaults, and caller
   * options have been merged.
   */
  get options(): TOptions {
    return this._options;
  }

  /**
   * Creates a chart wrapper but does not render it yet.
   *
   * The constructor resolves the target canvas and merges options. Call
   * `render()` once the instance should create its Chart.js API and plugins.
   *
   * @param container - Canvas element or CSS selector used as the Chart.js render target.
   * @param data - Chart data in the shape required by the concrete chart type.
   * @param options - Optional chart options to merge over shared and chart defaults.
   */
  constructor(
    private container: ChartContainer,
    protected data: TData,
    options?: TOptions,
  ) {
    this.logger.debug('Chart constructor called', {
      containerType: typeof container,
      hasData: !!data,
      hasOptions: !!options,
    });

    this.canvasElement = (
      typeof container === 'string' ? document.querySelector(container) : container
    ) as HTMLCanvasElement;

    if (options?.isComponent) {
      this.rootElement = this.canvasElement.parentElement ?? this.canvasElement;
    }

    this._options = mergeObjects(Chart.defaults, this.getDefaultOptions(), options);

    this.logger.debug('Chart constructed', {
      hasCanvas: !!this.canvasElement,
      isComponent: options?.isComponent,
      theme: this._options.theme,
    });
  }

  /**
   * Renders the chart by initializing state, registering plugins, and creating Chart.js.
   *
   * `render()` also destroys any existing Chart.js API through `init()`, so it
   * can be used during theme changes or full re-renders. Core plugins are always
   * registered here: bootstrap, accessibility core, and performance tracking
   * when `enablePerformance` is true.
   */
  render(): void {
    this.logger.group('Rendering chart');
    this.logger.info('Chart render started', { type: this.getType() });

    this.logger.measure('Initialize chart', () => {
      this.init();
    });

    // here to add required plugins, please note that the order of the plugins is important
    // TODO(bing): Refine the plugin system so that it has the ability to get all plugins includes plugins of inherited charts.
    const plugins: IPlugin[] = [new BootstrapPlugin(this), new A11yCorePlugin(this)];
    if (this.options.enablePerformance) {
      plugins.push(new PerformancePlugin(this));
    }
    if (typeof this.setupPlugins === 'function') {
      plugins.push(...this.setupPlugins());
    }
    plugins.forEach((plugin) => {
      this.plugins?.set(plugin.id(), plugin);
    });

    this.logger.debug('Plugins registered', {
      count: plugins.length,
      plugins: plugins.map((p) => p.id()),
    });

    const config = this.getConfiguration();
    if (!config.plugins) {
      config.plugins = [];
    }
    config.plugins = plugins
      .map((item) => {
        return item.cj();
      })
      .concat(config.plugins);
    this.setupOptions(config);

    this.logger.measure('Create Chart.js instance', () => {
      this.api = new CJ(this.container, config);
      this.canvasElement = this.api.canvas;
    });

    this.afterRender();

    this.logger.info('Chart rendered successfully');
    this.logger.groupEnd();
  }

  /**
   * Resizes the underlying Chart.js instance to fit its current container.
   *
   * The legend selection state is reset after resize so legend hit boxes and
   * selected item rendering stay aligned with the new layout.
   */
  resize(): void {
    this.logger.debug('Chart resize triggered');
    this.api?.resize();
    this.legend?.resetSelectedLegendItems();
  }

  /**
   * Requests a Chart.js update without recreating the chart wrapper.
   *
   * Use this for light updates when the existing Chart.js configuration remains
   * valid. Use a full `render()` when chart structure, theme, or plugin setup
   * must be rebuilt.
   */
  update(): void {
    this.logger.debug('Chart update triggered');
    this.api?.update();
  }

  /**
   * Destroys the Chart.js instance and resets color allocation state.
   *
   * Subclasses that own tooltips, event listeners, observers, or other resources
   * must override this method and call `super.destroy()` first.
   */
  destroy(): void {
    this.logger.info('Chart destroy called');
    this.colors = undefined;
    this.lastColor = undefined;
    this.countColored = 0;
    this.api?.destroy();
    this.logger.debug('Chart destroyed');
  }

  /**
   * Applies a new theme name to the chart.
   *
   * If the chart has already rendered with a different theme, this triggers
   * `onThemeChanging()` followed by a full re-render so derived colors and
   * fonts are recomputed.
   *
   * @param name - Theme name registered in the library theme registry.
   */
  changeTheme(name: string): void {
    this.logger.info('Theme change requested', { from: this.currentTheme, to: name });
    this.setTheme(name);
  }

  /**
   * Resolves the active theme object.
   *
   * If `currentTheme` is not registered, the light theme is used as the fallback
   * and a debug warning is emitted.
   *
   * @returns Active theme object used for colors, text, and tooltip defaults.
   */
  getCurrentTheme(): Theme {
    this._theme = getThemeByName(this.currentTheme);
    if (!this._theme) {
      this.logger.warn('Theme not found, using light theme', { requestedTheme: this.currentTheme });
      console.warn(`No theme found for name "${this.currentTheme}". Will use light theme instead.`);
      this._theme = themes.get(ThemeName.Light)!;
    }
    return this._theme;
  }

  /**
   * Sends text to the accessibility live region managed by `A11yCorePlugin`.
   *
   * Use this from chart-specific keyboard or interaction plugins when an
   * interaction changes the active item and screen reader users need feedback.
   *
   * @param text - Announcement text for assistive technology.
   */
  read(text: string): void {
    (this.getPlugin(PluginId.a11yCore) as A11yCorePlugin)?.read(text);
  }

  /**
   * Stores a Chart.js API reference if this wrapper does not have one yet.
   *
   * Plugins can call this when Chart.js invokes them before the wrapper has
   * finished assigning `api` during `render()`.
   *
   * @param cj - Chart.js API instance associated with this wrapper.
   */
  checkApi(cj: CJ): void {
    if (!this.api) {
      this.api = cj;
    }
  }

  /**
   * Gets a registered plugin instance by ID.
   *
   * Core plugins and chart-specific plugins share the same registry. Prefer the
   * `PluginId` enum for library plugins so documentation can link to the known
   * IDs.
   *
   * @param pluginId - Plugin identifier.
   * @returns Plugin instance, or `undefined` when the chart did not register it.
   */
  getPlugin(pluginId: PluginId | string): IPlugin | undefined {
    return this.plugins?.get(pluginId);
  }

  /**
   * Resolves a Chart.js font object from global defaults, chart options, and overrides.
   *
   * Later arguments take precedence over earlier arguments, and `options.font`
   * is included automatically. Use this helper instead of hardcoding Chart.js
   * font specs in chart classes.
   *
   * @param fonts - Additional font overrides to merge.
   * @returns Chart.js-compatible partial font specification.
   */
  getCJFont(...fonts: Font[]): Partial<CJFontSpec> {
    if (this.options.font) {
      fonts.push(this.options.font);
    }
    fonts.reverse();
    return mergeObjects(CJ.defaults.font, ...(fonts as [CJFontSpec]));
  }

  /**
   * Builds the normalized tooltip context used by the library tooltip renderer.
   *
   * Concrete charts provide raw tooltip items through `getTooltipItems()`. The
   * base class adds aggregate metadata, such as the total numeric value.
   *
   * @param tooltip - Optional Chart.js tooltip model from the active interaction.
   * @returns Tooltip context consumed by formatter callbacks and custom HTML renderers.
   */
  getTooltipContext(tooltip?: CJTooltipModel<CJUnknownChartType>): TooltipContext {
    const items = this.getTooltipItems(tooltip);
    const context: TooltipContext = {
      items: items,
      total: items.reduce((acc, item) => acc + (item.value || 0), 0),
    };
    return context;
  }

  /**
   * Formats a number using the library big-number formatter and chart precision.
   *
   * @param value - Numeric value to format.
   * @returns Abbreviated value string, such as `1.2K` when applicable.
   */
  formatBigNumber(value: number): string {
    return fbn(value, this.options.valuePrecision);
  }

  /**
   * Dispatches or queues a library chart event.
   *
   * When `putInQueue` is true, the event is delivered to an already registered
   * `onEvent()` handler. If no handler exists yet, the event is stored until a
   * matching handler is registered. When `putInQueue` is false, the event is
   * dispatched from `rootElement` as a DOM event.
   *
   * @param event - Event object carrying chart-specific context.
   * @param putInQueue - Whether to queue the event for future `onEvent()` listeners.
   */
  dispatchEvent<TEventData>(event: ChartEvent<TEventData>, putInQueue?: boolean): void {
    this.logger.debug('Event dispatched', { type: event.type, queued: putInQueue });

    if (putInQueue) {
      const handler = this.eventHandlers.get(event.type);
      if (handler) {
        handler(event);
      } else {
        this.eventQueue.push(event);
        this.logger.debug('Event queued (no handler)', { type: event.type, queueSize: this.eventQueue.length });
      }
    } else {
      this.rootElement?.dispatchEvent(event);
    }
  }

  /**
   * Registers an imperative event handler on the chart wrapper.
   *
   * Queued events with the same type are flushed to the callback immediately.
   * For DOM-style integration, listen to the matching event on `<md-chart>`
   * instead.
   *
   * @param eventName - Library event type to subscribe to.
   * @param callback - Handler invoked with a `ChartEvent` payload.
   */
  onEvent(eventName: ChartEventType, callback: (event: ChartEvent<unknown>) => void): void {
    this.logger.debug('Event handler registered', { eventName });
    this.eventHandlers.set(eventName, callback);
    const events = this.eventQueue.filter((event) => event.type === eventName);

    if (events.length > 0) {
      this.logger.debug('Processing queued events', { eventName, count: events.length });
    }

    events.forEach((event) => {
      const idx = this.eventQueue.indexOf(event);
      this.eventQueue.splice(idx, 1);
      callback(event);
    });
  }

  /**
   * Enables and initializes the chart legend.
   */
  protected enableLegend(): void {
    this.legend = new Legend(this);
  }

  /**
   * Returns a color for each key in the provided array.
   * @param keys Array of keys.
   * @returns Array of color strings.
   */
  protected getColorsForKeys(keys: string[]): string[] {
    return keys.map((key) => this.getColorForKey(key, keys.length));
  }

  /**
   * Formats a value with its unit.
   * @param value The value to format.
   * @param unit Optional unit string.
   * @returns The formatted value with unit.
   */
  protected formatValueWithUnit(value: number, unit?: string): string {
    const u = unit || this.options.valueUnit;
    return `${this.formatValue(value)}${u ? ' ' + u : ''}`;
  }

  /**
   * Returns a formatted value string with unit.
   * @param value The value.
   * @param unit The unit.
   * @returns The formatted value string.
   */
  protected getValueWithUnit(value: number, unit?: string): string {
    let formatted = new Intl.NumberFormat().format(value || 0);
    if (unit) {
      formatted += ' ' + this.options.valueUnit;
    }
    return formatted;
  }

  /**
   * Initializes chart theme, colors, and font settings.
   * Resets all internal state to ensure a clean re-initialization.
   */
  protected init(): void {
    this.logger.debug('Initializing chart');

    this.api?.destroy();

    // Reset all state variables for clean re-initialization
    this.colors = undefined;
    this.lastColor = undefined;
    this.countColored = 0;
    this.eventQueue = [];
    // Note: eventHandlers and plugins are preserved as they should persist across re-initialization

    this.currentTheme = this.currentTheme ?? this.options.theme ?? settings.theme;
    this.logger.debug('Theme set', { theme: this.currentTheme });

    this.initColors();

    this.logger.debug('Chart initialized', { theme: this.currentTheme });
  }

  private setTheme(name: string): void {
    const needToRender = this.currentTheme && this.currentTheme !== name;
    this.currentTheme = name;

    if (needToRender) {
      this.logger.info('Theme changed, re-rendering', { theme: name });
      this.onThemeChanging();
      this.render();
    } else {
      this.logger.debug('Theme set without re-render', { theme: name, needToRender });
    }
  }

  private getColorForKey(key: string, total: number): string {
    let color = '';
    if (this.options?.colorMapping) {
      color = this.options.colorMapping[key];
    }

    if (!color && this.colors && this.colors.length > this.countColored) {
      color = this.colors[this.countColored];
      this.countColored += 1;
    }

    if (!color && this.colors) {
      switch (this.options?.colorMode) {
        case ColorMode.Repeat:
          color = this.colors[this.countColored % this.colors?.length];
          this.countColored += 1;
          break;

        case ColorMode.Darken:
          color = darkenColor(this.lastColor!, 4 / total);
          break;

        case ColorMode.Lighten:
          color = lightenColor(this.lastColor!, 4 / total);
          break;

        case ColorMode.Random:
        default:
          color = getRandomColor();
          break;
      }
    }

    this.lastColor = color;

    return color;
  }

  private initColors(): void {
    if (this.colors) {
      this.logger.debug('Colors already initialized, skipping');
      return;
    }

    if (this.options?.colors) {
      this.colors = this.options.colors;
      this.logger.debug('Using custom colors from options', { count: this.colors.length });
      return;
    }

    let colorSet = {
      name: settings.colorSet,
      colors: settings.colorSets.get(settings.colorSet),
    };
    if (this.options?.colorSet) {
      // use the color set of the options
      if (!settings.colorSets.has(this.options.colorSet)) {
        this.logger.error('Color set not found', { colorSet: this.options.colorSet });
        throw new Error(
          `There is no definition for color set "${this.options.colorSet}", we will use the default color set instead.`,
        );
      } else {
        colorSet = {
          name: this.options.colorSet,
          colors: settings.colorSets.get(this.options.colorSet),
        };
        this.logger.debug('Using color set from options', { colorSet: colorSet.name });
      }
    } else if (this.currentTheme && settings.colorSets.has(this.currentTheme)) {
      // use the color set of the current theme
      colorSet = { name: this.currentTheme, colors: settings.colorSets.get(this.currentTheme) };
      this.logger.debug('Using color set from theme', { colorSet: colorSet.name });
    }

    this.colors = colorSet.colors || [];
    this.lastColor = this.colors[this.colors.length - 1];
    this.logger.debug('Colors initialized', {
      colorSet: colorSet.name,
      count: this.colors.length,
      colorMode: this.options?.colorMode,
    });
  }

  private formatValue(value: number): string {
    return formatNumber(value, this.options.valuePrecision || 0);
  }

  private setupOptions(config: ChartConfiguration): void {
    if (!config?.options) {
      return;
    }

    // Apply font and text color as per-instance defaults on this chart's Chart.js config
    // instead of writing to the global CJ.defaults, so multiple chart instances with
    // different themes do not leak into each other.
    const resolvedFont = this.getCJFont();
    const resolvedColor = this.options.font?.color
      ? (this.options.font.color as CJColor)
      : (this.getCurrentTheme().textColorPrimary as CJColor);
    config.options.font = mergeObjects(config.options.font ?? {}, resolvedFont);
    // Respect subclass-provided options.color from getConfiguration();
    // fall back to the theme's text color for the chart instance.
    config.options.color = config.options.color ?? resolvedColor;

    if (this.options.animation === AnimationType.None) {
      config.options.animation = false;
    }
    if (this.options.padding) {
      const padding = fillPadding(this.options.padding);
      if (typeof config.options.layout?.padding !== 'function') {
        const layoutPadding = fillPadding(config.options.layout?.padding as Padding);
        config.options.layout = mergeObjects(config.options.layout, {
          padding: {
            top: padding.top + layoutPadding.top,
            right: padding.right + layoutPadding.right,
            bottom: padding.bottom + layoutPadding.bottom,
            left: padding.left + layoutPadding.left,
          },
        });
      }
    }
  }

  /**
   * Hook invoked immediately before a theme-triggered re-render.
   *
   * Subclasses can override this to reset cached layout, tooltips, or derived
   * colors. Overrides must call `super.onThemeChanging()` first.
   */
  protected onThemeChanging(): void {
    this.init();
    // noop, overwrite it to extend some logic when theme is changing in the inherited charts
  }

  /**
   * Hook invoked after the Chart.js instance and plugins have been created.
   *
   * Subclasses can override this to create chart-specific tooltips, register
   * post-render behavior, or schedule layout corrections. Overrides must call
   * `super.afterRender()` first.
   */
  protected afterRender(): void {}

  /**
   * Returns the tabular representation used by accessibility and data export flows.
   */
  abstract getTableData(): TableData;
  /**
   * Returns the public chart type represented by this chart class.
   */
  abstract getType(): ChartType;

  /**
   * Builds the complete Chart.js configuration for this chart type.
   */
  protected abstract getConfiguration(): ChartConfiguration;
  /**
   * Returns chart-specific default options merged after shared defaults.
   */
  protected abstract getDefaultOptions(): TOptions;
  /**
   * Returns chart-specific plugins. Core plugins are registered by `render()`.
   */
  protected abstract setupPlugins(): IPlugin[];
  /**
   * Converts a Chart.js tooltip model into normalized library tooltip items.
   */
  protected abstract getTooltipItems(tooltip?: CJTooltipModel<CJUnknownChartType>): TooltipItem[];
}

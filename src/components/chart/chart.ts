import { css, CSSResult, CSSResultGroup, CSSResultOrNative, html, LitElement, TemplateResult } from 'lit';
import { property } from 'lit/decorators.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { ChartEventType, ChartType } from '~enums';
import { ChartData, ChartEvent, ChartOptions, ChartStates, LegendItem } from '~types';
import { createChart, MapChart, PluginId, StreamingChart, XYChart, XYChartOptions, XYData } from '../../charts';
import { Chart } from '../../charts/.internal';
import { CategorySegmentSelectablePlugin } from '../../charts/xy/category-segment-selectable.plugin';
import { COMPONENT_PREFIX, debug, isXYChart, requestFromPattern, VERSION } from '../../core';
import {
  hasPropertyChanged,
  mergeObjects,
  objectConverter,
  parseObjectOrString,
  safeCustomElement,
  wrapSelector,
} from '../../helpers';

const tag = `${COMPONENT_PREFIX}-chart`;

/**
 * Web component that renders all supported chart types through a single `<md-chart>` tag.
 *
 * Set `type`, `data`, and optional `options` to create a chart declaratively.
 * The component accepts both JavaScript objects and JSON strings for framework
 * compatibility, then delegates rendering to `createChart()`. It also bridges
 * chart lifecycle, resize observation, theme changes, selection state, and
 * custom chart events between Lit and the chart wrapper classes.
 *
 * Use this component for application integration. Use `createChart()` only when
 * an imperative canvas-based API is preferred.
 *
 * @example
 * ```html
 * <md-chart type="pie"
 *   data='{
 *    "Alabama": 13,
 *    "Colorado": 17,
 *    "Arizona": 8,
 *    "Vermont": 10}'
 * ></md-chart>
 * ```
 *
 * @typeParam TData - Data shape accepted by the selected chart type.
 * @typeParam TOptions - Option shape accepted by the selected chart type.
 */
@safeCustomElement(tag)
export class ChartComponent<TData extends ChartData, TOptions extends ChartOptions> extends LitElement {
  static tag = tag;
  static disableShadowRoot = true;

  /** @ignore */ // typedoc ignore as the css can not be located by typedoc
  static get styles(): CSSResult {
    return css`
      ${wrapSelector(this, ':host')} {
        display: block;
        position: relative;
      }
    `;
  }

  /**
   * The chart instance managed by this component.
   */
  chart?: Chart<ChartData, ChartOptions>;

  /**
   * Module-specific logger for debugging.
   * @private
   */
  private logger = debug.createLogger('chart-component');

  /**
   * Public chart type to render.
   *
   * The value should match a `ChartType` enum value that is registered in
   * `SUPPORTED_CHARTS`, such as `bar`, `line`, `pie`, `donut`, `map`,
   * `progress`, `sparkline`, or `streaming`.
   *
   * @attr type
   */
  @property({ type: String, reflect: true })
  type?: string;

  /**
   * The data for the current chart.
   *
   * Can be set in multiple ways across different frameworks:
   * - As an object via JavaScript property (recommended)
   * - As a JSON string via HTML attribute (auto-parsed)
   * - As a JSON string via property binding (auto-parsed)
   *
   * @example
   * ```html
   * <!-- Pure HTML - Via attribute -->
   * <md-chart data='{"A": 10, "B": 20}'></md-chart>
   * ```
   *
   * @example
   * ```jsx
   * // React/JSX - Direct object (recommended)
   * <md-chart data={{A: 10, B: 20}} />
   *
   * // React/JSX - JSON string (also works, auto-parsed)
   * <md-chart data={JSON.stringify({A: 10, B: 20})} />
   * ```
   *
   * @example
   * ```html
   * <!-- Angular - Property binding (both work) -->
   * <md-chart [data]="chartData"></md-chart>
   * <md-chart [data]="jsonString"></md-chart>
   *
   * <!-- Angular - Attribute binding -->
   * <md-chart data='{"A": 10, "B": 20}'></md-chart>
   * ```
   *
   * @example
   * ```typescript
   * // Vanilla JavaScript
   * const chart = document.querySelector('md-chart');
   * chart.data = {A: 10, B: 20};
   * // or
   * chart.data = '{"A": 10, "B": 20}'; // Auto-parsed
   * ```
   */
  @property({
    type: Object,
    converter: objectConverter,
    hasChanged: hasPropertyChanged,
  })
  data?: TData;

  /**
   * Request pattern used to fetch chart data and assign it to `data`.
   *
   * When this property changes, the component calls `requestFromPattern()` and
   * writes the fetched payload back to the `data` attribute as JSON. Use this
   * for simple remote data loading when the response already matches the data
   * shape required by the selected chart type.
   *
   * @attr data-url
   */
  @property({ attribute: 'data-url', type: String })
  dataUrl?: string;

  /**
   * Chart options for customizing appearance and behavior.
   *
   * Can be set in multiple ways across different frameworks:
   * - As an object via JavaScript property (recommended, especially for callbacks)
   * - As a JSON string via HTML attribute (basic options only, no functions)
   * - As a JSON string via property binding (basic options only, auto-parsed)
   *
   * **Important**: Callback functions (e.g., `onReady`, `onRender`) cannot be serialized in JSON.
   * For options with callbacks, always pass an object (not a JSON string).
   *
   * @example
   * ```html
   * <!-- Pure HTML - Basic options only -->
   * <md-chart options='{"title": "My Chart", "legend": {"position": "top"}}'></md-chart>
   * ```
   *
   * @example
   * ```jsx
   * // React/JSX - Basic options
   * <md-chart options={{title: 'My Chart'}} />
   *
   * // React/JSX - With callbacks (must use object, not JSON string)
   * <md-chart options={{
   *   title: 'My Chart',
   *   onReady: () => console.log('Ready!'),
   *   onRender: (event) => console.log('Rendered', event)
   * }} />
   * ```
   *
   * @example
   * ```html
   * <!-- Angular - Property binding -->
   * <md-chart [options]="chartOptions"></md-chart>
   *
   * <!-- Angular - With callbacks (must use object) -->
   * <md-chart [options]="{
   *   title: 'My Chart',
   *   onReady: onChartReady.bind(this)
   * }"></md-chart>
   * ```
   *
   * @example
   * ```typescript
   * // Vanilla JavaScript
   * const chart = document.querySelector('md-chart');
   * chart.options = {
   *   title: 'My Chart',
   *   onReady: () => console.log('Chart is ready!')
   * };
   * ```
   */
  @property({
    type: Object,
    converter: objectConverter,
    hasChanged: hasPropertyChanged,
  })
  options?: TOptions;

  /**
   * Controlled selection state for legends, category labels, and XY segments.
   *
   * Setting this object lets host applications synchronize chart selections
   * with external UI. Empty arrays clear the corresponding selection. Leaving a
   * selection field `undefined` lets the chart keep or restore its internal
   * selection state.
   */
  @property({ type: Object, hasChanged: () => true })
  states?: ChartStates;

  private boundResizeHandler: () => void;
  private chartResizeObserver: ResizeObserver | undefined;

  /**
   * Restores the correct prototype chain if Firefox's Cross-Compartment Wrapper
   * (CCW) mechanism replaced it.
   *
   * In MFE environments with Shadow DOM, Firefox may replace this element's
   * [[Prototype]] with a bare HTMLElement from the host compartment when the
   * element crosses a compartment boundary (connect/disconnect). This strips
   * the entire Lit class hierarchy (ChartComponent → LitElement → ReactiveElement),
   * making all inherited methods inaccessible.
   *
   * This is defined as an arrow function property (own property on the instance),
   * NOT a prototype method. This is intentional — the whole problem is that
   * prototype methods are inaccessible when Firefox replaces the prototype chain.
   * An own property is always reachable regardless of prototype state.
   *
   * It is a no-op in Chrome/Safari where the prototype is never replaced.
   *
   * Must be called BEFORE super.connectedCallback() / super.disconnectedCallback(),
   * because LitElement's lifecycle methods trigger the reactive update cycle
   * (scheduleUpdate → performUpdate → render → updated), all of which live
   * on the prototype chain.
   */
  private restorePrototypeIfNeeded: () => void;

  private onLegendItemSelect = (event: ChartEvent<LegendItem>) => {
    this.logger.debug('onLegendItemSelect - event received', { data: event.context?.data });
    if (event.context?.data) {
      this.chart?.legend?.selectItem(event.context?.data);
      this.logger.debug('onLegendItemSelect - item selected', { item: event.context.data });
    }
  };
  private onLegendItemUnselect = (event: ChartEvent<LegendItem>) => {
    this.logger.debug('onLegendItemUnselect - event received', { data: event.context?.data });
    if (event.context?.data) {
      this.chart?.legend?.unselectItem(event.context?.data);
      this.logger.debug('onLegendItemUnselect - item unselected', { item: event.context.data });
    }
  };

  private onThemeChange = (event: CustomEvent<string>) => {
    this.logger.debug('onThemeChange - event received', { theme: event.detail });
    if (event.detail) {
      this.chart?.changeTheme(event.detail);
      this.logger.info('onThemeChange - theme applied', { theme: event.detail });
    }
  };

  constructor() {
    super();
    this.logger.debug('constructor - created');

    // Problem:
    //   In Micro Frontend (MFE) architectures, the host application and child
    //   applications may run in different JavaScript Compartments (execution
    //   contexts). Firefox's Gecko engine uses a mechanism called
    //   Cross-Compartment Wrappers (CCW) to mediate access between compartments.
    //
    //   When this custom element (md-chart) is created in the child app's
    //   compartment, the prototype chain is correct:
    //     instance → ChartComponent → LitElement → ReactiveElement → HTMLElement
    //
    //   However, when the element is connected to a Shadow DOM owned by the
    //   MFE host (a different compartment), Firefox replaces the element's
    //   [[Prototype]] with a bare HTMLElement from the host's compartment:
    //     instance → HTMLElement (host) → Element → Node → EventTarget → Object
    //
    //   This strips the entire Lit class hierarchy, causing all inherited methods
    //   (createRenderRoot, scheduleUpdate, performUpdate, render, updated, etc.)
    //   to become inaccessible. The element's own properties (instance data set
    //   during construction) survive the compartment crossing because they are
    //   stored directly on the object, not on the prototype.
    //
    // Solution:
    //   Save a reference to the correct prototype in the constructor (where the
    //   chain is still intact) as an own property. In connectedCallback and
    //   disconnectedCallback, check if the prototype has been replaced and
    //   restore it using Object.setPrototypeOf() before calling super.
    //
    // Note on Object.setPrototypeOf():
    //   MDN warns that setPrototypeOf is a slow operation because it invalidates
    //   the engine's inline caches and hidden class optimizations for the object.
    //   However, in this case:
    //   - It is called at most once per element instance (guarded by an if-check)
    //   - There are typically only a few chart instances per page
    //   - Without it, the component does not render at all in Firefox MFE
    //   - In Chrome/Safari the prototype is never replaced, so this code is a no-op
    const savedProto = Object.getPrototypeOf(this);
    // Why an arrow function assigned in the constructor instead of a class method?
    //
    // A normal class method (e.g. `private restorePrototypeIfNeeded() { ... }`)
    // lives on ChartComponent.prototype. But the entire reason this function
    // exists is that Firefox's CCW replaces the prototype chain BEFORE
    // connectedCallback/disconnectedCallback run — which means
    // `this.restorePrototypeIfNeeded()` would resolve against the *replaced*
    // (bare HTMLElement) prototype, and throw:
    //   "TypeError: this.restorePrototypeIfNeeded is not a function"
    //
    // By assigning an arrow function here in the constructor, it becomes an
    // **own property** on the instance object itself — stored directly on `this`,
    // not on the prototype. Own properties are never affected by prototype chain
    // changes, so `this.restorePrototypeIfNeeded()` always resolves correctly
    // regardless of what Firefox does to the prototype.
    //
    // The closure also captures `savedProto` (the correct prototype) as a local
    // variable, avoiding the need for an additional instance field.
    this.restorePrototypeIfNeeded = () => {
      if (savedProto && Object.getPrototypeOf(this) !== savedProto) {
        this.logger.debug('restorePrototypeIfNeeded - prototype chain replaced by Firefox CCW, restoring', {
          before: Object.getPrototypeOf(this)?.constructor?.name,
          after: savedProto?.constructor?.name,
        });
        Object.setPrototypeOf(this, savedProto);
      }
    };

    this.boundResizeHandler = this.handleResize.bind(this);
  }

  protected createRenderRoot(): HTMLElement {
    this.logger.debug('createRenderRoot - shadow DOM disabled, using element as root');
    return this;
  }

  connectedCallback(): void {
    // Must be the FIRST call — restores the Lit prototype chain before any inherited
    // method is accessed. See the comment in the constructor for details.
    this.restorePrototypeIfNeeded();

    super.connectedCallback();
    this.logger.debug('connectedCallback - connected', { id: this.id, type: this.type });
    this.renderRoot.addEventListener(ChartEventType.LegendItemSelect, this.onLegendItemSelect as EventListener);
    this.renderRoot.addEventListener(ChartEventType.LegendItemUnselect, this.onLegendItemUnselect as EventListener);
    document.addEventListener(ChartEventType.ThemeChange, this.onThemeChange as EventListener);
  }

  disconnectedCallback(): void {
    // Must be the FIRST call — restores the Lit prototype chain before any inherited
    // method is accessed. See the comment in the constructor for details.
    this.restorePrototypeIfNeeded();

    super.disconnectedCallback();
    this.logger.debug('disconnectedCallback - disconnected', { id: this.id });
    this.renderRoot.removeEventListener(ChartEventType.LegendItemSelect, this.onLegendItemSelect as EventListener);
    this.renderRoot.removeEventListener(ChartEventType.LegendItemUnselect, this.onLegendItemUnselect as EventListener);
    document.removeEventListener(ChartEventType.ThemeChange, this.onThemeChange as EventListener);

    this.destroy();
  }

  /**
   * Called before update() to handle property conversions.
   * This ensures that string values (e.g., from Angular property bindings) are properly parsed.
   *
   * Note: This runs only when at least one reactive property has changed. If you pass
   * the same object reference every time, Lit will not schedule an update (hasChanged returns false),
   * so willUpdate will not be called. The conversion logic runs only when `data`/`options`
   * are set as a string via property binding (e.g. `[data]="jsonString"`).
   */
  willUpdate(changedProperties: Map<PropertyKey, unknown>): void {
    // Handle cases where data is set as a JSON string via property binding (e.g., Angular [data]="jsonString")
    // The converter only works for attributes, not for direct property assignments
    if (changedProperties.has('data') && typeof this.data === 'string') {
      this.logger.debug('Converting string data to object');
      const parsed = parseObjectOrString<TData>(this.data);
      if (parsed !== null) {
        this.data = parsed;
      }
    }

    // Handle cases where options is set as a JSON string via property binding
    if (changedProperties.has('options') && typeof this.options === 'string') {
      this.logger.debug('Converting string options to object');
      const parsed = parseObjectOrString<TOptions>(this.options);
      if (parsed !== null) {
        this.options = parsed;
      }
    }

    super.willUpdate(changedProperties);
  }

  render(): TemplateResult {
    const containerId = this.id ? this.id + '_canvas' : undefined;
    this.logger.debug('render - rendering canvas element', {
      containerId,
      ariaLabel: this.options?.ariaLabel || 'Chart',
    });
    return html`<canvas
      id=${ifDefined(containerId)}
      aria-label=${ifDefined(this.options?.ariaLabel || 'Chart')}
      aria-description=${ifDefined(this.options?.ariaDescription)}
      aria-describedby=${ifDefined(this.options?.ariaDescribedBy)}
      role="application"
      tabindex="0"
      version=${ifDefined(VERSION)}
      >Your browser does not support the canvas element.</canvas
    >`;
  }

  updated(changedProperties: Map<PropertyKey, unknown>): void {
    super.updated(changedProperties);

    this.logger.group('updated - properties changed');
    this.logger.debug('updated - changed keys:', Array.from(changedProperties.keys()));

    if (changedProperties.has('dataUrl')) {
      this.logger.debug('updated - dataUrl changed, fetching from API');
      this.updateDataFromAPI();
    }

    if (changedProperties.has('type') || changedProperties.has('data') || changedProperties.has('options')) {
      this.logger.info('updated - initializing chart', {
        type: this.type,
        hasData: !!this.data,
        hasOptions: !!this.options,
      });
      this.initChart();
    }

    if (changedProperties.has('states')) {
      this.logger.debug('updated - states changed', this.states);
      if (isXYChart(this.type || '')) {
        if (this.states?.selectedLegends && this.states?.selectedLegends.length === 0) {
          this.changeLegends();
        }

        if ((this.chart as XYChart<XYData, XYChartOptions>).isSegmentSelectable()) {
          if (this.states?.selectedLabels && this.states?.selectedLabels.length === 0) {
            this.changeLabels();
          }
          this.changeSegmentSelectable();

          if (
            this.states?.selectedLabels === undefined ||
            this.states?.selectedLegends === undefined ||
            this.states?.selectedSegments === undefined
          ) {
            this.resetAllSelected();
          }
          this.logger.groupEnd();
          return;
        }
        this.changeLabels();
        this.logger.groupEnd();
        return;
      }
      this.changeLegends();
      this.changeMapLabels();
    }
    this.logger.groupEnd();
  }

  /**
   * Destroys the chart and cleans up resize observers.
   */
  destroy(): void {
    this.logger.debug('destroy - destroying chart', { id: this.id, hasChart: !!this.chart });
    this.unobserveResize();

    if (this.chart) {
      this.chart.destroy();
      this.logger.info('destroy - chart destroyed', { id: this.id });
    }
  }

  /**
   * Updates a component property and triggers a re-render.
   *
   * This method is useful when you need to update properties that contain complex objects
   * (like `options` or `data`) and ensure the component re-renders. It's particularly
   * helpful when the property's `hasChanged` logic might not detect mutations to nested
   * object properties.
   *
   * @param property - The name of the property to update.
   * @param value - The new value for the property.
   *
   * @example
   * ```typescript
   * // Instead of directly mutating:
   * // chartComponent.options.responsive = false; // May not trigger update
   *
   * // Use updateProperty to ensure re-render:
   * chartComponent.updateProperty('options', {
   *   ...chartComponent.options,
   *   responsive: false
   * });
   * ```
   */
  public updateProperty(property: keyof this, value: unknown): void {
    this.logger.debug('updateProperty - updating', { property, valueType: typeof value });
    this[property] = value as this[keyof this];
    this.requestUpdate(property);
  }

  /**
   * Registers an imperative listener for a chart event.
   *
   * This method forwards to the rendered chart wrapper. It is useful when host
   * frameworks cannot conveniently subscribe to the custom DOM event emitted by
   * `<md-chart>`.
   *
   * @param eventName - Library event type to listen for.
   * @param callback - Callback invoked with the normalized chart event.
   */
  public onEvent(eventName: ChartEventType, callback: (event: ChartEvent<unknown>) => void): void {
    this.logger.debug('onEvent - registering listener', { eventName, hasChart: !!this.chart });
    this.chart?.onEvent(eventName, callback);
  }

  /**
   * Appends incremental data to a streaming chart.
   *
   * The method is intentionally a no-op for non-streaming chart types. Use it
   * when `type` is `streaming` and the incoming payload matches `XYData`.
   *
   * @param pushData - New rows or JSON objects to append to the streaming chart.
   */
  public pushData(pushData: TData): void {
    this.logger.debug('pushData - pushing data', { type: this.type, isStreaming: this.type === ChartType.Streaming });
    if (this.type && this.type === ChartType.Streaming) {
      (this.chart as StreamingChart)?.pushData(pushData as XYData);
      this.logger.debug('pushData - data pushed to streaming chart');
    } else {
      this.logger.warn('pushData - called on non-streaming chart, ignored', { type: this.type });
    }
  }

  /**
   * Forces the chart to re-render by destroying and recreating the chart wrapper.
   *
   * This is useful after mutating nested `data` or `options` fields in place,
   * because Lit may not detect deep object mutations as property changes.
   * Unlike `updateChart()`, this method rebuilds the Chart.js configuration,
   * plugins, legends, tooltip state, and resize observer.
   *
   * @example
   * ```typescript
   * // After modifying chart options
   * chartComponent.options.colors = ['#FF0000', '#00FF00'];
   * chartComponent.forceUpdate();
   * ```
   */
  public forceUpdate(): void {
    this.logger.info('forceUpdate - re-initializing chart', { id: this.id, type: this.type });
    this.initChart();
  }

  /**
   * Handles chart resizing when the window or container changes size.
   */
  protected handleResize(): void {
    this.logger.debug('handleResize - resizing chart', { id: this.id, hasChart: !!this.chart });
    this.chart?.resize();
  }

  /**
   * Initializes and renders the chart instance.
   */
  protected initChart(): void {
    if (this.data && this.type) {
      this.logger.measure(`initChart - initialize ${this.type} chart`, () => {
        this.destroy();
        this.logger.debug('initChart - creating chart instance', {
          type: this.type,
          dataKeys: Object.keys(this.data || {}),
        });
        this.chart = createChart(
          this.renderRoot.querySelector('canvas') as HTMLCanvasElement,
          this.type as ChartType,
          this.data,
          mergeObjects(this.options, { isComponent: true }),
        );
        this.observeChartResize();
        this.logger.info('initChart - chart created successfully');
      });
    } else {
      this.logger.warn('initChart - cannot initialize, missing data or type', {
        hasData: !!this.data,
        hasType: !!this.type,
      });
    }
  }

  /**
   * Updates the chart.
   */
  protected updateChart(): void {
    this.logger.debug('updateChart - updating', { id: this.id, hasChart: !!this.chart });
    this.chart?.update();
  }

  protected static finalizeStyles(styles?: CSSResultGroup): CSSResultOrNative[] {
    let elementStyles = super.finalizeStyles(styles);
    const styleRoot = document.head;
    if (this.disableShadowRoot) {
      // WARNING: This break component encapsulation and applies styles to the document.
      // These styles should be manually scoped.
      debug.debug(
        'chart-component',
        `finalizeStyles - applying ${elementStyles.length} style(s) to document head (shadow DOM disabled)`,
      );
      elementStyles.forEach((s: CSSResultOrNative) => {
        const style = document.createElement('style');
        if (s instanceof CSSResult) {
          style.textContent = s.cssText;
        }
        styleRoot.appendChild(style);
      });
      elementStyles = [];
    }
    return elementStyles;
  }

  private observeChartResize(): void {
    this.logger.debug('observeChartResize - setting up resize observer');
    this.chartResizeObserver = new ResizeObserver(() => {
      this.chart?.resize();
    });
    if (this.chart?.api?.canvas.parentElement) {
      this.chartResizeObserver.observe(this.chart.api.canvas.parentElement);
      this.logger.debug('observeChartResize - observer attached');
    } else {
      this.logger.warn('observeChartResize - cannot attach, canvas parent element not found');
    }
  }

  private unobserveResize(): void {
    this.logger.debug('unobserveResize - removing observer', { hasObserver: !!this.chartResizeObserver });
    if (this.chartResizeObserver && this.chart?.api?.canvas.parentElement) {
      this.chartResizeObserver?.unobserve(this.chart.api.canvas.parentElement);
      this.logger.debug('unobserveResize - observer detached');
    }
  }

  private updateDataFromAPI(): void {
    this.logger.debug('updateDataFromAPI - fetching data', { dataUrl: this.dataUrl });
    if (this.dataUrl) {
      requestFromPattern(this.dataUrl)
        .then((data) => {
          this.logger.info('updateDataFromAPI - data fetched successfully', {
            dataUrl: this.dataUrl,
            dataKeys: Object.keys(data || {}),
          });
          this.setAttribute('data', JSON.stringify(data));
        })
        .catch((error) => {
          this.logger.error('updateDataFromAPI - failed to fetch data', { dataUrl: this.dataUrl, error });
        });
    } else {
      this.logger.warn('updateDataFromAPI - no dataUrl set, skipping');
    }
  }

  private changeLegends(): void {
    this.logger.debug('changeLegends - updating selected items', {
      selectable: this.chart?.options.legend?.selectable,
      selectedLegends: this.states?.selectedLegends,
    });
    if (this.chart?.options.legend?.selectable && typeof this.states?.selectedLegends !== 'undefined') {
      if (this.chart?.legend) {
        this.chart?.legend.changeSelectedItems(this.states.selectedLegends);
        this.logger.debug('changeLegends - selected items updated', { selectedLegends: this.states.selectedLegends });
      } else {
        this.logger.warn('changeLegends - legend instance not found');
      }
    }
  }

  private changeSegmentSelectable(): void {
    const selectedSegments = this.states?.selectedSegments;
    this.logger.debug('changeSegmentSelectable - updating selected segments', { selectedSegments });
    if (selectedSegments) {
      const plugin = this.chart?.getPlugin(PluginId.segmentSelectable) as CategorySegmentSelectablePlugin;
      if (plugin) {
        plugin.changeSegmentSelectedItems(selectedSegments);
        this.logger.debug('changeSegmentSelectable - selected segments updated', { selectedSegments });
      } else {
        this.logger.warn('changeSegmentSelectable - plugin not found');
      }
    }
  }

  private changeLabels(): void {
    this.logger.debug('changeLabels - updating selected labels', { selectedLabels: this.states?.selectedLabels });
    if (typeof this.states?.selectedLabels !== 'undefined') {
      const plugin = this.chart?.getPlugin(PluginId.segmentSelectable) as CategorySegmentSelectablePlugin;
      if (plugin) {
        plugin.changeSelectedLabels(this.states.selectedLabels);
        this.logger.debug('changeLabels - selected labels updated', { selectedLabels: this.states.selectedLabels });
      } else {
        this.logger.warn('changeLabels - plugin not found');
      }
    }
  }

  private changeMapLabels(): void {
    this.logger.debug('changeMapLabels - updating selected labels', {
      selectedLabels: this.states?.selectedLabels,
      type: this.type,
    });
    if (typeof this.states?.selectedLabels !== 'undefined') {
      if (this.type === ChartType.Map) {
        (this.chart as MapChart)?.changeSelectedLabels(this.states.selectedLabels);
        this.logger.debug('changeMapLabels - selected labels updated', { selectedLabels: this.states.selectedLabels });
      }
    }
  }

  private resetAllSelected(): void {
    this.logger.debug('resetAllSelected - resetting selections', {
      selectedLabels: this.states?.selectedLabels,
      selectedSegments: this.states?.selectedSegments,
    });
    const segmentSelectablePlugin = this.chart?.getPlugin(
      PluginId.segmentSelectable,
    ) as CategorySegmentSelectablePlugin;

    if (!segmentSelectablePlugin) {
      this.logger.warn('resetAllSelected - plugin not found');
      return;
    }

    if (this.states?.selectedLabels === undefined) {
      this.logger.debug('resetAllSelected - resetting labels to current categories');
      segmentSelectablePlugin?.changeSelectedLabels(segmentSelectablePlugin.selectedCategories);
    }
    if (this.states?.selectedSegments === undefined) {
      this.logger.debug('resetAllSelected - resetting segments');
      segmentSelectablePlugin?.changeSegmentSelectedItems();
    }
  }
}

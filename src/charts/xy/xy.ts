import annotationPlugin, { AnnotationOptions, PartialEventContext } from 'chartjs-plugin-annotation';
import zoomPlugin from 'chartjs-plugin-zoom';
import { AnimationType, ChartEventType, ChartType, CJChartType, FontKeys, HighContrastColor, Position } from '~enums';
import {
  ChartConfiguration,
  ChartDataView,
  ChartEvent,
  CJUnknownChartType,
  Dataset,
  EventContext,
  Font,
  FontValueTypes,
  GenericDataModel,
  LegendItem,
  MarkerStyle,
  Padding,
  TableData,
} from '~types';
import {
  CJ,
  CJActiveElement,
  CJColor,
  CJDataset,
  CJFontSpec,
  CJLegendItem,
  CJOptions,
  CJPlugin,
  CJScale,
  CJScaleOptionsByType,
  CJTick,
  CJTooltipModel,
  CJType,
} from '~types/cj.types';
import { convertToCJType, isBarChart, isLineChart, ThemeName } from '../../core';
import { applyLegendMarkerStyle, fadeColor } from '../../helpers';
import { tableDataToJSON } from '../../helpers/data';
import { fillPadding, isNullOrUndefined, mergeObjects, padToArray } from '../../helpers/utils';
import { Chart } from '../.internal';
import { A11yLegendPlugin, CrosshairPlugin, IPlugin, PluginId, SegmentClickablePlugin } from '../.plugins';
import { A11yXYChartPlugin } from '../.plugins/a11y-chart-xy';
import { Tooltip, TooltipItem } from '../tooltip';
import { CategorySegmentSelectablePlugin } from './category-segment-selectable.plugin';
import { CategoryLabelTooltipPlugin } from './category-tooltip.plugin';
import { HighlightBackgroundPlugin } from './highlight-background.plugin';
import { MaxTicksPlugin } from './max-ticks.plugin';
import { ScrollbarConfig, ScrollbarPlugin } from './scrollbar.plugin';
import {
  AnnotationType,
  CategoryElements,
  ScaleAxisType,
  ScaleKeys,
  SeriesElement,
  SeriesOptions,
  SeriesStyleOptions,
  StyleMapping,
  XYChartOptions,
  XYData,
} from './xy.types';
import { getValueAxisAlias, handleDataset, isHorizontal } from './xy.utils';

/**
 * Register annotation plugin at module load. chartjs-plugin-annotation requires
 * global registration to resolve its defaults; it does not work as an inline plugin.
 * @see https://www.chartjs.org/chartjs-plugin-annotation/latest/guide/
 */
CJ.register(annotationPlugin);

/**
 * Current active category tracked by XY chart hover and keyboard interactions.
 */
export interface ActiveCategory {
  /** The index of the active category. */
  activeIndex: number;
  /** The label of the active category. */
  activeCategoryLabel: string;
}
/**
 * Base class for charts that render category/value data on Cartesian axes.
 *
 * `XYChart` owns shared behavior for bar, column, line, area, range,
 * sparkline, and streaming charts: generic data normalization, axis creation,
 * legend and tooltip behavior, category hover events, segment selection,
 * scrolling, thresholds, crosshair support, and accessibility plugins.
 *
 * Extend this class when a new chart type should use XY data, category axes, and
 * value axes. Subclasses customize chart type, series options, dataset
 * post-processing, and chart-specific plugins.
 */
export abstract class XYChart<TData extends XYData, TOptions extends XYChartOptions> extends Chart<TData, TOptions> {
  /** Tooltip instance for the chart. */
  private tooltip?: Tooltip<typeof this>;
  /**
   * Returns the table data for the chart. Must be implemented by subclasses.
   * @throws Error if not implemented.
   */
  getTableData(): TableData {
    throw new Error('Method not implemented.');
  }

  static readonly defaults: XYChartOptions = {
    categoryAxis: {
      gridDisplay: true,
      display: true,
      stacked: false,
    },
    legend: {
      position: Position.Bottom,
    },
    scrollDirection: 'y',
  };
  static readonly defaultValueAxisOptions = {
    gridDisplay: true,
    display: true,
    stacked: false,
  };
  static readonly defaultScaleOptions = {
    ticks: { padding: 10, autoSkip: true },
    grid: {
      drawTicks: false,
    },
  };

  /**
   * Destroys the chart instance and cleans up event listeners and tooltips.
   */
  destroy(): void {
    this.removeCustomEventListeners();
    this.tooltip?.destroy();
    super.destroy();
  }

  /** Whether keyboard navigation is active. */
  public isKeyboardActive = false;

  /** List of colors used for series or categories. */
  protected colorList: string[] = [];
  /** Whether the mouse has left the chart area. */
  protected isMouseleave = true;
  /** The last hovered category label. */
  protected lastHoveredCategory = '';
  /**
   * Returns the default options for the XY chart.
   */
  protected getDefaultOptions(): TOptions {
    return XYChart.defaults as TOptions;
  }

  /** The processed chart data for rendering. */
  protected chartData: ChartDataView = {
    category: {
      name: undefined,
      labels: undefined,
    },
    datasets: [],
  };

  /** Stores hidden dataset info for legend toggling. */
  private hiddenDatasets: { label?: string; borderColor?: CJColor; backgroundColor?: CJColor }[] = [];
  /** Whether the scrollbar is currently being dragged. */
  private isScrollbarDragging = false;
  /** The Y position where scrollbar drag started. */
  private startPointClientY = 0;
  /** Whether the chart is scrollable (category count > maxLabels). */
  private isScrollable = false;
  /** Scrollbar configuration object. */
  private scrollbarConfig?: ScrollbarConfig;
  /** Total number of category labels. */
  private labelsCount = 0;
  /** Number of labels shown per page. */
  private labelSizePerPage = 0;
  /** Cached canvas text color for high contrast mode. */
  private canvasTextColorValue = '';
  /** Whether the chart has any threshold lines. */
  private hasThreshold = false;

  /**
   * Gets the SegmentClickablePlugin instance if present.
   */
  private get segmentClickablePlugin(): SegmentClickablePlugin | undefined {
    return this.getPlugin(PluginId.segmentClickable) as SegmentClickablePlugin;
  }
  /**
   * Gets the CategorySegmentSelectablePlugin instance if present.
   */
  private get segmentSelectablePlugin(): CategorySegmentSelectablePlugin | undefined {
    return this.getPlugin(PluginId.segmentSelectable) as CategorySegmentSelectablePlugin;
  }
  /**
   * Gets the ScrollbarPlugin instance if present.
   */
  private get scrollbarPlugin(): ScrollbarPlugin | undefined {
    return this.getPlugin('barScrollable') as ScrollbarPlugin;
  }

  /**
   * Called after the chart is rendered. Adds custom event listeners and handles single-category series.
   */
  protected afterRender(): void {
    super.afterRender();
    this.addCustomEventListeners();
  }

  /**
   * Initializes the chart, processes data, and determines scrollability.
   */
  protected init(): void {
    super.init();
    const chartData = this.getChartData(this.data);
    if (chartData) {
      this.chartData = chartData;
    }
    if (
      this.chartData &&
      this.getType() === ChartType.Bar &&
      this.options.categoryAxis?.maxLabels &&
      this.chartData.category.labels
    ) {
      this.isScrollable = this.options.categoryAxis.maxLabels < this.chartData.category.labels.length;
    }
  }

  /**
   * Returns the chart configuration for rendering.
   */
  protected getConfiguration(): ChartConfiguration {
    let chartDatasets: CJDataset<CJType, number[]>[] = [];
    const plugins: CJPlugin[] = [];
    if (this.chartData) {
      chartDatasets = this.getDatasets();
    }

    this.segmentClickablePlugin?.setSegmentColors(
      chartDatasets.map((dataset) => dataset.backgroundColor as string | string[]),
      chartDatasets.map((dataset) => dataset.borderColor as string | string[]),
    );

    return {
      type: convertToCJType(this.getType()),
      data: {
        labels: this.chartData.category.labels ?? [],
        datasets: chartDatasets,
      },
      options: this.getChartOptions(),
      plugins,
    };
  }

  /**
   * Returns the Chart.js chart type for this chart.
   */
  protected getCJType(): CJType {
    return convertToCJType(this.getType());
  }

  /**
   * Sets up and returns the plugins to use for this chart.
   */
  protected setupPlugins(): IPlugin[] {
    const plugins: IPlugin[] = [new A11yLegendPlugin(this), new A11yXYChartPlugin(this)];
    if (this.options.legend?.selectable || this.isLabelSelectable()) {
      plugins.push(new SegmentClickablePlugin(this));
    }
    if (this.isLabelSelectable() || this.isSegmentSelectable()) {
      plugins.push(new CategorySegmentSelectablePlugin(this));
    }
    if (this.options.categoryAxis?.labelTooltip) {
      plugins.push(new CategoryLabelTooltipPlugin(this));
    }

    if (this.options.onCategoryActive && isLineChart(convertToCJType(this.getType()))) {
      plugins.push(new HighlightBackgroundPlugin(this));
    }

    if (this.isScrollable) {
      plugins.push({
        chart: this,
        id: () => zoomPlugin.id,
        cj: () => zoomPlugin,
      });
      plugins.push(new ScrollbarPlugin(this));
    }

    if (this.options.crosshairMode) {
      plugins.push(new CrosshairPlugin(this));
    }

    plugins.push(new MaxTicksPlugin(this));
    this.hasThreshold =
      this.options.valueAxes?.some((axis) => axis.thresholds?.some((item) => item.value !== undefined)) ?? false;
    return plugins;
  }

  /**
   * Called when the theme is changing. Updates chart options.
   */
  protected onThemeChanging(): void {
    super.onThemeChanging();
    if (this.api?.options) {
      this.api.options = this.getChartOptions();
    }
  }

  /**
   * Processes and transforms raw chart data into ChartDataView.
   */
  protected getChartData(chartData: XYData): ChartDataView | undefined {
    let data: XYData = [];
    if (!chartData) {
      throw new Error(`Chart data format incorrect.`);
    }
    try {
      if (this.data instanceof String) {
        data = JSON.parse(chartData as unknown as string) as XYData;
      } else if (chartData instanceof Array) {
        data = chartData;
      }

      if (data.length > 0) {
        const genericData = this.transformGenericData(data);
        return this.genericToDataView(genericData);
      }
    } catch {
      throw new Error(`Chart data format incorrect.`);
    }
  }

  /**
   * Triggers a custom event when a category point is active.
   */
  public triggerCategoryPointEvent(categoryPoints: CategoryElements): void {
    const eventContext: EventContext<CategoryElements> = {
      chart: this,
      data: categoryPoints,
      event: event,
    };
    const evt = new ChartEvent(ChartEventType.PointsActive, eventContext);
    if (typeof this.options.onCategoryActive === 'function') {
      this.options.onCategoryActive(categoryPoints);
    }
    this.dispatchEvent(evt);
  }

  /**
   * Gets all series elements for a given category index.
   */
  public getCategoryElements(categoryIndex: number): CategoryElements | undefined {
    const category = this.api?.data?.labels?.[categoryIndex] as string;
    if (this.api?.data.datasets) {
      const points: SeriesElement[] = this.api?.data.datasets.map((dataset, index) => ({
        label: dataset.label as string,
        color: dataset.borderColor as string,
        value: dataset.data[categoryIndex] as number,
        datasetIndex: index,
        dataIndex: categoryIndex,
      }));

      return { category: category, elements: points };
    }
  }

  /**
   * Returns the chart options for rendering.
   */
  private getChartOptions(): CJOptions {
    this.options.legend = this.options.legend || {};
    if (this.options.legend.display === undefined || this.options.legend.display) {
      this.options.legend.display = !(this.options.categoryAxis?.enableColor && this.chartData?.datasets.length <= 1);
    }
    this.options.legend.states = {
      setItemInactiveStyle: (legendItem): void => {
        return this.setItemInactiveStyle(legendItem);
      },
      setItemActiveStyle: (legendItem): void => {
        return this.setItemActiveStyle(legendItem);
      },
    };
    this.enableLegend();
    const options: CJOptions = {
      maintainAspectRatio: false,
      responsive: true,
      indexAxis: this.getIndexAxis(),
      interaction: {
        intersect: isBarChart(this.getType()) ? true : false,
        mode: 'nearest',
      },
      onHover: (event, elements) => {
        this.isKeyboardActive = false;
        this.onItemHover(elements);
      },
      plugins: {
        title: {
          display: !!this.options.title,
          text: this.options.title,
          color: this.getCurrentTheme()?.textColorPrimary,
        },
        legend: this.legend?.getChartJSConfiguration({
          // When the legend is not selectable but either label or segment selection is enabled, make legend items non-togglable.
          togglable: !(this.isLabelSelectable() || this.isSegmentSelectable()),
          overwriteLabels: (labels: CJLegendItem[], chart: CJ<CJType>) => this.overwriteLabels(labels, chart),
          onItemClick: (chart: Chart<XYData, XYChartOptions>, legendItem: CJLegendItem) =>
            this.onItemClick(chart, legendItem),
        }),
      },
      scales: {
        categoryAxis: XYChart.defaultScaleOptions,
        valueAxis: XYChart.defaultScaleOptions,
      },
    };
    if (options.plugins) {
      if (!this.options.tooltip?.disabled) {
        this.tooltip = this.createTooltip();
        options.interaction = options.interaction || {};
        if (this.options.tooltip?.combineItems || this.options.tooltip?.trigger === 'axis') {
          options.interaction.axis = this.isHorizontalMode() ? 'y' : 'x';
        }
        if (this.options.tooltip?.trigger === 'axis') {
          options.interaction.intersect = false;
        }
        options.plugins.tooltip = this.tooltip.toCJPlugin();
      } else {
        options.plugins.tooltip = {
          enabled: false,
        };
      }
    }
    this.assembleOptions(options);
    this.afterOptionsCreated(options);
    return options;
  }

  /**
   * Overwrites the labels for the legend items.
   * @param labels The legend labels to overwrite.
   * @param chart The chart instance.
   * @returns The updated legend labels.
   */
  private overwriteLabels(labels: CJLegendItem[], chart: CJ<CJType>): CJLegendItem[] {
    return labels.map((label) => {
      const markerStyle = this.options.legend?.markerStyle;
      if (markerStyle) {
        applyLegendMarkerStyle(label, markerStyle);
        return label;
      }
      const foundDataset = chart.data.datasets.find((d) => d.label === label.text);
      if (!foundDataset) {
        return label;
      }
      const dataset = foundDataset as CJDataset<CJChartType.Line | CJChartType.Bar, number[]>;
      if (dataset.pointStyle) {
        applyLegendMarkerStyle(label, dataset.pointStyle as MarkerStyle);
      } else if (dataset?.type === CJChartType.Line) {
        applyLegendMarkerStyle(label, 'line');
        if ((dataset as CJDataset<CJChartType.Line, number[]>).borderDash) {
          label.lineDash = [2, 2];
        }
      } else {
        applyLegendMarkerStyle(label, 'rectRounded');
      }
      return label;
    });
  }

  /**
   *
   * @param _elements
   */
  protected onItemHover(_elements: CJActiveElement[]): void {}

  private onItemClick(chart: Chart<XYData, XYChartOptions>, legendItem: CJLegendItem): void {
    if (this.options.legend?.selectable) {
      chart.api?.update();
    } else {
      if (typeof legendItem.datasetIndex !== 'undefined') {
        chart.api?.setDatasetVisibility(legendItem.datasetIndex, !chart.api.isDatasetVisible(legendItem.datasetIndex));
        chart.api?.update();
      }
    }
  }

  private assembleOptions(options: CJOptions): void {
    if (options?.plugins?.legend?.labels) {
      options.plugins.legend.labels.padding = 16;
    }
    this.assembleCategoryAxis(options);
    this.assembleValueAxes(options);
    this.assembleAnimations(options);
    this.assembleScrollbar(options);
    // Assemble plugin options for the value axis
    this.assemblePluginOptions(options);
  }

  private assembleScrollbar(options: CJOptions): void {
    this.scrollbarConfig = this.scrollbarPlugin?.config as ScrollbarConfig;
    options.layout = options.layout || {};
    if (this.isScrollable && this.scrollbarConfig) {
      options.layout = mergeObjects(options.layout, {
        padding: {
          ...fillPadding(options.layout.padding as Padding),
          right: this.scrollbarConfig.margin * 2 + this.scrollbarConfig.width,
        },
      });
    }
  }

  private assembleAnimations(options: CJOptions): void {
    if (!this.options.animation) {
      return;
    }
    let xDuration,
      yDuration = 500;
    if (this.options.animation === AnimationType.Category) {
      if (this.getType() === ChartType.Bar) {
        xDuration = 0;
      } else {
        yDuration = 0;
      }
    } else if (this.options.animation === AnimationType.Value) {
      if (this.getType() === ChartType.Bar) {
        yDuration = 0;
      } else {
        xDuration = 0;
      }
    }

    options.animations = {
      x: {
        duration: xDuration,
      },
      y: {
        duration: yDuration,
      },
    };
  }

  private assembleCategoryAxis(options: CJOptions): void {
    const maxLabels = this.getMaxLabels();
    if (this.options.categoryAxis) {
      if (options.scales?.categoryAxis) {
        options.scales.categoryAxis = {
          border: {
            color: this.options.categoryAxis.line?.color || this.getCurrentTheme()?.gridColor,
            width: this.options.categoryAxis.line?.width ?? 1,
          },
          stacked: this.options.categoryAxis.stacked,
          title: {
            display: !!this.options.categoryAxis.title,
            text: this.options.categoryAxis.title,
          },
          grid: {
            display: this.options.categoryAxis.gridDisplay,
            color: this.getCurrentTheme()?.gridColor,
          },
          max: maxLabels ? maxLabels - 1 : undefined,
          ticks: {
            autoSkip: this.options.categoryAxis.autoSkip,
            maxTicksLimit: this.options.categoryAxis.maxTicksLimit,
            maxRotation: this.options.categoryAxis.rotation === false ? 0 : undefined,
            color: this.getColorFromFont(this.options.categoryAxis.labelFont) as CJColor,
            font: this.getCJFont(this.options.categoryAxis.labelFont || {}) as CJFontSpec,
          },
          display: this.options.categoryAxis.display,
        };
        options.scales.categoryAxis = mergeObjects(XYChart.defaultScaleOptions, options.scales.categoryAxis);
        if (this.options.categoryAxis.position) {
          options.scales.categoryAxis.position = this.options.categoryAxis.position as
            | 'left'
            | 'top'
            | 'right'
            | 'bottom'
            | 'center';
        } else {
          options.scales.categoryAxis.position = this.isHorizontalMode() ? Position.Left : Position.Bottom;
        }
        if (this.options.categoryAxis.offset && options.scales?.categoryAxis) {
          options.scales.categoryAxis.offset = true;
        }

        options.scales.categoryAxis.type = this.options.categoryAxis.type ?? ScaleAxisType.Category;
        this.assembleCategoryAxisTicks(options);
      }
    }
  }

  private assembleCategoryAxisTicks(options: CJOptions): void {
    if (!options?.scales?.categoryAxis || !this.options.categoryAxis) {
      return;
    }
    const scaleAxisType = this.options.categoryAxis.type ?? ScaleAxisType.Category;
    if (options.scales.categoryAxis?.type === 'category' || options.scales.categoryAxis?.type === 'time') {
      options.scales.categoryAxis.ticks = {
        ...options.scales.categoryAxis.ticks,
        stepSize: this.options.categoryAxis.ticksStepSize,
      };

      const maxWidth = this.options.categoryAxis.labelWidth;
      if (maxWidth) {
        const getTruncatedLabelFunction = this.getTruncatedLabel;
        options.scales.categoryAxis.ticks = {
          ...options.scales.categoryAxis.ticks,
          callback: function (val: number | string) {
            return getTruncatedLabelFunction(this.chart, this.getLabelForValue(val as number), maxWidth);
          },
        };
      }
    }

    if (scaleAxisType === ScaleAxisType.Time) {
      options.scales.categoryAxis = options.scales.categoryAxis as CJScaleOptionsByType<ScaleAxisType.Time>;
      options.scales.categoryAxis.time = { unit: this.options.categoryAxis.timeUnit };

      if (this.options.categoryAxis.timezone) {
        options.scales.categoryAxis.adapters = {
          date: {
            zone: this.options.categoryAxis.timezone,
          },
        };
      }

      if (this.options.categoryAxis.labelFormat) {
        options.scales.categoryAxis.time.displayFormats = {
          [this.options.categoryAxis.timeUnit as string]: this.options.categoryAxis.labelFormat,
        };
        options.scales.categoryAxis.time.tooltipFormat = this.options.categoryAxis.labelFormat;
      }
    } else if (scaleAxisType === ScaleAxisType.Category) {
      options.scales.categoryAxis = options.scales.categoryAxis as CJScaleOptionsByType<ScaleAxisType.Category>;
      this.assembleCategoryAxisLabelSelectable(options);
      if (this.chartData.category.labels?.length === 1) {
        options.scales.categoryAxis.offset = true;
      }
    }

    if (this.options.categoryAxis.callback) {
      const categoryCallback = this.options.categoryAxis.callback;
      const getTruncatedLabelFunction = this.getTruncatedLabel;
      const maxWidth = this.options.categoryAxis.labelWidth;
      if (options.scales.categoryAxis?.type === 'category' || options.scales.categoryAxis?.type === 'time') {
        options.scales.categoryAxis.ticks = {
          ...options.scales.categoryAxis.ticks,
          major: { enabled: true },
          callback: function (val: number | string, index: number, ticks: CJTick[]) {
            ticks[index].label = this.getLabelForValue(val as number);
            if (typeof categoryCallback === 'function') {
              const result = categoryCallback(this.getLabelForValue(val as number), index, ticks);
              if (maxWidth) {
                if (typeof result === 'string') {
                  return getTruncatedLabelFunction(this.chart, result, maxWidth);
                }
                if (Array.isArray(result)) {
                  result.map((value) => {
                    if (typeof value === 'string') {
                      return getTruncatedLabelFunction(this.chart, value, maxWidth);
                    }
                    return value;
                  });
                  return result;
                }
              }
              return result;
            } else {
              return this.getLabelForValue(val as number);
            }
          },
        };
      }
    }
  }

  private assembleCategoryAxisLabelSelectable(options: CJOptions): void {
    if (!options?.scales?.categoryAxis || !this.options.categoryAxis) {
      return;
    }

    if (this.options.categoryAxis?.labelSelectable) {
      if (options.scales.categoryAxis?.type === 'category' || options.scales.categoryAxis?.type === 'time') {
        options.scales.categoryAxis.ticks = {
          ...options.scales.categoryAxis.ticks,
          color: (ctx) => {
            const textColor = this.getColorFromFont(this.options.categoryAxis?.labelFont);
            let textColors: string[];
            if (textColor && ctx.chart.data.labels) {
              textColors = padToArray(
                typeof textColor === 'string' ? (textColor as string) : (textColor as string[]),
                ctx.chart.data.labels.length,
              );
            }
            const selectedLabels = this.segmentSelectablePlugin?.selectedCategories ?? [];

            let firstTickIndex = 0;
            let lastTickIndex = 0;
            ctx.chart.scales.categoryAxis.ticks?.map((tick: { value: number }, index: number) => {
              if (index === 0) {
                firstTickIndex = tick.value;
              } else {
                lastTickIndex = tick.value;
              }
            });
            if (selectedLabels.length > 0) {
              const allColors = ctx.chart.data.labels?.map((label, index: number) => {
                return selectedLabels.indexOf(label as string) >= 0
                  ? textColor
                    ? textColors[index]
                    : this.getCurrentTheme()?.activeTextColor
                  : textColor
                    ? fadeColor(textColors[index])
                    : this.getCurrentTheme()?.inactiveTextColor;
              });
              return (allColors?.slice(firstTickIndex, lastTickIndex + 1) ?? []) as unknown as CJColor;
            } else {
              return textColor ? (textColor as CJColor) : this.getCurrentTheme()?.textColorPrimary;
            }
          },
        };
      }
    }
  }

  private assembleValueAxes(options: CJOptions): void {
    if (!this.options.valueAxes) {
      this.options.valueAxes = [{}];
    }
    this.options.valueAxes?.forEach((valueAxis, index) => {
      valueAxis = mergeObjects(XYChart.defaultValueAxisOptions, valueAxis);
      if (!valueAxis.position) {
        valueAxis.position = this.isHorizontalMode() ? Position.Bottom : Position.Left;
      }
      const valueAxisKey = getValueAxisAlias(index);
      options.scales = options.scales || {};
      options.scales[valueAxisKey] = mergeObjects(
        XYChart.defaultScaleOptions,
        {
          border: {
            color: valueAxis.line?.color || this.getCurrentTheme()?.gridColor,
            width: valueAxis.line?.width ?? 1,
          },
          stacked: valueAxis.stacked,
          title: {
            display: !!valueAxis.title,
            text: valueAxis.title,
          },
          grid: {
            display: valueAxis.gridDisplay,
            color: this.getCurrentTheme()?.gridColor,
          },
          display: valueAxis.display,
        },
        {
          max: valueAxis.max,
          min: valueAxis.min,
          suggestedMax: valueAxis.suggestedMax,
          suggestedMin: valueAxis.suggestedMin,
          beginAtZero: valueAxis.beginAtZero,
          ticks: {
            autoSkip: valueAxis.autoSkip,
            maxTicksLimit: valueAxis.maxTicksLimit,
            maxRotation: valueAxis.rotation === false ? 0 : undefined,
            color: this.getColorFromFont(valueAxis.labelFont),
            font: this.getCJFont(valueAxis.labelFont || {}) as CJFontSpec,
            callback: (tickValue: number | string, index: number) => {
              return typeof valueAxis.callback === 'function'
                ? valueAxis.callback(tickValue, index)
                : typeof tickValue === 'number'
                  ? this.formatBigNumber(tickValue)
                  : tickValue;
            },
            stepSize: valueAxis.ticksStepSize,
            precision: this.options.valuePrecision,
          },
        },
        { position: valueAxis.position },
      );
    });
  }

  private assemblePluginOptions(options: CJOptions): void {
    options.plugins = options.plugins || {};
    // Annotation plugin options
    if (this.hasThreshold) {
      let annotations: Record<string, AnnotationOptions> = {};
      const isVerticalThreshold = this.isHorizontalMode();
      this.options.valueAxes?.forEach((valueAxis, index) => {
        const valueAxisKey = getValueAxisAlias(index);
        valueAxis.thresholds?.forEach((threshold, thresholdIndex) => {
          if (threshold.value !== undefined) {
            const annotation: AnnotationOptions = {
              type: AnnotationType.Line,
              value: threshold.value,
              borderColor: threshold.color ?? this.getCurrentTheme()?.textColorPrimary,
              borderWidth: threshold.thickness || 1,
              scaleID: valueAxisKey,
            };

            if (threshold.label) {
              annotation.label = {
                drawTime: 'afterDatasetsDraw',
                display: threshold.label?.display === 'always',
                backgroundColor: threshold.label?.backgroundColor,
                position: threshold.label?.position || 'center',
                content: threshold.label?.content || '',
                color: threshold.label?.font?.color ?? this.getCurrentTheme()?.textColorPrimary,
                font: {
                  size: threshold.label?.font?.size,
                  family: threshold.label?.font?.family,
                  style: threshold.label?.font?.style,
                  weight: threshold.label?.font?.weight,
                },
              };
              if (isVerticalThreshold) {
                annotation.label.rotation = 90;
              }
              if (threshold.label?.align) {
                if (isVerticalThreshold) {
                  annotation.label.xAdjust = this.labelAdjustCallback(
                    isVerticalThreshold,
                    threshold.label.align,
                    threshold.label.content,
                  );
                } else {
                  annotation.label.yAdjust = this.labelAdjustCallback(
                    isVerticalThreshold,
                    threshold.label.align,
                    threshold.label.content,
                  );
                }
              }
            }

            if (threshold.label?.display === 'hover') {
              annotation.enter = ({ element }) => {
                if (element.label) {
                  element.label.options.display = true;
                }
              };
              annotation.leave = ({ element }) => {
                if (element.label) {
                  element.label.options.display = false;
                }
              };
            }

            annotations = {
              ...annotations,
              [`threshold_${valueAxisKey}_${thresholdIndex}`]: annotation,
            };
          }
        });
      });

      options.plugins['annotation'] = {
        annotations: annotations,
      };
    }
  }

  private getDatasets(): CJDataset<CJType, number[]>[] {
    const chartDataset: CJDataset<CJType, number[]>[] = [];
    if (!this.chartData.category.labels) {
      throw new Error('Categories cannot be undefined.');
    }
    if (Array.isArray(this.chartData?.datasets)) {
      if (this.chartData?.datasets && this.options.seriesOptions?.styleMapping) {
        this.chartData.datasets = this.sortDatasetsByOrder(
          this.chartData?.datasets,
          this.options.seriesOptions?.styleMapping,
        );
      }

      if (this.options.legend?.reverse) {
        this.chartData?.datasets?.reverse();
      }

      if (this.options.categoryAxis?.enableColor) {
        this.colorList = this.getColorsForKeys(this.chartData.category.labels);
      } else {
        this.colorList = this.getColorsForKeys(this.chartData?.datasets.map((series) => series.label));
      }

      this.chartData?.datasets?.forEach((series, index) => {
        let dataset: CJDataset<CJType, number[]> = { data: [] };
        dataset = this.createChartDataset(series, this.colorList, index);
        if (dataset) {
          chartDataset.push(dataset);
        }
      });
    }
    return chartDataset;
  }

  protected createChartDataset(
    datasets: {
      label: string;
      data?: (number | null)[];
    },
    colors: string[],
    index: number,
  ): CJDataset<CJType, number[]> {
    // Create a new dataset
    let dataset: CJDataset<CJType, number[]> = { data: [] };
    const styleOptions = this.options.seriesOptions?.styleMapping?.[datasets.label] ?? {};
    dataset.data = Object.values(datasets.data ?? []) as number[];
    dataset.label = datasets.label;
    dataset.borderColor = this.options.categoryAxis?.enableColor ? colors : colors[index];
    dataset.backgroundColor = this.options.categoryAxis?.enableColor ? colors : colors[index];
    dataset.type = convertToCJType(styleOptions?.type ?? this.options.seriesOptions?.type ?? this.getType());
    dataset = this.setAxisIDs(dataset, styleOptions.valueAxisIndex);

    // Add the corresponding dataset configuration based on the custom-configured options.
    dataset = handleDataset(dataset, {
      styleOptions: styleOptions,
      chartOptions: this.options,
      color: colors[index],
      index,
      chartType: this.getType(),
    });

    // After dataset creation, apply additional configurations.
    return this.afterDatasetCreated(dataset, {
      styleOptions: styleOptions,
      seriesOptions: this.options.seriesOptions,
      color: colors[index],
      index,
    });
  }

  private setAxisIDs(dataset: CJDataset<CJType, number[]>, valueAxisIndex?: number): CJDataset<CJType, number[]> {
    const xyDataset = dataset as CJDataset<CJChartType.Bar, number[]> | CJDataset<CJChartType.Line, number[]>;
    const valueAxisKey = ScaleKeys.ValueAxis + (valueAxisIndex && valueAxisIndex > 0 ? '_' + valueAxisIndex : '');
    if (this.isHorizontalMode()) {
      xyDataset.yAxisID = ScaleKeys.CategoryAxis;
      xyDataset.xAxisID = valueAxisKey;
    } else {
      xyDataset.yAxisID = valueAxisKey;
      xyDataset.xAxisID = ScaleKeys.CategoryAxis;
    }
    return dataset;
  }

  protected transformGenericData(sourceData: XYData): GenericDataModel {
    const result: GenericDataModel = {
      dataKey: this.options.categoryAxis?.dataKey,
      data: [],
    };
    if (typeof sourceData[0] === 'object' && !Array.isArray(sourceData[0])) {
      const data = sourceData as Record<string, string | number | null>[];
      result.dataKey = result.dataKey ?? Object.keys(data[0])[0];
      result.data = data;
    } else if (Array.isArray(sourceData[0])) {
      const data = sourceData as unknown[][];
      result.dataKey = result.dataKey ?? (data[0][0] as string);
      result.data = tableDataToJSON(data);
    }
    return result;
  }

  private genericToDataView(data: GenericDataModel): ChartDataView {
    const result: ChartDataView = {
      category: {
        name: data.dataKey ?? '',
        labels: [],
      },
      datasets: [],
    };
    if (!data?.dataKey) {
      return result;
    }
    result.category.labels = data.data.map((item) => item[data.dataKey as string] as string);
    const seriesNames = this.getCombinedKeys(data.data).filter((key) => key !== data.dataKey);
    const seriesData = seriesNames.map((name) => {
      return {
        label: name,
        data: data.data.map((item) => (item[name] as number) ?? null),
      };
    });

    result.datasets = seriesData;
    return result;
  }

  private getIndexAxis(): 'x' | 'y' {
    return this.isHorizontalMode() ? 'y' : 'x';
  }

  private isHorizontalMode(): boolean {
    return isHorizontal(this.getType(), this.options);
  }

  abstract getType(): ChartType;

  protected afterDatasetCreated(
    dataset: CJDataset<CJType, number[]>,
    _options?: {
      styleOptions?: SeriesStyleOptions;
      seriesOptions?: SeriesOptions;
      color?: string;
      index?: number;
    },
  ): CJDataset<CJType, number[]> {
    return dataset;
  }

  protected afterOptionsCreated(options: CJOptions): CJOptions {
    return options;
  }

  private setItemInactiveStyle(legend: LegendItem): void {
    if (!this.api?.data?.datasets) {
      return;
    }
    let dataset = this.api?.data.datasets.find((dataset) => dataset.label === legend.text);
    if (
      !dataset ||
      this.hiddenDatasets.some((hiddenDataset: { label?: string }) => hiddenDataset.label === legend.text)
    ) {
      return;
    }
    dataset = dataset as CJDataset<CJType, number[]>;
    this.hiddenDatasets.push({
      label: dataset.label,
      borderColor: dataset.borderColor as CJColor,
      backgroundColor: dataset.backgroundColor as CJColor,
    });
    dataset.borderColor = this.getCurrentTheme().inactiveTextColor;
    dataset.backgroundColor = this.getCurrentTheme().inactiveTextColor;
  }

  private setItemActiveStyle(legend: LegendItem): void {
    let dataset = this.api?.data.datasets.find((dataset) => dataset.label === legend.text);
    if (!dataset) {
      return;
    }
    dataset = dataset as CJDataset<CJType, number[]>;
    const hiddenDataset = this.hiddenDatasets.find((dataset) => dataset.label === legend.text);
    if (hiddenDataset) {
      dataset.borderColor = hiddenDataset?.borderColor;
      dataset.backgroundColor = hiddenDataset?.backgroundColor;
      this.hiddenDatasets = this.hiddenDatasets.filter((dataset) => dataset.label !== legend.text);
    }
  }

  private getCombinedKeys(data: Record<string, string | number | null>[]): string[] {
    const mergedKeys = new Set<string>();
    data.forEach((item) => {
      Object.keys(item).forEach((key) => {
        mergedKeys.add(key);
      });
    });
    return Array.from(mergedKeys);
  }

  public isLabelSelectable(): boolean {
    return (
      (typeof this.options.categoryAxis?.onLabelClick === 'function' || this.options.categoryAxis?.labelSelectable) ??
      false
    );
  }

  public isSegmentSelectable(): boolean {
    return !!this.options.onSegmentClick && this.getType() === ChartType.Bar;
  }

  public hasScrollable(): boolean {
    return this.isScrollable;
  }

  addCustomEventListeners(): void {
    if (isLineChart(convertToCJType(this.getType()))) {
      this.api?.canvas?.addEventListener(ChartEventType.MouseLeave, this.resetMouseHoverState);
    }

    if (!this.isScrollable || !this.api?.canvas || !this.api?.data?.labels) {
      return;
    }
    this.labelsCount = this.api.data.labels.length;
    this.labelSizePerPage = Math.min(
      this.labelsCount,
      this.options.categoryAxis?.maxLabels ?? this.api.scales.categoryAxis.max - this.api.scales.categoryAxis.min,
    );
    if (this.labelSizePerPage < this.labelsCount) {
      const canvas = this.api.canvas;
      canvas.addEventListener(ChartEventType.MouseDown, this.startMouseDrag);
      canvas.addEventListener(ChartEventType.MouseMove, this.mouseDrag);
      canvas.addEventListener(ChartEventType.MouseUp, this.endMouseDrag);
      canvas.addEventListener(ChartEventType.MouseLeave, this.endMouseDrag);
      canvas.addEventListener(ChartEventType.Wheel, this.onMouseWheel);
    }
  }

  removeCustomEventListeners(): void {
    if (isLineChart(convertToCJType(this.getType()))) {
      this.api?.canvas?.removeEventListener(ChartEventType.MouseLeave, this.resetMouseHoverState);
    }

    if (!this.isScrollable || !this.api?.canvas) {
      return;
    }
    const canvas = this.api.canvas;
    canvas.removeEventListener(ChartEventType.MouseDown, this.startMouseDrag);
    canvas.removeEventListener(ChartEventType.MouseMove, this.mouseDrag);
    canvas.removeEventListener(ChartEventType.MouseUp, this.endMouseDrag);
    canvas.removeEventListener(ChartEventType.MouseLeave, this.endMouseDrag);
    canvas.removeEventListener(ChartEventType.Wheel, this.onMouseWheel);
  }

  protected getTooltipItems(tooltip: CJTooltipModel<CJUnknownChartType>): TooltipItem[] {
    let unitObj: { [key: string]: string } = {};
    this.options.valueAxes?.forEach((value, index) => {
      if (value.unit && value.unit?.length > 0) {
        unitObj = Object.assign({}, unitObj, { [getValueAxisAlias(index)]: value.unit });
      }
    });
    let sum = 0;
    // all tooltip items
    const tooltipItems: TooltipItem[] = [];
    // data index
    const dataIndex = tooltip.dataPoints[0].dataIndex;
    const datasets = tooltip.chart.config.data.datasets ?? [];
    const categories = tooltip.chart.config.data.labels ?? [];
    const indexAxisKey = this.api?.config.options?.indexAxis === 'x' ? 'yAxisID' : 'xAxisID';

    datasets.forEach((dataset, i) => {
      let color = this.colorList[i];
      if (this.options.categoryAxis?.enableColor) {
        color = this.colorList[dataIndex];
      }

      const result: TooltipItem = {
        datasetIndex: i,
        dataIndex: dataIndex,
        backgroundColor: color,
        borderColor: color,
        label: dataset.label ?? '',
        value: dataset.data[dataIndex] as number,
        raw: dataset.data[dataIndex] as number,
        category: categories[dataIndex] as string,
        hidden: this.hiddenDatasets.some((hiddenDataset) => hiddenDataset.label === dataset.label),
        active: tooltip.dataPoints.some(
          (dataPoint) => dataPoint.datasetIndex === i && dataPoint.dataIndex === dataIndex,
        ),
        unit:
          unitObj[
            (this.api?.data.datasets[i] as CJDataset<CJChartType.Line | CJChartType.Bar, number[]>)?.[indexAxisKey] ||
              ''
          ] || '',
      };
      tooltipItems.push(result);
      sum += result.value || 0;
    });

    if (sum !== 0) {
      tooltipItems.forEach((tooltipItem) => {
        if (!isNullOrUndefined(tooltipItem.value)) {
          tooltipItem.percent = (tooltipItem.value! * 100) / sum;
        }
      });
    }

    return tooltipItems;
  }

  private startMouseDrag = (event: MouseEvent): void => {
    if (this.isScrollbarArea(event)) {
      this.isScrollbarDragging = true;
      this.startPointClientY = event.clientY;
    }
    this.setCursorStyle(event);
  };

  private mouseDrag = (event: MouseEvent): void => {
    const currentClientY = event.clientY;
    if (this.isScrollbarDragging) {
      const panY = currentClientY - this.startPointClientY;
      const scale = this.api?.scales.categoryAxis;
      if (!scale || !this.api?.data.labels) {
        return;
      }
      this.api.pan({
        y: -panY * (this.labelsCount / this.labelSizePerPage),
      });
      this.startPointClientY = currentClientY;
    }
    this.setCursorStyle(event);
  };

  private endMouseDrag = (event: MouseEvent): void => {
    this.isScrollbarDragging = false;
    this.setCursorStyle(event);
  };

  private onMouseWheel = (event: WheelEvent): void => {
    if (event && event.deltaY !== 0 && this.isScrollbarArea(event)) {
      this.tooltip?.destroy();
      this.api?.pan({
        y: -event.deltaY,
      });
      event.preventDefault();
    }
  };

  private setCursorStyle(event: MouseEvent): void {
    const canvas = this.api?.canvas;
    if (!canvas || !this.scrollbarPlugin) {
      return;
    }
    if (this.isScrollbarDragging) {
      canvas.style.cursor = 'grabbing';
    } else if (this.isScrollbarArea(event)) {
      canvas.style.cursor = 'grab';
    } else {
      canvas.style.cursor = 'default';
    }
  }

  private isScrollbarArea(event: MouseEvent): boolean {
    if (!this.scrollbarConfig) {
      return false;
    }
    const mouseX = (this.api?.canvas.getBoundingClientRect().right ?? 0) - event.clientX;
    return this.scrollbarConfig.margin <= mouseX && mouseX <= this.scrollbarConfig.width + this.scrollbarConfig.margin;
  }

  private resetMouseHoverState = (): void => {
    setTimeout(() => {
      this.lastHoveredCategory = '';
      this.isMouseleave = true;
      this.api?.update();
    }, 100);
  };

  private createTooltip(): Tooltip<typeof this> {
    return new Tooltip(
      this,
      mergeObjects(
        {
          useNative: false,
          showPercentage: false,
          combineItems: false,
        },
        this.options.tooltip || {},
        {
          _excludedKeys: this.getDisabledTooltipLabels(),
        },
      ),
    );
  }

  private getDisabledTooltipLabels(): string[] {
    const styleMapping = this.options.seriesOptions?.styleMapping as StyleMapping | undefined;
    if (!styleMapping) {
      return [];
    }

    return Object.keys(styleMapping).filter((label) => {
      const style = styleMapping[label];
      return !!style?.tooltipDisabled;
    });
  }

  private getColorFromFont(font?: Font): FontValueTypes | FontValueTypes[] | string {
    if (this.currentTheme === ThemeName.WindowsHighContrast) {
      return this.getCanvasTextColorValue();
    }
    // Fall back to the current theme's primary text color so axis ticks render
    // correctly without depending on the (now per-instance) Chart.js global defaults.
    return (
      (font ? (font[FontKeys.Color] as FontValueTypes | FontValueTypes[]) : undefined) ??
      this.options.font?.color ??
      (this.getCurrentTheme()?.textColorPrimary as string)
    );
  }

  private getTruncatedLabel(chart: CJScale['chart'], labelText: string, maxWidth: number): string {
    const canvasContext = chart.canvas.getContext('2d');
    if (canvasContext && labelText) {
      const actualLabelWidth = canvasContext.measureText(labelText).width;
      const visibleLabelLength = Math.floor((maxWidth / actualLabelWidth) * labelText.length);

      return labelText.length > visibleLabelLength ? `${labelText.substring(0, visibleLabelLength)}...` : labelText;
    }
    return labelText || '';
  }

  public getMaxLabels(): number | undefined {
    const maxLabels =
      typeof this.options.categoryAxis?.maxLabels === 'number' && this.options.categoryAxis?.type !== 'time'
        ? this.options.categoryAxis.maxLabels
        : undefined;
    return maxLabels;
  }

  private sortDatasetsByOrder(datasets: Dataset[], styleMapping: StyleMapping) {
    return datasets.sort((datasetA, datasetB) => {
      const orderA = styleMapping[datasetA.label]?.order || 0;
      const orderB = styleMapping[datasetB.label]?.order || 0;
      return orderA - orderB;
    });
  }

  private getCanvasTextColorValue(): string {
    if (this.canvasTextColorValue === '') {
      const chartCtx = this.api?.canvas.getContext('2d');
      if (chartCtx) {
        chartCtx.fillStyle = HighContrastColor.CanvasText;
        this.canvasTextColorValue = chartCtx.fillStyle;
      }
    }
    return this.canvasTextColorValue;
  }

  private labelAdjustCallback(
    isVertical: boolean,
    align: string,
    content?: string,
  ): (ctx: PartialEventContext) => number {
    return (ctx: PartialEventContext) => {
      const metrics = ctx.chart.ctx.measureText(content || '');
      const textHeight = metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent;
      switch (align) {
        case 'start':
          return isVertical ? textHeight + 5 : -textHeight - 5;
        case 'end':
          return isVertical ? -textHeight - 5 : textHeight + 5;
        default:
          return 0;
      }
    };
  }
}

import { Tick, TimeUnit } from 'chart.js';
import { Position, SeriesType } from '~enums';
import { ChartOptions, Font, JsonData, SegmentClickEvent, TableData } from '~types';
import { TooltipBaseOptions } from '../tooltip';

/**
 * Shared axis configuration for category and value axes in XY charts.
 *
 * XY-based charts include bar, column, line, area, range, streaming, and
 * sparkline variants. Chart-specific options extend or omit parts of this
 * shared axis model.
 */
export interface AxisOptions {
  /**
   * Title of the axis.
   */
  title?: string;
  /**
   * Scale type used by the axis. `category` is the default for labels; `time`
   * enables time parsing and formatting when the chart registers time support.
   */
  type?: 'category' | 'time';
  /**
   * The location of the axis on the chart.
   */
  position?: Position;
  /**
   * Whether datasets on this axis should be stacked.
   */
  stacked?: boolean;
  /**
   * Controls the axis global visibility (visible when true, hidden when false)
   */
  display?: boolean;
  /**
   * Configuration options for rendering line of axis.
   */
  line?: LineOptions;
  /**
   * Controls the grid of axis global visibility (visible when true, hidden when false)
   */
  gridDisplay?: boolean;
  /**
   * Maximum number of ticks and gridlines to show.
   */
  maxTicksLimit?: number;
  /**
   * Rotation for tick labels when rotating to condense labels.
   * @default true
   */
  rotation?: boolean;
  /**
   * If true, automatically calculates how many labels can be shown and hides labels accordingly.
   * @default true
   */
  autoSkip?: boolean;
  /**
   * Width in pixels reserved for each tick label on the horizontal or vertical axis.
   */
  tickWidth?: number;
  /**
   * User defined fixed step size for the axis.
   */
  ticksStepSize?: number;
  /**
   * Font settings for axis tick labels.
   */
  labelFont?: Font;
  /**
   * Returns the string representation of the tick values that should be displayed on the chart.
   */
  callback?: (
    tickValue: number | string,
    index?: number,
    ticks?: Tick[],
  ) => string | string[] | number | number[] | null | undefined;
}

/**
 * Provides options for configuring the line style of axis.
 */
export interface LineOptions {
  /**
   * The color of the axis line.
   */
  color?: string;
  /**
   * The width of the axis line in pixels.
   */
  width?: number;
}

/**
 * Category axis options for labels, time formatting, label selection, and label tooltips.
 */
export interface CategoryAxisOptions extends AxisOptions {
  /**
   * Whether each category in a series receives its own color.
   *
   * When false, each series uses a single color across all categories.
   */
  enableColor?: boolean;
  /**
   * Field name used as the category label when data is provided as `JsonData`.
   */
  dataKey?: string;
  /**
   * Specifies the time unit on the category axis.
   */
  timeUnit?: TimeUnit;

  /**
   * Specifies the timezone on the category axis.
   */
  timezone?: string;
  /**
   * Specifies the date format of labels on the category axis.
   */
  labelFormat?: string;
  /**
   * Specifies the format of the tooltip displayed for data points on the category axis.
   */
  tooltipFormat?: string;
  /**
   * The maximum number of ticks displayed.
   */
  maxLabels?: number;
  /**
   * Enables category label selection. Time axes are not supported for selectable labels.
   */
  labelSelectable?: boolean;
  /**
   * Tooltip of labels on the category axis.
   */
  labelTooltip?: TooltipBaseOptions;
  /**
   * The label width (in pixels).
   */
  labelWidth?: number;
  /**
   * Adds category-axis offset so bars or points are centered between grid lines.
   */
  offset?: boolean;
  /**
   * Returns the currently selected label and all selected labels.
   * @param label The currently selected label
   * @param selectedLabels All selected labels
   */
  onLabelClick?(label: string | undefined, selectedLabels?: string[]): void;
}

/**
 * Value axis options for numeric range, units, stacking, and threshold lines.
 */
export interface ValueAxisOptions extends AxisOptions {
  /**
   * User defined minimum value for the scale, overrides minimum value from data.
   */
  min?: number;
  /**
   * User defined maximum value for the scale, overrides maximum value from data.
   */
  max?: number;
  /**
   * Suggested lower bound used by Chart.js when calculating the visible range.
   */
  suggestedMin?: number;
  /**
   * Suggested upper bound used by Chart.js when calculating the visible range.
   */
  suggestedMax?: number;
  /**
   * Unit label used by value axis formatting and related tooltip content.
   */
  unit?: string;
  /**
   * If true, the axis will start at zero.
   */
  beginAtZero?: boolean;
  /**
   * Options for configuring the threshold line.
   */
  thresholds?: ThresholdOptions[];
}

/**
 * Shared style options for each series in an XY chart.
 *
 * Apply these through `seriesOptions.styleMapping`, keyed by series name.
 */
export interface SeriesStyleOptions {
  /**
   * The chart type of the series, if not set, it will be the same as the global type.
   */
  type?: SeriesType | string;
  /**
   * The index of the value axis.
   */
  valueAxisIndex?: number;
  /**
   * The drawing order of dataset. Also affects order for stacking, tooltip and legend.
   */
  order?: number;
  /**
   * Whether line-like series span gaps caused by null or missing values.
   *
   * A numeric value limits the maximum gap length to span. The unit depends on
   * the active scale.
   */
  fillGaps?: boolean;
  /**
   * The maximum thickness of the bar (in pixels)
   */
  maxBarThickness?: number;
  /**
   * If true, the tooltip will not be displayed for this series.
   */
  tooltipDisabled?: boolean;
  /**
   * Compactness of bars inside the same group.
   * Range: 0.0 - 1.0
   * Smaller value → thinner bars with more spacing inside the group.
   * Larger value → thicker bars with less spacing.
   * Default: 0.9
   */
  barCompactness?: number;
  /**
   * Compactness of categories.
   * Range: 0.0 - 1.0
   * Smaller value → more space between categories.
   * Larger value → categories are more compact.
   * Default: 0.8
   */
  categoryCompactness?: number;
}

/**
 * Provides options for styling points in a chart series.
 */
export interface PointOptions {
  /**
   * The fill color for points.
   */
  pointBackgroundColor?: string | ((element: SeriesElement) => string);
  /**
   * The border color for points.
   */
  pointBorderColor?: string | ((element: SeriesElement) => string);
  /**
   * The width of the point border in pixels.
   */
  pointBorderWidth?: number | ((element: SeriesElement) => number);
  /**
   * The radius of the point shape. If set to 0, the point is not rendered.
   */
  pointRadius?: number | ((element: SeriesElement) => number);
  /**
   * The radius of the point when hovered.
   */
  pointHoverRadius?: number | ((element: SeriesElement) => number);
}

/**
 * Per-series configuration for XY charts.
 */
export interface SeriesOptions {
  /**
   * The chart type of the series, if not set, it will be the same as the global type
   */
  type?: SeriesType | string;
  /**
   * The style of the series.
   */
  styleMapping?: StyleMapping;
}

/**
 * Map of series names to per-series style overrides.
 */
export interface StyleMapping {
  [key: string]: SeriesStyleOptions;
}

/**
 * Shared options for XY-based chart types.
 *
 * Use this type for chart classes that render categories against numeric value
 * axes. Concrete chart option types, such as `BarChartOptions` and
 * `LineChartOptions`, narrow the available series options for their chart type.
 */
export interface XYChartOptions extends ChartOptions {
  /**
   * Series-level options, including type overrides and style mapping.
   */
  seriesOptions?: SeriesOptions;
  /**
   * Category axis configuration for labels, time units, selection, and tooltips.
   */
  categoryAxis?: CategoryAxisOptions;
  /**
   * One or more value axis configurations.
   */
  valueAxes?: ValueAxisOptions[];
  /**
   * Callback invoked when selectable XY segments change.
   *
   * @param event - Segment click event with selected labels, selected series, and current segment.
   */
  onSegmentClick?: (event: SegmentClickEvent) => void;
  /**
   * Callback invoked when hovering activates all series items in a category.
   *
   * Return `true` to let the default active handling continue after the callback.
   *
   * @param categoryPoints - Active category and the series elements under it.
   */
  onCategoryActive?: (categoryPoints: CategoryElements) => void | true;

  /**
   * The direction of the scroll, can be 'x', 'y', or 'xy'.
   */
  scrollDirection?: 'x' | 'y' | 'xy';
}

/**
 * Segment selection options shared by XY chart components and plugins.
 */
export interface SegmentSelectableOptions {
  /**
   * Enables selectable category labels. Time axes are not supported for this mode.
   */
  labelSelectable?: boolean;
  /**
   * Returns the currently selected label and all selected labels
   * @param label The currently selected label
   * @param selectedLabels All selected labels
   */
  onLabelClick?: (label: string | undefined, selectedLabels?: string[]) => void;
  /**
   * Callback invoked when the currently selected segment or selected groups change.
   * @param event - Segment click event with selected labels, selected series, and current segment.
   */
  onSegmentClick?: (event: SegmentClickEvent) => void;
}

/**
 * Data accepted by XY chart types.
 *
 * `TableData` is header-row based. `JsonData` is row-object based and usually
 * requires `categoryAxis.dataKey` when the category field is not the first key.
 */
export type XYData = TableData | JsonData;
/**
 * Incremental data shape accepted by streaming-style XY charts.
 */
export type PushData = TableData | JsonData;
/**
 * The default scaleId's for cartesian charts are 'categoryAxis' and 'valueAxis'
 */
export enum ScaleKeys {
  CategoryAxis = 'categoryAxis',
  ValueAxis = 'valueAxis',
}
/**
 * Type of scale being employed
 */
export enum ScaleAxisType {
  Category = 'category',
  Time = 'time',
}

/**
 * Normalized series element passed to scriptable point and hover callbacks.
 */
export interface SeriesElement {
  /** Index of the dataset */
  datasetIndex: number;
  /** Index of the data point */
  dataIndex: number;
  /** Label of the element */
  label?: string;
  /** Category of the element */
  category?: string;
  /** Color of the element */
  color?: string;
  /** Value of the element */
  value?: number;
}

/**
 * Selection state emitted when selectable XY segments change.
 */
export interface SegmentSelectionState {
  /** Currently selected categories */
  selectedCategories: string[];
  /** Currently selected series */
  selectedSeries: string[];
  /** Current segment */
  currentSegment: {
    /** Category name */
    category: string;
    /** Series name */
    series: string;
    /** Whether the segment is selected */
    selected: boolean;
  };
  /** Selected segment collection */
  selectedSegments?: SelectedSegmentOptions[];
}

/**
 * Controlled selection entry for one category and the series selected within it.
 */
export interface SelectedSegmentOptions {
  /** Category name */
  category: string;
  /** Array of selected series names */
  series: string[];
}

/**
 * Active elements grouped by category for hover callbacks.
 */
export interface CategoryElements {
  /** Category name */
  category: string | number;
  /** All elements under the category */
  elements: SeriesElement[];
}

/**
 * Label options for a value-axis threshold annotation.
 */
export interface ThresholdLabel {
  /**
   * Whether to display the threshold label
   */
  display?: 'always' | 'hover';
  /**
   * Text content of the threshold label
   */
  content?: string;
  /**
   * Position of the label relative to the threshold line
   */
  position?: 'start' | 'end' | 'center';
  /**
   * Alignment of the threshold label
   */
  align: 'start' | 'end' | 'center';
  /**
   * Background color of the threshold label
   */
  backgroundColor?: string;
  /**
   * Font configuration for the threshold label
   */
  font?: Font;
}

/**
 * Threshold line configuration for value axes.
 *
 * Thresholds can render reference lines and optionally recolor values above or
 * below the threshold depending on chart-specific support.
 */
export interface ThresholdOptions {
  /**
   * The value of the threshold
   */
  value: number;
  /**
   * Label configuration for the threshold
   */
  label?: ThresholdLabel;
  /**
   * Thickness of the threshold line in pixels
   */
  thickness?: number;
  /**
   * Color of the threshold line
   */
  color?: string;
  /**
   * Color below the threshold
   */
  belowColor?: string;
  /**
   * Color above the threshold
   */
  aboveColor?: string;
}

/**
 * Internal annotation types used when building threshold annotations.
 */
export enum AnnotationType {
  Line = 'line',
  Label = 'label',
}

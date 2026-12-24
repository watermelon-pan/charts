import { CJChartType, ProgressVariant } from '~enums';
import { ChartEvent, ChartOptions } from '~types';
import { TooltipBaseOptions } from '../tooltip/tooltip.types';

// ── Progress chart constants ────────────────────────────────────────────────

/** Default bar thickness in pixels. */
export const DEFAULT_BAR_THICKNESS = 16;

/** Default border radius in pixels for progress bars and radial ring endpoints. */
export const DEFAULT_BORDER_RADIUS = 16;

/** Default maximum spacing between progress bars in pixels (linear variant). */
export const DEFAULT_MAX_SPACING = 8;

/** Default start angle in degrees for radial progress charts. */
export const DEFAULT_START_ANGLE = 0;

/** Default end angle in degrees for radial progress charts. */
export const DEFAULT_END_ANGLE = 270;

/** Default maximum angle in degrees for radial progress charts. */
export const DEFAULT_MAX_ANGLE = 360;

/**
 * Event payload emitted when a progress segment is clicked.
 */
export interface ProgressSegmentClickData {
  /** The data view item of the segment that was just clicked. */
  currentItem: ProgressChartDataViewItem;
  /** Data view items of all currently selected segments. */
  items: ProgressChartDataViewItem[];
}

/**
 * Tooltip options for progress charts.
 *
 * Progress charts use the shared tooltip base options because their tooltip
 * rows are derived from normalized progress items rather than generic
 * Chart.js tooltip rows.
 */
export type ProgressChartTooltipOptions = TooltipBaseOptions;

/**
 * Options for progress charts.
 *
 * Progress charts render one or more completion values as either horizontal
 * bars (`linear`) or concentric rings (`radial`). Values can be provided as
 * raw percentages or as `{ value, max }` items.
 */
export interface ProgressChartOptions extends ChartOptions {
  /**
   * The variant of the progress chart.
   * - `linear`: Horizontal bar-based progress (default).
   * - `radial`: Concentric doughnut rings (Apple Watch activity ring style).
   * @default ProgressVariant.Linear
   */
  variant?: ProgressVariant;

  /**
   * Tooltip configuration for progress charts.
   * Supports custom HTML rendering and content customization.
   */
  tooltip?: ProgressChartTooltipOptions;

  /**
   * The border radius of the progress bars in pixels.
   * Used to create rounded corners on progress bars.
   * Applies to both linear bars and radial ring endpoints.
   */
  borderRadius?: number;

  /**
   * Thickness of progress bars in pixels (linear variant),
   * or ring thickness in pixels (radial variant).
   * When set, progress bars/rings will not exceed this width regardless of container size.
   * Useful for maintaining consistent appearance across different screen sizes.
   */
  thickness?: number;

  /**
   * @deprecated Use `thickness` instead. Kept for backward compatibility.
   */
  barThickness?: number;

  /**
   * Maximum spacing between progress bars in pixels.
   * Only applies to the linear variant.
   */
  maxSpacing?: number;

  /**
   * Controls whether to hide the category labels (left side labels) on the progress chart.
   * When true, only the progress bars and values will be displayed.
   * @default false
   */
  hideLabel?: boolean;

  /**
   * Controls whether to hide the progress values (right side values) displayed on the progress chart.
   * When true, only the labels and progress bars will be displayed.
   * Only applies to the linear variant.
   * @default false
   */
  hideValue?: boolean;

  /**
   * Background color configuration for progress tracks.
   *
   * A single color applies to all tracks. An array assigns colors by item order.
   *
   * @example "rgba(0, 0, 0, 0.1)" // Single color
   * @example ["#ff0000", "#00ff00", "#0000ff"] // Array of colors
   */
  backgroundColors?: string | string[];

  /**
   * Formats displayed progress values.
   *
   * This callback must be passed as a JavaScript object property, not through a
   * JSON string, because functions are not JSON-serializable.
   *
   * @param dataItem - Normalized progress item containing label, value, max, and percent.
   * @returns Formatted value text to display.
   */
  customValue?: (dataItem: ProgressChartDataViewItem) => string;

  /**
   * Callback invoked when a progress bar or ring segment is clicked.
   *
   * @param event - Event containing current and selected progress items.
   */
  onSegmentClick?: (event: ChartEvent<ProgressSegmentClickData>) => void;

  /**
   * Inner radius of the radial progress chart.
   * Can be a percentage string (e.g., '40%') or a pixel number.
   * Only applies to the radial variant.
   * @default '40%'
   */
  innerRadius?: string | number;

  /**
   * Start angle (in degrees) for the radial progress chart.
   * Only applies to the radial variant.
   * @default 0
   */
  startAngle?: number;

  /**
   * End angle (in degrees) for the radial progress chart.
   * Only applies to the radial variant.
   * @default 270
   */
  endAngle?: number;
}

/**
 * One input item for a progress chart.
 */
export type ProgressChartDataItem = {
  /**
   * The display label for the progress item.
   */
  label: string;

  /**
   * The current progress value.
   */
  value: number;

  /**
   * Maximum value that represents 100% completion.
   *
   * If omitted, `value` is treated as an already-computed percentage.
   */
  max?: number;
};

/**
 * Extended progress chart data item with a calculated percent value.
 * Used for chart rendering, tooltip display, and public data access.
 */
export type ProgressChartDataViewItem = ProgressChartDataItem & {
  /**
   * The calculated percentage value (0-100) for rendering the progress bar.
   */
  percent: number;
  /** Optional background color for the progress item. */
  backgroundColor?: string;
  /** Whether the progress item is selected. */
  selected?: boolean;
};

/**
 * Data accepted by progress charts.
 *
 * A record maps labels to percentage values. An item array supports explicit
 * `max` values for value-to-percent normalization.
 */
export type ProgressChartData = Record<string, number> | ProgressChartDataItem[];

/**
 * Chart.js chart types supported by progress chart strategies.
 */
export type ProgressCJChartType = CJChartType.Bar | CJChartType.Pie;

/**
 * The data view type for progress charts.
 */
export type ProgressChartDataView = ProgressChartDataViewItem[];

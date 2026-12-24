import { ChartEvent, MarkerStyle } from '~types';

/**
 * TooltipPosition defines how the tooltip is positioned relative to the chart.
 * Mouse and Nearest positions are supported for all chart types and will follow the cursor or nearest data point respectively.
 * Axis positions (Left, Right, Top, Bottom) will pin the tooltip to the respective edge of the chart area, with the tooltip's y (for Left/Right) or x (for Top/Bottom) position tracking the average position of active elements.
 * Axis positions are only supported for xy charts (e.g., bar, line) and will fall back to 'nearest' for other chart types.
 */
export enum TooltipPosition {
  Mouse = 'mouse',
  Nearest = 'nearest',
  Left = 'left',
  Right = 'right',
  Top = 'top',
  Bottom = 'bottom',
}

/**
 * Tooltip trigger mode — controls how Chart matches data points.
 * - `'point'`: fires only when the cursor is directly over a data point.
 * - `'axis'`: fires for all data points that share the same index on the primary axis.
 */
export type TooltipTrigger = 'point' | 'axis';

/**
 * Base options shared by chart tooltips and legend-label tooltips.
 *
 * Plain values can be serialized through the `<md-chart options="...">`
 * attribute. Callback properties such as `title`, `customHtml`, `customColors`,
 * and `onClick` must be assigned as JavaScript object properties because JSON
 * serialization removes functions.
 */
export interface TooltipBaseOptions {
  /** If true, disables the tooltip display. */
  disabled?: boolean;
  /** Font size for tooltip content (e.g., '12px', '1em'). */
  fontSize?: string;
  /** Border radius for the tooltip container (e.g., '4px'). */
  borderRadius?: string;
  /** Maximum width of the tooltip (e.g., '300px'). */
  maxWidth?: string;
  /** Minimum width of the tooltip (e.g., '100px'). */
  minWidth?: string;
  /** Padding inside the tooltip container (e.g., '8px 12px'). */
  padding?: string;
  /** z-index for the tooltip, controls stacking order. */
  zIndex?: number;
  /** Static tooltip title or a function that derives the title from tooltip context. */
  title?: string | ((title: unknown, tooltipContext?: TooltipContext) => string);
  /** Static header HTML/text or a function that derives it from tooltip context. */
  header?: string | ((tooltipContext?: TooltipContext) => string);
  /** Static HTML/text rendered before the tooltip body or a function that derives it from tooltip context. */
  beforeBody?: string | ((tooltipContext?: TooltipContext) => string);
  /** Static body HTML/text or a function that derives it from tooltip context. */
  body?: string | ((tooltipContext?: TooltipContext) => string);
  /** Static HTML/text rendered after the tooltip body or a function that derives it from tooltip context. */
  afterBody?: string | ((tooltipContext?: TooltipContext) => string);
  /** Static footer HTML/text or a function that derives it from tooltip context. */
  footer?: string | ((tooltipContext?: TooltipContext) => string);
  /** If true, append the tooltip to the document body. */
  appendToBody?: boolean;
  /** Background color for the tooltip. */
  backgroundColor?: string;
  /** Text color for the tooltip content. */
  textColor?: string;
  /** Border color for the tooltip. */
  borderColor?: string;

  /**
   * Custom HTML renderer for the tooltip.
   *
   * The returned string is inserted into the custom tooltip container. Sanitize
   * user-provided content before returning it from this callback.
   *
   * @param context - Normalized tooltip context for the active interaction.
   * @returns HTML string used as tooltip content.
   */
  customHtml?: (context?: TooltipContext) => string;
  /**
   * Custom color configuration for the tooltip.
   *
   * @param context - Normalized tooltip context for the active interaction.
   * @returns Color overrides for the tooltip container and text.
   */
  customColors?: (context?: TooltipContext) => TooltipColors;
  /** If true, allows the tooltip to be hovered over. */
  allowHover?: boolean;

  /** Controls where the tooltip is anchored. */
  position?: TooltipPosition;

  /**
   * Controls what triggers the tooltip to appear and how Chart matches data points.
   */
  trigger?: TooltipTrigger;

  /**
   * Callback function triggered when the tooltip is clicked.
   *
   * @param event - Chart event containing the tooltip context.
   */
  onClick?: (event: ChartEvent<TooltipContext>) => void;
}

/**
 * Chart tooltip options that extend the shared tooltip base options.
 *
 * These options control how chart-specific tooltip items are labeled, sorted,
 * combined, and formatted after a chart has converted Chart.js tooltip data
 * into the normalized `TooltipContext`.
 */
export interface TooltipOptions extends TooltipBaseOptions {
  /** Use the native browser tooltip instead of the custom one. */
  useNative?: boolean;
  /** Formats each tooltip item label before it is rendered. */
  formatLabel?: (label: string, tooltipContext?: TooltipContext) => string;
  /** If true, hide the value for each item in the tooltip. */
  hideValue?: boolean;
  /** Formats each numeric tooltip item value before it is rendered. */
  formatValue?: (value: number, tooltipContext?: TooltipContext) => string;
  /** If true, show the percentage value in the tooltip. */
  showPercentage?: boolean;
  /** If true, show the unit in the tooltip. */
  showUnit?: boolean;
  /** If true, hide the icon/marker in the tooltip. */
  hideIcon?: boolean;
  /** If true, show the total value in the tooltip. */
  showTotal?: boolean;
  /** Custom label for the total value. */
  totalLabel?: string;
  /** If true, combine multiple tooltip items into one. */
  combineItems?: boolean;
  /** Sorts tooltip items before rendering. Return a new or reordered item array. */
  sortItems?: (items: TooltipItem[]) => TooltipItem[];
  /** Internal list of data keys excluded from tooltip rendering by chart implementations. */
  _excludedKeys?: string[];
}

/**
 * Normalized row displayed by a chart tooltip.
 *
 * Chart implementations convert Chart.js tooltip models into this shape so
 * tooltip formatters, custom HTML callbacks, and sorting logic can work across
 * chart types.
 */
export interface TooltipItem {
  /** The label for the tooltip item (e.g., series or category name). */
  label: string;
  /** The value associated with the item. */
  value?: number;
  /** The category this item belongs to, if applicable. */
  category?: string;
  /** The percentage value for this item, if shown. */
  percent?: number;
  /** Whether this item is currently active (e.g., hovered or selected). */
  active?: boolean;
  /** Whether this item is hidden from the tooltip. */
  hidden?: boolean;
  /** The unit for the value */
  unit?: string;
  /** Marker style for the item (e.g., color, shape). */
  markerStyle?: MarkerStyle;
  /** Background color for the tooltip item. */
  backgroundColor?: string;
  /** Border color for the tooltip item. */
  borderColor?: string;
  /** Text color for the tooltip item. */
  textColor?: string;
  /** The raw data associated with this item. */
  raw?: unknown;
  /** Index of the dataset this item belongs to. */
  datasetIndex?: number;
  /** Index of the data point within the dataset. */
  dataIndex?: number;
}

/**
 * The context for the tooltip, which includes the items and the category.
 * This is used to provide additional information to the tooltip rendering function.
 */
export interface TooltipContext {
  /** Array of tooltip items to be displayed. */
  items?: TooltipItem[];
  /** The currently active (highlighted) tooltip item, if any. */
  activeItem?: TooltipItem;
  /** The total value of all items, if applicable. */
  total?: number;
}

/**
 * PositionStyle defines the CSS positioning styles for the tooltip.
 */
export interface PositionStyle {
  /** Arrow style for the tooltip, including position and transform. */
  arrow?: { top: string; left?: string; transform: string };
  /** CSS transform property for positioning the tooltip. */
  transform: string;
}

/**
 * PositionDirection defines the possible directions for positioning the tooltip.
 */
export enum PositionDirection {
  CenterTop = 'center-top',
  RightTop = 'right-top',
  RightCenter = 'right-center',
  RightBottom = 'right-bottom',
  CenterBottom = 'center-bottom',
  LeftBottom = 'left-bottom',
  LeftCenter = 'left-center',
  LeftTop = 'left-top',
  CenterCenter = 'center-center',
}

/**
 * Represents a single item passed to the tooltip body builder.
 * Contains the visual and textual data needed to render one row.
 */
export interface TooltipBodyItem {
  /** Background color for the icon swatch. */
  backgroundColor?: string;
  /** Border color for the icon swatch. */
  borderColor?: string;
  /** The label text for the item. */
  label: string;
  /** The formatted value text to display. */
  valueText: string;
  /** Whether this item is currently active (e.g., hovered or selected). */
  active?: boolean;
}

/**
 * TooltipColors defines the color styles for the tooltip.
 */
export interface TooltipColors {
  /** Background color for the tooltip. */
  backgroundColor?: string;
  /** Text color for the tooltip content. */
  textColor?: string;
  /** Border color for the tooltip. */
  borderColor?: string;
}

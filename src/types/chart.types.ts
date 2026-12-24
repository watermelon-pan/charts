import type { SelectedSegmentOptions } from 'src/charts';
import { AnimationType, ColorMode } from '~enums';
import type { CJChartConfiguration, CJType } from '~types/cj.types';
import type { TooltipOptions } from '../charts/tooltip';
import type { ThemeName } from '../core';
import { RenderEvent } from './chart.event.types';
import type { LegendItem, LegendOptions } from './chart.legend.types';
import type { Padding } from './common.types';
import type { Font } from './font.types';

/**
 * Built-in marker names supported by chart points, tooltip rows, and legend icons.
 *
 * These values map to Chart.js point styles where possible. Set a marker style
 * to `false` through {@link MarkerStyle} when the marker should be hidden.
 */
export const markerStyles = [
  'circle',
  'cross',
  'crossRot',
  'dash',
  'line',
  'rect',
  'rectRounded',
  'rectRot',
  'star',
  'triangle',
] as const;

/**
 * Marker style name for visual indicators, or `false` to disable the marker.
 */
export type MarkerStyle = (typeof markerStyles)[number] | false;

/**
 * Render target accepted by imperative chart creation APIs.
 *
 * Pass a CSS selector when the canvas is already in the DOM, or pass the
 * canvas element directly when integrating with a component framework.
 */
export type ChartContainer = string | HTMLCanvasElement;

/**
 * Two-dimensional table format accepted by table-oriented chart types.
 *
 * The first row usually contains column headers. Subsequent rows contain
 * category and value cells. This shape is convenient for CSV-like data and for
 * generating accessibility data tables.
 *
 * @example
 * ```ts
 * const data: TableData = [
 *   ['Quarter', 'Revenue'],
 *   ['Q1', 120],
 *   ['Q2', 180],
 * ];
 * ```
 */
export type TableData = Array<Array<string | number | boolean>>;
/**
 * Row-oriented JSON format accepted by generic XY-style charts.
 *
 * Each object represents one row. Keys become the category field or series
 * names depending on the chart options.
 *
 * @example
 * ```ts
 * const data: JsonData = [
 *   { month: 'Jan', revenue: 120 },
 *   { month: 'Feb', revenue: 180 },
 * ];
 * ```
 */
export type JsonData = Record<string, string | number>[];
/**
 * Base chart data type used by generic chart APIs.
 *
 * Concrete chart types narrow this alias with their own `<Type>ChartData`
 * types. Prefer those chart-specific data types in application code and docs.
 */
// eslint-disable-next-line
export type ChartData = any | TableData | JsonData;

/**
 * Shared options available on every chart type.
 *
 * Chart-specific option interfaces extend this interface. Options may be passed
 * as a JavaScript object through a property assignment, or as JSON when using
 * HTML attributes. Callback functions must be passed as objects because JSON
 * serialization drops functions.
 */
export interface ChartOptions {
  /** Internal flag set by `<md-chart>` so chart wrappers can resolve their root element. */
  isComponent?: boolean;
  /** Human-readable chart title used by chart implementations that render titles or table labels. */
  title?: string;
  /** Name of a registered color set to use before theme-based color fallback. */
  colorSet?: string;
  /** Default font settings inherited by chart labels, legends, axes, and tooltips unless overridden. */
  font?: Font;
  /** Unit label appended by formatter helpers and chart-specific labels. */
  valueUnit?: string;
  /** Number of fractional digits used by shared value formatting helpers. */
  valuePrecision?: number;
  /** Extra layout padding around the chart area. A number applies to all sides. */
  padding?: Padding | number;
  /** Legend display, selection, marker, tooltip, and callback options. */
  legend?: LegendOptions;
  /** Tooltip display, formatting, positioning, and custom HTML options. */
  tooltip?: TooltipOptions;
  /** Explicit color overrides by series, category, or chart-specific data key. */
  colorMapping?: {
    [key: string]: string;
  };
  /** Ordered color palette used before color mode fallback generates additional colors. */
  colors?: string[];
  /** Strategy used when the chart needs more colors than the provided palette contains. */
  colorMode?: ColorMode;
  /** Name of the active theme. The value is resolved through the theme registry. */
  theme?: ThemeName | string;
  /** Enables right-to-left layout handling for supported text and tooltip surfaces. */
  rtl?: boolean;
  /** Accessible label applied to the rendered canvas. */
  ariaLabel?: string;
  /** Accessible description applied to the rendered canvas. */
  ariaDescription?: string;
  /** ID reference for external descriptive content used by assistive technology. */
  ariaDescribedBy?: string;
  /** Shared animation behavior requested from chart implementations. */
  animation?: AnimationType;
  /** Enables the performance plugin and emits render timing events. */
  enablePerformance?: boolean;
  /** Crosshair direction for charts that register the crosshair plugin. */
  crosshairMode?: 'x' | 'y' | 'xy';
  /** Keyboard codes ignored by accessibility interaction plugins. */
  excludedKeyboardCodes?: string[];
  /** Callback invoked when chart setup reaches the ready phase. */
  onReady?: () => void;
  /** Callback invoked after the chart render lifecycle emits a render event. */
  onRender?: (event: RenderEvent) => void;
}

/**
 * Normalized row-oriented model used by charts that transform generic JSON data.
 */
export interface GenericDataModel {
  /**
   * The category field on the category axis.
   */
  dataKey?: string;
  /**
   * Array of data objects for each row.
   */
  data: {
    [key: string]: string | number | null;
  }[];
}

/**
 * Normalized dataset used by chart wrappers before building Chart.js datasets.
 */
export interface Dataset {
  /** Series label. */
  label: string;
  /** Data values for the series. */
  data?: (number | null)[];
}

/**
 * Normalized data view used by chart implementations to build labels and datasets.
 */
export type ChartDataView = {
  /** Category axis information. */
  category: { name?: string; labels?: string[] };
  /** Array of datasets for the chart. */
  datasets: Dataset[];
};

/**
 * Chart.js chart type alias used when library code accepts multiple Chart.js controllers.
 */
export type CJUnknownChartType = CJType;

/**
 * Hit box for chart elements (e.g., legend, axis labels).
 */
export interface HitBox {
  /** Left position of the hit box. */
  left: number;
  /** Top position of the hit box. */
  top: number;
  /** Width of the hit box. */
  width: number;
  /** Height of the hit box. */
  height: number;
  /** Text label associated with the hit box. */
  text: string;
  /** Index of the hit box in the list. */
  index: number;
  /** Rectangle bounds of the hit box. */
  rect: { x: number; x2: number; y: number; y2: number };
}
/**
 * Widths and heights for a set of hit boxes.
 */
export interface HitBoxSizes {
  /** Array of widths for each hit box. */
  widths: number[];
  /** Array of heights for each hit box. */
  heights: number[];
}

/**
 * Chart.js configuration object returned by chart implementations.
 */
export type ChartConfiguration = CJChartConfiguration; // TODO(bing): use Omit<CJChartConfiguration, 'plugins'> instead if all plugins converted to plugin system.

/**
 * Controlled selection state accepted by `<md-chart>`.
 *
 * Use this object when application state should drive what the chart shows as
 * selected. Empty arrays clear a selection. `undefined` fields allow the chart
 * to preserve or restore its internal selection for that dimension.
 */
export interface ChartStates {
  /** Selected legend items, usually synchronized with legend selectable state. */
  selectedLegends?: LegendItem[];
  /** Selected category labels for XY or map charts. */
  selectedLabels?: string[];
  /** Selected category/series segment combinations for selectable XY charts. */
  selectedSegments?: SelectedSegmentOptions[];
}

import { Feature as CJFeature } from 'chartjs-chart-geo';
import { ChartOptions, Font } from '~types';

/**
 * GeoJSON feature type accepted by the map controller.
 *
 * Provide these features through `MapChartOptions.geoData` to define the map
 * geography that choropleth regions and bubble points are drawn on.
 */
export type Feature = CJFeature;

// ========================= Shape Options =========================

/**
 * Options for the native circle bubble marker.
 * Used when `Point.shape` is `'circle'`.
 */
export interface CircleShapeOptions {
  /** Background color of the bubble (e.g., '#ef4444', 'rgba(0,0,0,0.7)') */
  backgroundColor?: string;
  /** Custom radius/size for the bubble point */
  radius?: number;
}

/**
 * Options for a pie-shaped marker.
 * Used when `Point.shape` is `'pie'`.
 *
 * Each slice represents a legend/category's proportion. Provide `slices`
 * with value + color pairs. The plugin draws a mini pie chart centered
 * on the point's geographic position.
 */
export interface PieShapeOptions {
  /** Radius of the pie chart in pixels (default: 16) */
  radius?: number;
  /**
   * Data slices for the pie chart.
   * Each slice has a numeric `value` (used to compute proportions) and a fill `color`.
   * An optional `label` can be displayed in the center or tooltip.
   */
  slices?: PieSlice[];
  /** Border color around each slice (default: '#fff') */
  borderColor?: string;
  /** Border width between slices in pixels (default: 1) */
  borderWidth?: number;
  /** Background color for the center hole when `innerRadius` is set */
  innerBackgroundColor?: string;
  /** Inner radius for a donut-style pie (0 = full pie, default: 0) */
  innerRadius?: number;
  /** Hover border color around the whole pie */
  hoverBorderColor?: string;
  /** Hover border width around the whole pie */
  hoverBorderWidth?: number;
  /** Text to display in the center of the pie (e.g., total value) */
  centerText?: string;
  /** Font styling for centerText */
  centerFont?: Font;
  /** Hover center text color */
  hoverCenterFontColor?: string;
  /** Vertical offset from the point center in pixels (default: 0) */
  offsetY?: number;
}

/** A single slice in a pie-shaped marker */
export interface PieSlice {
  /** Numeric value (proportions are computed automatically) */
  value: number;
  /** Fill color for this slice */
  color: string;
  /** Optional label for the slice (used in tooltips or legends) */
  label?: string;
}

/**
 * Options for a fully custom label marker.
 * Used when `Point.shape` is `'custom'`.
 * Also used for route endpoint styling (`Coordinate.shapeOptions`).
 */
export interface CustomShapeOptions {
  /** Text content to display in the label */
  text?: string;
  /** Font styling for the text */
  font?: Font;
  /**
   * Icon/image to display in the label.
   * Can be an image URL, base64 string, or inline SVG string.
   */
  icon?: {
    /** Image source: URL, base64, inline SVG string, or built-in shape ('circle', 'square') */
    src: string;
    /** Icon width in pixels (default: 16) */
    width?: number;
    /** Icon height in pixels (default: 16) */
    height?: number;
  };
  /**
   * Icon/image to display when the label is hovered.
   * Falls back to `icon` when not set.
   * Accepts the same formats as `icon`.
   */
  hoverIcon?: {
    /** Image source: URL, base64, inline SVG string, or built-in shape ('circle', 'square') */
    src: string;
    /** Icon width in pixels (defaults to `icon.width` or 16) */
    width?: number;
    /** Icon height in pixels (defaults to `icon.height` or 16) */
    height?: number;
  };
  /** Background color (e.g., '#333', 'rgba(0,0,0,0.7)') */
  backgroundColor?: string;
  /** Border color */
  borderColor?: string;
  /** Border width in pixels */
  borderWidth?: number;
  /** Border radius in pixels (default: 4) */
  borderRadius?: number;
  /** Padding in pixels (default: 4), or [vertical, horizontal] */
  padding?: number | [number, number];
  /** Hover background color */
  hoverBackgroundColor?: string;
  /** Hover border color */
  hoverBorderColor?: string;
  /** Hover border width in pixels */
  hoverBorderWidth?: number;
  /** Hover text color */
  hoverFontColor?: string;
  /** Vertical offset from the point center in pixels (default: 0, negative = above) */
  offsetY?: number;
}

/**
 * Data accepted by map charts.
 *
 * `points` drives bubble, custom, and pie markers. `routes` draws optional
 * connections between coordinates when route rendering is enabled.
 */
export interface MapChartData {
  /** Array of data points to display on the map */
  points: Point[];
  /** Optional routes to draw connections between locations */
  routes?: Route[];
}

/**
 * One point rendered on the map.
 *
 * Points can represent a bubble value, a custom label, or a mini pie marker.
 * Use `customData` with `MapChartOptions.pointStyles` when point styling should
 * be derived from domain-specific data.
 *
 * @typeParam T - Shape of the optional domain data attached to this point.
 */
export interface Point<T = unknown> {
  /** Category for grouping data points (e.g., "Population", "GDP") */
  category?: string;
  /** Name of the location or feature */
  name?: string;
  /** Numeric value for this data point */
  value?: number;
  /** Geographic coordinate as [longitude, latitude] */
  coordinate?: number[]; // [longitude, latitude]
  /**
   * Shape type that controls how the point is rendered:
   * - Not set (default) — renders the native Chart.js bubble marker with default styling.
   * - `'circle'` — native bubble marker styled via `shapeOptions` (`CircleShapeOptions`).
   * - `'pie'` — draws a mini pie chart at the point's position.
   * - `'custom'` — replaces the bubble with a custom label (`CustomShapeOptions`).
   */
  shape?: 'circle' | 'pie' | 'custom';
  /**
   * Shape-specific options.
   * - When `shape` is `'circle'`: `CircleShapeOptions` (`backgroundColor`, `radius`).
   * - When `shape` is `'pie'`: `PieShapeOptions`.
   * - When `shape` is `'custom'`: `CustomShapeOptions` (text, icon, background, hover, etc.).
   * - When `shape` is not set: this field is ignored.
   */
  shapeOptions?: CircleShapeOptions | PieShapeOptions | CustomShapeOptions;
  /** Additional domain data used by callbacks, point styling, or application code. */
  customData?: T;
}

/**
 * Geographic coordinate used by routes and route endpoint labels.
 */
export interface Coordinate {
  /** Latitude in degrees (-90 to 90) */
  latitude: number;
  /** Longitude in degrees (-180 to 180) */
  longitude: number;
  /** Display label for this location */
  label?: string;
  /** Custom visual configuration for drawing this point */
  shapeOptions?: CustomShapeOptions;
  /** HTML content to show in tooltip when hovering. Sanitize user-provided content before assigning it. */
  tooltipHtml?: string;
}

/**
 * Connection drawn between two coordinates on a map chart.
 */
export interface Route {
  /** Starting location of the route */
  from?: Coordinate;
  /** Ending location of the route */
  to?: Coordinate;
  /** Visual styling for the route line */
  style?: {
    /** Line color */
    color?: string;
    /** Line width in pixels */
    lineWidth?: number;
    /** Dash pattern for dashed lines, e.g., [5, 5] for dash-gap pattern */
    dash?: number[];
  };
}

/**
 * Route rendering configuration.
 */
export interface RouteOption {
  /** Controls when routes are visible */
  displayMode?: RouteDisplayMode;
}

/**
 * Visibility mode for map route paths.
 */
export enum RouteDisplayMode {
  /** Routes are never displayed */
  None = 'none',
  /** Routes are always visible */
  Always = 'always',
  /** Routes appear only when hovering over related points */
  Hover = 'hover',
}

/**
 * Radius tier for value-based point sizing.
 */
export interface PointRadius {
  /** Maximum value for this radius tier */
  maxValue: number;
  /** Radius in pixels to use for values up to maxValue */
  radius: number;
}

/**
 * Options for map charts.
 *
 * Map charts require `geoData` to define geography. Use `style` to choose
 * choropleth region coloring or bubble point rendering. Use `pointStyles` for
 * scriptable point color and radius based on each point's `customData`.
 *
 * @typeParam T - Shape passed to `pointStyles` callbacks from point domain data.
 */
export interface MapChartOptions<T = unknown> extends ChartOptions {
  /** Array of GeoJSON features defining the map geography */
  geoData: Feature[];
  /** Visual style: choropleth (colored regions) or bubble map (sized points) */
  style?: MapChartStyle;
  /** Background colors for map elements */
  backgroundColor?: {
    /** Color for map outline/borders */
    outline?: string;
    /** Color when hovering over regions */
    hover?: string;
  };
  /** Map projection type (e.g., 'mercator', 'equalEarth', 'naturalEarth1') */
  projectionType?: string;
  /** Number of color quantization levels for choropleth maps (default: 5) */
  colorQuantize?: number;
  /** Enable interactive label filtering by clicking */
  enableLabelFilter?: boolean;
  /** Show scale/legend on the map */
  enableScale?: boolean;
  /** Configuration for route visualization */
  routeOption?: RouteOption;
  /** Functions that dynamically style points based on point domain data. */
  pointStyles?: {
    /** Function to determine point color from raw data */
    color?: (point: T) => string;
    /** Function to determine point radius from raw data */
    radius?: (point: T) => number;
  };
  /** Opacity (0–1) applied to non-hovered / non-selected points when hovering over a label (default: 0.4) */
  hoverDimOpacity?: number;
  /** Callback fired when a map feature, point, or route-related item is clicked. */
  onPointClick?(item: Feature | Point | string[]): void;
}

/**
 * Rendering mode for map charts.
 */
export enum MapChartStyle {
  /** Choropleth map: regions are colored based on data values */
  Choropleth = 'choropleth',
  /** Bubble map: points are sized based on data values */
  Bubble = 'bubbleMap',
}

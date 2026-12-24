import { SeriesElement, SeriesOptions, SeriesStyleOptions, XYChartOptions, XYData } from '../xy/xy.types';

/**
 * Basic visual options shared by bar-like series.
 */
interface BasicSeriesOptions {
  /**
   * Border width in pixels. Defaults to `0` when omitted.
   */
  borderWidth?: number;
  /**
   * The maximum thickness of the bar (in pixels)
   */
  maxBarThickness?: number;
  /**
   * Background color of the bar series, or a callback that resolves the color per element.
   */
  backgroundColor?: string | ((element: SeriesElement) => string);
  /**
   * Border color of the bar series, or a callback that resolves the color per element.
   */
  borderColor?: string | ((element: SeriesElement) => string);
}

/**
 * Data accepted by bar charts.
 *
 * Use `TableData` for header-row data or `JsonData` for row-object data. Bar
 * charts share the generic XY data model.
 */
export type BarData = XYData;

/**
 * Bar series style options.
 */
export type BarSeriesStyleOptions = SeriesStyleOptions & BasicSeriesOptions;

/**
 * Series options for bar charts.
 *
 * These options can be applied globally through `seriesOptions` or per series
 * through `styleMapping`.
 */
export type BarSeriesOptions = SeriesOptions &
  BasicSeriesOptions & {
    /**
     * Bar corner radius in pixels.
     */
    borderRadius?: number;
    /**
     * Edge skipped when drawing the bar border.
     */
    borderSkipped?: 'start' | 'end' | 'middle' | false | true;
    /**
     * Mapping of series names to bar-specific style overrides.
     */
    styleMapping?: {
      [key: string]: BarSeriesStyleOptions;
    };
    maxBarThickness?: number;
    /**
     * Compactness of bars inside the same group.
     * Range: 0.0 - 1.0
     * Smaller value → thinner bars with more spacing inside the group.
     * Larger value → thicker bars with less spacing.
     * Default: 0.9
     */
    barCompactness?: number;
    /**
     * Compactness of categories (categories).
     * Range: 0.0 - 1.0
     * Smaller value → more space between categories.
     * Larger value → categories are more compact.
     * Default: 0.8
     */
    categoryCompactness?: number;
  };

/**
 * Options for horizontal bar charts.
 */
export type BarChartOptions = Omit<XYChartOptions, 'seriesOptions'> & {
  seriesOptions?: BarSeriesOptions;
};

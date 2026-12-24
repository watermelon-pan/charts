import { MarkerStyle } from '~types';
import { PointOptions, SeriesOptions, SeriesStyleOptions, XYChartOptions, XYData } from '../xy/xy.types';

/**
 * Basic visual options shared by line-like series.
 */
interface BasicSeriesOptions {
  /**
   * Bezier curve tension. Use `0` for straight line segments.
   */
  tension?: number;
  /**
   * Line width in pixels. Defaults to `1` when omitted.
   */
  lineWidth?: number;
  /**
   * Marker style used for points on the line.
   */
  markerStyle?: MarkerStyle;
}

/**
 * Data accepted by line charts.
 *
 * Line charts share the generic XY data model and accept either table data or
 * row-oriented JSON data.
 */
export type LineData = XYData;

/**
 * Series options for line charts.
 *
 * Use `styleMapping` to override point, line, and marker styles per series.
 */
export type LineSeriesOptions = SeriesOptions &
  PointOptions &
  BasicSeriesOptions & {
    styleMapping?: {
      [key: string]: LineSeriesStyleOptions;
    };
  };

/**
 * Style options that can be applied to an individual line series.
 */
export type LineSeriesStyleOptions = SeriesStyleOptions & PointOptions & BasicSeriesOptions;

/**
 * Options for line charts.
 */
export type LineChartOptions = Omit<XYChartOptions, 'seriesOptions'> & {
  seriesOptions?: LineSeriesOptions;
};

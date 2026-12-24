import { BarChartOptions } from '../bar';
import { LineChartOptions } from '../line';
import { XYData } from '../xy';

/**
 * Data accepted by streaming charts.
 *
 * Streaming charts use the XY data model and can receive incremental updates
 * through `<md-chart>.pushData()` or `intervalCallback`.
 */
export type StreamingData = XYData;

/**
 * Options for streaming charts.
 *
 * Streaming charts combine bar and line chart options so new data can be
 * rendered as either series style. Use `interval` and `intervalCallback` for
 * pull-based updates, or call `pushData()` for externally driven updates.
 */
export type StreamingChartOptions = BarChartOptions &
  LineChartOptions & {
    /**
     * Update interval for streaming data in seconds.
     *
     * When set, the chart will automatically refresh at this interval.
     * @example 1 // Updates every second
     */
    interval?: number;

    /**
     * Callback that returns new data for interval-based streaming updates.
     *
     * This function is called at each interval to fetch fresh data.
     *
     * @returns New data to append or display in the streaming chart.
     */
    intervalCallback?: () => StreamingData;
  };

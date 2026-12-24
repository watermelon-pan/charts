import { LineChartOptions } from '../line';

/**
 * Options for compact sparkline charts.
 *
 * Sparklines reuse line chart styling but omit scrolling and interactive XY
 * segment callbacks so they stay lightweight for dense dashboard use.
 */
export type SparklineChartOptions = Omit<LineChartOptions, 'scrollDirection' | 'onSegmentClick' | 'onCategoryActive'>;

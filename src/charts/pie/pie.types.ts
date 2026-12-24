import { ChartOptions, JsonData, TableData } from '~types';

/**
 * Options for pie charts.
 *
 * Pie charts can render record, table, or JSON data where each category maps to
 * one numeric value. Use `dataKey` when JSON rows contain multiple numeric
 * fields and one field should be used as the slice value.
 */
export interface PieChartOptions extends ChartOptions {
  /**
   * Inner radius of the pie in pixels or percentage.
   *
   * Use `0` or omit the option for a full pie. Use a percentage such as `'50%'`
   * to create donut-like spacing.
   */
  innerRadius?: string | number;

  /**
   * Outer radius of the pie in pixels or percentage.
   */
  outerRadius?: string | number;

  /**
   * Field used as the numeric slice value when data is provided as row-oriented JSON.
   */
  dataKey?: string;
}

/**
 * Data accepted by pie charts.
 *
 * A record maps labels directly to values. `TableData` and `JsonData` are also
 * supported for framework and data-source compatibility.
 */
export type PieData = TableData | JsonData | Record<string, string | number>;

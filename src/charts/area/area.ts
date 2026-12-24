import { ChartType } from '~enums';
import { TableData } from '~types';
import { LineChart } from '../line';

/**
 * Area chart implementation built on top of line chart behavior.
 *
 * Area charts reuse line chart data, axes, tooltips, and series options while
 * rendering filled regions under or between line series. Use this class through
 * `ChartType.Area` or `<md-chart type="area">`.
 */
export class AreaChart extends LineChart {
  /**
   * Returns the chart type for this chart.
   * @returns ChartType.Area
   */
  getType(): ChartType {
    return ChartType.Area;
  }

  /**
   * Returns the table data for the area chart.
   * @throws Error if not implemented.
   */
  getTableData(): TableData {
    throw new Error('Method not implemented.');
  }
}

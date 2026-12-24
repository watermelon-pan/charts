import { ChartType } from '~enums';
import { TableData } from '~types';
import { CJOptions } from '~types/cj.types';
import { LineChart } from '../line';
import { ScaleKeys } from '../xy/xy.types';

/**
 * Compact line chart implementation for dense dashboard summaries.
 *
 * Sparkline charts reuse line chart rendering but hide axes and legend by
 * default. Use this class through `ChartType.Sparkline` or
 * `<md-chart type="sparkline">` when the chart should be visually minimal.
 */
export class SparklineChart extends LineChart {
  /**
   * Returns the chart type for this chart.
   */
  getType(): ChartType {
    return ChartType.Sparkline;
  }

  /**
   * Returns the table data for the chart. Not implemented.
   */
  getTableData(): TableData {
    throw new Error('Method not implemented.');
  }

  /**
   * Hook for modifying options after creation, hides legend and axes for sparklines.
   * @param options The chart options.
   * @returns The modified chart options.
   */
  protected afterOptionsCreated(options: CJOptions): CJOptions {
    const scales = options.scales;
    if (options?.plugins?.legend) {
      options.plugins.legend.display = false;
    }
    if (scales) {
      scales[ScaleKeys.CategoryAxis] = {
        display: false,
      };
      scales[ScaleKeys.ValueAxis] = {
        beginAtZero: true,
        display: false,
      };
    }
    return options;
  }
}

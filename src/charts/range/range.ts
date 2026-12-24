import { ChartType, CJChartType } from '~enums';
import { TableData } from '~types';
import { CJColor, CJDataset, CJType } from '~types/cj.types';
import { fadeColor } from '../../helpers';
import { LineChart, LineSeriesStyleOptions } from '../line';
import { SeriesOptions, SeriesStyleOptions } from '../xy';

/**
 * Range chart implementation built on top of line chart behavior.
 *
 * Range charts reuse line chart data, axes, tooltips, and marker options while
 * applying filled range styling to the final dataset. Use this class through
 * `ChartType.Range` or `<md-chart type="range">`.
 */
export class RangeChart extends LineChart {
  /**
   * Returns the chart type for this chart.
   */
  getType(): ChartType {
    return ChartType.Range;
  }
  /**
   * Returns the table data for the chart. Not implemented.
   */
  getTableData(): TableData {
    throw new Error('Method not implemented.');
  }

  /**
   * Hook for modifying the dataset after creation, used to set fill for the last dataset.
   * @param dataset The dataset being created.
   * @param options Options for series style, color, and index.
   * @returns The possibly modified dataset.
   */
  protected afterDatasetCreated(
    dataset: CJDataset<CJType, number[]>,
    options?: {
      styleOptions?: SeriesStyleOptions;
      seriesOptions?: SeriesOptions;
      color?: string;
      index?: number;
    },
  ): CJDataset<CJType, number[]> {
    super.afterDatasetCreated(dataset, options);
    const lineDataset = dataset as CJDataset<CJChartType.Line, number[]>;
    const lineOptions = options as
      | { styleOptions?: LineSeriesStyleOptions; color?: string; index?: number }
      | undefined;
    if (this.chartData?.datasets && lineOptions?.index === this.chartData.datasets.length - 1) {
      lineDataset.fill = {
        below: fadeColor(lineOptions?.color ?? '') as CJColor,
        above: fadeColor(lineOptions?.color ?? '') as CJColor,
        target: 0,
      };
    }
    return dataset;
  }
}

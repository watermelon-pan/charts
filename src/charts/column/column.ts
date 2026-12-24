import { ChartType } from '~enums';
import { TableData } from '~types';
import { CJDataset, CJType } from '~types/cj.types';
import { BarChart } from '../bar';
import { SeriesOptions, SeriesStyleOptions } from '../xy';

/**
 * Vertical column chart implementation built on top of bar chart behavior.
 *
 * Column charts reuse bar chart data, selection, threshold, tooltip, and legend
 * logic while rendering categories on the horizontal axis and values vertically.
 * Use this class through `ChartType.Column` or `<md-chart type="column">`.
 */
export class ColumnChart extends BarChart {
  /**
   * Returns the chart type for this chart.
   * @returns ChartType.Column
   */
  getType(): ChartType {
    return ChartType.Column;
  }
  /**
   * Returns the table data for the column chart.
   * @throws Error if not implemented.
   */
  getTableData(): TableData {
    throw new Error('Method not implemented.');
  }

  /**
   * Called after a dataset is created for the chart.
   * @param dataset The dataset that was created.
   * @param options The options used to create the dataset.
   * @returns The modified dataset.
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
    return dataset;
  }
}

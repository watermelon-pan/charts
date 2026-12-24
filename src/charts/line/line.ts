import { ChartType, CJChartType } from '~enums';
import { TableData } from '~types';
import { CJColor, CJDataset, CJScriptableContext, CJType } from '~types/cj.types';
import { getColorFromThreshold, isHorizontal, SeriesOptions, SeriesStyleOptions, XYChart } from '../xy';
import { LineChartOptions, LineData, LineSeriesOptions, LineSeriesStyleOptions } from './line.types';

/**
 * Line chart implementation for ordered category or time-series data.
 *
 * Line charts share the XY chart data pipeline and add line-specific styling
 * such as tension, markers, point radius, and threshold-aware stroke colors.
 * Use this class through `ChartType.Line` or `<md-chart type="line">`.
 */
export class LineChart extends XYChart<LineData, LineChartOptions> {
  /**
   * Returns the chart type for this chart.
   */
  getType(): ChartType {
    return ChartType.Line;
  }
  /**
   * Returns the table data for the chart. Not implemented.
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
    if (this.options.valueAxes?.some((axis) => axis.thresholds?.some((item) => item.value !== undefined))) {
      const lineDataset = dataset as CJDataset<CJChartType.Line, number[]>;
      const lineOptions = options as
        | { styleOptions?: LineSeriesStyleOptions; seriesOptions?: LineSeriesOptions }
        | undefined;
      const originalBorderColor = lineDataset.borderColor as CJColor;
      const finalizeColor = ((context: CJScriptableContext<CJType>): CJColor | undefined => {
        return getColorFromThreshold(
          context,
          dataset,
          originalBorderColor,
          isHorizontal(this.getType(), this.options),
          this.options.valueAxes,
        );
      }) as CJDataset<CJChartType.Line, number[]>['borderColor'];
      lineDataset.borderColor = finalizeColor;
      if (!lineOptions?.styleOptions?.pointBorderColor && !lineOptions?.seriesOptions?.pointBorderColor) {
        lineDataset.pointBorderColor = finalizeColor as CJDataset<CJChartType.Line, number[]>['pointBorderColor'];
      }
      if (
        typeof lineOptions?.styleOptions?.pointBackgroundColor !== 'function' &&
        typeof lineOptions?.seriesOptions?.pointBackgroundColor !== 'function'
      ) {
        lineDataset.pointBackgroundColor = finalizeColor as CJDataset<
          CJChartType.Line,
          number[]
        >['pointBackgroundColor'];
      }
    }
    return dataset;
  }
}

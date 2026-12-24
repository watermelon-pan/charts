import { ChartType, CJChartType } from '~enums';
import { ChartConfiguration, TableData } from '~types';
import { CJColor, CJDataset, CJScriptableContext, CJType } from '~types/cj.types';
import { IPlugin, PluginId } from '../.plugins';
import { getColorFromThreshold, isHorizontal, SeriesOptions, SeriesStyleOptions, XYChart } from '../xy';
import { CategorySegmentSelectablePlugin } from '../xy/category-segment-selectable.plugin';
import { A11yBarLabelsPlugin } from './bar-labels.plugin';
import { BarChartOptions, BarData } from './bar.types';

/**
 * Horizontal bar chart implementation.
 *
 * Bar charts share the XY chart data pipeline, axes, tooltip behavior, legend
 * handling, threshold coloring, and segment selection support. Use this class
 * through `ChartType.Bar` or `<md-chart type="bar">` for category-to-value
 * comparisons where horizontal labels need more room.
 */
export class BarChart extends XYChart<BarData, BarChartOptions> {
  /**
   * Returns the chart type for this chart.
   * @returns ChartType.Bar
   */
  getType(): ChartType {
    return ChartType.Bar;
  }

  /**
   * Returns the table data for the bar chart.
   * @throws Error if not implemented.
   */
  getTableData(): TableData {
    throw new Error('Method not implemented.');
  }

  /**
   * Sets up plugins for the bar chart, including accessibility plugins.
   * @returns Array of plugins.
   */
  setupPlugins(): IPlugin[] {
    return [...super.setupPlugins(), ...[new A11yBarLabelsPlugin(this)]];
  }

  /**
   * Returns the chart configuration, including event handlers for bar chart interactions.
   * @returns Chart configuration object.
   */
  protected getConfiguration(): ChartConfiguration {
    const config = super.getConfiguration();
    return {
      ...config,
      options: {
        ...config.options,
        onClick: (event, elements, chart) => {
          const segmentSelectablePlugin = this.getPlugin(PluginId.segmentSelectable) as CategorySegmentSelectablePlugin;
          if (this.isSegmentSelectable()) {
            const points = chart.getElementsAtEventForMode(event.native as Event, 'nearest', { intersect: true }, true);
            if (points?.length) {
              segmentSelectablePlugin?.selectedSegmentClick({
                datasetIndex: points[0].datasetIndex,
                dataIndex: points[0].index,
              });
            }
          } else if (this.isLabelSelectable()) {
            segmentSelectablePlugin?.selectedLabelClick(event, true);
          }
        },
      },
    };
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
      const barDataset = dataset as CJDataset<CJChartType.Bar, number[]>;
      const originalBackgroundColor = barDataset.backgroundColor as CJColor;
      barDataset.backgroundColor = ((context: CJScriptableContext<CJType>): CJColor | undefined => {
        return getColorFromThreshold(
          context,
          dataset,
          originalBackgroundColor,
          isHorizontal(this.getType(), this.options),
          this.options.valueAxes,
        );
      }) as CJDataset<CJChartType.Bar, number[]>['backgroundColor'];
    }
    return dataset;
  }
}

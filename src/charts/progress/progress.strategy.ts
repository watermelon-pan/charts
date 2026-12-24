import { CJUnknownChartType, Padding } from '~types';
import { CJ, CJDataset, CJOptions, CJPlugin, CJTooltipModel } from '~types/cj.types';
import { mergeObjects } from '../../helpers';
import { IPlugin } from '../.plugins';
import { Tooltip, TooltipItem, TooltipOptions } from '../tooltip';
import type { ProgressChart } from './progress';
import { ProgressChartDataView, ProgressCJChartType } from './progress.types';

/**
 * Abstract base class for progress chart rendering strategies.
 *
 * Encapsulates variant-specific logic (linear vs radial) so that `ProgressChart`
 * can delegate configuration, dataset generation, and plugin setup to the
 * active strategy without branching on variant type.
 */
export abstract class ProgressStrategy<TChartType extends ProgressCJChartType = ProgressCJChartType> {
  protected tooltip?: Tooltip<ProgressChart>;

  constructor(protected chart: ProgressChart) {}

  /**
   * Creates a Tooltip instance for this chart.
   * Shared helper used by subclass `applyTooltip()` implementations.
   */
  protected createTooltip(internalOptions?: Partial<TooltipOptions>): Tooltip<ProgressChart> {
    this.tooltip = new Tooltip(
      this.chart,
      mergeObjects(
        {
          title: () => '',
        },
        this.chart.options.tooltip || {},
        internalOptions || {},
      ),
    );
    return this.tooltip;
  }

  /**
   * Applies variant-specific tooltip configuration to the Chart.js options.
   * Each subclass implements this with its own interaction mode and filters.
   * @param chartOptions The Chart.js options to apply tooltip configuration to.
   */
  abstract applyTooltip(chartOptions: CJOptions<TChartType>): void;

  /**
   * Destroys the tooltip instance and cleans up associated DOM elements.
   */
  destroyTooltip(): void {
    this.tooltip?.destroy();
    this.tooltip = undefined;
  }

  /**
   * Returns the Chart.js chart type used by this variant.
   */
  abstract getChartType(): TChartType;

  /**
   * Builds the datasets array for Chart.js from the processed data view.
   * @param dataView The transformed progress data items with colors assigned.
   */
  abstract getDatasets(dataView: ProgressChartDataView): CJDataset<TChartType, number[]>[];

  /**
   * Builds the Chart.js options object for this variant.
   */
  abstract getChartOptions(): CJOptions<TChartType>;

  /**
   * Calculates layout padding for centering/spacing the chart content.
   * @param cjChart The Chart.js instance.
   * @param dataView The transformed progress data items.
   */
  abstract getLayoutPadding(cjChart: CJ, dataView: ProgressChartDataView): Padding | number;

  /**
   * Returns variant-specific plugins (e.g., label plugins).
   */
  abstract setupPlugins(): IPlugin[];

  /**
   * Extracts tooltip items from the Chart.js tooltip model.
   * @param tooltip The Chart.js tooltip model.
   * @param dataView The transformed progress data items.
   */
  abstract getTooltipItems(tooltip: CJTooltipModel<CJUnknownChartType>, dataView: ProgressChartDataView): TooltipItem[];

  /**
   * Returns the labels array for Chart.js data configuration.
   * @param dataView The transformed progress data items.
   */
  getLabels(dataView: ProgressChartDataView): string[] {
    return dataView.map((item) => item.label);
  }

  /**
   * Returns inline Chart.js plugins to register with the chart instance.
   * Override in subclasses to provide variant-specific native Chart.js plugins.
   */
  getInlinePlugins(): CJPlugin<TChartType>[] {
    return [];
  }
}

import type { CJ, CJEvent } from '~types/cj.types';
import type { ProgressChartOptions } from '../progress';
import { ProgressSegmentClickablePlugin } from '../progress/segment-clickable.plugin';
import { A11yChartPlugin } from './a11y-chart';
import { PluginId } from './common';

/**
 * A11y chart plugin for Progress charts.
 * Handles progress segment click on Enter/Space.
 */
export class A11yProgressChartPlugin extends A11yChartPlugin {
  /**
   * Handles Enter or Space key for Progress charts: triggers segment click.
   * @param chart current chart instance
   * @param datasetIndex dataset number in the chart
   * @param dataIndex chart series number
   * @param event keyboard event object
   */
  protected handleEnterOrSpaceKey(chart: CJ, datasetIndex: number, dataIndex: number, event: CJEvent): void {
    const progressChartOptions = this.chart.options as ProgressChartOptions;
    const progressSelectablePlugin = this.chart.getPlugin(PluginId.progressSegmentClickable) as
      | ProgressSegmentClickablePlugin
      | undefined;
    if (progressChartOptions.onSegmentClick) {
      progressSelectablePlugin?.selectedSegmentClick({ datasetIndex, dataIndex }, event, chart);
    }
  }
}

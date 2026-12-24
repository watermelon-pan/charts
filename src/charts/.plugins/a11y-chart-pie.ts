import type { CJ, CJEvent, CJLegendItem } from '~types/cj.types';
import { A11yChartPlugin } from './a11y-chart';
import { PluginId } from './common';
import { SegmentClickablePlugin } from './segment-clickable';

/**
 * A11y chart plugin for Pie and Donut charts.
 * Handles legend selectable and segment clickable on Enter/Space.
 */
export class A11yPieChartPlugin extends A11yChartPlugin {
  /**
   * Handles Enter or Space key for Pie charts: legend selectable / segment click.
   * @param chart current chart instance
   * @param _datasetIndex dataset number in the chart
   * @param dataIndex chart series number
   * @param event keyboard event object
   */
  protected handleEnterOrSpaceKey(chart: CJ, _datasetIndex: number, dataIndex: number, event: CJEvent): void {
    const activeLabel = chart?.data?.labels?.[dataIndex];
    if (!activeLabel) {
      return;
    }

    if (this.chart.options.legend?.selectable) {
      const cjLegendItem: CJLegendItem = {
        text: activeLabel as string,
        index: dataIndex,
      };
      (this.chart.getPlugin(PluginId.segmentClickable) as SegmentClickablePlugin)?.setSelected(
        chart,
        event,
        cjLegendItem,
      );
    }
  }
}

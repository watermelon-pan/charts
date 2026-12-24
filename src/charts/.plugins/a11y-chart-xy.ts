import { ChartType, CJChartType } from '~enums';
import { ChartConfiguration } from '~types';
import type { CJ, CJEvent } from '~types/cj.types';
import { formatCategory } from '../../helpers';
import type { CategoryElements, XYChart, XYChartOptions, XYData } from '../xy';
import { CategorySegmentSelectablePlugin } from '../xy/category-segment-selectable.plugin';
import { A11yChartPlugin } from './a11y-chart';
import { PluginId } from './common';

/**
 * A11y chart plugin for XY-based charts (Bar, Column, Line, Area, Range, Streaming).
 * Handles category events, scrollable navigation, and bar segment selection.
 */
export class A11yXYChartPlugin extends A11yChartPlugin {
  /**
   * Initializes scrollable state for bar charts with maxLabels.
   */
  protected initChartSpecific(): void {
    if (this.chart.getType() === ChartType.Bar) {
      const options = this.chart.options as XYChartOptions;
      this.isScrollable = (options.categoryAxis?.maxLabels ?? 0) < (this.chart.api?.data.labels?.length ?? 0);
      this.maxLabels =
        typeof options.categoryAxis?.maxLabels === 'number' && options.categoryAxis?.type !== 'time'
          ? options.categoryAxis.maxLabels
          : 0;
    }
  }

  /**
   * Handles active element updates for XY charts: triggers category events
   * and provides screen reader text when tooltip is disabled.
   * @param cj current chart instance
   * @param _datasetIndex dataset number in the chart
   * @param dataIndex chart series number
   * @returns true if screen reader announcement was handled (tooltip disabled case)
   */
  protected onActiveElementUpdated(cj: CJ, _datasetIndex: number, dataIndex: number): boolean {
    const activeSeries = this.handleXYActiveChartElement(cj, dataIndex);
    if (this.chart.options.tooltip?.disabled && activeSeries) {
      this.screenReaderWithoutTooltip(activeSeries);
      cj.update();
      return true;
    }
    return false;
  }

  /**
   * Resets XY chart keyboard active state on blur.
   */
  protected onChartBlur(): void {
    const chart = this.chart as XYChart<XYData, XYChartOptions>;
    chart.isKeyboardActive = false;
  }

  /**
   * Handles Enter or Space key for XY charts: bar segment click or label selection.
   * @param chart current chart instance
   * @param datasetIndex dataset number in the chart
   * @param dataIndex chart series number
   * @param _event keyboard event object
   */
  protected handleEnterOrSpaceKey(chart: CJ, datasetIndex: number, dataIndex: number, _event: CJEvent): void {
    const activeLabel = chart?.data?.labels?.[dataIndex];
    if (!activeLabel) {
      return;
    }

    const config = chart.config as ChartConfiguration;
    if (config.type === CJChartType.Bar) {
      const chartOptions = this.chart.options as XYChartOptions;
      const segmentSelectablePlugin = this.chart.getPlugin(
        PluginId.segmentSelectable,
      ) as CategorySegmentSelectablePlugin;
      if (this.chart.getType() === ChartType.Bar && chartOptions.onSegmentClick) {
        segmentSelectablePlugin?.selectedSegmentClick({ datasetIndex, dataIndex });
      } else if (
        this.chart.getType() === ChartType.Bar &&
        (this.chart as XYChart<XYData, XYChartOptions>).isLabelSelectable()
      ) {
        segmentSelectablePlugin?.setSelectedLabel(activeLabel as string);
      }
    }
  }

  /**
   * Handles active point for XY chart types and triggers category events.
   * @param cj current chart instance
   * @param dataIndex chart series number
   * @returns category points data for the active point
   */
  private handleXYActiveChartElement(cj: CJ, dataIndex: number): CategoryElements | undefined {
    const chart = this.chart as XYChart<XYData, XYChartOptions>;

    const activeSeries = chart.getCategoryElements(dataIndex);
    if (activeSeries) {
      chart.triggerCategoryPointEvent(activeSeries);
      chart.isKeyboardActive = true;
    }
    return activeSeries;
  }

  /**
   * Provides screen reader text when tooltip is disabled.
   * @param categoryPoints category elements with values
   */
  private screenReaderWithoutTooltip(categoryPoints: CategoryElements): void {
    const chart = this.chart as XYChart<XYData, XYChartOptions>;
    const title = formatCategory(
      categoryPoints.category,
      chart.options.categoryAxis?.labelFormat || 'yyyy-MM-dd HH:mm:ss',
    );
    const lines = categoryPoints.elements
      .filter((s) => s.value != null)
      .map((s) => `${s.label}: ${s.value}`)
      .join(', ');
    const readerText = `${title}, ${lines}`;
    chart.read(readerText);
  }
}

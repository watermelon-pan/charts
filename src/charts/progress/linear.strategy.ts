import { CJChartType } from '~enums';
import { CJUnknownChartType, Padding } from '~types';
import { CJ, CJActiveElement, CJDataset, CJEvent, CJOptions, CJTooltipModel } from '~types/cj.types';
import { fillPadding } from '../../helpers';
import { IPlugin, PluginId } from '../.plugins';
import { TooltipItem } from '../tooltip';
import { ProgressLabelPlugin } from './progress-label.plugin';
import { ProgressStrategy } from './progress.strategy';
import {
  DEFAULT_BAR_THICKNESS,
  DEFAULT_BORDER_RADIUS,
  ProgressChartDataView,
  ProgressChartDataViewItem,
} from './progress.types';
import { ProgressSegmentClickablePlugin } from './segment-clickable.plugin';

/**
 * Linear progress rendering strategy.
 *
 * Renders progress data as horizontal bars where bar length represents
 * the percentage of completion. This is the default progress chart variant.
 */
export class LinearProgressStrategy extends ProgressStrategy<CJChartType.Bar> {
  /**
   * Returns the Chart.js chart type for linear progress: horizontal bar.
   */
  getChartType(): CJChartType.Bar {
    return CJChartType.Bar;
  }

  /**
   * Builds a single horizontal bar dataset from the progress data view.
   * @param dataView The transformed progress data items with colors assigned.
   */
  getDatasets(dataView: ProgressChartDataView): CJDataset<CJChartType.Bar, number[]>[] {
    const data = dataView.map((item) => item.percent);
    const chartBG = dataView.map((item) => item.backgroundColor ?? '');

    const dataset: CJDataset<CJChartType.Bar, number[]> = {
      data: data as number[],
      borderSkipped: false,
      borderRadius: this.chart.options.borderRadius ?? DEFAULT_BORDER_RADIUS,
      barPercentage: 1,
      categoryPercentage: 1,
      barThickness: this.chart.options.thickness ?? this.chart.options.barThickness ?? DEFAULT_BAR_THICKNESS,
      inflateAmount: 0,
      backgroundColor: chartBG,
    };
    return [dataset];
  }

  /**
   * Builds Chart.js options for the linear (horizontal bar) variant.
   */
  getChartOptions(): CJOptions<CJChartType.Bar> {
    const options: CJOptions<CJChartType.Bar> = {
      interaction: {
        mode: 'nearest',
        axis: 'y',
        intersect: false,
      },
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: false,
        },
      },
      layout: {
        padding: this.chart.options.padding,
      },
      indexAxis: 'y',
      scales: {
        x: {
          display: false,
          beginAtZero: true,
          max: 100,
        },
        y: {
          display: false,
          stacked: true,
        },
      },
    };

    if (this.chart.options.onSegmentClick) {
      options.onClick = (event: CJEvent, _elements: CJActiveElement[], chart: CJ) => {
        const points = chart.getElementsAtEventForMode(
          event.native as Event,
          'y',
          { intersect: false, axis: 'y' },
          true,
        );
        if (points?.length > 0) {
          const segmentPlugin = this.chart.getPlugin(PluginId.progressSegmentClickable) as
            | ProgressSegmentClickablePlugin
            | undefined;
          segmentPlugin?.selectedSegmentClick(
            {
              datasetIndex: points[0].datasetIndex,
              dataIndex: points[0].index,
            },
            event,
            chart,
          );
        }
      };
    }

    // Apply tooltip configuration
    this.applyTooltip(options);
    return options;
  }

  /**
   * Applies linear-specific tooltip configuration.
   * Uses 'nearest' mode with y-axis intersection.
   * @param chartOptions The Chart.js options to apply tooltip configuration to.
   */
  applyTooltip(chartOptions: CJOptions<CJChartType.Bar>): void {
    if (!chartOptions.plugins) {
      return;
    }
    if (!this.chart.options.tooltip?.disabled) {
      const tooltipConfig = this.createTooltip().toCJPlugin();
      chartOptions.plugins.tooltip = tooltipConfig;
    } else {
      chartOptions.plugins.tooltip = { enabled: false };
    }
  }

  /**
   * Calculates layout padding to vertically center linear progress bars.
   * @param cjChart The Chart.js instance.
   * @param dataView The transformed progress data items.
   */
  getLayoutPadding(cjChart: CJ, dataView: ProgressChartDataView): Padding | number {
    const optionPadding = fillPadding(this.chart.options.padding);
    const effectiveHeight = cjChart.height - optionPadding.top - optionPadding.bottom;
    const fontSize = this.chart.getCJFont().size || 13;
    // Calculate total height needed: (label height + bar height + spacing) per category, default spacing is equal to bar thickness
    const categoryHeight =
      fontSize +
      (this.chart.options.thickness ?? this.chart.options.barThickness ?? DEFAULT_BAR_THICKNESS) +
      (this.chart.options.maxSpacing ?? DEFAULT_BAR_THICKNESS) +
      4;
    const actualHeight = categoryHeight * dataView.length;
    // Center the chart vertically if there's extra space
    let padding = 0;
    if (actualHeight < effectiveHeight) {
      padding = (effectiveHeight - actualHeight) / 2;
    }

    return {
      top: optionPadding.top + padding,
      right: optionPadding.right,
      bottom: optionPadding.bottom + padding,
      left: optionPadding.left,
    };
  }

  /**
   * Returns the linear-specific plugins: label plugin and optional segment selectable.
   */
  setupPlugins(): IPlugin[] {
    const plugins: IPlugin[] = [];
    if (this.chart.options.onSegmentClick) {
      plugins.push(new ProgressSegmentClickablePlugin(this.chart));
    }
    plugins.push(new ProgressLabelPlugin(this.chart));
    return plugins;
  }

  /**
   * Extracts tooltip items for the linear variant (one dataset, dataIndex-based).
   * @param tooltip The Chart.js tooltip model.
   * @param dataView The transformed progress data items.
   */
  getTooltipItems(tooltip: CJTooltipModel<CJUnknownChartType>, dataView: ProgressChartDataView): TooltipItem[] {
    if (!tooltip.dataPoints?.length) {
      return [];
    }

    const tooltipItems: TooltipItem[] = [];
    const dataIndex = tooltip.dataPoints[0].dataIndex;
    const datasets = tooltip.chart.config.data.datasets ?? [];

    datasets.forEach((dataset, datasetIndex) => {
      const color = (dataset.backgroundColor as string[])[dataIndex] as string;
      const progressDataItem = dataView[dataIndex];

      const result: TooltipItem = {
        datasetIndex,
        dataIndex,
        backgroundColor: color,
        borderColor: color,
        category: progressDataItem.label ?? '',
        label: progressDataItem.label ?? '',
        percent: progressDataItem?.percent,
        value: progressDataItem?.value ?? 0,
        raw: progressDataItem as ProgressChartDataViewItem,
        active: tooltip.dataPoints.some(
          (dataPoint) => dataPoint.datasetIndex === datasetIndex && dataPoint.dataIndex === dataIndex,
        ),
      };
      tooltipItems.push(result);
    });

    return tooltipItems;
  }
}

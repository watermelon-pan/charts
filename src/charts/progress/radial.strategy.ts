import { CJChartType } from '~enums';
import { CJUnknownChartType, Padding } from '~types';
import { CJ, CJActiveElement, CJDataset, CJEvent, CJOptions, CJTooltipModel } from '~types/cj.types';
import { IPlugin, PluginId } from '../.plugins';
import { TooltipItem } from '../tooltip';
import { ProgressStrategy } from './progress.strategy';
import {
  DEFAULT_BORDER_RADIUS,
  DEFAULT_END_ANGLE,
  DEFAULT_MAX_ANGLE,
  DEFAULT_START_ANGLE,
  ProgressChartDataView,
} from './progress.types';
import { RadialTrackPlugin } from './radial-track.plugin';
import { ProgressSegmentClickablePlugin } from './segment-clickable.plugin';

/**
 * Radial progress rendering strategy.
 *
 * Renders progress data as concentric doughnut rings (Apple Watch activity ring style).
 * Each data item becomes a separate dataset (ring), with the unfilled portion
 * rendered as transparent so the track background shows through.
 *
 * A custom Chart.js inline plugin handles:
 * - Drawing full-circle track backgrounds behind each ring
 * - Enforcing explicit `barThickness` and `gap` via arc radius overrides
 */
export class RadialProgressStrategy extends ProgressStrategy<CJChartType.Pie> {
  private static readonly _radialRemainderKey = '__progress-radial-remainder__';

  /**
   * Normalizes a radial sweep angle to [0, 360], where 0 is treated as a full circle.
   */
  private normalizeSweepAngle(sweepAngle: number): number {
    const normalized = ((sweepAngle % DEFAULT_MAX_ANGLE) + DEFAULT_MAX_ANGLE) % DEFAULT_MAX_ANGLE;
    return normalized === 0 ? DEFAULT_MAX_ANGLE : normalized;
  }

  /**
   * Resolves start and end angles for radial rendering.
   */
  private getArcAngles(): { startAngle: number; endAngle: number } {
    const startAngle = this.chart.options.startAngle ?? DEFAULT_START_ANGLE;
    const endAngle = this.chart.options.endAngle ?? DEFAULT_END_ANGLE;
    return { startAngle, endAngle };
  }

  /**
   * Returns the resolved sweep angle in degrees.
   */
  private getCircumference(): number {
    const { startAngle, endAngle } = this.getArcAngles();
    return this.normalizeSweepAngle(endAngle - startAngle);
  }

  /**
   * Returns the Chart.js chart type for radial progress: doughnut.
   */
  getChartType(): CJChartType.Pie {
    return CJChartType.Pie;
  }

  /**
   * Builds one doughnut dataset per data item, producing concentric rings.
   *
   * Each dataset contains `[filledPercent, remainingPercent]` where the
   * filled portion uses the item's color and the remainder is transparent,
   * allowing the track circle (drawn by the inline plugin) to show through.
   *
   * @param dataView The transformed progress data items with colors assigned.
   */
  getDatasets(dataView: ProgressChartDataView): CJDataset<CJChartType.Pie, number[]>[] {
    const circumference = this.getCircumference();
    const isFullCircleArc = circumference >= DEFAULT_MAX_ANGLE;

    return dataView.map((item) => {
      const filledPercent = Math.min(item.percent, 100);
      const remainingPercent = 100 - filledPercent;
      const isFullCircle = filledPercent >= 100 && isFullCircleArc;
      return {
        label: item.label,
        data: isFullCircle ? [100] : [filledPercent, remainingPercent],
        backgroundColor: isFullCircle ? [item.backgroundColor ?? ''] : [item.backgroundColor ?? '', 'transparent'],
        borderWidth: 0,
        borderRadius: isFullCircle ? 0 : (this.chart.options.borderRadius ?? DEFAULT_BORDER_RADIUS),
      } as CJDataset<CJChartType.Pie, number[]>;
    });
  }

  /**
   * Builds Chart.js options for the radial (doughnut) variant.
   *
   * Sets `cutout` to the configured inner radius because ring geometry
   * (outer/inner radii) is controlled explicitly by the radial track plugin.
   */
  getChartOptions(): CJOptions<CJChartType.Pie> {
    const { startAngle } = this.getArcAngles();
    const options: CJOptions<CJChartType.Pie> = {
      rotation: startAngle,
      circumference: this.getCircumference(),
      responsive: true,
      maintainAspectRatio: true,
      aspectRatio: 1,
      plugins: {
        legend: {
          display: false,
        },
      },
      interaction: {
        mode: 'nearest',
      },
      layout: {
        padding: this.chart.options.padding ?? 0,
      },
    };

    if (this.chart.options.onSegmentClick) {
      options.onClick = (event: CJEvent, elements: CJActiveElement[], chart: CJ) => {
        const segmentPlugin = this.chart.getPlugin(PluginId.progressSegmentClickable) as
          | ProgressSegmentClickablePlugin
          | undefined;
        segmentPlugin?.handleClick(event, elements, chart);
      };
    }
    this.applyTooltip(options);
    return options;
  }

  /**
   * Applies radial-specific tooltip configuration.
   * Uses 'dataset' mode so hovering anywhere on a ring triggers the tooltip,
   * with a filter to exclude the transparent remainder (dataIndex !== 0).
   * @param chartOptions The Chart.js options to apply tooltip configuration to.
   */
  applyTooltip(chartOptions: CJOptions<CJChartType.Pie>): void {
    if (!chartOptions.plugins) {
      return;
    }
    if (!this.chart.options.tooltip?.disabled) {
      const tooltipConfig = this.createTooltip({
        _excludedKeys: [RadialProgressStrategy._radialRemainderKey],
      }).toCJPlugin();
      chartOptions.plugins.tooltip = tooltipConfig;
    } else {
      chartOptions.plugins.tooltip = { enabled: false };
    }
  }

  /**
   * Returns simple padding for radial layout (no vertical centering needed).
   * @param _cjChart The Chart.js instance (unused for radial).
   * @param _dataView The transformed progress data items (unused for radial).
   */
  getLayoutPadding(_cjChart: CJ, _dataView: ProgressChartDataView): Padding | number {
    return this.chart.options.padding ?? 0;
  }

  /**
   * Returns the radial-specific plugins: track plugin and optional segment selectable.
   */
  setupPlugins(): IPlugin[] {
    const plugins: IPlugin[] = [];
    plugins.push(new RadialTrackPlugin(this.chart));
    if (this.chart.options.onSegmentClick) {
      plugins.push(new ProgressSegmentClickablePlugin(this.chart));
    }
    return plugins;
  }

  /**
   * Returns labels for the radial chart.
   * @param dataView The transformed progress data items.
   */
  getLabels(_dataView: ProgressChartDataView): string[] {
    return [' ', RadialProgressStrategy._radialRemainderKey];
  }

  /**
   * Extracts tooltip items for the radial variant (one dataset per ring, datasetIndex-based).
   * @param tooltip The Chart.js tooltip model.
   * @param dataView The transformed progress data items.
   */
  getTooltipItems(tooltip: CJTooltipModel<CJUnknownChartType>, dataView: ProgressChartDataView): TooltipItem[] {
    if (!tooltip.dataPoints?.length) {
      return [];
    }

    const tooltipItems: TooltipItem[] = [];

    tooltip.dataPoints.forEach((dataPoint) => {
      const datasetIndex = dataPoint.datasetIndex;
      // dataIndex 0 = filled portion, 1 = transparent remainder. Only show filled.
      if (dataPoint.dataIndex !== 0) {
        return;
      }

      const progressDataItem = dataView[datasetIndex];
      if (!progressDataItem) {
        return;
      }

      const color = progressDataItem.backgroundColor ?? '';
      const result: TooltipItem = {
        datasetIndex,
        dataIndex: 0,
        backgroundColor: color,
        borderColor: color,
        category: progressDataItem.label ?? '',
        label: progressDataItem.label ?? '',
        percent: progressDataItem.percent,
        value: progressDataItem.value ?? 0,
        raw: progressDataItem,
        active: true,
      };
      tooltipItems.push(result);
    });

    return tooltipItems;
  }
}

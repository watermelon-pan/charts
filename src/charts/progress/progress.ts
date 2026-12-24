import { ChartType, KeyboardCode, ProgressVariant } from '~enums';
import { ChartConfiguration, CJUnknownChartType } from '~types';
import { CJChartConfiguration, CJTooltipModel } from '~types/cj.types';
import { mergeObjects } from '../../helpers';
import { Chart } from '../.internal';
import { A11yProgressChartPlugin, IPlugin } from '../.plugins';
import { TooltipContext, TooltipItem } from '../tooltip';
import { buildTooltipBody } from '../tooltip/tooltip.helper';
import { TooltipBodyItem } from '../tooltip/tooltip.types';
import { LinearProgressStrategy } from './linear.strategy';
import {
  ProgressChartData,
  ProgressChartDataView,
  ProgressChartDataViewItem,
  ProgressChartOptions,
} from './progress.types';
import { RadialProgressStrategy } from './radial.strategy';

type ActiveProgressStrategy = LinearProgressStrategy | RadialProgressStrategy;

/**
 * Progress chart implementation for completion status and progress metrics.
 *
 * Progress charts render values as horizontal bars or radial rings based on
 * `options.variant`. They normalize raw values and optional max values into
 * percentages, manage progress-specific tooltips, and emit segment click
 * events. Use this class through `ChartType.Progress` or
 * `<md-chart type="progress">`.
 */
export class ProgressChart extends Chart<ProgressChartData, ProgressChartOptions> {
  /**
   * Default configuration options for progress charts.
   * These values are used as fallbacks when specific options are not provided.
   */
  static defaultOptions: ProgressChartOptions = {
    variant: ProgressVariant.Linear,
    hideValue: false,
    legend: {
      display: false,
    },
    excludedKeyboardCodes: [KeyboardCode.ArrowLeft, KeyboardCode.ArrowRight],
    tooltip: {
      customHtml: (context?: TooltipContext) => {
        if (!context?.items?.length) {
          return '';
        }
        const bodyItems: TooltipBodyItem[] = context.items.map((item) => {
          const rawData = item.raw as ProgressChartDataViewItem | undefined;
          const fractionText = rawData?.max ? `${rawData.value} / ${rawData.max}` : '';
          const valueText = fractionText ? `${fractionText} (${item.percent}%)` : `${item.percent}%`;
          return {
            backgroundColor: item.backgroundColor ?? '',
            borderColor: item.borderColor,
            label: item.label,
            valueText,
          };
        });
        return buildTooltipBody(bodyItems);
      },
    },
  };

  /**
   * Transformed data view for rendering the progress chart.
   */
  private progressDataView: ProgressChartDataView = [];

  /**
   * Active rendering strategy (linear or radial), selected based on `options.variant`.
   */
  private strategy?: ActiveProgressStrategy;

  /**
   * Returns the current strategy, creating it lazily if needed.
   */
  private getStrategy(): ActiveProgressStrategy {
    if (!this.strategy) {
      this.strategy = this.createStrategy();
    }
    return this.strategy;
  }

  /**
   * Gets the current chart data view used for rendering.
   */
  get currentChartDataView(): ProgressChartDataView {
    return this.progressDataView;
  }

  protected getChartData(): void {
    let data: ProgressChartData = [];
    if (!this.data) {
      return;
    }

    try {
      this.progressDataView = [];

      if (this.data instanceof String) {
        data = JSON.parse(this.data as unknown as string) as ProgressChartData;
      } else {
        data = this.data;
      }

      if (data) {
        this.transformData(data);
      }
    } catch {
      throw new Error(`Chart data format incorrect.`);
    }
  }

  protected getConfiguration(): ChartConfiguration {
    // Reset strategy to pick up any option changes
    this.strategy?.destroyTooltip();

    this.getChartData();
    this.enrichDataWithColors();

    if (this.options.variant === ProgressVariant.Radial) {
      const radialStrategy = new RadialProgressStrategy(this);
      this.strategy = radialStrategy;
      return this.buildRadialConfiguration(radialStrategy);
    }

    const linearStrategy = new LinearProgressStrategy(this);
    this.strategy = linearStrategy;
    return this.buildLinearConfiguration(linearStrategy);
  }

  protected getDefaultOptions(): ProgressChartOptions {
    return mergeObjects(ProgressChart.defaultOptions);
  }

  protected setupPlugins(): IPlugin[] {
    return [new A11yProgressChartPlugin(this), ...this.getStrategy().setupPlugins()];
  }

  /**
   * Destroys the chart and cleans up the tooltip.
   */
  destroy(): void {
    this.strategy?.destroyTooltip();
    super.destroy();
  }

  /**
   * Returns the table data for the chart. Not implemented for progress charts.
   */
  getTableData(): never {
    throw new Error('getTableData is not supported for progress charts.');
  }

  /**
   * Returns the chart type for this chart.
   */
  getType(): ChartType {
    return ChartType.Progress;
  }

  /**
   * Whether this chart supports segment selection (click).
   */
  public isSegmentSelectable(): boolean {
    return !!this.options.onSegmentClick;
  }

  /**
   * Returns the tooltip items for the progress chart.
   * @param tooltip The tooltip model.
   */
  protected getTooltipItems(tooltip: CJTooltipModel<CJUnknownChartType>): TooltipItem[] {
    return this.getStrategy().getTooltipItems(tooltip, this.progressDataView);
  }

  /**
   * Creates the appropriate rendering strategy based on the `variant` option.
   */
  private createStrategy(): ActiveProgressStrategy {
    if (this.options.variant === ProgressVariant.Radial) {
      return new RadialProgressStrategy(this);
    }
    return new LinearProgressStrategy(this);
  }

  private buildLinearConfiguration(activeStrategy: LinearProgressStrategy): CJChartConfiguration<'bar', number[]> {
    const labels = activeStrategy.getLabels(this.progressDataView);
    const datasets = activeStrategy.getDatasets(this.progressDataView);
    const chartOptions = activeStrategy.getChartOptions();

    chartOptions.layout = {
      ...chartOptions.layout,
      padding: (ctx) => {
        return ctx.chart ? activeStrategy.getLayoutPadding(ctx.chart, this.progressDataView) : 0;
      },
    };

    return {
      type: activeStrategy.getChartType(),
      data: { labels, datasets },
      options: chartOptions,
      plugins: activeStrategy.getInlinePlugins(),
    };
  }

  private buildRadialConfiguration(activeStrategy: RadialProgressStrategy): CJChartConfiguration<'pie', number[]> {
    const labels = activeStrategy.getLabels(this.progressDataView);
    const datasets = activeStrategy.getDatasets(this.progressDataView);
    const chartOptions = activeStrategy.getChartOptions();

    return {
      type: activeStrategy.getChartType(),
      data: { labels, datasets },
      options: chartOptions,
      plugins: activeStrategy.getInlinePlugins(),
    };
  }

  /**
   * Transforms the source data into the ProgressChartDataView format.
   */
  private transformData(sourceData: ProgressChartData): void {
    if (!Array.isArray(sourceData)) {
      // Handle Record<string, number> - values are already percentages
      Object.entries(sourceData).forEach(([label, value]) => {
        const dataItem: ProgressChartDataViewItem = {
          label,
          value,
          percent: value as number,
        };
        this.progressDataView.push(dataItem);
      });
    } else {
      // Handle ProgressChartDataViewItem[] - calculate percentages
      sourceData.forEach((item) => {
        const percent = item.max ? (item.value / item.max) * 100 : item.value;
        const dataItem: ProgressChartDataViewItem = {
          ...item,
          percent: parseFloat(percent.toFixed(this.options.valuePrecision)),
        };
        this.progressDataView.push(dataItem);
      });
    }
  }

  private enrichDataWithColors(): void {
    const labels = this.progressDataView.map((item) => item.label);
    const chartBG = this.getColorsForKeys(labels);
    this.progressDataView.forEach((item, index) => {
      item.backgroundColor = chartBG[index];
    });
  }
}

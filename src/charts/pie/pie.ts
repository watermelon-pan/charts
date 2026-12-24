import { ChartType, Position } from '~enums';
import { ChartConfiguration, ChartDataView, CJUnknownChartType, GenericDataModel, LegendItem, TableData } from '~types';
import { CJ, CJColor, CJDataset, CJOptions, CJTooltipModel, CJType } from '~types/cj.types';
import { convertToCJType } from '../../core';
import { applyLegendMarkerStyle } from '../../helpers';
import { tableDataToJSON } from '../../helpers/data';
import { isNullOrUndefined, mergeObjects } from '../../helpers/utils';
import { Chart } from '../.internal';
import { A11yLegendPlugin, A11yPieChartPlugin, IPlugin, PluginId, SegmentClickablePlugin } from '../.plugins';
import { Tooltip, TooltipItem } from '../tooltip';
import { PieChartOptions, PieData } from './pie.types';

/**
 * PieChart renders a pie chart visualization, supporting various data formats and options.
 * Extends the base Chart class with pie-specific logic and rendering.
 * @template TData The data type for the pie chart.
 * @template TOptions The options type for the pie chart.
 */
export class PieChart<TData extends PieData, TOptions extends PieChartOptions> extends Chart<TData, TOptions> {
  private tooltip?: Tooltip<typeof this>;

  private get segmentClickablePlugin(): SegmentClickablePlugin | undefined {
    return this.getPlugin(PluginId.segmentClickable) as SegmentClickablePlugin;
  }

  /**
   * Destroys the chart and cleans up the tooltip.
   */
  destroy(): void {
    this.tooltip?.destroy();
    super.destroy();
  }

  /**
   * Returns the table data for the chart. Not implemented.
   */
  getTableData(): TableData {
    throw new Error('Method not implemented.');
  }

  /**
   * Returns the chart type for this chart.
   */
  getType(): ChartType {
    return ChartType.Pie;
  }

  /**
   * Returns the tooltip items for the pie chart.
   * @param tooltip The tooltip model.
   */
  protected getTooltipItems(tooltip: CJTooltipModel<CJUnknownChartType>): TooltipItem[] {
    const datasetIndex = tooltip.dataPoints[0].datasetIndex;
    const currentLabel = tooltip.title[0];
    const chart = tooltip.chart;
    const chartData = chart.config.data;
    const tooltipItems: TooltipItem[] = [];
    let sum = 0;
    const dataset = chartData.datasets[datasetIndex] as CJDataset<CJType, number[]>;
    const categories = chartData.labels ?? [];
    dataset.data.forEach((dataItem: number, dataIndex: number) => {
      const label = categories[dataIndex] as string;
      const color = (dataset.backgroundColor as string[])[dataIndex] as string;
      const value = dataItem;
      sum += value;
      tooltipItems.push({
        category: currentLabel,
        label,
        value,
        backgroundColor: color,
        borderColor: color,
        active: this.options.tooltip?.combineItems ? true : currentLabel === label,
        raw: value,
        hidden: this.hiddenDatasets.some((hiddenDataset) => hiddenDataset.label === label),
      });
    });
    if (sum !== 0) {
      tooltipItems.forEach((tooltipItem) => {
        if (!isNullOrUndefined(tooltipItem.value)) {
          tooltipItem.percent = (tooltipItem.value! * 100) / sum;
        }
      });
    }

    return tooltipItems;
  }

  static readonly defaults: PieChartOptions = {
    legend: {
      position: Position.Right,
    },
    tooltip: {
      useNative: false,
      showPercentage: false,
    },
  };

  protected chartData: ChartDataView = {
    category: {
      name: undefined,
      labels: undefined,
    },
    datasets: [],
  };

  private currentChartOptions: CJOptions | undefined;
  private hiddenDatasets: { label?: string; backgroundColor?: CJColor }[] = [];

  /**
   * Returns the chart configuration for rendering.
   */
  protected getConfiguration(): ChartConfiguration {
    let chartLabels: unknown[] = [];
    let chartDatasets: CJDataset<CJType, number[]>[] = [];
    this.getChartData();

    if (this.chartData) {
      chartLabels = this.chartData.category.labels ?? [];
      chartDatasets = this.getDatasets();
      this.currentChartOptions = this.getChartOptions();
    }

    const chartConfiguration: ChartConfiguration = {
      type: convertToCJType(ChartType.Pie),
      data: {
        labels: chartLabels,
        datasets: chartDatasets,
      },
      options: this.currentChartOptions,
    };
    if (this.segmentClickablePlugin) {
      this.segmentClickablePlugin?.setSegmentColors(
        chartDatasets.map((dataset) => dataset.backgroundColor as string | string[]),
      );
    }

    return chartConfiguration;
  }

  /**
   * Sets up plugins for the pie chart.
   */
  protected setupPlugins(): IPlugin[] {
    return [new A11yLegendPlugin(this), new A11yPieChartPlugin(this), new SegmentClickablePlugin(this)];
  }

  /**
   * Processes and sets the chart data for rendering.
   */
  protected getChartData(): void {
    let data: PieData = [];
    if (!this.data) {
      return;
    }

    try {
      if (this.data instanceof String) {
        data = JSON.parse(this.data as unknown as string) as PieData;
      } else {
        data = this.data;
      }

      if (data) {
        const genericData = this.transformGenericData(data);
        this.chartData = this.genericToDataView(genericData);
      }
    } catch {
      throw new Error(`Chart data format incorrect.`);
    }
  }

  /**
   * Returns the datasets for the pie chart.
   */
  private getDatasets(): CJDataset<CJType, number[]>[] {
    const chartDataset: CJDataset<CJType, number[]>[] = [];
    if (Array.isArray(this.chartData?.datasets)) {
      const chartBG = this.getColorsForKeys(this.chartData?.category?.labels as string[]);
      this.chartData?.datasets?.forEach((datasetItem) => {
        let dataset: CJDataset<CJType, number[]> = { data: [] };
        dataset = this.getChartDataset(datasetItem, chartBG);
        if (dataset) {
          chartDataset.push(dataset);
        }
      });
    }
    return chartDataset;
  }

  /**
   * Returns the chart options for the pie chart.
   */
  private getChartOptions(): CJOptions {
    this.options.legend = this.options.legend || {};
    this.options.legend.states = {
      setItemInactiveStyle: (legendItem): void => {
        return this.setItemInactiveStyle(legendItem);
      },
      setItemActiveStyle: (legendItem): void => {
        return this.setItemActiveStyle(legendItem);
      },
    };

    this.enableLegend();
    let options: CJOptions & { radius?: number | string } = {
      maintainAspectRatio: false,
      responsive: true,
      radius: this.options.outerRadius,
      onClick: (event, elements, chart) => {
        this.segmentClickablePlugin?.onClick(event, elements, chart);
      },
      plugins: {
        legend: this.legend?.getChartJSConfiguration({
          togglable: true,
          generateLabels: CJ.overrides.pie.plugins.legend.labels.generateLabels,
          overwriteLabels: (labels) => {
            labels.forEach((label) => {
              applyLegendMarkerStyle(label, this.options.legend?.markerStyle ?? 'rectRounded');
            });
            return labels;
          },
          onItemClick: (chart, legendItem) => {
            if (this.options.legend?.selectable) {
              chart.api?.update();
            } else {
              if (typeof legendItem.index !== 'undefined') {
                chart.api?.toggleDataVisibility(legendItem.index as number);
                chart.api?.update();
              }
            }
          },
        }),
      },
    };
    if (options.plugins) {
      if (!this.options.tooltip?.disabled) {
        this.tooltip = this.createTooltip();
        options.plugins.tooltip = this.tooltip.toCJPlugin();
      } else {
        options.plugins.tooltip = {
          enabled: false,
        };
      }
    }

    if (this.getType() !== ChartType.Pie) {
      options = this.afterOptionsCreated(options);
    }
    return options;
  }

  /**
   * Transforms generic pie data to a normalized data model.
   * @param sourceData The input pie data.
   * @returns The normalized generic data model.
   */
  private transformGenericData(sourceData: PieData): GenericDataModel {
    const result: GenericDataModel = {
      dataKey: this.options.dataKey,
      data: [],
    };

    if (!Array.isArray(sourceData)) {
      const data = [sourceData] as Record<string, string | number>[];
      result.dataKey = result.dataKey ?? '';
      result.data = data;
    } else if (typeof sourceData[0] === 'object' && !Array.isArray(sourceData[0])) {
      const data = sourceData as Record<string, string | number>[];
      result.dataKey = result.dataKey ?? '';
      result.data = data;
    } else if (Array.isArray(sourceData[0])) {
      const data = sourceData as unknown[][];
      result.dataKey = result.dataKey ?? '';
      result.data = tableDataToJSON(data);
    }
    return result;
  }

  /**
   * Converts a generic data model to a ChartDataView for rendering.
   * @param data The generic data model.
   * @returns The chart data view.
   */
  private genericToDataView(data: GenericDataModel): ChartDataView {
    const result: ChartDataView = {
      category: {
        name: '',
        labels: [],
      },
      datasets: [],
    };

    result.category.labels = Object.keys(data.data[0]).filter((key) => key !== data.dataKey);
    const seriesData = data.data.map((_data) => {
      return {
        label: data.dataKey ? (_data[data.dataKey] as string) : '',
        data: result.category.labels?.map((key) => _data[key as string]) as number[],
      };
    });

    result.datasets = seriesData;

    return result;
  }

  /**
   * Returns a chart dataset for a given series and background colors.
   * @param series The data series.
   * @param chartBG The background colors for the chart.
   */
  protected getChartDataset(
    series: {
      name?: string;
      data?: (number | null)[];
    },
    chartBG: string[],
  ): CJDataset<CJType, number[]> {
    const dataset: CJDataset<CJType, number[]> = { data: [] };
    dataset.data = Object.values(series.data ?? []) as number[];
    dataset.label = series.name;
    dataset.type = ChartType.Pie;
    dataset.backgroundColor = chartBG;
    dataset.borderWidth = this.getBorderWidth();
    return dataset;
  }

  /**
   * Returns the default options for the pie chart.
   */
  protected getDefaultOptions(): TOptions {
    return PieChart.defaults as TOptions;
  }

  /**
   * Hook for modifying options after creation. Returns the options unchanged by default.
   * @param options The chart options.
   * @returns The (possibly modified) chart options.
   */
  protected afterOptionsCreated(options: CJOptions): CJOptions {
    return options;
  }

  /**
   * Sets the inactive style for a legend item on the pie chart.
   * @param legend The legend item to style as inactive.
   */
  private setItemInactiveStyle(legend: LegendItem): void {
    const datasets = this.api?.data.datasets;
    if (!datasets) {
      return;
    }
    const index = legend.index ?? -1;
    if (index < 0) {
      return;
    }
    if (
      !datasets[0] ||
      this.hiddenDatasets.some((hiddenDataset: { label?: string }) => hiddenDataset.label === legend.text)
    ) {
      return;
    }
    this.hiddenDatasets.push({
      label: legend.text,
      backgroundColor: (datasets[0].backgroundColor as CJColor[])[index],
    });
    datasets.map((dataset) => {
      (dataset.backgroundColor as CJColor[]).splice(index, 1, this.getCurrentTheme().inactiveTextColor);
      dataset.borderWidth = this.getBorderWidth();
    });
  }

  /**
   * Sets the active style for a legend item on the pie chart.
   * @param legend The legend item to style as active.
   */
  private setItemActiveStyle(legend: LegendItem): void {
    const datasets = this.api?.data.datasets;
    if (!datasets) {
      return;
    }
    const index = legend.index ?? -1;
    if (index < 0) {
      return;
    }
    const hiddenDataset = this.hiddenDatasets.find((dataset) => dataset.label === legend.text);
    if (hiddenDataset?.backgroundColor) {
      const backgroundColor = hiddenDataset.backgroundColor;
      this.hiddenDatasets = this.hiddenDatasets.filter((dataset) => dataset.label !== legend.text);
      datasets.map((dataset) => {
        (dataset.backgroundColor as CJColor[]).splice(index, 1, backgroundColor);
        dataset.borderWidth = this.getBorderWidth();
      });
    }
  }

  /**
   * Creates a tooltip instance for the pie chart.
   * @returns The tooltip instance.
   */
  private createTooltip(): Tooltip<typeof this> {
    return new Tooltip(
      this,
      mergeObjects(
        {
          title: (title: string) => {
            return this.options.tooltip?.combineItems ? '' : title;
          },
        },
        this.options.tooltip || {},
      ),
    );
  }

  /**
   * Returns the border width for the pie chart segments.
   * @returns The border width.
   */
  private getBorderWidth(): number {
    if (
      this.chartData.category.labels?.length === 1 ||
      (this.chartData.category.labels?.length &&
        this.chartData.category.labels?.length - this.hiddenDatasets.length === 1)
    ) {
      return 0;
    }
    return 1;
  }
}

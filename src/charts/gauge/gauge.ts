import { ChartType } from '~enums';
import { ChartConfiguration, ChartData, TableData } from '~types';
import { CJDataset, CJOptions, CJType } from '~types/cj.types';
import { convertToCJType } from '../../core';
import { tableDataToJSON } from '../../helpers/data';
import { Chart } from '../.internal';
import { A11yBaseChartPlugin, IPlugin } from '../.plugins';
import { TooltipItem } from '../tooltip';
import { DataView, GaugeData, GaugeDataModel, GaugeOptions } from './gauge.type';

/**
 * Gauge chart implementation for showing one value against labeled scale bands.
 *
 * Gauge charts normalize scale data into pie-style arc segments and render the
 * current value with a custom pointer plugin. Use this class through
 * `ChartType.Gauge` or `<md-chart type="gauge">`.
 */
export class GaugeChart extends Chart<GaugeData, GaugeOptions> {
  /**
   * Returns the chart type for this chart.
   */
  getType() {
    return ChartType.Gauge;
  }
  /**
   * Default options for the gauge chart.
   */
  static readonly defaults: GaugeOptions = {
    legend: {
      display: false,
    },
    innerRadius: '90%',
    padding: {
      left: 30,
      right: 30,
    },
  };

  private chartColors: string[] = [];
  private chartData: DataView = {
    category: {
      name: undefined,
      labels: undefined,
    },
    series: [],
    value: 0,
  };

  /**
   * Returns the table data for the chart. Not implemented.
   */
  getTableData(): TableData {
    throw new Error('Method not implemented.');
  }

  /**
   * Returns the tooltip items for the chart. Not implemented.
   */
  protected getTooltipItems(): TooltipItem[] {
    throw new Error('Method not implemented.');
  }

  /**
   * Returns the default options for the gauge chart.
   */
  protected getDefaultOptions(): GaugeOptions {
    return GaugeChart.defaults;
  }

  /**
   * Returns the chart configuration for rendering.
   */
  protected getConfiguration(): ChartConfiguration {
    let chartLabels: unknown[] = [];
    let chartDatasets: CJDataset<CJType, number[]>[] = [];
    this.getChartData();
    if (this.chartData && this.chartData.category.labels) {
      chartLabels = this.chartData.category.labels ?? [];
      chartDatasets = this.getDatasets();
    }

    return {
      type: ChartType.Pie,
      data: {
        labels: chartLabels,
        datasets: chartDatasets,
      },
      options: this.getChartOptions(),
      plugins: [this.createPointerNeedle()],
    };
  }

  /**
   * Sets up plugins for the gauge chart.
   */
  protected setupPlugins(): IPlugin[] {
    return [new A11yBaseChartPlugin(this)];
  }

  /**
   * Processes and sets the chart data for rendering.
   */
  private getChartData(): void {
    if (!this.data) {
      return;
    }
    const { scales, value } = this.convertToData();
    if (scales.length > 0) {
      const genericData = this.transformGenericData(scales);
      this.chartData = this.convertToDataView(genericData, value);
    }
  }

  /**
   * Returns the datasets for the gauge chart.
   */
  private getDatasets(): CJDataset<CJType, number[]>[] {
    const chartDataset: CJDataset<CJType, number[]>[] = [];
    if (Array.isArray(this.chartData?.series)) {
      let colorKeys: string[] = [];
      if (this.chartData?.category?.labels?.length) {
        colorKeys = this.chartData.category.labels as string[];
      } else if (this.chartData?.series?.[0]?.data) {
        colorKeys = new Array(this.chartData.series[0].data.length).fill('');
      }
      this.chartColors = this.getColorsForKeys(colorKeys);
      this.chartData?.series?.forEach((series) => {
        const dataset: CJDataset<CJType, number[]> = this.getChartDataset(series);
        if (dataset) {
          chartDataset.push(dataset);
        }
      });
    }
    return chartDataset;
  }

  /**
   * Returns the chart options for the gauge chart.
   */
  private getChartOptions(): CJOptions {
    return {
      plugins: {
        legend: {
          display: this.options.legend?.display,
        },
      },
      layout: {
        padding: this.options.padding,
      },
      responsive: true,
      aspectRatio: 1.6,
      circumference: 180,
      rotation: 270,
      cutout: this.options.innerRadius,
    } as CJOptions;
  }

  /**
   * Returns a chart dataset for a given series.
   */
  private getChartDataset(series: { name?: string; data?: number[] }): CJDataset<CJType, number[]> {
    return {
      data: Object.values(series.data ?? []) as number[],
      label: series.name,
      type: convertToCJType(ChartType.Gauge),
      backgroundColor: this.chartColors,
    };
  }

  /**
   * Converts the input data to GaugeData format.
   */
  private convertToData(): GaugeData {
    let data: GaugeData = {
      scales: [],
      value: 0,
    };
    if (this.data instanceof Array) {
      data = {
        scales: this.data[0].scales ? [this.data[0].scales] : [],
        value: this.data[0].value || 0,
      };
    } else if (typeof this.data === 'object') {
      data = {
        scales: this.data.scales ? [this.data.scales] : [],
        value: this.data.value || 0,
      };
    }
    return data;
  }

  /**
   * Transforms generic chart data to GaugeDataModel.
   */
  private transformGenericData(sourceData: ChartData): GaugeDataModel {
    const result: GaugeDataModel = {
      data: [],
    };
    if (sourceData.length > 1 && Array.isArray(sourceData[0])) {
      const data = sourceData as unknown[][];
      result.data = tableDataToJSON(data);
    } else if (typeof sourceData[0] === 'object') {
      const data = sourceData as Record<string, string | number>[];
      result.data = data;
    }
    return result;
  }

  /**
   * Converts GaugeDataModel and value to DataView format for rendering.
   */
  private convertToDataView(data: GaugeDataModel, value: number): DataView {
    const result: DataView = {
      category: {
        name: '',
        labels: [],
      },
      series: [],
      value,
    };
    result.category.labels = Array.isArray(data.data[0]) ? [] : Object.keys(data.data[0]);
    const seriesData = data.data.map((_data) => {
      return {
        name: '',
        data: Array.isArray(data.data[0])
          ? data.data[0]
          : (result.category.labels?.map((key) => _data[key as string]) as number[]),
      };
    });

    result.series = seriesData;
    return result;
  }

  /**
   * Creates the pointer needle plugin for the gauge chart.
   */
  private createPointerNeedle() {
    return {
      id: 'gaugeNeedle',
      // eslint-disable-next-line
      afterDatasetDraw: (chart: any, args: any) => {
        const {
          ctx,
          chartArea: { left, right },
        } = chart;
        const dataTotal = args.meta.total;
        const chartValue = this.chartData.value;
        const averageValue = dataTotal / 2;
        const angle = Math.PI + (1 / dataTotal) * chartValue * Math.PI;

        const cx = chart.getDatasetMeta(0).data[0].x;
        const cy = chart.getDatasetMeta(0).data[0].y;
        const fontColor = this.getCurrentTheme()?.textColorPrimary;
        const fontFamily = this.options.font?.family;
        const averageY = chart.height - cy - 6;
        ctx.save();

        // Needle
        ctx.translate(cx, cy);
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.moveTo(0, -2);
        ctx.lineTo(cy - 80, 0);
        ctx.lineTo(0, 2);
        ctx.fillStyle = this.getCurrentTheme()?.textColorPrimary;
        ctx.fill();

        // Needle dot
        ctx.translate(-cx, -cy);
        ctx.arc(cx, cy, 5, 0, 10);
        ctx.fill();
        ctx.restore();

        // Font
        ctx.font = `16px ${fontFamily}`;
        ctx.fillStyle = fontColor;
        ctx.textAlign = 'center';
        ctx.fillText(chartValue.toString(), cx, cy + 20);
        ctx.textAlign = 'center';
        ctx.fillText(averageValue.toString(), cx, averageY);
        ctx.textAlign = 'left';
        ctx.fillText('0', left - 20, cy);
        ctx.textAlign = 'right';
        ctx.fillText(dataTotal.toString(), right + 30, cy);
        ctx.restore();
      },
    };
  }
}

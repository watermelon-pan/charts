import { convertToCJType, isLineChart } from 'src/core';
import { setActiveElements } from 'src/helpers';
import { ChartType, CJChartType } from '~enums';
import { ChartDataView, TableData } from '~types';
import { CJActiveElement, CJDataset, CJOptions, CJType } from '~types/cj.types';
import { LineSeriesOptions, LineSeriesStyleOptions } from '../line/line.types';
import { SeriesOptions, SeriesStyleOptions, XYChart } from '../xy';
import { StreamingChartOptions, StreamingData } from './streaming.types';

/**
 * Streaming chart implementation for appending XY data over time.
 *
 * Streaming charts reuse XY chart rendering and can pull data with
 * `intervalCallback` or receive externally pushed data through `pushData()`.
 * Use this class through `ChartType.Streaming` or `<md-chart type="streaming">`.
 */
export class StreamingChart extends XYChart<StreamingData, StreamingChartOptions> {
  private intervalId: ReturnType<typeof setInterval> | undefined;
  private latestActiveIndex: number = -1;
  private defaultMaxLabels = 20;

  getType(): ChartType {
    return ChartType.Streaming;
  }
  getTableData(): TableData {
    throw new Error('Method not implemented.');
  }

  protected init(): void {
    super.init();
    if (this.options.interval && typeof this.options.intervalCallback === 'function') {
      this.intervalId = setInterval(() => {
        const result = this.options.intervalCallback?.();
        if (result) {
          this.pushData(result);
        }
      }, this.options.interval * 1000);
    }
  }

  destroy(): void {
    super.destroy();
    if (this.intervalId) {
      clearInterval(this.intervalId);
    }
  }

  /**
   * Appends new data to the active Chart.js datasets and labels.
   *
   * The incoming data is normalized through the standard XY data pipeline before
   * old labels are trimmed and active hover state is restored.
   *
   * @param pushData - New table or JSON rows to append to the streaming chart.
   */
  pushData(pushData: StreamingData) {
    const chartData = this.getChartData(pushData);
    if (this.api && chartData) {
      if (this.api.getActiveElements().length > 0) {
        this.latestActiveIndex = this.api.getActiveElements()[0].index;
      }
      this.handleMissingDatasetsData(chartData);
      this.handelDatesetData(chartData);
      this.handelChartLabels(chartData);
      this.handelInvalidDataset();
      this.update();

      const index = this.getActiveIndex();
      this.handleActiveEle(index);
      if (this.isMouseleave && !this.isKeyboardActive) {
        this.triggerActivePointEvent(index);
      }
    }
  }

  protected afterOptionsCreated(options: CJOptions): CJOptions {
    options.interaction = { ...options.interaction, mode: 'index' };
    return options;
  }

  protected afterDatasetCreated(
    dataset: CJDataset<CJType, number[]>,
    _options?: { styleOptions?: SeriesStyleOptions; seriesOptions?: SeriesOptions; color?: string; index?: number },
  ): CJDataset<CJType, number[]> {
    super.afterDatasetCreated(dataset, _options);
    const { styleOptions, seriesOptions } = _options || {};
    if (dataset.type === CJChartType.Line) {
      dataset.pointRadius =
        (styleOptions as LineSeriesStyleOptions)?.pointRadius ?? (seriesOptions as LineSeriesOptions)?.pointRadius ?? 0;
    }
    return dataset;
  }

  protected onItemHover(elements: CJActiveElement[]) {
    if (elements.length) {
      const chart = this.api;
      const hoveredIndex = elements[0].index;
      const category = chart?.data?.labels?.[hoveredIndex] as string;
      this.isMouseleave = false;
      setActiveElements(chart, hoveredIndex);

      if (category === this.lastHoveredCategory) {
        return;
      }
      this.lastHoveredCategory = category;
      this.triggerActivePointEvent(hoveredIndex);
    }
  }

  protected afterRender(): void {
    super.afterRender();
    if (this.api?.data.labels?.length === 1) {
      this.activeSingleCategorySeries();
    }
  }

  private handleMissingDatasetsData(chartData: ChartDataView): void {
    this.api?.data.datasets.forEach((dataset) => {
      if (!chartData.datasets.some((datasetData) => dataset.label === datasetData.label)) {
        const labelsLength = this.api?.data?.labels?.length || 0;
        const spliceIndex = labelsLength - (this.options?.categoryAxis?.maxLabels || this.defaultMaxLabels) + 1;
        if (chartData.category.labels?.length) {
          const datasetData = new Array(chartData.category.labels?.length).fill(null);
          dataset.data.push(...datasetData);
          dataset.data.splice(0, spliceIndex);
        }
      }
    });
    this.api?.setActiveElements([]);
    this.update();
  }
  private handelDatesetData(chartData: ChartDataView): void {
    chartData.datasets.forEach((chartDataset) => {
      const label = chartDataset.label;
      const dataset = this.api?.data.datasets.find((dataset) => {
        return label === dataset.label;
      });
      if (dataset) {
        const spliceIndex = dataset.data.length - (this.options?.categoryAxis?.maxLabels || this.defaultMaxLabels) + 1;
        dataset.data.splice(0, spliceIndex);
        dataset.data.push(...(chartDataset.data || []));
      } else {
        const labelsLength = this.api?.data?.labels?.length;
        let datasetData = new Array(labelsLength).fill(null);
        datasetData = datasetData.concat(chartDataset.data || []);
        const colors = this.getColorsForKeys([chartDataset.label]);
        this.colorList = this.colorList.concat(colors);
        const newDataset = this.createChartDataset(chartDataset, this.colorList, this.colorList.length - 1);
        newDataset.data = datasetData;
        this.api?.data.datasets.push(newDataset);
        chartDataset.data = datasetData;
      }
    });
  }

  private handelChartLabels(chartData: ChartDataView): void {
    if (this.api?.data?.labels?.length) {
      const spliceIndex =
        this.api.data.labels.length - (this.options?.categoryAxis?.maxLabels || this.defaultMaxLabels) + 1;
      this.api?.data?.labels?.splice(0, spliceIndex);
      if (spliceIndex === 1) {
        this.latestActiveIndex = this.latestActiveIndex - 1;
      }
    }
    this.api?.data.labels?.push(...(chartData.category.labels || []));
  }

  private handelInvalidDataset() {
    const indicesToRemove: number[] = [];
    this.api?.data.datasets.forEach((dataset, index) => {
      if (dataset.data.every((data) => data === null)) {
        indicesToRemove.push(index);
      }
    });
    for (let i = indicesToRemove.length - 1; i >= 0; i--) {
      this.api?.data.datasets.splice(indicesToRemove[i], 1);
    }
  }

  private getActiveIndex(): number {
    if (this.isKeyboardActive) {
      return this.latestActiveIndex;
    }
    return this.api?.data.labels?.length ? this.api.data.labels.length - 1 : 0;
  }

  private handleActiveEle(activeIndex: number): void {
    if (!this.isMouseleave) {
      return;
    }

    this.api?.setActiveElements([]);
    setActiveElements(this.api, activeIndex, undefined, true);
  }

  private triggerActivePointEvent(categoryIndex: number): void {
    const categoryPoints = this.getCategoryElements(categoryIndex);
    if (categoryPoints) {
      this.triggerCategoryPointEvent(categoryPoints);
    }
  }

  private activeSingleCategorySeries() {
    if (isLineChart(convertToCJType(this.getType()))) {
      setTimeout(() => {
        const index = this.getActiveIndex();
        this.handleActiveEle(index);
        this.triggerActivePointEvent(index);
      }, 100);
    }
  }
}

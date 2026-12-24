import { ChartEventType, ChartType } from '~enums';
import { ChartEvent, EventContext, LegendItem } from '~types';
import { CJ, CJActiveElement, CJEvent, CJLegendItem } from '~types/cj.types';

import { isPieChart, isXYChart } from '../../core/utils';
import { deepClone, fadeColor } from '../../helpers';
import { PluginId } from './common';
import { Plugin } from './plugin';
import { CJPluginWithoutId } from './types';

interface DatasetWithColors {
  backgroundColor?: unknown;
  borderColor?: unknown;
  data: unknown[];
}
/**
 * Plugin for handling segment selection and click events in charts.
 * Extends the base Plugin class.
 */
export class SegmentClickablePlugin extends Plugin {
  public selectedSegment: LegendItem[] = [];

  private originBackgroundColors: (string | string[])[] = [];
  private originBorderColors?: (string | string[])[] = [];

  id(): PluginId {
    return PluginId.segmentClickable;
  }

  public setSegmentColors(backgroundColors: (string | string[])[], borderColors?: (string | string[])[]): void {
    this.originBackgroundColors = backgroundColors;
    this.originBorderColors = borderColors;
  }

  public onClick(cjEvent: CJEvent, elements: CJActiveElement[], chart: CJ): void {
    if (!elements || !elements.length || !this.chart.options.legend?.selectable) return;
    const clickedSeriesIndex: number[] = elements.map((element: CJActiveElement) => element.index);
    const cjLegendItem: CJLegendItem = {
      text: (chart.data.labels && chart.data.labels[clickedSeriesIndex[0]]) as string,
      index: clickedSeriesIndex[0],
    };
    this.setSelected(chart, cjEvent, cjLegendItem);
  }

  public setSelected(chart: CJ, cjEvent: CJEvent, cjLegendItem: CJLegendItem): void {
    if (chart.legend?.options.onClick) {
      chart.legend.options.onClick.call(chart.legend, cjEvent, cjLegendItem, chart.legend);
    }

    const eventContext: EventContext<LegendItem[]> = {
      chart: this.chart,
      data: this.selectedSegment,
      event: cjEvent,
    };
    const evt = new ChartEvent(ChartEventType.SegmentItemClick, eventContext);
    this.chart.dispatchEvent(evt);
  }

  public setSegmentStatus(manualTrigger = false): void {
    this.selectedSegment = deepClone(this.chart.legend?.selectedItems as LegendItem[]);
    if (this.selectedSegment.length === 0) {
      this.chart.api?.data.datasets.forEach((dataset, index) => {
        this.resetBackgroundColor(dataset, index);
        this.resetBorderColor(dataset, index);
      });
    }
    if (!this.chart.api?.data.datasets || this.chart.api.data.datasets.length === 0) {
      return;
    }

    if (manualTrigger) {
      this.chart.api?.update();
    }
  }

  private resetBackgroundColor(dataset: DatasetWithColors, index: number): void {
    if (!this.originBackgroundColors) {
      return;
    }

    const backgroundColor = this.originBackgroundColors[index];
    if (this.isPieChart()) {
      dataset.backgroundColor = backgroundColor;
    } else {
      dataset.backgroundColor = dataset.data.map(() => backgroundColor);
    }
  }

  private resetBorderColor(dataset: DatasetWithColors, index: number): void {
    if (!this.originBorderColors) {
      return;
    }

    const borderColor = this.originBorderColors[index];
    if (this.isPieChart()) {
      dataset.borderColor = borderColor;
    } else {
      dataset.borderColor = dataset.data.map(() => borderColor);
    }
  }

  private updateSegmentColors(chart: CJ): void {
    const data = chart.config.data;
    if (!data?.datasets?.length || this.selectedSegment.length === 0 || this.originBackgroundColors.length === 0) {
      return;
    }
    data.datasets.forEach((dataset, datasetIndex) => {
      const metaData = chart.getDatasetMeta(datasetIndex);
      const originBackgroundColor = this.originBackgroundColors[datasetIndex];
      if (!originBackgroundColor || originBackgroundColor.length === 0) {
        return;
      }

      if (isPieChart(metaData.type)) {
        if (typeof originBackgroundColor !== 'string') {
          const result = originBackgroundColor.map((color: string, index: number) => {
            if (this.selectedSegment?.some((selected: LegendItem) => selected.index === index)) {
              return color;
            } else {
              return fadeColor(color) as string | undefined;
            }
          });
          dataset.backgroundColor = result;
        }
      } else if (isXYChart(metaData.type)) {
        const isSegmentSelected = this.selectedSegment?.some(
          (selected: LegendItem) => selected.text === metaData.label,
        );

        if (originBackgroundColor) {
          dataset.backgroundColor = dataset.data.map(() =>
            isSegmentSelected ? originBackgroundColor : fadeColor(originBackgroundColor),
          ) as [];
        }
        if (this.originBorderColors) {
          const originBorderColor = this.originBorderColors[datasetIndex];
          dataset.borderColor = dataset.data.map(() =>
            isSegmentSelected ? originBorderColor : fadeColor(originBorderColor),
          ) as [];
        }
      }
    });
  }

  private isPieChart = () => {
    return [ChartType.Pie, ChartType.Donut].includes(this.chart.getType());
  };

  public getCJPlugin(): CJPluginWithoutId {
    return {
      beforeUpdate: (chart: CJ): void => {
        this.updateSegmentColors(chart);
      },
    };
  }
}

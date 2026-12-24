import { ChartEventType, ChartType, CommonEvent } from '~enums';
import { ChartEvent, EventContext, SegmentClickEvent } from '~types';
import type { CJ, CJEvent } from '~types/cj.types';
import { fadeColor, padToArray } from '../../helpers';
import { PluginId } from '../.plugins/common';
import { Plugin } from '../.plugins/plugin';
import { CJPluginWithoutId } from '../.plugins/types';
import type { BarChart } from '../bar';
import type {
  SegmentSelectableOptions,
  SegmentSelectionState,
  SelectedSegmentOptions,
  SeriesElement,
  XYChartOptions,
} from './xy.types';
import { ScaleKeys } from './xy.types';

/**
 * Plugin for enabling selectable segments in category charts (e.g., bar charts).
 * Handles selection logic, color changes, and event dispatching for segment/category selection.
 */
export class CategorySegmentSelectablePlugin extends Plugin {
  private datasetColors: (number | string)[][] = [];
  private selectedDatasetIndexs: {
    [key: string]: number[];
  } = {};
  private selectedLabelColors: {
    [key: string]: string[];
  } = {};
  private activeCategory = '';
  private activeLegend = '';
  private actived = false;
  private selectedSegments: {
    [key: string]: string[];
  } = {};

  public segmentCategories: string[] = [];
  public segmentSeries: string[] = [];
  public selectedCategories: string[] = [];

  id(): PluginId {
    return PluginId.segmentSelectable;
  }

  public getCJPlugin(): CJPluginWithoutId {
    return {
      afterRender: (cj: CJ) => {
        this.setDatasetColors(cj);
      },
      afterEvent: (
        chart: CJ,
        e: {
          event: CJEvent;
          replay: boolean;
          changed?: boolean | undefined;
          cancelable: false;
          inChartArea: boolean;
        },
      ) => {
        if (
          e.event.type === CommonEvent.Click &&
          this.chart.getType() === ChartType.Bar &&
          (this.chart as BarChart).isLabelSelectable()
        ) {
          this.selectedLabelClick(e.event);
        }
      },
    };
  }

  public selectedLabelClick(e: CJEvent, isBarClick = false): void {
    const { type, x, y } = e;
    const isClickableArea = type === 'click' && typeof x === 'number' && typeof y === 'number';
    if (isClickableArea) {
      const labels = this.chart.api?.data.labels;
      const isHorizontal = this.chart.api?.options.indexAxis === 'y';
      const xScale = Object.values(this.chart.api?.scales || {}).find(
        (scale) => scale.id === (isHorizontal ? ScaleKeys.ValueAxis : ScaleKeys.CategoryAxis),
      );
      const yScale = Object.values(this.chart.api?.scales || {}).find(
        (scale) => scale.id === (isHorizontal ? ScaleKeys.CategoryAxis : ScaleKeys.ValueAxis),
      );
      if (!xScale || !yScale || !labels) {
        return;
      }
      const baseXPixel = xScale.getBasePixel();
      const baseYPixel = yScale.getBasePixel();
      if ((isHorizontal && y < baseYPixel && x < baseXPixel) || (!isHorizontal && y > baseYPixel) || isBarClick) {
        const labelIndex = isHorizontal ? yScale.getValueForPixel(y) : xScale.getValueForPixel(x);
        const baseValue = isHorizontal ? yScale.getBaseValue() : xScale.getBaseValue();
        if (labelIndex != undefined && labelIndex >= 0 && labelIndex >= baseValue) {
          const activeLabel = labels[labelIndex] as string;
          this.setSelectedLabel(activeLabel);
        }
      }
    }
  }

  public selectedSegmentClick(point: SeriesElement): void {
    if (!this.chart.api?.data.labels) {
      return;
    }
    this.setDatasetColors(this.chart.api);
    this.setSegmentSelected(point);
  }

  public changeSegmentSelectedItems(selectedSegments?: SelectedSegmentOptions[]): void {
    if (selectedSegments && selectedSegments.length > 0) {
      selectedSegments.forEach((segment: SelectedSegmentOptions) => {
        const dataIndex = this.chart.api?.data.labels?.findIndex((label) => label === segment.category) ?? -1;
        if (dataIndex !== -1) {
          segment.series.forEach((series: string) => {
            const datasetIndex = this.chart.api?.data.datasets.findIndex((dataset) => dataset.label === series) ?? -1;
            if (datasetIndex !== -1) {
              this.setSelectedDatasetIndexs(datasetIndex, dataIndex);
            }
          });
        }
      });
      this.segmentCategories = Array.from(new Set(selectedSegments.map((item) => item.category)));
      this.segmentSeries = Array.from(new Set(selectedSegments.flatMap((item) => item.series)));
    }

    if (selectedSegments?.length === 0 || this.segmentSeries?.length === 0 || this.segmentCategories?.length === 0) {
      this.clearSelectedDatasetIndexes();
      return;
    }

    if (this.chart.api) {
      this.setDatasetColors(this.chart.api);
    }

    this.changeSelectedSeriesColors();
  }

  public clearSelectedDatasetIndexes(): void {
    this.selectedDatasetIndexs = {};
    this.segmentCategories = [];
    this.segmentSeries = [];
    this.selectedSegments = {};
    this.chart.api?.data.datasets.forEach((dataset, datasetIndex: number) => {
      const currentDatasetColors = this.datasetColors[datasetIndex] as string[];
      if (currentDatasetColors) {
        dataset.backgroundColor = currentDatasetColors;
      }
    });
  }

  public changeSelectedLabels(labels: string[]): void {
    this.selectedCategories = labels;
    if (this.chart.api) {
      this.setSelectedLabels();
    }
  }

  public setSelectedLabel(activeLabel: string): void {
    const index = this.selectedCategories.findIndex((item) => item === activeLabel);
    if (index === -1) {
      this.selectedCategories.push(activeLabel as string);
    } else {
      this.selectedCategories.splice(index, 1);
    }

    const { labelSelectable, onLabelClick } = this.getSegmentSelectableOptions() || {};
    if (labelSelectable || typeof onLabelClick === 'function') {
      if (labelSelectable) {
        this.setSelectedLabels();
      }
      if (typeof onLabelClick === 'function') {
        onLabelClick(activeLabel, this.selectedCategories);
      }

      const eventContext: EventContext<{ label: string | undefined; selectedLabels?: string[] }> = {
        chart: this.chart,
        data: { label: activeLabel, selectedLabels: this.selectedCategories },
        event: event,
      };
      this.chart.dispatchEvent(new ChartEvent(ChartEventType.CategoryLabelClick, eventContext));
    }
  }

  private setSegmentSelected(point: SeriesElement): void {
    this.setSelectedDatasetIndexs(point.datasetIndex, point.dataIndex);
    this.changeSelectedValues();
    this.changeSelectedSeriesColors();
  }

  private setSelectedLabels() {
    const colorsStatus = this.chart.api?.data.labels?.map((label) => {
      return this.selectedCategories.indexOf(label as string) >= 0;
    });
    if (colorsStatus && colorsStatus.length > 0) {
      this.chart.api?.data.datasets.forEach((dataset) => {
        if (!dataset.label) {
          return;
        }
        let backgroundColors = this.selectedLabelColors[dataset.label];
        if (!backgroundColors && dataset.backgroundColor) {
          backgroundColors = padToArray(
            typeof dataset.backgroundColor === 'string'
              ? (dataset.backgroundColor as string)
              : (dataset.backgroundColor as string[]),
            colorsStatus.length,
          );
          this.selectedLabelColors[dataset.label] = [...backgroundColors];
        }
        if (this.selectedCategories.length > 0) {
          backgroundColors = backgroundColors.map((color, index) => {
            return colorsStatus[index] ? color : (fadeColor(color) as string);
          });
        }
        dataset.backgroundColor = backgroundColors;
      });
    }
    this.chart.api?.update();
  }

  private changeSelectedSeriesColors(): void {
    const isEmpty = this.hasSelectedEmpty();
    this.chart.api?.data.datasets.forEach((dataset, datasetIndex: number) => {
      const currentDatasetColors = this.datasetColors[datasetIndex] as string[];
      if (currentDatasetColors) {
        if (isEmpty) {
          dataset.backgroundColor = currentDatasetColors;
          this.selectedDatasetIndexs = {};
          return;
        }
        const selectedIndexs = this.selectedDatasetIndexs[datasetIndex];
        if (selectedIndexs) {
          dataset.backgroundColor = currentDatasetColors.map((color, index) => {
            return selectedIndexs.indexOf(index) === -1 ? (fadeColor(color) as string) : color;
          });
        } else {
          dataset.backgroundColor = currentDatasetColors.map((color) => fadeColor(color) as string);
        }
      }
    });
    this.chart.api?.update();
  }

  private changeSelectedValues(): void {
    const keys = Object.keys(this.selectedDatasetIndexs);
    if (keys.length > 0) {
      const dataIndexs: number[] = [];
      this.segmentSeries = [];
      this.segmentCategories = [];
      keys.forEach((key) => {
        if (this.selectedDatasetIndexs[key]?.length > 0) {
          this.segmentSeries.push(this.chart.api?.data.datasets[Number(key)].label as string);
          dataIndexs.push(...this.selectedDatasetIndexs[key]);
        }
      });
      [...new Set(dataIndexs)].forEach((index) => {
        this.segmentCategories.push(this.chart.api?.data.labels?.[index] as string);
      });
    }
    const eventContext: EventContext<SegmentSelectionState> = {
      chart: this.chart,
      data: {
        selectedCategories: this.segmentCategories,
        selectedSeries: this.segmentSeries,
        currentSegment: {
          category: this.activeCategory,
          series: this.activeLegend,
          selected: this.actived,
        },
        selectedSegments: this.transformSelectedSegments(),
      },
    };
    const options = this.getSegmentSelectableOptions();
    if (typeof options?.onSegmentClick === 'function') {
      options.onSegmentClick(new SegmentClickEvent(ChartEventType.SegmentClickEvent, eventContext));
    }
    const evt = new ChartEvent(ChartEventType.SegmentItemClick, eventContext);
    this.chart.dispatchEvent(evt);
  }

  private setDatasetColors(cj: CJ): void {
    if (this.datasetColors.length === 0) {
      cj?.data.datasets?.forEach((dataset) => {
        if (typeof dataset.backgroundColor === 'string') {
          this.datasetColors?.push(Array(dataset.data.length).fill(dataset.backgroundColor as string));
        } else {
          this.datasetColors?.push(dataset.backgroundColor as string[]);
        }
      });
    }
  }

  private setSelectedDatasetIndexs(datasetIndex: number, index: number): void {
    this.setActiveCategoriesAndLegends(datasetIndex, index);
    this.setSelectedSegments();
    if (!this.selectedDatasetIndexs[datasetIndex]) {
      this.selectedDatasetIndexs[datasetIndex] = [index];
      this.actived = true;
    } else {
      const currentIndex = this.selectedDatasetIndexs[datasetIndex].indexOf(index);
      if (currentIndex === -1) {
        this.selectedDatasetIndexs[datasetIndex].push(index);
        this.actived = true;
      } else {
        this.selectedDatasetIndexs[datasetIndex].splice(currentIndex, 1);
        this.actived = false;
      }
    }
  }

  private setActiveCategoriesAndLegends(datasetIndex: number, index: number): void {
    this.activeCategory = (this.chart.api?.data.labels?.[index] as string) || '';
    this.activeLegend = (this.chart.api?.data.datasets[datasetIndex]?.label as string) || '';
  }

  private setSelectedSegments(): void {
    if (!this.selectedSegments[this.activeCategory]) {
      this.selectedSegments[this.activeCategory] = [this.activeLegend];
    } else {
      const currentIndex = this.selectedSegments[this.activeCategory].indexOf(this.activeLegend);
      if (currentIndex === -1) {
        this.selectedSegments[this.activeCategory].push(this.activeLegend);
      } else {
        this.selectedSegments[this.activeCategory].splice(currentIndex, 1);
      }
    }
  }

  private transformSelectedSegments(): SelectedSegmentOptions[] {
    const selectedSegments: SelectedSegmentOptions[] = [];
    Object.keys(this.selectedSegments).forEach((category) => {
      if (this.selectedSegments[category].length > 0) {
        selectedSegments.push({ category, series: this.selectedSegments[category] });
      }
    });
    return selectedSegments;
  }

  private getSegmentSelectableOptions(): SegmentSelectableOptions {
    const options = this.chart.options as XYChartOptions;
    return {
      labelSelectable: options.categoryAxis?.labelSelectable ?? false,
      onLabelClick: (label: string | undefined, selectedItems: string[] | undefined) => {
        if (typeof options.categoryAxis?.onLabelClick === 'function') {
          if (options.categoryAxis?.labelSelectable) {
            options.categoryAxis.onLabelClick(label, selectedItems);
          } else {
            options.categoryAxis.onLabelClick(label);
          }
        }
      },
      onSegmentClick: (segmentClickEvent: SegmentClickEvent) => {
        if (typeof options.onSegmentClick === 'function') {
          options.onSegmentClick(segmentClickEvent);
        }
      },
    };
  }

  private hasSelectedEmpty(): boolean {
    if (Object.keys(this.selectedDatasetIndexs).length === 0) {
      return true;
    }
    return Object.values(this.selectedDatasetIndexs).every((value) => Array.isArray(value) && value.length === 0);
  }
}

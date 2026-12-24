import { ChartEventType, ProgressVariant } from '~enums';
import { ChartEvent, EventContext } from '~types';
import { CJ, CJActiveElement, CJEvent } from '~types/cj.types';
import { fadeColor } from '../../helpers';
import { PluginId } from '../.plugins/common';
import { Plugin } from '../.plugins/plugin';
import { CJPluginWithoutId } from '../.plugins/types';
import type { ProgressChart } from './progress';
import { ProgressChartDataViewItem, ProgressSegmentClickData } from './progress.types';

/**
 * Plugin for handling segment click selection in progress charts.
 *
 * For radial variant, each ring maps 1:1 to a dataset (by datasetIndex).
 * For linear variant, each bar maps to a dataIndex in the first dataset.
 *
 * On click the plugin toggles segment selection, fades unselected segments, and dispatches
 * both `SegmentClickEvent` and `ChartEvent(SegmentItemClick)`.
 *
 * When no segments are selected all colours are restored to their originals.
 */
export class ProgressSegmentClickablePlugin extends Plugin<ProgressChart> {
  /** Set of currently selected segment indices. */
  private selectedIndices = new Set<number>();

  /** Original background colours captured on first render, keyed by dataset index. */
  private originColors: string[][] = [];

  id(): PluginId {
    return PluginId.progressSegmentClickable;
  }

  /** Labels of currently selected segments — consumed by progress plugins for fading visuals. */
  get selectedLabels(): string[] {
    const dataView = (this.chart as ProgressChart).currentChartDataView;
    return [...this.selectedIndices].map((index) => dataView[index]?.label ?? '').filter((label) => !!label);
  }

  /**
   * Handles a click from the Chart.js `onClick` callback.
   * Toggles the clicked ring, updates colours, and fires events.
   */
  handleClick(event: CJEvent, elements: CJActiveElement[], cjChart: CJ): void {
    if (!elements.length) {
      return;
    }

    this.selectedSegmentClick(
      {
        datasetIndex: elements[0].datasetIndex,
        dataIndex: elements[0].index,
      },
      event,
      cjChart,
    );
  }

  /**
   * Selects or de-selects a segment by point info.
   */
  selectedSegmentClick(point: { datasetIndex: number; dataIndex: number }, event: CJEvent, cjChart: CJ): void {
    const segmentIndex = this.getSegmentIndex(point);
    if (segmentIndex < 0) {
      return;
    }

    const progressDataView = (this.chart as ProgressChart).currentChartDataView;
    const label = (progressDataView[segmentIndex]?.label ?? '').toString();

    // Toggle selection
    const isSelected = !this.selectedIndices.has(segmentIndex);
    if (isSelected) {
      this.selectedIndices.add(segmentIndex);
    } else {
      this.selectedIndices.delete(segmentIndex);
    }

    // Update segment colours
    this.applySelectionColors(cjChart);
    cjChart.update();

    // Fire events
    this.dispatchEvents(event, label, isSelected, segmentIndex);
  }

  // ── Chart.js hooks ───────────────────────────────────────────────────

  protected getCJPlugin(): CJPluginWithoutId {
    return {
      afterRender: (cj: CJ): void => {
        this.captureOriginalColors(cj);
      },
    };
  }

  // ── Private helpers ──────────────────────────────────────────────────

  /**
   * Snapshots the original background colours once (first render).
   */
  private captureOriginalColors(cj: CJ): void {
    if (this.originColors.length > 0) {
      return;
    }
    cj.data.datasets.forEach((dataset) => {
      const bg = dataset.backgroundColor;
      if (Array.isArray(bg)) {
        this.originColors.push(bg.map(String));
      } else if (typeof bg === 'string') {
        this.originColors.push([bg]);
      } else {
        this.originColors.push([]);
      }
    });
  }

  /**
   * Applies faded colours to unselected rings, or restores all if nothing is selected.
   */
  private applySelectionColors(cj: CJ): void {
    const hasSelection = this.selectedIndices.size > 0;
    const isRadial = (this.chart as ProgressChart).options.variant === ProgressVariant.Radial;

    if (!isRadial) {
      const linearDataset = cj.data.datasets[0];
      const originalColors = this.originColors[0];
      if (!linearDataset || !originalColors) {
        return;
      }

      if (!hasSelection) {
        linearDataset.backgroundColor = [...originalColors];
        return;
      }

      linearDataset.backgroundColor = originalColors.map((color, index) => {
        if (this.selectedIndices.has(index) || color === 'transparent') {
          return color;
        }
        return fadeColor(color) as string;
      });
      return;
    }

    cj.data.datasets.forEach((dataset, index) => {
      const original = this.originColors[index];
      if (!original) {
        return;
      }

      if (!hasSelection) {
        // Restore originals
        dataset.backgroundColor = [...original];
      } else if (this.selectedIndices.has(index)) {
        dataset.backgroundColor = [...original];
      } else {
        dataset.backgroundColor = original.map((color) =>
          color === 'transparent' ? color : (fadeColor(color) as string),
        );
      }
    });
  }

  /**
   * Build the event data and dispatch both events.
   */
  private dispatchEvents(event: CJEvent, currentLabel: string, isSelected: boolean, datasetIndex: number): void {
    const progressChart = this.chart as ProgressChart;
    const dataView = progressChart.currentChartDataView;

    const currentDataItem = dataView[datasetIndex];
    const currentItem: ProgressChartDataViewItem = currentDataItem
      ? {
          ...currentDataItem,
          selected: isSelected,
        }
      : {
          label: currentLabel,
          value: 0,
          percent: 0,
          selected: isSelected,
        };

    const items: ProgressChartDataViewItem[] = dataView.map((item, i) => ({
      ...item,
      selected: this.selectedIndices.has(i),
    }));

    const clickData: ProgressSegmentClickData = {
      currentItem,
      items,
    };

    const eventContext: EventContext<ProgressSegmentClickData> = {
      chart: this.chart,
      data: clickData,
      event,
    };

    // Callback on chart options
    const options = (this.chart as ProgressChart).options;
    if (typeof options.onSegmentClick === 'function') {
      options.onSegmentClick(new ChartEvent(ChartEventType.SegmentClickEvent, eventContext));
    }

    // DOM event dispatch
    const evt = new ChartEvent(ChartEventType.SegmentItemClick, eventContext);
    this.chart.dispatchEvent(evt);

    // A11y announcement
    const stateLabel = isSelected ? 'selected' : 'not selected';
    this.chart.read(
      `${currentItem.label ?? currentLabel}, ${currentItem.percent}%, ${stateLabel}, ${datasetIndex + 1} / ${
        dataView.length
      }`,
    );
  }

  private getSegmentIndex(point: { datasetIndex: number; dataIndex: number }): number {
    const isRadial = (this.chart as ProgressChart).options.variant === ProgressVariant.Radial;
    return isRadial ? point.datasetIndex : point.dataIndex;
  }
}

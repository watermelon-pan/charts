import { ChartEventType } from '~enums';
import { PerformanceTrackEvent } from '~types';
import { PluginId } from './common';
import { Plugin } from './plugin';
import { CJPluginWithoutId } from './types';

/**
 * Plugin for tracking and dispatching chart performance events.
 * Extends the base Plugin class.
 */
export class PerformancePlugin extends Plugin {
  private countMap = new Map<string, number>();
  private firstRendered = false;

  id(): PluginId {
    return PluginId.performance;
  }

  protected getCJPlugin(): CJPluginWithoutId {
    return {
      start: () => {
        // x1
        this.pushTimingItem('start', performance.now());
      },
      beforeInit: () => {
        // x1
      },
      afterInit: () => {
        // x1
        this.pushTimingItem('init', performance.now());
      },
      beforeUpdate: () => {
        // xx
      },
      beforeDatasetsUpdate: () => {
        // xx
      },
      afterUpdate: () => {
        // xx
        this.pushTimingItem('update', performance.now());
      },
      beforeRender: () => {
        // xx
      },
      beforeDraw: () => {
        // xx
        // normally, the addEventListener can only capture all events after here
      },
      afterDraw: () => {
        // xx
        this.pushTimingItem('draw', performance.now());
      },
      afterRender: () => {
        // xx
        this.pushTimingItem('render', performance.now());
        this.firstRendered = true;
      },
    };
  }

  private pushTimingItem(key: string, value: number): void {
    if (this.firstRendered) {
      return;
    }

    this.countMap.set(key, (this.countMap.get(key) ?? 0) + 1);

    const event = new PerformanceTrackEvent(ChartEventType.PerformanceTrack, {
      data: { key, value, count: this.countMap.get(key) ?? 1 },
      chart: this.chart,
    });

    this.chart.dispatchEvent<{
      key: string;
      value: number;
      count: number;
    }>(event, true);
  }
}

import { ChartEventType } from '~enums';
import { ChartEvent, EventContext, RenderEvent } from '~types';
import type { CJ } from '~types/cj.types';
import { PluginId } from './common';
import { Plugin } from './plugin';
import { CJPluginWithoutId } from './types';

/**
 * Plugin for chart initialization and render lifecycle events.
 * Handles chart API setup, render/ready event dispatch, and user callbacks.
 * Extends the base Plugin class.
 */
export class BootstrapPlugin extends Plugin {
  private renderCount = 0;

  id(): PluginId {
    return PluginId.bootstrap;
  }

  getCJPlugin(): CJPluginWithoutId {
    return {
      start: (cj: CJ) => {
        this.chart.checkApi(cj);
      },
      afterRender: () => {
        this.renderCount++;

        // render
        const eventContext: EventContext<{ count: number }> = {
          data: { count: this.renderCount },
          chart: this.chart,
        };
        const event = new RenderEvent(ChartEventType.Render, eventContext);

        if (typeof this.chart.options.onRender === 'function') {
          this.chart.options.onRender(event);
        }

        this.chart.dispatchEvent(event, true);

        // ready
        if (this.renderCount === 1) {
          if (typeof this.chart.options.onReady === 'function') {
            this.chart.options.onReady();
          }
          this.chart.dispatchEvent(new ChartEvent(ChartEventType.Ready), true);
        }
      },
    };
  }
}

import { SegmentSelectionState } from 'src/charts/xy/xy.types';
import { ChartEventType } from '~enums';
import type { ChartData, ChartOptions } from '~types';
import type { CJEvent } from '~types/cj.types';
import type { Chart } from '../charts/.internal';

/**
 * Payload container delivered with every custom chart event.
 *
 * Event handlers receive this context through `ChartEvent.context`. It includes
 * the normalized chart payload, the chart wrapper that emitted the event, and
 * the original browser or Chart.js event when one exists.
 *
 * @typeParam TData - Data payload emitted by the specific chart interaction.
 */
export interface EventContext<TData> {
  /** The event data payload. */
  data: TData;
  /** The chart instance associated with the event. */
  chart: Chart<ChartData, ChartOptions>;
  /** The original DOM or CJ event, if available. */
  event?: Event | CJEvent;
}

/**
 * DOM-compatible event emitted by chart interactions.
 *
 * Chart events bubble, are cancelable, and cross shadow boundaries by default.
 * Consumers can listen with `addEventListener()` on `<md-chart>` or subscribe
 * imperatively through `chart.onEvent()`.
 *
 * @typeParam TData - Data payload emitted by the specific chart interaction.
 */
export class ChartEvent<TData> extends Event {
  /**
   * Creates a new custom chart event.
   *
   * @param name - Public event type from `ChartEventType`.
   * @param context - Event context containing payload, chart wrapper, and original event.
   * @param options - Optional DOM event initialization overrides.
   */
  constructor(name: ChartEventType, public context?: EventContext<TData>, options?: EventInit) {
    super(
      name,
      options || {
        bubbles: true,
        cancelable: true,
        composed: true,
      },
    );
  }

  /**
   * Returns the normalized event payload without requiring callers to access `context.data`.
   */
  getData(): TData | undefined {
    return this.context?.data;
  }
}

/**
 * Event emitted when an XY segment is clicked and segment selection changes.
 */
export class SegmentClickEvent extends ChartEvent<SegmentSelectionState> {}

/**
 * Event emitted after a chart render lifecycle completes.
 */
export class RenderEvent extends ChartEvent<{ count: number }> {}

/**
 * Event emitted by the performance plugin with render or interaction timing metrics.
 */
export class PerformanceTrackEvent extends ChartEvent<{
  key: string;
  value: number;
  count: number;
}> {}

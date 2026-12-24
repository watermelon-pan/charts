import type { CJ, CJEvent } from '~types/cj.types';
import { A11yChartPlugin } from './a11y-chart';

/**
 * A11y chart plugin for chart types without special Enter/Space behavior
 * (e.g., Gauge, Map, Sparkline).
 */
export class A11yBaseChartPlugin extends A11yChartPlugin {
  /**
   * No special Enter/Space handling for this chart type.
   */
  protected handleEnterOrSpaceKey(_chart: CJ, _datasetIndex: number, _dataIndex: number, _event: CJEvent): void {
    // No special Enter/Space behavior
  }
}

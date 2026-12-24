import type { ChartData, ChartOptions } from '~types';
import type { CJPlugin } from '~types/cj.types';
import type { Chart } from '../.internal';
import { PluginId } from './common';
import type { CJPluginWithoutId, IPlugin } from './types';

/**
 * Base class for library plugins that adapt chart wrapper behavior to Chart.js plugins.
 *
 * Subclasses return a stable plugin ID and a Chart.js plugin object. The base
 * class injects the ID into the Chart.js plugin before registration, while the
 * subclass can access the owning chart wrapper through `this.chart`.
 *
 * @typeParam TChart - Chart wrapper type that owns this plugin.
 */
export abstract class Plugin<TChart extends Chart<ChartData, ChartOptions> = Chart<ChartData, ChartOptions>>
  implements IPlugin
{
  /**
   * Creates a plugin bound to one chart wrapper instance.
   *
   * @param chart - Owning chart wrapper.
   */
  constructor(public chart: TChart) {}

  /**
   * Returns the Chart.js plugin object with the library plugin ID attached.
   */
  cj(): CJPlugin {
    const cjPlugin = this.getCJPlugin() as CJPlugin;
    cjPlugin.id = this.id();
    return cjPlugin;
  }

  /**
   * Stable plugin identifier used for registration and lookup through `getPlugin()`.
   */
  abstract id(): PluginId | string;

  /**
   * Builds the Chart.js plugin callbacks for this library plugin.
   */
  protected abstract getCJPlugin(): CJPluginWithoutId;
}

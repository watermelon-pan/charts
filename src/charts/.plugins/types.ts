import type { ChartData, ChartOptions } from '~types';
import type { CJ, CJPlugin } from '~types/cj.types';
import type { Chart } from '../.internal';
import { PluginId } from './common';

/**
 * Interface for plugin lifecycle and rendering actions.
 */
export interface PluginActions {
  install(): void;
  start(): void;
  beforeInit(): void;
  resize(): void;
  afterInit(): void;

  // rendering
  beforeRender(): void;
  beforeDraw(): void;
  beforeDatasetsDraw(): void;
  beforeDatasetDraw(): void;
  afterDatasetDraw(): void;
  afterDraw(): void;
  beforeTooltipDraw(): void;
  afterTooltipDraw(): void;
  afterRender(chart: CJ, args: unknown, options: unknown): void;

  // event handling
  beforeEvent(): void;
  afterEvent(): void;

  // destroy
  beforeDestroy(): void;
  afterDestroy(): void;
  stop(): void;
  uninstall(): void;
}

export type CJPluginWithoutId = Omit<CJPlugin, 'id'>;

/**
 * Interface for a chart plugin instance, describing the core API for plugin registration and integration.
 */
export interface IPlugin {
  chart: Chart<ChartData, ChartOptions>;

  id(): PluginId | string;
  cj(): CJPlugin;
}

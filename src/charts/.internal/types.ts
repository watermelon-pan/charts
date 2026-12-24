import { ChartType } from '~enums';
import type { ChartData, ChartOptions, TableData } from '~types';
import type { CJ } from '~types/cj.types';
import type { Theme } from '../../core';
import type { IPlugin, PluginId } from '../.plugins';
import type { Legend } from '../legend';
import type { Chart } from './chart';

/**
 * Public lifecycle contract implemented by chart wrapper classes.
 *
 * This interface describes the common capabilities shared by all chart types:
 * rendering, resizing, updating, destroying, theme changes, plugin lookup,
 * accessibility announcements, and table data extraction.
 */
export interface IChart {
  /** Chart.js API instance for low-level chart manipulation. */
  api?: CJ;
  /** Canvas element used for rendering the chart. */
  canvasElement?: HTMLCanvasElement;
  /** Root HTML element containing the chart instance. */
  rootElement?: HTMLElement;
  /** Legend instance associated with this chart. */
  legend?: Legend<Chart<ChartData, ChartOptions>>;
  /** Registered plugins for this chart instance. */
  plugins?: Map<PluginId | string, IPlugin>;

  /** Renders the chart, creates the Chart.js instance, and initializes plugins. */
  render(): void;
  /** Resizes the chart to fit its current container. */
  resize(): void;
  /** Requests a Chart.js update without recreating the chart wrapper. */
  update(): void;
  /** Destroys Chart.js and chart-owned resources. */
  destroy(): void;
  /** Changes the active theme and re-renders if the theme changed after initial render. */
  changeTheme(theme: string): void;
  /** Returns the current theme object for the chart. */
  getCurrentTheme(): Theme;
  /** Sends text to the accessibility live region. */
  read(text: string): void;
  /** Ensures the chart API is set, if not already present. */
  checkApi(cj: CJ): void;
  /** Gets a registered plugin by its ID. */
  getPlugin(pluginId: PluginId): IPlugin | undefined;

  /** Returns table data used by accessibility and export flows. */
  getTableData(): TableData;
  /** Returns the public chart type represented by this wrapper. */
  getType(): ChartType;
}

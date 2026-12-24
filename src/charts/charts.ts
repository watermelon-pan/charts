import { ChartType } from '~enums';
import { ChartContainer, ChartData, ChartOptions } from '~types';
import { CJ } from '~types/cj.types';
import { Chart } from './.internal';
import { AreaChart } from './area';
import { BarChart } from './bar';
import { ColumnChart } from './column';
import { DonutChart } from './donut';
import { GaugeChart } from './gauge';
import { LineChart } from './line';
import { MapChart } from './map';
import { PieChart } from './pie';
import { ProgressChart } from './progress';
import { RangeChart } from './range';
import { SparklineChart } from './sparkline';
import { StreamingChart } from './streaming';

/**
 * Runtime registry that maps each public {@link ChartType} to its chart class.
 *
 * `createChart()` uses this registry to instantiate charts from a string-like
 * public type value. Add new chart types here after adding them to the
 * `ChartType` enum and exporting their chart class from `src/charts/<type>`.
 */
export const SUPPORTED_CHARTS = new Map<ChartType, typeof Chart<ChartData, ChartOptions>>([
  [ChartType.Area, AreaChart],
  [ChartType.Bar, BarChart],
  [ChartType.Column, ColumnChart],
  [ChartType.Donut, DonutChart],
  [ChartType.Gauge, GaugeChart],
  [ChartType.Line, LineChart],
  [ChartType.Map, MapChart],
  [ChartType.Pie, PieChart],
  [ChartType.Range, RangeChart],
  [ChartType.Sparkline, SparklineChart],
  [ChartType.Streaming, StreamingChart],
  [ChartType.Progress, ProgressChart],
]);

/**
 * Creates, renders, and returns a library chart instance for a supported chart type.
 *
 * Use this factory when creating charts imperatively without the `<md-chart>`
 * web component. The factory resolves `chartType` through {@link SUPPORTED_CHARTS},
 * constructs the matching chart class, calls `render()`, and returns the live
 * chart wrapper so callers can update, resize, destroy, or subscribe to events.
 *
 * @param chartContainer - CSS selector or canvas element where the chart should render.
 * @param chartType - Public chart type to instantiate. Must exist in {@link SUPPORTED_CHARTS}.
 * @param chartData - Data payload supported by the selected chart type.
 * @param chartOptions - Optional chart options. Pass `isComponent: true` only from web component integration.
 * @returns Rendered chart wrapper instance with access to lifecycle methods and the Chart.js API.
 * @throws Error when `chartType` is not registered as a supported chart.
 *
 * @example
 * ```ts
 * const chart = createChart('#sales', ChartType.Bar, [
 *   ['Quarter', 'Revenue'],
 *   ['Q1', 120],
 *   ['Q2', 180],
 * ]);
 *
 * chart.resize();
 * ```
 */
export function createChart(
  chartContainer: ChartContainer,
  chartType: ChartType,
  chartData: ChartData,
  chartOptions?: ChartOptions,
): Chart<ChartData, ChartOptions> {
  // eslint-disable-next-line
  const ctor = SUPPORTED_CHARTS.get(chartType) as any;

  if (ctor) {
    const chart = new ctor(chartContainer, chartData, chartOptions);
    chart.render();

    if (!chartOptions?.isComponent && chart.canvasElement) {
      // chart without html element
      chart.canvasElement.parentElement.style.position = 'relative';
    }
    return chart;
  }

  throw new Error(`Invalid chart type ${chartType}.`);
}

/**
 * Creates a raw Chart.js instance through the local `CJ` alias.
 *
 * This helper bypasses the library chart wrappers, plugins, themes, legends,
 * accessibility table data, and lifecycle handling. Prefer {@link createChart}
 * for application code unless you specifically need direct Chart.js behavior.
 *
 * @param container - CSS selector or canvas element used by Chart.js.
 * @param options - Complete Chart.js configuration object.
 * @returns Raw Chart.js instance.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function newChart(container: string | HTMLCanvasElement, options: any): CJ {
  return new CJ(
    (typeof container === 'string' ? document.querySelector(container) : container) as HTMLCanvasElement,
    options,
  );
}

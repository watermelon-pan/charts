import { ChartType, Position } from '~enums';
import { ChartConfiguration } from '~types';
import { CJOptions } from '~types/cj.types';
import { mergeObjects } from '../../helpers';
import { IPlugin } from '../.plugins';
import { PieChart } from '../pie';
import { CenterLabelsPlugin } from './center-labels.plugin';
import { DonutChartOptions, DonutData } from './types';

/**
 * Donut chart implementation built on top of pie chart behavior.
 *
 * Donut charts reuse pie chart data parsing, legend handling, tooltips, and
 * segment click behavior, then apply an inner cutout and optional center labels.
 * Use this class through `ChartType.Donut` or `<md-chart type="donut">`.
 */
export class DonutChart extends PieChart<DonutData, DonutChartOptions> {
  static readonly defaults: DonutChartOptions = {
    innerRadius: '80%',
    legend: {
      position: Position.Right,
    },
    centerLabels: [{}, {}],
  };

  /**
   * Returns the chart type for this chart.
   * @returns ChartType.Donut
   */
  getType(): ChartType {
    return ChartType.Donut;
  }

  /**
   * Returns the chart configuration for the donut chart.
   * @returns Chart configuration object.
   */
  protected getConfiguration(): ChartConfiguration {
    const donutConfig = super.getConfiguration();
    return donutConfig;
  }

  /**
   * Returns the default options for the donut chart.
   * @returns Default donut chart options.
   */
  protected getDefaultOptions(): DonutChartOptions {
    return mergeObjects(PieChart.defaults, DonutChart.defaults);
  }

  /**
   * Sets up plugins for the donut chart, including center labels.
   * @returns Array of plugins.
   */
  protected setupPlugins(): IPlugin[] {
    return [...super.setupPlugins(), ...[new CenterLabelsPlugin(this)]];
  }

  /**
   * Called after options are created, sets the cutout for the donut chart.
   * @param options Chart.js options object.
   * @returns Modified options object.
   */
  protected afterOptionsCreated(options: CJOptions): CJOptions {
    const _options = options as CJOptions<'doughnut'>;
    _options.cutout = this.options.innerRadius;
    return _options as CJOptions;
  }
}

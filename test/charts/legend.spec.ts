import { ChartType } from '~enums';
import { Chart } from '../../src/charts/.internal';
import type { IPlugin } from '../../src/charts/.plugins';
import { Legend } from '../../src/charts/legend';
import { LineChart, type LineChartOptions, type LineData } from '../../src/charts/line';
import { PieChart, type PieChartOptions, type PieData } from '../../src/charts/pie';
import type { TooltipItem } from '../../src/charts/tooltip/tooltip.types';
import { ThemeName } from '../../src/core';
import type { ChartConfiguration, ChartData, ChartOptions, TableData } from '../../src/types';
import type { CJ, CJLegendItem, CJType } from '../../src/types/cj.types';

class TestChart extends Chart<ChartData, ChartOptions> {
  static defaults: ChartOptions = {};

  protected setupPlugins(): IPlugin[] {
    return [];
  }

  getType(): ChartType {
    return ChartType.Line;
  }

  getTableData(): TableData {
    return [];
  }

  protected getConfiguration(): ChartConfiguration {
    return {
      type: 'line',
      data: {
        datasets: [],
      },
    };
  }

  protected getDefaultOptions(): ChartOptions {
    return TestChart.defaults;
  }

  protected getTooltipItems(): TooltipItem[] {
    return [];
  }
}

class TestLineChart extends LineChart {
  getConfig(): ChartConfiguration {
    this.init();
    return this.getConfiguration();
  }
}

class TestPieChart extends PieChart<PieData, PieChartOptions> {
  getConfig(): ChartConfiguration {
    this.init();
    return this.getConfiguration();
  }
}

// Fake Chart.js dataset style returned by controller.getStyle(); supplies only
// the fields read by Chart.js' default legend label generators.
interface FakeDatasetStyle {
  backgroundColor: string;
  borderColor: string;
  borderDash: number[];
  borderDashOffset: number;
  borderWidth: number;
  borderCapStyle?: CanvasLineCap;
  borderJoinStyle?: CanvasLineJoin;
  borderRadius?: number;
  pointStyle?: CJLegendItem['pointStyle'];
  rotation?: number;
  textAlign?: CanvasTextAlign;
}

const createDatasetStyle = (overrides: Partial<FakeDatasetStyle> = {}): FakeDatasetStyle => ({
  backgroundColor: '#ffffff',
  borderCapStyle: 'butt',
  borderColor: '#ffffff',
  borderDash: [],
  borderDashOffset: 0,
  borderJoinStyle: 'miter',
  borderWidth: 1,
  pointStyle: 'circle',
  rotation: 0,
  textAlign: 'left',
  ...overrides,
});

/**
 * Builds a fake CJ<CJType> chart instance compatible with the XY (line/bar) legend
 * generator.
 *
 * @param legendDefaultPointStyle The fallback `pointStyle` used by Chart.js'
 * default legend label generator when a dataset does not declare its own
 * `pointStyle`. Pass `undefined` to mirror Chart.js' built-in defaults.
 */
const createFakeXYCJ = (
  config: ChartConfiguration,
  legendDefaultPointStyle: CJLegendItem['pointStyle'] | undefined,
): CJ<CJType> =>
  ({
    data: config.data,
    legend: {
      options: {
        labels: {
          color: '#000000',
          pointStyle: legendDefaultPointStyle,
          textAlign: 'left',
          useBorderRadius: false,
          usePointStyle: true,
        },
      },
    },
    _getSortedDatasetMetas: () => [
      {
        index: 0,
        visible: true,
        controller: {
          getStyle: () => createDatasetStyle(),
        },
      },
    ],
  }) as unknown as CJ<CJType>;

// Builds a fake CJ<CJType> chart instance compatible with the pie legend generator.
// Only the fields read by the pie default generator are populated.
const createFakePieCJ = (config: ChartConfiguration): CJ<CJType> =>
  ({
    data: config.data,
    legend: {
      options: {
        labels: {
          color: '#000000',
          pointStyle: undefined,
          textAlign: 'left',
          useBorderRadius: false,
        },
      },
    },
    getDataVisibility: (): boolean => true,
    getDatasetMeta: () => ({
      controller: {
        getStyle: (): Partial<FakeDatasetStyle> => ({
          backgroundColor: '#ffffff',
          borderColor: '#ffffff',
          borderDash: [],
          borderDashOffset: 0,
          borderWidth: 1,
          borderRadius: 0,
        }),
      },
    }),
  }) as unknown as CJ<CJType>;

describe('legend', () => {
  it('preserves marker overrides when formatting legend labels', () => {
    const chart = new TestChart(
      document.createElement('canvas'),
      {},
      {
        legend: {
          formatLabel: (legendItem) => `Formatted ${legendItem.text}`,
        },
      },
    );
    chart.currentTheme = ThemeName.Light;
    const legend = new Legend(chart);
    const markerStyleByOriginalText = new Map<string, CJLegendItem['pointStyle']>([['Revenue', 'rectRounded']]);

    const config = legend.getChartJSConfiguration({
      togglable: true,
      generateLabels: (): CJLegendItem[] => [
        {
          text: 'Revenue',
          fillStyle: '#ffffff',
          strokeStyle: '#ffffff',
          pointStyle: 'circle',
          datasetIndex: 0,
        },
      ],
      overwriteLabels: (legendItems: CJLegendItem[]): CJLegendItem[] =>
        legendItems.map((legendItem) => ({
          ...legendItem,
          pointStyle: markerStyleByOriginalText.get(legendItem.text) ?? legendItem.pointStyle,
        })),
    });
    const generateLabels = config.labels?.generateLabels;

    if (typeof generateLabels !== 'function') {
      throw new Error('Legend generateLabels is not configured.');
    }

    // This test only needs a Chart.js placeholder because the supplied callbacks do not read chart state.
    const legendItems = generateLabels({} as CJ<CJType>);

    expect(legendItems).toEqual([
      expect.objectContaining({
        text: 'Formatted Revenue',
        pointStyle: 'rectRounded',
      }),
    ]);
  });

  it('keeps line width for stroke-only marker styles', () => {
    const chartData: LineData = [
      ['Month', 'Revenue'],
      ['Jan', 1],
    ];
    const chartOptions: LineChartOptions = {
      legend: {
        markerStyle: 'star',
      },
    };
    const chart = new TestLineChart(document.createElement('canvas'), chartData, chartOptions);
    const config = chart.getConfig();
    const generateLabels = config.options?.plugins?.legend?.labels?.generateLabels;

    if (typeof generateLabels !== 'function') {
      throw new Error('Legend generateLabels is not configured.');
    }

    const legendItems = generateLabels(createFakeXYCJ(config, 'star'));

    expect(legendItems).toEqual([
      expect.objectContaining({
        pointStyle: 'star',
        lineWidth: 1,
      }),
    ]);
  });

  it('applies marker helper to xy dataset legend marker styles', () => {
    const chartData: LineData = [
      ['Month', 'Revenue'],
      ['Jan', 1],
    ];
    const chartOptions: LineChartOptions = {
      seriesOptions: {
        markerStyle: 'rectRounded',
      },
    };
    const chart = new TestLineChart(document.createElement('canvas'), chartData, chartOptions);
    const config = chart.getConfig();
    const generateLabels = config.options?.plugins?.legend?.labels?.generateLabels;

    if (typeof generateLabels !== 'function') {
      throw new Error('Legend generateLabels is not configured.');
    }

    const legendItems = generateLabels(createFakeXYCJ(config, undefined));

    expect(legendItems).toEqual([
      expect.objectContaining({
        pointStyle: 'rectRounded',
        lineWidth: 0,
      }),
    ]);
  });

  it('keeps default pie legend markers borderless like xy markers', () => {
    const chart = new TestPieChart(
      document.createElement('canvas'),
      {
        Chrome: 10,
        Safari: 5,
      },
      {},
    );
    const config = chart.getConfig();
    const generateLabels = config.options?.plugins?.legend?.labels?.generateLabels;

    if (typeof generateLabels !== 'function') {
      throw new Error('Legend generateLabels is not configured.');
    }

    const legendItems = generateLabels(createFakePieCJ(config));

    expect(legendItems).toEqual([
      expect.objectContaining({
        pointStyle: 'rectRounded',
        lineWidth: 0,
      }),
      expect.objectContaining({
        pointStyle: 'rectRounded',
        lineWidth: 0,
      }),
    ]);
  });

  it('applies inactive color to hidden legend markers', () => {
    const chart = new TestChart(
      document.createElement('canvas'),
      {},
      {
        legend: {},
      },
    );
    chart.currentTheme = ThemeName.Light;
    const inactiveColor = chart.getCurrentTheme().inactiveTextColor;
    const legend = new Legend(chart);
    const config = legend.getChartJSConfiguration({
      togglable: true,
      generateLabels: (): CJLegendItem[] => [
        {
          text: 'Revenue',
          fillStyle: '#ffffff',
          strokeStyle: '#ffffff',
          pointStyle: 'rectRounded',
          hidden: true,
          datasetIndex: 0,
        },
      ],
    });
    const generateLabels = config.labels?.generateLabels;

    if (typeof generateLabels !== 'function') {
      throw new Error('Legend generateLabels is not configured.');
    }

    const legendItems = generateLabels({} as CJ<CJType>);

    expect(legendItems).toEqual([
      expect.objectContaining({
        fillStyle: inactiveColor,
        fontColor: inactiveColor,
        hidden: false,
        strokeStyle: inactiveColor,
      }),
    ]);
  });
});

/* eslint-disable @typescript-eslint/no-explicit-any */
import { TooltipItem } from 'src/charts/tooltip/tooltip.types';
import { ChartType, ColorMode } from '~enums';
import { Chart } from '../../src/charts/.internal';
import { IPlugin } from '../../src/charts/.plugins';
import { ChartConfiguration, ChartData, ChartOptions, TableData } from '../../src/types';

interface TestChartOptions extends ChartOptions {
  id?: string;
}

interface TestChartData extends ChartData {}

class TestChart extends Chart<TestChartData, TestChartOptions> {
  protected setupPlugins(): IPlugin[] {
    throw new Error('Method not implemented.');
  }
  getType(): ChartType {
    throw new Error('Method not implemented.');
  }
  static defaults: TestChartOptions = {
    id: 'TestChart',
  };

  getTableData(): TableData {
    throw new Error('Method not implemented.');
  }

  getFormattedValue(value: number): string {
    return this.formatValueWithUnit(value);
  }

  protected getConfiguration(): ChartConfiguration {
    return {
      type: 'line',
      data: {
        datasets: [],
      },
    };
  }

  protected getDefaultOptions() {
    return TestChart.defaults;
  }

  protected getTooltipItems(): TooltipItem[] {
    throw new Error('Method not implemented.');
  }
}

describe('chart', () => {
  let chart: TestChart;
  const chartData = {};
  const chartContainer = '#chartContainer';

  describe('theme and colors', () => {
    const keys = ['key1', 'key2', 'key3', 'key4'];
    const chartColors = ['#ff0000', '#00ff00', '#0000ff'];
    const chartOptions: TestChartOptions = { id: 'testChartInstance', colors: chartColors };

    it('should create an instance', () => {
      chart = new TestChart(chartContainer, chartData, chartOptions);
      expect(chart).toBeTruthy();
    });

    it('should return correct colors', () => {
      chart = new TestChart(chartContainer, chartData, chartOptions);
      (<any>chart).init();
      const colors = (<any>chart).getColorsForKeys(keys);
      expect(colors.length).toBe(keys.length);
      expect(colors[0]).toBe(chartColors[0]);
    });

    it('should repeat the colors if exceeding the color definitions', () => {
      chart = new TestChart(chartContainer, chartData, { colorMode: ColorMode.Repeat, ...chartOptions });
      (<any>chart).init();
      const colors = (<any>chart).getColorsForKeys(keys);
      expect(colors[3]).toBe(chartColors[0]);
    });

    it('should repeat the colors if exceeding the color definitions and there are some color mapping definitions', () => {
      const firstColor = '#000000';
      chart = new TestChart(chartContainer, chartData, {
        colorMode: ColorMode.Repeat,
        colorMapping: {
          [keys[0]]: firstColor,
        },
        ...chartOptions,
      });
      (<any>chart).init();
      const colors = (<any>chart).getColorsForKeys(keys);
      expect(colors[0]).toBe(firstColor);
      expect(colors[1]).toBe(chartColors[0]);
    });
  });

  describe('data', () => {
    describe('format value', () => {
      const chart = new TestChart(chartContainer, chartData, {
        valuePrecision: 5,
        valueUnit: 'mins',
      });
      test.each([
        [1234567, `1,234,567 ${chart.options.valueUnit}`],
        [1234567.123456, `1,234,567.12346 ${chart.options.valueUnit}`],
      ])('%d -> %s', (a, b) => {
        expect(chart.getFormattedValue(a)).toBe(b);
        expect(chart.getFormattedValue(a)).toBe(b);
      });
    });
  });
});

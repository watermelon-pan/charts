import { ChartType, CJChartType, Position, SeriesType } from '~enums';
import { markerStyles } from '~types';
import { CJColor, CJDataset, CJScriptableContext, CJScriptableLineSegmentContext, CJType } from '~types/cj.types';
import { Theme } from '../../core';
import { alphaColor, fadeColor } from '../../helpers';
import type { BarChartOptions, BarSeriesStyleOptions } from '../bar';
import type { LineChartOptions, LineSeriesStyleOptions } from '../line';
import { ScaleKeys, SeriesStyleOptions, ThresholdOptions, ValueAxisOptions, XYChartOptions } from './xy.types';

/**
 * Determines if the chart is oriented horizontally based on its type and options.
 * @param type The type of the chart (e.g., Bar, Line).
 * @param options The options for the chart, including axes configurations.
 * @returns True if the chart is horizontal, false otherwise.
 */
export function isHorizontal(type: ChartType, options?: XYChartOptions): boolean {
  if (!options) {
    return false;
  }
  const firstValueAxis = options.valueAxes?.[0];
  if (!options.categoryAxis?.position && !firstValueAxis?.position) {
    if (!options.categoryAxis) {
      options.categoryAxis = {};
    }
    options.categoryAxis.position = type === ChartType.Bar ? Position.Left : Position.Bottom;
  }
  const isHorizontal =
    options.categoryAxis?.position === Position.Left ||
    options.categoryAxis?.position === Position.Right ||
    firstValueAxis?.position === Position.Top ||
    firstValueAxis?.position === Position.Bottom;
  return isHorizontal;
}

/**
 * Handles the dataset creation for different chart types, applying specific styles and configurations.
 * @param dataset The dataset to be handled.
 * @param options The options for handling the dataset.
 * @returns The processed dataset.
 */
export function handleDataset<T extends CJType>(
  dataset: CJDataset<T, number[]>,
  options: {
    styleOptions?: SeriesStyleOptions;
    chartOptions?: BarChartOptions | LineChartOptions;
    color?: string;
    index?: number;
    theme?: Theme;
    chartType?: ChartType;
  },
): CJDataset<T, number[]> {
  if (dataset.type === CJChartType.Bar) {
    return handleBarDataset(dataset as CJDataset<CJChartType.Bar, number[]>, options) as CJDataset<T, number[]>;
  } else if (dataset.type === CJChartType.Line) {
    return handleLineDataset(dataset as CJDataset<CJChartType.Line, number[]>, options) as CJDataset<T, number[]>;
  }
  return dataset;
}

/**
 * Handles the dataset for bar chart, applying specific styles and configurations.
 */
function handleBarDataset(
  dataset: CJDataset<CJChartType.Bar, number[]>,
  options: {
    styleOptions?: BarSeriesStyleOptions;
    chartOptions?: BarChartOptions;
    color?: string;
    index?: number;
  },
): CJDataset<CJChartType.Bar, number[]> {
  const { chartOptions, styleOptions = {}, color } = options;
  const seriesOptions = (chartOptions as BarChartOptions)?.seriesOptions;
  setBarStyle(dataset, styleOptions, chartOptions, color);
  dataset.borderWidth = styleOptions.borderWidth ?? seriesOptions?.borderWidth ?? 0;
  dataset.maxBarThickness = styleOptions?.maxBarThickness ?? seriesOptions?.maxBarThickness ?? 25;
  dataset.barPercentage = styleOptions?.barCompactness ?? seriesOptions?.barCompactness ?? 0.9;
  dataset.categoryPercentage = styleOptions?.categoryCompactness ?? seriesOptions?.categoryCompactness ?? 0.8;
  dataset.borderRadius = seriesOptions?.borderRadius;
  dataset.borderSkipped = seriesOptions?.borderSkipped;

  return dataset;
}

/**
 * Handles the dataset creation for line chart, applying specific styles and configurations.
 */
function handleLineDataset(
  dataset: CJDataset<CJChartType.Line, number[]>,
  options: {
    styleOptions?: LineSeriesStyleOptions;
    chartOptions?: LineChartOptions;
    color?: string;
    index?: number;
    theme?: Theme;
    chartType?: ChartType;
  },
): CJDataset<CJChartType.Line, number[]> {
  const { chartOptions, styleOptions = {}, color, index = 0, theme, chartType } = options;
  const seriesOptions = (chartOptions as LineChartOptions)?.seriesOptions as LineSeriesStyleOptions;
  dataset.borderWidth = styleOptions.lineWidth ?? seriesOptions?.lineWidth ?? 1;

  if (styleOptions.fillGaps) {
    dataset.spanGaps = styleOptions.fillGaps;
    dataset.segment = {
      borderColor: (ctx: CJScriptableLineSegmentContext) =>
        ctx.p0.skip || ctx.p1.skip ? theme?.textColorPrimary : undefined,
      borderDash: (ctx: CJScriptableLineSegmentContext) => (ctx.p0.skip || ctx.p1.skip ? [3, 3] : undefined),
    };
  }

  setLineStyle(dataset, styleOptions, chartOptions, index, color);

  const isDashed =
    styleOptions.type === SeriesType.Dashed ||
    styleOptions.type === SeriesType.DashedArea ||
    (!styleOptions.type &&
      (seriesOptions?.type === SeriesType.Dashed || seriesOptions?.type === SeriesType.DashedArea));
  if (isDashed) {
    dataset.borderDash = [3, 3];
  }

  dataset.tension = styleOptions.tension ?? seriesOptions?.tension;
  if (dataset.tension) {
    dataset.cubicInterpolationMode = 'monotone';
  }

  fillColor(dataset, styleOptions, chartOptions, color, chartType);

  return dataset;
}

/**
 * Fills the color for the dataset based on the style and chart options.
 */
function fillColor(
  dataset: CJDataset<CJChartType.Line, number[]>,
  styleOptions?: SeriesStyleOptions,
  chartOptions?: BarChartOptions | LineChartOptions,
  color?: string,
  chartType?: ChartType,
): void {
  const type = styleOptions?.type ?? chartOptions?.seriesOptions?.type ?? chartType;
  const stacked = chartOptions?.valueAxes?.[styleOptions?.valueAxisIndex ?? 0]?.stacked;
  if (!color || !type) {
    return;
  }
  switch (type) {
    case SeriesType.Area:
    case SeriesType.DashedArea:
      dataset.fill = {
        below: fadeColor(color) as CJColor,
        above: fadeColor(color) as CJColor,
        target: stacked ? 'stack' : 'origin',
      };
      break;
    case SeriesType.Gradient:
      dataset.fill = {
        below: ((context: CJScriptableContext<CJChartType.Line>) => {
          if (!context.chart.chartArea) {
            return;
          }
          const {
            ctx,
            chartArea: { top, bottom },
          } = context.chart;
          const gradient = ctx.createLinearGradient(0, top, 0, bottom);
          gradient.addColorStop(0, alphaColor(color, 0.4));
          gradient.addColorStop(1, alphaColor(color, 0));
          return gradient as CJColor;
        }) as unknown as CJColor,
        above: ((context: CJScriptableContext<CJChartType.Line>) => {
          if (!context.chart.chartArea) {
            return;
          }
          const {
            ctx,
            chartArea: { top, bottom },
          } = context.chart;
          const gradient = ctx.createLinearGradient(0, top, 0, bottom);
          gradient.addColorStop(0, alphaColor(color, 0.4));
          gradient.addColorStop(1, alphaColor(color, 0));
          return gradient as CJColor;
        }) as unknown as CJColor,
        target: 'start',
      };
      break;
  }
}

function setBarStyle(
  dataset: CJDataset<CJChartType.Bar, number[]>,
  styleOptions: BarSeriesStyleOptions = {},
  chartOptions: BarChartOptions = {},
  color?: string,
): void {
  const seriesOptions = (chartOptions as BarChartOptions)?.seriesOptions as BarSeriesStyleOptions;
  const borderColor = styleOptions.borderColor ?? seriesOptions?.borderColor;
  if (typeof borderColor === 'function') {
    dataset.borderColor = (ctx) => {
      return (
        borderColor({
          color: color,
          value: ctx.raw as number,
          datasetIndex: ctx.datasetIndex,
          dataIndex: ctx.dataIndex,
          label: ctx.dataset.label,
          category: ctx.chart.data?.labels?.[ctx.dataIndex] as string,
        }) ?? color
      );
    };
  } else if (borderColor) {
    dataset.borderColor = borderColor;
  }

  const backgroundColor = styleOptions.backgroundColor ?? seriesOptions?.backgroundColor;
  if (typeof backgroundColor === 'function') {
    dataset.backgroundColor = (ctx) => {
      return (
        backgroundColor({
          color: color,
          value: ctx.raw as number,
          datasetIndex: ctx.datasetIndex,
          dataIndex: ctx.dataIndex,
          label: ctx.dataset.label,
          category: ctx.chart.data?.labels?.[ctx.dataIndex] as string,
        }) ?? color
      );
    };
  } else if (backgroundColor) {
    dataset.backgroundColor = backgroundColor;
  }
}

/**
 * Fills the color for the dataset based on the style and chart options.
 */
function setLineStyle(
  dataset: CJDataset<CJChartType.Line, number[]>,
  styleOptions: LineSeriesStyleOptions = {},
  chartOptions: LineChartOptions = {},
  index?: number,
  color?: string,
): void {
  const seriesOptions = (chartOptions as LineChartOptions)?.seriesOptions as LineSeriesStyleOptions;
  dataset.clip = false;
  const pointBorderColor = styleOptions.pointBorderColor ?? seriesOptions?.pointBorderColor;
  if (typeof pointBorderColor === 'function') {
    dataset.pointBorderColor = (ctx) => {
      return (
        pointBorderColor({
          color: color,
          value: ctx.raw as number,
          datasetIndex: ctx.datasetIndex,
          dataIndex: ctx.dataIndex,
          label: ctx.dataset.label,
          category: ctx.chart.data?.labels?.[ctx.dataIndex] as string,
        }) ?? color
      );
    };
  } else {
    dataset.pointBorderColor = pointBorderColor;
  }

  const pointBackgroundColor = styleOptions.pointBackgroundColor ?? seriesOptions?.pointBackgroundColor;
  if (typeof pointBackgroundColor === 'function') {
    dataset.pointBackgroundColor = (ctx) => {
      return (
        pointBackgroundColor({
          color: color,
          value: ctx.raw as number,
          datasetIndex: ctx.datasetIndex,
          dataIndex: ctx.dataIndex,
          label: ctx.dataset.label,
          category: ctx.chart.data?.labels?.[ctx.dataIndex] as string,
        }) ?? color
      );
    };
  } else {
    dataset.pointBackgroundColor = pointBackgroundColor;
  }
  dataset.pointBorderWidth = styleOptions.pointBorderWidth ?? seriesOptions?.pointBorderWidth;
  // If pointRadius is 0, the boundary line point is not fully displayed when hovered.
  const pointRadius = dataset.data.length > 1 ? 0 : 2;
  dataset.pointRadius = styleOptions.pointRadius ?? seriesOptions?.pointRadius ?? pointRadius;
  dataset.pointHoverRadius = styleOptions.pointHoverRadius ?? seriesOptions?.pointHoverRadius;
  let markerStyle = styleOptions?.markerStyle ?? seriesOptions?.markerStyle ?? chartOptions?.legend?.markerStyle;
  if (chartOptions?.legend?.enableDifferentIcons) {
    markerStyle = markerStyles[(index ?? 0) % markerStyles.length];
  }
  dataset.pointStyle = markerStyle;
}

/**
 * Get the scale id for the value axis based on the index.
 * @param index The index of the value axis.
 * @returns The alias for the value axis.
 */
export function getValueAxisAlias(index: number): string {
  return ScaleKeys.ValueAxis + (index > 0 ? '_' + index : '');
}

/**
 * Get the color from the threshold based on the context and dataset.
 * @param context The scriptable context.
 * @param dataset The dataset to get the color from.
 * @param originalColor The original color of the dataset.
 * @param isHorizontal Whether the chart is horizontal.
 * @param valueAxes The value axes options.
 * @returns The color from the threshold or undefined.
 */
export function getColorFromThreshold(
  context: CJScriptableContext<CJType>,
  dataset: CJDataset<CJType, number[]>,
  originalColor: CJColor,
  isHorizontal: boolean,
  valueAxes?: ValueAxisOptions[],
): CJColor {
  const { ctx, chartArea, scales } = context.chart;
  if (!chartArea) {
    return originalColor;
  }
  const xyDataset = dataset as CJDataset<CJChartType.Bar, number[]> | CJDataset<CJChartType.Line, number[]>;
  const scaleKey = isHorizontal ? xyDataset.xAxisID : xyDataset.yAxisID;
  if (scaleKey) {
    let thresholdOptions: ThresholdOptions[] = [];
    valueAxes?.forEach((valueAxis, index) => {
      if (scaleKey === getValueAxisAlias(index)) {
        thresholdOptions = valueAxis.thresholds ?? [];
      }
    });
    if (thresholdOptions.length === 0) {
      return originalColor;
    }
    const { right, bottom } = chartArea;
    const gradient = isHorizontal
      ? ctx.createLinearGradient(0, 0, right, 0)
      : ctx.createLinearGradient(0, 0, 0, bottom);
    const filteredThresholds = thresholdOptions
      .filter((opt) => opt.belowColor || opt.aboveColor)
      .sort((a, b) => b.value - a.value);

    if (filteredThresholds.length === 0) {
      return originalColor;
    }
    const defaultColor = (Array.isArray(originalColor) ? originalColor[0] : originalColor) as string;
    const firstThreshold = filteredThresholds[0];
    const lastThreshold = filteredThresholds[filteredThresholds.length - 1];
    gradient.addColorStop(0, firstThreshold.aboveColor ?? defaultColor);
    filteredThresholds.forEach((threshold, index) => {
      const { value, belowColor, aboveColor } = threshold;
      let position = scales[scaleKey].getPixelForValue(value) / bottom;
      if (position > 1) {
        position = 1;
      }
      if (position < 0) {
        position = 0;
      }
      const nextAboveColor =
        index < filteredThresholds.length - 1 ? filteredThresholds[index + 1].aboveColor : undefined;
      const previousBelowColor = index > 0 ? filteredThresholds[index - 1].belowColor : undefined;
      gradient.addColorStop(position, aboveColor ?? previousBelowColor ?? defaultColor);
      gradient.addColorStop(position, belowColor ?? nextAboveColor ?? defaultColor);
    });
    gradient.addColorStop(1, lastThreshold.belowColor ?? defaultColor);
    return gradient;
  }
  return originalColor;
}

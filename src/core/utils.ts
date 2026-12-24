import { MapChartStyle } from 'src/charts';
import { ChartType, CJChartType, SeriesType } from '~enums';
import { CJFontSpec, CJType } from '~types/cj.types';
import * as helper from '../helpers';
import { settings } from './settings';

/**
 * Gets the current ColorSet object.
 * @returns The current ColorSet object.
 */
export function getCurrentColorSet(): { name: string; colors: string[] | undefined } {
  return {
    name: settings.colorSet,
    colors: settings.colorSets.get(settings.colorSet),
  };
}

/**
 * Gets colors by the specified ColorSet.
 * @param name The ColorSet name.
 * @returns An array of colors in this ColorSet, or undefined.
 */
export function getColorsByName(name: string): string[] | undefined {
  return settings.colorSets.get(name);
}

/**
 * Gets a color by index from a named color set.
 * @param name The ColorSet name.
 * @param index The index of the color.
 * @returns The color string if found, otherwise an empty string.
 */
export function getColor(name: string, index: number): string {
  const colors = getColorsByName(name);
  if (colors && index < colors?.length) {
    return colors[index];
  }
  return '';
}

/**
 * Gets a color for a chart by index, from a provided array or a named color set.
 * @param index The index in the array of color.
 * @param colors The array of color. It is optional.
 * @param colorSetName The ColorSet name which should be defined or under built-in themes.
 * @returns The color string or empty string if not matched.
 */
export function getColorForChart(index: number, colors?: string[], colorSetName?: string): string {
  if (colors && colors.length > index) {
    return colors[index];
  }

  if (colorSetName) {
    const themeColors = getColorsByName(colorSetName);
    if (themeColors && themeColors.length > index) {
      return themeColors[index];
    }
  }

  return '';
}

/**
 * Gets the font abbreviation style from a FontSpec object.
 * @param fontSpec FontSpec object.
 * @returns Abbreviation style: [font-weight][font-size][font-family].
 */
export function getFontStyleAbbreviation(fontSpec: Partial<CJFontSpec>): string {
  return `${fontSpec.weight ?? ''} ${fontSpec.size}px ${fontSpec.family ?? ''}`;
}

/**
 * Formats a big number with a suffix (e.g., 1.5K, 2M).
 * @param value The number.
 * @param precision The number of digits.
 * @returns The formatted number (e.g., 1.5K).
 */
export function formatBigNumber(value: number, precision = 0): string {
  return helper.formatNumber(value, precision, settings.bigNumberSuffixes);
}

/**
 * Converts a built-in chart type to the corresponding Chart.js type.
 * @param type The built-in chart type.
 * @returns The Chart.js chart type.
 */
export function convertToCJType(type?: string | ChartType | SeriesType | MapChartStyle): CJType {
  let chartType: CJType;
  switch (type) {
    case ChartType.Bar:
    case ChartType.Column:
    case SeriesType.Bar:
    case SeriesType.Column:
      chartType = CJChartType.Bar;
      break;
    case ChartType.Line:
    case ChartType.Area:
    case ChartType.Range:
    case ChartType.Sparkline:
    case ChartType.Streaming:
    case SeriesType.Dashed:
    case SeriesType.DashedArea:
    case SeriesType.Gradient:
    case SeriesType.Line:
      chartType = CJChartType.Line;
      break;
    case ChartType.Pie:
      chartType = CJChartType.Pie;
      break;
    case ChartType.Gauge:
    case ChartType.Donut:
      chartType = CJChartType.Donut;
      break;
    default:
      chartType = type as CJType;
      break;
  }
  return chartType;
}

/**
 * Checks if the given chart type is a Pie chart (Pie, Donut, or Gauge).
 * @param type The chart type to check.
 * @returns True if the type is a Pie chart, false otherwise.
 */
export function isPieChart(type: string | ChartType): boolean {
  return type === ChartType.Pie || type === ChartType.Donut || type === ChartType.Gauge;
}

/**
 * Checks if the given chart type is an XY chart (Bar, Column, Line, Area, or Range).
 * @param type The chart type to check.
 * @returns True if the type is an XY chart, false otherwise.
 */
export function isXYChart(type: string | ChartType): boolean {
  return (
    type === ChartType.Bar ||
    type === ChartType.Column ||
    type === ChartType.Line ||
    type === ChartType.Area ||
    type === ChartType.Range ||
    type === ChartType.Streaming
  );
}

/**
 * Checks if the given chart type is a Line chart (Line, Area, or Range).
 * @param type The chart type to check.
 * @returns True if the type is a Line chart, false otherwise.
 */
export function isLineChart(type: string | ChartType): boolean {
  return type === ChartType.Line || type === ChartType.Area || type === ChartType.Range;
}

/**
 * Checks if the given chart type is a Bar chart (Bar or Column).
 * @param type The chart type to check.
 * @returns True if the type is a Bar chart, false otherwise.
 */
export function isBarChart(type: string | ChartType): boolean {
  return type === ChartType.Bar || type === ChartType.Column;
}

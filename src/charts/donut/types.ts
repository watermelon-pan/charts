import { Font } from '~types';
import { PieChartOptions, PieData } from '../pie/pie.types';

/**
 * Data accepted by donut charts.
 *
 * Donut charts use the same category-to-value input shapes as pie charts.
 */
export type DonutData = PieData;

/**
 * Options for donut charts.
 */
export interface DonutChartOptions extends PieChartOptions {
  /**
   * Text labels rendered in the center of the donut hole.
   */
  centerLabels?: CenterLabel[];
}

/**
 * One line of text displayed in the center of a donut chart.
 */
export interface CenterLabel {
  /**
   * The text content of the label.
   */
  text?: string;

  /**
   * Font styling for the label.
   */
  font?: Font;
}

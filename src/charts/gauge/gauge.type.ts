import { ChartData, ChartOptions } from '~types';

/**
 * Data accepted by gauge charts.
 *
 * `scales` defines the labeled ranges shown around the gauge, while `value`
 * is the current numeric value indicated by the gauge needle or fill.
 */
export type GaugeData = {
  /** Scale labels and range values used to render the gauge bands. */
  scales: ChartData;
  /** Current value displayed by the gauge. */
  value: number;
};

/**
 * Normalized data view produced from `GaugeData` before rendering.
 */
export type DataView = {
  category: { name?: string; labels?: unknown[] };
  series: {
    name?: string;
    data: number[];
  }[];
  value: number;
};

/**
 * Options for gauge charts.
 */
export interface GaugeOptions extends ChartOptions {
  /** Inner radius of the gauge arc in pixels or percentage. */
  innerRadius?: string | number;
}

/**
 * Row-oriented data model used while normalizing gauge scale data.
 */
export interface GaugeDataModel {
  data: {
    [key: string]: string | number;
  }[];
}

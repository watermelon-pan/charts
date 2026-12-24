import { Position } from '~enums';
import type { TooltipBaseOptions } from '../charts/tooltip';
import type { ChartEvent } from './chart.event.types';
import type { MarkerStyle } from './chart.types';
import type { Font } from './font.types';

/**
 * One item rendered in a chart legend.
 *
 * Legend items usually represent a series or category. The chart legend uses
 * these fields to render labels, markers, selected state, and hidden state.
 */
export interface LegendItem {
  /** The label text for the legend item. */
  text: string;
  /** The color associated with the legend item. */
  color?: string;
  /** Whether the legend item is currently selected by the library legend controller. */
  selected?: boolean;
  /** Whether the legend item is hidden from chart rendering. */
  hidden?: boolean;
  /** The index of the legend item in the legend list. */
  index?: number;
}

/**
 * Shared legend configuration for chart types that render a legend.
 *
 * Use `selectable` when users should be able to toggle series or category
 * visibility. Use `customItems` when an application wants complete control over
 * the legend entries displayed by the library legend surface.
 */
export interface LegendOptions {
  /** Font settings for legend labels. Defaults to the chart font when omitted. */
  font?: Font;
  /** Enables built-in legend selection and emits legend selection events. */
  selectable?: boolean;
  /** Callback invoked when a legend item is clicked. */
  onItemClick?(event: ChartEvent<LegendItem>): void;
  /** Formats the displayed label text for each legend item. */
  formatLabel?(legendItem: LegendItem): string;
  /** Controls whether the legend is rendered. */
  display?: boolean;
  /** Preferred legend position around the chart area. */
  position?: Position;
  /** Reverses legend item order after items are generated. */
  reverse?: boolean;
  /** Marker shape used for legend items unless item-specific marker styles override it. */
  markerStyle?: MarkerStyle;
  /** Tooltip options shown when hovering legend items. */
  tooltip?: TooltipBaseOptions;
  /** Layout direction used by the legend renderer. */
  direction?: LegendDirection;
  /** Alignment within the legend container. */
  align?: LegendAlign;
  /** Allows chart-specific legend logic to render different marker icons per item. */
  enableDifferentIcons?: boolean;
  /** Advanced state handlers for custom legend item selection and active/inactive styles. */
  states?: {
    /** Called when an item is selected. */
    setSelected?: (item: LegendItem) => void;
    /** Called when an item is unselected. */
    setUnSelected?: (item: LegendItem) => void;
    /** Called to set inactive style for an item. */
    setItemInactiveStyle?: (item: LegendItem) => void;
    /** Called to set active style for an item. */
    setItemActiveStyle?: (item: LegendItem) => void;
  };
  /** Explicit legend item list. When set, these items replace generated chart legend entries. */
  customItems?: LegendItem[];
}

/**
 * Direction of the legend layout: horizontal (x), vertical (y), or radial (r).
 */
export type LegendDirection = 'x' | 'y' | 'r';

/**
 * Alignment options for the legend: left, right, top, or bottom.
 */
export type LegendAlign = 'left' | 'right' | 'top' | 'bottom';

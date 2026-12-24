import type { CJUnknownChartType } from '~types';
import type { CJActiveElement, CJPoint, CJTooltipModel } from '~types/cj.types';
import { CJTooltip } from '~types/cj.types';

/**
 * Augment Chart.js to recognise all custom positioner names.
 */
declare module 'chart.js' {
  interface TooltipPositionerMap {
    /** Pins the tooltip to the current mouse cursor position. */
    mouse: (_elements: readonly CJActiveElement[], eventPosition: CJPoint) => CJPoint | false;
    /** Pins the tooltip to the left edge of the chart area; y tracks the active elements. */
    axisLeft: (
      this: CJTooltipModel<CJUnknownChartType>,
      _elements: readonly CJActiveElement[],
      _eventPosition: CJPoint,
    ) => CJPoint | false;
    /** Pins the tooltip to the right edge of the chart area; y tracks the active elements. */
    axisRight: (
      this: CJTooltipModel<CJUnknownChartType>,
      _elements: readonly CJActiveElement[],
      _eventPosition: CJPoint,
    ) => CJPoint | false;
    /** Pins the tooltip to the top edge of the chart area; x tracks the active elements. */
    axisTop: (
      this: CJTooltipModel<CJUnknownChartType>,
      _elements: readonly CJActiveElement[],
      _eventPosition: CJPoint,
    ) => CJPoint | false;
    /** Pins the tooltip to the bottom edge of the chart area; x tracks the active elements. */
    axisBottom: (
      this: CJTooltipModel<CJUnknownChartType>,
      _elements: readonly CJActiveElement[],
      _eventPosition: CJPoint,
    ) => CJPoint | false;
    /** Pins the caret to the left edge of the active element(s); y tracks the element's value position (top of bar). */
    left: (
      this: CJTooltipModel<CJUnknownChartType>,
      elements: readonly CJActiveElement[],
      eventPosition: CJPoint,
    ) => CJPoint | false;
    /** Pins the caret to the right edge of the active element(s); y tracks the element's value position (top of bar). */
    right: (
      this: CJTooltipModel<CJUnknownChartType>,
      elements: readonly CJActiveElement[],
      eventPosition: CJPoint,
    ) => CJPoint | false;
    /** Pins the caret to the top edge of the active element(s); x tracks the element's horizontal center. */
    top: (
      this: CJTooltipModel<CJUnknownChartType>,
      elements: readonly CJActiveElement[],
      eventPosition: CJPoint,
    ) => CJPoint | false;
    /** Pins the caret to the bottom edge of the active element(s); x tracks the element's horizontal center. For bars, the bottom is the baseline. */
    bottom: (
      this: CJTooltipModel<CJUnknownChartType>,
      elements: readonly CJActiveElement[],
      eventPosition: CJPoint,
    ) => CJPoint | false;
  }
}

/** Returns the left x coordinate for bar-type elements, or the element x for others. */
function getElementLeftX(element: CJActiveElement['element']): number {
  const width = 'width' in element && typeof element.width === 'number' ? element.width : 0;
  return element.x - width;
}

/** Returns the bottom y coordinate for bar-type elements, or the element y for others. */
function getElementBaseY(element: CJActiveElement['element']): number {
  return 'base' in element && typeof element.base === 'number' ? element.base : element.y;
}

/**
 * Follows the cursor exactly — the tooltip caret is placed at the mouse position.
 */
CJTooltip.positioners.mouse = (_elements: readonly CJActiveElement[], eventPosition: CJPoint): CJPoint => ({
  x: eventPosition.x,
  y: eventPosition.y,
});

/**
 * Pins the tooltip to the left edge of the chart area.
 * The y position tracks the average of all active element positions.
 */
CJTooltip.positioners.axisLeft = function (
  this: CJTooltipModel<CJUnknownChartType>,
  elements: readonly CJActiveElement[],
  _eventPosition: CJPoint,
): CJPoint {
  const { left, top, bottom } = this.chart.chartArea;
  const avgY = elements.length
    ? elements.reduce((sum, el) => sum + el.element.y, 0) / elements.length
    : (top + bottom) / 2;
  return { x: left, y: avgY };
};

/**
 * Pins the tooltip to the right edge of the chart area.
 * The y position tracks the average of all active element positions.
 */
CJTooltip.positioners.axisRight = function (
  this: CJTooltipModel<CJUnknownChartType>,
  elements: readonly CJActiveElement[],
  _eventPosition: CJPoint,
): CJPoint {
  const { right, top, bottom } = this.chart.chartArea;
  const avgY = elements.length
    ? elements.reduce((sum, el) => sum + el.element.y, 0) / elements.length
    : (top + bottom) / 2;
  return { x: right, y: avgY };
};

/**
 * Pins the tooltip to the top edge of the chart area.
 * The x position tracks the average of all active element positions.
 */
CJTooltip.positioners.axisTop = function (
  this: CJTooltipModel<CJUnknownChartType>,
  elements: readonly CJActiveElement[],
  _eventPosition: CJPoint,
): CJPoint {
  const { top, left, right } = this.chart.chartArea;
  const avgX = elements.length
    ? elements.reduce((sum, el) => sum + el.element.x, 0) / elements.length
    : (left + right) / 2;
  return { x: avgX, y: top };
};

/**
 * Pins the tooltip to the bottom edge of the chart area.
 * The x position tracks the average of all active element positions.
 */
CJTooltip.positioners.axisBottom = function (
  this: CJTooltipModel<CJUnknownChartType>,
  elements: readonly CJActiveElement[],
  _eventPosition: CJPoint,
): CJPoint {
  const { bottom, left, right } = this.chart.chartArea;
  const avgX = elements.length
    ? elements.reduce((sum, el) => sum + el.element.x, 0) / elements.length
    : (left + right) / 2;
  return { x: avgX, y: bottom };
};

/**
 * Pins the caret to the left edge of each active element; y tracks the element's value position.
 * The tooltip body appears to the left (use with xAlign = 'right').
 */
CJTooltip.positioners.left = function (
  this: CJTooltipModel<CJUnknownChartType>,
  elements: readonly CJActiveElement[],
  eventPosition: CJPoint,
): CJPoint {
  if (!elements.length) {
    return { x: eventPosition.x, y: eventPosition.y };
  }
  const avgX = elements.reduce((sum, el) => sum + getElementLeftX(el.element), 0) / elements.length;
  const avgY = elements.reduce((sum, el) => sum + el.element.y, 0) / elements.length;
  return { x: avgX, y: avgY };
};

/**
 * Pins the caret to the right edge of each active element; y tracks the element's value position.
 * The tooltip body appears to the right (use with xAlign = 'left').
 */
CJTooltip.positioners.right = function (
  this: CJTooltipModel<CJUnknownChartType>,
  elements: readonly CJActiveElement[],
  eventPosition: CJPoint,
): CJPoint {
  if (!elements.length) {
    return { x: eventPosition.x, y: eventPosition.y };
  }
  const avgX = elements.reduce((sum, el) => sum + el.element.x, 0) / elements.length;
  const avgY = elements.reduce((sum, el) => sum + el.element.y, 0) / elements.length;
  return { x: avgX, y: avgY };
};

/**
 * Pins the caret to the top edge of each active element; x tracks the horizontal centre.
 * The tooltip body appears above (use with yAlign = 'bottom').
 */
CJTooltip.positioners.top = function (
  this: CJTooltipModel<CJUnknownChartType>,
  elements: readonly CJActiveElement[],
  eventPosition: CJPoint,
): CJPoint {
  if (!elements.length) {
    return { x: eventPosition.x, y: eventPosition.y };
  }
  const avgX = elements.reduce((sum, el) => sum + el.element.x, 0) / elements.length;
  const avgY = elements.reduce((sum, el) => sum + el.element.y, 0) / elements.length;
  return { x: avgX, y: avgY };
};

/**
 * Pins the caret to the bottom edge of each active element.
 * The tooltip body appears below (use with yAlign = 'top').
 * For bar elements, the bottom is the baseline; for others, the element y is used.
 */
CJTooltip.positioners.bottom = function (
  this: CJTooltipModel<CJUnknownChartType>,
  elements: readonly CJActiveElement[],
  eventPosition: CJPoint,
): CJPoint {
  if (!elements.length) {
    return { x: eventPosition.x, y: eventPosition.y };
  }
  const avgX = elements.reduce((sum, el) => sum + el.element.x, 0) / elements.length;
  const avgY = elements.reduce((sum, el) => sum + getElementBaseY(el.element), 0) / elements.length;
  return { x: avgX, y: avgY };
};

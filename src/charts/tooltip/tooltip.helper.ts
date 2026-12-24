/* eslint-disable @typescript-eslint/no-explicit-any */
import { ChartEventType, Position } from '~enums';
import { ChartEvent, EventContext } from '~types';
import { ChartData, ChartOptions } from '~types/chart.types';
import { COMPONENT_PREFIX, Theme } from '../../core';
import { DomElement, findDomElement, mergeObjects } from '../../helpers';
import type { Chart } from '../.internal';
import { TooltipPositions } from './tooltip.style';
import {
  PositionDirection,
  TooltipBaseOptions,
  TooltipBodyItem,
  TooltipColors,
  TooltipContext,
  TooltipOptions,
} from './tooltip.types';

/**
 * The DOM id used for the chart tooltip element.
 */
export const TOOLTIP_ID = `${COMPONENT_PREFIX}-tooltip`;
/**
 * The CSS class used for the chart tooltip element.
 */
export const TOOLTIP_CLASS = TOOLTIP_ID;
/**
 * Default tooltip options for all charts.
 */
export const defaultTooltipOptions: TooltipOptions = {
  fontSize: '13px',
  borderRadius: '4px',
  padding: '0.5rem 0.75rem',
  showTotal: false,
  appendToBody: false,
  zIndex: 888,
  hideIcon: false,
};

/**
 * Gets the tooltip DOM element for a chart.
 * @param options Tooltip options.
 * @param parentElement The parent HTML element.
 * @returns The tooltip DOM element.
 */
export function getTooltipDom(options: TooltipBaseOptions, parentElement?: HTMLElement): DomElement | null {
  if (options?.appendToBody) {
    return findDomElement(`#${TOOLTIP_ID}`);
  } else {
    return findDomElement(`.${TOOLTIP_ID}`, parentElement);
  }
}

/**
 * Initializes and returns a tooltip DOM element for a chart, using the provided options and context.
 * @param options Tooltip options.
 * @param chartOptions Chart options.
 * @param colors The current theme.
 * @param chart The chart instance.
 * @param context The tooltip context.
 * @returns The tooltip DOM element.
 */
export function initTooltip(
  options: TooltipOptions,
  chartOptions: ChartOptions,
  colors: TooltipColors,
  chart: any,
  context: TooltipContext,
): DomElement {
  const tooltip = getTooltipElement(options, chart.canvas.parentElement);

  const tooltipContainer = getTooltipContainer(
    mergeObjects(defaultTooltipOptions, options || {}),
    colors,
    chartOptions?.rtl,
  );
  if (options?.customHtml) {
    tooltipContainer?.setHtml(options.customHtml(context));
    tooltip.addChild(tooltipContainer);
    return tooltip;
  }
  // title
  if (options?.title) {
    let title = '';
    if (typeof options.title === 'string') {
      title = options.title;
    } else if (typeof options.title === 'function') {
      title = options.title(context);
    }
    tooltipContainer
      ?.newChild('div')
      .addClass(`${TOOLTIP_CLASS}-title`)
      .setStyle('font-weight', 'bold')
      .setStyle('white-space', 'nowrap')
      .setHtml(title);
  }
  // header
  if (options.header) {
    let header = '';
    if (typeof options.header === 'string') {
      header = options.header;
    } else if (typeof options.header === 'function') {
      header = options.header(context);
    }
    tooltipContainer.newChild('div').addClass(`${TOOLTIP_CLASS}-header`).setHtml(header);
  }
  // before body
  if (options.beforeBody) {
    let beforeBody = '';
    if (typeof options.beforeBody === 'string') {
      beforeBody = options.beforeBody;
    } else if (typeof options.beforeBody === 'function') {
      beforeBody = options.beforeBody(context);
    }
    tooltipContainer.newChild('div').addClass(`${TOOLTIP_CLASS}-before-body`).setHtml(beforeBody);
  }
  // body
  if (options.body) {
    let body = '';
    if (typeof options.body === 'string') {
      body = options.body;
    } else if (typeof options.body === 'function') {
      body = options.body(context);
    }
    tooltipContainer.newChild('div').addClass(`${TOOLTIP_CLASS}-body`).setHtml(body);
  }
  // after body
  if (options.afterBody) {
    let afterBody = '';
    if (typeof options.afterBody === 'string') {
      afterBody = options.afterBody;
    } else if (typeof options.afterBody === 'function') {
      afterBody = options.afterBody(context);
    }
    tooltipContainer.newChild('div').addClass(`${TOOLTIP_CLASS}-after-body`).setHtml(afterBody);
  }
  // footer
  if (options?.footer) {
    let footer = '';
    if (typeof options.footer === 'string') {
      footer = options.footer;
    } else if (typeof options.footer === 'function') {
      footer = options.footer(context);
    }
    tooltipContainer.newChild('div').addClass(`${TOOLTIP_CLASS}-footer`).setHtml(footer);
  }
  tooltip.addChild(tooltipContainer);
  return tooltip;
}

// ── Tooltip section builders ──────────────────────────────────────────────
// These helpers let `customHtml` authors construct standard tooltip sections
// without having to manually create DomElement trees.

/**
 * Builds the HTML string for a tooltip title section.
 * @param title The title text to display.
 * @returns The HTML string for the title section.
 */
export function buildTooltipTitle(title: string): string {
  return new DomElement('div')
    .addClass(`${TOOLTIP_CLASS}-title`)
    .setStyle('font-weight', 'bold')
    .setStyle('white-space', 'nowrap')
    .setHtml(title).nativeElement.outerHTML;
}

/**
 * Builds the HTML string for a tooltip body section from an array of items.
 * Each item is rendered as a row with an icon swatch, label, and value.
 * @param items The body items to render.
 * @returns The HTML string for the body section.
 */
export function buildTooltipBody(items: TooltipBodyItem[]): string {
  const wrapper = new DomElement('div').addClass(`${TOOLTIP_CLASS}-body`);

  items.forEach((item) => {
    const row = new DomElement('div')
      .addClass(`${TOOLTIP_CLASS}-item`)
      .setStyle('display', 'flex')
      .setStyle('align-items', 'center');

    if (item.active) {
      row.addClass('active');
    }
    if (item.backgroundColor) {
      // icon
      row.addChild(
        new DomElement('span')
          .addClass(`${TOOLTIP_CLASS}-icon`)
          .setStyle('display', 'inline-block')
          .setStyle('margin-inline-end', '0.25rem')
          .setStyle('width', '1em')
          .setStyle('height', '1em')
          .setStyle('background', item.backgroundColor)
          .setStyle('border-radius', '4px')
          .setStyle('border-style', 'solid')
          .setStyle('forced-color-adjust', 'none')
          .setStyle('border-color', item.borderColor ?? item.backgroundColor)
          .setStyle('border-width', '1px'),
      );
    }

    // label
    row.addChild(
      new DomElement('span').addClass(`${TOOLTIP_CLASS}-label`).setStyle('white-space', 'nowrap').setText(item.label),
    );

    // value
    row.addChild(
      new DomElement('span')
        .addClass(`${TOOLTIP_CLASS}-values`)
        .setStyle('flex', '1')
        .setStyle('text-align', 'end')
        .setStyle('white-space', 'nowrap')
        .setStyle('margin-inline-start', '1rem')
        .setText(item.valueText),
    );

    wrapper.addChild(row);
  });

  return wrapper.nativeElement.outerHTML;
}

/**
 * Builds the HTML string for a tooltip footer section.
 * @param footer The footer text to display.
 * @returns The HTML string for the footer section.
 */
export function buildTooltipFooter(footer: string): string {
  return new DomElement('div').addClass(`${TOOLTIP_CLASS}-footer`).setHtml(footer).nativeElement.outerHTML;
}

/**
 * Gets or creates the tooltip DOM element for a chart.
 * @param options Tooltip options.
 * @param parentElement The parent HTML element.
 * @param rtl Whether to use right-to-left layout.
 * @param allowHover Whether to allow hover interactions.
 * @returns The tooltip DOM element.
 */
export function getTooltipElement(options: TooltipOptions, parentElement: HTMLElement): DomElement {
  let tooltipEl = getTooltipDom(options, parentElement);
  // Create element on first render
  if (!tooltipEl) {
    const allowHover = options?.allowHover ?? false;
    tooltipEl = new DomElement('div')
      .addClass(`${TOOLTIP_CLASS}`)
      .setStyle('opacity', 0)
      .setStyle('pointer-events', allowHover ? 'auto' : 'none')
      .setStyle('position', 'absolute')
      .setStyle('transition', 'all .1s ease')
      .setStyle('z-index', options.zIndex);

    if (options?.appendToBody) {
      tooltipEl.setAttribute('id', TOOLTIP_ID).appendToBody();
    } else {
      tooltipEl.appendTo(parentElement);
    }
    if (options?.maxWidth) {
      tooltipEl.setStyle('max-width', options.maxWidth);
    }
    tooltipEl.setStyle('min-width', options?.minWidth ? options.minWidth : 'max-content');
  }
  tooltipEl.clearChildren();
  tooltipEl.setStyle('opacity', 0);

  tooltipEl.setStyle('line-height', '1.5');
  return tooltipEl;
}

/**
 * Creates and returns the tooltip container DOM element with the correct styles.
 * @param options Tooltip options.
 * @param colors The current theme.
 * @returns The tooltip container DOM element.
 */
export function getTooltipContainer(options: TooltipOptions, colors?: TooltipColors, rtl?: boolean): DomElement {
  return new DomElement('div')
    .addClass(`${TOOLTIP_CLASS}-container`)
    .setStyle('border-radius', options.borderRadius)
    .setStyle('padding', options.padding)
    .setStyle('font-size', options.fontSize)
    .setStyle('background-color', colors?.backgroundColor)
    .setStyle('border', colors?.borderColor ? `1px solid ${colors.borderColor}` : undefined)
    .setStyle('forced-color-adjust', 'none')
    .setStyle('color', colors?.textColor)
    .setStyle('direction', rtl ? 'rtl' : 'ltr');
}

/**
 * Sets the position and style of the tooltip element based on alignment and chart context.
 * @param alignKey The alignment key for tooltip positioning.
 * @param tooltipEl The tooltip DOM element.
 * @param left The left position in pixels.
 * @param top The top position in pixels.
 * @param colors The current theme.
 * @param chart The chart instance (optional).
 */
export function setPosition(
  alignKey: PositionDirection,
  tooltipEl: DomElement,
  left: number,
  top: number,
  colors: TooltipColors,
  chart?: any,
): void {
  let arrowEl = findDomElement(`.${TOOLTIP_CLASS}-arrow`, tooltipEl.nativeElement);
  if (!arrowEl && alignKey !== PositionDirection.CenterCenter) {
    arrowEl = new DomElement('div')
      .addClass(`${TOOLTIP_CLASS}-arrow`)
      .setStyle('position', 'absolute')
      .setStyle('border-style', 'solid')
      .setStyle('background-color', colors?.backgroundColor)
      .setStyle('forced-color-adjust', 'none')
      .setStyle('border-width', '1px')
      .setStyle('border-bottom-color', 'transparent')
      .setStyle('border-left-color', 'transparent')
      .setStyle('border-top-color', colors?.borderColor ?? 'transparent')
      .setStyle('border-right-color', colors?.borderColor ?? 'transparent')
      .setStyle('width', '12px')
      .setStyle('height', '12px')
      .setStyle('box-sizing', 'border-box');
    tooltipEl.addChild(arrowEl);
  }
  const currentPosition = TooltipPositions[alignKey];
  // Remove caret position
  Object.values(PositionDirection).forEach((direction) => {
    tooltipEl.removeClass(direction);
  });
  if (currentPosition) {
    // Set caret position
    tooltipEl.addClass(alignKey);
    if (arrowEl && currentPosition.arrow) {
      Object.entries(TooltipPositions[alignKey].arrow as { [key: string]: string }).forEach(([key, value]) => {
        arrowEl.setStyle(key, value);
      });
    }
    tooltipEl.setStyle('transform', currentPosition.transform);
  } else {
    tooltipEl.addClass('no-transform');
  }
  if (chart?.canvas?.parentElement) {
    const styles = getComputedStyle(chart.canvas.parentElement);
    const parentElementPaddingTop = styles.paddingTop;
    const parentElementPaddingLeft = styles.paddingLeft;
    left = left + parseFloat(parentElementPaddingLeft);
    top = top + parseFloat(parentElementPaddingTop);
  }
  tooltipEl.setStyle('left', left + 'px');
  tooltipEl.setStyle('top', top + 'px');
  tooltipEl.setStyle('opacity', '1');
}

/**
 * Returns the tooltip alignment direction for a given chart position.
 * @param position The chart position.
 * @returns The tooltip alignment direction.
 */
export function getPositionDirection(position?: Position): PositionDirection {
  if (position === Position.Right) {
    return PositionDirection.RightCenter;
  } else if (position === Position.Left) {
    return PositionDirection.LeftCenter;
  } else if (position === Position.Top) {
    return PositionDirection.CenterTop;
  } else {
    return PositionDirection.CenterBottom;
  }
}

/**
 * Computes the tooltip color styles based on options, context, and theme.
 * If a customColors function is provided in options, its result will override the default colors.
 *
 * @param options Tooltip options, possibly containing color overrides or a customColors function.
 * @param context The current tooltip context (items, active item, etc).
 * @param theme   The current chart theme, providing default tooltip colors.
 * @returns       The resolved tooltip colors for background, text, and border.
 */
export function getTooltipColors(options: TooltipOptions, context: TooltipContext, theme: Theme): TooltipColors {
  const colors: TooltipColors = {};
  colors.backgroundColor = options?.backgroundColor || theme?.tooltipBackgroundColor;
  colors.textColor = options?.textColor || theme?.tooltipTextColor;
  colors.borderColor = options?.borderColor || theme?.tooltipBorderColor || theme?.tooltipBackgroundColor;

  if (options.customColors) {
    const customColors = options.customColors(context);
    colors.backgroundColor = customColors?.backgroundColor || colors.backgroundColor;
    colors.textColor = customColors?.textColor || colors.textColor;
    colors.borderColor = customColors?.borderColor || colors.borderColor;
  }
  return colors;
}

/**
 * Destroys the tooltip element.
 * @param options Tooltip options.
 * @param parentElement The parent HTML element.
 */
export function destroyTooltip(options: TooltipBaseOptions, parentElement?: HTMLElement): void {
  const tooltipEle = getTooltipDom(options, parentElement);
  if (tooltipEle) {
    removeTooltipEventListeners(tooltipEle);
    tooltipEle.remove();
  }
}

/**
 * Tooltip event handlers.
 */
const tooltipHandlers = new WeakMap<
  HTMLElement,
  {
    click: (event: MouseEvent) => void;
    enter: (event: MouseEvent) => void;
    leave: (event: MouseEvent) => void;
  }
>();

/**
 * Handles click events on the tooltip.
 * @param event The mouse event.
 * @param chart The chart instance.
 * @param options Tooltip options.
 */
function tooltipHandleClick(event: MouseEvent, chart: any, options?: TooltipOptions, tooltipContext?: TooltipContext) {
  const el = event.currentTarget as HTMLElement;

  const eventContext: EventContext<TooltipContext> = {
    chart: chart,
    data: tooltipContext ?? {},
    event: event,
  };
  const evt = new ChartEvent(ChartEventType.TooltipClick, eventContext);
  el.dispatchEvent(evt);
  if (typeof options?.onClick === 'function') {
    options?.onClick?.(evt);
  }
}

/**
 * Handles mouse enter events on the tooltip.
 * @param event The mouse event.
 */
function tooltipHandleEnter(event: MouseEvent) {
  const tooltipElement = event.currentTarget as HTMLElement;
  tooltipElement.dataset.hover = 'true';
  tooltipElement.dataset.visible = 'true';
}

/**
 * Handles mouse leave events on the tooltip.
 * @param event The mouse event.
 */
function tooltipHandleLeave(event: MouseEvent, chart?: Chart<ChartData, ChartOptions>): void {
  const tooltipElement = event.currentTarget as HTMLElement;
  tooltipElement.dataset.hover = 'false';
  tooltipElement.dataset.visible = 'false';
  tooltipElement.style.opacity = '0';

  if (chart?.api) {
    chart.api.setActiveElements([]);
    chart.api.tooltip?.setActiveElements([], { x: 0, y: 0 });
  }
  chart?.update?.();
}

/**
 * Adds event listeners to the tooltip element.
 * @param tooltipElement The tooltip element.
 * @param chart The chart instance.
 * @param options Tooltip options.
 * @returns
 */
export function addTooltipEventListeners(
  tooltipElement?: DomElement,
  chart?: Chart<ChartData, ChartOptions>,
  options?: TooltipOptions,
  tooltipContext?: TooltipContext,
): void {
  const el = tooltipElement?.nativeElement as HTMLElement | undefined;
  if (!el || tooltipHandlers.has(el)) return;

  const handlers = {
    click: (event: MouseEvent) => tooltipHandleClick(event, chart, options, tooltipContext),
    enter: tooltipHandleEnter,
    leave: (event: MouseEvent) => tooltipHandleLeave(event, chart),
  };

  tooltipHandlers.set(el, handlers);

  el.addEventListener('click', handlers.click);
  el.addEventListener('mouseenter', handlers.enter);
  el.addEventListener('mouseleave', handlers.leave);
}

/**
 * Removes event listeners from the tooltip element.
 * @param tooltipElement The tooltip element.
 * @returns
 */
export function removeTooltipEventListeners(tooltipElement: DomElement) {
  const el = tooltipElement?.nativeElement as HTMLElement | undefined;
  if (!el) return;

  const handlers = tooltipHandlers.get(el);
  if (!handlers) return;

  el.removeEventListener('click', handlers.click);
  el.removeEventListener('mouseenter', handlers.enter);
  el.removeEventListener('mouseleave', handlers.leave);

  tooltipHandlers.delete(el);
}

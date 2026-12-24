import { _DeepPartialObject } from 'chart.js/dist/types/utils';
import { ChartEventType, HighContrastColor, Position } from '~enums';
import { ChartData, ChartEvent, ChartOptions, EventContext, LegendItem } from '~types';
import {
  CJ,
  CJEvent,
  CJFontSpec,
  CJLayoutPosition,
  CJLegendElement,
  CJLegendItem,
  CJLegendOptions,
  CJType,
} from '~types/cj.types';
import { COMPONENT_PREFIX, ThemeName } from '../../core';
import { DomElement, mergeObjects } from '../../helpers';
import type { Chart } from '../.internal';
import { PluginId, SegmentClickablePlugin } from '../.plugins';
import { PositionDirection, TooltipBaseOptions, TooltipContext } from '../tooltip';
import {
  addTooltipEventListeners,
  destroyTooltip,
  getPositionDirection,
  getTooltipColors,
  initTooltip,
  removeTooltipEventListeners,
  setPosition,
} from '../tooltip/tooltip.helper';

const legendHoverBackgroundClassName = `${COMPONENT_PREFIX}-legend-hover-background`;
/**
 * Legend class manages the legend items and interactions for a chart.
 * Handles selection, hover, and tooltip logic for chart legends.
 * @template TChart The chart type this legend is associated with.
 */
export class Legend<TChart extends Chart<ChartData, ChartOptions>> {
  items: LegendItem[] = [];
  label2FormattedMapping: Map<string, string> = new Map();

  private tooltipElement: DomElement | null = null;
  /**
   * Returns the currently selected legend items.
   */
  get selectedItems(): LegendItem[] {
    return this.items.filter((item) => item.selected);
  }
  /**
   * Creates a new Legend instance for the given chart.
   * @param chart The chart instance this legend is associated with.
   */
  constructor(public chart: TChart) {}

  /**
   * Changes the selected legend items to the provided set.
   * @param items The legend items to select.
   */
  changeSelectedItems(items: LegendItem[]): void {
    const itemsChangedToSelect = items.filter((item) => !this.selectedItems.find((si) => si.text === item.text));
    const itemsChangedToUnselect = this.selectedItems.filter((item) => !items.find((si) => si.text === item.text));
    itemsChangedToSelect.forEach((si) => {
      this.selectItem(si);
    });
    itemsChangedToUnselect.forEach((usi) => {
      this.unselectItem(usi);
    });

    this.items = this.items?.map((item) => ({
      ...item,
      selected: !!items?.some((selected) => selected.text === item.text),
    }));

    (this.chart.getPlugin(PluginId.segmentClickable) as SegmentClickablePlugin)?.setSegmentStatus(true);
  }

  /**
   * Sets the inactive style for a legend item.
   * @param item The legend item to style as inactive.
   */
  setItemInactiveStyle(item: LegendItem): void {
    if (this.chart.options?.legend?.states?.setItemInactiveStyle) {
      this.chart.options.legend.states.setItemInactiveStyle(item);
    }
  }

  /**
   * Sets the active style for a legend item.
   * @param item The legend item to style as active.
   */
  setItemActiveStyle(item: LegendItem): void {
    if (this.chart?.options?.legend?.states?.setItemActiveStyle) {
      this.chart.options.legend.states.setItemActiveStyle(item);
    }
  }

  /**
   * Returns the Chart.js legend configuration for this legend.
   * @param opts Optional configuration overrides and callbacks.
   */
  getChartJSConfiguration(opts?: {
    togglable: boolean;
    generateLabels?: (chart: CJ<CJType>) => CJLegendItem[];
    overwriteLabels?: (labels: CJLegendItem[], chart: CJ<CJType>) => CJLegendItem[];
    onItemClick?: (chart: TChart, legendItem: CJLegendItem, event?: CJEvent) => void;
  }): _DeepPartialObject<CJLegendOptions<CJType>> {
    const chartOptions = this.chart.options;
    const fontSpec = mergeObjects(chartOptions.font, chartOptions.legend?.font) as CJFontSpec;
    return {
      display: chartOptions.legend?.display ?? true,
      position: (chartOptions.legend?.position ?? Position.Bottom) as CJLayoutPosition,
      rtl: chartOptions.rtl || false,
      labels: {
        usePointStyle: true,
        boxHeight: fontSpec.size - 2,
        boxWidth: fontSpec.size - 2,
        pointStyle: chartOptions.legend?.markerStyle,
        color:
          this.chart.currentTheme === ThemeName.WindowsHighContrast
            ? HighContrastColor.CanvasText
            : (chartOptions.legend?.font?.color ?? chartOptions.font?.color),
        font: fontSpec,
        generateLabels: (chart: CJ<CJType>) => {
          let gl = CJ.defaults.plugins.legend.labels.generateLabels;
          if (typeof opts?.generateLabels === 'function') {
            gl = opts?.generateLabels;
          }
          const generatedLegendItems = gl(chart);
          const resolvedLegendItems = opts?.overwriteLabels
            ? opts.overwriteLabels(generatedLegendItems, chart)
            : generatedLegendItems;
          const formatLabel = this.chart.options.legend?.formatLabel;
          const inactiveColor = this.chart.getCurrentTheme().inactiveTextColor;

          resolvedLegendItems.forEach((cjLegendItem) => {
            const legendItem = this.toLegendItem(cjLegendItem);
            if (typeof formatLabel === 'function') {
              const originalText = legendItem.text;
              cjLegendItem.text = formatLabel(legendItem);
              legendItem.text = cjLegendItem.text;
              this.label2FormattedMapping.set(originalText, cjLegendItem.text);
            }
            if (!this.items.find((existingLegendItem) => existingLegendItem.text === legendItem.text)) {
              this.items.push(legendItem);
            }
            if (!this.chart.options.legend?.selectable) {
              if (cjLegendItem.hidden) {
                this.setItemInactiveStyle(legendItem);
                cjLegendItem.hidden = false;
                cjLegendItem.fillStyle = inactiveColor;
                cjLegendItem.fontColor = inactiveColor;
                cjLegendItem.strokeStyle = inactiveColor;
              } else {
                this.setItemActiveStyle(legendItem);
              }
            }
          });
          return resolvedLegendItems;
        },
      },
      onClick: (cjEvent: CJEvent, cjLegendItem: CJLegendItem, _cjLegend: CJLegendElement<CJType>) => {
        const canBeSelected = this.chart.options.legend?.selectable;
        if (!canBeSelected && !opts?.togglable) {
          return;
        }
        let legendItem = this.items.find((item) => item.text === cjLegendItem.text);
        if (typeof this.chart.options.legend?.formatLabel === 'function' && !legendItem) {
          const legendItemText = this.label2FormattedMapping.get(cjLegendItem.text);
          if (legendItemText) {
            legendItem = this.items.find((item) => item.text === legendItemText);
          }
        }

        if (!legendItem) {
          legendItem = this.toLegendItem(cjLegendItem);
          this.items.push(legendItem);
        }

        if (canBeSelected) {
          if (legendItem?.selected) {
            this.unselectItem(legendItem);
          } else {
            this.selectItem(legendItem);
          }
          (this.chart.getPlugin(PluginId.segmentClickable) as SegmentClickablePlugin)?.setSegmentStatus();
        }

        if (typeof opts?.onItemClick === 'function') {
          opts.onItemClick(this.chart, cjLegendItem, cjEvent);
        }

        const eventContext: EventContext<LegendItem> = {
          chart: this.chart,
          data: legendItem,
          event: cjEvent,
        };
        const evt = new ChartEvent(ChartEventType.LegendItemClick, eventContext);

        if (this.chart.options.legend?.onItemClick) {
          this.chart.options.legend.onItemClick(evt);
        }
        this.chart.dispatchEvent(evt);
      },
      onLeave: (_cjEvent: CJEvent, _cjLegendItem: CJLegendItem, cjLegend: CJLegendElement<CJType>) => {
        this.leaveLegend(cjLegend);
      },
      onHover: (_cjEvent: CJEvent, cjLegendItem: CJLegendItem, cjLegend: CJLegendElement<CJType>) => {
        this.hoverLegend(cjLegendItem, cjLegend);
      },
    };
  }

  /**
   * Converts a Chart.js legend item to a LegendItem.
   * @param cjLegendItem The Chart.js legend item.
   */
  private toLegendItem(cjLegendItem: CJLegendItem): LegendItem {
    const canBeSelected = this.chart.options.legend?.selectable;
    const legendItem: LegendItem = {
      text: cjLegendItem.text,
      color: cjLegendItem.fillStyle as string,
      index: cjLegendItem.index,
      hidden: cjLegendItem.hidden,
      selected: canBeSelected ? this.items.find((item) => item.text === cjLegendItem.text)?.selected : undefined,
    };
    return legendItem;
  }

  /**
   * Sets the selected style for a legend item.
   * @param legendItem The legend item to style as selected.
   */
  private setItemSelectedStyle(legendItem: LegendItem): void {
    const cjLegend = this.chart.api?.legend;
    if (!cjLegend) {
      return;
    }
    const index = cjLegend.legendItems?.findIndex((item) => item.text === legendItem.text);
    let focusBox = cjLegend.chart.canvas.parentElement?.querySelector('#legend-index-' + index);
    if (!cjLegend.chart.canvas.parentElement) {
      return;
    }
    if (legendItem.selected) {
      if (!focusBox) {
        focusBox = document.createElement('div');
        focusBox.setAttribute('id', 'legend-index-' + index);
      }
      const backgroundColor = this.chart.getCurrentTheme()?.legendSelectedBackgroundColor;
      this.setLegendHighlightState(legendItem, focusBox, backgroundColor);
    } else {
      focusBox?.remove();
    }
  }

  /**
   * Resets all legend items to unselected state and resets their styles.
   */
  public resetLegendItems(): void {
    this.items.forEach((item) => {
      item.selected = false;
      this.resetStylesForSelectedItem(item);
    });
  }

  /**
   * Resets the styles for all currently selected legend items.
   */
  public resetSelectedLegendItems(): void {
    this.selectedItems.forEach((legendItem) => {
      this.resetStylesForSelectedItem(legendItem);
    });
  }

  /**
   * Selects a legend item and applies selected style.
   * @param item The legend item to select.
   */
  public selectItem(item: LegendItem): void {
    item.selected = true;
    this.setItemSelectedStyle(item);
  }

  /**
   * Unselects a legend item and removes selected style.
   * @param item The legend item to unselect.
   */
  public unselectItem(item: LegendItem): void {
    item.selected = false;
    const legendItem = this.items.find((it) => it.text === item.text);
    if (legendItem) {
      legendItem.selected = false;
    }
    this.removeBackgroundForSelectedItem(item);
  }

  /**
   * Resets the styles for a selected legend item.
   * @param legendItem The legend item to reset.
   */
  private resetStylesForSelectedItem(legendItem: LegendItem): void {
    const cjLegend = this.chart.api?.legend;
    if (cjLegend) {
      this.removeBackgroundForSelectedItem(legendItem);
      this.setItemSelectedStyle(legendItem);
    }
  }

  /**
   * Removes the background highlight for a selected legend item.
   * @param legendItem The legend item to update.
   * @returns True if background was removed, false otherwise.
   */
  private removeBackgroundForSelectedItem(legendItem: LegendItem): boolean {
    const cjLegend = this.chart.api?.legend;
    if (cjLegend) {
      const index = this.chart.api?.legend?.legendItems?.findIndex((item) => item.text === legendItem.text);
      const elemBackground = cjLegend.chart.canvas.parentElement?.querySelector('#legend-index-' + index);
      if (elemBackground) {
        elemBackground.remove();
        return true;
      }
    }

    return false;
  }

  /**
   * Handles hover state for a legend item, showing tooltip and highlight.
   * @param cjLegendItem The Chart.js legend item being hovered.
   * @param cjLegend The Chart.js legend element.
   */
  private hoverLegend(cjLegendItem: CJLegendItem, cjLegend: CJLegendElement<CJType>): void {
    this.setLegendHoverState(cjLegendItem, cjLegend);
    const chart = cjLegend.chart;
    const parentElement = chart.canvas.parentElement;
    const tooltipOptions = this.chart.options.legend?.tooltip;
    if (!tooltipOptions || !parentElement || !cjLegend?.legendItems) {
      return;
    }

    const index = cjLegend.legendItems.findIndex((item) => item.text === cjLegendItem.text);
    if (index === -1) {
      return;
    }

    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore
    const { left, top, width, height } = chart.legend.legendHitBoxes[index];
    const context = {
      activeItem: {
        label: cjLegendItem.text,
        backgroundColor: cjLegendItem.fillStyle as string,
        markerStyle: cjLegendItem.pointStyle,
      },
    } as TooltipContext;
    // Custom tooltip colors
    const tooltipColors = getTooltipColors(tooltipOptions, context, this.chart.getCurrentTheme()!);

    const tooltipEl = initTooltip(tooltipOptions, this.chart.options, tooltipColors, chart, context);
    const position = chart.canvas.getBoundingClientRect();
    const scrollTop = window.scrollY;

    const alignKey = getPositionDirection(cjLegend.position as Position);
    const tooltipPosition = this.calculateTooltipPosition(
      alignKey,
      tooltipOptions,
      position,
      scrollTop,
      left,
      top,
      width,
      height,
    );

    setPosition(alignKey, tooltipEl, tooltipPosition.left, tooltipPosition.top, tooltipColors, chart);
    this.tooltipElement = tooltipEl;
    if (tooltipOptions?.allowHover) {
      removeTooltipEventListeners(this.tooltipElement);
      addTooltipEventListeners(this.tooltipElement, this.chart, tooltipOptions);
    }
  }

  /**
   * Sets the hover highlight state for a legend item.
   * @param cjLegendItem The Chart.js legend item.
   * @param cjLegend The Chart.js legend element.
   */
  private setLegendHoverState(cjLegendItem: CJLegendItem, cjLegend: CJLegendElement<CJType>) {
    let focusBox = cjLegend.chart.canvas.parentElement?.querySelector('.' + legendHoverBackgroundClassName);
    if (!focusBox) {
      focusBox = document.createElement('div');
      focusBox.setAttribute('class', legendHoverBackgroundClassName);
    }
    const backgroundColor = this.chart.getCurrentTheme()?.legendHoverBackgroundColor;
    this.setLegendHighlightState(cjLegendItem, focusBox, backgroundColor);
  }

  /**
   * Calculates the tooltip position for a legend item.
   * @param alignKey The alignment key for tooltip positioning.
   * @param tooltipOptions Tooltip options.
   * @param position The bounding rect of the chart canvas.
   * @param scrollTop The current scroll position.
   * @param left The left offset.
   * @param top The top offset.
   * @param width The width of the legend item.
   * @param height The height of the legend item.
   * @returns The left and top position for the tooltip.
   */
  private calculateTooltipPosition(
    alignKey: PositionDirection,
    tooltipOptions: TooltipBaseOptions,
    position: DOMRect,
    scrollTop: number,
    left: number,
    top: number,
    width: number,
    height: number,
  ): { left: number; top: number } {
    let tooltipLeft = left;
    let tooltipTop = top;

    switch (alignKey) {
      case PositionDirection.RightCenter:
        tooltipLeft = tooltipOptions.appendToBody ? left + position.left : left;
        tooltipTop = tooltipOptions.appendToBody ? top + scrollTop + position.top + height / 2 : top + height / 2;
        break;
      case PositionDirection.CenterBottom:
        tooltipLeft = tooltipOptions.appendToBody ? position.left + left + width / 2 : left + width / 2;
        tooltipTop = tooltipOptions.appendToBody ? position.top + scrollTop + top : top;
        break;
      case PositionDirection.LeftCenter:
        tooltipLeft = tooltipOptions.appendToBody ? position.left + left + width : left + width;
        tooltipTop = tooltipOptions.appendToBody ? position.top + scrollTop + top + height / 2 : top + height / 2;
        break;
      case PositionDirection.CenterTop:
        tooltipLeft = tooltipOptions.appendToBody ? position.left + left + width / 2 : left + width / 2;
        tooltipTop = tooltipOptions.appendToBody ? position.top + scrollTop + top + height : top + height;
        break;
    }

    return { left: tooltipLeft, top: tooltipTop };
  }
  /**
   * Handles leaving the legend area, hiding tooltip and removing highlight.
   * @param cjLegend The Chart.js legend element.
   */
  private leaveLegend(cjLegend: CJLegendElement<CJType>): void {
    this.tooltipElement?.setStyle('opacity', 0);
    const tooltipOptions = this.chart.options.legend?.tooltip;
    const parentElement = cjLegend.chart.canvas.parentElement as HTMLElement;
    if (tooltipOptions) {
      destroyTooltip(tooltipOptions, parentElement);
    }
    const focusBox = parentElement?.querySelector('.' + legendHoverBackgroundClassName);
    if (focusBox) {
      focusBox.remove();
    }
  }

  /**
   * Sets the highlight state for a legend item.
   * @param legendItem The Chart.js legend item.
   * @param focusBox The DOM element for highlight.
   * @param backgroundColor The background color for highlight.
   */
  private setLegendHighlightState(legendItem: CJLegendItem, focusBox: Element, backgroundColor: string) {
    const cjLegend = this.chart.api?.legend;
    if (!cjLegend) {
      return;
    }
    const index = cjLegend.legendItems?.findIndex((item) => item.text === legendItem.text);
    const canvasRect = cjLegend.chart.canvas.getBoundingClientRect();
    const parentRect = cjLegend.chart.canvas.parentElement?.getBoundingClientRect();
    const leftOffset = canvasRect.left - parentRect!.left;
    const topOffset = canvasRect.top - parentRect!.top;
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore
    const { left, top, width, height } = cjLegend.legendHitBoxes[index];
    const newLeft = `${left - 7 + leftOffset}px`;
    const newTop = `${top - 4 + topOffset}px`;
    const newWidth = `${width + 14}px`;
    const newHeight = `${height + 8}px`;
    focusBox.setAttribute(
      'style',
      `left:${newLeft};top:${newTop};width:${newWidth};height:${newHeight};background-color:${backgroundColor};pointer-events:none;position:absolute;border-radius:4px;`,
    );
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore
    focusBox.setAttribute('aria-label', `${legendItem.text}, ${index + 1} of ${cjLegend.legendHitBoxes.length}`);
    cjLegend.chart.canvas.insertAdjacentElement('afterend', focusBox);
  }
}

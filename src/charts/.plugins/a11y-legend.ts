import { KeyboardCode } from '~enums';
import { LegendHitBox } from '~types';

import type { CJ, CJEvent, CJLegendItem } from '~types/cj.types';
import { COMPONENT_PREFIX, isPieChart, isXYChart } from '../../core';
import { DomElement } from '../../helpers';
import { A11yCorePlugin } from './a11y-core';
import { PluginId } from './common';
import { Plugin } from './plugin';
import { SegmentClickablePlugin } from './segment-clickable';
import { CJPluginWithoutId } from './types';
interface LegendWithHitBoxes {
  legendHitBoxes?: LegendHitBox[];
}

const legendContainerClassName = `${COMPONENT_PREFIX}-a11y-legend-container`;

/**
 * Accessibility plugin for legend keyboard navigation and screen reader support.
 * Creates an overlay listbox mirroring Chart.js legend hit boxes so that
 * screen readers can announce legend items and their selection state.
 */
export class A11yLegendPlugin extends Plugin {
  private legendContainerDom?: DomElement;
  private legendInitialized = false;
  private currentFocusIndex = -1;

  id(): PluginId {
    return PluginId.a11yLegend;
  }

  getCJPlugin(): CJPluginWithoutId {
    return {
      afterRender: (): void => {
        this.initLegend();
      },
      resize: (): void => {
        setTimeout(() => {
          this.resetLegend();
        });
      },
    };
  }

  private get focusContainerElement(): HTMLElement | undefined {
    const a11yCore = this.chart.getPlugin(PluginId.a11yCore) as A11yCorePlugin | undefined;
    return a11yCore?.focusContainerDom?.nativeElement;
  }

  private initLegend(): void {
    if (this.legendInitialized) {
      return;
    }
    if (this.chart.options.legend?.hasOwnProperty('display') && !this.chart.options.legend.display) {
      return;
    }

    const parent = this.focusContainerElement;
    if (!parent) {
      return;
    }

    if (!this.legendContainerDom) {
      this.legendContainerDom = forceGetChildByClassName(legendContainerClassName, parent);
    }
    this.legendContainerDom.clearChildren();
    this.resetLegend();
    this.legendInitialized = true;
  }

  private resetLegend(): void {
    let containerTop = 0;
    let containerLeft = 0;
    const isHorizontal = this.hasHorizontal();

    this.chart.api?.legend?.legendItems?.forEach((legendItem: { text: string }, index: number) => {
      const box = ((this.chart.api?.legend as unknown as LegendWithHitBoxes)?.legendHitBoxes?.[
        index
      ] as LegendHitBox) ?? {
        left: 0,
        top: 0,
        width: 0,
        height: 0,
        col: 0,
        row: 0,
      };
      if (index === 0) {
        containerTop = box.top - 5;
        containerLeft = box.left - 5;
      }
      const legendItemDom = this.legendInitialized
        ? this.legendContainerDom?.nativeElement.querySelector(`[data-index="${index}"]`)
        : this.legendContainerDom?.newChild('div');

      if (legendItemDom) {
        this.setLegendItemAttributes(legendItemDom, box, containerLeft, containerTop, legendItem.text, index);
      }

      if (!this.legendInitialized) {
        (legendItemDom as DomElement)?.nativeElement.addEventListener('keydown', this.handleLegendEvents.bind(this));
        (legendItemDom as DomElement)?.nativeElement.addEventListener('click', this.legendClickHandler.bind(this));
      }
    });

    const width = isHorizontal ? this.getLegendDimension('row', 'total') : this.getLegendDimension('col', 'container');
    const height = isHorizontal ? this.getLegendDimension('row', 'container') : this.getLegendDimension('col', 'total');

    this.legendContainerDom?.setAttributes({
      tabindex: '0',
      role: 'listbox',
      'aria-multiselectable': 'true',
      'aria-label': '',
      style: `position: absolute; top: ${containerTop}px; left: ${containerLeft}px;width: ${width}px; height: ${height}px;`,
    });

    this.addEventsForLegend();
  }

  private addEventsForLegend(): void {
    if (this.legendInitialized) {
      return;
    }
    const legendItemDoms = this.legendContainerDom?.nativeElement.querySelectorAll('div');
    const itemCount = legendItemDoms?.length;
    if (itemCount) {
      this.legendContainerDom?.nativeElement.addEventListener('keydown', (event: KeyboardEvent) => {
        switch (event.code) {
          case KeyboardCode.ArrowUp:
          case KeyboardCode.ArrowLeft:
            this.currentFocusIndex = this.currentFocusIndex <= 0 ? itemCount - 1 : this.currentFocusIndex - 1;
            break;
          case KeyboardCode.ArrowDown:
          case KeyboardCode.ArrowRight:
            this.currentFocusIndex = this.currentFocusIndex >= itemCount - 1 ? 0 : this.currentFocusIndex + 1;
            break;
          default:
            return;
        }
        (legendItemDoms[this.currentFocusIndex] as HTMLElement).focus();
        event.preventDefault();
      });
      this.legendContainerDom?.nativeElement.addEventListener('focus', () => {
        this.currentFocusIndex = -1;
      });
    }
  }

  private setLegendItemAttributes(
    legendItemDom: Element | DomElement,
    box: LegendHitBox,
    containerLeft: number,
    containerTop: number,
    legendLabel: string,
    index: number,
  ): void {
    const commonStyles = `position: absolute; pointer-events: none; padding: 4px; margin-left: -5px; margin-top: -5px; box-sizing: content-box; top: ${
      box.top - containerTop
    }px; left: ${box.left - containerLeft}px; width: ${box.width}px; height: ${box.height}px;`;

    if (this.legendInitialized) {
      legendItemDom.setAttribute('style', commonStyles);
    } else {
      (legendItemDom as DomElement).setAttributes({
        tabindex: -1,
        role: 'option',
        'data-type': 'legend',
        'data-index': index,
        'aria-label': `${legendLabel}`,
        'aria-selected': this.chart.options.legend?.selectable ? 'false' : 'true',
        style: commonStyles,
      });
    }
  }

  private handleLegendEvents(e: KeyboardEvent | CJEvent): void {
    const { code, target } = e as KeyboardEvent;
    if (code === KeyboardCode.Space || code === KeyboardCode.Enter) {
      const focusedElement = target as HTMLElement;
      const index = Number(focusedElement.getAttribute('data-index'));
      this.toggleLegendItem(index, focusedElement, e as CJEvent);
      (e as KeyboardEvent).preventDefault();
    }
  }

  private legendClickHandler(e: MouseEvent | CJEvent): void {
    const focusedElement = (e as MouseEvent).target as HTMLElement;
    const index = Number(focusedElement.getAttribute('data-index'));
    this.toggleLegendItem(index, focusedElement, e as CJEvent);
  }

  private toggleLegendItem(index: number, element: HTMLElement, event: CJEvent): void {
    const { legend, api, options } = this.chart;
    const segmentClickable = this.chart.getPlugin(PluginId.segmentClickable) as SegmentClickablePlugin;

    if (options.legend?.selectable) {
      const legendLabel = legend?.items[index].text;
      const isSelected = !segmentClickable?.selectedSegment.some((item) => item.text === legendLabel);
      this.legendSync2Graph(index, event);
      element.setAttribute('aria-selected', String(isSelected));
      return;
    }

    let isSelected = false;
    if (isPieChart(this.chart.getType())) {
      api?.toggleDataVisibility(index);
      isSelected = api?.getDataVisibility(index) ?? false;
    } else {
      const isDatasetVisible = api?.isDatasetVisible(index);
      if (isDatasetVisible) {
        api?.hide(index);
      } else {
        api?.show(index);
      }
      isSelected = !isDatasetVisible;
    }
    element.setAttribute('aria-selected', String(isSelected));
    api?.update();
  }

  private legendSync2Graph(index: number, e: CJEvent): void {
    const activeLabel = this.chart.api?.data.labels ? this.chart.api.data.labels[index] : '';
    let cjLegendItem: CJLegendItem | undefined;
    if (isPieChart(this.chart.getType())) {
      cjLegendItem = {
        text: activeLabel as string,
        index,
      };
    } else if (isXYChart(this.chart.getType())) {
      cjLegendItem = {
        text: this.chart.legend?.items[index].text || '',
        index,
      };
    }

    if (cjLegendItem?.text) {
      (this.chart.getPlugin(PluginId.segmentClickable) as SegmentClickablePlugin)?.setSelected(
        this.chart.api as CJ,
        e,
        cjLegendItem,
      );
    }
    this.chart.api?.update();
  }

  private getLegendDimension(type: 'row' | 'col', dimensionType: 'total' | 'container'): number {
    const legendGroups = this.getLegendGroupByRowOrCol(type);
    const totalKey = type === 'row' ? 'width' : 'height';
    const containerKey = type === 'row' ? 'height' : 'width';
    let space = 0;

    if (dimensionType === 'total') {
      space = type === 'row' ? 15 : 10;
      return legendGroups.reduce((maxSum, group) => {
        const currentSum = group.reduce((sum, item) => sum + item[totalKey] + space, 0);
        return Math.max(maxSum, currentSum);
      }, 0);
    } else {
      space = type === 'row' && legendGroups.length > 1 ? 15 : 10;
      return legendGroups.reduce((total, group) => {
        const maxDimension = Math.max(...group.map((item) => item[containerKey]));
        return total + maxDimension + space;
      }, 0);
    }
  }

  private getLegendGroupByRowOrCol(type: string): LegendHitBox[][] {
    const hitBoxes = (this.chart.api?.legend as unknown as LegendWithHitBoxes)?.legendHitBoxes ?? [];
    const rowGroups = new Map<number, LegendHitBox[]>();

    for (const box of hitBoxes) {
      if (type in box) {
        const rowValue = box[type as keyof LegendHitBox] as number;
        if (!rowGroups.has(rowValue)) {
          rowGroups.set(rowValue, []);
        }
        const legendHitBox: LegendHitBox = {
          col: box.col,
          row: box.row,
          left: box.left,
          top: box.top,
          width: box.width,
          height: box.height,
        };
        rowGroups.get(rowValue)?.push(legendHitBox);
      }
    }

    return Array.from(rowGroups.entries()).map(([_key, value]) => value);
  }

  private hasHorizontal(): boolean {
    const hitBoxes = (this.chart.api?.legend as unknown as LegendWithHitBoxes)?.legendHitBoxes ?? [];
    if (!hitBoxes.length) {
      return true;
    }

    return hitBoxes.every((box: { row?: number }) => 'row' in box);
  }
}

/**
 * Utility to get or create a child DOM element by class name within a parent.
 * @param className The class name to search for.
 * @param parent The parent HTMLElement.
 * @returns The found or created DomElement.
 */
function forceGetChildByClassName(className: string, parent: HTMLElement): DomElement {
  const existing = parent.querySelector(`.${className}`);
  if (existing) {
    return new DomElement(existing as HTMLElement);
  }
  const dom = new DomElement('div').addClass(className);
  dom.appendTo(parent);
  return dom;
}

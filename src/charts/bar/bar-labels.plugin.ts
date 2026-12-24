import { ChartType, KeyboardCode } from '~enums';
import { Font } from '~types';
import type { CJ, CJCoreScaleOptions, CJEvent, CJScale } from '~types/cj.types';
import { COMPONENT_PREFIX } from '../../core';
import { DomElement } from '../../helpers';
import { A11yCorePlugin, Plugin, PluginId } from '../.plugins';
import { XYChartOptions } from '../xy';
import { CategorySegmentSelectablePlugin } from '../xy/category-segment-selectable.plugin';
import type { BarChart } from './bar';

const labelContainerClassName = `${COMPONENT_PREFIX}-a11y-label-container`;
/**
 * Plugin for accessibility support of bar chart labels, enabling keyboard navigation and focus management.
 * Extends the base Plugin class.
 */
export class A11yBarLabelsPlugin extends Plugin {
  private labelInitialized = false;
  private hasScrollable = false;
  private maxLabels = 0;
  private scrollThreshold = 0;
  private labelContainerDom?: DomElement;
  private focusContainerDom?: DomElement;
  private currentFocusIndex = -1;
  private context: CanvasRenderingContext2D | null | undefined;

  /**
   * Returns the plugin ID for registration.
   * @returns The plugin ID string.
   */
  id() {
    return 'a11yBarLabels';
  }

  /**
   * Returns the Chart.js plugin object for integration.
   * @returns The plugin object.
   */
  protected getCJPlugin() {
    return {
      afterRender: () => {
        this.init();
      },
      resize: (cj: CJ) => {
        setTimeout(() => {
          if (this.hasScrollable && cj.chartArea) {
            this.setScrollThreshold(cj.chartArea.height);
          }
        });
      },
    };
  }

  /**
   * Initializes the accessibility label containers and event handlers for bar chart labels.
   */
  private init(): void {
    this.focusContainerDom = (this.chart.getPlugin(PluginId.a11yCore) as A11yCorePlugin).focusContainerDom;
    if (
      this.chart.getType() === ChartType.Bar &&
      (this.chart.options as XYChartOptions).categoryAxis?.labelSelectable &&
      this.chart.api
    ) {
      this.hasScrollable = (<BarChart>this.chart).hasScrollable();
      this.maxLabels = (<BarChart>this.chart).getMaxLabels() || 0;

      const {
        scales: { categoryAxis },
        chartArea: { left },
      } = this.chart.api;

      this.initLabelContainerDom(categoryAxis);
      this.initLabelItemDom(categoryAxis, left);

      if (!this.labelInitialized) {
        this.addEventsForLabel();
      }
      if (this.hasScrollable && this.scrollThreshold === 0) {
        this.setScrollThreshold(this.chart.api.chartArea.height);
      }
      this.labelInitialized = true;
    }
  }

  /**
   * Initializes the label container DOM element for accessibility labels.
   * @param categoryAxis The category axis scale object.
   */
  private initLabelContainerDom(categoryAxis: CJScale<CJCoreScaleOptions>): void {
    if (!this.labelContainerDom) {
      this.labelContainerDom = new DomElement('div').addClass(labelContainerClassName);
      if (this.focusContainerDom) {
        this.labelContainerDom.prependTo(this.focusContainerDom?.nativeElement);
      }
    }
    this.labelContainerDom?.setAttributes({
      tabindex: 0,
      role: 'listbox',
      'aria-multiselectable': 'true',
      'aria-label': '',
      style: `position: absolute;
        height: ${categoryAxis.height}px;
        width: ${categoryAxis.width - 4}px;
        top: ${categoryAxis.top}px;
        left: ${categoryAxis.left + 4}px;`,
    });
  }

  private initLabelItemDom(categoryAxis: CJScale<CJCoreScaleOptions>, left: number): void {
    this.chart.api?.data.labels?.forEach((label, index) => {
      let labelItemDom: DomElement | undefined;
      if (!this.labelInitialized) {
        labelItemDom = this.labelContainerDom?.newChild('div');
        labelItemDom?.setAttribute('aria-selected', 'false');
        labelItemDom?.nativeElement.addEventListener('keydown', this.labelKeyboardHandler.bind(this));
      } else {
        labelItemDom = this.labelContainerDom?.children()[index];
      }
      this.setLabelItemDomAttributes(labelItemDom, index, label as string, categoryAxis, left);
    });
  }

  private setLabelItemDomAttributes(
    labelItemDom: DomElement | undefined,
    index: number,
    label: string,
    categoryAxis: CJScale<CJCoreScaleOptions>,
    left: number,
  ): void {
    const labelY = categoryAxis.getPixelForValue(index) - 10;
    const labelWidth = this.measureLabelWidth(label as string, this.chart.options.font!);
    const labelHeight = (this.chart.options.font?.size ?? 13) * 1.2;
    const labelX = left - labelWidth - 5;

    labelItemDom?.setAttributes({
      tabindex: -1,
      role: 'option',
      'data-type': 'label',
      'data-index': index,
      'aria-label': `${label as string}`,
      style: `left: ${labelX - categoryAxis.left}px;top: ${
        labelY - categoryAxis.top
      }px;width: ${labelWidth}px;height: ${labelHeight}px; position: absolute;`,
    });
  }

  private addEventsForLabel(): void {
    const labelItemDoms = this.labelContainerDom?.nativeElement.querySelectorAll('div');
    this.labelContainerDom?.nativeElement.addEventListener('keydown', (event) => {
      if (labelItemDoms) {
        if (event.code === KeyboardCode.ArrowUp || event.code === KeyboardCode.ArrowLeft) {
          this.currentFocusIndex = this.currentFocusIndex <= 0 ? labelItemDoms.length - 1 : this.currentFocusIndex - 1;
          this.scrollDown(labelItemDoms, this.maxLabels);
          (labelItemDoms[this.currentFocusIndex] as HTMLElement).focus();
          event.preventDefault();
        }
        if (event.code === KeyboardCode.ArrowDown || event.code === KeyboardCode.ArrowRight) {
          this.currentFocusIndex = this.currentFocusIndex >= labelItemDoms.length - 1 ? 0 : this.currentFocusIndex + 1;
          (labelItemDoms[this.currentFocusIndex] as HTMLElement).focus();
          this.scrollUp(labelItemDoms, this.maxLabels);
          event.preventDefault();
        }
      }
    });
    this.labelContainerDom?.nativeElement.addEventListener('focus', () => {
      this.currentFocusIndex = -1;
    });
  }

  private scrollDown(labelItemDoms: NodeListOf<HTMLDivElement>, maxLabels: number): void {
    if (this.hasScrollable && this.chart.api) {
      const currentIndex = this.currentFocusIndex + 1;
      if (currentIndex + 1 > maxLabels / 2) {
        this.chart.api.pan({ x: 0, y: this.scrollThreshold });
      }
      if (currentIndex === labelItemDoms.length) {
        this.chart.api.pan({ x: 0, y: -labelItemDoms.length * this.scrollThreshold });
      }
    }
  }

  private scrollUp(labelItemDoms: NodeListOf<HTMLDivElement>, maxLabels: number): void {
    if (this.hasScrollable && this.chart.api) {
      const currentIndex = this.currentFocusIndex + 1;
      if (currentIndex + 1 > maxLabels / 2) {
        this.chart.api.pan({ x: 0, y: -this.scrollThreshold });
      }
      if (currentIndex === 1) {
        this.chart.api.pan({ x: 0, y: labelItemDoms.length * this.scrollThreshold });
      }
    }
  }

  private measureLabelWidth(text: string, font: Font): number {
    if (!this.context) {
      const canvas = document.createElement('canvas');
      this.context = canvas.getContext('2d');
    }

    if (this.context) {
      this.context.font = font.size + 'px ' + font.family;
      return this.context.measureText(text).width + 15;
    }
    return 0;
  }

  private labelKeyboardHandler(e: KeyboardEvent | CJEvent): void {
    const { code, target } = e as KeyboardEvent;
    if (code === KeyboardCode.Space || code === KeyboardCode.Enter) {
      (e as KeyboardEvent).preventDefault();
      const focusedElement = target as HTMLElement;
      const index = Number(focusedElement.getAttribute('data-index'));
      const selected = focusedElement.getAttribute('aria-selected') === 'true';

      focusedElement.setAttribute('aria-selected', String(!selected));
      const activeLabel = String(this.chart.api?.data.labels?.[index] ?? '');
      const barChart = this.chart as BarChart;
      if (barChart.isLabelSelectable()) {
        const segmentSelectablePlugin = this.chart.getPlugin(
          PluginId.segmentSelectable,
        ) as CategorySegmentSelectablePlugin;
        segmentSelectablePlugin?.setSelectedLabel(activeLabel);
      }
    }
  }
  private setScrollThreshold(height: number): void {
    this.scrollThreshold = Math.round(height / this.maxLabels);
  }
}

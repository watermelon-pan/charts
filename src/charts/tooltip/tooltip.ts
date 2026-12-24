import { CJChartType } from '~enums';
import { ChartData, ChartOptions, CJUnknownChartType } from '~types';
import { CJ, CJTooltipModel, CJTooltipOptions, CJTooltipPositioner } from '~types/cj.types';
import { formatNumber, isNullOrUndefined, mergeObjects } from '../../helpers';
import { DomElement } from '../../helpers/dom';
import type { Chart } from '../.internal';
import {
  addTooltipEventListeners,
  defaultTooltipOptions,
  getTooltipColors,
  getTooltipContainer,
  getTooltipDom,
  getTooltipElement,
  removeTooltipEventListeners,
  setPosition,
  TOOLTIP_CLASS,
} from './tooltip.helper';
import './tooltip.positioners';
import {
  PositionDirection,
  TooltipColors,
  TooltipContext,
  TooltipItem,
  TooltipOptions,
  TooltipPosition,
} from './tooltip.types';

interface TooltipHtmlContext {
  chart: CJ;
  tooltip: CJTooltipModel<CJUnknownChartType>;
}

/**
 * Tooltip class manages the display and logic for chart tooltips.
 * Supports both native and custom HTML tooltips, and provides configuration for formatting and interaction.
 * @template TChart The chart type this tooltip is associated with.
 */
export class Tooltip<TChart extends Chart<ChartData, ChartOptions>> {
  private options: TooltipOptions;
  private chartOptions: ChartOptions;
  private tooltipEl: DomElement | null = null;
  private tooltipContext: TooltipContext = {
    items: [],
  };
  private tooltipColors: TooltipColors = {};

  /**
   * Creates a new Tooltip instance for the given chart.
   * @param chart The chart instance this tooltip is associated with.
   * @param options Optional tooltip configuration.
   */
  constructor(
    public chart: TChart,
    options?: TooltipOptions,
  ) {
    this.chartOptions = this.chart.options;
    this.options = mergeObjects(defaultTooltipOptions, options || {});
  }

  /**
   * Returns a Chart.js plugin configuration for this tooltip.
   */
  toCJPlugin(): CJTooltipOptions {
    const plugin: Partial<CJTooltipOptions> = {
      enabled: this.options?.useNative ?? false,
      position: 'nearest',
      usePointStyle: true,
      rtl: this.chartOptions.rtl || false,
      mode: 'nearest',
    };
    if (this.options.combineItems) {
      plugin.mode = 'index';
      plugin.position = 'average';
    }

    this.applyInteractionOptions(plugin);
    if (!this.options?.useNative) {
      plugin.external = this.generateTooltipHtml.bind(this);
    }

    return plugin as CJTooltipOptions;
  }

  /**
   * Destroys the tooltip and cleans up DOM elements.
   */
  destroy(): void {
    if (this.tooltipEl) {
      removeTooltipEventListeners(this.tooltipEl);
      this.tooltipEl.remove();
      this.tooltipEl = null;
    }
  }

  /**
   * Generates the HTML for the custom tooltip and positions it.
   * @param context The Chart.js tooltip context.
   */
  generateTooltipHtml(context: TooltipHtmlContext): void {
    // Tooltip Element
    const { chart, tooltip } = context;
    const chartParent = chart.canvas.parentElement ?? undefined;
    const chartType = 'type' in chart.config ? chart.config.type : undefined;
    // If hovering, keep tooltip visible
    const canHover = getTooltipDom(this.options, chartParent)?.nativeElement.dataset.hover === 'true';
    if (this.options?.allowHover && this.tooltipEl && canHover) {
      this.tooltipEl.setStyle('opacity', 1);
      return;
    }
    if (!chart.canvas.parentElement) {
      return;
    }
    this.tooltipEl = getTooltipElement(this.options, chart.canvas.parentElement);

    const cjChartType = chartType;

    // Hide if no tooltip
    if (tooltip.opacity === 0) {
      this.tooltipEl.setStyle('opacity', 0);
      this.tooltipEl.nativeElement.dataset.hover = 'false';
      return;
    }

    // Set tooltip context
    this.tooltipContext = this.chart.getTooltipContext(tooltip);
    // Items
    let tooltipItems = this.tooltipContext.items?.filter((item) => item.active) ?? [];
    if (typeof this.options.sortItems === 'function') {
      tooltipItems = this.options.sortItems(tooltipItems);
    }
    if (this.options?.allowHover) {
      removeTooltipEventListeners(this.tooltipEl);
      addTooltipEventListeners(this.tooltipEl, this.chart, this.options, this.tooltipContext);
    }
    // Custom tooltip colors
    this.tooltipColors = getTooltipColors(this.options, this.tooltipContext, this.chart.getCurrentTheme());

    if (
      this.options._excludedKeys &&
      tooltipItems.every((item) => item.active && this.options._excludedKeys?.includes(item.label || ''))
    ) {
      return;
    }

    const tooltipContainer = getTooltipContainer(this.options, this.tooltipColors, this.chartOptions.rtl);
    // If custom HTML tooltip is defined, use it
    if (this.options.customHtml) {
      tooltipContainer?.setHtml(this.options.customHtml(this.tooltipContext));
    }
    // If no custom HTML tooltip, generate the default tooltip
    else {
      // title
      const cjTooltipTitle = (tooltip.title || []).toString();
      let titles: string = cjTooltipTitle;
      if (this.options?.title) {
        if (typeof this.options.title === 'string') {
          titles = this.options.title;
        } else if (typeof this.options.title === 'function') {
          titles = this.options.title(cjTooltipTitle, this.tooltipContext);
        }
      }

      const datasetLength = chart.data.datasets.length;
      const tooltipItemsLength = tooltipItems.length;

      let titleExists = false;

      const hideTitleForBar =
        datasetLength === 1 &&
        tooltipItemsLength === 1 &&
        cjChartType === CJChartType.Bar &&
        chart.config.options?.indexAxis === 'y';

      const hideTitleConditionWithTotal = this.options.showTotal && cjTooltipTitle === titles;
      const hideTitleOnlyForPie = cjChartType === CJChartType.Pie && cjTooltipTitle === titles;

      if (
        titles &&
        !(hideTitleForBar && cjTooltipTitle === titles) &&
        ((!hideTitleConditionWithTotal && !hideTitleOnlyForPie) || (this.options.showTotal && this.options.totalLabel))
      ) {
        tooltipContainer
          ?.newChild('div')
          .addClass(`${TOOLTIP_CLASS}-title`)
          .setStyle('font-weight', 'bold')
          .setHtml(titles);
        titleExists = true;
      }

      // header
      if (this.options.header) {
        let header = '';
        if (typeof this.options.header === 'string') {
          header = this.options.header;
        } else if (typeof this.options.header === 'function') {
          header = this.options.header(this.tooltipContext);
        }
        tooltipContainer.newChild('div').addClass(`${TOOLTIP_CLASS}-header`).setHtml(header);
      }

      if (this.options.beforeBody) {
        let beforeBody = '';
        if (typeof this.options.beforeBody === 'string') {
          beforeBody = this.options.beforeBody;
        } else if (typeof this.options.beforeBody === 'function') {
          beforeBody = this.options.beforeBody(this.tooltipContext);
        }
        tooltipContainer.newChild('div').addClass(`${TOOLTIP_CLASS}-before-body`).setHtml(beforeBody);
      }

      // total
      this.addTotalElement(tooltipContainer, titles, titleExists, tooltip, chart);

      // body
      if (this.options.body) {
        let body = '';
        if (typeof this.options.body === 'string') {
          body = this.options.body;
        } else if (typeof this.options.body === 'function') {
          body = this.options.body(this.tooltipContext);
        }
        tooltipContainer.newChild('div').addClass(`${TOOLTIP_CLASS}-body`).setHtml(body);
      } else {
        tooltipItems.forEach((tooltipItem: TooltipItem) => {
          const itemEl = tooltipContainer
            ?.newChild('div')
            .addClass(`${TOOLTIP_CLASS}-item`)
            .setStyle('display', 'flex')
            .setStyle('align-items', 'center');

          if (tooltipItem.active && tooltipItemsLength > 1) {
            itemEl?.addClass('active');
          }

          // icon
          if (!this.options.hideIcon) {
            itemEl?.addChild(this.generateHtmlForIcon(tooltipItem));
          }

          // label
          if (hideTitleForBar) {
            const labelText =
              typeof this.options.formatLabel === 'function'
                ? this.options.formatLabel(tooltipItem.category ?? '')
                : tooltipItem.category;
            itemEl?.addChild(
              new DomElement('span')
                .addClass(`${TOOLTIP_CLASS}-label`)
                .setStyle('white-space', 'nowrap')
                .setHtml(labelText ?? ''),
            );
          } else if (tooltipItem.label) {
            itemEl?.addChild(this.generateHtmlForLabel(tooltipItem));
          }

          // values
          itemEl?.addChild(this.generateHtmlForValues(tooltipItem));
        });
      }

      if (this.options.afterBody) {
        let afterBody = '';
        if (typeof this.options.afterBody === 'string') {
          afterBody = this.options.afterBody;
        } else if (typeof this.options.afterBody === 'function') {
          afterBody = this.options.afterBody(this.tooltipContext);
        }
        tooltipContainer.newChild('div').addClass(`${TOOLTIP_CLASS}-after-body`).setHtml(afterBody);
      }

      // footer
      if (this.options?.footer) {
        let footer: string = '';
        if (typeof this.options.footer === 'string') {
          footer = this.options.footer;
        } else if (typeof this.options.footer === 'function') {
          footer = this.options.footer(this.tooltipContext);
        }

        tooltipContainer.newChild('div').addClass(`${TOOLTIP_CLASS}-footer`).setHtml(footer);
      }
    }
    this.tooltipEl.addChild(tooltipContainer);
    this.setPosition(context, tooltip, this.tooltipEl);
  }

  private static readonly AXIS_DIRECTION_POSITIONERS: Partial<Record<TooltipPosition, CJTooltipPositioner>> = {
    [TooltipPosition.Left]: 'axisLeft',
    [TooltipPosition.Right]: 'axisRight',
    [TooltipPosition.Top]: 'axisTop',
    [TooltipPosition.Bottom]: 'axisBottom',
  };

  // Applies trigger mode, positioner, and alignment overrides to the plugin config.
  private applyInteractionOptions(plugin: Partial<CJTooltipOptions>): void {
    if (this.options.trigger === 'axis') {
      plugin.mode = 'index';
      plugin.position = 'average';
      plugin.intersect = false;
    }

    if (this.options.position) {
      plugin.position = this.options.position;
      if (this.options.trigger === 'axis') {
        plugin.position = Tooltip.AXIS_DIRECTION_POSITIONERS[this.options.position] ?? plugin.position;
      }
      if (this.options.position === TooltipPosition.Left) {
        plugin.xAlign = 'right';
      } else if (this.options.position === TooltipPosition.Right) {
        plugin.xAlign = 'left';
      } else if (this.options.position === TooltipPosition.Top) {
        plugin.yAlign = 'bottom';
      } else if (this.options.position === TooltipPosition.Bottom) {
        plugin.yAlign = 'top';
      }
    }
  }

  // set the position of the tooltip dynamically
  private setPosition(
    context: TooltipHtmlContext,
    tooltip: CJTooltipModel<CJUnknownChartType>,
    tooltipEl: DomElement,
  ): void {
    let left = 0;
    let top = 0;
    if (this.options.appendToBody) {
      const position = context.chart.canvas.getBoundingClientRect();
      left = position.left + window.scrollX;
      top = position.top + window.scrollY;
    }
    left += tooltip.caretX;
    top += tooltip.caretY;
    // display, position, and set styles
    tooltipEl.setStyle('z-index', this.options.zIndex);
    tooltipEl.setStyle('line-height', '1.5');

    let xAlign = tooltip.xAlign;
    let yAlign = tooltip.yAlign;

    // Flip alignment to the opposite direction if the tooltip would overflow its container.
    // Use the already-computed absolute `left`/`top` so the check is correct in both
    // appendToBody and non-appendToBody modes.
    const { offsetWidth: tooltipWidth, offsetHeight: tooltipHeight } = tooltipEl.nativeElement;
    let containerWidth: number;
    let containerHeight: number;
    if (this.options.appendToBody) {
      // Tooltip is in <body>: compare against the full scrollable document dimensions.
      containerWidth = window.innerWidth + window.scrollX;
      containerHeight = window.innerHeight + window.scrollY;
    } else {
      const container = context.chart.canvas.parentElement;
      containerWidth = container?.offsetWidth ?? context.chart.width;
      containerHeight = container?.offsetHeight ?? context.chart.height;
    }

    if (xAlign === 'right' && left < tooltipWidth) {
      xAlign = 'left';
    } else if (xAlign === 'left' && left + tooltipWidth > containerWidth) {
      xAlign = 'right';
    }
    if (yAlign === 'bottom' && top < tooltipHeight) {
      yAlign = 'top';
    } else if (yAlign === 'top' && top + tooltipHeight > containerHeight) {
      yAlign = 'bottom';
    }

    const alignKey = `${xAlign}-${yAlign}` as PositionDirection;
    setPosition(alignKey, tooltipEl, left, top, this.tooltipColors, context.chart);
  }

  private generateHtmlForIcon(tooltipItem: TooltipItem): DomElement {
    return new DomElement('span')
      .addClass(`${TOOLTIP_CLASS}-icon`)
      .setStyle('display', 'inline-block')
      .setStyle('margin-inline-end', '0.25rem')
      .setStyle('width', '1em')
      .setStyle('height', '1em')
      .setStyle('background', tooltipItem.backgroundColor)
      .setStyle('border-radius', '4px')
      .setStyle('border-style', 'solid')
      .setStyle('forced-color-adjust', 'none')
      .setStyle('border-color', tooltipItem.borderColor)
      .setStyle('border-width', '1px');
  }

  // label
  private generateHtmlForLabel(tooltipItem: TooltipItem): DomElement {
    const labelText =
      typeof this.options.formatLabel === 'function' ? this.options.formatLabel(tooltipItem.label) : tooltipItem.label;
    return new DomElement('span')
      .addClass(`${TOOLTIP_CLASS}-label`)
      .setStyle('white-space', 'nowrap')
      .setHtml(labelText);
  }

  private generateHtmlForValues(tooltipItem: TooltipItem): DomElement {
    const valuesEl = new DomElement('span')
      .addClass(`${TOOLTIP_CLASS}-values`)
      .setStyle('flex', '1')
      .setStyle('text-align', 'end')
      .setStyle('white-space', 'nowrap')
      .setStyle('margin-inline-start', '0.5rem');

    const unit = this.options.showUnit ? tooltipItem?.unit || this.chartOptions.valueUnit || '' : '';
    // value
    if (!isNullOrUndefined(tooltipItem.value)) {
      if (typeof this.options.formatValue === 'function') {
        valuesEl.setHtml(
          this.options.formatValue(tooltipItem.value!, { ...this.tooltipContext, activeItem: tooltipItem }),
        );
      } else {
        if (!this.options.hideValue) {
          const valueText = `<span>${formatNumber(
            tooltipItem.value as number,
            this.chartOptions.valuePrecision!,
          )}</span>${unit ? ` ` + unit : ''}`;
          valuesEl.setHtml(valueText);
        }
        // percentage
        if (this.options.showPercentage) {
          const percentageEl = valuesEl.newChild('span').setStyle('margin-inline-start', '0.25rem');
          if (typeof tooltipItem.percent !== 'undefined') {
            const percentageText = formatNumber(tooltipItem.percent, this.chartOptions.valuePrecision!);

            if (this.options.hideValue) {
              percentageEl.setText(percentageText + '%');
            } else {
              percentageEl.setText('(' + percentageText + '%)');
            }
          }
        }
      }
    }

    return valuesEl;
  }

  private generateHtmlForTotalValue(): DomElement {
    const total = this.tooltipContext.total ?? 0;

    const valuesEl = new DomElement('span')
      .addClass(`${TOOLTIP_CLASS}-values`)
      .setStyle('flex', '1')
      .setStyle('text-align', 'end')
      .setStyle('margin-inline-start', '0.5rem');

    // value
    if (typeof this.options.formatValue === 'function') {
      valuesEl.setHtml(this.options.formatValue(total, this.tooltipContext));
    } else {
      const valueText = `<span>${formatNumber(total, this.chartOptions.valuePrecision!)}</span>${
        this.options.showUnit ? ` ` + this.chartOptions.valueUnit || '' : ''
      }`;
      valuesEl.setHtml(valueText);
      // percentage
      if (this.options.showPercentage) {
        valuesEl
          .newChild('span')
          .setStyle('margin-inline-start', '0.25rem')
          .setText('(' + formatNumber(100, this.chartOptions.valuePrecision!) + '%)');
      }
    }

    return valuesEl;
  }

  private addTotalElement(
    tooltipContainer: DomElement,
    title: string,
    titleExists: boolean,
    tooltip: CJTooltipModel<CJUnknownChartType>,
    chart: CJ,
  ): void {
    if (this.options.showTotal) {
      const cjChartType = 'type' in chart.config ? chart.config.type : undefined;
      // Use "," to join multiple titles together.
      let label = tooltip.title ? tooltip.title.toString() : '';
      if (this.options.totalLabel) {
        label = this.options.totalLabel;
      } else if (cjChartType === CJChartType.Pie) {
        label = title && label !== title ? title.toString() : '';
      }
      const totalEl = new DomElement('div')
        .addClass(`${TOOLTIP_CLASS}-total`)
        .setStyle('display', 'flex')
        .setStyle('align-items', 'center');

      totalEl?.addChild(
        new DomElement('span')
          .addClass(`${TOOLTIP_CLASS}-label`)
          .setStyle('white-space', 'nowrap')
          .setStyle('font-weight', `${titleExists ? 'normal' : 'bold'}`)
          .setHtml(label),
      );

      totalEl?.addChild(this.generateHtmlForTotalValue());
      tooltipContainer.addChild(totalEl);
    }
  }
}

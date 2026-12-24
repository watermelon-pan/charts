import { ChartType, Position } from '~enums';
import { HitBox, HitBoxSizes } from '~types';
import { CJ, CJEvent, CJLabelItem, CJScale, CJType } from '~types/cj.types';
import { DomElement } from '../../helpers';
import { CJPluginWithoutId, Plugin, PluginId } from '../.plugins';
import {
  addTooltipEventListeners,
  destroyTooltip,
  getPositionDirection,
  getTooltipColors,
  initTooltip,
  removeTooltipEventListeners,
  setPosition,
} from '../tooltip/tooltip.helper';
import { ScaleKeys, XYChartOptions } from './xy.types';

/**
 * Plugin for displaying tooltips on category axis labels.
 * Handles hitbox calculation and tooltip display on label hover.
 */
export class CategoryLabelTooltipPlugin extends Plugin {
  private hitBoxes: HitBox[] = [];
  private labelSizes: HitBoxSizes = {
    widths: [],
    heights: [],
  };
  private tooltipElement: DomElement | null = null;
  private tooltipShowing = false;

  id(): PluginId | string {
    return 'categoryLabelTooltip';
  }

  protected getCJPlugin(): CJPluginWithoutId {
    return {
      beforeUpdate: (_chart: CJ<CJType>) => {
        this.tooltipElement?.setStyle('opacity', 0).clearChildren();
      },
      afterEvent: (
        chart: CJ<CJType>,
        event: {
          event: CJEvent;
          replay: boolean;
          changed?: boolean | undefined;
          cancelable: false;
          inChartArea: boolean;
        },
      ) => {
        // TODO(yiwe2): Optimize this code to avoid being affected by events from other places.
        const { type, x, y } = event.event;
        if (type === 'mousemove' && typeof x === 'number' && typeof y === 'number') {
          const categoryScale = Object.values(chart.scales).find((scale) => scale.id === ScaleKeys.CategoryAxis);
          if (!categoryScale) {
            return;
          }
          this.initHitBoxes(chart as CJ<ChartType.Bar | ChartType.Line>);
          const hitBox = this.getHitBoxByXY(x, y);
          if (!hitBox) {
            return;
          }
          this.hoverLabel(categoryScale.position as Position, hitBox);
        } else if (type === 'mouseout') {
          this.leaveLabel();
        }
      },
    };
  }

  private getLabelHitBoxes(scales: CJScale): HitBox[] {
    const hitBoxes: HitBox[] = [];
    scales.getLabelItems().forEach((labelItem: CJLabelItem, i) => {
      const translation = labelItem.options.translation ?? [0, 0];
      const hitBox = {
        left: translation[0],
        top: translation[1],
        text: labelItem.label,
        index: i,
      } as HitBox;
      if (scales.position === Position.Left) {
        hitBox.rect = {
          x: translation[0] - this.labelSizes.widths[i],
          x2: translation[0],
          y: translation[1] - this.labelSizes.heights[i] / 2,
          y2: translation[1] + this.labelSizes.heights[i] / 2,
        };
      } else if (scales.position === Position.Right) {
        hitBox.rect = {
          x: translation[0],
          x2: translation[0] + this.labelSizes.widths[i],
          y: translation[1] - this.labelSizes.heights[i] / 2,
          y2: translation[1] + this.labelSizes.heights[i] / 2,
        };
      } else if (scales.position === Position.Top) {
        hitBox.rect = {
          x: translation[0] - this.labelSizes.widths[i] / 2,
          x2: translation[0] + this.labelSizes.widths[i] / 2,
          y: translation[1] - this.labelSizes.heights[i],
          y2: translation[1],
        };
      } else if (scales.position === Position.Bottom) {
        hitBox.rect = {
          x: translation[0] - this.labelSizes.widths[i] / 2,
          x2: translation[0] + this.labelSizes.widths[i] / 2,
          y: translation[1],
          y2: translation[1] + this.labelSizes.heights[i],
        };
      }
      hitBoxes.push(hitBox);
    });

    return hitBoxes;
  }
  private hoverLabel(position: Position, hitBox: HitBox): void {
    const chart = this.chart.api;
    const parentElement = chart?.canvas.parentElement;
    const chartPosition = chart?.canvas.getBoundingClientRect();
    const chartOptions = this.chart.options as XYChartOptions;
    const tooltipOptions = chartOptions.categoryAxis?.labelTooltip;

    const leftPosition = (chartPosition?.left ?? 0) + window.scrollX + hitBox.left;
    const topPosition = (chartPosition?.top ?? 0) + window.scrollY + hitBox.top;

    if (tooltipOptions && parentElement) {
      const context = { activeItem: { label: hitBox.text } };
      // Custom tooltip colors
      const tooltipColors = getTooltipColors(tooltipOptions, context, this.chart.getCurrentTheme()!);
      const tooltipEl = initTooltip(tooltipOptions, chartOptions, tooltipColors, chart, context);
      setPosition(
        getPositionDirection(position as Position),
        tooltipEl,
        tooltipOptions.appendToBody ? leftPosition : hitBox.left,
        tooltipOptions.appendToBody ? topPosition : hitBox.top,
        tooltipColors,
        chart,
      );
      this.tooltipElement = tooltipEl;
      this.tooltipShowing = true;
      if (tooltipOptions?.allowHover) {
        removeTooltipEventListeners(this.tooltipElement);
        addTooltipEventListeners(this.tooltipElement, this.chart, tooltipOptions);
      }
    }
  }

  private leaveLabel(): void {
    if (this.tooltipShowing) {
      const chartOptions = this.chart.options as XYChartOptions;
      const tooltipOptions = chartOptions.categoryAxis?.labelTooltip;
      if (tooltipOptions) {
        destroyTooltip(tooltipOptions, this.chart?.api?.canvas?.parentElement as HTMLElement);
      }
      this.tooltipShowing = false;
    }
  }

  private initHitBoxes(chart: CJ<ChartType.Bar | ChartType.Line>): void {
    if (chart.scales) {
      const categoryScale = Object.values(chart.scales).find((scale) => scale.id === ScaleKeys.CategoryAxis);
      if (categoryScale) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        this.labelSizes = (categoryScale as any)._getLabelSizes() as HitBoxSizes;
        this.hitBoxes = this.getLabelHitBoxes(categoryScale);
      }
    }
  }

  private getHitBoxByXY(x: number, y: number): HitBox | null {
    let res: HitBox | null = null;
    this.hitBoxes.forEach((hitBox) => {
      const rect = hitBox.rect;
      if (x > rect.x && x < rect.x2 && y > rect.y && y < rect.y2) {
        res = hitBox;
      }
    });
    return res;
  }
}

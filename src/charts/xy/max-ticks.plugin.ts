import { Position } from '~enums';
import { CJ, CJOptions } from '~types/cj.types';
import { CJPluginWithoutId, Plugin, PluginId } from '../.plugins';
import { CategoryAxisOptions, ScaleKeys, ValueAxisOptions, XYChartOptions } from './xy.types';
import { getValueAxisAlias, isHorizontal } from './xy.utils';

/**
 * Plugin for automatically setting the maximum number of ticks on axes in XY charts.
 */
export class MaxTicksPlugin extends Plugin {
  private _options?: XYChartOptions;
  private defaultMinTicksLimit = 2;
  private defaultCategoryTickWidthForX = 80;
  private defaultCategoryTickWidthForY = 20;
  private defaultValueTickWidthForX = 100;
  private defaultValueTickWidthForY = 30;
  private defaultCategoryTickHeightForX = 30;
  private defaultTitleHeightOrWidth = 30;
  private defaultLegendHeightForX = 60;
  private canvasWidth = 0;
  private canvasHeight = 0;

  id(): PluginId | string {
    return 'maxTicks';
  }

  protected getCJPlugin(): CJPluginWithoutId {
    this._options = this.chart.options as XYChartOptions;
    return {
      beforeUpdate: (cj: CJ) => {
        this.canvasHeight = cj.height;
        this.canvasWidth = cj.width;
        this.setMaxTicksLimit(cj.options);
      },
    };
  }

  private setMaxTicksLimit(cjOptions: CJOptions): void {
    const scales = cjOptions.scales;
    if (this._options && scales) {
      const categoryScale = scales.categoryAxis;
      if (
        (categoryScale?.type === 'category' || categoryScale?.type === 'time') &&
        categoryScale?.ticks &&
        (this._options.categoryAxis?.autoSkip === undefined || this._options.categoryAxis?.autoSkip) &&
        categoryScale.ticks.maxTicksLimit === undefined &&
        this._options.categoryAxis
      ) {
        categoryScale.ticks.maxTicksLimit = this.getMaxTicksLimit(ScaleKeys.CategoryAxis, this._options.categoryAxis);
      }
      this._options.valueAxes?.forEach((valueAxis: ValueAxisOptions, index) => {
        const valueAxisKey = getValueAxisAlias(index);
        const valueScale = scales[valueAxisKey];
        if (
          (valueScale?.type === 'category' || valueScale?.type === 'linear' || valueScale?.type === 'time') &&
          valueScale?.ticks &&
          (valueAxis.autoSkip === undefined || valueAxis.autoSkip) &&
          valueScale.ticks.maxTicksLimit === undefined
        ) {
          valueScale.ticks.maxTicksLimit = this.getMaxTicksLimit(ScaleKeys.ValueAxis, valueAxis);
        }
      });
    }
  }

  private getMaxTicksLimit(type: ScaleKeys, axis: CategoryAxisOptions | ValueAxisOptions): number {
    let tickWidth = axis.tickWidth;
    const isHorizontalMode = isHorizontal(this.chart.getType(), this._options);

    if (!tickWidth) {
      if (type === ScaleKeys.CategoryAxis) {
        tickWidth = isHorizontalMode ? this.defaultCategoryTickWidthForY : this.defaultCategoryTickWidthForX;
      } else {
        tickWidth = isHorizontalMode ? this.defaultValueTickWidthForX : this.defaultValueTickWidthForY;
      }
    }
    let limitTicks = 0;
    let paddingTop = 0;
    let paddingBottom = 0;
    let paddingLeft = 0;
    let paddingRight = 0;
    if (this._options?.padding) {
      if (typeof this._options.padding === 'number') {
        paddingTop = paddingBottom = paddingLeft = paddingRight = this._options.padding;
      } else {
        paddingTop = this._options.padding.top ?? 0;
        paddingBottom = this._options.padding.bottom ?? 0;
        paddingLeft = this._options.padding.left ?? 0;
        paddingRight = this._options.padding.right ?? 0;
      }
    }
    const titleHeightOrWidth = axis.title ? this.defaultTitleHeightOrWidth : 0;
    const legendHeightForX =
      this._options?.legend?.display &&
      (!this._options.legend.position ||
        this._options.legend.position === Position.Bottom ||
        this._options.legend.position === Position.Top)
        ? this.defaultLegendHeightForX
        : 0;
    const xLimitTicks = this.canvasWidth
      ? Math.floor((this.canvasWidth - (paddingLeft + paddingRight + titleHeightOrWidth)) / tickWidth)
      : 0;
    const yLimitTicks = this.canvasHeight
      ? Math.floor(
          (this.canvasHeight -
            (paddingTop +
              paddingBottom +
              this.defaultCategoryTickHeightForX +
              titleHeightOrWidth +
              (!isHorizontalMode ? legendHeightForX : 0))) /
            tickWidth,
        )
      : 0;
    if (type === ScaleKeys.CategoryAxis) {
      limitTicks = isHorizontalMode ? yLimitTicks : xLimitTicks;
    } else {
      limitTicks = isHorizontalMode ? xLimitTicks : yLimitTicks;
    }
    return Math.max(limitTicks, this.defaultMinTicksLimit);
  }
}

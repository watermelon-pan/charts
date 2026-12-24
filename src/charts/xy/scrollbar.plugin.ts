import { CJ } from '~types/cj.types';
import { CJPluginWithoutId, Plugin, PluginId } from '../.plugins';
/**
 * Defines the configuration for the scrollbar appearance.
 */
export interface ScrollbarConfig {
  /**
   * The spacing between the scrollbar and the container edge (in pixels).
   */
  margin: number;

  /**
   * The width of the scrollbar (in pixels).
   */
  width: number;

  /**
   * The border radius of the scrollbar (in pixels).
   */
  radii: number;
}

/**
 * Plugin for adding a scrollbar to XY charts when there are more labels than can be displayed.
 *
 * Dependencies:
 * - zoomPlugin: Provides zoom functionality and works in conjunction with scrolling behavior.
 */
export class ScrollbarPlugin extends Plugin {
  private margin = 10;
  private width = 10;
  private radii = 8;

  get config(): ScrollbarConfig {
    return {
      margin: this.margin,
      width: this.width,
      radii: this.radii,
    };
  }

  id(): PluginId | string {
    return 'barScrollable';
  }

  protected getCJPlugin(): CJPluginWithoutId {
    return {
      afterDatasetsDraw: (cj: CJ) => {
        const {
          ctx,
          chartArea: { height },
          width,
        } = cj;
        const {
          categoryAxis: { max },
        } = cj.getInitialScaleBounds();
        const labelsCount = cj.data.labels?.length ?? 0;
        if (!max) {
          return;
        }

        const labelSizePerPage = max + 1;
        if (labelSizePerPage >= labelsCount) {
          return;
        }

        const scale = cj.scales.categoryAxis;
        const firstPositiveIndex = scale.getValueForPixel(scale.getPixelForTick(0)) ?? 0;
        const rectX = width - this.margin * 2 - this.width;
        const rectY = scale.getBasePixel() - height;

        ctx.beginPath();
        ctx.fillStyle = this.chart.getCurrentTheme()?.scrollbarBackgroundColor;
        ctx.roundRect(rectX + this.margin, rectY, this.width, height, this.radii);
        ctx.fill();
        ctx.beginPath();
        ctx.fillStyle = this.chart.getCurrentTheme()?.scrollbarThumbBackgroundColor;
        ctx.roundRect(
          rectX + this.margin,
          rectY + (firstPositiveIndex / labelsCount) * height,
          this.width,
          (labelSizePerPage / labelsCount) * height,
          this.radii,
        );
        ctx.fill();
      },
    };
  }
}

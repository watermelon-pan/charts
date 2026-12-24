import { PluginId } from './common';
import { Plugin } from './plugin';
import { CJPluginWithoutId } from './types';

/**
 * Plugin for rendering crosshair lines on charts for better data inspection.
 * Extends the base Plugin class.
 */
export class CrosshairPlugin extends Plugin {
  id(): PluginId {
    return PluginId.crosshair;
  }

  private crosshair?: { startX: number; startY: number; endX: number; endY: number }[];
  protected getCJPlugin(): CJPluginWithoutId {
    return {
      events: ['mousemove'],
      beforeDatasetsDraw: (chart) => {
        if (this.crosshair) {
          const { ctx } = chart;
          ctx.save();
          this.crosshair.forEach((crosshair) => {
            ctx.beginPath();
            ctx.globalAlpha = 0.4;
            ctx.strokeStyle = this.chart.getCurrentTheme().gridColor;
            ctx.lineWidth = 3;
            ctx.moveTo(crosshair.startX, crosshair.startY);
            ctx.lineTo(crosshair.endX, crosshair.endY);
            ctx.stroke();
          });
          ctx.restore();
        }
      },
      afterEvent: (chart, args) => {
        if (!args.inChartArea && this.crosshair) {
          this.crosshair = undefined;
          args.changed = true;
        } else if (args.inChartArea) {
          const {
            chartArea: { left, right, top, bottom },
          } = chart;
          const options = this.chart.options;
          const pos = args.event;
          if (!Number.isFinite(pos.x) || !Number.isFinite(pos.y)) {
            return;
          }
          const x = pos.x as number;
          const y = pos.y as number;
          let activeCrosshairList = [];
          const horizontalLine = { startX: left, startY: y, endX: right, endY: y };
          const verticalLine = { startX: x, startY: top, endX: x, endY: bottom };
          switch (options.crosshairMode) {
            case 'xy':
              activeCrosshairList.push(horizontalLine, verticalLine);
              break;
            case 'x':
              activeCrosshairList.push(verticalLine);
              break;
            case 'y':
              activeCrosshairList.push(horizontalLine);
              break;
            default:
              activeCrosshairList = [];
              break;
          }
          this.crosshair = activeCrosshairList.length > 0 ? activeCrosshairList : undefined;
          args.changed = true;
        }
      },
    };
  }
}

import { Plugin } from '../.plugins';
import type { XYChart } from './xy';
import type { XYChartOptions, XYData } from './xy.types';

/**
 * Plugin for highlighting the background of the active category in XY charts.
 */
export class HighlightBackgroundPlugin extends Plugin {
  id() {
    return 'highlightBackground';
  }

  protected getCJPlugin() {
    return {
      beforeDraw: () => {
        const chart = this.chart as XYChart<XYData, XYChartOptions>;
        const active = this.chart?.api?.getActiveElements();
        if (active && active.length > 0) {
          const highlightIndex = active[0].index;
          const highlightLabel = chart.api?.data?.labels?.[highlightIndex] as string;

          if (highlightIndex < 0) {
            return;
          }

          this.applyHighlightBackground(chart, highlightIndex, highlightLabel);
        }
      },
    };
  }

  private applyHighlightBackground(
    chart: XYChart<XYData, XYChartOptions>,
    highlightIndex: number,
    highlightLabel: string,
  ) {
    const ctx = this.chart?.api?.ctx;
    const chartArea = this.chart?.api?.chartArea;
    const xScale = this.chart?.api?.scales.categoryAxis;
    if (!ctx || !chartArea || !xScale) {
      return;
    }
    const totalTicks = this.chart?.api?.data?.labels?.length;
    let barWidth = 30;
    if (totalTicks) {
      barWidth = 30;
    }

    let highlightX = 0;
    if (chart.options?.categoryAxis?.type === 'time') {
      const value = new Date(highlightLabel as string).getTime();
      highlightX = xScale.getPixelForValue(value, highlightIndex) - barWidth / 2;
    } else {
      highlightX = xScale.getPixelForValue(highlightIndex) - barWidth / 2;
    }

    ctx.save();
    ctx.fillStyle = this.chart.getCurrentTheme().highlightBackgroundColor;
    const radius = 8;

    ctx.beginPath();
    ctx.moveTo(highlightX + radius, chartArea.top);
    ctx.arcTo(highlightX + barWidth, chartArea.top, highlightX + barWidth, chartArea.bottom, radius);
    ctx.arcTo(highlightX + barWidth, chartArea.bottom, highlightX, chartArea.bottom, radius);
    ctx.arcTo(highlightX, chartArea.bottom, highlightX, chartArea.top, radius);
    ctx.arcTo(highlightX, chartArea.top, highlightX + barWidth, chartArea.top, radius);
    ctx.closePath();

    ctx.fill();
    ctx.beginPath();
    ctx.strokeStyle = this.chart.getCurrentTheme().gridColor;
    ctx.lineWidth = 1;
    ctx.moveTo(highlightX + barWidth / 2, chartArea.top);
    ctx.lineTo(highlightX + barWidth / 2, chartArea.bottom);
    ctx.stroke();

    ctx.restore();
  }
}

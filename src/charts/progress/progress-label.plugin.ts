import { Font } from '~types';
import { CJ, CJDataset } from '~types/cj.types';
import { formatBigNumber, getFontStyleAbbreviation } from '../../core';
import { alphaColor, fadeColor } from '../../helpers';
import { Chart } from '../.internal';
import { CJPluginWithoutId, Plugin, PluginId } from '../.plugins';
import type { ProgressChart } from './progress';
import {
  DEFAULT_BAR_THICKNESS,
  DEFAULT_BORDER_RADIUS,
  ProgressChartData,
  ProgressChartOptions,
} from './progress.types';
import { ProgressSegmentClickablePlugin } from './segment-clickable.plugin';

/**
 * Plugin for displaying labels and backgrounds on progress bars.
 * This plugin renders category labels on the left, progress values on the right,
 * and background rectangles for each progress bar with customizable styling.
 */
export class ProgressLabelPlugin extends Plugin<Chart<ProgressChartData, ProgressChartOptions>> {
  /**
   * Returns the unique identifier for this plugin.
   * @returns The plugin ID
   */
  id(): PluginId {
    return PluginId.linearProgressLabel;
  }

  private activeCategories: string[] = [];

  /**
   * Returns the Chart.js plugin configuration object.
   * Handles the drawing of labels, values, and background elements for progress bars.
   */
  protected getCJPlugin(): CJPluginWithoutId {
    return {
      beforeDatasetsDraw: (chart: CJ) => {
        const {
          ctx,
          data,
          chartArea: { left, right, width, height },
          scales: { y },
        } = chart;

        ctx.save();
        const options = this.chart.options;

        // Get active categories from segment selectable plugin
        if (this.chart.options.onSegmentClick) {
          const segmentSelectablePlugin = this.chart.getPlugin(PluginId.progressSegmentClickable) as
            | ProgressSegmentClickablePlugin
            | undefined;
          this.activeCategories = segmentSelectablePlugin?.selectedLabels || [];
        }
        const dataset = data.datasets[0] as CJDataset<'bar'>;

        // Calculate bar height based on chart area and dataset configuration
        let barHeight =
          (height / y.ticks.length) * (dataset.barPercentage ?? 0.9) * (dataset.categoryPercentage ?? 0.8);
        const barThickness = options.thickness ?? options.barThickness ?? DEFAULT_BAR_THICKNESS;
        // Apply barThickness constraint if specified
        if (barThickness && barThickness > 0 && barHeight > barThickness) {
          barHeight = barThickness;
        }

        const font = this.chart.getCJFont();
        const fontSize = font.size || 13;

        // Draw labels, values, and backgrounds for each data point
        dataset.data.forEach((datapoint, index) => {
          const barCenterY = y.getPixelForValue(index);
          const barTopY = barCenterY - barHeight / 2;
          const labelY = barTopY - fontSize / 2 - 3;

          const label = data.labels?.[index]?.toString();
          // Draw category label on the left side
          if (!options.hideLabel && label) {
            const primaryColor = this.chart.getCurrentTheme()?.textColorPrimary;
            this.drawText(ctx, label, left, labelY, 'left', primaryColor);
          }

          // Draw progress value on the right side
          if (!options.hideValue && typeof datapoint === 'number') {
            const endLabel = this.getEndLabel(datapoint, index);
            const secondaryColor = this.chart.getCurrentTheme()?.textColorSecondary;
            this.drawText(ctx, endLabel, right, labelY, 'right', secondaryColor);
          }

          // Draw background rectangle for the progress bar
          ctx.save();
          ctx.beginPath();
          const fade = this.activeCategories.length > 0 && this.activeCategories.every((t) => t !== label);
          ctx.fillStyle = this.getBackgroundColor(index, fade);
          this.roundRect(ctx, left, barTopY, width, barHeight, options.borderRadius ?? DEFAULT_BORDER_RADIUS);
          ctx.restore();
        });

        ctx.restore();
      },
    };
  }

  /**
   * Draw text on the canvas with consistent font styling.
   * Applies the chart's font configuration and renders text at the specified position.
   * @param ctx Canvas rendering context
   * @param text Text content to draw
   * @param x X coordinate for text positioning
   * @param y Y coordinate for text positioning
   * @param textAlign Text alignment (left, center, right)
   */
  private drawText(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    textAlign: CanvasTextAlign,
    fontColor: string,
  ): void {
    ctx.save();
    const font = this.chart.getCJFont() as Font;
    ctx.font = getFontStyleAbbreviation(font || {});
    ctx.fillStyle = fontColor;
    ctx.textAlign = textAlign;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  /**
   * Generate the formatted end label for a progress data point.
   * Handles both custom value formatting via callback and default formatting
   * based on whether the data includes max values.
   * @param datapoint The numeric progress value (typically percentage)
   * @param index The index of the current data point
   * @param data The Chart.js chart data object
   * @returns Formatted string to display as the end label
   */
  private getEndLabel(datapoint: number, index: number): string {
    const chart = this.chart as ProgressChart;
    const internalItem = chart.currentChartDataView?.[index];

    if (!internalItem) {
      return datapoint + '%';
    }

    if (typeof this.chart.options.customValue === 'function') {
      return this.chart.options.customValue(internalItem);
    }

    if (internalItem.max) {
      return (
        formatBigNumber(internalItem.value, chart.options.valuePrecision || 2) + ' (' + internalItem.percent + '%)'
      );
    }

    return internalItem.percent + '%';
  }

  /**
   * Draw a rounded rectangle on the canvas.
   * Creates the background shape for progress bars with configurable border radius.
   * @param ctx Canvas rendering context
   * @param x X coordinate of the rectangle
   * @param y Y coordinate of the rectangle
   * @param w Width of the rectangle
   * @param h Height of the rectangle
   * @param r Border radius in pixels
   */
  private roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
    const radius = Math.min(r, h / 2, w / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.arcTo(x + w, y, x + w, y + radius, radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
    ctx.lineTo(x + radius, y + h);
    ctx.arcTo(x, y + h, x, y + h - radius, radius);
    ctx.lineTo(x, y + radius);
    ctx.arcTo(x, y, x + radius, y, radius);
    ctx.closePath();
    ctx.fill();
  }

  /**
   * Get the background color for a progress bar at the specified index.
   * Supports multiple color configuration formats: single color, color array, or object mapping.
   * @param index The index of the progress bar
   * @returns CSS color string for the background
   */
  private getBackgroundColor(index: number, fade: boolean): string {
    const options = this.chart.options;
    const progressChart = this.chart as ProgressChart;
    let color: string;

    if (options.backgroundColors) {
      if (typeof options.backgroundColors === 'string') {
        color = options.backgroundColors;
      } else {
        color = options.backgroundColors[index] ?? '';
      }
    } else {
      color = alphaColor(progressChart.currentChartDataView[index]?.backgroundColor ?? '', 0.2);
    }

    return fade ? (fadeColor(color) as string) : color;
  }
}

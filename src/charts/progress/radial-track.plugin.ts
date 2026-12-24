import { CJ } from '~types/cj.types';
import { getFontStyleAbbreviation } from '../../core';
import { alphaColor, fadeColor } from '../../helpers';
import { Chart } from '../.internal';
import { CJPluginWithoutId, Plugin, PluginId } from '../.plugins';
import type { ProgressChart } from './progress';
import {
  DEFAULT_BORDER_RADIUS,
  DEFAULT_END_ANGLE,
  DEFAULT_MAX_ANGLE,
  DEFAULT_MAX_SPACING,
  DEFAULT_START_ANGLE,
  ProgressChartData,
  ProgressChartOptions,
} from './progress.types';
import { ProgressSegmentClickablePlugin } from './segment-clickable.plugin';

/**
 * Properties needed from Chart.js ArcElement for ring geometry manipulation.
 */
interface ArcGeometry {
  x: number;
  y: number;
  outerRadius: number;
  innerRadius: number;
  startAngle: number;
}

const LABEL_START_PADDING = 8;
const ELLIPSIS = '…';

/**
 * Plugin for radial progress track rendering.
 *
 * Performs three functions via Chart.js hooks:
 * 1. **beforeDraw**: Overrides each arc element's outerRadius/innerRadius
 *    to enforce `barThickness` and `gap` between concentric rings.
 * 2. **beforeDatasetDraw**: Draws a full-circle track background behind each
 *    dataset using a faded version of that dataset's background color,
 *    so that rounded borderRadius endpoints reveal the track color beneath.
 * 3. **afterDatasetsDraw**: Draws each ring's label on the left side of
 *    the ring start point.
 */
export class RadialTrackPlugin extends Plugin<Chart<ProgressChartData, ProgressChartOptions>> {
  /**
   * Returns the unique identifier for this plugin.
   */
  id(): PluginId {
    return PluginId.radialProgressTrack;
  }

  private activeCategories: string[] = [];

  /**
   * Normalizes a radial sweep angle to [0, 360], where 0 is treated as a full circle.
   */
  private normalizeSweepAngle(sweepAngle: number): number {
    const normalized = ((sweepAngle % DEFAULT_MAX_ANGLE) + DEFAULT_MAX_ANGLE) % DEFAULT_MAX_ANGLE;
    return normalized === 0 ? DEFAULT_MAX_ANGLE : normalized;
  }

  /**
   * Resolves the radial sweep in degrees from start/end angles.
   */
  private getArcSweepDegrees(): number {
    const startAngle = this.chart.options.startAngle ?? DEFAULT_START_ANGLE;
    const endAngle = this.chart.options.endAngle ?? DEFAULT_END_ANGLE;
    return this.normalizeSweepAngle(endAngle - startAngle);
  }

  /**
   * Returns the Chart.js plugin hooks for radial track rendering.
   */
  protected getCJPlugin(): CJPluginWithoutId {
    const progressChart = this.chart as ProgressChart;

    return {
      /**
       * Overrides arc radii right before drawing begins.
       * Using `beforeDraw` instead of `afterUpdate` because Chart.js
       * recalculates arc geometry after update, overwriting any changes
       * made in `afterUpdate`.
       */
      beforeDraw: (chart: CJ): void => {
        const numDatasets = chart.data.datasets.length;
        if (numDatasets === 0) {
          return;
        }

        const explicitThickness = progressChart.options.thickness ?? progressChart.options.barThickness;
        const gap = progressChart.options.maxSpacing ?? DEFAULT_MAX_SPACING;
        const innerRadiusOption = progressChart.options.innerRadius ?? '40%';

        const chartArea = chart.chartArea;
        const centerX = (chartArea.left + chartArea.right) / 2;
        const centerY = (chartArea.top + chartArea.bottom) / 2;
        const maxRadius = Math.min(chartArea.right - centerX, chartArea.bottom - centerY);

        const baseInnerRadius = this.resolveInnerRadius(innerRadiusOption, maxRadius);
        const availableSpace = maxRadius - baseInnerRadius;
        const totalGapSpace = Math.max(0, numDatasets - 1) * gap;

        // Auto-fit: when no explicit thickness, fill all available space (minus gaps)
        const barThickness = explicitThickness ?? Math.max(1, (availableSpace - totalGapSpace) / numDatasets);

        // Scale down thickness if rings + gaps exceed available space
        let effectiveThickness = barThickness;
        const totalNeeded = numDatasets * barThickness + totalGapSpace;
        if (totalNeeded > availableSpace) {
          effectiveThickness = Math.max(1, (availableSpace - totalGapSpace) / numDatasets);
        }

        // Assign radii from innermost (dataset N-1) to outermost (dataset 0)
        // Rings start just outside baseInnerRadius and grow outward
        // Force arc center to chartArea center so partial circumference stays centered
        const totalUsedSpace = numDatasets * effectiveThickness + totalGapSpace;
        const ringsStartRadius = baseInnerRadius + totalUsedSpace;
        for (let i = 0; i < numDatasets; i++) {
          const meta = chart.getDatasetMeta(i);
          const outerR = ringsStartRadius - i * (effectiveThickness + gap);
          const innerR = outerR - effectiveThickness;

          meta.data.forEach((arc) => {
            const arcGeom = arc as unknown as ArcGeometry;
            arcGeom.x = centerX;
            arcGeom.y = centerY;
            arcGeom.outerRadius = outerR;
            arcGeom.innerRadius = Math.max(innerR, 0);
          });
        }
      },

      /**
       * Draws a full-circle track behind each dataset using a faded version
       * of that dataset's background color.
       */
      beforeDatasetDraw: (chart: CJ, args: { index: number }): void => {
        const { ctx, data } = chart;
        const datasetIndex = args.index;
        const meta = chart.getDatasetMeta(datasetIndex);
        if (!meta.data.length) {
          return;
        }
        this.updateActiveCategories();
        const arc = meta.data[0] as unknown as ArcGeometry;
        const centerRadius = (arc.outerRadius + arc.innerRadius) / 2;
        const thickness = arc.outerRadius - arc.innerRadius;
        const label = data.datasets[datasetIndex]?.label?.toString() ?? '';

        const circumferenceDeg = this.getArcSweepDegrees();
        const circumferenceRad = (circumferenceDeg * Math.PI) / 180;
        const isPartialArc = circumferenceDeg < DEFAULT_MAX_ANGLE;
        const borderRadius = progressChart.options.borderRadius ?? DEFAULT_BORDER_RADIUS;
        const fade = this.activeCategories.length > 0 && this.activeCategories.every((t) => t !== label);
        const backgroundColor = this.getBackgroundColor(datasetIndex, fade);
        const trackStartAngle = arc.startAngle;
        const trackEndAngle = arc.startAngle + circumferenceRad;

        ctx.save();
        if (isPartialArc && borderRadius > 0) {
          const effectiveRadius = Math.min(borderRadius, thickness / 2);
          this.drawRoundedAnnularSector(
            ctx,
            arc.x,
            arc.y,
            arc.outerRadius,
            arc.innerRadius,
            trackStartAngle,
            trackEndAngle,
            effectiveRadius,
          );
          ctx.fillStyle = backgroundColor;
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(arc.x, arc.y, centerRadius, trackStartAngle, trackEndAngle);
          ctx.lineWidth = thickness;
          ctx.strokeStyle = backgroundColor;
          ctx.stroke();
        }
        ctx.restore();
      },

      afterDatasetsDraw: (chart: CJ): void => {
        if (this.chart.options.hideLabel) {
          return;
        }

        const { ctx, data, chartArea } = chart;
        this.updateActiveCategories();
        data.datasets.forEach((dataset, datasetIndex) => {
          const meta = chart.getDatasetMeta(datasetIndex);
          if (!meta.data.length) {
            return;
          }

          const label = dataset.label?.toString() ?? '';
          if (!label) {
            return;
          }

          const arc = meta.data[0] as unknown as ArcGeometry;
          const centerRadius = (arc.outerRadius + arc.innerRadius) / 2;
          const startAngle = arc.startAngle ?? 0;
          const startX = arc.x + Math.cos(startAngle) * centerRadius;
          const startY = arc.y + Math.sin(startAngle) * centerRadius;
          const fade = this.activeCategories.length > 0 && this.activeCategories.every((name) => name !== label);
          const ringColor = this.getRingColor(datasetIndex, fade);
          const labelX = startX - LABEL_START_PADDING;
          const maxLabelWidth = Math.max(0, labelX - chartArea.left);
          const labelToDraw = this.getEllipsizedText(ctx, label, maxLabelWidth);

          if (!labelToDraw) {
            return;
          }

          this.drawLabel(ctx, labelToDraw, labelX, startY, ringColor);
        });
      },
    };
  }

  private updateActiveCategories(): void {
    if (!this.chart.options.onSegmentClick) {
      this.activeCategories = [];
      return;
    }

    const segmentPlugin = this.chart.getPlugin(PluginId.progressSegmentClickable) as
      | ProgressSegmentClickablePlugin
      | undefined;
    this.activeCategories = segmentPlugin?.selectedLabels ?? [];
  }

  private drawLabel(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string): void {
    ctx.save();
    const font = this.chart.getCJFont();
    ctx.font = getFontStyleAbbreviation({ ...font, weight: 'bold' });
    ctx.fillStyle = color;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  private getEllipsizedText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
    if (!text || maxWidth <= 0) {
      return '';
    }

    const textWidth = ctx.measureText(text).width;
    if (textWidth <= maxWidth) {
      return text;
    }

    const ellipsisWidth = ctx.measureText(ELLIPSIS).width;
    if (ellipsisWidth > maxWidth) {
      return '';
    }

    let truncated = text;
    while (truncated.length > 0 && ctx.measureText(`${truncated}${ELLIPSIS}`).width > maxWidth) {
      truncated = truncated.slice(0, -1);
    }

    return truncated ? `${truncated}${ELLIPSIS}` : '';
  }

  /**
   * Returns the ring's foreground color for use as the label color.
   * @param index The dataset index of the ring.
   * @param fade Whether the ring is faded (not selected).
   */
  private getRingColor(index: number, fade: boolean): string {
    const progressChart = this.chart as ProgressChart;
    const color = progressChart.currentChartDataView[index]?.backgroundColor ?? '';
    return fade ? (fadeColor(color) as string) : color;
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

  /**
   * Draws a rounded annular sector (thick arc with rounded ends) as a filled path.
   * Uses arcTo for smooth rounded corners at each of the four end-corners.
   */
  private drawRoundedAnnularSector(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    outerR: number,
    innerR: number,
    startAngle: number,
    endAngle: number,
    borderRadius: number,
  ): void {
    const outerOffset = borderRadius / outerR;
    const innerOffset = borderRadius / innerR;

    const endOuterX = cx + outerR * Math.cos(endAngle);
    const endOuterY = cy + outerR * Math.sin(endAngle);
    const endInnerX = cx + innerR * Math.cos(endAngle);
    const endInnerY = cy + innerR * Math.sin(endAngle);
    const startOuterX = cx + outerR * Math.cos(startAngle);
    const startOuterY = cy + outerR * Math.sin(startAngle);
    const startInnerX = cx + innerR * Math.cos(startAngle);
    const startInnerY = cy + innerR * Math.sin(startAngle);

    ctx.beginPath();

    // Outer arc (inset to leave room for corner radii)
    ctx.arc(cx, cy, outerR, startAngle + outerOffset, endAngle - outerOffset);

    // End-side corners: outer → inner
    ctx.arcTo(endOuterX, endOuterY, endInnerX, endInnerY, borderRadius);
    ctx.arcTo(
      endInnerX,
      endInnerY,
      cx + innerR * Math.cos(endAngle - innerOffset),
      cy + innerR * Math.sin(endAngle - innerOffset),
      borderRadius,
    );

    // Inner arc (counterclockwise, inset for corners)
    ctx.arc(cx, cy, innerR, endAngle - innerOffset, startAngle + innerOffset, true);

    // Start-side corners: inner → outer
    ctx.arcTo(startInnerX, startInnerY, startOuterX, startOuterY, borderRadius);
    ctx.arcTo(
      startOuterX,
      startOuterY,
      cx + outerR * Math.cos(startAngle + outerOffset),
      cy + outerR * Math.sin(startAngle + outerOffset),
      borderRadius,
    );

    ctx.closePath();
  }

  /**
   * Resolves the innerRadius option to a pixel value.
   *
   * @param innerRadius The inner radius option — either a percentage string (e.g., '40%')
   *   or an absolute pixel number.
   * @param maxRadius The maximum available radius in pixels.
   * @returns The resolved inner radius in pixels.
   */
  private resolveInnerRadius(innerRadius: string | number, maxRadius: number): number {
    if (typeof innerRadius === 'string' && innerRadius.endsWith('%')) {
      const percent = parseFloat(innerRadius) / 100;
      return maxRadius * percent;
    }
    return typeof innerRadius === 'number' ? innerRadius : 0;
  }
}

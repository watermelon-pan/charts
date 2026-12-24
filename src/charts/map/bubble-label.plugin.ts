import { getFontStyleAbbreviation } from 'src/core';
import { DomElement } from 'src/helpers';
import { Position } from '~enums';
import { CJ } from '~types/cj.types';
import { Plugin } from '../.plugins';
import { PluginId } from '../.plugins/common';
import { getPositionDirection, getTooltipColors, initTooltip, setPosition } from '../tooltip/tooltip.helper';
import { CircleShapeOptions, CustomShapeOptions, PieShapeOptions } from './map.types';
import { PointStyleRenderer } from './point-style.renderer';

/**
 * Raw data shape attached to each bubble map data point.
 */
interface BubbleRawData {
  label?: string;
  shape?: 'circle' | 'pie' | 'custom';
  shapeOptions?: CircleShapeOptions | CustomShapeOptions | PieShapeOptions;
}

/**
 * Plugin that draws customizable labels on bubble map data points.
 *
 * Each label supports:
 * - Text content with custom font
 * - Background with color, border, border-radius, padding
 * - Icon (image URL, base64, or inline SVG)
 * - Vertical offset from the point center
 */
export class BubbleLabelPlugin extends Plugin {
  private renderer!: PointStyleRenderer;
  private tooltipElement: DomElement | null = null;
  /** Stores pie data per hit-box key so tooltip can display slice details */
  private pieDataMap = new Map<string, { label?: string; opts: PieShapeOptions; x: number; y: number }>();

  id() {
    return PluginId.bubbleLabel;
  }

  /**
   * Returns the set of slice labels that are currently hidden via legend click.
   */
  private get hiddenSliceLabels(): Set<string> {
    return (this.chart as unknown as { hiddenSliceLabels: Set<string> }).hiddenSliceLabels ?? new Set();
  }

  private ensureRenderer() {
    if (!this.renderer) {
      this.renderer = new PointStyleRenderer(this.chart);
    }
    return this.renderer;
  }

  /**
   * Cleanup resources to prevent memory leaks.
   */
  public cleanup() {
    this.renderer?.cleanup();
    this.hideTooltip();
  }

  protected getCJPlugin() {
    return {
      afterDatasetsDraw: (chart: CJ) => {
        this.drawLabels(chart);
      },
      afterEvent: (chart: CJ, args: { event: { type: string; x: number | null; y: number | null } }) => {
        const { type, x, y } = args.event;
        if (type !== 'mousemove' || x === null || y === null) return;
        const r = this.ensureRenderer();
        const prevKey = r.hoveredKey;
        if (r.handleHover(x, y)) {
          this.chart.api?.draw?.();
        }
        // Show / hide pie tooltip when hovered key changes
        if (r.hoveredKey !== prevKey) {
          this.handlePieTooltip(chart, r.hoveredKey);
        }
      },
    };
  }

  /**
   * Iterates over all bubble map datasets and draws labels where configured.
   */
  private drawLabels(chart: CJ) {
    const ctx = chart.ctx;
    if (!ctx) return;

    const r = this.ensureRenderer();
    r.resetHitBoxes();
    this.pieDataMap.clear();

    const datasets = chart.data.datasets;
    for (let datasetIndex = 0; datasetIndex < datasets.length; datasetIndex++) {
      const meta = chart.getDatasetMeta(datasetIndex);
      if (!meta || meta.hidden) continue;
      // Only process bubble-like datasets that have elements with x/y
      if (meta.type !== 'bubbleMap') continue;

      const data = datasets[datasetIndex].data;
      for (let i = 0; i < meta.data.length; i++) {
        const element = meta.data[i];
        if (!element) continue;

        const raw = data[i] as unknown as BubbleRawData;
        if (!raw?.shapeOptions || raw.shape === 'circle') continue;

        const key = `${datasetIndex}-${i}`;
        const isHovered = r.hoveredKey === key;

        if (raw.shape === 'pie') {
          const opts = raw.shapeOptions as PieShapeOptions;
          // Filter out slices hidden via legend click
          const hidden = this.hiddenSliceLabels;
          const filteredOpts =
            hidden.size > 0 && opts.slices
              ? { ...opts, slices: opts.slices.filter((s) => !s.label || !hidden.has(s.label)) }
              : opts;
          const x = element.x;
          const y = element.y + (opts.offsetY ?? 0);
          const pieRadius = opts.radius ?? 16;
          // Register hit box for hover
          r.registerHitBox({ x: x - pieRadius, y: y - pieRadius, w: pieRadius * 2, h: pieRadius * 2, key });
          // Store pie data (filtered) for tooltip lookup
          this.pieDataMap.set(key, { label: raw.label, opts: filteredOpts, x, y });
          // Skip drawing if all slices are hidden
          if (filteredOpts.slices && filteredOpts.slices.length > 0) {
            r.drawPie(ctx, filteredOpts, x, y, isHovered);
          }
        } else {
          const opts = raw.shapeOptions as CustomShapeOptions;
          const x = element.x;
          const y = element.y + (opts.offsetY ?? 0);
          this.drawSingleLabel(ctx, opts, x, y, isHovered, key);
        }
      }
    }
  }

  /**
   * Draws a single label at the given position.
   */
  private drawSingleLabel(
    ctx: CanvasRenderingContext2D,
    opts: CustomShapeOptions,
    x: number,
    y: number,
    isHovered: boolean,
    key: string,
  ) {
    const r = this.ensureRenderer();
    const hasText = !!opts.text;
    const resolvedIcon = r.resolveIcon(opts, isHovered);
    const hasIcon = !!resolvedIcon;
    if (!hasText && !hasIcon) return;

    const fontCfg = this.chart.getCJFont(opts.font || {}, { size: 12 });
    const fontStr = getFontStyleAbbreviation(fontCfg);
    ctx.font = fontStr;

    // Measure content dimensions
    const iconW = resolvedIcon?.width ?? 16;
    const iconH = resolvedIcon?.height ?? 16;
    const textMetrics = hasText ? ctx.measureText(opts.text!) : null;
    const textWidth = textMetrics?.width ?? 0;
    const textHeight = fontCfg.size ?? 12;

    const gap = hasText && hasIcon ? 4 : 0;
    const contentWidth = (hasIcon ? iconW : 0) + gap + (hasText ? textWidth : 0);
    const contentHeight = Math.max(hasIcon ? iconH : 0, hasText ? textHeight : 0);

    // Padding
    let padX: number;
    let padY: number;
    if (Array.isArray(opts.padding)) {
      [padY, padX] = opts.padding;
    } else {
      padX = opts.padding ?? 4;
      padY = opts.padding ?? 4;
    }

    const boxWidth = contentWidth + padX * 2;
    const boxHeight = contentHeight + padY * 2;
    const boxX = x - boxWidth / 2;
    const boxY = y - boxHeight / 2;
    const borderRadius = opts.borderRadius ?? 4;

    // Register bounding box for hover hit-testing
    r.registerHitBox({ x: boxX, y: boxY, w: boxWidth, h: boxHeight, key });

    // Resolve colors — use hover overrides when hovered
    const colors = r.resolveColors(opts, isHovered);

    // Draw background
    if (colors.bgColor) {
      ctx.save();
      ctx.fillStyle = colors.bgColor;
      r.drawRoundedRect(ctx, boxX, boxY, boxWidth, boxHeight, borderRadius);
      ctx.fill();

      if (colors.borderColor && colors.borderWidth) {
        ctx.strokeStyle = colors.borderColor;
        ctx.lineWidth = colors.borderWidth;
        r.drawRoundedRect(ctx, boxX, boxY, boxWidth, boxHeight, borderRadius);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Content start position (centered in box)
    let contentX = x - contentWidth / 2;
    const contentY = y;

    // Draw icon
    if (hasIcon) {
      const iconSrc = resolvedIcon!.src.trim();
      const iconX = contentX;
      const iconY = contentY - iconH / 2;

      if (iconSrc === 'circle' || iconSrc === 'square') {
        // Built-in shapes
        const shapeColor = opts.backgroundColor ?? '#000';
        r.drawBasicShape(ctx, iconX + iconW / 2, iconY + iconH / 2, Math.min(iconW, iconH), iconSrc, shapeColor);
      } else {
        const img = r.getImage(iconSrc);
        if (img && img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, iconX, iconY, iconW, iconH);
        }
      }

      contentX += iconW + gap;
    }

    // Draw text
    if (hasText) {
      ctx.save();
      ctx.font = fontStr;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = colors.textColor;
      ctx.fillText(opts.text!, contentX, contentY);
      ctx.restore();
    }
  }

  // ============================= Pie Tooltip =============================

  /**
   * Escapes HTML special characters to prevent XSS in tooltip content.
   */
  private escapeHtml(str: string): string {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /**
   * Shows or hides the pie tooltip based on the currently hovered key.
   */
  private handlePieTooltip(chart: CJ, hoveredKey: string | null) {
    if (!hoveredKey) {
      this.hideTooltip();
      return;
    }

    const pieData = this.pieDataMap.get(hoveredKey);
    if (!pieData) {
      this.hideTooltip();
      return;
    }

    const html = this.buildPieTooltipHtml(pieData.label, pieData.opts);
    this.showTooltip(html, pieData.x, pieData.y, chart);
  }

  /**
   * Builds the HTML content for the pie tooltip showing slice details.
   */
  private buildPieTooltipHtml(label: string | undefined, opts: PieShapeOptions): string {
    const hidden = this.hiddenSliceLabels;
    const slices = (opts.slices || []).filter((s) => !s.label || !hidden.has(s.label));
    const total = slices.reduce((sum, s) => sum + s.value, 0);
    if (total === 0) return '';

    let html = '<div style="padding:6px 8px;font-size:12px;line-height:1.6">';
    if (label) {
      html += `<div style="font-weight:600;margin-bottom:4px">${this.escapeHtml(label)}</div>`;
    }

    for (const slice of slices) {
      const pct = ((slice.value / total) * 100).toFixed(1);
      const name = this.escapeHtml(slice.label || '');
      html +=
        `<div style="display:flex;align-items:center;gap:6px">` +
        `<span style="width:8px;height:8px;border-radius:50%;background:${slice.color};display:inline-block;flex-shrink:0"></span>` +
        `<span style="flex:1">${name}</span>` +
        `<span style="font-weight:600;margin-left:12px">${slice.value}</span>` +
        `<span style="color:#888;margin-left:4px">(${pct}%)</span>` +
        `</div>`;
    }

    html += '</div>';
    return html;
  }

  private showTooltip(tooltipHtml: string, x: number, y: number, chart: CJ) {
    // Remove previous tooltip to prevent DOM leaks
    this.hideTooltip();

    const tooltipOptions = {
      customHtml: () => tooltipHtml,
      appendToBody: true,
    };

    const context = { activeItem: { label: '' } };
    const tooltipColors = getTooltipColors(tooltipOptions, context, this.chart.getCurrentTheme()!);
    const tooltipEl = initTooltip(tooltipOptions, {}, tooltipColors, chart, context);

    // Convert canvas-relative coordinates to page-absolute coordinates
    let posX = x;
    let posY = y;
    if (chart.canvas) {
      const rect = chart.canvas.getBoundingClientRect();
      posX = rect.left + window.scrollX + x;
      posY = rect.top + window.scrollY + y;
    }

    setPosition(getPositionDirection('left' as Position), tooltipEl, posX, posY, tooltipColors);
    this.tooltipElement = tooltipEl;
  }

  private hideTooltip() {
    if (this.tooltipElement) {
      this.tooltipElement.remove();
      this.tooltipElement = null;
    }
  }
}

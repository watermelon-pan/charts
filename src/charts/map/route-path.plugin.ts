import { DomElement } from 'src/helpers';
import { Position } from '~enums';
import { CJ } from '~types/cj.types';
import { Plugin } from '../.plugins';
import { PluginId } from '../.plugins/common';
import { getPositionDirection, getTooltipColors, initTooltip, setPosition } from '../tooltip/tooltip.helper';
import { CustomShapeOptions, Route, RouteDisplayMode, RouteOption } from './map.types';
import { PointStyleRenderer } from './point-style.renderer';

interface ProjectionScale {
  projection: (coords: [number, number]) => [number, number] | null;
}

export class RoutePathPlugin extends Plugin {
  id() {
    return PluginId.routePath;
  }

  private routePaths: Route[] = [];
  private displayMode: RouteDisplayMode = RouteDisplayMode.None;
  private tooltipElement: DomElement | null = null;
  private renderer!: PointStyleRenderer;

  private ensureRenderer() {
    if (!this.renderer) {
      this.renderer = new PointStyleRenderer(this.chart);
    }
    return this.renderer;
  }

  public setRoutePath(route: Route[], routerOption: RouteOption) {
    this.routePaths = route;
    this.displayMode = routerOption.displayMode ?? RouteDisplayMode.None;
  }

  /**
   * Cleanup resources to prevent memory leaks
   */
  public cleanup() {
    this.renderer?.cleanup();
    this.hideTooltip();
  }

  protected getCJPlugin() {
    return {
      afterDatasetsDraw: (chart: CJ) => {
        this.drawRoutePath(chart);
      },
      afterEvent: (chart: CJ, args: { event: { type: string; x: number | null; y: number | null } }) => {
        const { type, x, y } = args.event;
        if (x === null || y === null) return;
        this.handleTooltip(chart, { x, y });
        if (type === 'mousemove') {
          const r = this.ensureRenderer();
          if (r.handleHover(x, y)) {
            this.chart.api?.draw?.();
          }
        }
      },
    };
  }

  // ============================= Tooltip =============================
  private isWithinRadius(x1: number, y1: number, x2: number, y2: number, radius = 10) {
    return Math.hypot(x1 - x2, y1 - y2) < radius;
  }

  private handleTooltip(chart: CJ, event: { x: number; y: number }) {
    if (!this.routePaths?.length) return;

    const xMouse = event.x;
    const yMouse = event.y;

    const projectionScale = chart.scales?.projection as unknown as ProjectionScale | undefined;
    const projection = projectionScale?.projection;
    if (!projection) return;

    for (const path of this.routePaths) {
      if (!path.from || !path.to) continue;

      const fromPixel = projection([path.from.longitude, path.from.latitude]);
      if (!fromPixel) continue;

      const [fx, fy] = fromPixel;
      if (this.isWithinRadius(fx, fy, xMouse, yMouse) && path.from.tooltipHtml) {
        this.showTooltip(path.from.tooltipHtml, fx, fy, chart);
        return;
      }

      const toPixel = projection([path.to.longitude, path.to.latitude]);
      if (!toPixel) continue;

      const [tx, ty] = toPixel;
      if (this.isWithinRadius(tx, ty, xMouse, yMouse) && path.to.tooltipHtml) {
        this.showTooltip(path.to.tooltipHtml, tx, ty, chart);
        return;
      }
    }

    this.hideTooltip();
  }

  private showTooltip(tooltipText: string, x: number, y: number, chart: CJ) {
    // Remove previous tooltip to prevent DOM leaks
    this.hideTooltip();

    const tooltipOptions = {
      customHtml: () => `<div style="padding: 0.5rem">${tooltipText}</div>`,
      appendToBody: true,
    };

    const context = { activeItem: { label: tooltipText } };

    const tooltipColors = getTooltipColors(tooltipOptions, context, this.chart.getCurrentTheme()!);

    const tooltipEl = initTooltip(tooltipOptions, {}, tooltipColors, chart, context);

    // When appendToBody is true, convert canvas-relative coordinates to page-absolute coordinates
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

  // ============================= Draw Flight Paths =============================
  private drawRoutePath(chart: CJ) {
    if (this.displayMode === RouteDisplayMode.None) return;

    const cj = this.chart.api;
    if (!cj || !this.routePaths?.length) return;

    const ctx = cj.ctx;
    const projectionScale = chart.scales?.projection as unknown as ProjectionScale | undefined;
    const projection = projectionScale?.projection;
    if (!projection) return;

    const r = this.ensureRenderer();

    // Pass1: draw all curves
    for (const path of this.routePaths) {
      if (!path.from || !path.to) continue;

      const fromPixel = projection([path.from.longitude, path.from.latitude]);
      const toPixel = projection([path.to.longitude, path.to.latitude]);

      if (!fromPixel || !toPixel) continue;

      const [x0, y0] = fromPixel;
      const [x1, y1] = toPixel;

      const cx = (x0 + x1) / 2 - (y1 - y0) * 0.2;
      const cy = (y0 + y1) / 2 - (x0 - x1) * 0.2;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(cx, cy, x1, y1);
      ctx.strokeStyle = path.style?.color ?? 'rgba(0, 0, 0, 1)';
      ctx.lineWidth = path.style?.lineWidth ?? 1.5;
      ctx.setLineDash(path.style?.dash ?? []);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Pass2: draw all points
    r.resetHitBoxes();
    for (let i = 0; i < this.routePaths.length; i++) {
      const path = this.routePaths[i];
      if (!path.from || !path.to) continue;

      const fromPixel = projection([path.from.longitude, path.from.latitude]);
      const toPixel = projection([path.to.longitude, path.to.latitude]);

      if (!fromPixel || !toPixel) continue;

      const [x0, y0] = fromPixel;
      const [x1, y1] = toPixel;

      const fromKey = `${i}-from`;
      const toKey = `${i}-to`;
      this.drawPointStyle(ctx, path.from?.shapeOptions, x0, y0, r.hoveredKey === fromKey, fromKey);
      this.drawPointStyle(ctx, path.to?.shapeOptions, x1, y1, r.hoveredKey === toKey, toKey);
    }
  }

  private drawPointStyle(
    ctx: CanvasRenderingContext2D,
    cfg: CustomShapeOptions | undefined,
    x: number,
    y: number,
    isHovered: boolean,
    key: string,
  ) {
    if (!cfg) return;

    const r = this.ensureRenderer();
    const resolvedIcon = r.resolveIcon(cfg, isHovered);
    const hasIcon = !!resolvedIcon;
    const iconSrc = resolvedIcon?.src?.trim();
    const iconW = resolvedIcon?.width ?? 16;
    const iconH = resolvedIcon?.height ?? 16;

    // Resolve colors via renderer
    const { bgColor, borderColor, borderWidth } = r.resolveColors(cfg, isHovered, 'black');

    // Register bounding box for hover hit-testing
    r.registerHitBox({ x: x - iconW / 2, y: y - iconH / 2, w: iconW, h: iconH, key });

    // Draw icon: built-in shapes, SVG, or image
    if (hasIcon && iconSrc) {
      if (iconSrc === 'circle' || iconSrc === 'square') {
        r.drawBasicShape(
          ctx,
          x,
          y,
          iconW,
          iconSrc as 'circle' | 'square',
          bgColor ?? 'black',
          borderColor,
          borderWidth,
        );
      } else {
        // For SVG / image icons, draw background shape first if configured
        if (cfg.backgroundColor) {
          r.drawBasicShape(ctx, x, y, Math.max(iconW, iconH), 'circle', bgColor ?? 'black', borderColor, borderWidth);
        }
        const imgSrc = iconSrc.startsWith('<svg') ? r.resolveSvgUrl(iconSrc) : iconSrc;
        r.loadImage(imgSrc, (img) => {
          ctx.drawImage(img, x - iconW / 2, y - iconH / 2, iconW, iconH);
          r.drawText(ctx, cfg, x, y, isHovered);
        });
        return;
      }
    } else if (!hasIcon && bgColor && cfg.backgroundColor) {
      // No icon but has backgroundColor: draw a circle marker behind the text
      r.drawBasicShape(ctx, x, y, iconW, 'circle', bgColor, borderColor, borderWidth);
    }

    r.drawText(ctx, cfg, x, y, isHovered);
  }
}

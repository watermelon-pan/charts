import { getFontStyleAbbreviation } from 'src/core';
import type { ChartData, ChartOptions } from '~types';
import type { Chart } from '../.internal';
import { CustomShapeOptions, PieShapeOptions } from './map.types';

/** Bounding box for hit-testing */
export interface HitBox {
  x: number;
  y: number;
  w: number;
  h: number;
  key: string;
}

/**
 * Resolved style colors with hover state applied.
 */
export interface ResolvedColors {
  bgColor: string | undefined;
  borderColor: string | undefined;
  borderWidth: number | undefined;
  textColor: string;
}

/**
 * Shared renderer for PointStyle configurations.
 *
 * Provides:
 * - Image / SVG loading with caching and blob URL management
 * - Hover bounding-box hit-testing with cursor management
 * - Basic shape drawing (circle / square with optional border)
 * - Rounded rectangle drawing
 * - Hover color resolution
 * - Resource cleanup
 */
export class PointStyleRenderer {
  private imageCache: Record<string, HTMLImageElement> = {};
  private urlCache: Record<string, string> = {};

  /** Bounding boxes registered during the current draw cycle. */
  private hitBoxes: HitBox[] = [];
  /** Key of the currently hovered element, or null. */
  private _hoveredKey: string | null = null;

  /** Key of the currently hovered element (read-only). */
  get hoveredKey(): string | null {
    return this._hoveredKey;
  }

  constructor(private chart: Chart<ChartData, ChartOptions>) {}

  // ========================= Lifecycle =========================

  /**
   * Reset hit-boxes at the start of each draw cycle.
   */
  resetHitBoxes() {
    this.hitBoxes = [];
  }

  /**
   * Release all cached resources and reset state.
   */
  cleanup() {
    Object.values(this.urlCache).forEach((url) => {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore errors for non-blob URLs
      }
    });
    this.urlCache = {};
    this.imageCache = {};
    this._hoveredKey = null;
    this.hitBoxes = [];

    const canvas = this.chart.api?.canvas;
    if (canvas) {
      canvas.style.cursor = '';
    }
  }

  // ========================= Hover =========================

  /**
   * Hit-test the mouse position against registered bounding boxes.
   * Returns true if the hovered element changed (caller should redraw).
   */
  handleHover(mx: number, my: number): boolean {
    let hit: string | null = null;
    for (const box of this.hitBoxes) {
      if (mx >= box.x && mx <= box.x + box.w && my >= box.y && my <= box.y + box.h) {
        hit = box.key;
        break;
      }
    }
    if (hit === this._hoveredKey) return false;

    this._hoveredKey = hit;
    const canvas = this.chart.api?.canvas;
    if (canvas) {
      canvas.style.cursor = hit ? 'pointer' : '';
    }
    return true;
  }

  /**
   * Register a bounding box for hover hit-testing.
   */
  registerHitBox(box: HitBox) {
    this.hitBoxes.push(box);
  }

  // ========================= Color Resolution =========================

  /**
   * Resolve CustomShapeOptions colors with hover state applied.
   */
  resolveColors(cfg: CustomShapeOptions, isHovered: boolean, defaultBg?: string): ResolvedColors {
    return {
      bgColor: isHovered
        ? cfg.hoverBackgroundColor ?? cfg.backgroundColor ?? defaultBg
        : cfg.backgroundColor ?? defaultBg,
      borderColor: isHovered ? cfg.hoverBorderColor ?? cfg.borderColor : cfg.borderColor,
      borderWidth: isHovered ? cfg.hoverBorderWidth ?? cfg.borderWidth : cfg.borderWidth,
      textColor: isHovered ? cfg.hoverFontColor ?? cfg.font?.color ?? '#fff' : cfg.font?.color ?? '#fff',
    };
  }

  /**
   * Resolve the active icon config, switching to `hoverIcon` when hovered.
   * Falls back to `icon` for any missing hover fields.
   */
  resolveIcon(cfg: CustomShapeOptions, isHovered: boolean): { src: string; width: number; height: number } | null {
    const base = cfg.icon;
    const hover = cfg.hoverIcon;
    if (isHovered && hover?.src) {
      return {
        src: hover.src,
        width: hover.width ?? base?.width ?? 16,
        height: hover.height ?? base?.height ?? 16,
      };
    }
    if (base?.src) {
      return {
        src: base.src,
        width: base.width ?? 16,
        height: base.height ?? 16,
      };
    }
    return null;
  }

  // ========================= Drawing =========================

  /**
   * Draw a basic filled shape (circle or square) with optional border.
   */
  drawBasicShape(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    shape: 'circle' | 'square',
    color: string,
    borderColor?: string,
    borderWidth?: number,
  ) {
    ctx.save();
    ctx.fillStyle = color;
    if (shape === 'square') {
      ctx.fillRect(x - size / 2, y - size / 2, size, size);
      if (borderColor && borderWidth) {
        ctx.strokeStyle = borderColor;
        ctx.lineWidth = borderWidth;
        ctx.strokeRect(x - size / 2, y - size / 2, size, size);
      }
    } else {
      ctx.beginPath();
      ctx.arc(x, y, size / 2, 0, Math.PI * 2);
      ctx.fill();
      if (borderColor && borderWidth) {
        ctx.strokeStyle = borderColor;
        ctx.lineWidth = borderWidth;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /**
   * Draw a mini pie chart at (x, y).
   *
   * Slices are drawn proportionally based on their `value`.
   * Supports optional inner radius (donut), border between slices,
   * center text, and hover border highlight.
   */
  drawPie(ctx: CanvasRenderingContext2D, opts: PieShapeOptions, x: number, y: number, isHovered: boolean) {
    const slices = opts.slices;
    if (!slices || slices.length === 0) return;

    const radius = opts.radius ?? 16;
    const innerRadius = opts.innerRadius ?? 0;
    const sliceBorderColor = opts.borderColor ?? '#fff';
    const sliceBorderWidth = opts.borderWidth ?? 1;

    const total = slices.reduce((sum, s) => sum + (s.value || 0), 0);
    if (total <= 0) return;

    ctx.save();

    // Draw slices
    let startAngle = -Math.PI / 2; // start from top
    for (const slice of slices) {
      const sliceAngle = (slice.value / total) * Math.PI * 2;
      const endAngle = startAngle + sliceAngle;

      ctx.beginPath();
      ctx.moveTo(x + Math.cos(startAngle) * innerRadius, y + Math.sin(startAngle) * innerRadius);
      ctx.arc(x, y, radius, startAngle, endAngle);
      if (innerRadius > 0) {
        ctx.arc(x, y, innerRadius, endAngle, startAngle, true);
      } else {
        ctx.lineTo(x, y);
      }
      ctx.closePath();

      ctx.fillStyle = slice.color;
      ctx.fill();

      // Border between slices
      if (sliceBorderWidth > 0) {
        ctx.strokeStyle = sliceBorderColor;
        ctx.lineWidth = sliceBorderWidth;
        ctx.stroke();
      }

      startAngle = endAngle;
    }

    // Inner background (donut hole)
    if (innerRadius > 0) {
      ctx.beginPath();
      ctx.arc(x, y, innerRadius, 0, Math.PI * 2);
      ctx.fillStyle = opts.innerBackgroundColor ?? '#fff';
      ctx.fill();
    }

    // Hover border around the whole pie
    if (isHovered) {
      const hoverBorderColor = opts.hoverBorderColor;
      const hoverBorderWidth = opts.hoverBorderWidth ?? 2;
      if (hoverBorderColor) {
        ctx.beginPath();
        ctx.arc(x, y, radius + hoverBorderWidth / 2, 0, Math.PI * 2);
        ctx.strokeStyle = hoverBorderColor;
        ctx.lineWidth = hoverBorderWidth;
        ctx.stroke();
      }
    }

    // Center text
    if (opts.centerText) {
      const fontCfg = this.chart.getCJFont(opts.centerFont || {}, { size: 10 });
      const fontStr = getFontStyleAbbreviation(fontCfg);
      ctx.font = fontStr;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isHovered
        ? opts.hoverCenterFontColor ?? opts.centerFont?.color ?? '#333'
        : opts.centerFont?.color ?? '#333';
      ctx.fillText(opts.centerText, x, y);
    }

    ctx.restore();
  }

  /**
   * Draw a rounded rectangle path (does NOT fill or stroke — caller decides).
   */
  drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  /**
   * Draw text centered at (x, y).
   */
  drawText(
    ctx: CanvasRenderingContext2D,
    opts: CustomShapeOptions,
    x: number,
    y: number,
    isHovered: boolean,
    options?: { align?: CanvasTextAlign; fontSize?: number },
  ) {
    if (!opts.text) return;
    const fontCfg = this.chart.getCJFont(opts.font || {}, { size: options?.fontSize ?? 14 });
    const fontStr = getFontStyleAbbreviation(fontCfg);
    ctx.save();
    ctx.font = fontStr;
    ctx.textAlign = options?.align ?? 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isHovered ? opts.hoverFontColor ?? opts.font?.color ?? 'white' : opts.font?.color ?? 'white';
    ctx.fillText(opts.text, x, y);
    ctx.restore();
  }

  // ========================= Image Loading =========================

  /**
   * Creates an HTMLImageElement with error handling and SVG blob URL support.
   * Shared by `getImage` and `loadImage` to avoid duplication.
   */
  private createImage(src: string, onLoad?: (img: HTMLImageElement) => void): HTMLImageElement {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      this.imageCache[src] = img;
      onLoad?.(img);
      this.chart?.api?.draw?.();
    };

    img.onerror = () => {
      console.warn(`[PointStyleRenderer] Failed to load image: ${src}`);
      delete this.imageCache[src];
      if (this.urlCache[src]) {
        try {
          URL.revokeObjectURL(this.urlCache[src]);
        } catch {
          // Ignore errors for non-blob URLs
        }
        delete this.urlCache[src];
      }
    };

    if (src.trim().startsWith('<svg')) {
      let url = this.urlCache[src];
      if (!url) {
        const blob = new Blob([src], { type: 'image/svg+xml' });
        url = URL.createObjectURL(blob);
        this.urlCache[src] = url;
      }
      img.src = url;
    } else {
      img.src = src;
    }

    // Store immediately so we don't create duplicates
    this.imageCache[src] = img;
    return img;
  }

  /**
   * Get a cached image synchronously. Returns null if not yet loaded.
   * Triggers an async load + redraw on first call.
   */
  getImage(src: string): HTMLImageElement | null {
    if (this.imageCache[src]) {
      return this.imageCache[src];
    }
    return this.createImage(src);
  }

  /**
   * Load an image asynchronously with callback (for canvas draw-in-callback pattern).
   */
  loadImage(src: string, callback: (img: HTMLImageElement) => void) {
    if (this.imageCache[src]) {
      callback(this.imageCache[src]);
      return;
    }
    this.createImage(src, callback);
  }

  /**
   * Resolve an SVG string to a blob URL (cached).
   */
  resolveSvgUrl(svgString: string): string {
    if (!this.urlCache[svgString]) {
      const blob = new Blob([svgString], { type: 'image/svg+xml' });
      this.urlCache[svgString] = URL.createObjectURL(blob);
    }
    return this.urlCache[svgString];
  }
}

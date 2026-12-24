import { CircleShapeOptions, CustomShapeOptions, PieShapeOptions, Point } from './map.types';

interface RawDataWithPointStyles {
  shape?: 'circle' | 'pie' | 'custom';
  shapeOptions?: CircleShapeOptions | PieShapeOptions | CustomShapeOptions;
}

/**
 * Check if raw data has custom radius in shapeOptions (circle shape or no shape set with shapeOptions)
 */
export function hasCustomRadius(raw: unknown): raw is RawDataWithPointStyles {
  if (!(raw && typeof raw === 'object' && 'shapeOptions' in raw)) return false;
  const typed = raw as RawDataWithPointStyles;
  // Only allow circle shape or unset shape (native bubble)
  if (typed.shape && typed.shape !== 'circle') return false;
  return ((typed.shapeOptions ?? {}) as CircleShapeOptions).radius !== undefined;
}

/**
 * Check if raw data has custom color in shapeOptions (circle shape or no shape set with shapeOptions)
 */
export function hasCustomColor(raw: unknown): raw is RawDataWithPointStyles {
  if (!(raw && typeof raw === 'object' && 'shapeOptions' in raw)) return false;
  const typed = raw as RawDataWithPointStyles;
  // Only allow circle shape or unset shape (native bubble)
  if (typed.shape && typed.shape !== 'circle') return false;
  return (typed.shapeOptions as CircleShapeOptions)?.backgroundColor !== undefined;
}

/**
 * Check if raw data has a custom (non-circle) shape
 */
export function hasCustomStyle(raw: unknown): raw is RawDataWithPointStyles {
  return !!(
    raw &&
    typeof raw === 'object' &&
    'shape' in raw &&
    (raw as RawDataWithPointStyles).shape &&
    (raw as RawDataWithPointStyles).shape !== 'circle'
  );
}

/**
 * Clamps a scale value between minimum and maximum allowed values
 * @param scale The scale value to clamp
 * @param minScale Minimum scale value (default: 1)
 * @param maxScale Maximum scale value (default: 10)
 * @returns The clamped scale value
 */
export function clampScale(scale: number, minScale = 1, maxScale = 10): number {
  return Math.max(minScale, Math.min(maxScale, scale));
}

/**
 * Calculates new projection offset using world coordinate transformation
 * @param mouseOffsetX Mouse X offset from canvas center
 * @param mouseOffsetY Mouse Y offset from canvas center
 * @param currentOffset Current projection offset
 * @param currentScale Current scale
 * @param newScale New scale after zoom
 * @returns New projection offset [x, y]
 */
export function calculateWorldOffset(
  mouseOffsetX: number,
  mouseOffsetY: number,
  currentOffset: [number, number],
  currentScale: number,
  newScale: number,
): [number, number] {
  const worldX = (mouseOffsetX - currentOffset[0]) / currentScale;
  const worldY = (mouseOffsetY - currentOffset[1]) / currentScale;
  return [mouseOffsetX - worldX * newScale, mouseOffsetY - worldY * newScale];
}

/**
 * Handles color quantization for choropleth maps
 * @param value Normalized value (0-1)
 * @param colors Array of colors to choose from
 * @param quantize Number of quantization levels (default: 5)
 * @returns Color string
 */
export function quantizeColor(value: number, colors: string[], quantize = 5): string {
  if (colors.length === 0) {
    return '';
  }
  const level = 1 / quantize;
  const index = Math.min(Math.floor(value / level), colors.length - 1);
  return colors[index];
}

/**
 * Transform points by category
 */
export function transformByCategory<T>(points: Point<T>[]): { category: string; data: Point<T>[] }[] {
  if (!Array.isArray(points) || points.length === 0) return [];

  const grouped = points.reduce((acc, point) => {
    const key = point.category && point.category.trim() !== '' ? point.category : '';

    if (!acc[key]) acc[key] = [];
    acc[key].push(point);
    return acc;
  }, {} as Record<string, Point<T>[]>);

  return Object.entries(grouped).map(([category, data]) => ({
    category,
    data,
  }));
}

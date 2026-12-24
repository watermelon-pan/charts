/**
 * A type alias for a string or null value.
 */
export type StringOrNull = string | null;

/**
 * A type alias for a key-value pair object.
 */
export type KeyValuePair = { key: string; value: string };

/**
 * Padding type, allowing partial specification of top, right, bottom, and left.
 */
export type Padding = Partial<TRBL>;

/**
 * Type for specifying top, right, bottom, and left numeric values (e.g., for padding or margin).
 */
export type TRBL = {
  /** Top value. */
  top: number;
  /** Right value. */
  right: number;
  /** Bottom value. */
  bottom: number;
  /** Left value. */
  left: number;
};

/**
 * Hit box for legend items, including position, size, and optional grid coordinates.
 */
export type LegendHitBox = {
  /** Left position of the hit box. */
  left: number;
  /** Top position of the hit box. */
  top: number;
  /** Width of the hit box. */
  width: number;
  /** Height of the hit box. */
  height: number;
  /** Optional column index in a grid layout. */
  col?: number;
  /** Optional row index in a grid layout. */
  row?: number;
};

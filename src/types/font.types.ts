/**
 * Font weight type: normal, bold, lighter, bolder, or a numeric value.
 */
export type FontWeight = 'normal' | 'bold' | 'lighter' | 'bolder' | number;
/**
 * Font style type: normal, italic, oblique, initial, or inherit.
 */
export type FontStyle = 'normal' | 'italic' | 'oblique' | 'initial' | 'inherit';

/**
 * Font configuration object for chart text.
 */
export type Font = {
  /** Font size in pixels. */
  size?: number;
  /** Font family name. */
  family?: string;
  /** Font style (e.g., italic). */
  style?: FontStyle;
  /** Font weight. */
  weight?: FontWeight;
  /** Font color. */
  color?: string;
  /** Line height as string or number. */
  lineHeight?: string | number;
};

/**
 * Allowed value types for font properties.
 */
export type FontValueTypes = string | number | undefined;

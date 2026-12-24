import chroma from 'chroma-js';

/**
 * Returns a random color as a hex string.
 * @returns A random color string in hex format.
 */
export function getRandomColor(): string {
  return chroma.random().hex();
}

/**
 * Returns an array of random color hex strings.
 * @param count Number of colors to generate.
 * @returns Array of random color strings.
 */
export function getRandomColors(count: number): string[] {
  const result = [];
  for (let i = count; i > 0; i--) {
    result.push(getRandomColor());
  }
  return result;
}

/**
 * Returns an array of bright colors based on a base color.
 * @param baseColor The base color.
 * @param count Number of colors to generate.
 * @returns Array of bright color strings.
 */
export function getBrightColors(baseColor: string, count: number): string[] {
  return chroma.scale([baseColor, '#ffffff']).colors(count);
}

/**
 * Returns an array of dark colors based on a base color.
 * @param baseColor The base color.
 * @param count Number of colors to generate.
 * @returns Array of dark color strings.
 */
export function getDarkColors(baseColor: string, count: number): string[] {
  return chroma.scale([baseColor, '#000000']).colors(count);
}

/**
 * Returns an array of colors interpolated from a color scale.
 * @param colors Array of color stops.
 * @param count Number of colors to generate.
 * @returns Array of interpolated color strings.
 */
export function getScaleColors(colors: string[], count: number): string[] {
  return chroma.scale(colors).colors(count);
}

/**
 * Set alpha for color.
 * @param color The color value
 * @param alpha The alpha [0..1]
 * @returns A color string with alpha
 */
export function alphaColor(color: string, alpha: number): string {
  return chroma(color).alpha(alpha).hex();
}

/**
 * Returns a lighter version of the given color.
 * @param color The base color.
 * @param ratio Optional brighten ratio.
 * @returns The lightened color string.
 */
export function lightenColor(color: string, ratio?: number): string {
  return chroma(color).brighten(ratio).hex();
}

/**
 * Returns a darker version of the given color.
 * @param color The base color.
 * @param ratio Optional darken ratio.
 * @returns The darkened color string.
 */
export function darkenColor(color: string, ratio?: number): string {
  return chroma(color).darken(ratio).hex();
}

/**
 * Returns a faded (semi-transparent) version of the color or array of colors.
 * @param color The color or array of colors.
 * @returns The faded color or array of faded colors.
 */
export function fadeColor(color: string | string[]): string | string[] {
  const fadeFactor = 0.4;
  const fadeSingle = (c: string): string => {
    if (!chroma.valid(c)) {
      return c;
    }
    const alpha = chroma(c).alpha();
    return alpha === 0 ? c : alphaColor(c, alpha * fadeFactor);
  };
  return Array.isArray(color) ? color.map(fadeSingle) : fadeSingle(color);
}

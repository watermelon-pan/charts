import { HighContrastColor } from '~enums';

/**
 * Enum for built-in theme names.
 */
export enum ThemeName {
  Light = 'light',
  Dark = 'dark',
  WindowsHighContrast = 'windows-high-contrast',
}

/**
 * Interface for theme color and style properties.
 */
export interface Theme {
  gridColor: string;
  scrollbarBackgroundColor: string;
  scrollbarThumbBackgroundColor: string;
  legendSelectedBackgroundColor: string;
  legendHoverBackgroundColor: string;
  textColorPrimary: string;
  textColorSecondary: string;
  highlightBackgroundColor: string;
  activeTextColor: string;
  activeBackgroundColor: string;

  inactiveTextColor: string;
  inactiveBackgroundColor: string;

  tooltipTextColor: string;
  tooltipBackgroundColor: string;
  tooltipBorderColor?: string;
}

/**
 * Map of theme names to their theme objects.
 */
export const themes = new Map<ThemeName | string, Theme>([
  [
    ThemeName.Light,
    {
      gridColor: '#e5e5e5',
      scrollbarBackgroundColor: '#f3f3f3',
      scrollbarThumbBackgroundColor: '#dddddd',
      legendSelectedBackgroundColor: '#2b2b2b1a',
      legendHoverBackgroundColor: '#8787871a',
      textColorPrimary: '#000000f2',
      textColorSecondary: '#000000b3',
      highlightBackgroundColor: '#DBD1D133',
      activeTextColor: '#000000',
      activeBackgroundColor: '#7D7F7F',

      inactiveTextColor: '#9d9d9d',
      inactiveBackgroundColor: '#e9ecef',

      tooltipTextColor: '#000000f2',
      tooltipBackgroundColor: '#ededed',
      tooltipBorderColor: '#00000033',
    },
  ],
  [
    ThemeName.Dark,
    {
      gridColor: '#535353',
      scrollbarBackgroundColor: 'transparent',
      scrollbarThumbBackgroundColor: '#ffffff33',
      legendSelectedBackgroundColor: '#f1efef1a',
      legendHoverBackgroundColor: '#e5e3e31a',
      textColorPrimary: '#fffffff2',
      textColorSecondary: '#ffffffb3',
      highlightBackgroundColor: '#C1BEBE33',
      activeTextColor: '#ffffff',
      activeBackgroundColor: '',

      inactiveTextColor: '#8b8b8b',
      inactiveBackgroundColor: '#343a40',

      tooltipTextColor: '#fffffff2',
      tooltipBackgroundColor: '#262626',
      tooltipBorderColor: '#ffffff33',
    },
  ],
  [
    ThemeName.WindowsHighContrast,
    {
      gridColor: '#e5e5e5', //TODO(Jian): use HighContrastColor instead of hard code
      scrollbarBackgroundColor: HighContrastColor.Canvas,
      scrollbarThumbBackgroundColor: HighContrastColor.CanvasText,
      legendSelectedBackgroundColor: '#2b2b2b1a',
      legendHoverBackgroundColor: '#8787871a',
      textColorPrimary: HighContrastColor.CanvasText,
      textColorSecondary: HighContrastColor.CanvasText,
      highlightBackgroundColor: '#DBD1D133',
      activeTextColor: '#000000',
      activeBackgroundColor: '#7D7F7F',

      inactiveTextColor: '#9d9d9d',
      inactiveBackgroundColor: '#e9ecef',

      tooltipTextColor: '#efefef',
      tooltipBackgroundColor: '#000000',
      tooltipBorderColor: '#000000',
    },
  ],
]);

/**
 * The default theme name.
 */
export const defaultTheme = ThemeName.Light;

/**
 * Gets a theme object by its name.
 * @param name The theme name.
 * @returns The theme object, or undefined if not found.
 */
export function getThemeByName(name: string | undefined): Theme | undefined {
  return name ? themes.get(name) : undefined;
}

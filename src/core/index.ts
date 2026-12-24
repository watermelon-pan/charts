import { ChartEventType } from '~enums';
import { settings } from './settings';

export * from './colorsets';
export * from './constants';
export * from './debug';
export * from './http';
export * from './settings';
export * from './themes';
export * from './utils';

/**
 * Changes the current theme and optionally the color set, and dispatches a theme change event.
 * @param name The new theme name.
 * @param defaultColorSet The default color set to use (optional).
 */
export function changeTheme(name: string, defaultColorSet?: string): void {
  settings.set({ theme: name });
  if (defaultColorSet) {
    settings.set({
      colorSet: defaultColorSet,
    });
  }
  document.dispatchEvent(
    new CustomEvent(ChartEventType.ThemeChange, {
      detail: name,
    }),
  );
}

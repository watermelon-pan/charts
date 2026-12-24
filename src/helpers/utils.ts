import 'chartjs-adapter-luxon';
import { cloneDeep, get, isEqual, merge } from 'lodash-es';
import { DateTime } from 'luxon';
import { MarkerStyle, Padding, TRBL } from '~types';
import { CJ, CJLegendItem } from '~types/cj.types';

export function mergeObjects<TObject1>(object1: TObject1): TObject1;
export function mergeObjects<TObject1, TObject2>(object1: TObject1, object2: TObject2): TObject1 & TObject2;
export function mergeObjects<TObject1, TObject2, TObject3>(
  object1: TObject1,
  object2: TObject2,
  object3: TObject3,
): TObject1 & TObject2 & TObject3;
export function mergeObjects<TObject1, TObject2, TObject3, TObject4>(
  object1: TObject1,
  object2: TObject2,
  object3: TObject3,
  object4: TObject4,
): TObject1 & TObject2 & TObject3 & TObject4;
export function mergeObjects(...objects: unknown[]): unknown {
  return merge({}, ...objects);
}

/**
 * Merges objects to the source object.
 * @param source The destination object.
 * @param objs The objects to be merged.
 * @returns the destination object with merged fields.
 */
export function mergeObjectsTo<TSource>(source: TSource, ...objs: unknown[]): TSource {
  return merge(source, ...objs);
}

/**
 * Checks if the value is undefined or null
 * @param param the value to be checked
 * @returns true if the value equals undefined or null, otherwise false
 */
export function isNullOrUndefined(param: unknown): boolean {
  return param === null || typeof param === 'undefined';
}

/**
 * Checks if the object value has no any keys. e.g. {}
 * @param value The object
 * @returns true if `{}`, otherwise false.
 */
export function isEmptyObject(value: unknown): boolean {
  if (value && typeof value === 'object' && Object.keys(value).length === 0) {
    return true;
  }
  return false;
}

/**
 * Pads to array from source array or array item.
 * It will repeat the array item if the length is greater than source array length.
 *
 * @param itemOrSourceArray The array item or source array.
 * @param length The final array length
 * @returns an new array
 */
export function padToArray<TItem>(itemOrSourceArray: TItem | TItem[], length: number): TItem[] {
  if (length < 0 || !itemOrSourceArray || (Array.isArray(itemOrSourceArray) && itemOrSourceArray.length === 0)) {
    return [];
  }
  const tempArray = Array.isArray(itemOrSourceArray) ? itemOrSourceArray : [itemOrSourceArray];
  return Array.from({ length }, (_, index) => tempArray[index % tempArray.length]);
}

/**
 * Creates a deep clone of `value`.
 *
 * @param value The value to clone.
 * @returns the deep cloned value.
 */
export function deepClone<T>(value: T): T {
  return cloneDeep(value);
}

/**
 * Gets a field from an object.
 * @param obj The source object.
 * @param path The path to find.
 * @returns The field in the source object.
 */
export function getFieldFromObject<T>(obj: object, path: string): T {
  return get(obj, path) as T;
}

/**
 * Splits and gets the item by the specified index.
 * @param source The source text,
 * @param separator The separator to split.
 * @param index The index to get.
 * @returns A string or null.
 */
export function splitAndGet(source: string, separator: string, index: number | 'last'): string | null {
  if (!source) {
    return null;
  }

  const items = source.split(separator);
  let indexToGet = index;
  if (indexToGet === 'last') {
    indexToGet = items.length - 1;
  }
  if (indexToGet < items.length) {
    return items[indexToGet];
  }
  return null;
}

/**
 * Checks if the strings of object one and two are consistent.
 * @param obj1 The first object.
 * @param obj2 The second object.
 * @returns true if the string is same, otherwise false.
 */
export function equalsJSONString(obj1: object, obj2: object): boolean {
  return JSON.stringify(obj1) === JSON.stringify(obj2);
}

/**
 * Debounces a function call.
 * @param debounceId The debounce id, it should be only a variable without initialization.
 * @param func The function to be called.
 * @param delay The debounce time in millisecond.
 * @returns The debounce id should be assigned back to the variable.
 */
export function debounce(
  debounceId: ReturnType<typeof setTimeout> | undefined,
  func: () => void,
  delay: number,
): ReturnType<typeof setTimeout> {
  if (debounceId) {
    clearTimeout(debounceId);
  }
  return setTimeout(() => {
    func();
  }, delay);
}

/**
 * Formats the category value.
 * @param input The category value.
 * @param timeFormat the time format.
 * @returns {string} -Returns the formatted category value.
 */
export function formatCategory(input: string | number, timeFormat: string): string {
  const num = Number(input);
  if (isNaN(num)) {
    return String(input);
  }
  let timestamp = num;
  const len = String(Math.floor(num)).length;
  if (len === 10) {
    timestamp = num * 1000;
  } else if (len !== 13) {
    return String(input);
  }
  const dt = DateTime.fromMillis(timestamp);
  if (!dt.isValid) {
    return String(input);
  }
  return dt.toFormat(timeFormat);
}

/**
 * Ensures the padding object has default values for all sides.
 * If a number is provided, it applies the same value to all sides.
 * If an object is provided, any missing values will default to 0.
 *
 * @param {Padding | number} padding - The padding value, either a number or an object.
 * @returns {Padding} A fully defined padding object with values for all sides.
 */
export function fillPadding(padding?: Padding | number): TRBL {
  if (typeof padding === 'number') {
    return { top: padding, right: padding, bottom: padding, left: padding };
  }

  return {
    top: padding?.top ?? 0,
    right: padding?.right ?? 0,
    bottom: padding?.bottom ?? 0,
    left: padding?.left ?? 0,
  };
}

/**
 * Parses a value that can be either an object or a JSON string.
 * This helper ensures consistent handling across different frameworks (React, Angular, Vue, etc.).
 *
 * Useful for web components that need to accept both object properties and JSON string attributes.
 *
 * @param value - Either an object or a JSON string
 * @returns The parsed object, or null if parsing fails or value is null/undefined
 *
 * @example
 * ```typescript
 * // Returns the object as-is
 * parseObjectOrString({a: 1, b: 2}); // {a: 1, b: 2}
 *
 * // Parses JSON string
 * parseObjectOrString('{"a": 1, "b": 2}'); // {a: 1, b: 2}
 *
 * // Returns null for invalid JSON
 * parseObjectOrString('invalid json'); // null
 *
 * // Returns null for null/undefined
 * parseObjectOrString(null); // null
 * ```
 */
export function parseObjectOrString<T>(value: T | string | null | undefined): T | null {
  if (!value) return null;

  // If already an object, return as-is
  if (typeof value === 'object') return value as T;

  // If string, try to parse as JSON
  if (typeof value === 'string') {
    try {
      return JSON.parse(value) as T;
    } catch {
      return null;
    }
  }

  return null;
}

/**
 * Performs a deep comparison to detect property changes.
 * Uses lodash's isEqual for robust and optimized deep equality checking.
 * Handles functions, undefined, arrays, nested objects, dates, regex, and more.
 *
 * This is particularly useful for Lit element property change detection where
 * properties may contain complex objects with callback functions.
 *
 * @param newVal - The new property value
 * @param oldVal - The old property value
 * @returns true if the property has changed, false otherwise
 *
 * @example
 * ```typescript
 * @property({
 *   type: Object,
 *   attribute: false,
 *   hasChanged: hasPropertyChanged,
 * })
 * options?: ChartOptions;
 * ```
 */
export function hasPropertyChanged(newVal: unknown, oldVal: unknown): boolean {
  return !isEqual(newVal, oldVal);
}

/**
 * Sets active elements in the chart and optionally displays tooltip.
 * This function activates specific data points in the chart to highlight them visually.
 *
 * @param cj - The Chart.js instance. If undefined, the function returns early.
 * @param dataIndex - The index of the data point within the dataset. Must be >= 0.
 * @param datasetIndices - Optional. The dataset index(es) to activate. Can be:
 *   - `number`: Single dataset index
 *   - `number[]`: Array of dataset indices
 *   - `undefined`: All datasets will be activated
 * @param hiddenTooltip - Optional. If true, tooltip will not be displayed for active elements.
 * @returns void
 */
export function setActiveElements(
  cj: CJ | undefined,
  dataIndex: number,
  datasetIndices?: number | number[],
  hiddenTooltip?: boolean,
): void {
  if (!cj || dataIndex < 0) {
    return;
  }
  let activeElements: Array<{ datasetIndex: number; index: number }>;

  if (datasetIndices != null) {
    activeElements = Array.isArray(datasetIndices)
      ? datasetIndices.map((di) => ({ datasetIndex: di, index: dataIndex }))
      : [{ datasetIndex: datasetIndices, index: dataIndex }];
  } else {
    activeElements = cj.data.datasets.map((_, datasetIndex) => ({
      datasetIndex,
      index: dataIndex,
    }));
  }

  cj.setActiveElements(activeElements);
  if (hiddenTooltip) {
    return;
  }

  if (cj.tooltip) {
    cj.tooltip.setActiveElements(activeElements, { x: 0, y: 0 });
  }
}

/**
 * Marker styles that render with stroke only (no fill). Setting `lineWidth = 0`
 * on legend labels using these styles would make the icons invisible.
 */
export const strokeOnlyLegendMarkerStyles = new Set<MarkerStyle>(['cross', 'crossRot', 'dash', 'line', 'star']);

/**
 * Applies a marker style to a Chart.js legend label.
 *
 * - For stroke-only marker styles (`cross`, `crossRot`, `dash`, `line`, `star`),
 *   `lineWidth` is preserved so the icon remains visible.
 * - For fill-based marker styles, `lineWidth` is reset to `0` to drop the border.
 * - When `markerStyle === false`, `pointStyle` is set to `false` (Chart.js
 *   skips rendering the point) and `lineWidth` is left untouched.
 */
export function applyLegendMarkerStyle(label: CJLegendItem, markerStyle: MarkerStyle): void {
  label.pointStyle = markerStyle;
  if (markerStyle && !strokeOnlyLegendMarkerStyles.has(markerStyle)) {
    label.lineWidth = 0;
  }
}

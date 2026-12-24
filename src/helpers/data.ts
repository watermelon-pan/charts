/**
 * Converts a two-dimensional array to JSON.
 * @param data Two-dimensional array.
 * @returns JSON array.
 */
export function tableDataToJSON(data: unknown[][]): Record<string, string | number>[] {
  const [columns, ...rows] = data;
  const result: Record<string, string | number>[] = [];
  rows.forEach((row) => {
    const record: Record<string, string | number> = {};
    columns.forEach((column, index) => {
      record[column as string] = row[index] as string | number;
    });
    result.push(record);
  });
  return result;
}

/**
 * Converts JSON to a two-dimensional array.
 * @param data JSON array.
 * @returns Two-dimensional array.
 */
export function jsonToTableData(data: Record<string, string | number>[]): unknown[][] {
  const keys = Object.keys(data[0]);
  const header = keys.map((key) => key);
  const rows = data.map((item) => keys.map((key) => item[key]));
  return [header, ...rows];
}

/**
 * Formats a large number with optional precision and suffixes.
 * @param value The number to format.
 * @param precision Number of decimal digits.
 * @param formats Optional array of format objects with number and suffix.
 * @returns The formatted value as a string.
 */
export function formatNumber(value: number, precision: number, formats?: { number: number; suffix: string }[]): string {
  let result = '';
  const isNegative = value < 0 || Object.is(value, -0);
  const absoluteValue = Math.abs(value);
  if (formats) {
    const sortedFormats = [...formats].sort((a, b) => b.number - a.number);
    const format = sortedFormats.find((format) => absoluteValue >= format.number);
    if (format) {
      const scaledValue = absoluteValue / format.number;
      if (precision > 0) {
        result = `${isNegative ? '-' : ''}${
          Math.round(scaledValue * Math.pow(10, precision)) / Math.pow(10, precision)
        }${format.suffix}`;
      } else {
        result = `${isNegative ? '-' : ''}${Math.round(scaledValue)}${format.suffix}`;
      }
    }
  }

  if (!result) {
    result = new Intl.NumberFormat(undefined, {
      maximumFractionDigits: precision,
    })
      .format(precision > 0 ? Math.round(value * Math.pow(10, precision)) / Math.pow(10, precision) : Math.round(value))
      .toString();
  }

  return result;
}

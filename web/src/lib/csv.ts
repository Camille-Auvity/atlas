export class CsvParseError extends Error {}

export interface ParsedCsv {
  headers: string[];
  rows: number[][];
}

/**
 * Parse a comma-separated text blob into a header row and numeric data rows.
 *
 * Throws `CsvParseError` for an empty file, a row whose column count does
 * not match the header, or any cell that does not parse as a number.
 */
export function parseCsv(text: string): ParsedCsv {
  const lines = text.split("\n").filter((line) => line.length > 0);

  if (lines.length === 0) {
    throw new CsvParseError("CSV is empty");
  }

  const headers = lines[0].split(",");

  const rows = lines.slice(1).map((line) => {
    const cells = line.split(",");
    if (cells.length !== headers.length) {
      throw new CsvParseError(
        `Expected ${headers.length} columns, got ${cells.length}: "${line}"`,
      );
    }
    return cells.map((cell) => {
      const value = Number(cell);
      if (Number.isNaN(value)) {
        throw new CsvParseError(`Non-numeric cell: "${cell}"`);
      }
      return value;
    });
  });

  return { headers, rows };
}

import { tr } from "./i18n";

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

  const rows = lines.slice(1).map((line, lineIndex) => {
    // `lineIndex` is 0-based within the data rows (line 0 of `lines` is the
    // header), so the 1-based line number in the original file is + 2.
    const rowNumber = lineIndex + 2;
    const cells = line.split(",");
    if (cells.length !== headers.length) {
      throw new CsvParseError(
        `Expected ${headers.length} columns, got ${cells.length}: "${line}"`,
      );
    }
    return cells.map((cell, columnIndex) => {
      // `Number("")`/`Number(" ")` is 0 (not NaN), so a missing value would
      // otherwise silently become 0 instead of erroring. Reject it explicitly.
      if (cell.trim() === "") {
        throw new CsvParseError(
          tr(
            `Cellule vide ou non numérique à la ligne ${rowNumber}, colonne "${headers[columnIndex]}"`,
            `Empty or non-numeric cell at line ${rowNumber}, column "${headers[columnIndex]}"`,
          ),
        );
      }
      const value = Number(cell);
      // Catches NaN (non-numeric text) as well as non-finite values like
      // Infinity/-Infinity (`Number("Infinity")`) or overflow (`Number("1e999")`),
      // which would otherwise parse "successfully" and crash later, deep in
      // the Python engine, with a confusing error.
      if (!Number.isFinite(value)) {
        throw new CsvParseError(
          tr(
            `Cellule vide ou non numérique à la ligne ${rowNumber}, colonne "${headers[columnIndex]}": "${cell}"`,
            `Empty or non-numeric cell at line ${rowNumber}, column "${headers[columnIndex]}": "${cell}"`,
          ),
        );
      }
      return value;
    });
  });

  return { headers, rows };
}

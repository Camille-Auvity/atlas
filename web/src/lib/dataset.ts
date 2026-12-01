import { parseCsv, CsvParseError, type ParsedCsv } from "./csv";

export interface Dataset {
  featureNames: string[];
  X: number[][];
  y: number[];
}

/**
 * Split a parsed CSV into a `Dataset`, treating `targetColumn` as `y` and
 * every other column as a feature in `X`.
 *
 * Throws `CsvParseError` if `targetColumn` is not among `parsed.headers`,
 * or if there are fewer than 2 data rows.
 */
export function datasetFromCsv(parsed: ParsedCsv, targetColumn: string): Dataset {
  const targetIndex = parsed.headers.indexOf(targetColumn);
  if (targetIndex === -1) {
    throw new CsvParseError(`Unknown target column: "${targetColumn}"`);
  }
  if (parsed.rows.length < 2) {
    throw new CsvParseError("Dataset must have at least 2 rows");
  }

  const featureNames = parsed.headers.filter((_, i) => i !== targetIndex);
  const X = parsed.rows.map((row) => row.filter((_, i) => i !== targetIndex));
  const y = parsed.rows.map((row) => row[targetIndex]);

  return { featureNames, X, y };
}

/** Fetch the bundled diabetes CSV and parse it, treating `target` as `y`. */
export async function loadDiabetesDataset(): Promise<Dataset> {
  const response = await fetch("/data/diabetes.csv");
  const text = await response.text();
  const parsed = parseCsv(text);
  return datasetFromCsv(parsed, "target");
}

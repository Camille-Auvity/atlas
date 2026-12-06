import { parseCsv, CsvParseError, type ParsedCsv } from "./csv";
import { tr } from "./i18n";

export interface Dataset {
  featureNames: string[];
  X: number[][];
  y: number[];
}

// Rough size cap for an imported CSV: large files silently stall the
// in-flight computation with no feedback (Finding I3), so reject them
// upfront with a clear message instead of letting them through.
const MAX_ROWS = 2000;
const MAX_COLUMNS = 50;

/**
 * Split a parsed CSV into a `Dataset`, treating `targetColumn` as `y` and
 * every other column as a feature in `X`.
 *
 * Throws `CsvParseError` if `targetColumn` is not among `parsed.headers`,
 * if there are fewer than 2 data rows, or if the CSV exceeds the size cap
 * (roughly 2000 rows / 50 columns).
 */
export function datasetFromCsv(parsed: ParsedCsv, targetColumn: string): Dataset {
  if (parsed.rows.length > MAX_ROWS || parsed.headers.length > MAX_COLUMNS) {
    throw new CsvParseError(
      tr(`Fichier trop volumineux (max ${MAX_ROWS} lignes, ${MAX_COLUMNS} colonnes)`, `File too large (max ${MAX_ROWS} rows, ${MAX_COLUMNS} columns)`),
    );
  }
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
  const response = await fetch(`${import.meta.env.BASE_URL}data/diabetes.csv`);
  // `response.ok` alone isn't enough: Vite's dev server answers a missing
  // static asset with a 200 and its `index.html` fallback body (SPA
  // fallback), not a 404 — so also reject an HTML body where a CSV is
  // expected, or it would otherwise flow into parseCsv as a confusing
  // "Non-numeric cell" error instead of a clear one.
  const contentType = response.headers.get("content-type") ?? "";
  if (!response.ok || contentType.includes("html")) {
    throw new CsvParseError(tr("diabetes.csv introuvable — lancer scripts/export_diabetes.py", "diabetes.csv not found — run scripts/export_diabetes.py"));
  }
  const text = await response.text();
  const parsed = parseCsv(text);
  return datasetFromCsv(parsed, "target");
}

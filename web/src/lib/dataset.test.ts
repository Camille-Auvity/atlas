import { describe, it, expect, vi, beforeEach } from "vitest";
import { datasetFromCsv, loadDiabetesDataset } from "./dataset";
import { parseCsv, CsvParseError } from "./csv";

describe("datasetFromCsv", () => {
  it("splits the target column out of X", () => {
    const parsed = parseCsv("a,b,target\n1,2,3\n4,5,6\n");
    const dataset = datasetFromCsv(parsed, "target");
    expect(dataset.featureNames).toEqual(["a", "b"]);
    expect(dataset.X).toEqual([[1, 2], [4, 5]]);
    expect(dataset.y).toEqual([3, 6]);
  });

  it("rejects an unknown target column", () => {
    const parsed = parseCsv("a,b\n1,2\n");
    expect(() => datasetFromCsv(parsed, "missing")).toThrow(CsvParseError);
  });

  it("rejects a file with fewer than 2 rows", () => {
    const parsed = parseCsv("a,target\n1,2\n");
    expect(() => datasetFromCsv(parsed, "target")).toThrow(CsvParseError);
  });
});

describe("loadDiabetesDataset", () => {
  beforeEach(() => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      headers: { get: () => "text/csv" },
      text: () => Promise.resolve("a,b,target\n1,2,3\n4,5,6\n"),
    });
  });

  it("fetches and parses the bundled CSV", async () => {
    const dataset = await loadDiabetesDataset();
    expect(dataset.featureNames).toEqual(["a", "b"]);
    expect(dataset.y).toEqual([3, 6]);
  });
});

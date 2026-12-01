import { describe, it, expect } from "vitest";
import { parseCsv, CsvParseError } from "./csv";

describe("parseCsv", () => {
  it("parses headers and numeric rows", () => {
    const result = parseCsv("a,b,target\n1,2,3\n4,5,6\n");
    expect(result.headers).toEqual(["a", "b", "target"]);
    expect(result.rows).toEqual([[1, 2, 3], [4, 5, 6]]);
  });

  it("rejects an empty file", () => {
    expect(() => parseCsv("")).toThrow(CsvParseError);
  });

  it("rejects a row with the wrong column count", () => {
    expect(() => parseCsv("a,b\n1,2\n3\n")).toThrow(CsvParseError);
  });

  it("rejects a non-numeric cell", () => {
    expect(() => parseCsv("a,b\n1,oops\n")).toThrow(CsvParseError);
  });

  it("rejects an empty cell", () => {
    expect(() => parseCsv("a,b\n1,\n")).toThrow(CsvParseError);
  });

  it("rejects a non-finite cell (Infinity / 1e999)", () => {
    expect(() => parseCsv("a,b\n1,Infinity\n")).toThrow(CsvParseError);
    expect(() => parseCsv("a,b\n1,1e999\n")).toThrow(CsvParseError);
  });
});

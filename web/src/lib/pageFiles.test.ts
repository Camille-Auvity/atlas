// @vitest-environment node
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "vite";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { pageFiles } from "../../pageFiles";
import { FICHES } from "./catalog";
import { PAGE_PATHS } from "./paths";

describe("direct links on a static host", () => {
  // GitHub Pages answers /atlas/k-means with k-means.html; without that file the status is 404.
  const root = mkdtempSync(join(tmpdir(), "atlas-pages-"));
  const built = (file: string) => readFileSync(join(root, "dist", file), "utf8");

  beforeAll(async () => {
    writeFileSync(join(root, "index.html"), '<!doctype html><div id="root"></div><script type="module" src="/main.js"></script>');
    writeFileSync(join(root, "main.js"), "document.title = 'x';");
    await build({ configFile: false, root, base: "/atlas/", logLevel: "silent", plugins: [pageFiles(["/k-means", "/acp"])] });
  }, 30000);
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  test("each page gets a copy of the built index, with its hashed script", () => {
    expect(built("index.html")).toMatch(/\/atlas\/assets\/index-.+\.js/);
    expect(built("k-means.html")).toBe(built("index.html"));
    expect(built("acp.html")).toBe(built("index.html"));
  });

  test("every card of the gallery is among the pages that get a file", () => {
    const linked = FICHES.flatMap((f) => (f.status === "bientot" ? [] : [f.to]));
    expect(linked.filter((to) => !(PAGE_PATHS as readonly string[]).includes(to))).toEqual([]);
  });
});

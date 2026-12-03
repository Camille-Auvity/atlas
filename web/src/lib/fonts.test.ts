// @vitest-environment node
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";

const css = readFileSync("src/index.css", "utf8");
const faces = [...css.matchAll(/@font-face \{ font-family: "([^"]+)";[^}]*?url\("\/fonts\/([^"]+)"\)/g)].map(([, family, file]) => ({ family, file }));

describe("fonts", () => {
  test("the running text is set in the rounded face, in both latin ranges", () => {
    expect(css).toMatch(/--body: "Figtree",/);
    expect(faces.filter((f) => f.family === "Figtree")).toHaveLength(2);
  });

  // The site is served without any outside request: a missing file would silently fall back to a system font.
  test("every font the stylesheet asks for is shipped with the site", () => {
    expect(faces.length).toBeGreaterThan(0);
    expect(faces.filter((f) => !existsSync(`public/fonts/${f.file}`))).toEqual([]);
  });
});

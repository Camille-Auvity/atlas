import { describe, expect, test } from "vitest";
import { detect, LANG, tr } from "./i18n";

describe("which language a visitor gets", () => {
  test("a choice already made wins over the browser", () => {
    expect(detect("en", ["fr-FR"])).toBe("en");
    expect(detect("fr", ["en-US"])).toBe("fr");
  });

  test("with no choice, a browser that asks for French gets French and any other gets English", () => {
    expect(detect(null, ["fr-FR", "en"])).toBe("fr");
    expect(detect(null, ["fr"])).toBe("fr");
    expect(detect(null, ["en-GB", "fr"])).toBe("en");
    expect(detect(null, ["es-ES"])).toBe("en");
  });

  test("an unknown choice is ignored, and a browser that says nothing gets French", () => {
    expect(detect("de", ["fr"])).toBe("fr");
    expect(detect("de", ["es"])).toBe("en");
    expect(detect(null, [])).toBe("fr");
    expect(detect(null, [undefined])).toBe("fr");
  });
});

describe("a text in two languages", () => {
  test("the tests run in French, which the setup file chooses", () => {
    expect(LANG).toBe("fr");
    expect(tr("bonjour", "hello")).toBe("bonjour");
  });
});

import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter, useLocation, useNavigationType } from "react-router-dom";
import { describe, expect, test } from "vitest";
import { FICHES, territoryPath, THEME_SLUGS, themeOfSlug, THEMES } from "./catalog";
import { atLevel, found, readLevel } from "./filters";
import { useFilters } from "./useFilters";

describe("the address of a territory", () => {
  test("each theme has its own, which leads back to it", () => {
    expect(territoryPath("Réseaux")).toBe("/carte/reseaux");
    expect(territoryPath("Non supervisé")).toBe("/carte/non-supervise");
    expect(new Set(Object.values(THEME_SLUGS)).size).toBe(THEMES.length);
    for (const theme of THEMES) {
      expect(THEME_SLUGS[theme]).toMatch(/^[a-z-]+$/);
      expect(themeOfSlug(THEME_SLUGS[theme])).toBe(theme);
    }
  });

  test("an unknown or missing slug names no theme", () => {
    expect(themeOfSlug("xyz")).toBeUndefined();
    expect(themeOfSlug(undefined)).toBeUndefined();
    expect(themeOfSlug("Réseaux")).toBeUndefined();
  });
});

describe("search and level", () => {
  test("a level that is not one of the three is no filter", () => {
    expect(readLevel("Avancé")).toBe("Avancé");
    expect(readLevel("nimporte")).toBe("Tous niveaux");
    expect(readLevel(null)).toBe("Tous niveaux");
  });

  test("a level keeps its fiches only, no filter keeps all", () => {
    expect(atLevel("Tous niveaux")).toEqual(FICHES);
    const hard = atLevel("Avancé");
    expect(hard.length).toBeGreaterThan(0);
    expect(hard.every((f) => f.level === "Avancé")).toBe(true);
    expect(hard).toHaveLength(FICHES.filter((f) => f.level === "Avancé").length);
  });

  test("a search ignores accents and case, and looks through every level", () => {
    expect(found("foret").map((f) => f.name)).toEqual(["Forêt aléatoire"]);
    expect(found("FORÊT").map((f) => f.name)).toEqual(["Forêt aléatoire"]);
    expect(found("lasso").map((f) => f.name)).toContain("LASSO (L1)");
    expect(found("kmeans")).toEqual([]);
  });

  test("a search of spaces only finds nothing to list", () => {
    expect(found("")).toEqual([]);
    expect(found("   ")).toEqual([]);
  });
});

describe("the filters kept in the address", () => {
  const at = (path: string) => renderHook(() => ({ filters: useFilters(), location: useLocation(), moved: useNavigationType() }), {
    wrapper: ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>,
  });

  test("they are read from it, a wrong level being ignored", () => {
    expect(at("/fiches?q=arbre&niveau=nimporte").result.current.filters).toMatchObject({ query: "arbre", level: "Tous niveaux" });
    expect(at("/fiches?niveau=Avanc%C3%A9").result.current.filters).toMatchObject({ query: "", level: "Avancé" });
  });

  test("without any, links carry nothing", () => {
    expect(at("/fiches").result.current.filters.suffix).toBe("");
    expect(at("/fiches?niveau=nimporte").result.current.filters.suffix).toBe("");
  });

  test("writing them replaces the address rather than adding to the history, and links carry them on", () => {
    const view = at("/fiches");
    act(() => view.result.current.filters.setQuery("forêt"));
    act(() => view.result.current.filters.setLevel("Débutant"));
    const { filters, location, moved } = view.result.current;
    expect(moved).toBe("REPLACE");
    expect(new URLSearchParams(location.search).get("q")).toBe("forêt");
    expect(new URLSearchParams(location.search).get("niveau")).toBe("Débutant");
    expect(filters.suffix).toBe(location.search);
    act(() => view.result.current.filters.setQuery(""));
    act(() => view.result.current.filters.setLevel("Tous niveaux"));
    expect(view.result.current.location.search).toBe("");
    expect(view.result.current.filters.suffix).toBe("");
  });
});

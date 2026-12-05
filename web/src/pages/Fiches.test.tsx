import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test, vi } from "vitest";
import { FICHES, THEMES, type Theme } from "../lib/catalog";
import { REST } from "../lib/usePreviewed";
import Fiches from "./Fiches";

const open = (path = "/fiches") => render(<MemoryRouter initialEntries={[path]}><Fiches /></MemoryRouter>);
const narrow = (matches: boolean) =>
  vi.stubGlobal("matchMedia", (query: string) => ({ matches, media: query, addEventListener: () => {}, removeEventListener: () => {} }));
const of = (theme: Theme) => FICHES.filter((f) => f.theme === theme);
const advanced = (theme?: Theme) => FICHES.filter((f) => f.level === "Avancé" && (!theme || f.theme === theme));
const map = () => screen.getByRole("group", { name: "Carte des fiches, rangées par territoire" });
const territory = (theme: Theme, count = of(theme).length) =>
  screen.getByRole("link", { name: `Territoire ${theme}, ${count} fiche${count > 1 ? "s" : ""}` });
const choose = (user: ReturnType<typeof userEvent.setup>, level: string) =>
  user.click(within(screen.getByRole("group", { name: "Filtrer par niveau" })).getByRole("button", { name: level }));
const preview = () => document.querySelector<HTMLElement>(".preview")!;
/** Longer than the pointer has to rest on a place before it takes over the preview. */
const rest = () => act(() => new Promise((done) => setTimeout(done, REST * 2)));
const ADVANCED = "niveau=Avanc%C3%A9";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("the map seen from afar", () => {
  test("each theme is one territory, and one link into it", () => {
    open();
    expect(within(map()).getAllByRole("link")).toHaveLength(THEMES.length);
    expect(territory("Réseaux")).toHaveAttribute("href", "/carte/reseaux");
  });

  test("a territory holds one point per fiche", () => {
    open();
    expect(territory("Réseaux").querySelectorAll(".spot")).toHaveLength(of("Réseaux").length);
    expect(map().querySelectorAll(".spot")).toHaveLength(FICHES.length);
  });

  test("pointing at a territory lists its fiches, each one click away, and the list stays", async () => {
    open();
    expect(screen.getByText(/Posez le curseur sur un territoire/)).toBeInTheDocument();
    const user = userEvent.setup();
    await user.hover(territory("Réseaux"));
    await user.unhover(territory("Réseaux"));
    expect(within(preview()).getByRole("heading", { name: "Réseaux" })).toBeInTheDocument();
    expect(within(preview()).getAllByRole("link")).toHaveLength(of("Réseaux").length);
    expect(within(preview()).getByRole("link", { name: "Perceptron" })).toHaveAttribute("href", "/perceptron");
  });

  test("a territory crossed on the way down to the list does not take it over", async () => {
    open();
    const user = userEvent.setup();
    await user.hover(territory("Fondations"));
    await user.hover(territory("Non supervisé"));
    await user.hover(preview());
    await rest();
    expect(within(preview()).getByRole("heading", { name: "Fondations" })).toBeInTheDocument();
  });

  test("a pointer that rests on another territory brings up its list", async () => {
    open();
    const user = userEvent.setup();
    await user.hover(territory("Fondations"));
    await user.hover(territory("Non supervisé"));
    expect(await within(preview()).findByRole("heading", { name: "Non supervisé" })).toBeInTheDocument();
  });

  test("every fiche is within reach of one of the previews", async () => {
    open();
    const user = userEvent.setup();
    const reached: string[] = [];
    for (const theme of THEMES) {
      await user.hover(territory(theme));
      await within(preview()).findByRole("heading", { name: theme });
      reached.push(...within(preview()).getAllByRole("link").map((a) => a.getAttribute("href")!));
    }
    expect(reached.sort()).toEqual(FICHES.flatMap((f) => (f.status === "bientot" ? [] : [f.to])).sort());
  });

  test("from the keyboard, the down arrow enters the list and Escape comes back", async () => {
    open();
    const user = userEvent.setup();
    territory("Arbres").focus();
    expect(await screen.findByRole("heading", { name: "Arbres" })).toBeInTheDocument();
    await user.keyboard("{ArrowDown}");
    expect(within(preview()).getByRole("link", { name: of("Arbres")[0].name })).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(territory("Arbres")).toHaveFocus();
  });

  test("a level changes the numbers, quiets the other points and follows into a territory", async () => {
    open();
    await choose(userEvent.setup(), "Avancé");
    expect(screen.getByText(`${advanced().length} fiches sur ${FICHES.length}`)).toBeInTheDocument();
    expect(map().querySelectorAll(".spot.off")).toHaveLength(FICHES.length - advanced().length);
    const kept = advanced("Réseaux").length;
    expect(territory("Réseaux", kept)).toHaveAttribute("href", `/carte/reseaux?${ADVANCED}`);
  });

  test("a level that empties a territory leaves it open to enter, and the preview says so", async () => {
    open(`/fiches?${ADVANCED}`);
    await userEvent.setup().hover(territory("Fondations", 0));
    expect(territory("Fondations", 0)).toHaveAttribute("href", `/carte/fondations?${ADVANCED}`);
    expect(within(preview()).getByText("Aucune fiche de ce niveau dans ce territoire.")).toBeInTheDocument();
  });

  test("the preview lists only what the level keeps", async () => {
    open();
    const user = userEvent.setup();
    await user.hover(territory("Réseaux"));
    await choose(user, "Avancé");
    expect(within(preview()).getAllByRole("link")).toHaveLength(advanced("Réseaux").length);
  });

  test("the search finds a fiche whatever the level, and leaves the numbers of the map alone", async () => {
    open();
    const user = userEvent.setup();
    await choose(user, "Avancé");
    await user.type(screen.getByRole("searchbox", { name: "Chercher une méthode" }), "lasso");
    expect(within(screen.getByRole("list", { name: "Fiches trouvées" })).getByRole("link", { name: "LASSO (L1) · Intermédiaire" })).toBeInTheDocument();
    expect(screen.getByText(`${advanced().length} fiches sur ${FICHES.length}`)).toBeInTheDocument();
    expect(territory("Pénalisation", advanced("Pénalisation").length)).toBeInTheDocument();
  });

  test("themes are no longer filtered by buttons: the territories do that", () => {
    open();
    expect(screen.queryByRole("group", { name: "Filtrer par thème" })).not.toBeInTheDocument();
  });

  test("the key explains the dashed route and the rings", () => {
    open();
    expect(screen.getByText(/d’un territoire au suivant/)).toBeInTheDocument();
    expect(screen.getByText(/Un anneau de plus à chaque niveau/)).toBeInTheDocument();
  });
});

describe("the territories on a narrow screen", () => {
  test("they are a list read downwards, without a map", () => {
    narrow(true);
    open();
    expect(screen.queryByRole("group", { name: /Carte des fiches/ })).not.toBeInTheDocument();
    const list = screen.getByRole("list", { name: "Territoires" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(THEMES.length);
    expect(within(list).getByRole("link", { name: `Réseaux, ${of("Réseaux").length} fiches` })).toHaveAttribute("href", "/carte/reseaux");
  });

  test("a level changes their numbers and goes with the visitor", () => {
    narrow(true);
    open(`/fiches?${ADVANCED}`);
    expect(screen.getByRole("link", { name: "Fondations, 0 fiche" })).toHaveAttribute("href", `/carte/fondations?${ADVANCED}`);
  });
});

import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test } from "vitest";
import { FICHES } from "../../lib/catalog";
import { place } from "../../lib/territory";
import Lasso from "../../pages/Lasso";
import LinearRegression from "../../pages/LinearRegression";
import ModelLab from "../../pages/ModelLab";
import TrainTest from "../../pages/TrainTest";

const open = (page: React.JSX.Element) => render(<MemoryRouter>{page}</MemoryRouter>);

describe("the place of a fiche on the map, in its header", () => {
  test("the other fiches of the theme are points to go to, the current one is marked", () => {
    open(<Lasso />);
    const theme = screen.getByRole("navigation", { name: "Fiches du thème Pénalisation" });
    expect(within(theme).getByRole("link", { name: "Ridge (L2)" })).toHaveAttribute("href", "/ridge");
    expect(within(theme).getByRole("link", { name: "Elastic Net" })).toHaveAttribute("href", "/elastic-net");
    expect(within(theme).queryByRole("link", { name: "LASSO (L1)" })).not.toBeInTheDocument();
    expect(theme.querySelector("[aria-current='page'] title")).toHaveTextContent("LASSO (L1)");
  });

  test("the fiches before and after on the route are one click away, even across themes", () => {
    open(<LinearRegression />);
    expect(screen.getByRole("link", { name: /Avant : Fonctions de perte/ })).toHaveAttribute("href", "/fonctions-de-perte");
    expect(screen.getByRole("link", { name: /Après : Régression polynomiale et splines/ })).toHaveAttribute("href", "/regression-polynomiale");
  });

  test("the first fiche has no way back", () => {
    open(<ModelLab />);
    expect(screen.queryByRole("link", { name: /^Avant/ })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Après : Train \/ test/ })).toHaveAttribute("href", "/train-test");
  });

  test("train / test comes right after it", () => {
    open(<TrainTest />);
    expect(screen.getByRole("link", { name: /Avant : Qu’est-ce qu’un modèle/ })).toHaveAttribute("href", "/qu-est-ce-qu-un-modele");
    expect(screen.getByRole("link", { name: /Après : Biais et variance/ })).toBeInTheDocument();
  });

  test("the miniature is the territory seen up close: one point per fiche, at the same place", () => {
    open(<Lasso />);
    const theme = screen.getByRole("navigation", { name: "Fiches du thème Pénalisation" });
    const points = [...theme.querySelectorAll("circle.point")].map((c) => [Number(c.getAttribute("cx")), Number(c.getAttribute("cy"))]);
    expect(points).toEqual(place(FICHES.filter((f) => f.theme === "Pénalisation").length));
  });

  test("the theme in the path above the title leads to its territory", () => {
    open(<Lasso />);
    expect(screen.getByRole("link", { name: "Pénalisation" })).toHaveAttribute("href", "/carte/penalisation");
    expect(screen.getByRole("link", { name: "Les fiches" })).toHaveAttribute("href", "/fiches");
  });
});

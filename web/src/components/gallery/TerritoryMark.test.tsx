import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test } from "vitest";
import Lasso from "../../pages/Lasso";
import LinearRegression from "../../pages/LinearRegression";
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
    expect(screen.getByRole("link", { name: /Avant : k plus proches voisins/ })).toHaveAttribute("href", "/k-plus-proches-voisins");
    expect(screen.getByRole("link", { name: /Après : Régression logistique/ })).toHaveAttribute("href", "/regression-logistique");
  });

  test("the first fiche has no way back", () => {
    open(<TrainTest />);
    expect(screen.queryByRole("link", { name: /^Avant/ })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Après : Biais et variance/ })).toBeInTheDocument();
  });
});

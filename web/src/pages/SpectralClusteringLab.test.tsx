import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test } from "vitest";
import SpectralClustering from "./SpectralClustering";

afterEach(cleanup);

const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><SpectralClustering /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const slide = (name: string, value: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(value) } });
const number = (text: string) => Number(text.replace(/\s*%$/, "").replace(",", ".").replace("−", "-"));
const result = () => within(screen.getByRole("region", { name: "Résultat" }));
const NEIGHBOURS = "Combien de voisins ?";
const GROUPS = "Combien de groupes demander ?";
// The numbers of neighbours the slider walks: 3, 5, 8, 10, 15, 25, 40.
const AT = { 3: 0, 5: 1, 8: 2, 10: 3, 15: 4, 25: 5, 40: 6 } as const;

describe("spectral clustering: the workshop", () => {
  test("it opens on the graph of the disk and the ring: two pieces, no bridge", () => {
    open();
    expect(stat("Morceaux du graphe")).toBe("2");
    expect(stat("Groupes réels")).toBe("2");
    expect(stat("Poids qui relie deux groupes")).toBe("0,0 %");
    expect(result().getByText(/^Avec 10 voisins, le graphe forme exactement 2 morceaux/)).toBeInTheDocument();
  });

  test("with 3 neighbours the graph falls to crumbs, with 40 it is linked across the groups", () => {
    open();
    slide(NEIGHBOURS, AT[3]);
    expect(stat("Morceaux du graphe")).toBe("12");
    expect(result().getByText(/le graphe se défait en 12 morceaux, pour 2 groupes/)).toBeInTheDocument();
    slide(NEIGHBOURS, AT[40]);
    expect(stat("Morceaux du graphe")).toBe("1");
    expect(number(stat("Poids qui relie deux groupes"))).toBeCloseTo(4.4, 1);
    expect(result().getByText(/ces ponts commencent à mêler les groupes/)).toBeInTheDocument();
    expect(document.querySelectorAll("line.bridge").length).toBeGreaterThan(0);
  });

  test("the graph draws its links, and bridges only when there are some", () => {
    open();
    expect(document.querySelectorAll("line.link").length).toBeGreaterThan(300);
    expect(document.querySelectorAll("line.bridge")).toHaveLength(0);
  });

  test("the eigenvalues: two almost null for two groups, three for three balls", async () => {
    open();
    await press("Les valeurs propres");
    expect(stat("Valeurs propres presque nulles")).toBe("2");
    expect(document.querySelectorAll(".bar.near")).toHaveLength(2);
    await userEvent.setup().click(screen.getByRole("button", { name: "trois boules" }));
    expect(stat("Valeurs propres presque nulles")).toBe("3");
    expect(stat("Groupes suggérés par le plus grand saut")).toBe("3");
    expect(result().getByText(/et le plus grand saut vient juste après : 3 groupes/)).toBeInTheDocument();
  });

  test("on thin curved groups the jump of the eigenvalues does not count them", async () => {
    open();
    await press("Les valeurs propres");
    expect(result().getByText(/autant que de groupes \(2\).*il ne suffit pas à compter/)).toBeInTheDocument();
    expect(number(stat("Groupes suggérés par le plus grand saut"))).toBeGreaterThan(2);
  });

  test("the groups: spectral clustering finds the disk and the ring, k-means about two thirds", async () => {
    open();
    await press("Les groupes");
    expect(stat("Clustering spectral")).toBe("100 %");
    expect(stat("k-means sur les points")).toBe("63 %");
    expect(result().getByText(/^Le graphe retrouve 100 % des points, k-means 63 %/)).toBeInTheDocument();
    expect(number(stat("Coupe normalisée : spectral, k-means").split(" ; ")[0])).toBeLessThan(0.001);
  });

  test("on balls, k-means is enough", async () => {
    open();
    await press("Les groupes");
    await userEvent.setup().click(screen.getByRole("button", { name: "trois boules" }));
    expect(result().getByText(/^Les deux retrouvent presque tout.*k-means suffit/)).toBeInTheDocument();
  });

  test("asking for another number of groups spoils the score, whatever the method", async () => {
    open();
    await press("Les groupes");
    await userEvent.setup().click(screen.getByRole("button", { name: "trois boules" }));
    slide(GROUPS, 0);
    expect(number(stat("Clustering spectral"))).toBeLessThan(70);
    expect(result().getByText(/^On demande 2 groupes pour 3 réels/)).toBeInTheDocument();
  });

  test("too few or too many neighbours spoil the disk and the ring", async () => {
    open();
    await press("Les groupes");
    slide(NEIGHBOURS, AT[3]);
    expect(number(stat("Clustering spectral"))).toBeLessThan(65);
    expect(result().getByText(/avec 3 voisins le graphe se défait en 12 morceaux/)).toBeInTheDocument();
    slide(NEIGHBOURS, AT[40]);
    expect(number(stat("Clustering spectral"))).toBeLessThan(65);
    expect(result().getByText(/avec 40 voisins, des liens traversent/)).toBeInTheDocument();
  });
});

describe("spectral clustering: the challenges", () => {
  test("a graph in crumbs and a graph that links everything are each repaired by the number of neighbours", async () => {
    open("/?moment=casser");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    slide(NEIGHBOURS, AT[10]);
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

    await press("Un graphe qui relie tout");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    slide(NEIGHBOURS, AT[10]);
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
    slide(NEIGHBOURS, AT[25]);
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  });

  test("asking for three groups repairs the count, four does not", async () => {
    open("/?moment=casser");
    await press("Deux groupes au lieu de trois");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    slide(GROUPS, 1);
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
    slide(GROUPS, 2);
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  });

  test("the memo points to k-means, UMAP and DBSCAN", () => {
    open("/?moment=memo");
    const seeAlso = screen.getByRole("heading", { name: "Voir aussi" }).closest("section")!;
    expect(within(seeAlso).getByRole("link", { name: "k-means" })).toHaveAttribute("href", "/k-means");
    expect(within(seeAlso).getByRole("link", { name: "UMAP" })).toHaveAttribute("href", "/umap");
    expect(within(seeAlso).getByRole("link", { name: "DBSCAN" })).toHaveAttribute("href", "/dbscan");
  });
});

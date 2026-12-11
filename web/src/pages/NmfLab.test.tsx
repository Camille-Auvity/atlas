import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test } from "vitest";
import Nmf from "./Nmf";

afterEach(cleanup);

const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><Nmf /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const slide = (name: string, value: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(value) } });
const number = (text: string) => Number(text.replace(/\s*%$/, "").replace(",", ".").replace("−", "-"));
const result = () => within(screen.getByRole("region", { name: "Résultat" }));
const COMPONENTS = "Combien de composantes ?";
const UPDATES = "Combien de mises à jour ?";
const HEADLINE = "Composantes lisibles";
// The sliders walk 1 to 8 components (index = count − 1), and 0, 2, 5, 10, 20, 50, 300 updates.
const AT = { updates: { 0: 0, 2: 1, 10: 3, 20: 4, 50: 5, 300: 6 } as const };

describe("NMF: the workshop", () => {
  test("it opens on four components after 50 updates: the four bars, each read cleanly", () => {
    open();
    expect(stat(HEADLINE)).toBe("100 %");
    expect(stat("Barres retrouvées")).toBe("100 %");
    expect(stat("Erreur de reconstruction")).toBe("0,065");
    expect(stat("Barres réelles")).toBe("4");
    expect(result().getByText(/^Chaque composante est une barre, lue proprement/)).toBeInTheDocument();
    // Four parts, then four images and the same four rebuilt.
    const tiles = (name: string) => screen.getByRole("img", { name }).querySelectorAll("g.tile").length;
    expect([tiles("Les parties que trouve NMF"), tiles("Quatre images de la table"), tiles("Les mêmes images, reconstruites")]).toEqual([4, 4, 4]);
  });

  test("before any update the components are blotches; after 2 they are not yet bars", () => {
    open();
    slide(UPDATES, AT.updates[0]);
    expect(stat(HEADLINE)).toBe("0 %");
    expect(result().getByText(/^Aucune mise à jour encore/)).toBeInTheDocument();
    slide(UPDATES, AT.updates[2]);
    expect(number(stat("Erreur de reconstruction"))).toBeCloseTo(0.532, 3);
    expect(result().getByText(/^Après 2 mises à jour, 0 % des composantes sont une barre lisible/)).toBeInTheDocument();
  });

  test("too few components mix the bars, too many copy them", () => {
    open();
    slide(COMPONENTS, 1);
    expect(result().getByText(/^2 composantes pour 4 parties : chacune doit en mêler plusieurs, 0 % des parties/)).toBeInTheDocument();
    slide(COMPONENTS, 7);
    expect(stat(HEADLINE)).toBe("50 %");
    expect(stat("Barres retrouvées")).toBe("100 %");
    expect(result().getByText(/^50 % des composantes seulement sont une barre : avec 8 pour 4 parties/)).toBeInTheDocument();
  });

  test("PCA rebuilds a hair better, with a third of its weight negative and no part to read", async () => {
    open();
    await press("NMF ou PCA");
    expect(stat("Poids négatif des composantes de PCA")).toBe("34 %");
    expect(stat("Erreur : NMF, PCA")).toBe("0,062 ; 0,060");
    expect(stat("Composantes lisibles : NMF")).toBe("100 %");
    expect(stat("Composantes lisibles : PCA")).toBe("0 %");
    expect(result().getByText(/^PCA reconstruit un peu mieux \(0,060 contre 0,062\), c’est son rôle, mais 34 %/)).toBeInTheDocument();
    // Four parts of NMF above four components of PCA.
    expect(screen.getByRole("img", { name: "Les parties de NMF" }).querySelectorAll("g.tile")).toHaveLength(4);
    expect(screen.getByRole("img", { name: "Les composantes de PCA" }).querySelectorAll("g.tile")).toHaveLength(4);
  });

  test("the error curve falls to four components and then hardly moves", async () => {
    open();
    await press("Combien de composantes");
    expect(stat("Erreur de reconstruction")).toBe("0,062");
    expect(result().getByText(/^Passer à 4 composantes fait chuter l’erreur de 0,280 à 0,062/)).toBeInTheDocument();
    slide(COMPONENTS, 0);
    expect(result().getByText(/^Une composante : l’erreur est de 0,532/)).toBeInTheDocument();
    slide(COMPONENTS, 7);
    expect(result().getByText(/^L’erreur ne baisse presque plus \(0,060 puis 0,059\)/)).toBeInTheDocument();
    expect(stat("Erreur de PCA, au même nombre")).toBe("0,052");
    expect(document.querySelector("polyline.nmf-line")).not.toBeNull();
    expect(document.querySelector("polyline.pca-line")).not.toBeNull();
  });
});

describe("NMF: the challenges", () => {
  test("too few components are repaired by four, and so are more", () => {
    open("/?moment=casser");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    slide(COMPONENTS, 2);
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    slide(COMPONENTS, 3);
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
    slide(COMPONENTS, 7);
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("too many components are repaired by exactly four", async () => {
    open("/?moment=casser");
    await press("Trop de composantes");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    slide(COMPONENTS, 3);
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
    slide(COMPONENTS, 4);
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  });

  test("a computation stopped too early is repaired by 20 updates, not 10", async () => {
    open("/?moment=casser");
    await press("Un calcul arrêté trop tôt");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    slide(UPDATES, AT.updates[10]);
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    slide(UPDATES, AT.updates[20]);
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("the memo points to PCA, the autoencoder and k-means", () => {
    open("/?moment=memo");
    const seeAlso = screen.getByRole("heading", { name: "Voir aussi" }).closest("section")!;
    expect(within(seeAlso).getByRole("link", { name: "PCA" })).toHaveAttribute("href", "/acp");
    expect(within(seeAlso).getByRole("link", { name: "Autoencodeur" })).toHaveAttribute("href", "/autoencodeur");
    expect(within(seeAlso).getByRole("link", { name: "k-means" })).toHaveAttribute("href", "/k-means");
  });
});

import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test } from "vitest";
import Autoencoder from "./Autoencoder";

const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><Autoencoder /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const value = (name: string) => Number(stat(name).replace(",", "."));
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const quizOf = (re: RegExp) => screen.getByText(re).closest(".quiz") as HTMLElement;

const HEAD = "Erreur sur de nouveaux points";
const PCA = "PCA, 1 composante";

describe("autoencoder: the workshop", () => {
  test("with an activation the network follows the bend and beats PCA", () => {
    open();
    expect(value(HEAD)).toBeLessThan(value(PCA) / 2);
    expect(within(screen.getByRole("region", { name: "Résultat" })).getByText(/suit la courbure/)).toBeInTheDocument();
  });

  test("without it, the network does no better than PCA", async () => {
    open();
    await press("non : tout est linéaire");
    expect(screen.getByText(/jeu égal/)).toBeInTheDocument();
  });

  test("on points along a straight line, a line does as well", async () => {
    open();
    await press("une droite");
    expect(screen.getByText(/jeu égal/)).toBeInTheDocument();
  });

  test("the training can be rewound: before it, the network rebuilds badly", async () => {
    open();
    const trained = value(HEAD);
    await press("Réinitialiser");
    expect(screen.getByText("époque 0 sur 300")).toBeInTheDocument();
    expect(value(HEAD)).toBeGreaterThan(trained * 3);
    await press("Étape suivante");
    expect(screen.getByText("époque 5 sur 300")).toBeInTheDocument();
  });

  test("on the yield curve the autoencoders win on the training months only", async () => {
    open();
    await press("La courbe des taux");
    expect(await screen.findByText(/moins bon sur de nouveaux mois/, {}, { timeout: 20000 })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /Un nouveau mois/ })).toBeInTheDocument();
    // The simulated months favour PCA: the page has to say so.
    expect(screen.getByText(/la courbe montre le premier/)).toBeInTheDocument();
    expect(stat("Autoencodeur, nouveaux mois (pb)")).toMatch(/^\d,\d\d à \d,\d\d$/);
    const before = stat("Écart sur ce mois, autoencodeur");
    fireEvent.change(screen.getByRole("slider", { name: "Quel mois, parmi ceux que le réseau n’a jamais vus ?" }), { target: { value: "40" } });
    expect(stat("Écart sur ce mois, autoencodeur")).not.toBe(before);
  }, 30000);
});

describe("autoencoder: the challenges", () => {
  test("each broken autoencoder is repaired by its own setting", async () => {
    open("/?moment=casser");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await press("oui, tanh");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

    await press("Trop peu de points");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    fireEvent.change(screen.getByRole("slider", { name: "Avec combien de points entraîner le réseau ?" }), { target: { value: "4" } });
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

    await press("Un goulot trop large");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await press("1 seul");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });
});

describe("autoencoder: a lesson and a memo", () => {
  test("the lesson opens on five steps and a sixth that leads to the workshop", () => {
    open("/");
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Résumer en un seul nombre", "L’activation courbe le résumé", "Se juger sur de nouveaux points", "Un goulot étroit repère l’anormal",
      "Sur la courbe des taux, la PCA suffit", "Et si on casse les réglages ?",
    ]);
  });

  test("the network passes under PCA at epoch 10, and the sentence to keep waits for the answer", async () => {
    open("/");
    expect(screen.queryByText(/un encodeur résume, un décodeur reconstruit/)).not.toBeInTheDocument();
    const quiz = quizOf(/^À partir de quelle époque l’erreur sur de nouveaux points/);
    await userEvent.setup().click(within(quiz).getByRole("button", { name: "l’époque 10" }));
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Dès l’époque 10 : 0,136, contre 0,199 pour la PCA \(à l’époque 5, 0,227 : pas encore\)/);
    expect(screen.getByText(/un encodeur résume, un décodeur reconstruit/)).toBeInTheDocument();
    expect(screen.getByText("époque", { selector: "span" }).textContent).toContain("10");
  });

  test("without an activation, the error on a curve is PCA’s, 0,201 against 0,199", async () => {
    open("/");
    const quiz = quizOf(/^Sur ces points en parabole, un réseau sans activation/);
    await userEvent.setup().click(within(quiz).getByRole("button", { name: "à peu près celle de la PCA" }));
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Sans activation : 0,201, contre 0,199 pour la PCA ; avec tanh : 0,0\d\d\./);
    expect(screen.getByText("activation", { selector: "span" }).textContent).toContain("aucune");
  });

  test("it takes 80 training points for new points not to cost more than 1,5 times the training error", async () => {
    open("/");
    const quiz = quizOf(/^Combien de points d’entraînement faut-il à peu près/);
    await userEvent.setup().click(within(quiz).getByRole("button", { name: "80" }));
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Avec 8 points, l’erreur d’entraînement est moins de 0,001 et celle sur de nouveaux points 0,112\. Il faut 80 points pour que le rapport tombe à 1,3 fois\./);
    expect(screen.getByText("points d’entraînement", { selector: "span" }).textContent).toContain("80");
  });

  test("a bottleneck of two numbers lets all six abnormal points through, one number spots them all", async () => {
    open("/");
    const quiz = quizOf(/^Avec un goulot de 2 nombres, pour des points qui en ont 2/);
    await userEvent.setup().click(within(quiz).getByRole("button", { name: "0 sur 6" }));
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 0 sur 6 : le réseau recopie tout, anomalies comprises\. Avec 1 seul nombre, 6 sur 6 déclenchent l’alerte, avec 0 fausse alerte sur 120 points normaux\./);
    expect(screen.getByText(/^Avec 1 nombre, 6 sur 6 points anormaux/, { selector: "p.see" })).toBeInTheDocument();
  });

  test("on the yield curve the autoencoders do worse on new months, once the networks are trained", async () => {
    open("/");
    // The calculation starts when the step is on the screen: touching it is what brings it there.
    await userEvent.setup().click(screen.getByText(/^30 variations de taux résumées en 3 nombres/));
    expect(await screen.findByText(/^Sur de nouveaux mois, que ni la PCA/, {}, { timeout: 20000 })).toBeInTheDocument();
    const quiz = quizOf(/^Sur de nouveaux mois, que ni la PCA/);
    await userEvent.setup().click(within(quiz).getByRole("button", { name: "moins bien que la PCA" }));
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Sur l’entraînement, ils font 2,53 à 2,60 pb, contre 2,64 pour la PCA ; sur de nouveaux mois, 3,02 à 3,16 pb contre 2,67\./);
    expect(screen.getByText(/quand les données bougent presque linéairement, la PCA suffit/)).toBeInTheDocument();
  }, 40000);

  test("going further rebuilds one point by hand and quotes the course’s table", async () => {
    open("/");
    await userEvent.click(screen.getByText("L’idée en mots simples, la formule en direct, le calcul à la main, la courbe du cours et les pièges"));
    const hand = screen.getByRole("table", { name: "Reconstruction d’un point" });
    expect(within(hand).getAllByRole("row")).toHaveLength(4);
    const course = screen.getByRole("table", { name: "Erreurs de reconstruction du cours" });
    expect(within(course).getByText("2,85")).toBeInTheDocument();
    expect(screen.getByText(/erreurs en points de base/)).toBeInTheDocument();
  });

  test("the memo gives the formula, the pitfalls and the way on", () => {
    open("/?moment=memo");
    for (const h of ["En une phrase", "La formule", "Ce qui peut mal tourner"]) expect(screen.getByRole("heading", { name: h })).toBeInTheDocument();
    const hrefs = screen.getAllByRole("link").map((a) => a.getAttribute("href"));
    expect(hrefs).toEqual(expect.arrayContaining(["/pca", "/umap", "/t-sne"]));
  });
});

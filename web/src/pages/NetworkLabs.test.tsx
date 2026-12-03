import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test } from "vitest";
import DescentLab from "./DescentLab";
import NeuralNet from "./NeuralNet";

const open = (page: React.JSX.Element) => render(<MemoryRouter>{page}</MemoryRouter>);
const stat = (name: string | RegExp) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const number = (name: string | RegExp) => Number(stat(name).replace(" %", "").replace(",", ".").replace("−", "-"));
const press = (name: string | RegExp) => userEvent.setup().click(screen.getByRole("button", { name }));
const tab = (name: string) => userEvent.setup().click(screen.getByRole("tab", { name }));
const slide = (name: string, value: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(value) } });
const verdict = (text: RegExp) => expect(screen.getByText(text, { selector: "p.verdict" })).toBeInTheDocument();

describe("gradient descent: three moments", () => {
  const challenge = (name: string) => press(new RegExp(`^${name}`));
  const part = (name: string) => press(name);

  test("the fiche opens on the first part: one chart, no setting, ready to play", () => {
    open(<DescentLab />);
    expect(screen.getByRole("tab", { name: "Manipuler" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("button", { name: "Voir la descente" })).toHaveAttribute("aria-current", "step");
    expect(screen.getByText("pas 0 / 30")).toBeInTheDocument();
    expect(screen.queryByRole("slider")).not.toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getAllByRole("img")).toHaveLength(1);
  });

  test("the first part walks down one step at a time", async () => {
    open(<DescentLab />);
    await press("Étape suivante");
    expect(screen.getByText("pas 1 / 30")).toBeInTheDocument();
    expect(number("b après 1 pas")).toBeCloseTo(0.6, 2);
  });

  test("the parts lead from one to the next", async () => {
    open(<DescentLab />);
    await press(/^Partie suivante/);
    expect(screen.getByRole("button", { name: "Choisir le pas" })).toHaveAttribute("aria-current", "step");
    expect(screen.getAllByRole("slider")).toHaveLength(1);
  });

  test("the step size decides between converging and exploding", async () => {
    open(<DescentLab />);
    await part("Choisir le pas");
    expect(stat("Descente")).toBe("régulière");
    slide("Quelle taille de pas (η) ?", 0.9);
    expect(stat("Descente")).toBe("oscillante");
    slide("Quelle taille de pas (η) ?", 1.1);
    expect(stat("Descente")).toBe("explosive");
    expect(screen.getByText("pas 30 / 30")).toBeInTheDocument();
  });

  test("with two coefficients, a step above 1/λmax never gets closer", async () => {
    open(<DescentLab />);
    await part("Deux coefficients");
    slide("Quelle taille de pas (η) ?", 0.6);
    expect(stat("Pour être 1 000 fois plus près")).toBe("jamais");
  });

  test("one chart at a time: the path, or the distance", async () => {
    open(<DescentLab />);
    await part("Deux coefficients");
    expect(screen.getAllByRole("img")).toHaveLength(1);
    await press("La distance");
    expect(screen.getAllByRole("img")).toHaveLength(1);
    expect(screen.getByRole("img", { name: "Distance à la solution selon le pas" })).toBeInTheDocument();
  });

  test("a broken model has its own moment, away from the manipulation", async () => {
    open(<DescentLab />);
    expect(screen.queryByRole("button", { name: /^Un pas trop grand/ })).not.toBeInTheDocument();
    await tab("Casser");
    expect(screen.getByRole("button", { name: /^Un pas trop grand/ })).toHaveAttribute("aria-pressed", "true");
    verdict(/au lieu de 3/);
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    slide("Quelle taille de pas (η) ?", 0.4);
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Un pas trop grand.*réparé/ })).toBeInTheDocument();
    await press("Recommencer ce défi");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  });

  test("what is broken there does not follow back to the manipulation", async () => {
    open(<DescentLab />);
    await part("Choisir le pas");
    slide("Quelle taille de pas (η) ?", 0.3);
    await tab("Casser");
    slide("Quelle taille de pas (η) ?", 1.15);
    await tab("Manipuler");
    expect(screen.getByRole("button", { name: "Choisir le pas" })).toHaveAttribute("aria-current", "step");
    expect(screen.getByRole("slider", { name: "Quelle taille de pas (η) ?" })).toHaveValue("0.3");
  });

  test("a narrow valley needs far more steps than a round bowl", async () => {
    open(<DescentLab />);
    await tab("Casser");
    await challenge("Une vallée étroite");
    expect(number("Conditionnement κ")).toBeCloseTo(39, 0);
    verdict(/contre 20 pas sans corrélation/);
    slide("Quelle corrélation entre x₁ et x₂ (ρ) ?", 0.5);
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("shuffled mini-batches end far closer than sorted ones", async () => {
    open(<DescentLab />);
    await tab("Casser");
    await challenge("Ne pas mélanger les données");
    const sorted = number("Plus grand écart, 5 dernières époques");
    await press("mélangées");
    expect(number("Plus grand écart, 5 dernières époques")).toBeLessThan(sorted / 3);
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("the course sits in its own moment, with the worked tables", async () => {
    open(<DescentLab />);
    await tab("Cours");
    expect(screen.queryByRole("region", { name: "Résultat" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "L'idée en mots simples" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "À retenir" })).toBeInTheDocument();
    expect(screen.getByRole("table", { name: "Les trois premiers pas" })).toBeInTheDocument();
    const table = screen.getByRole("table", { name: "Vitesse selon les valeurs propres" });
    expect(within(table).getByRole("row", { name: /peu corrélées/ })).toHaveTextContent("20 pas");
    expect(within(table).getByRole("row", { name: /corrélées à 0,9/ })).toHaveTextContent("77 pas");
  });

  test("an address can open the course directly", () => {
    render(<MemoryRouter initialEntries={["/descente-de-gradient?moment=cours"]}><DescentLab /></MemoryRouter>);
    expect(screen.getByRole("tab", { name: "Cours" })).toHaveAttribute("aria-selected", "true");
  });

  test("the arrow keys move between the moments", async () => {
    open(<DescentLab />);
    screen.getByRole("tab", { name: "Manipuler" }).focus();
    await userEvent.setup().keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Casser" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Casser" })).toHaveFocus();
  });
});

describe("neural network", () => {
  test("training lowers the loss and can be replayed", async () => {
    open(<NeuralNet />);
    const trained = number("Perte validation");
    expect(screen.getByText("époque 500 / 500")).toBeInTheDocument();
    await press("Étape précédente");
    expect(screen.queryByText("époque 500 / 500")).not.toBeInTheDocument();
    for (let i = 0; i < 3; i++) await press("Étape précédente");
    expect(number("Perte validation")).toBeGreaterThanOrEqual(trained * 0.9);
  });

  test("without activation the fit is much worse", async () => {
    open(<NeuralNet />);
    const bent = number("Perte validation");
    await press("Retirer l'activation");
    expect(number("Perte validation")).toBeGreaterThan(2 * bent);
    verdict(/une droite/);
  });

  test("the other demonstrations leave the overfitting data behind", async () => {
    open(<NeuralNet />);
    await press("Entraîner trop longtemps");
    await press("Retirer l'activation");
    expect(stat("Paramètres")).toBe("13");
    expect(screen.getByText("époque 500 / 500")).toBeInTheDocument();
  }, 30000);

  test("keeping the best seed starts again from a ReLU network", async () => {
    open(<NeuralNet />);
    await tab("Une frontière courbe");
    await press("Retirer l'activation");
    verdict(/tous les clients comme remboursés/);
    await press("Garder la meilleure graine");
    expect(screen.getByRole("button", { name: "ReLU" })).toHaveAttribute("aria-pressed", "true");
  }, 30000);

  test("equal starting weights leave a single distinct neuron", async () => {
    open(<NeuralNet />);
    await press("Partir de poids égaux");
    expect(stat("Neurones différents, couche 1")).toBe("1 / 4");
  });

  test("unscaled inputs ruin the training", async () => {
    open(<NeuralNet />);
    const fair = number("Perte validation");
    await press("Oublier de standardiser");
    expect(number("Perte validation")).toBeGreaterThan(5 * fair);
  });

  test("training too long raises the validation loss again", async () => {
    open(<NeuralNet />);
    await press("Entraîner trop longtemps");
    const text = screen.getByText(/puis remonte/, { selector: "p.verdict" }).textContent!;
    const [low, end] = [...text.matchAll(/\((0,\d+)\), puis remonte à (0,\d+)/g)][0].slice(1).map((v) => Number(v.replace(",", ".")));
    expect(end).toBeGreaterThan(low * 1.2);
  }, 30000);

  test("a network draws a curved frontier that a linear model cannot", async () => {
    open(<NeuralNet />);
    await tab("Une frontière courbe");
    const curved = number("Erreur sur du neuf");
    await press("Retirer l'activation");
    expect(number("Erreur sur du neuf")).toBeGreaterThan(curved + 8);
  });

  test("averaging ten networks beats the typical one", async () => {
    open(<NeuralNet />);
    await tab("Dix graines");
    expect(number("Moyenne des dix réseaux")).toBeLessThan(number("En moyenne"));
  }, 30000);

  test("the hand calculation follows the course", () => {
    open(<NeuralNet />);
    const forward = screen.getByRole("table", { name: "Passage avant du cours" });
    expect(within(forward).getByRole("row", { name: /Sortie/ })).toHaveTextContent("ŷ = 2,5");
    slide("Pas du calcul à la main", 0.1);
    expect(screen.getByText(/la perte monte/)).toBeInTheDocument();
  });
});

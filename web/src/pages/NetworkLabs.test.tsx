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

describe("gradient descent", () => {
  test("the step size decides between converging and exploding", () => {
    open(<DescentLab />);
    expect(stat("Descente")).toBe("régulière");
    slide("Quelle taille de pas (η) ?", 0.9);
    expect(stat("Descente")).toBe("oscillante");
    slide("Quelle taille de pas (η) ?", 1.1);
    expect(stat("Descente")).toBe("explosive");
  });

  test("the descent is replayed step by step", async () => {
    open(<DescentLab />);
    expect(screen.getByText("pas 30 / 30")).toBeInTheDocument();
    await press("Étape précédente");
    expect(screen.getByText("pas 29 / 30")).toBeInTheDocument();
  });

  test("a narrow valley needs far more steps than a round bowl", async () => {
    open(<DescentLab />);
    await press("Une vallée étroite");
    expect(screen.getByRole("tab", { name: "Deux coefficients" })).toHaveAttribute("aria-selected", "true");
    expect(number("Conditionnement κ")).toBeCloseTo(39, 0);
    verdict(/contre 20 pas sans corrélation/);
  });

  test("a step above 1/λmax never gets closer", async () => {
    open(<DescentLab />);
    await tab("Deux coefficients");
    await press("Un pas trop grand");
    expect(stat("Pour être 1 000 fois plus près")).toBe("jamais");
  });

  test("the course table gives its two step counts", () => {
    open(<DescentLab />);
    const table = screen.getByRole("table", { name: "Vitesse selon les valeurs propres" });
    expect(within(table).getByRole("row", { name: /peu corrélées/ })).toHaveTextContent("20 pas");
    expect(within(table).getByRole("row", { name: /corrélées à 0,9/ })).toHaveTextContent("77 pas");
  });

  test("the mini-batch demonstrations start again from standardized data", async () => {
    open(<DescentLab />);
    await press("Oublier de standardiser");
    await press("Garder un pas constant");
    expect(number("Écart au minimum, par paquets")).toBeLessThan(5);
    expect(screen.getByRole("button", { name: "standardisée" })).toHaveAttribute("aria-pressed", "true");
  });

  test("shuffled mini-batches end far closer than sorted ones", async () => {
    open(<DescentLab />);
    await press("Ne pas mélanger les données");
    const sorted = number("Écart au minimum, par paquets");
    await press("mélangées");
    expect(number("Écart au minimum, par paquets")).toBeLessThan(sorted / 5);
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

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test } from "vitest";
import DescentLab from "./DescentLab";
import NeuralNet from "./NeuralNet";

const stat = (name: string | RegExp) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const number = (name: string | RegExp) => Number(stat(name).replace(" %", "").replace(",", ".").replace("−", "-"));
const press = (name: string | RegExp) => userEvent.setup().click(screen.getByRole("button", { name }));
const slide = (name: string, value: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(value) } });
const verdict = (text: RegExp) => expect(screen.getByText(text, { selector: "p.verdict" })).toBeInTheDocument();

describe("gradient descent: a lesson, a workshop, a memo", () => {
  // The workshop is at ?moment=atelier; the lesson is the default, the memo is at ?moment=memo.
  const open = (page: React.JSX.Element, route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}>{page}</MemoryRouter>);
  const challenges = () => press("Défis");
  const challenge = (name: string) => press(new RegExp(`^${name}`));
  const part = (name: string) => press(name);

  test("the fiche opens on the first part: one chart, no setting, ready to play", () => {
    open(<DescentLab />);
    expect(screen.getByRole("tab", { name: /^Atelier/ })).toHaveAttribute("aria-selected", "true");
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
    await challenges();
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
    await challenges();
    slide("Quelle taille de pas (η) ?", 1.15);
    await press("Explorer");
    expect(screen.getByRole("button", { name: "Choisir le pas" })).toHaveAttribute("aria-current", "step");
    expect(screen.getByRole("slider", { name: "Quelle taille de pas (η) ?" })).toHaveValue("0.3");
  });

  test("a narrow valley needs far more steps than a round bowl", async () => {
    open(<DescentLab />);
    await challenges();
    await challenge("Une vallée étroite");
    expect(number("Conditionnement κ")).toBeCloseTo(39, 0);
    verdict(/contre 20 pas sans corrélation/);
    slide("Quelle corrélation entre x₁ et x₂ (ρ) ?", 0.5);
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("shuffled mini-batches end far closer than sorted ones", async () => {
    open(<DescentLab />);
    await challenges();
    await challenge("Ne pas mélanger les données");
    const sorted = number("Plus grand écart, 5 dernières époques");
    await press("mélangées");
    expect(number("Plus grand écart, 5 dernières époques")).toBeLessThan(sorted / 3);
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("the worked tables sit in the lesson, under 'Pour aller plus loin', away from the workshop", () => {
    open(<DescentLab />, "/");
    expect(screen.queryByRole("region", { name: "Résultat" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "À retenir" })).toBeInTheDocument();
    expect(screen.getByRole("table", { name: "Les trois premiers pas" })).toBeInTheDocument();
    const table = screen.getByRole("table", { name: "Vitesse selon les valeurs propres" });
    expect(within(table).getByRole("row", { name: /peu corrélées/ })).toHaveTextContent("20 pas");
    expect(within(table).getByRole("row", { name: /corrélées à 0,9/ })).toHaveTextContent("77 pas");
  });

  test("an address can open the memo directly, and the old address of the course still does", () => {
    open(<DescentLab />, "/?moment=memo");
    expect(screen.getByRole("tab", { name: /^Mémo/ })).toHaveAttribute("aria-selected", "true");
    cleanup();
    open(<DescentLab />, "/?moment=cours");
    expect(screen.getByRole("tab", { name: /^Mémo/ })).toHaveAttribute("aria-selected", "true");
  });

  test("the arrow keys move between the three layers", async () => {
    open(<DescentLab />);
    screen.getByRole("tab", { name: /^Atelier/ }).focus();
    await userEvent.setup().keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: /^Mémo/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: /^Mémo/ })).toHaveFocus();
  });
});

describe("neural network: a lesson, a workshop, a memo", () => {
  const open = (page: React.JSX.Element, route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}>{page}</MemoryRouter>);
  const challenge = (name: string) => press(new RegExp(`^${name}`));
  const told = (text: RegExp) => expect(screen.getByText(text, { selector: "p.verdict" })).toBeInTheDocument();

  test("the fiche opens on the sine, with two settings in sight", () => {
    open(<NeuralNet />);
    expect(screen.getByRole("tab", { name: /^Atelier/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("button", { name: "Les plis ReLU" })).toHaveAttribute("aria-current", "step");
    expect(screen.getByRole("slider", { name: "Combien de neurones par couche ?" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Combien de couches cachées ?" })).toBeInTheDocument();
  });

  test("training lowers the loss and can be replayed", async () => {
    open(<NeuralNet />);
    const trained = number("Perte validation");
    expect(screen.getByText("époque 500 / 500")).toBeInTheDocument();
    await press("Étape précédente");
    expect(screen.queryByText("époque 500 / 500")).not.toBeInTheDocument();
    for (let i = 0; i < 3; i++) await press("Étape précédente");
    expect(number("Perte validation")).toBeGreaterThanOrEqual(trained * 0.9);
  });

  test("the parts lead from the sine to the frontier and to the ten seeds", async () => {
    open(<NeuralNet />);
    await press(/^Partie suivante/);
    expect(screen.getByRole("button", { name: "Une frontière courbe" })).toHaveAttribute("aria-current", "step");
    expect(number("Erreur sur du neuf")).toBeLessThan(20);
    await press(/^Partie suivante/);
    expect(screen.getByRole("button", { name: "Dix graines" })).toHaveAttribute("aria-current", "step");
  }, 30000);

  test("averaging ten networks beats the typical one", async () => {
    open(<NeuralNet />);
    await press("Dix graines");
    expect(number("Moyenne des dix réseaux")).toBeLessThan(number("En moyenne"));
  }, 30000);

  test("a broken network has its own layer, away from the workshop", async () => {
    open(<NeuralNet />);
    expect(screen.queryByRole("button", { name: /^Oublier l’activation/ })).not.toBeInTheDocument();
    cleanup();
    open(<NeuralNet />, "/?moment=casser");
    expect(screen.getByRole("button", { name: /^Oublier l’activation/ })).toHaveAttribute("aria-pressed", "true");
    told(/une droite/);
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await press("ReLU");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Oublier l’activation.*réparé/ })).toBeInTheDocument();
  }, 30000);

  test("equal starting weights leave a single distinct neuron", async () => {
    open(<NeuralNet />, "/?moment=casser");
    await challenge("Partir de poids égaux");
    expect(stat("Neurones différents, couche 1")).toBe("1 / 4");
    await press("au hasard");
    expect(stat("Neurones différents, couche 1")).toBe("4 / 4");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  }, 30000);

  test("unscaled inputs ruin the training until they are scaled", async () => {
    open(<NeuralNet />, "/?moment=casser");
    await challenge("Oublier de standardiser");
    const ruined = number("Perte de validation");
    await press("à leur échelle");
    expect(number("Perte de validation")).toBeLessThan(ruined / 5);
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  }, 30000);

  test("training too long raises the validation loss again, and stopping earlier repairs it", async () => {
    open(<NeuralNet />, "/?moment=casser");
    await challenge("Entraîner trop longtemps");
    const text = screen.getByText(/puis remonte/, { selector: "p.verdict" }).textContent!;
    const [low, end] = [...text.matchAll(/\((0,\d+)\), puis remonte à (0,\d+)/g)][0].slice(1).map((v) => Number(v.replace(",", ".")));
    expect(end).toBeGreaterThan(low * 1.2);
    slide("Combien d’époques ?", 100);
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  }, 30000);

  test("a network is only right where it has seen data", async () => {
    open(<NeuralNet />, "/?moment=casser");
    await challenge("Sortir des données");
    told(/continue en ligne droite/);
    slide("Jusqu’où vont les observations ?", 6);
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  }, 30000);

  test("keeping the best seed does worse than averaging the ten networks", async () => {
    open(<NeuralNet />, "/?moment=casser");
    await challenge("Garder la meilleure graine");
    told(/gagne sur la validation/);
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await press("la moyenne des dix");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  }, 60000);

  test("the going-further sheet holds the hand calculation of the session", async () => {
    open(<NeuralNet />, "/");
    expect(screen.getByRole("heading", { name: "À retenir" })).toBeInTheDocument();
    await userEvent.setup().click(screen.getByText(/^L’idée en mots simples, la formule en direct/));
    const forward = screen.getByRole("table", { name: "Passage avant du cours" });
    expect(within(forward).getByRole("row", { name: /Sortie/ })).toHaveTextContent("ŷ = 2,5");
    slide("Pas du calcul à la main", 0.1);
    expect(screen.getByText(/la perte monte/)).toBeInTheDocument();
  });

  test("the memo cites the session and points to the neighboring entries", () => {
    open(<NeuralNet />, "/?moment=memo");
    expect(screen.getByText(/^Source : .*séance 5/)).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Rétropropagation" }).map((a) => a.getAttribute("href"))).toContain("/retropropagation");
  });
});

import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test } from "vitest";
import KMeansLab from "./KMeansLab";
import PcaLab from "./PcaLab";
import RegimeLab from "./RegimeLab";

const open = (page: React.JSX.Element) => render(<MemoryRouter>{page}</MemoryRouter>);
const stat = (name: string | RegExp) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const number = (name: string | RegExp) => Number(stat(name).replace(/ (%|mois)$/, "").replace(",", ".").replace("−", "-"));
const press = (name: string | RegExp) => userEvent.setup().click(screen.getByRole("button", { name }));
const tab = (name: string) => userEvent.setup().click(screen.getByRole("tab", { name }));
const slide = (name: string, value: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(value) } });
const verdict = (text: RegExp) => expect(screen.getByText(text, { selector: "p.verdict" })).toBeInTheDocument();
const row = (table: string, name: RegExp) => within(screen.getByRole("table", { name: table })).getByRole("row", { name });

describe("principal components: three moments", () => {
  const challenge = (name: string) => press(new RegExp(`^${name}`));

  test("turning the line changes the variance, largest at the first component", () => {
    open(<PcaLab />);
    expect(screen.getByRole("tab", { name: "Manipuler" })).toHaveAttribute("aria-selected", "true");
    expect(stat("Part de PC1")).toBe("88,7 %");
    expect(stat("Variance le long de l'angle")).toBe("1343");
    slide("Dans quelle direction regarder ?", 135);
    expect(stat("Variance le long de l'angle")).toBe("171");
  });

  test("the parts lead from two rates to the whole curve and to its components", async () => {
    open(<PcaLab />);
    await press(/^Partie suivante/);
    expect(screen.getByRole("button", { name: "Reconstruire la courbe" })).toHaveAttribute("aria-current", "step");
    slide("Combien de composantes garder ?", 3);
    expect(number("Variance gardée")).toBeGreaterThan(97);
    await press(/^Partie suivante/);
    expect(screen.getByRole("button", { name: "Lire les composantes" })).toHaveAttribute("aria-current", "step");
  });

  test("mixed units move the first component, standardizing brings it back", async () => {
    open(<PcaLab />);
    await tab("Casser");
    expect(screen.getByRole("button", { name: /^Mélanger les unités/ })).toHaveAttribute("aria-pressed", "true");
    expect(stat("Angle de PC1")).toBe("90°");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await press("standardisées");
    expect(stat("Angle de PC1")).toBe("45°");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("one crisis month lowers the share of the first component", async () => {
    open(<PcaLab />);
    await tab("Casser");
    await challenge("Ajouter un mois de crise");
    expect(number("Part de PC1")).toBeLessThan(80);
    verdict(/Un seul mois de crise/);
    await press("non, le retirer");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("three components rebuild the curve far better than one", async () => {
    open(<PcaLab />);
    await tab("Casser");
    await challenge("Garder une seule composante");
    const one = number("Erreur sur tous les mois (pb)");
    slide("Combien de composantes garder ?", 3);
    expect(number("Erreur sur tous les mois (pb)")).toBeLessThan(one / 2);
    expect(number("Variance gardée")).toBeGreaterThan(97);
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("levels are mostly the passing of time", async () => {
    open(<PcaLab />);
    await tab("Casser");
    await challenge("Analyser les niveaux");
    expect(Math.abs(number("Score PC1 contre la date"))).toBeGreaterThan(0.8);
    await press("variations");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("a new era needs new weights", async () => {
    open(<PcaLab />);
    await tab("Casser");
    await challenge("Changer d’époque");
    const old = number("Erreur sur tous les mois (pb)");
    await press("réestimés");
    expect(number("Erreur sur tous les mois (pb)")).toBeLessThan(old / 1.5);
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("the course holds the hand calculation, with the figures of the session", async () => {
    open(<PcaLab />);
    await tab("Cours");
    expect(screen.getByRole("heading", { name: "À retenir" })).toBeInTheDocument();
    expect(row("Composantes à la main", /Valeurs propres/)).toHaveTextContent("λ₁ = 1343");
    expect(row("Cours et simulation", /Part de PC1/)).toHaveTextContent("89,0 %");
  });
});

describe("k-means: three moments", () => {
  const challenge = (name: string) => press(new RegExp(`^${name}`));

  test("the bad-looking opening start still ends at the best grouping", () => {
    open(<KMeansLab />);
    expect(screen.getByRole("tab", { name: "Manipuler" })).toHaveAttribute("aria-selected", "true");
    expect(stat("Critère WCSS")).toBe(stat("Meilleur de 40 départs"));
    expect(stat("Bien classés (vrais groupes)")).toBe("100 %");
  });

  test("the algorithm is replayed half-turn by half-turn", async () => {
    open(<KMeansLab />);
    for (let i = 0; i < 20; i++) await press("Étape précédente");
    expect(stat("Critère WCSS")).toBe("–");
    await press("Étape suivante");
    expect(screen.getByText("tour 1 : affecter chaque point")).toBeInTheDocument();
  });

  test("the result is said in a sentence, at every stage of the run", async () => {
    open(<KMeansLab />);
    const said = () => document.querySelector(".result p")!.textContent;
    expect(said()).toBe("Aussi bien que le meilleur de 40 départs.");
    for (let i = 0; i < 20; i++) await press("Étape précédente");
    expect(said()).toBe("Les points ne sont pas encore répartis.");
    await press("Étape suivante");
    expect(said()).toBe("En cours : l’algorithme n’a pas fini.");
  });

  test("the first part asks one setting, the others are one step further", async () => {
    open(<KMeansLab />);
    expect(screen.getByRole("slider", { name: "Combien de groupes ?" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Quelle forme ?" })).not.toBeInTheDocument();
    await press("Des formes difficiles");
    expect(screen.getByRole("group", { name: "Quelle forme ?" })).toBeInTheDocument();
  });

  test.each([
    ["allongés", /coupe les bandes/],
    ["inégaux", /mord sur le grand groupe/],
    ["point isolé", /\(groupe de 1\)/],
  ])("a difficult shape: %s", async (shape, text) => {
    open(<KMeansLab />);
    await press("Des formes difficiles");
    await press(shape);
    expect(document.querySelector(".result p")!.textContent).toMatch(text);
  });

  test("a broken grouping has its own moment, and a trapped start is repaired by the best of many", async () => {
    open(<KMeansLab />);
    await tab("Casser");
    expect(screen.getByRole("button", { name: /^Un mauvais départ/ })).toHaveAttribute("aria-pressed", "true");
    expect(number("Critère WCSS")).toBeGreaterThan(3 * number("Meilleur de 40 départs"));
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await press("le meilleur de 40 départs");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("a finer unit for x₂ misleads the groups until it is the same as x₁", async () => {
    open(<KMeansLab />);
    await tab("Casser");
    await challenge("Oublier de standardiser");
    expect(number("Bien classés (vrais groupes)")).toBeLessThan(90);
    await press("comme x₁");
    expect(number("Bien classés (vrais groupes)")).toBe(100);
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("the criterion alone does not choose k: the families are found at 6 groups", async () => {
    open(<KMeansLab />);
    await tab("Casser");
    await challenge("Minimiser le critère pour choisir k");
    verdict(/baisse toujours/);
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    slide("Combien de groupes ?", 6);
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("a single start ends above the best of a hundred", async () => {
    open(<KMeansLab />);
    await tab("Casser");
    await challenge("Se contenter d’un départ");
    verdict(/aucun n’atteint/);
    await press("le meilleur de 100");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("the best of a hundred starts recovers the industry families", async () => {
    open(<KMeansLab />);
    await press("Les industries");
    expect(row("Les groupes trouvés", /Techno 1/)).toHaveTextContent("Techno 7");
    expect(number("Corrélation dans un groupe")).toBeGreaterThan(number("Corrélation entre groupes"));
  });

  test("the industries have their result card too, in a sentence that follows the groups shown", async () => {
    open(<KMeansLab />);
    await press("Les industries");
    const card = () => screen.getByRole("region", { name: "Résultat" });
    expect(within(card()).getByText("Critère affiché", { selector: "dt" })).toBeInTheDocument();
    expect(card().querySelector("p")!.textContent).toMatch(/bougent plus ensemble/);
    expect(screen.getByRole("group", { name: "Quels groupes afficher ?" })).toBeInTheDocument();
    await press("un seul départ");
    expect(card().querySelector("p")!.textContent).toMatch(/^Le lancement 1 /);
  });

  test("large criteria are written in full, not as powers of ten", async () => {
    open(<KMeansLab />);
    await tab("Casser");
    await challenge("Minimiser le critère pour choisir k");
    expect(document.body.textContent).toMatch(/14\s296 avec 2 groupes/);
    expect(document.body.textContent).not.toMatch(/\de\+\d/);
  });

  test("the hand calculation ends with centres 2 and 9, in the course", async () => {
    open(<KMeansLab />);
    await tab("Cours");
    expect(screen.getByRole("heading", { name: "À retenir" })).toBeInTheDocument();
    const rows = within(screen.getByRole("table", { name: "k-means à la main" })).getAllByRole("row");
    expect(rows[rows.length - 1]).toHaveTextContent("2,00 ; 9,00");
  });
});

describe("regime detection: three moments", () => {
  const challenge = (name: string) => press(new RegExp(`^${name}`));

  test("a crash looks turbulent, an ordinary month calm", () => {
    open(<RegimeLab />);
    expect(screen.getByRole("tab", { name: "Manipuler" })).toHaveAttribute("aria-selected", "true");
    expect(number("Agité, ce rendement seul")).toBeGreaterThan(50);
    slide("Quel rendement ce mois-ci ?", 1);
    expect(number("Agité, ce rendement seul")).toBeLessThan(30);
  });

  test("the first part asks one setting, the next ones are a step further", async () => {
    open(<RegimeLab />);
    expect(screen.queryByRole("slider", { name: "À partir de quand afficher ?" })).not.toBeInTheDocument();
    await press("Mois par mois");
    expect(screen.getByRole("slider", { name: "À partir de quand afficher ?" })).toBeInTheDocument();
    expect(screen.getByRole("slider", { name: "Quelle chance de rester agité ?" })).toBeInTheDocument();
  });

  test("the filter is replayed month by month, and its step is written out in the course", async () => {
    open(<RegimeLab />);
    await press("Mois par mois");
    await tab("Cours");
    const last = row("Un pas du filtre", /A priori/).textContent;
    await tab("Manipuler");
    await press("Étape précédente");
    await tab("Cours");
    expect(row("Un pas du filtre", /A priori/).textContent).not.toBe(last);
  });

  test("the backtest part compares the strategies and the course", async () => {
    open(<RegimeLab />);
    await press("Le backtest");
    expect(number("Sharpe, lissées")).toBeGreaterThan(number("Sharpe, filtrées") + 0.2);
    expect(row("Résultats du backtest", /Probabilités lissées/)).toHaveTextContent("0,94");
  });

  test.each([
    ["un seul régime, queues épaisses", /en « trouve » deux/],
    ["dix ans seulement", /120 mois seulement/],
  ])("other data: %s", async (kind, text) => {
    open(<RegimeLab />);
    await press(kind);
    expect(document.querySelector(".result p")!.textContent).toMatch(text);
  });

  test("a model without memory flickers, and gets its memory back", async () => {
    open(<RegimeLab />);
    await tab("Casser");
    expect(screen.getByRole("button", { name: /^Retirer la mémoire/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    const without = number("Changements de régime (filtrées)");
    await press("avec");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
    expect(number("Changements de régime (filtrées)")).toBeLessThan(without / 1.5);
  });

  test("looking ahead flatters the strategy until the probabilities are the filtered ones", async () => {
    open(<RegimeLab />);
    await tab("Casser");
    await challenge("Regarder le futur");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await press("filtrées, réestimées chaque année");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  }, 60000);

  test("ten years is too short to estimate the regimes, twenty are enough", async () => {
    open(<RegimeLab />);
    await tab("Casser");
    await challenge("Très peu d’histoire");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    slide("Combien de mois d’histoire ?", 240);
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("the isolated crash is calmed only by a model that does not think agitation lasts", async () => {
    open(<RegimeLab />);
    await tab("Casser");
    await challenge("Un krach isolé");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    slide("Quelle chance de rester agité ?", 0.6);
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });
});

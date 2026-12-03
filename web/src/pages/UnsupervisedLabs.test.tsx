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

describe("principal components", () => {
  test("turning the line changes the variance, largest at the first component", () => {
    open(<PcaLab />);
    expect(stat("Part de PC1")).toBe("88,7 %");
    expect(stat("Variance le long de l'angle")).toBe("1343");
    slide("Dans quelle direction regarder ?", 135);
    expect(stat("Variance le long de l'angle")).toBe("171");
    expect(row("Composantes à la main", /Valeurs propres/)).toHaveTextContent("λ₁ = 1343");
  });

  test("mixed units move the first component, standardizing brings it back", async () => {
    open(<PcaLab />);
    await press("Mélanger les unités");
    expect(stat("Angle de PC1")).toBe("90°");
    await press("standardisées");
    expect(stat("Angle de PC1")).toBe("45°");
  });

  test("one crisis month lowers the share of the first component", async () => {
    open(<PcaLab />);
    await press("Ajouter un mois de crise");
    expect(number("Part de PC1")).toBeLessThan(80);
    verdict(/Un seul mois de crise/);
  });

  test("three components rebuild the curve far better than one", async () => {
    open(<PcaLab />);
    await press("Garder une seule composante");
    const one = number("Erreur sur tous les mois (pb)");
    slide("Combien de composantes garder ?", 3);
    expect(number("Erreur sur tous les mois (pb)")).toBeLessThan(one / 2);
    expect(number("Variance gardée")).toBeGreaterThan(97);
  });

  test("levels are mostly the passing of time", async () => {
    open(<PcaLab />);
    await press("Analyser les niveaux");
    expect(Math.abs(number("Score PC1 contre la date"))).toBeGreaterThan(0.8);
  });

  test("a new era needs new weights", async () => {
    open(<PcaLab />);
    await press("Changer d'époque");
    const old = number("Erreur sur tous les mois (pb)");
    await press("réestimés");
    expect(number("Erreur sur tous les mois (pb)")).toBeLessThan(old / 1.5);
  });
});

describe("k-means", () => {
  test("the bad-looking opening start still ends at the best grouping", () => {
    open(<KMeansLab />);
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
    await press("Un mauvais départ");
    expect(said()).toBe("Moins bon que le meilleur de 40 départs : un autre départ ferait mieux.");
  });

  test("the settings are asked in plain words", () => {
    open(<KMeansLab />);
    expect(screen.getByRole("slider", { name: "Combien de groupes ?" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Quelle forme ?" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Quelle unité pour x₂ ?" })).toBeInTheDocument();
  });

  test("a trapped start stays far from the best", async () => {
    open(<KMeansLab />);
    await press("Un mauvais départ");
    expect(number("Critère WCSS")).toBeGreaterThan(3 * number("Meilleur de 40 départs"));
  });

  test.each([
    ["Des groupes allongés", /coupe les bandes/],
    ["Des tailles inégales", /mord sur le grand groupe/],
    ["Un point isolé", /\(groupe de 1\)/],
    ["Oublier de standardiser", /Standardisez/],
    ["Minimiser le critère pour choisir k", /baisse toujours/],
    ["Se contenter d'un départ", /aucun n'atteint le meilleur/],
  ])("%s", async (name, text) => {
    open(<KMeansLab />);
    await press(name);
    verdict(text);
  });

  test("the best of a hundred starts recovers the industry families", async () => {
    open(<KMeansLab />);
    await tab("Les industries");
    expect(row("Les groupes trouvés", /Techno 1/)).toHaveTextContent("Techno 7");
    expect(number("Corrélation dans un groupe")).toBeGreaterThan(number("Corrélation entre groupes"));
  });

  test("the industries have their result card too, in a sentence that follows the groups shown", async () => {
    open(<KMeansLab />);
    await tab("Les industries");
    const card = () => screen.getByRole("region", { name: "Résultat" });
    expect(within(card()).getByText("Critère affiché", { selector: "dt" })).toBeInTheDocument();
    expect(card().querySelector("p")!.textContent).toMatch(/bougent plus ensemble/);
    expect(screen.getByRole("group", { name: "Quels groupes afficher ?" })).toBeInTheDocument();
    await press("un seul départ");
    expect(card().querySelector("p")!.textContent).toMatch(/^Le lancement 1 /);
  });

  test("large criteria are written in full, not as powers of ten", async () => {
    open(<KMeansLab />);
    await press("Minimiser le critère pour choisir k");
    expect(document.body.textContent).toMatch(/14\s296 avec 2 groupes/);
    expect(document.body.textContent).not.toMatch(/\de\+\d/);
  });

  test("the hand calculation ends with centres 2 and 9", () => {
    open(<KMeansLab />);
    const rows = within(screen.getByRole("table", { name: "k-means à la main" })).getAllByRole("row");
    expect(rows[rows.length - 1]).toHaveTextContent("2,00 ; 9,00");
  });
});

describe("regime detection", () => {
  test("a crash looks turbulent, an ordinary month calm", () => {
    open(<RegimeLab />);
    expect(number("Agité, ce rendement seul")).toBeGreaterThan(50);
    slide("Quel rendement ce mois-ci ?", 1);
    expect(number("Agité, ce rendement seul")).toBeLessThan(30);
  });

  test("the filter is replayed month by month", async () => {
    open(<RegimeLab />);
    await tab("Mois par mois");
    const last = row("Un pas du filtre", /A priori/).textContent;
    await press("Étape précédente");
    expect(row("Un pas du filtre", /A priori/).textContent).not.toBe(last);
  });

  test("without memory the regimes flicker", async () => {
    open(<RegimeLab />);
    await press("Retirer la mémoire");
    verdict(/Avec la mémoire/);
    const without = number("Changements de régime (filtrées)");
    await press("avec");
    expect(number("Changements de régime (filtrées)")).toBeLessThan(without / 1.5);
  });

  test("looking ahead flatters the strategy", async () => {
    open(<RegimeLab />);
    await press("Regarder le futur");
    expect(number("Sharpe, lissées")).toBeGreaterThan(number("Sharpe, filtrées") + 0.2);
  });

  test("the real-time verdict counts its draws", async () => {
    open(<RegimeLab />);
    await press("Estimer en temps réel");
    verdict(/Sur 20 tirages/);
  }, 60000);

  test("the isolated crash falls in a calm spell, and the wait to calm down is counted from it", async () => {
    open(<RegimeLab />);
    await press("Un krach isolé");
    const text = screen.getByText(/Un krach de −25 %/, { selector: "p.verdict" }).textContent!;
    expect(Number(text.match(/de (\d+) % le mois d'avant/)![1])).toBeLessThan(30);
    const wait = Number(text.match(/que (\d+) mois plus tard/)![1]);
    const filtered = () => number("Agité, filtrée");
    for (let month = 1; month < wait; month++) await press("Étape suivante");
    expect(filtered()).toBeGreaterThan(50);
    await press("Étape suivante");
    expect(filtered()).toBeLessThanOrEqual(50);
  }, 20000);

  test.each([
    ["Un seul régime à queues épaisses", /en « trouve » deux/],
    ["Très peu d'histoire", /Trop peu d'épisodes/],
    ["Un krach isolé", /Un krach de −25 %/],
  ])("%s", async (name, text) => {
    open(<RegimeLab />);
    await press(name);
    verdict(text);
  });
});

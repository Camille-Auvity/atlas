import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test } from "vitest";
import KMeansLab from "./KMeansLab";
import PcaLab from "./PcaLab";
import RegimeLab from "./RegimeLab";

const stat = (name: string | RegExp) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const number = (name: string | RegExp) => Number(stat(name).replace(/ (%|mois)$/, "").replace(",", ".").replace("−", "-"));
const press = (name: string | RegExp) => userEvent.setup().click(screen.getByRole("button", { name }));
const slide = (name: string, value: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(value) } });
const verdict = (text: RegExp) => expect(screen.getByText(text, { selector: "p.verdict" })).toBeInTheDocument();
const row = (table: string, name: RegExp) => within(screen.getByRole("table", { name: table })).getByRole("row", { name });

describe("principal components: a lesson, a workshop, a memo", () => {
  const challenge = (name: string) => press(new RegExp(`^${name}`));
  // The workshop has the settings and the result card; the lesson is at `/`, the memo at `/?moment=memo`.
  const open = (page: React.JSX.Element, route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}>{page}</MemoryRouter>);

  test("turning the line changes the variance, largest at the first component", () => {
    open(<PcaLab />);
    expect(screen.getByRole("tab", { name: /^Atelier/ })).toHaveAttribute("aria-selected", "true");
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
    open(<PcaLab />, "/?moment=casser");
    expect(screen.getByRole("button", { name: /^Mélanger les unités/ })).toHaveAttribute("aria-pressed", "true");
    expect(stat("Angle de PC1")).toBe("90°");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await press("standardisées");
    expect(stat("Angle de PC1")).toBe("45°");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("one crisis month lowers the share of the first component", async () => {
    open(<PcaLab />, "/?moment=casser");
    await challenge("Ajouter un mois de crise");
    expect(number("Part de PC1")).toBeLessThan(80);
    verdict(/Un seul mois de crise/);
    await press("non, le retirer");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("three components rebuild the curve far better than one", async () => {
    open(<PcaLab />, "/?moment=casser");
    await challenge("Garder une seule composante");
    const one = number("Erreur sur tous les mois (pb)");
    slide("Combien de composantes garder ?", 3);
    expect(number("Erreur sur tous les mois (pb)")).toBeLessThan(one / 2);
    expect(number("Variance gardée")).toBeGreaterThan(97);
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("levels are mostly the passing of time", async () => {
    open(<PcaLab />, "/?moment=casser");
    await challenge("Analyser les niveaux");
    expect(Math.abs(number("Score PC1 contre la date"))).toBeGreaterThan(0.8);
    await press("variations");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("a new era needs new weights", async () => {
    open(<PcaLab />, "/?moment=casser");
    await challenge("Changer d’époque");
    const old = number("Erreur sur tous les mois (pb)");
    await press("réestimés");
    expect(number("Erreur sur tous les mois (pb)")).toBeLessThan(old / 1.5);
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("the going-further sheet holds the hand calculation, with the figures of the session", async () => {
    open(<PcaLab />, "/");
    await userEvent.click(screen.getByText("L’idée en mots simples, la formule en direct et le calcul à la main"));
    expect(screen.getByRole("heading", { name: "À retenir" })).toBeInTheDocument();
    expect(row("Composantes à la main", /Valeurs propres/)).toHaveTextContent("λ₁ = 1343");
    expect(row("Cours et simulation", /Part de PC1/)).toHaveTextContent("89,0 %");
  });
});

describe("principal components: the lesson", () => {
  const lesson = (route = "/") => render(<MemoryRouter initialEntries={[route]}><PcaLab /></MemoryRouter>);
  const reading = (re: RegExp) => screen.getByText(re, { selector: "p.see" });
  const quizOf = (re: RegExp) => screen.getByText(re).closest(".quiz") as HTMLElement;

  test("it opens on the lesson: six steps, with the chart that stays in view", () => {
    lesson();
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Deux taux qui bougent ensemble", "La meilleure direction", "Trente taux, quelques nombres", "Lire les composantes", "Quand l’ACP se trompe", "Et avec de vraies données ?",
    ]);
    expect(document.querySelector("svg.viz")).not.toBeNull();
  });

  test("the first step reads the variance of the projections along the chosen direction", () => {
    lesson();
    expect(reading(/^À 16°, les projections portent 70,5 % de la variance totale \(1068 sur 1514 pb²\)\./)).toBeInTheDocument();
    fireEvent.change(screen.getByRole("slider", { name: "Dans quelle direction regarder ?" }), { target: { value: "135" } });
    expect(reading(/^À 135°, les projections portent 11,3 % de la variance totale \(171 sur 1514 pb²\)\./)).toBeInTheDocument();
  });

  test("the best direction is found from the covariance, and the sentence to keep waits for the answer", async () => {
    lesson();
    expect(screen.queryByText(/la première composante, PC1, est la direction de plus grande variance/)).not.toBeInTheDocument();
    const quiz = quizOf(/^Où la variance des projections est-elle la plus grande/);
    await userEvent.click(within(quiz).getByRole("button", { name: "à 45°" }));
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. À 0°, la variance vaut \d+ ; à 90°, \d+ ; à 45°, 1343, le maximum/);
    expect(screen.getByText(/la première composante, PC1, est la direction de plus grande variance/)).toBeInTheDocument();
    expect(reading(/^Vous êtes sur PC1/)).toBeInTheDocument();
  });

  test("the number of components to keep comes from the shares of variance", async () => {
    lesson();
    const quiz = quizOf(/^Combien de composantes faut-il pour garder au moins 95 % de la variance/);
    await userEvent.click(within(quiz).getByRole("button", { name: "2 composantes" }));
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. En cumulé, 88,\d %? avec 1, puis 9\d,\d %? avec 2\./);
    expect(reading(/^Avec 2 composantes, il reste/)).toBeInTheDocument();
  });

  test("the weights of the three first components change sign 0, 1 then 2 times: the level, the slope, the curvature", async () => {
    lesson();
    expect(reading(/^Les poids de PC1 changent de signe 0 fois, ceux de PC2 1 fois, ceux de PC3 2 fois/)).toBeInTheDocument();
    const quiz = quizOf(/^PC1 a tous ses poids du même signe/);
    await userEvent.click(within(quiz).getByRole("button", { name: "le niveau de la courbe" }));
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\./);
  });

  test("the unit decides the direction: in percent the first component lies along the 10-year rate", async () => {
    lesson();
    expect(reading(/^PC1 est à 45° et porte 88,7 % de la variance\./)).toBeInTheDocument();
    const quiz = quizOf(/^Le taux à 2 ans passe en %/);
    await userEvent.click(within(quiz).getByRole("button", { name: "elle se couche sur le 10 ans (90°)" }));
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. PC1 passe de 45° à 90° et « explique » \d+,\d %/);
    expect(reading(/^PC1 est à 90° et porte \d+,\d % de la variance\. Le 10 ans écrase le 2 ans/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "standardisées" }));
    expect(reading(/^PC1 est à 45° et porte .* Les deux taux comptent à égalité/)).toBeInTheDocument();
  });

  test("the memo gathers the formula, the pitfalls and the links", () => {
    lesson("/?moment=memo");
    expect(screen.getByRole("tab", { name: /^Mémo/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Des unités mélangées")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "k-means" }).some((a) => a.getAttribute("href") === "/k-means")).toBe(true);
  });
});

describe("k-means: a lesson, a workshop, a memo", () => {
  const challenge = (name: string) => press(new RegExp(`^${name}`));
  // The workshop has the settings and the result card; the lesson is at `/`, the memo at `/?moment=memo`.
  const open = (page: React.JSX.Element, route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}>{page}</MemoryRouter>);

  test("the bad-looking opening start still ends at the best grouping", () => {
    open(<KMeansLab />);
    expect(screen.getByRole("tab", { name: /^Atelier/ })).toHaveAttribute("aria-selected", "true");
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
    await press("Défis");
    expect(screen.getByRole("button", { name: /^Un mauvais départ/ })).toHaveAttribute("aria-pressed", "true");
    expect(number("Critère WCSS")).toBeGreaterThan(3 * number("Meilleur de 40 départs"));
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await press("le meilleur de 40 départs");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("a finer unit for x₂ misleads the groups until it is the same as x₁", async () => {
    open(<KMeansLab />);
    await press("Défis");
    await challenge("Oublier de standardiser");
    expect(number("Bien classés (vrais groupes)")).toBeLessThan(90);
    await press("comme x₁");
    expect(number("Bien classés (vrais groupes)")).toBe(100);
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("the criterion alone does not choose k: the families are found at 6 groups", async () => {
    open(<KMeansLab />);
    await press("Défis");
    await challenge("Minimiser le critère pour choisir k");
    verdict(/baisse toujours/);
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    slide("Combien de groupes ?", 6);
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("a single start ends above the best of a hundred", async () => {
    open(<KMeansLab />);
    await press("Défis");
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
    await press("Défis");
    await challenge("Minimiser le critère pour choisir k");
    expect(document.body.textContent).toMatch(/14\s296 avec 2 groupes/);
    expect(document.body.textContent).not.toMatch(/\de\+\d/);
  });

  test("the hand calculation ends with centres 2 and 9, in the lesson", () => {
    open(<KMeansLab />, "/");
    expect(screen.getByRole("heading", { name: "À retenir" })).toBeInTheDocument();
    const rows = within(screen.getByRole("table", { name: "k-means à la main" })).getAllByRole("row");
    expect(rows[rows.length - 1]).toHaveTextContent("2,00 ; 9,00");
  });
});

describe("k-means: the lesson", () => {
  const lesson = (route = "/") => render(<MemoryRouter initialEntries={[route]}><KMeansLab /></MemoryRouter>);
  const reading = (re: RegExp) => screen.getByText(re, { selector: "p.see" });

  test("it opens on the lesson: five steps, with the chart that stays in view", () => {
    lesson();
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Pas de cible : on cherche des groupes", "Deux gestes, répétés", "Où s’arrête-t-il ?", "Quand k-means se trompe", "Et avec de vraies données ?",
    ]);
  });

  test("the first step places k centres and says that no point has a group yet", () => {
    lesson();
    expect(reading(/^3 centres posés\./)).toBeInTheDocument();
    fireEvent.change(screen.getByRole("slider", { name: "Combien de groupes ?" }), { target: { value: "5" } });
    expect(reading(/^5 centres posés\./)).toBeInTheDocument();
  });

  test("the two moves are replayed half-step by half-step, and the algorithm says when it stops", async () => {
    lesson();
    expect(screen.getByText("critère", { exact: false, selector: "span" })).toHaveTextContent("WCSS = –");
    await press("Demi-tour suivant");
    expect(reading(/tour 1 : chaque point rejoint le centre le plus proche/)).toBeInTheDocument();
    await press("Demi-tour suivant");
    expect(reading(/tour 1 : chaque centre va au milieu de ses points — critère \d/)).toBeInTheDocument();
    for (let i = 0; i < 40 && !screen.getByRole("button", { name: "Demi-tour suivant" }).hasAttribute("disabled"); i++) await press("Demi-tour suivant");
    expect(screen.getByRole("button", { name: "Demi-tour suivant" })).toBeDisabled();
    expect(reading(/Plus rien ne change : l’algorithme s’arrête\./)).toBeInTheDocument();
  });

  test("the question about where it stops is answered from 40 real runs, not from a figure written down", async () => {
    lesson();
    expect(reading(/^Choisissez une réponse, ou regardez un départ\./)).toBeInTheDocument();
    expect(screen.queryByText(/sur un minimum local qui dépend du départ/)).not.toBeInTheDocument(); // it would give the answer away
    const question = screen.getByText(/^On relance avec un autre départ au hasard, 40 fois/).closest(".quiz") as HTMLElement;
    await userEvent.click(within(question).getByRole("button", { name: "Presque toujours, pas à coup sûr" }));
    expect(within(question).getByRole("status")).toHaveTextContent(/^Exact\. Sur 40 départs au hasard, \d+ arrivent au meilleur critère \(\d+,\d+\) ; les autres s’arrêtent plus haut, jusqu’à \d+,\d+\./);
    expect(screen.queryByText(/^Choisissez une réponse/)).not.toBeInTheDocument();
    expect(screen.getByText(/sur un minimum local qui dépend du départ/)).toBeInTheDocument();
  });

  test("the worst start can be looked at, and it stops higher than the best", async () => {
    lesson();
    await press("Voir le pire départ");
    expect(screen.queryByText(/^Choisissez une réponse/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Demi-tour suivant" })).toBeDisabled();
  });

  test("the last step sends to the workshop", async () => {
    lesson();
    await press("Ouvrir l’atelier");
    expect(screen.getByRole("tab", { name: /^Atelier/ })).toHaveAttribute("aria-selected", "true");
  });

  test("the memo gives the criterion, the pitfalls and the way on", () => {
    lesson("/?moment=memo");
    for (const h of ["En une phrase", "La formule", "Ce qui peut mal tourner"]) expect(screen.getByRole("heading", { name: h })).toBeInTheDocument();
  });
});

describe("regime detection: a lesson, a workshop, a memo", () => {
  const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><RegimeLab /></MemoryRouter>);
  const challenge = (name: string) => press(new RegExp(`^${name}`));
  const reading = (re: RegExp) => screen.getByText(re, { selector: "p.see" });
  const quizOf = (re: RegExp) => screen.getByText(re).closest(".quiz") as HTMLElement;

  test("a crash looks turbulent, an ordinary month calm", () => {
    open();
    expect(number("Agité, ce rendement seul")).toBeGreaterThan(50);
    slide("Quel rendement ce mois-ci ?", 1);
    expect(number("Agité, ce rendement seul")).toBeLessThan(30);
  });

  test("the first part asks one setting, the next ones are a step further", async () => {
    open();
    expect(screen.queryByRole("slider", { name: "À partir de quand afficher ?" })).not.toBeInTheDocument();
    await press("Mois par mois");
    expect(screen.getByRole("slider", { name: "À partir de quand afficher ?" })).toBeInTheDocument();
    expect(screen.getByRole("slider", { name: "Quelle chance de rester agité ?" })).toBeInTheDocument();
  });

  test("the filter is replayed month by month, and its step is written out in going further", async () => {
    open("/");
    await userEvent.click(screen.getByText("L’idée en mots simples, la formule en direct et un pas du filtre à la main"));
    const last = row("Un pas du filtre", /A priori/).textContent;
    await press("Mois suivant");
    expect(row("Un pas du filtre", /A priori/).textContent).not.toBe(last);
  });

  test("the backtest part compares the strategies and the course", async () => {
    open();
    await press("Le backtest");
    expect(number("Sharpe, lissées")).toBeGreaterThan(number("Sharpe, filtrées") + 0.2);
    expect(row("Résultats du backtest", /Probabilités lissées/)).toHaveTextContent("0,94");
  });

  test.each([
    ["un seul régime, queues épaisses", /en « trouve » deux/],
    ["dix ans seulement", /120 mois seulement/],
  ])("other data: %s", async (kind, text) => {
    open();
    await press(kind);
    expect(document.querySelector(".result p")!.textContent).toMatch(text);
  });

  test("a model without memory flickers, and gets its memory back", async () => {
    open("/?moment=casser");
    expect(screen.getByRole("button", { name: /^Retirer la mémoire/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    const without = number("Changements de régime (filtrées)");
    await press("avec");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
    expect(number("Changements de régime (filtrées)")).toBeLessThan(without / 1.5);
  });

  test("looking ahead flatters the strategy until the probabilities are the filtered ones", async () => {
    open("/?moment=casser");
    await challenge("Regarder le futur");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await press("filtrées, réestimées chaque année");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  }, 60000);

  test("ten years is too short to estimate the regimes, twenty are enough", async () => {
    open("/?moment=casser");
    await challenge("Très peu d’histoire");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    slide("Combien de mois d’histoire ?", 240);
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("the isolated crash is calmed only by a model that does not think agitation lasts", async () => {
    open("/?moment=casser");
    await challenge("Un krach isolé");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    slide("Quelle chance de rester agité ?", 0.6);
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("the memo gives the criterion, the pitfalls and the way on", () => {
    open("/?moment=memo");
    for (const h of ["En une phrase", "La formule", "Ce qui peut mal tourner"]) expect(screen.getByRole("heading", { name: h })).toBeInTheDocument();
    const hrefs = screen.getAllByRole("link").map((a) => a.getAttribute("href"));
    expect(hrefs).toEqual(expect.arrayContaining(["/melanges-gaussiens", "/k-means", "/dbscan", "/classification-hierarchique"]));
  });

  test("the lesson opens on four steps and a fifth that leads to the workshop", () => {
    open("/");
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Un rendement, deux régimes", "Le filtre se souvient", "Ne pas regarder le futur", "Le nombre de régimes est une hypothèse", "Et si on casse les réglages ?",
    ]);
  });

  test("a month at −8 % alone is turbulent with 92 %, and even a month at +1 % keeps 21 %", async () => {
    open("/");
    const quiz = quizOf(/^Pris seul, sans rien savoir des mois d’avant, un mois à −8 %/);
    await userEvent.setup().click(within(quiz).getByRole("button", { name: "plus de 70 %" }));
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 92 % : à −8 %, la loi agitée \(écart-type 5,7 %\) est bien plus probable que la calme \(3,0 %\)\. Pour un mois à \+1 %, la probabilité est encore de 21 %/);
    expect(reading(/^Pris seul, ce rendement vient plus probablement du régime agité/)).toBeInTheDocument();
  });

  test("a month at −9,8 % takes the filter from 26 % to 97 % of turbulence, and the sentence to keep waits for the answer", async () => {
    open("/");
    expect(screen.queryByText(/les régimes ont une mémoire : l’agitation dure\. Le filtre combine/)).not.toBeInTheDocument();
    const quiz = quizOf(/^Au mois « année 23, mois 8 », le rendement est de −9,8 %/);
    await userEvent.setup().click(within(quiz).getByRole("button", { name: "plus de 90 %" }));
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 97 % : à −9,8 %, la loi agitée explique le mois bien mieux que la calme, et le filtre passe de 26 % à 97 %/);
    expect(screen.getByText(/les régimes ont une mémoire : l’agitation dure\. Le filtre combine/)).toBeInTheDocument();
  });

  test("the smoothed probabilities have the best Sharpe, 0,90 against 0,52, but look at the future", async () => {
    open("/");
    const quiz = quizOf(/^Laquelle de ces trois façons de décider a le meilleur Sharpe/);
    await userEvent.setup().click(within(quiz).getByRole("button", { name: "probabilités lissées" }));
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Sharpe : lissées 0,90, filtrées 0,52, toujours investi 0,51\. Mais les lissées regardent le futur.* le Sharpe tombe à 0,56/);
  });

  test("fat tails alone make the two-regime model find a second regime lasting 2,2 months", async () => {
    open("/");
    const quiz = quizOf(/^Sur des rendements d’un seul régime à queues épaisses/);
    await userEvent.setup().click(within(quiz).getByRole("button", { name: "Oui, il en « trouve » deux" }));
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Il en trouve deux, d’écarts-types 3,2 % et 6,6 %, le second ne durant que 2,2 mois en moyenne/);
    expect(reading(/^Un seul régime, mais des queues épaisses/)).toBeInTheDocument();
  });
});

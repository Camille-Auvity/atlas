import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { FicheLayers } from "./FicheLayers";
import { Do, Lesson, See, Step } from "./Lesson";
import { MemoSheet } from "./Memo";
import { Quiz, SelfCheck } from "./Quiz";
import { useLayer } from "./useLayer";
import { useReplay } from "./useReplay";

afterEach(() => { cleanup(); vi.useRealTimers(); });

/** Shows the address, to see what a click on a layer wrote there. */
const Where = () => <output data-testid="where">{useLocation().search}</output>;

const wrap = (route: string) => ({ children }: { children: React.ReactNode }) => (
  <MemoryRouter initialEntries={[route]}>{children}</MemoryRouter>
);

describe("useLayer: which layer of the fiche is open", () => {
  const read = (route: string) => renderHook(() => useLayer(), { wrapper: wrap(route) }).result.current;

  test("the lesson is the default, and the workshop starts free", () => {
    const [layer, , mode] = read("/");
    expect([layer, mode]).toEqual(["lecon", "free"]);
  });

  test("the new addresses open the workshop and the memo", () => {
    expect(read("/?moment=atelier").slice(0, 1)).toEqual(["atelier"]);
    expect(read("/?moment=memo").slice(0, 1)).toEqual(["memo"]);
  });

  test("the old addresses still work: Manipulate and Break are the workshop, Course is the memo", () => {
    expect([read("/?moment=manipuler")[0], read("/?moment=manipuler")[2]]).toEqual(["atelier", "free"]);
    expect([read("/?moment=casser")[0], read("/?moment=casser")[2]]).toEqual(["atelier", "challenges"]);
    expect([read("/?moment=defis")[0], read("/?moment=defis")[2]]).toEqual(["atelier", "challenges"]);
    expect(read("/?moment=cours")[0]).toBe("memo");
  });

  test("an address nobody knows opens the lesson", () => {
    expect(read("/?moment=nimporte")[0]).toBe("lecon");
  });
});

describe("useReplay: a run drawn one step at a time", () => {
  beforeEach(() => vi.useFakeTimers());

  test("play draws the steps one after the other and stops at the end", () => {
    const { result } = renderHook(() => useReplay(3, 100));
    expect(result.current.count).toBe(0);
    act(() => result.current.play());
    expect(result.current.playing).toBe(true);
    act(() => { vi.advanceTimersByTime(100); });
    expect(result.current.count).toBe(1);
    // Each step is drawn, then the next one is scheduled: the timer is set again after every render.
    act(() => { vi.advanceTimersByTime(100); });
    act(() => { vi.advanceTimersByTime(100); });
    expect(result.current.count).toBe(3);
    expect(result.current.playing).toBe(false);
  });

  test("show draws exactly that many steps, clamped to the run, and stops the replay", () => {
    const { result } = renderHook(() => useReplay(5, 100));
    act(() => result.current.play());
    act(() => result.current.show(2));
    expect(result.current.count).toBe(2);
    expect(result.current.playing).toBe(false);
    act(() => { vi.advanceTimersByTime(1000); });
    expect(result.current.count).toBe(2);
    act(() => result.current.show(99));
    expect(result.current.count).toBe(5);
    act(() => result.current.show(-4));
    expect(result.current.count).toBe(0);
  });

  test("play restarts from the first step", () => {
    const { result } = renderHook(() => useReplay(4, 100));
    act(() => result.current.show(4));
    act(() => result.current.play());
    expect(result.current.count).toBe(0);
    expect(result.current.playing).toBe(true);
  });
});

describe("Quiz: predict, then be told why", () => {
  const ask = (onAnswer?: (n: number) => void) =>
    render(<Quiz question="Que vaut 1 + 1 ?" options={["1", "2", "3"]} right={1} why={(p) => `choisi ${p}`} onAnswer={onAnswer} />);

  test("nothing is said before the answer", () => {
    ask();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  test("a right answer is confirmed, with the reason", async () => {
    const seen = vi.fn();
    ask(seen);
    await userEvent.click(screen.getByRole("button", { name: "2" }));
    expect(screen.getByRole("status")).toHaveTextContent("Exact. choisi 1");
    expect(seen).toHaveBeenCalledWith(1);
  });

  test("a wrong answer is said to be wrong, shows the right one, and cannot be changed", async () => {
    const seen = vi.fn();
    ask(seen);
    await userEvent.click(screen.getByRole("button", { name: "3" }));
    expect(screen.getByRole("status")).toHaveTextContent("Pas tout à fait. choisi 2");
    expect(screen.getByRole("button", { name: "2" })).toHaveClass("right");
    expect(screen.getByRole("button", { name: "3" })).toHaveClass("wrong");
    for (const b of screen.getAllByRole("button")) expect(b).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "1" }));
    expect(seen).toHaveBeenCalledTimes(1);
  });

  test("the self-check holds one independent quiz per question", async () => {
    render(<SelfCheck items={[
      { question: "A ?", options: ["oui", "non"], right: 0, why: "parce que A" },
      { question: "B ?", options: ["oui", "non"], right: 1, why: "parce que B" },
    ]} />);
    expect(screen.getByRole("heading", { name: "Vérifiez-vous" })).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole("button", { name: "oui" })[0]);
    expect(screen.getAllByRole("status")).toHaveLength(1);
    expect(screen.getByRole("status")).toHaveTextContent("parce que A");
  });
});

describe("Lesson: one chart, and the step being used", () => {
  const lesson = () => render(
    <Lesson stage={(active) => <p data-testid="stage">étape {active}</p>}>
      <Step title="Premier" keep="une phrase à garder"><Do><input aria-label="un" /></Do><See>vu 1</See></Step>
      <Step title="Second"><Do><input aria-label="deux" /></Do></Step>
    </Lesson>,
  );

  test("the chart follows the step that has the focus, and that step is marked", async () => {
    lesson();
    expect(screen.getByTestId("stage")).toHaveTextContent("étape 0");
    await userEvent.click(screen.getByLabelText("deux"));
    expect(screen.getByTestId("stage")).toHaveTextContent("étape 1");
    expect(screen.getByRole("heading", { name: "Second" }).closest("li")).toHaveClass("on");
    expect(screen.getByRole("heading", { name: "Premier" }).closest("li")).not.toHaveClass("on");
  });

  test("a pointer press on a step is enough to make it the active one", () => {
    lesson();
    fireEvent.pointerDown(screen.getByLabelText("deux"));
    expect(screen.getByTestId("stage")).toHaveTextContent("étape 1");
  });

  test("the sentence to keep is shown under its step", () => {
    lesson();
    expect(screen.getByText("une phrase à garder").closest("p")).toHaveTextContent("Retenez : une phrase à garder");
  });

  test("a plain chart, not a function of the step, is drawn as it is", () => {
    render(<Lesson stage={<p>le graphique</p>}><Step title="Seul"><p>x</p></Step></Lesson>);
    expect(screen.getByText("le graphique")).toBeInTheDocument();
  });
});

describe("MemoSheet: the page to revise from", () => {
  test("it holds the six sections, and leaves out 'À savoir' when there is nothing to know", () => {
    render(
      <MemoryRouter>
        <MemoSheet summary="résumé" formula={<code>y = a x + b</code>} use={["cas 1", "cas 2"]}
          pitfalls={[{ name: "Piège", text: "ne pas faire" }]} see={[{ to: "/autre", name: "Autre fiche" }]} source="Source X" />
      </MemoryRouter>,
    );
    for (const h of ["En une phrase", "La formule", "Quand l’utiliser", "Ce qui peut mal tourner", "Voir aussi"])
      expect(screen.getByRole("heading", { name: h })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "À savoir" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Autre fiche" })).toHaveAttribute("href", "/autre");
    expect(screen.getByText("Source X")).toBeInTheDocument();
  });
});

describe("FicheLayers: a lesson, a workshop, a memo", () => {
  const fiche = (route = "/") => render(
    <MemoryRouter initialEntries={[route]}>
      <FicheLayers to="/descente-de-gradient" title="Titre" lead="Chapeau" goals={["comprendre"]} minutes={7}
        lesson={() => <input aria-label="curseur" />}
        free={() => <p>atelier libre</p>}
        challenges={() => <p>atelier défis</p>}
        memo={() => <p>le mémo</p>} />
      <Where />
    </MemoryRouter>,
  );
  const tab = (name: RegExp) => screen.getByRole("tab", { name });

  test("it opens on the lesson, with three tabs", () => {
    fiche();
    expect(screen.getAllByRole("tab")).toHaveLength(3);
    expect(tab(/^Leçon/)).toHaveAttribute("aria-selected", "true");
    expect(screen.getByLabelText("curseur")).toBeVisible();
    expect(screen.queryByText("atelier libre")).not.toBeInTheDocument();
  });

  test("a click on a tab shows its layer and writes it in the address; the lesson leaves no trace there", async () => {
    fiche();
    await userEvent.click(tab(/^Mémo/));
    expect(screen.getByText("le mémo")).toBeInTheDocument();
    expect(screen.getByTestId("where")).toHaveTextContent("?moment=memo");
    await userEvent.click(tab(/^Leçon/));
    expect(screen.getByTestId("where").textContent).toBe("");
  });

  test("the lesson is kept while another layer is shown: what was typed is still there", async () => {
    fiche();
    await userEvent.type(screen.getByLabelText("curseur"), "42");
    await userEvent.click(tab(/^Mémo/));
    expect(screen.getByLabelText("curseur", { selector: "input" })).not.toBeVisible();
    await userEvent.click(tab(/^Leçon/));
    expect(screen.getByLabelText("curseur")).toHaveValue("42");
  });

  test("the arrow keys move from one tab to the next, and wrap around", async () => {
    fiche();
    tab(/^Leçon/).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(tab(/^Atelier/)).toHaveAttribute("aria-selected", "true");
    expect(tab(/^Atelier/)).toHaveFocus();
    await userEvent.keyboard("{End}");
    expect(tab(/^Mémo/)).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowRight}");
    expect(tab(/^Leçon/)).toHaveAttribute("aria-selected", "true");
  });

  test("the old address of the Break tab opens the workshop on its challenges", () => {
    fiche("/?moment=casser");
    expect(tab(/^Atelier/)).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("atelier défis")).toBeInTheDocument();
  });

  test("the intent box tells the minutes and the goals", () => {
    fiche();
    expect(screen.getByText("comprendre")).toBeInTheDocument();
    expect(screen.getByText(/7/)).toBeInTheDocument();
  });
});

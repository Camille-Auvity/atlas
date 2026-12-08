import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import { LogLines } from "../components/lab/descentCharts";
import DescentLab from "./DescentLab";

// jsdom draws nothing, so it cannot turn a pointer position into chart units: the click lands where we say.
vi.mock("../lib/svg", () => ({ svgPoint: () => [600, 200] }));

describe("moving the starting point", () => {
  test("in the first part, the walk starts again from the new point", () => {
    SVGElement.prototype.setPointerCapture = () => {};
    render(<MemoryRouter initialEntries={["/?moment=atelier"]}><DescentLab /></MemoryRouter>);
    fireEvent.pointerDown(screen.getByRole("img", { name: "La perte selon b et les pas de la descente" }));
    expect(screen.getByText("pas 0 / 30")).toBeInTheDocument();
    expect(screen.queryByText("b après 0 pas")!.nextElementSibling).not.toHaveTextContent("0,000");
  });
});

describe("a level to stay under", () => {
  test("stays on the chart even when every value is far above it", () => {
    const { container } = render(
      <LogLines label="écart" xName="époque" span={2} count={2} goal={0.2} series={[{ name: "run", color: "red", values: [50, 30, 20] }]} />,
    );
    const ticks = [...container.querySelectorAll("text tspan")].map((t) => Number(t.textContent));
    expect(Math.min(...ticks)).toBeLessThanOrEqual(-1);
  });
});

describe("the lesson", () => {
  const lesson = (route = "/") => render(<MemoryRouter initialEntries={[route]}><DescentLab /></MemoryRouter>);
  const slide = (name: string, to: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(to) } });

  test("it opens on the lesson, with the five steps and the chart that stays in view", () => {
    lesson();
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Dans le brouillard, que sent-on ?", "Un pas, c’est quoi exactement ?", "Quelle taille de pas choisir ?",
      "Une question avant de regarder", "Et avec plusieurs paramètres ?",
    ]);
  });

  test("the first step reads the slope under the ball, and says which way it will go", () => {
    lesson();
    slide("Où placer la bille (b) ?", 7);
    expect(screen.getByText(/En b = 7,0, la pente vaut \+8,0 : positive.*On ira vers la gauche/)).toBeInTheDocument();
    slide("Où placer la bille (b) ?", 0);
    expect(screen.getByText(/En b = 0,0, la pente vaut .*6,0 : négative.*On ira vers la droite/)).toBeInTheDocument();
    slide("Où placer la bille (b) ?", 3);
    expect(screen.getByText(/La pente est nulle : aucune direction ne descend/)).toBeInTheDocument();
  });

  test("the step size decides the behaviour: 1 − 2η, and what is left of the gap", () => {
    lesson();
    slide("Quelle taille de pas (η) ?", 0.05);
    expect(screen.getByText(/1 − 2η = 0,90/)).toBeInTheDocument();
    expect(screen.getByText(/il reste 20,6 % de l’écart de départ/)).toBeInTheDocument();
  });

  test("the answer to the question about η = 1 is held back until the reader has guessed", async () => {
    lesson();
    slide("Où placer la bille (b) ?", 7);
    expect(screen.queryByText(/η = 1 est la frontière/)).not.toBeInTheDocument();
    const question = screen.getByText("Avec η = 1, que fait la bille, d’après vous ?").closest(".quiz") as HTMLElement;
    await userEvent.click(within(question).getByRole("button", { name: "Elle s’éloigne de plus en plus" }));
    expect(within(question).getByRole("status")).toHaveTextContent(/Pas tout à fait\. Avec η = 1, 1 − 2η = −1 : b passe de 7,0 à .*1,0, puis revient à 7,0/);
    expect(screen.getByText(/η = 1 est la frontière/)).toBeInTheDocument();
    expect(within(question).getByRole("button", { name: "Elle rebondit entre deux points, pour toujours" })).toHaveClass("right");
  });

  test("the workshop and the memo are one tab away, and the pointer button goes to the workshop", async () => {
    lesson();
    await userEvent.click(screen.getByRole("button", { name: "Ouvrir l’atelier" }));
    expect(screen.getByRole("tab", { name: /^Atelier/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("button", { name: "Explorer" })).toHaveAttribute("aria-pressed", "true");
  });

  test("the old address of the Break tab opens the workshop on its challenges", () => {
    lesson("/?moment=casser");
    expect(screen.getByRole("button", { name: "Défis" })).toHaveAttribute("aria-pressed", "true");
  });

  test("the memo gives the formula, the pitfalls and the way on", () => {
    lesson("/?moment=memo");
    for (const h of ["En une phrase", "La formule", "Ce qui peut mal tourner"]) expect(screen.getByRole("heading", { name: h })).toBeInTheDocument();
  });
});

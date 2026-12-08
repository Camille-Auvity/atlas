import { render, screen, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, test } from "vitest";
import { ClassifierDemo } from "../components/ClassifierDemo";
import LogisticRegression from "../pages/LogisticRegression";
import { LOGIT_CHALLENGES } from "./challenges/logistic";

// The share of right answers is "exactitude"; "précision" is kept for the share of justified alarms.

afterEach(cleanup);

test("the home classifier names the share of right answers exactitude", () => {
  render(<ClassifierDemo />);
  expect(screen.getByText(/^Exactitude/)).toBeInTheDocument();
  expect(screen.queryByText(/^Précision/)).not.toBeInTheDocument();
});

test("the logistic fiche and its rare-event challenge say exactitude too", async () => {
  render(<MemoryRouter initialEntries={["/?moment=atelier"]}><LogisticRegression /></MemoryRouter>);
  expect(screen.getByText("Exactitude", { selector: "dt" })).toBeInTheDocument();
  await userEvent.setup().click(screen.getByRole("button", { name: "Le seuil d’alerte" }));
  expect(screen.getByText("exactitude")).toBeInTheDocument();
  const rare = LOGIT_CHALLENGES.find((c) => c.id === "rare")!;
  expect(rare.story()).toMatch(/d’exactitude/);
  expect(rare.judge(rare.broken).figures.map(([label]) => label)).toContain("Exactitude");
});

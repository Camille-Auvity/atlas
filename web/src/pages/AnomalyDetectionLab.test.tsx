import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test } from "vitest";
import AnomalyDetection from "./AnomalyDetection";

afterEach(cleanup);

const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><AnomalyDetection /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const slide = (name: string, value: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(value) } });
const number = (text: string) => Number(text.replace(/\s*%$/, "").replace(",", "."));
const HEAD = "Anomalies parmi les scores les plus hauts";
const K = "Combien de voisins (k) ?";
const result = () => within(screen.getByRole("region", { name: "Résultat" }));

describe("anomaly detection: the workshop", () => {
  test("it opens on two densities with the distance: no anomaly among the highest scores, and says why", () => {
    open();
    expect(stat(HEAD)).toBe("0 / 10");
    expect(result().getByText(/les bords du nuage clairsemé/)).toBeInTheDocument();
  });

  test("the local factor finds most of them", async () => {
    open();
    await press("facteur local (LOF)");
    expect(stat(HEAD)).toBe("9 / 10");
    expect(result().getByText(/chaque point est jugé contre ses voisins/)).toBeInTheDocument();
  });

  test("on a single cloud, the distance is enough", async () => {
    open();
    await press("un seul nuage, des anomalies éparses");
    expect(number(stat(HEAD).split(" / ")[0])).toBeGreaterThanOrEqual(8);
    expect(result().getByText(/une distance suffit/)).toBeInTheDocument();
  });

  test("on the group world, a small k hides the group and k = 20 finds it whole", async () => {
    open();
    await press("un petit groupe d’anomalies serrées");
    await press("facteur local (LOF)");
    slide(K, 5);
    expect(stat(HEAD)).toBe("4 / 10");
    expect(result().getByText(/avec k = 5, une anomalie du petit groupe de 6/)).toBeInTheDocument();
    slide(K, 20);
    expect(stat(HEAD)).toBe("10 / 10");
  });

  test("the plane and the curve of k are drawn", async () => {
    open();
    expect(screen.getByRole("img", { name: "Score selon l’endroit du plan" })).toBeInTheDocument();
    await press("Choisir k");
    expect(screen.getByRole("img", { name: "AUC des deux scores selon k" })).toBeInTheDocument();
  });

  test("the k part sets the two AUC side by side; the distance falls behind at k = 30 on two densities", async () => {
    open();
    await press("Choisir k");
    slide(K, 30);
    expect(number(stat("AUC du facteur local"))).toBeGreaterThan(0.99);
    expect(number(stat("AUC de la distance"))).toBeLessThan(0.9);
    expect(result().getByText(/Plus k grandit/)).toBeInTheDocument();
  });

  test("the threshold part: flagging the true 5 % keeps the alerts right, a third drowns them", async () => {
    open();
    await press("Où mettre le seuil");
    slide("Quelle part des points signaler ?", 5);
    expect(number(stat("Alertes justes"))).toBeGreaterThanOrEqual(90);
    slide("Quelle part des points signaler ?", 30);
    expect(number(stat("Alertes justes"))).toBeLessThan(25);
    expect(number(stat("Anomalies retrouvées"))).toBe(100);
  });
});

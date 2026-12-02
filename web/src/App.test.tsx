import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test } from "vitest";
import App from "./App";

describe("App routing", () => {
  test("home route shows the Atlas overview", async () => {
    render(<MemoryRouter initialEntries={["/"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { level: 1, name: /atlas/i })).toBeInTheDocument();
  });

  test("sidebar lists every fiche grouped into 5 sections, plus the brand link home", async () => {
    render(<MemoryRouter initialEntries={["/"]}><App /></MemoryRouter>);
    const nav = screen.getByRole("navigation", { name: /navigation principale/i });
    expect(within(nav).getAllByRole("link")).toHaveLength(7);
  });

  test("clicking the Ridge & LASSO link navigates to the existing fiche", async () => {
    render(<MemoryRouter initialEntries={["/"]}><App /></MemoryRouter>);
    const user = userEvent.setup();
    await user.click(screen.getByRole("link", { name: /ridge & lasso/i }));
    expect(await screen.findByRole("heading", { level: 1, name: /régularisation/i })).toBeInTheDocument();
  });

  test("an unknown path redirects home", async () => {
    render(<MemoryRouter initialEntries={["/inexistant"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { level: 1, name: /atlas/i })).toBeInTheDocument();
  });
});

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { PRESETS, run, type Point, type Relief } from "../../lib/demos/mountain";
import { OPENING_ANGLE, type Angle } from "../../lib/terrain3d";
import { Terrain3D } from "./terrainChart";

const valleys = PRESETS[0].relief;
const basin: Relief = [{ x: 0.55, y: 0.45, height: -1, width: 0.24 }];
const hill: Relief = [{ x: 0.5, y: 0.5, height: 1, width: 0.12 }];

const draw = (props: Partial<Parameters<typeof Terrain3D>[0]> = {}) => {
  const onAngle = vi.fn();
  const view = render(<Terrain3D relief={valleys} label="Le relief en 3D" walker={[0.35, 0.5]} angle={OPENING_ANGLE} onAngle={onAngle} {...props} />);
  return { ...view, onAngle };
};
const ball = () => document.querySelector("[data-ball]")!;
const at = (el: Element) => [Number(el.getAttribute("cx")), Number(el.getAttribute("cy"))];
/** Where in the drawing order the ball comes, among the patches of ground: how many are drawn after it. */
const drawnAfterBall = () => {
  const all = [...document.querySelectorAll("polygon, [data-ball]")];
  return all.length - 1 - all.indexOf(ball());
};

describe("the terrain in 3D", () => {
  test("is a labelled picture, cut into one patch per cell of the grid, with the ball on it", () => {
    draw();
    expect(screen.getByRole("img", { name: "Le relief en 3D" })).toBeInTheDocument();
    expect(document.querySelectorAll("polygon")).toHaveLength(40 * 40);
    expect(ball()).not.toBeNull();
  });

  test("the ball follows the walker", () => {
    const { rerender, onAngle } = draw();
    const before = at(ball());
    rerender(<Terrain3D relief={valleys} label="Le relief en 3D" walker={[0.7, 0.3]} angle={OPENING_ANGLE} onAngle={onAngle} />);
    expect(at(ball())).not.toEqual(before);
  });

  test("it is drawn where the descent is, not where it started, with the start ringed and the path laid on the ground", () => {
    const walk = run(valleys, [0.35, 0.5], 0.03, 80);
    draw({ here: walk.path[40], path: walk.path.slice(0, 41) });
    expect(at(ball())).not.toEqual(at(document.querySelector("[data-start]")!));
    expect(document.querySelectorAll("[data-path]")).toHaveLength(40);
  });

  test("a slope gets its arrow; flat ground at the bottom of a basin gets a ring in its place", () => {
    const { rerender, onAngle } = draw();
    expect(document.querySelector("[data-slope]")).not.toBeNull();
    rerender(<Terrain3D relief={basin} label="Le relief en 3D" walker={[0.55, 0.45]} angle={OPENING_ANGLE} onAngle={onAngle} />);
    expect(document.querySelector("[data-slope]")).toBeNull();
    expect(document.querySelector("[data-flat]")).not.toBeNull();
  });

  test("draws no arrow when it is told not to", () => {
    draw({ slope: false });
    expect(document.querySelector("[data-slope]")).toBeNull();
  });

  test("marks the lowest point when it is given", () => {
    const { rerender, onAngle } = draw();
    expect(document.querySelector("[data-low]")).toBeNull();
    rerender(<Terrain3D relief={valleys} label="Le relief en 3D" walker={[0.35, 0.5]} low={[0.74, 0.3] as Point} angle={OPENING_ANGLE} onAngle={onAngle} />);
    expect(document.querySelector("[data-low]")).not.toBeNull();
  });
});

describe("the view", () => {
  test("turns and tilts with its two sliders, one at a time", () => {
    const { onAngle } = draw();
    fireEvent.change(screen.getByRole("slider", { name: "Tourner la vue" }), { target: { value: "-60" } });
    expect(onAngle).toHaveBeenLastCalledWith({ turn: -60, tilt: OPENING_ANGLE.tilt });
    fireEvent.change(screen.getByRole("slider", { name: "Incliner la vue" }), { target: { value: "30" } });
    expect(onAngle).toHaveBeenLastCalledWith({ turn: OPENING_ANGLE.turn, tilt: 30 });
  });

  test("the patches are drawn again from the new angle", () => {
    const { rerender, onAngle } = draw();
    const before = document.querySelector("polygon")!.getAttribute("points");
    rerender(<Terrain3D relief={valleys} label="Le relief en 3D" walker={[0.35, 0.5]} angle={{ turn: 120, tilt: 35 }} onAngle={onAngle} />);
    expect(document.querySelector("polygon")!.getAttribute("points")).not.toBe(before);
  });

  test("seen straight from above, it is the map: the ball is where the map would put it", () => {
    const top: Angle = { turn: 0, tilt: 90 };
    const { rerender, onAngle } = draw({ angle: top });
    const [x1] = at(ball());
    rerender(<Terrain3D relief={valleys} label="Le relief en 3D" walker={[0.8, 0.5]} angle={top} onAngle={onAngle} />);
    expect(at(ball())[0]).toBeGreaterThan(x1);
  });
});

describe("what hides what", () => {
  const side: Angle = { turn: 0, tilt: 25 };

  test("a ball behind a hill is drawn before the hill's nearer flank, so that the hill hides it", () => {
    draw({ relief: hill, walker: [0.5, 0.85], angle: side });
    const behind = drawnAfterBall();
    document.body.innerHTML = "";
    draw({ relief: hill, walker: [0.5, 0.1], angle: side });
    expect(drawnAfterBall()).toBeLessThan(behind);
  });

  test("a faint ring marks where a hidden ball is, drawn over everything", () => {
    draw({ relief: hill, walker: [0.5, 0.85], angle: side });
    const ring = document.querySelector("[data-ghost]")!;
    expect(ring).not.toBeNull();
    const all = [...document.querySelectorAll("svg *")];
    expect(all.indexOf(ring)).toBeGreaterThan(all.indexOf(ball()));
  });
});

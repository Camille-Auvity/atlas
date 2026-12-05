import { readFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { beforeAll, describe, expect, test } from "vitest";
import { STROKES } from "../../test/strokes";
import { accuracy, answerOf, look, parameterCount, type Image } from "./cnn";
import {
  contrasted, course, drawn, inkOf, inverted, moved, parseDigits, recentred, SHAPE, thickened, unpack, weigh, type Course, type Digits, type Stroke,
} from "./digits";

const file = () => readFileSync("public/data/mnist.bin");
const shipped = () => parseDigits(gunzipSync(file()));

/** Where the ink of an image is: its centre of mass, and the longer side of the box around the lit cells. */
function ink(image: Image) {
  let [mass, down, across] = [0, 0, 0];
  const lit: [number, number][] = [];
  image.forEach((row, r) => row.forEach((v, c) => {
    mass += v;
    down += v * (r + 0.5);
    across += v * (c + 0.5);
    if (v > 0.25) lit.push([r, c]);
  }));
  const side = (i: 0 | 1) => Math.max(...lit.map((p) => p[i])) - Math.min(...lit.map((p) => p[i])) + 1;
  return { down: down / mass, across: across / mass, long: Math.max(side(0), side(1)) };
}

const apart = (a: Image, b: Image) => a.flat().reduce((t, v, i) => t + Math.abs(v - b.flat()[i]), 0) / 784;
const SEVEN = STROKES[7];
const shrunk = (strokes: Stroke[]): Stroke[] => strokes.map((s) => s.map(([x, y]) => [0.05 + x * 0.35, 0.02 + y * 0.35]));

describe("the digits shipped with the site", () => {
  test("5 000 to learn from and 1 000 never shown, as many of each digit", () => {
    const data = parseDigits(gunzipSync(file()));
    expect(data.train).toHaveLength(5000);
    expect(data.test).toHaveLength(1000);
    for (let digit = 0; digit < 10; digit++) {
      expect(data.train.filter((e) => e.label === digit)).toHaveLength(500);
      expect(data.test.filter((e) => e.label === digit)).toHaveLength(100);
    }
    const { image } = data.train[0];
    expect(image).toHaveLength(28);
    expect(image.every((row) => row.length === 28)).toBe(true);
    expect(Math.min(...image.flat())).toBe(0);
    expect(Math.max(...image.flat())).toBeGreaterThan(0.9);
    expect(Math.max(...image.flat())).toBeLessThanOrEqual(1);
  });

  test("the file stays under a megabyte and a half", () => {
    expect(file().length).toBeLessThan(1_500_000);
  });

  test("the bytes are unpacked whether or not the server already did it", async () => {
    const plain = new Uint8Array([1, 2, 3, 4, 5]);
    expect(Array.from(await unpack(plain))).toEqual([1, 2, 3, 4, 5]);
    expect(Array.from(await unpack(new Uint8Array(gzipSync(plain))))).toEqual([1, 2, 3, 4, 5]);
  });

  test("a file cut short is refused rather than read as digits", () => {
    expect(() => parseDigits(gunzipSync(file()).subarray(0, 1000))).toThrow(/incomplet/);
  });
});

describe("a drawing, made ready for the network", () => {
  test("nothing drawn gives no image", () => {
    expect(drawn([])).toBeNull();
    expect(drawn([[]])).toBeNull();
  });

  test("like a digit of MNIST, it fills a box of about twenty cells, its weight in the middle", () => {
    for (const strokes of STROKES) {
      const at = ink(drawn(strokes)!);
      expect(at.down).toBeCloseTo(14, 0);
      expect(at.across).toBeCloseTo(14, 0);
      expect(at.long).toBeGreaterThanOrEqual(18);
      expect(at.long).toBeLessThanOrEqual(22);
    }
  });

  test("small in a corner or large in the middle, the network receives the same image", () => {
    expect(apart(drawn(shrunk(SEVEN))!, drawn(SEVEN)!)).toBeLessThan(0.005);
  });

  test("a single dot stays a dot", () => {
    expect(ink(drawn([[[0.2, 0.8]]])!).long).toBeLessThanOrEqual(5);
  });

  test("the pen leaves about as much ink as the hands of MNIST", () => {
    const mean = (images: Image[]) => images.reduce((t, image) => t + inkOf(image), 0) / images.length;
    const ratio = mean(STROKES.map((s) => drawn(s)!)) / mean(shipped().test.map((e) => e.image));
    expect(ratio).toBeGreaterThan(0.8);
    expect(ratio).toBeLessThan(1.2);
  });
});

describe("what can be done to an image before it is read", () => {
  const image = () => shipped().test[0].image;

  test("moving it carries the ink along, and what leaves the image is lost", () => {
    const at = ink(image());
    const there = ink(moved(image(), 3, 2));
    expect(there.down - at.down).toBeCloseTo(3, 0);
    expect(there.across - at.across).toBeCloseTo(2, 0);
    expect(inkOf(moved(image(), 28, 0))).toBe(0);
  });

  test("putting the weight back in the middle undoes a move", () => {
    const back = ink(recentred(moved(image(), 4, -4)));
    expect(back.down).toBeCloseTo(14, 0);
    expect(back.across).toBeCloseTo(14, 0);
    expect(recentred(moved(image(), 28, 0))).toEqual(moved(image(), 28, 0));
  });

  test("inverting twice gives the image back, thickening adds ink, contrast leaves only black and white", () => {
    expect(apart(inverted(inverted(image())), image())).toBeLessThan(1e-12);
    expect(inkOf(thickened(image()))).toBeGreaterThan(inkOf(image()));
    expect(new Set(contrasted(image()).flat())).toEqual(new Set([0, 1]));
  });
});

describe("the network that learns the digits", () => {
  let data: Digits;
  let learnt: Course;
  beforeAll(() => {
    data = shipped();
    learnt = course(data);
    learnt.finish();
  }, 60000);

  test("it holds 3 898 numbers", () => {
    expect(parameterCount(SHAPE)).toBe(3898);
  });

  test("from guessing, it comes to name more than 93 images in 100 that it has never seen", () => {
    expect(learnt.done).toBe(true);
    expect(learnt.seen).toBe(15000);
    expect(learnt.snapshots.map((s) => s.seen)).toEqual([0, 100, 200, 500, 1000, 2000, 3000, 5000, 7500, 10000, 15000]);
    expect(learnt.snapshots[0].accuracy).toBeLessThan(0.2);
    expect(learnt.snapshots[10].accuracy).toBeGreaterThan(0.93);
    expect(learnt.snapshots[10].accuracy).toBe(accuracy(learnt.net, data.test));
    // Each snapshot keeps the network as it was then.
    expect(accuracy(learnt.snapshots[0].net, data.test)).toBe(learnt.snapshots[0].accuracy);
  });

  test("the lead of the first digit on the second is the sum of what each last map brings", () => {
    const seen = weigh(learnt.net, data.test[3].image);
    expect(seen.first).toBe(answerOf(seen.probabilities));
    expect(seen.probabilities[seen.second]).toBe([...seen.probabilities].sort((a, b) => b - a)[1]);
    expect(seen.votes).toHaveLength(12);
    expect(seen.lead).toBeCloseTo(Math.log(seen.probabilities[seen.first] / seen.probabilities[seen.second]), 6);
    expect(seen.votes.reduce((a, b) => a + b, seen.leaning)).toBeCloseTo(seen.lead, 9);
    expect(seen.maps[0]).toHaveLength(6);
    expect(seen.maps[1]).toHaveLength(12);
  });

  test("it reads the digits traced by hand", () => {
    const read = STROKES.map((strokes) => answerOf(look(learnt.net, drawn(strokes)!).probabilities));
    expect(read.filter((digit, i) => digit === i).length).toBeGreaterThanOrEqual(8);
  });
});

describe("learning a little at a time", () => {
  test("on a handful of images, the marks stop where the images do", () => {
    const all = shipped();
    const few = course({ train: all.train.slice(0, 200), test: all.test.slice(0, 50) });
    expect(few.total).toBe(600);
    expect(few.done).toBe(false);
    let steps = 0;
    while (!few.done) {
      few.step();
      steps++;
    }
    expect(steps).toBeGreaterThan(30);
    expect(few.snapshots.map((s) => s.seen)).toEqual([0, 100, 200, 500, 600]);
    few.step();
    expect(few.seen).toBe(600);
  });
});

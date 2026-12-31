import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { colorVar, PALETTE_IDS, PALETTES } from "./palettes";

// Measures the real colors in globals.css. The distance is OKLab x100 (bigger = easier to
// tell apart), also as seen with the two common kinds of red-green colorblindness (Machado
// 2009). 15 and 8 are the limits the dataviz palette validator uses.
const NORMAL_MIN = 15;
const COLORBLIND_MIN = 8;

type Rgb = [number, number, number];
const SEES = {
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
};

function linear(hex: string): Rgb {
  return [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
}

function oklab([r, g, b]: Rgb): Rgb {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function distance(a: string, b: string, kind?: keyof typeof SEES): number {
  const [x, y] = [a, b].map((hex) => {
    const rgb = linear(hex);
    if (!kind) return oklab(rgb);
    const seen = SEES[kind].map((row) => row.reduce((sum, k, i) => sum + k * rgb[i], 0));
    return oklab(seen.map((c) => Math.min(1, Math.max(0, c))) as Rgb);
  });
  return 100 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
}

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
const [, light, dark] = css.split(":root {"); // the light theme, then the dark one
const read = (part: string, name: string) => {
  const hex = new RegExp(`${name}: (#[0-9a-f]{6});`).exec(part)?.[1];
  if (!hex) throw new Error(`${name} is missing from globals.css`);
  return hex;
};

describe.each(PALETTE_IDS)("the %s preset", (id) => {
  const modes = [light, dark].map((part) => [
    ...PALETTES[id].names.map((_, i) => read(part, colorVar(id, i + 1))),
    read(part, "--cat-other"),
  ]);
  const pairs = modes[0].flatMap((_, i) => modes[0].slice(i + 1).map((_, k) => [i + 1, i + k + 2]));

  it("lists exactly the pairs that are hard to tell apart", () => {
    const hard = pairs.filter(([a, b]) =>
      modes.some((m) => {
        const [x, y] = [m[a - 1], m[b - 1]];
        return (
          distance(x, y) < NORMAL_MIN ||
          Math.min(distance(x, y, "protan"), distance(x, y, "deutan")) < COLORBLIND_MIN
        );
      }),
    );
    expect(hard).toEqual(PALETTES[id].clashing);
  });

  it("has no hard-to-tell neighbors in number order, as stacked in a bar", () => {
    expect(PALETTES[id].clashing.filter(([a, b]) => b === a + 1)).toEqual([]);
  });

  it.skipIf(id === "classic")("has 7 colors that all look different without colorblindness", () => {
    const worst = Math.min(
      ...modes.flatMap((m) => pairs.filter(([, b]) => b <= 7).map(([a, b]) => distance(m[a - 1], m[b - 1]))),
    );
    expect(worst).toBeGreaterThanOrEqual(NORMAL_MIN);
  });
});

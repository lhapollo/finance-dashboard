/**
 * Color presets for categories: 7 colors each, plus the gray "Other" they all share. The
 * colors are CSS variables in app/globals.css, with separate light and dark versions.
 *
 * `clashing` lists pairs of color numbers (from 1; 8 is Other) too alike to sit side by side
 * in light or dark mode, for colorblind readers or for everyone. Neighbors in number order
 * never clash, so a stacked bar is fine; a pie uses `pieOrder` to keep the rest apart.
 * palettes.test.ts measures the real colors, so it fails if a change there breaks this.
 */
export const PALETTES = {
  classic: {
    label: "Classic",
    names: ["Blue", "Orange", "Teal", "Yellow", "Pink", "Green", "Purple"],
    clashing: [[1, 7], [2, 4], [2, 5], [2, 6], [3, 5], [3, 6], [3, 8], [4, 6], [5, 8]],
  },
  vivid: {
    label: "Vivid",
    names: ["Blue", "Teal", "Olive", "Gold", "Pink", "Purple", "Lavender"],
    clashing: [[4, 8]],
  },
  soft: {
    label: "Soft",
    names: ["Blue", "Rose", "Gold", "Green", "Lavender", "Orange", "Teal"],
    clashing: [[2, 7], [4, 6], [4, 8], [5, 8], [6, 8]],
  },
  deep: {
    label: "Deep",
    names: ["Sky blue", "Ochre", "Pink", "Blue", "Green", "Red", "Purple"],
    clashing: [[1, 3], [2, 5], [2, 8], [3, 7]],
  },
  colorblind: {
    label: "Colorblind-friendly",
    names: ["Red", "Gold", "Teal", "Indigo", "Purple", "Pink", "Blue"],
    clashing: [[2, 8]],
  },
} as const;

export type PaletteId = keyof typeof PALETTES;
export const PALETTE_IDS = Object.keys(PALETTES) as PaletteId[];

/** The CSS variable of color `n` (from 1) in a preset. Classic's are plain --cat-1 etc. */
export function colorVar(palette: PaletteId, n: number): string {
  return palette === "classic" ? `--cat-${n}` : `--cat-${palette}-${n}`;
}

export function clashes(palette: PaletteId, a: number, b: number): boolean {
  return PALETTES[palette].clashing.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

import { CATEGORY_SLOTS } from "./categories";
import { PALETTES, type PaletteId } from "./palettes";

/** Which 7 categories get the colors. "fixed": always the same ones. "top": the 7 I've
 * spent the most on over the last 12 months. "custom": the ones I picked. */
export type ColorMode = "fixed" | "top" | "custom";

export type ColorSettings = {
  mode: ColorMode;
  palette: PaletteId;
  custom: string[] | null; // category per color, in color order; null until I've picked
};

export const DEFAULT_SETTINGS: ColorSettings = { mode: "fixed", palette: "classic", custom: null };

/** Reads the saved settings. Anything missing or damaged falls back to the default. */
export function parseSettings(saved: string | null): ColorSettings {
  let s: Partial<ColorSettings> | null = null;
  try {
    s = JSON.parse(saved ?? "null");
  } catch {}
  if (typeof s !== "object" || s === null) return DEFAULT_SETTINGS;

  const custom =
    Array.isArray(s.custom) &&
    s.custom.every((c) => typeof c === "string") &&
    new Set(s.custom).size === CATEGORY_SLOTS.length &&
    s.custom.length === CATEGORY_SLOTS.length
      ? s.custom
      : null;
  const palette = s.palette && Object.hasOwn(PALETTES, s.palette) ? s.palette : "classic";
  const mode = s.mode === "top" || (s.mode === "custom" && custom) ? s.mode : "fixed";
  return { mode, palette, custom };
}

/** Gives color number `index` (from 0) to `category`. If the category already had another
 * color, the two swap, so no color is ever shared. */
export function assignColor(slots: readonly string[], index: number, category: string): string[] {
  const had = slots.indexOf(category);
  return slots.map((c, i) => (i === index ? category : i === had ? slots[index] : c));
}

import { describe, expect, it } from "vitest";

import { CATEGORY_SLOTS } from "./categories";
import { assignColor, DEFAULT_SETTINGS, parseSettings } from "./color-settings";

const custom = ["home", "travel", "fees", "health", "taxes", "cash", "games"];

describe("parseSettings", () => {
  it("reads back what was saved", () => {
    const saved = { mode: "custom", palette: "soft", custom };
    expect(parseSettings(JSON.stringify(saved))).toEqual(saved);
  });

  it("uses the defaults when nothing, or something damaged, is saved", () => {
    for (const saved of [null, "", "top", "{", "5", "null", "{}"]) {
      expect(parseSettings(saved)).toEqual(DEFAULT_SETTINGS);
    }
    expect(parseSettings('{"palette":"toString","mode":"x"}')).toEqual(DEFAULT_SETTINGS);
  });

  it("ignores custom picks that aren't 7 different categories", () => {
    for (const bad of [custom.slice(1), [...custom.slice(1), "travel"], [...custom, "home"], [1, 2, 3, 4, 5, 6, 7]]) {
      const s = parseSettings(JSON.stringify({ mode: "custom", palette: "deep", custom: bad }));
      expect(s).toEqual({ mode: "fixed", palette: "deep", custom: null });
    }
  });
});

describe("assignColor", () => {
  it("gives the color to a new category, and the old one goes gray", () => {
    const slots = assignColor(CATEGORY_SLOTS, 0, "home");
    expect(slots).toEqual(["home", ...CATEGORY_SLOTS.slice(1)]);
  });

  it("swaps when the category already has another color", () => {
    const slots = assignColor(CATEGORY_SLOTS, 0, "games");
    expect([slots[0], slots[4]]).toEqual(["games", "dining"]);
    expect(new Set(slots).size).toBe(7);
  });
});

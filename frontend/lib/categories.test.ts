import { describe, expect, it } from "vitest";

import * as categories from "./categories";
import { CATEGORY_SLOTS, categoryLabel, OTHER, seriesOf, topSlots } from "./categories";

// The fixed colors, unless a test says otherwise.
const SERIES = seriesOf(CATEGORY_SLOTS);
const seriesFor = (c: string) => categories.seriesFor(c, CATEGORY_SLOTS);
const categoryColor = (c: string) => categories.categoryColor(c, CATEGORY_SLOTS, "classic");
const pieOrder = (series: string[]) => categories.pieOrder(series, CATEGORY_SLOTS, "classic");
const toChartRows = (totals: Parameters<typeof categories.toChartRows>[0], periods: string[]) =>
  categories.toChartRows(totals, periods, CATEGORY_SLOTS);

describe("seriesFor / categoryColor", () => {
  it("gives the big categories their own fixed slot", () => {
    expect(seriesFor("dining")).toBe("dining");
    expect(categoryColor("dining")).toBe("var(--cat-1)");
    expect(categoryColor("subscriptions")).toBe("var(--cat-7)");
  });

  it("folds everything else into Other", () => {
    expect(seriesFor("travel")).toBe(OTHER);
    expect(seriesFor("uncategorized")).toBe(OTHER);
    expect(categoryColor("travel")).toBe("var(--cat-other)");
  });
});

describe("categoryLabel", () => {
  it("capitalizes", () => {
    expect(categoryLabel("uncategorized")).toBe("Uncategorized");
  });
});

describe("toChartRows", () => {
  const periods = ["2026-09-01", "2026-10-01"];

  it("draws a series that refunds pushed below zero as 0", () => {
    const rows = toChartRows(
      [
        { period: "2026-10-01", category: "dining", total_cents: -260 },
        { period: "2026-10-01", category: "travel", total_cents: 900 },
        { period: "2026-10-01", category: "health", total_cents: -300 }, // nets with travel in Other
      ],
      periods,
    );

    expect(rows[1].dining).toBe(0);
    expect(rows[1][OTHER]).toBe(600);
  });

  it("makes one row per period with a column per series", () => {
    const rows = toChartRows([{ period: "2026-10-01", category: "dining", total_cents: 500 }], periods);

    expect(rows).toHaveLength(2);
    expect(rows[1].dining).toBe(500);
    expect(rows[1].shopping).toBe(0);
  });

  it("fills months with no spending with zeros, so the axis has no gaps", () => {
    const rows = toChartRows([], periods);

    expect(rows.map((r) => r.period)).toEqual(periods);
    expect(rows[0].dining).toBe(0);
  });

  it("adds up the small categories into Other", () => {
    const rows = toChartRows(
      [
        { period: "2026-10-01", category: "travel", total_cents: 300 },
        { period: "2026-10-01", category: "fees", total_cents: 200 },
      ],
      periods,
    );

    expect(rows[1][OTHER]).toBe(500);
  });

  it("ignores periods outside the requested range", () => {
    const rows = toChartRows([{ period: "2025-01-01", category: "dining", total_cents: 1 }], periods);

    expect(rows.every((r) => r.dining === 0)).toBe(true);
  });
});

describe("pieOrder", () => {
  // Pairs the palette validator says must never touch (Classic's `clashing` in palettes.ts).
  const clashing = [
    ["dining", "subscriptions"],
    ["shopping", "entertainment"],
    ["shopping", "games"],
    ["shopping", "transport"],
    ["groceries", "games"],
    ["groceries", "transport"],
    ["groceries", OTHER],
    ["entertainment", "transport"],
    ["games", OTHER],
  ];
  const touching = (ring: string[]) =>
    ring.map((s, i) => [s, ring[(i + 1) % ring.length]].sort().join("|"));
  const clashes = (ring: string[]) =>
    touching(ring).filter((pair) => clashing.some((c) => [...c].sort().join("|") === pair));

  it("keeps slot order when nothing clashes", () => {
    expect(pieOrder(["groceries", "dining", "shopping"])).toEqual(["dining", "shopping", "groceries"]);
  });

  it("keeps dining and subscriptions apart even though the ring wraps around", () => {
    const ring = pieOrder(["dining", "shopping", "subscriptions"]);
    expect(ring).toHaveLength(3);
    // With 3 slices everyone touches everyone, so add a 4th to give it room.
    const four = pieOrder(["dining", "shopping", "groceries", "subscriptions"]);
    expect(clashes(four)).toEqual([]);
  });

  it("finds a ring with no clashing neighbours for every series together", () => {
    const ring = pieOrder([...SERIES]);
    expect([...ring].sort()).toEqual([...SERIES].sort());
    expect(clashes(ring)).toEqual([]);
  });

  it("keeps every slice exactly once", () => {
    const some = ["transport", OTHER, "games", "dining", "entertainment"];
    expect([...pieOrder(some)].sort()).toEqual([...some].sort());
    expect(clashes(pieOrder(some))).toEqual([]);
  });
});

describe("topSlots", () => {
  const spent = (category: string, total_cents: number) => ({ category, total_cents });

  it("gives the colors to the biggest categories, added up over every month", () => {
    const slots = topSlots([spent("dining", 500), spent("home", 400), spent("home", 400), spent("travel", 100)]);

    expect(slots.slice(0, 3)).toEqual(["home", "dining", "travel"]);
    expect(categories.categoryColor("home", slots, "classic")).toBe("var(--cat-1)");
    expect(categories.categoryColor("home", slots, "vivid")).toBe("var(--cat-vivid-1)");
  });

  it("stops at 7, and the rest share Other", () => {
    const names = ["a", "b", "c", "d", "e", "f", "g", "h"];
    const slots = topSlots(names.map((n, i) => spent(n, 800 - i)));

    expect(slots).toEqual(names.slice(0, 7));
    expect(categories.seriesFor("h", slots)).toBe(OTHER);
    const [row] = categories.toChartRows(
      [{ period: "p", ...spent("a", 5) }, { period: "p", ...spent("h", 3) }, { period: "p", ...spent("dining", 2) }],
      ["p"],
      slots,
    );
    expect([row.a, row[OTHER]]).toEqual([5, 5]);
  });

  it("skips uncategorized and categories that refunds pushed below zero", () => {
    const slots = topSlots([spent("uncategorized", 900), spent("cash", -300), spent("travel", 100)]);

    expect(slots[0]).toBe("travel");
    expect(slots).not.toContain("uncategorized");
    expect(slots).not.toContain("cash");
  });

  it("fills up with the fixed categories, without repeats", () => {
    expect(topSlots([])).toEqual([...CATEGORY_SLOTS]);
    const slots = topSlots([spent("games", 5)]);
    expect(slots[0]).toBe("games");
    expect(new Set(slots).size).toBe(7);
  });

  it("keeps look-alike colors apart in the pie whichever categories have them", () => {
    const slots = ["home", "travel", "fees", "health", "taxes", "cash", "games"];
    const ring = categories.pieOrder(["home", "travel", "fees", "games"], slots, "classic");
    const at = (c: string) => ring.indexOf(c);

    // home has color 1 and games color 7, which must not touch: so they sit opposite.
    expect(Math.abs(at("home") - at("games"))).toBe(2);
  });
});

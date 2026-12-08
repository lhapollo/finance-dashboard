/**
 * Which color each spending category gets in charts.
 *
 * A chart can only keep about 7 colors apart (including for colorblind readers), so the 7
 * biggest categories get a fixed slot and everything else shares a gray "Other". The slot
 * belongs to the category, not to its rank: dining stays blue in every month, even a month
 * where shopping is bigger. Slots are defined as CSS variables in app/globals.css.
 */
export const CATEGORY_SLOTS = [
  "dining",
  "shopping",
  "groceries",
  "entertainment",
  "games",
  "transport",
  "subscriptions",
] as const;

export const OTHER = "other";

/** Every category the rules in category_rules.yaml use, for the category picker. */
export const ALL_CATEGORIES = [
  ...CATEGORY_SLOTS,
  "travel",
  "education",
  "health",
  "home",
  "fees",
  "rewards",
  "taxes",
  "cash",
  "e-transfers",
  "income",
  "uncategorized",
] as const;

/** The chart series a category is drawn in: its own slot, or "other". */
export function seriesFor(category: string): string {
  return (CATEGORY_SLOTS as readonly string[]).includes(category) ? category : OTHER;
}

/** The CSS color for a category's swatch or chart mark. */
/** Money in these categories is income: it doesn't come out of (or go into) a bucket. */
export const INCOME_CATEGORIES = ["income", "rewards"];

export function categoryColor(category: string): string {
  const slot = (CATEGORY_SLOTS as readonly string[]).indexOf(category);
  return slot === -1 ? "var(--cat-other)" : `var(--cat-${slot + 1})`;
}

/** "uncategorized" -> "Uncategorized". */
export function categoryLabel(category: string): string {
  return category.charAt(0).toUpperCase() + category.slice(1);
}

/** All series in drawing order: the fixed slots, then Other on top. */
export const SERIES = [...CATEGORY_SLOTS, OTHER] as const;

/**
 * Series whose colors are too alike to touch, in light or dark mode, for colorblind readers
 * or even for everyone. Found with the dataviz palette validator; update this list if the
 * --cat-* colors in app/globals.css change. SERIES order keeps these apart in a stacked
 * bar, but a pie is a ring (the last slice touches the first) and shows only the month's
 * categories, so it needs `pieOrder`.
 */
const CLASHING = new Set(
  [
    ["dining", "subscriptions"],
    ["shopping", "entertainment"],
    ["shopping", "games"],
    ["shopping", "transport"],
    ["groceries", "games"],
    ["groceries", "transport"],
    ["groceries", OTHER],
    ["entertainment", "transport"],
    ["games", OTHER],
  ].flatMap(([a, b]) => [`${a}|${b}`, `${b}|${a}`]),
);

/**
 * The order to draw `series` around a pie: the one with the fewest clashing neighbours
 * (none, whenever that's possible), and of those, the closest to SERIES order. At most 8
 * slices, so trying every order is instant.
 */
export function pieOrder(series: string[]): string[] {
  const rank = (s: string) => (SERIES as readonly string[]).indexOf(s);
  const sorted = [...series].sort((a, b) => rank(a) - rank(b));
  if (sorted.length < 3) return sorted; // nothing to rearrange: every slice touches the other

  const clashes = (ring: string[]) =>
    ring.filter((s, i) => CLASHING.has(`${s}|${ring[(i + 1) % ring.length]}`)).length;
  const drift = (ring: string[]) => ring.reduce((sum, s, i) => sum + Math.abs(rank(s) - rank(sorted[i])), 0);

  let best = sorted;
  let bestScore = [clashes(sorted), drift(sorted)];
  // The first slice stays put: turning a ring doesn't change who touches whom.
  for (const rest of permutations(sorted.slice(1))) {
    const ring = [sorted[0], ...rest];
    const score = [clashes(ring), drift(ring)];
    if (score[0] < bestScore[0] || (score[0] === bestScore[0] && score[1] < bestScore[1])) {
      best = ring;
      bestScore = score;
    }
  }
  return best;
}

function* permutations<T>(items: T[]): Generator<T[]> {
  if (items.length <= 1) {
    yield items;
    return;
  }
  for (let i = 0; i < items.length; i++) {
    const rest = [...items.slice(0, i), ...items.slice(i + 1)];
    for (const p of permutations(rest)) yield [items[i], ...p];
  }
}

export type ChartRow = { period: string } & Record<string, number | string>;

/**
 * Turns the API's one-row-per-(period, category) list into one row per period with a
 * column per series, which is the shape a stacked bar chart needs. Every period in
 * `periods` gets a row, even one with no spending, so the time axis has no gaps.
 *
 * A series whose refunds outweigh its spending (below zero) is drawn as 0, since a stacked
 * bar can't show less than nothing. The breakdown list still shows the real number.
 */
export function toChartRows(
  totals: { period: string; category: string; total_cents: number }[],
  periods: string[],
): ChartRow[] {
  const rows = new Map<string, ChartRow>();
  for (const period of periods) {
    const row: ChartRow = { period };
    for (const series of SERIES) row[series] = 0;
    rows.set(period, row);
  }
  for (const t of totals) {
    const row = rows.get(t.period);
    if (row) row[seriesFor(t.category)] = (row[seriesFor(t.category)] as number) + t.total_cents;
  }
  for (const row of rows.values()) {
    for (const series of SERIES) row[series] = Math.max(0, row[series] as number);
  }
  return [...rows.values()];
}

import { clashes, colorVar, type PaletteId } from "./palettes";

/**
 * Which color each spending category gets in charts.
 *
 * A chart can only keep about 7 colors apart (including for colorblind readers), so 7
 * categories get a color and everything else shares a gray "Other". A list of `slots` says
 * which: the first category gets color 1, and so on (see palettes.ts for the colors).
 *
 * This is the fixed list. "Top spending" uses `topSlots` and "Custom" my own picks;
 * components get whichever is chosen from useCategoryColors().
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

/** The built-in categories (the backend's BUILT_IN), for pickers until the full list loads. */
export const ALL_CATEGORIES = [
  ...CATEGORY_SLOTS,
  "rent",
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
export function seriesFor(category: string, slots: readonly string[]): string {
  return slots.includes(category) ? category : OTHER;
}

/** Money in these categories is income: it doesn't come out of (or go into) a bucket. */
export const INCOME_CATEGORIES = ["income", "rewards"];

/** The CSS color for a category's swatch or chart mark. */
export function categoryColor(category: string, slots: readonly string[], palette: PaletteId): string {
  const slot = slots.indexOf(category);
  return slot === -1 ? "var(--cat-other)" : `var(${colorVar(palette, slot + 1)})`;
}

/** "uncategorized" -> "Uncategorized". Also names the gray series: "other" -> "Other". */
export function categoryLabel(category: string): string {
  return category.charAt(0).toUpperCase() + category.slice(1);
}

/** All series in drawing order: the slots, then Other on top. */
export function seriesOf(slots: readonly string[]): string[] {
  return [...slots, OTHER];
}

/**
 * The 7 categories with the most spending in `totals`, biggest first. "Uncategorized" stays
 * gray: it's a to-do, not a kind of spending. With fewer than 7 to rank, the fixed ones fill
 * the rest.
 */
export function topSlots(totals: { category: string; total_cents: number }[]): string[] {
  const spent = new Map<string, number>();
  for (const { category, total_cents } of totals) {
    spent.set(category, (spent.get(category) ?? 0) + total_cents);
  }
  const ranked = [...spent]
    .filter(([category, cents]) => cents > 0 && category !== "uncategorized")
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
    .map(([category]) => category);
  return [...new Set([...ranked, ...CATEGORY_SLOTS])].slice(0, CATEGORY_SLOTS.length);
}

/**
 * The order to draw `series` around a pie, which is a ring (the last slice touches the
 * first) and shows only one month's categories: the order with the fewest clashing neighbors
 * (none, whenever that's possible), and of those, the closest to slot order. At most 8
 * slices, so trying every order is instant.
 */
export function pieOrder(series: string[], slots: readonly string[], palette: PaletteId): string[] {
  const all = seriesOf(slots);
  const rank = (s: string) => all.indexOf(s);
  const sorted = [...series].sort((a, b) => rank(a) - rank(b));
  if (sorted.length < 3) return sorted; // nothing to rearrange: every slice touches the other

  const countClashes = (ring: string[]) =>
    ring.filter((s, i) => clashes(palette, rank(s) + 1, rank(ring[(i + 1) % ring.length]) + 1)).length;
  const drift = (ring: string[]) => ring.reduce((sum, s, i) => sum + Math.abs(rank(s) - rank(sorted[i])), 0);

  let best = sorted;
  let bestScore = [countClashes(sorted), drift(sorted)];
  // The first slice stays put: turning a ring doesn't change who touches whom.
  for (const rest of permutations(sorted.slice(1))) {
    const ring = [sorted[0], ...rest];
    const score = [countClashes(ring), drift(ring)];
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
  slots: readonly string[],
): ChartRow[] {
  const all = seriesOf(slots);
  const rows = new Map<string, ChartRow>();
  for (const period of periods) {
    const row: ChartRow = { period };
    for (const series of all) row[series] = 0;
    rows.set(period, row);
  }
  for (const t of totals) {
    const row = rows.get(t.period);
    const series = seriesFor(t.category, slots);
    if (row) row[series] = (row[series] as number) + t.total_cents;
  }
  for (const row of rows.values()) {
    for (const series of all) row[series] = Math.max(0, row[series] as number);
  }
  return [...rows.values()];
}

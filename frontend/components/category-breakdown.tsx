"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Cell, Pie, PieChart } from "recharts";

import { FillBar } from "@/components/fill-bar";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip } from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import { query, useApi, type CategoryTotal } from "@/lib/api";
import { OTHER, categoryLabel, pieOrder } from "@/lib/categories";
import { addMonths, formatCurrency, formatMonth } from "@/lib/format";
import { useCategoryColors } from "@/lib/use-category-colors";
import { cn } from "@/lib/utils";

type View = "pie" | "bars";

/** The month's spending per category, as a pie or as labelled bars (a switch picks).
 * The bars double as the table view: every category is listed by name with its exact
 * amount, and a category where refunds outweighed spending shows its (negative) amount in
 * green with no bar. */
export function CategoryBreakdown({
  month,
  refreshKey = 0,
}: {
  month: string;
  refreshKey?: number;
}) {
  const start = `${month}-01`;
  const end = `${addMonths(month, 1)}-01`;
  const { data, error } = useApi<CategoryTotal[]>(
    `/summary/categories${query({ start, end })}`,
    refreshKey,
  );
  const { categoryColor } = useCategoryColors();
  const [view, setView] = useState<View>("pie");
  const largest = Math.max(0, data?.[0]?.total_cents ?? 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>By category</CardTitle>
        <CardDescription>{formatMonth(start)}</CardDescription>
        <CardAction>
          <div className="flex rounded-lg bg-muted p-0.5" role="group" aria-label="Show as">
            {(["pie", "bars"] as const).map((v) => (
              <Button
                key={v}
                size="xs"
                variant={view === v ? "outline" : "ghost"}
                aria-pressed={view === v}
                onClick={() => setView(v)}
              >
                {v === "pie" ? "Pie" : "Bars"}
              </Button>
            ))}
          </div>
        </CardAction>
      </CardHeader>
      <CardContent>
        {error ? (
          <p className="text-sm text-destructive">{error}</p>
        ) : !data ? (
          <div className="flex flex-col gap-3">
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-6 w-full" />
            ))}
          </div>
        ) : data.length === 0 ? (
          <p className="text-sm text-muted-foreground">No spending this month.</p>
        ) : view === "pie" ? (
          <CategoryPie totals={data} start={start} end={end} />
        ) : (
          <ul className="flex flex-col gap-2.5">
            {data.map(({ category, total_cents }) => (
              <li key={category}>
                <Link
                  href={`/transactions${query({ category, start, end })}`}
                  className="group grid gap-1 rounded-md transition-transform duration-200 ease-out hover:translate-x-1"
                >
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="flex items-center gap-2 group-hover:underline">
                      <span
                        className="size-2.5 shrink-0 rounded-[3px]"
                        style={{ background: categoryColor(category) }}
                      />
                      {categoryLabel(category)}
                    </span>
                    <span className={cn("tabular", total_cents < 0 && "text-positive")}>
                      {formatCurrency(total_cents)}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted">
                    <FillBar
                      percent={total_cents > 0 ? Math.max(2, (total_cents / largest) * 100) : 0}
                      color={categoryColor(category)}
                    />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

type Slice = { series: string; cents: number; share: number };

/** How the month's spending splits up: a ring with one slice per category, and beside it
 * the slices largest first with their amounts and shares. Categories without a color of
 * their own share a gray "Other" slice. A category where refunds outweighed spending has
 * no share to show; the Bars view lists it. Clicking a slice or a row opens its
 * transactions ("Other" opens the whole month). */
function CategoryPie({ totals, start, end }: { totals: CategoryTotal[]; start: string; end: string }) {
  const router = useRouter();
  const { slots, palette, seriesFor, categoryColor } = useCategoryColors();
  const amounts = new Map<string, number>();
  for (const { category, total_cents } of totals) {
    if (total_cents <= 0) continue;
    const series = seriesFor(category);
    amounts.set(series, (amounts.get(series) ?? 0) + total_cents);
  }
  const total = [...amounts.values()].reduce((sum, cents) => sum + cents, 0);
  if (total === 0) {
    return <p className="text-sm text-muted-foreground">Refunds outweighed spending this month.</p>;
  }
  const slice = (series: string): Slice => {
    const cents = amounts.get(series)!;
    return { series, cents, share: cents / total };
  };
  // Drawn in an order that keeps look-alike colors from touching; listed biggest first.
  const slices = pieOrder([...amounts.keys()], slots, palette).map(slice);
  const ranked = [...slices].sort((a, b) => b.cents - a.cents);
  const hrefFor = (series: string) =>
    `/transactions${query({ category: series === OTHER ? undefined : series, start, end })}`;
  const refunded = totals.filter((t) => t.total_cents < 0).length;

  return (
    // Pie on top, list below at full width: the card is a narrow column on the dashboard,
    // too narrow to fit the list beside the pie without cutting it off.
    <div className="flex flex-col items-center gap-5">
      <ChartContainer config={{}} className="aspect-square h-48 shrink-0">
        <PieChart>
          <ChartTooltip
            content={({ active, payload }) =>
              active && payload?.length ? <SliceTooltip slice={payload[0].payload as Slice} /> : null
            }
          />
          <Pie
            data={slices}
            dataKey="cents"
            nameKey="series"
            innerRadius="58%"
            outerRadius="100%"
            startAngle={90}
            endAngle={-270} // clockwise from 12 o'clock
            stroke="var(--card)" // a thin gap between slices
            strokeWidth={2}
            isAnimationActive={false}
            className="cursor-pointer"
            onClick={(_, i) => router.push(hrefFor(slices[i].series))}
          >
            {slices.map((s) => (
              <Cell key={s.series} fill={categoryColor(s.series)} />
            ))}
          </Pie>
        </PieChart>
      </ChartContainer>

      <ul className="flex w-full flex-col gap-1.5 text-sm">
        {ranked.map(({ series, cents, share }) => (
          <li key={series}>
            <Link
              href={hrefFor(series)}
              className="group flex items-baseline gap-2 rounded-md transition-transform duration-200 ease-out hover:translate-x-1"
            >
              <span
                className="size-2.5 shrink-0 self-center rounded-[3px]"
                style={{ background: categoryColor(series) }}
              />
              <span className="min-w-0 flex-1 truncate group-hover:underline">{categoryLabel(series)}</span>
              <span className="tabular">{formatCurrency(cents)}</span>
              <span className="w-10 text-right text-xs text-muted-foreground tabular">
                {formatShare(share)}
              </span>
            </Link>
          </li>
        ))}
        {refunded > 0 && (
          <li className="pt-1 text-xs text-muted-foreground">
            Refunds outweighed spending in {refunded === 1 ? "1 category" : `${refunded} categories`};
            see Bars.
          </li>
        )}
      </ul>
    </div>
  );
}

function SliceTooltip({ slice }: { slice: Slice }) {
  const { categoryColor } = useCategoryColors();
  return (
    <div className="flex items-center gap-2 rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
      <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: categoryColor(slice.series) }} />
      <span className="font-medium">{categoryLabel(slice.series)}</span>
      <span className="tabular">{formatCurrency(slice.cents)}</span>
      <span className="text-muted-foreground tabular">{formatShare(slice.share)}</span>
    </div>
  );
}

/** 0.314 -> "31%"; tiny shares say "<1%" rather than "0%". */
function formatShare(share: number): string {
  return share > 0 && share < 0.005 ? "<1%" : `${Math.round(share * 100)}%`;
}

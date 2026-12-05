"use client";

import Link from "next/link";

import { useApi, type Budget, type Paycheck } from "@/lib/api";
import { formatCurrency } from "@/lib/format";

/** "New paycheck: $3,252.08 isn't split into buckets yet. Split it". Nothing when there's
 * nothing to split: no new paychecks, or less unassigned money than the paychecks brought
 * in, which means I already assigned (some of) it by hand on the Buckets page instead of
 * with Split. Small amounts arriving later (interest, an e-transfer) don't bring it back. */
export function PaycheckReminder({ refreshKey = 0 }: { refreshKey?: number }) {
  const { data } = useApi<Paycheck[]>("/paychecks", refreshKey);
  const { data: budget } = useApi<Budget>("/budget", refreshKey);
  const waiting = (data ?? []).filter((p) => p.is_paycheck && p.splittable && p.split_cents === 0);
  const total = waiting.reduce((sum, p) => sum + p.paycheck_cents, 0);
  const assignedByHand = budget?.unassigned_cents != null && budget.unassigned_cents < total;
  if (waiting.length === 0 || assignedByHand) return null;

  return (
    <p className="rounded-lg border border-positive/40 bg-positive/5 px-3 py-2 text-sm">
      {waiting.length === 1 ? "New paycheck: " : `${waiting.length} new paychecks: `}
      <span className="font-medium tabular">{formatCurrency(total)}</span> isn&apos;t split into
      buckets yet.{" "}
      <Link href="/buckets/paychecks" className="font-medium underline">
        Split {waiting.length === 1 ? "it" : "them"}
      </Link>
    </p>
  );
}

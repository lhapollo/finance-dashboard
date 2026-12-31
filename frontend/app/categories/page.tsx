"use client";

import { Trash2Icon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { query, send, type Category } from "@/lib/api";
import { categoryLabel } from "@/lib/categories";
import { useCategories } from "@/lib/use-categories";
import { useCategoryColors } from "@/lib/use-category-colors";

const GROUPS = [
  {
    title: "Fixed costs",
    help: "What you have to pay: rent, bills, subscriptions.",
    has: (c: Category) => c.fixed,
  },
  {
    title: "Variable spending",
    help: "What you choose to spend on: dining, shopping, fun.",
    has: (c: Category) => !c.fixed && !c.income,
  },
  { title: "Income", help: "Money in. Neither fixed nor variable.", has: (c: Category) => c.income },
];

export default function CategoriesPage() {
  const { list, reload } = useCategories();

  return (
    <>
      <h1 className="text-xl font-semibold">Categories</h1>
      <p className="max-w-2xl text-sm text-muted-foreground">
        Every transaction has a category. Mark which ones are fixed costs and which are spending
        you choose, and the dashboard splits each month&apos;s spending into the two.
      </p>
      <NewCategory onCreated={reload} />
      {list === null ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        GROUPS.map((g) => (
          <Card key={g.title}>
            <CardHeader>
              <CardTitle>{g.title}</CardTitle>
              <CardDescription>{g.help}</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="flex flex-col divide-y">
                {list.filter(g.has).map((c) => (
                  <CategoryRow key={c.name} category={c} onChanged={reload} />
                ))}
              </ul>
            </CardContent>
          </Card>
        ))
      )}
    </>
  );
}

function NewCategory({ onCreated }: { onCreated: () => void }) {
  const [name, setName] = useState("");
  const [fixed, setFixed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create() {
    if (!name.trim()) return;
    setBusy(true);
    const problem = await send("/categories", "POST", { name, fixed });
    setBusy(false);
    setError(problem);
    if (problem) return;
    toast.success(`Added ${name.trim()}`);
    setName("");
    onCreated();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>New category</CardTitle>
        <CardDescription>
          Pick it for a transaction from its category menu. Choosing a category by hand sticks:
          rules and bank syncs won&apos;t change it.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            create();
          }}
        >
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Car insurance"
            aria-label="Category name"
            maxLength={50}
            className="w-56"
          />
          <FixedSwitch fixed={fixed} onChange={setFixed} label="New category" />
          <Button type="submit" size="sm" disabled={busy || !name.trim()}>
            Add
          </Button>
        </form>
        {error && (
          <p className="mt-2 text-sm text-destructive" role="alert">
            {error}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function CategoryRow({ category: c, onChanged }: { category: Category; onChanged: () => void }) {
  const { categoryColor } = useCategoryColors();
  const [busy, setBusy] = useState(false);
  const label = categoryLabel(c.name);

  async function change(path: string, method: string, body: object | undefined, done: string) {
    setBusy(true);
    const problem = await send(path, method, body);
    setBusy(false);
    if (problem) toast.error(problem);
    else {
      toast.success(done);
      onChanged();
    }
  }
  const path = `/categories/${encodeURIComponent(c.name)}`;

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
      <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: categoryColor(c.name) }} />
      <Link href={`/transactions${query({ category: c.name })}`} className="min-w-32 flex-1 hover:underline">
        {label}
      </Link>
      <span className="text-xs text-muted-foreground tabular">
        {c.count === 1 ? "1 transaction" : `${c.count.toLocaleString("en-CA")} transactions`}
      </span>
      {!c.income && (
        <FixedSwitch
          fixed={c.fixed}
          label={label}
          disabled={busy}
          onChange={(fixed) =>
            change(path, "PATCH", { fixed }, `${label} is now ${fixed ? "a fixed cost" : "variable spending"}`)
          }
        />
      )}
      <span className="w-8">
        {c.can_delete && (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Delete ${label}`}
            title="Delete (nothing uses it)"
            disabled={busy}
            onClick={() => change(path, "DELETE", undefined, `Deleted ${label}`)}
          >
            <Trash2Icon />
          </Button>
        )}
      </span>
    </li>
  );
}

function FixedSwitch({
  fixed,
  onChange,
  label,
  disabled,
}: {
  fixed: boolean;
  onChange: (fixed: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <div className="flex rounded-lg bg-muted p-0.5" role="group" aria-label={`${label}: fixed or variable`}>
      {[true, false].map((value) => (
        <Button
          key={String(value)}
          type="button"
          size="xs"
          variant={fixed === value ? "outline" : "ghost"}
          aria-pressed={fixed === value}
          disabled={disabled}
          onClick={() => fixed !== value && onChange(value)}
        >
          {value ? "Fixed" : "Variable"}
        </Button>
      ))}
    </div>
  );
}

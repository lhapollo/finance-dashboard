"use client";

import { createContext, useContext, useMemo } from "react";

import { useApi, type Category } from "@/lib/api";
import { ALL_CATEGORIES, categoryLabel, INCOME_CATEGORIES } from "@/lib/categories";

const CategoriesContext = createContext<{ list: Category[] | null; reload: () => void }>({
  list: null,
  reload: () => {},
});

/** Loads the list of categories once, for every page's category pickers. */
export function CategoriesProvider({ children }: { children: React.ReactNode }) {
  const { data, reload } = useApi<Category[]>("/categories");
  const value = useMemo(() => ({ list: data, reload }), [data, reload]);
  return <CategoriesContext value={value}>{children}</CategoriesContext>;
}

/**
 * Every category (built-in, mine, and any other name in use), A to Z with Uncategorized
 * last. Until the list loads, the built-in ones. `items` is the same as { name: label },
 * for a Select. Call `reload()` after creating, changing or deleting one.
 */
export function useCategories() {
  const { list, reload } = useContext(CategoriesContext);
  return useMemo(() => {
    const names = (list?.map((c) => c.name) ?? [...ALL_CATEGORIES]).sort(
      (a, b) => Number(a === "uncategorized") - Number(b === "uncategorized") || a.localeCompare(b),
    );
    return {
      list,
      reload,
      names,
      spending: names.filter((c) => !INCOME_CATEGORIES.includes(c)),
      items: Object.fromEntries(names.map((c) => [c, categoryLabel(c)])),
    };
  }, [list, reload]);
}

"use client";

import { createContext, useContext, useMemo, useSyncExternalStore } from "react";

import { useApi, type PeriodCategoryTotal } from "@/lib/api";
import { categoryColor, CATEGORY_SLOTS, seriesFor, seriesOf, topSlots } from "@/lib/categories";
import { DEFAULT_SETTINGS, parseSettings, type ColorSettings } from "@/lib/color-settings";

const KEY = "category-colors";
const listeners = new Set<() => void>();

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener("storage", onChange); // changed in another tab
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

const readSaved = () => localStorage.getItem(KEY);

function save(change: Partial<ColorSettings>) {
  localStorage.setItem(KEY, JSON.stringify({ ...parseSettings(readSaved()), ...change }));
  listeners.forEach((onChange) => onChange());
}

const ColorsContext = createContext<{ settings: ColorSettings; slots: readonly string[] }>({
  settings: DEFAULT_SETTINGS,
  slots: CATEGORY_SLOTS,
});

/** Works out once, for every page, which categories have which color, so a category looks
 * the same in the charts, the transactions table and the buckets. The choice is remembered
 * in this browser. */
export function CategoryColorsProvider({ children }: { children: React.ReactNode }) {
  // The server can't see this browser's choice, so it draws the default colors.
  const saved = useSyncExternalStore(subscribe, readSaved, () => null);
  const settings = useMemo(() => parseSettings(saved), [saved]);
  // Always the 12 months up to today, not the month being viewed: otherwise colors would
  // jump between categories while flipping through months.
  const { data } = useApi<PeriodCategoryTotal[]>("/summary/over-time?group_by=month");
  const value = useMemo(() => {
    const slots =
      settings.mode === "custom" && settings.custom
        ? settings.custom
        : settings.mode === "top" && data
          ? topSlots(data)
          : CATEGORY_SLOTS;
    return { settings, slots };
  }, [settings, data]);
  return <ColorsContext value={value}>{children}</ColorsContext>;
}

export function useCategoryColors() {
  const { settings, slots } = useContext(ColorsContext);
  return useMemo(
    () => ({
      settings,
      save,
      slots,
      palette: settings.palette,
      series: seriesOf(slots),
      seriesFor: (category: string) => seriesFor(category, slots),
      categoryColor: (category: string) => categoryColor(category, slots, settings.palette),
    }),
    [settings, slots],
  );
}

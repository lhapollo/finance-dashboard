"use client";

import { PaletteIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { categoryLabel } from "@/lib/categories";
import { assignColor, type ColorMode } from "@/lib/color-settings";
import { colorVar, PALETTE_IDS, PALETTES } from "@/lib/palettes";
import { useCategories } from "@/lib/use-categories";
import { useCategoryColors } from "@/lib/use-category-colors";
import { cn } from "@/lib/utils";

const MODES: Record<ColorMode, { label: string; help: string }> = {
  fixed: { label: "Fixed", help: "The same 7 everyday categories always have the colors." },
  top: { label: "Top spending", help: "The 7 categories you spent the most on in the last 12 months." },
  custom: { label: "Custom", help: "The categories you pick below." },
};

/** A button that opens the color settings: a preset of 7 colors, and which category gets
 * each one. Changes apply right away, on every page. */
export function ColorSettingsButton() {
  return (
    <Sheet>
      <SheetTrigger render={<Button variant="ghost" size="xs" className="text-muted-foreground" />}>
        <PaletteIcon /> Colors
      </SheetTrigger>
      {/* No dimming or blur: the charts behind show each change as I make it. */}
      <SheetContent
        className="w-full overflow-y-auto sm:max-w-sm"
        overlayClassName="bg-transparent supports-backdrop-filter:backdrop-blur-none"
      >
        <SheetHeader>
          <SheetTitle>Category colors</SheetTitle>
          <SheetDescription>
            7 categories get a color and the rest share gray. Used on every page, and remembered
            in this browser.
          </SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-6 px-4 pb-6">
          <Presets />
          <Categories />
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Presets() {
  const { palette, save } = useCategoryColors();
  return (
    <section className="flex flex-col gap-2">
      <h3 className="font-medium">Preset</h3>
      <div className="flex flex-col gap-1.5" role="group" aria-label="Color preset">
        {PALETTE_IDS.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={palette === id}
            onClick={() => save({ palette: id })}
            className={cn(
              "flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left hover:bg-muted",
              palette === id && "border-ring bg-muted",
            )}
          >
            {PALETTES[id].label}
            <span className="flex shrink-0 gap-1">
              {PALETTES[id].names.map((name, i) => (
                <span
                  key={name}
                  className="size-4 rounded-[4px]"
                  style={{ background: `var(${colorVar(id, i + 1)})` }}
                />
              ))}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

function Categories() {
  const { settings, slots, palette, save } = useCategoryColors();
  // Includes any category already showing that isn't in the app's own list.
  const { spending } = useCategories();
  const choices = [...new Set([...spending, ...slots])];
  const items = Object.fromEntries(choices.map((c) => [c, categoryLabel(c)]));

  return (
    <section className="flex flex-col gap-2">
      <h3 className="font-medium">Which categories get them</h3>
      <div className="flex self-start rounded-lg bg-muted p-0.5" role="group" aria-label="Which categories get a color">
        {(Object.keys(MODES) as ColorMode[]).map((mode) => (
          <Button
            key={mode}
            size="xs"
            variant={settings.mode === mode ? "outline" : "ghost"}
            aria-pressed={settings.mode === mode}
            // The first time, Custom starts from what's showing now.
            onClick={() => save(mode === "custom" ? { mode, custom: settings.custom ?? [...slots] } : { mode })}
          >
            {MODES[mode].label}
          </Button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">{MODES[settings.mode].help}</p>

      <ul className="flex flex-col gap-1.5">
        {slots.map((category, i) => (
          <li key={i} className="flex items-center gap-3">
            <span
              className="size-5 shrink-0 rounded-[5px]"
              style={{ background: `var(${colorVar(palette, i + 1)})` }}
            />
            <span className="w-20 text-muted-foreground">{PALETTES[palette].names[i]}</span>
            <Select
              items={items}
              value={category}
              onValueChange={(next) =>
                next && next !== category && save({ mode: "custom", custom: assignColor(slots, i, next) })
              }
            >
              <SelectTrigger size="sm" className="flex-1" aria-label={`Category for ${PALETTES[palette].names[i]}`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {choices.map((c) => (
                  <SelectItem key={c} value={c}>
                    {categoryLabel(c)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">
        Changing one switches to Custom. Picking a category that already has a color swaps the
        two.
      </p>
    </section>
  );
}

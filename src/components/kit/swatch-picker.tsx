"use client";

import { Check } from "lucide-react";
import { RadioGroup } from "radix-ui";
import { cn } from "@/lib/utils";
import { SWATCHES, type Swatch } from "./swatches";

/**
 * Picks one color from a short set: a person's color, a bag's, a piece's.
 * A fixed set, not a free color wheel, so every color suits the page, two
 * people rarely end up alike by accident, and it takes one tap.
 *
 * Skin tone is not picked here: that is a continuous range in the avatar
 * editor. A color is never the only way to tell two things apart, so the
 * thing it marks always shows its name or icon as well.
 */
export function SwatchPicker({
  label,
  value,
  onChange,
  swatches = SWATCHES,
  className,
}: {
  /** What the color is for, for screen readers: "Maya's color". */
  label: string;
  value: string | null;
  onChange: (value: string) => void;
  swatches?: Swatch[];
  className?: string;
}) {
  return (
    <RadioGroup.Root
      aria-label={label}
      value={value ?? ""}
      onValueChange={onChange}
      className={cn("flex flex-wrap gap-1", className)}
    >
      {swatches.map((swatch) => (
        <RadioGroup.Item
          key={swatch.value}
          value={swatch.value}
          aria-label={swatch.label}
          title={swatch.label}
          className={cn(
            "press group grid size-11 cursor-pointer place-items-center rounded-full sm:size-9",
            swatch.tint,
          )}
        >
          <span className="grid size-8 place-items-center rounded-full bg-[var(--tint)] text-white ring-offset-2 ring-offset-background group-data-[state=checked]:ring-2 group-data-[state=checked]:ring-foreground sm:size-7">
            <RadioGroup.Indicator>
              <Check className="size-4" strokeWidth={3} aria-hidden />
            </RadioGroup.Indicator>
          </span>
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}

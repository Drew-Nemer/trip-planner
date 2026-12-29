"use client";

import { ChevronDown, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useId } from "react";
import { Sheet } from "@/components/sheet";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { useWide } from "./use-wide";

export type View = {
  value: string;
  /** One word: "Calendar". */
  label: string;
  icon: LucideIcon;
  /** A small drawing of the layout, for the panel. */
  picture: ReactNode;
  /** For a view that is a page of its own. */
  href?: string;
};

/**
 * The one button that changes how a screen is laid out. It names the view
 * in use and opens a panel with a small picture of each, and under them
 * whatever else changes what is shown: how much, what is laid over it,
 * whose. Everything takes effect at once, so there is no Apply button.
 *
 * It rises from the bottom on a phone and drops from the button on a
 * computer. `changed` counts what is set away from the usual, so a list
 * with something hidden says so on the button.
 */
export function ViewPanel({
  views,
  value,
  onChange,
  changed = 0,
  align = "end",
  className,
  children,
}: {
  views: View[];
  value: string;
  onChange?: (value: string) => void;
  changed?: number;
  align?: "start" | "end";
  className?: string;
  /** `PanelRow`, `PanelChecks` and `PanelChoices`. */
  children?: ReactNode;
}) {
  const wide = useWide();
  const now = views.find((view) => view.value === value) ?? views[0];
  const name = `View: ${now.label}${changed > 0 ? `, ${changed} changed` : ""}`;
  const triggerClass = cn("tool tool-on press px-3", className);
  const trigger = (
    <>
      <now.icon className="size-4" aria-hidden />
      {now.label}
      {changed > 0 && (
        <span className="grid size-5 place-items-center rounded-full bg-primary text-xs text-primary-foreground tabular-nums">
          {changed}
        </span>
      )}
      <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
    </>
  );
  const panel = (
    <div className="grid gap-5">
      <ul
        className="grid gap-2.5"
        style={{
          gridTemplateColumns: `repeat(${Math.min(views.length, 4)}, minmax(0, 1fr))`,
        }}
      >
        {views.map((view) => (
          <li key={view.value}>
            <ViewTile
              view={view}
              isOn={view.value === now.value}
              onPick={() => onChange?.(view.value)}
            />
          </li>
        ))}
      </ul>
      {children}
    </div>
  );

  if (!wide) {
    return (
      <Sheet
        title="View"
        trigger={trigger}
        triggerClassName={triggerClass}
        triggerLabel={name}
      >
        {panel}
      </Sheet>
    );
  }
  return (
    <Popover>
      <PopoverTrigger aria-label={name} className={triggerClass}>
        {trigger}
      </PopoverTrigger>
      <PopoverContent
        aria-label="View"
        align={align}
        sideOffset={8}
        collisionPadding={8}
        className="w-96 max-w-(--radix-popover-content-available-width) rounded-3xl p-5 shadow-(--glass-shadow)"
      >
        {panel}
      </PopoverContent>
    </Popover>
  );
}

function ViewTile({
  view,
  isOn,
  onPick,
}: {
  view: View;
  isOn: boolean;
  onPick: () => void;
}) {
  const className =
    "group block w-full cursor-pointer text-center text-sm text-muted-foreground";
  const inside = (
    <>
      <span
        className={cn(
          "press mb-1.5 grid h-16 place-items-center rounded-2xl bg-secondary transition-colors group-hover:text-foreground",
          isOn && "text-foreground ring-2 ring-foreground",
        )}
      >
        {view.picture}
      </span>
      <span className={cn(isOn && "font-semibold text-foreground")}>
        {view.label}
      </span>
    </>
  );
  return view.href ? (
    <Link
      href={view.href}
      scroll={false}
      aria-current={isOn ? "true" : undefined}
      className={className}
      onClick={(event) => {
        event.currentTarget.closest("dialog")?.close();
        onPick();
      }}
    >
      {inside}
    </Link>
  ) : (
    <button
      type="button"
      aria-pressed={isOn}
      className={className}
      onClick={onPick}
    >
      {inside}
    </button>
  );
}

/** One line of the panel: its name, and the control that sets it. */
export function PanelRow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="eyebrow">{label}</span>
      {children}
    </div>
  );
}

const OPTION =
  "flex min-h-11 cursor-pointer items-center gap-2.5 text-[15px] sm:min-h-9";

/** Things to lay over the view or take away, each on or off: Outfits, Travel. */
export function PanelChecks({
  label,
  options,
}: {
  label: string;
  options: {
    label: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
  }[];
}) {
  return (
    <fieldset>
      <legend className="eyebrow mb-1">{label}</legend>
      <div className="flex flex-wrap gap-x-5">
        {options.map((option) => (
          <label key={option.label} className={OPTION}>
            <input
              type="checkbox"
              className="size-5 accent-primary"
              checked={option.checked}
              onChange={(event) => option.onChange(event.target.checked)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** One of several: whose things, or what order. */
export function PanelChoices({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  const name = useId();
  return (
    <fieldset>
      <legend className="eyebrow mb-1">{label}</legend>
      <div className="flex flex-wrap gap-x-5">
        {options.map((option) => (
          <label key={option.value} className={OPTION}>
            <input
              type="radio"
              name={name}
              className="size-5 accent-primary"
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

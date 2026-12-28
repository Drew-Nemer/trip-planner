"use client";

import { Check, type LucideIcon } from "lucide-react";
import { type ReactNode, useSyncExternalStore } from "react";
import { Sheet } from "@/components/sheet";
import {
  ContextMenu,
  ContextMenuCheckboxItem,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { MENU_MARKED_ROW, MENU_PANEL, MENU_ROW } from "./menu-style";

/**
 * One line of a menu. A menu is written once as a list of these and is then
 * drawn as a drop-down, a sheet or a right-click menu, so the three can
 * never disagree about what a thing can do.
 */
export type MenuEntry =
  | {
      kind: "action";
      label: string;
      icon?: LucideIcon;
      onSelect: () => void;
      /** Red text, for delete. */
      danger?: boolean;
    }
  | {
      /** On or off, such as "Hide packed". The menu stays open. */
      kind: "check";
      label: string;
      checked: boolean;
      onChange: (next: boolean) => void;
    }
  | {
      /** One of several, such as whose things or the order of a list. */
      kind: "choice";
      label: string;
      value: string;
      options: { value: string; label: string }[];
      onChange: (value: string) => void;
    }
  | { kind: "divider" };

const WIDE = "(min-width: 640px)";

/** Whether there is room for a drop-down, which a phone does not have. */
function useWide(): boolean {
  return useSyncExternalStore(
    (changed) => {
      const media = window.matchMedia(WIDE);
      media.addEventListener("change", changed);
      return () => media.removeEventListener("change", changed);
    },
    () => window.matchMedia(WIDE).matches,
    () => false,
  );
}

/** A divider has no words, so it is known by where it falls in the list. */
function keyOf(entry: MenuEntry, position: number): string {
  return entry.kind === "divider" ? `divider-${position}` : entry.label;
}

const DANGER =
  "text-destructive focus:bg-destructive/10 focus:text-destructive [&_svg]:!text-destructive";

/**
 * A tool in the toolbar that opens a menu: Filter, Sort, "more". It is a
 * drop-down on a computer and a sheet that rises from the bottom on a
 * phone, from the same list of entries.
 *
 * On a phone the tool is its icon alone. On a computer it shows its word.
 * When something is set behind it, say what in `on` and the tool names it
 * on a soft back, on every screen size: "Maya", "2 filters".
 */
export function ToolMenu({
  label,
  icon: Icon,
  on,
  iconOnly = false,
  entries,
  align = "end",
  className,
}: {
  /** The tool's name, and the title of the sheet on a phone: "Filter". */
  label: string;
  icon: LucideIcon;
  /** What is set, in a word or two. Leave out when nothing is. */
  on?: string;
  /** For the "more" button on a row, where the word would repeat every line. */
  iconOnly?: boolean;
  entries: MenuEntry[];
  align?: "start" | "end";
  className?: string;
}) {
  const wide = useWide();
  const trigger = (
    <>
      <Icon className="size-5 sm:size-4" aria-hidden />
      {!iconOnly && (
        <span className={on ? undefined : "hidden sm:inline"}>
          {on ?? label}
        </span>
      )}
    </>
  );
  const triggerClass = cn("tool press", on && "tool-on px-3", className);
  const name = on ? `${label}: ${on}` : label;

  if (!wide) {
    return (
      <Sheet
        title={label}
        trigger={trigger}
        triggerClassName={triggerClass}
        triggerLabel={name}
      >
        <SheetEntries entries={entries} />
      </Sheet>
    );
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={name}
        title={iconOnly ? name : undefined}
        className={triggerClass}
      >
        {trigger}
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className={MENU_PANEL}>
        {entries.map((entry, index) => {
          const key = keyOf(entry, index);
          if (entry.kind === "divider")
            return <DropdownMenuSeparator key={key} />;
          if (entry.kind === "check")
            return (
              <DropdownMenuCheckboxItem
                key={key}
                checked={entry.checked}
                onCheckedChange={entry.onChange}
                // Ticking a filter should not shut the menu on the next one.
                onSelect={(event) => event.preventDefault()}
                className={MENU_MARKED_ROW}
              >
                {entry.label}
              </DropdownMenuCheckboxItem>
            );
          if (entry.kind === "choice")
            return (
              <DropdownMenuRadioGroup
                key={key}
                value={entry.value}
                onValueChange={entry.onChange}
              >
                <DropdownMenuLabel className="eyebrow px-3 pt-2">
                  {entry.label}
                </DropdownMenuLabel>
                {entry.options.map((option) => (
                  <DropdownMenuRadioItem
                    key={option.value}
                    value={option.value}
                    className={MENU_MARKED_ROW}
                  >
                    {option.label}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            );
          return (
            <DropdownMenuItem
              key={key}
              onSelect={entry.onSelect}
              className={cn(MENU_ROW, entry.danger && DANGER)}
            >
              {entry.icon && <entry.icon aria-hidden />}
              {entry.label}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The same entries as rows of a sheet, sized for a thumb. */
function SheetEntries({ entries }: { entries: MenuEntry[] }) {
  const row =
    "press flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xl px-2 text-left text-base hover:bg-secondary";
  return (
    <div className="-mx-2 -mt-1 flex flex-col">
      {entries.map((entry, index) => {
        if (entry.kind === "divider")
          return (
            <hr
              key={keyOf(entry, index)}
              className="mx-2 my-1.5 border-border"
            />
          );
        if (entry.kind === "check")
          return (
            <button
              key={entry.label}
              type="button"
              role="menuitemcheckbox"
              aria-checked={entry.checked}
              className={row}
              onClick={() => entry.onChange(!entry.checked)}
            >
              <span className="flex-1">{entry.label}</span>
              <Tick shown={entry.checked} />
            </button>
          );
        if (entry.kind === "choice")
          return (
            // A form that closes the sheet: picking one of several is the end
            // of the errand, where ticking a filter is not.
            <form key={entry.label} method="dialog" className="flex flex-col">
              <p className="eyebrow px-2 pt-3 pb-1">{entry.label}</p>
              {entry.options.map((option) => (
                <button
                  key={option.value}
                  type="submit"
                  role="menuitemradio"
                  aria-checked={option.value === entry.value}
                  className={row}
                  onClick={() => entry.onChange(option.value)}
                >
                  <span className="flex-1">{option.label}</span>
                  <Tick shown={option.value === entry.value} />
                </button>
              ))}
            </form>
          );
        return (
          <form key={entry.label} method="dialog">
            <button
              type="submit"
              className={cn(row, entry.danger && "text-destructive")}
              onClick={entry.onSelect}
            >
              {entry.icon && (
                <entry.icon
                  aria-hidden
                  className={cn(
                    "size-5",
                    !entry.danger && "text-muted-foreground",
                  )}
                />
              )}
              {entry.label}
            </button>
          </form>
        );
      })}
    </div>
  );
}

function Tick({ shown }: { shown: boolean }) {
  return (
    <Check
      aria-hidden
      strokeWidth={2.5}
      className={cn("size-5 text-foreground", !shown && "invisible")}
    />
  );
}

/**
 * Gives a row its right-click menu on a computer, and press and hold on a
 * phone, from the same list of entries as the row's visible "more" button.
 * The gesture is a shortcut. It is never the only way: pair it with a
 * `ToolMenu` (or the two commonest actions) that people can see.
 */
export function RowMenu({
  entries,
  children,
}: {
  entries: MenuEntry[];
  /** The row itself. */
  children: ReactNode;
}) {
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent
        collisionPadding={8}
        className={cn(
          MENU_PANEL,
          // A phone held in the middle has less than a panel's width on
          // either side, so the panel takes what there is.
          "max-w-(--radix-context-menu-content-available-width)",
        )}
      >
        {entries.map((entry, index) => {
          const key = keyOf(entry, index);
          if (entry.kind === "divider")
            return <ContextMenuSeparator key={key} />;
          if (entry.kind === "check")
            return (
              <ContextMenuCheckboxItem
                key={key}
                checked={entry.checked}
                onCheckedChange={entry.onChange}
                className={MENU_MARKED_ROW}
              >
                {entry.label}
              </ContextMenuCheckboxItem>
            );
          if (entry.kind === "choice")
            return (
              <ContextMenuRadioGroup
                key={key}
                value={entry.value}
                onValueChange={entry.onChange}
              >
                <ContextMenuLabel className="eyebrow px-3 pt-2">
                  {entry.label}
                </ContextMenuLabel>
                {entry.options.map((option) => (
                  <ContextMenuRadioItem
                    key={option.value}
                    value={option.value}
                    className={MENU_MARKED_ROW}
                  >
                    {option.label}
                  </ContextMenuRadioItem>
                ))}
              </ContextMenuRadioGroup>
            );
          return (
            <ContextMenuItem
              key={key}
              onSelect={entry.onSelect}
              className={cn(MENU_ROW, entry.danger && DANGER)}
            >
              {entry.icon && <entry.icon aria-hidden />}
              {entry.label}
            </ContextMenuItem>
          );
        })}
      </ContextMenuContent>
    </ContextMenu>
  );
}

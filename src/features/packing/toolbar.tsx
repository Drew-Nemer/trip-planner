"use client";

import {
  ArrowUpDown,
  ChevronDown,
  Eye,
  LayoutList,
  type LucideIcon,
  Users,
} from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useEffect, useRef, useTransition } from "react";
import {
  type PackingShow,
  type PackingSort,
  type PackingView,
  packingQuery,
} from "./group";

type Option<Value extends string> = { value: Value; label: string };

const GROUPS: Option<PackingView>[] = [
  { value: "list", label: "By kind" },
  { value: "bags", label: "By bag" },
  { value: "people", label: "By person" },
];
const SHOWS: Option<PackingShow>[] = [
  { value: "all", label: "Everything" },
  { value: "left", label: "Left to pack" },
  { value: "packed", label: "Packed" },
  { value: "loose", label: "Not in a bag" },
];
const SORTS: Option<PackingSort>[] = [
  { value: "left", label: "Left to pack first" },
  { value: "name", label: "A to Z" },
  { value: "new", label: "Newest first" },
];

/**
 * One control of the toolbar: a pill that names what it is set to and opens
 * the device's own picker. It turns dark once it is set to anything other
 * than the usual, so a list that is filtered always says so.
 */
function Menu<Value extends string>({
  icon: Icon,
  label,
  value,
  usual,
  options,
  quiet = false,
  tour,
  onPick,
}: {
  icon: LucideIcon;
  /** What the control is for, read out and shown as a tooltip. */
  label: string;
  value: Value;
  /** The value it has when nobody has touched it. */
  usual: Value;
  options: Option<Value>[];
  /**
   * Shows only its icon while at the usual. Once set it turns dark, and
   * where there is room it names what it is set to.
   */
  quiet?: boolean;
  /** The name the guided tour points at this control by. */
  tour?: string;
  onPick: (value: Value) => void;
}) {
  const current = options.find((option) => option.value === value);
  const changed = value !== usual;
  const select = useRef<HTMLSelectElement>(null);
  // A choice made on a slow connection, before the page was ready to listen,
  // is still showing in the picker: act on it now instead of dropping it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once, when the page first becomes ready
  useEffect(() => {
    const early = select.current?.value as Value | undefined;
    if (early && early !== value) onPick(early);
  }, []);
  return (
    <label
      title={label}
      data-tour={tour}
      className={`relative inline-flex min-h-10 min-w-10 shrink-0 items-center justify-center gap-1.5 rounded-full border px-3 text-sm focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-foreground ${
        changed
          ? "border-primary bg-primary text-primary-foreground"
          : "border-glass-border bg-glass-strong text-foreground"
      }`}
    >
      <Icon className="size-4 shrink-0" aria-hidden />
      <span
        aria-hidden
        className={`max-w-32 truncate ${!quiet ? "max-[359px]:hidden" : changed ? "hidden sm:inline" : "hidden"}`}
      >
        {current?.label}
      </span>
      <ChevronDown
        aria-hidden
        className={`size-3.5 shrink-0 opacity-60 ${!quiet ? "max-[389px]:hidden" : changed ? "hidden sm:inline" : "hidden"}`}
      />
      <select
        ref={select}
        aria-label={label}
        className="absolute inset-0 size-full cursor-pointer opacity-0"
        value={value}
        onChange={(event) => onPick(event.target.value as Value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/**
 * The one row that says how the list is laid out: how it is grouped, whose
 * things, which of them, and in what order. Each choice lives in the address,
 * so going back, reloading or sharing the page keeps it.
 */
export function PackingToolbar({
  view,
  who,
  show,
  sort,
  people,
  children,
}: {
  view: PackingView;
  who: string;
  show: PackingShow;
  sort: PackingSort;
  people: { id: string; name: string }[];
  /** Sits at the end of the row: the Select button. */
  children?: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [, startTransition] = useTransition();

  // What was asked for last, which can be ahead of what the page shows while
  // it loads: two quick choices then both count.
  const wanted = useRef({ view, who, show, sort });
  useEffect(() => {
    wanted.current = { view, who, show, sort };
  }, [view, who, show, sort]);

  function go(
    change: Partial<Record<"view" | "who" | "show" | "sort", string>>,
  ) {
    const next = { ...wanted.current, ...change } as typeof wanted.current;
    wanted.current = next;
    startTransition(() =>
      router.replace(`${pathname}${packingQuery(next)}`, { scroll: false }),
    );
  }

  return (
    <div
      role="toolbar"
      aria-label="How the list is shown"
      className="flex flex-wrap items-center gap-1.5"
    >
      <Menu
        icon={LayoutList}
        label="Group the list"
        value={view}
        usual="list"
        tour="packing-views"
        options={GROUPS}
        onPick={(value) => go({ view: value })}
      />
      {people.length > 0 && view !== "people" && (
        <Menu
          icon={Users}
          label="Whose things"
          value={who}
          usual="all"
          quiet
          options={[
            { value: "all", label: "Everyone" },
            ...people.map((person) => ({
              value: person.id,
              label: person.name,
            })),
            { value: "shared", label: "Shared" },
          ]}
          onPick={(value) => go({ who: value })}
        />
      )}
      <Menu
        icon={Eye}
        label="Which things to show"
        value={show}
        usual="all"
        quiet
        tour="packing-hide-packed"
        options={SHOWS}
        onPick={(value) => go({ show: value })}
      />
      <Menu
        icon={ArrowUpDown}
        label="Order"
        value={sort}
        usual="left"
        quiet
        options={SORTS}
        onPick={(value) => go({ sort: value })}
      />
      <div className="ml-auto">{children}</div>
    </div>
  );
}

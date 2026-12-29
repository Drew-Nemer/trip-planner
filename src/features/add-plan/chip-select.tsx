"use client";

import { ChevronDown } from "lucide-react";
import { Fragment } from "react";

export type Choice = { value: string; label: string };
export type Choices = { label?: string; choices: Choice[] }[];

/**
 * A button that opens only its own choice. It is the device's own list, a
 * wheel on a phone, laid unseen over the words, so the button is as wide as
 * what it says and not as its longest choice.
 */
export function ChipSelect({
  label,
  says,
  value,
  groups,
  onPick,
}: {
  /** What it chooses, for a screen reader: "Day". */
  label: string;
  /** What the button says, when that is shorter than the choice's own words. */
  says?: string;
  value: string;
  groups: Choices;
  onPick: (value: string) => void;
}) {
  const all = groups.flatMap(({ choices }) => choices);
  const options = (choices: Choice[]) =>
    choices.map((one) => (
      <option key={one.value} value={one.value}>
        {one.label}
      </option>
    ));
  return (
    <span className="relative inline-flex h-11 max-w-full items-center gap-1.5 rounded-2xl border border-foreground/12 bg-glass-strong pr-2.5 pl-3.5 text-[0.95rem] font-bold whitespace-nowrap has-hover:border-foreground/30 has-focus-visible:ring-2 has-focus-visible:ring-ring">
      <span className="as-typed truncate" aria-hidden>
        {says ?? all.find((one) => one.value === value)?.label}
      </span>
      <ChevronDown className="size-4 shrink-0" strokeWidth={2.2} aria-hidden />
      <select
        aria-label={label}
        className="absolute -inset-px w-[calc(100%+2px)] cursor-pointer appearance-none rounded-2xl text-base opacity-0"
        value={value}
        onChange={(event) => onPick(event.target.value)}
      >
        {groups.map((group, index) =>
          group.label ? (
            <optgroup key={group.label} label={group.label}>
              {options(group.choices)}
            </optgroup>
          ) : (
            // biome-ignore lint/suspicious/noArrayIndexKey: groups never move
            <Fragment key={index}>{options(group.choices)}</Fragment>
          ),
        )}
      </select>
    </span>
  );
}

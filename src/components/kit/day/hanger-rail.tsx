"use client";

import { createContext, type ReactNode, use, useId } from "react";
import { Hanger } from "@/components/icons";
import { cn } from "@/lib/utils";
import styles from "./day.module.css";
import { frost } from "./frost";

const RailContext = createContext<{
  group: string;
  value: string | null;
  onChange: (value: string | null) => void;
} | null>(null);

/**
 * What she could wear instead, hanging on a rail: the other coats while the
 * coat is being changed. The first hanger is empty and takes the piece off.
 * A tap puts a piece on straight away; there is nothing to confirm.
 *
 * It is a set of radio buttons, so the arrow keys walk along the rail.
 */
export function HangerRail({
  label,
  noneLabel,
  value,
  onChange,
  head,
  rod = "wood",
  children,
  className,
}: {
  /** What hangs here: "Coats and layers". */
  label: string;
  /** The empty hanger: "No coat". Leave out for a piece she cannot go without. */
  noneLabel?: string;
  /** The piece she has on, or `null` for none. */
  value: string | null;
  onChange: (value: string | null) => void;
  /** One line above the rod: the piece's name and what can be done with it. */
  head?: ReactNode;
  rod?: "wood" | "brass";
  /** `HangerItem`s. */
  children: ReactNode;
  className?: string;
}) {
  const group = useId();
  return (
    <RailContext value={{ group, value, onChange }}>
      <div
        className={cn(frost(head ? "tile" : "rail"), styles.hangers, className)}
        data-rod={rod}
      >
        {head && <div className={styles.hangerHead}>{head}</div>}
        <div role="radiogroup" aria-label={label} className={styles.rod}>
          <div className={styles.hangerRow}>
            {noneLabel && (
              <HangerItem value={null} name={noneLabel}>
                <Hanger className="size-6" />
              </HangerItem>
            )}
            {children}
          </div>
        </div>
      </div>
    </RailContext>
  );
}

/** One piece on its hanger. */
export function HangerItem({
  value,
  name,
  children,
}: {
  value: string | null;
  /** One or two words: "Blazer". */
  name: string;
  /** The drawing of the piece. */
  children: ReactNode;
}) {
  const rail = use(RailContext);
  if (!rail) throw new Error("HangerItem belongs in a HangerRail");
  return (
    <label className={styles.hanger}>
      <input
        type="radio"
        name={rail.group}
        className="sr-only"
        checked={rail.value === value}
        onChange={() => rail.onChange(value)}
      />
      <svg
        className={styles.hook}
        viewBox="0 0 12 15"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M6 15v-3.5c0-1.6 3-1.7 3-4.3A3 3 0 0 0 3.2 6"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
      <span className={styles.garment} aria-hidden>
        {children}
      </span>
      <span className={styles.hangerName}>{name}</span>
    </label>
  );
}

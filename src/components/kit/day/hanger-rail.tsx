"use client";

import { createContext, type ReactNode, use, useId, useRef } from "react";
import { Hanger } from "@/components/icons";
import { cn } from "@/lib/utils";
import { useDragPiece } from "../motion";
import styles from "./day.module.css";
import { frost } from "./frost";
import { hangerLabel } from "./labels";
import { Letter } from "./marks";

const RailContext = createContext<{
  group: string;
  kind: "radio" | "checkbox";
  isOn: (value: string | null) => boolean;
  pick: (value: string | null) => void;
} | null>(null);

type Rail = {
  /** What hangs here: "Coats and layers". */
  label: string;
  /** The empty hanger: "No coat". Leave out for a piece she cannot go without. */
  noneLabel?: string;
  /** One line above the rod: the piece's name and what can be done with it. */
  head?: ReactNode;
  rod?: "wood" | "brass";
  /** `HangerItem`s. */
  children: ReactNode;
  className?: string;
};
type One = {
  /** The piece she has on, or `null` for none. */
  value: string | null;
  onChange: (value: string | null) => void;
};
type Several = {
  /** Everything she has on, for what can be worn together. */
  value: readonly string[];
  onChange: (value: string[]) => void;
};

/**
 * What she could wear instead, hanging on a rail: the other coats while the
 * coat is being changed. The first hanger is empty and takes the piece off.
 * A tap puts a piece on straight away; there is nothing to confirm.
 *
 * With one `value` it is a set of radio buttons, so the arrow keys walk along
 * the rail. With a list it is a set of checkboxes: a tap puts a piece on or
 * takes it off, and the empty hanger takes them all off.
 *
 * To let a worn piece be dropped back on it, put it in a `DropTarget` that
 * accepts only worn pieces.
 */
export function HangerRail(props: Rail & One): ReactNode;
export function HangerRail(props: Rail & Several): ReactNode;
export function HangerRail({
  label,
  noneLabel,
  value,
  onChange,
  head,
  rod = "wood",
  children,
  className,
}: Rail & {
  value: string | null | readonly string[];
  onChange: ((value: string | null) => void) | ((value: string[]) => void);
}) {
  const group = useId();
  const several = value !== null && typeof value !== "string";
  const isOn = (one: string | null) => {
    if (!several) return value === one;
    return one === null ? value.length === 0 : value.includes(one);
  };
  function pick(one: string | null) {
    if (!several) return (onChange as One["onChange"])(one);
    const change = onChange as Several["onChange"];
    if (one === null) return change([]);
    change(
      value.includes(one) ? value.filter((on) => on !== one) : [...value, one],
    );
  }
  return (
    <RailContext
      value={{ group, kind: several ? "checkbox" : "radio", isOn, pick }}
    >
      <div
        className={cn(frost(head ? "tile" : "rail"), styles.hangers, className)}
        data-rod={rod}
      >
        {head && <div className={styles.hangerHead}>{head}</div>}
        <fieldset
          role={several ? undefined : "radiogroup"}
          aria-label={label}
          className={styles.rod}
        >
          <div className={styles.hangerRow}>
            {noneLabel && (
              <HangerItem value={null} name={noneLabel}>
                <Hanger className="size-6" />
              </HangerItem>
            )}
            {children}
          </div>
        </fieldset>
      </div>
    </RailContext>
  );
}

/**
 * One piece on its hanger. In a `DragArea`, `drag` lets it be pulled up off
 * the rail, while a sideways move still scrolls the rail and a tap still puts
 * it on. `data-hanger` on its picture is the piece's id, for a piece that
 * flies back to its place.
 */
export function HangerItem({
  value,
  name,
  label,
  letter,
  drag,
  children,
}: {
  value: string | null;
  /** One or two words: "Coat". */
  name: string;
  /** The whole name, said aloud: "Camel double-breasted wool coat". */
  label?: string;
  /** Which choice of the look it belongs to: "A". Black while it is on. */
  letter?: string;
  /**
   * What `onDrop` gets, and a kind for targets that take only some. With
   * `onTug` it is held fast: pulled at, it gives a little and calls that.
   */
  drag?: { id: string; type?: string; onTug?: () => void };
  /** The drawing of the piece. */
  children: ReactNode;
}) {
  const rail = use(RailContext);
  if (!rail) throw new Error("HangerItem belongs in a HangerRail");
  const picture = useRef<HTMLSpanElement>(null);
  const { carried, pull } = useDragPiece({
    id: drag?.id ?? "",
    type: drag?.type,
    movable: Boolean(drag),
    hangs: true,
    onTug: drag?.onTug,
    whole: picture,
    face: <span className={styles.lifted}>{children}</span>,
  });
  return (
    <label
      {...(drag && pull)}
      className={cn(drag && pull.className, styles.hanger)}
    >
      <input
        type={rail.kind}
        name={rail.group}
        className="sr-only"
        aria-label={
          label || letter ? hangerLabel(label ?? name, letter) : undefined
        }
        checked={rail.isOn(value)}
        onChange={() => rail.pick(value)}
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
      <span
        ref={picture}
        className={styles.garment}
        data-hanger={value ?? undefined}
        data-empty={drag && carried ? "" : undefined}
        aria-hidden
      >
        {children}
      </span>
      <span className={styles.hangerName}>{name}</span>
      {letter && <Letter letter={letter} on={rail.isOn(value)} />}
    </label>
  );
}
